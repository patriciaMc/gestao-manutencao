import type { Request, RequestHandler } from 'express';
import type { Prisma } from '@prisma/client';
import { prisma } from '../../lib/prisma';
import { AppError } from '../../errors/AppError';
import { registrarAuditoria } from '../../services/auditoria.service';
import referencia from './referencia-patrimonial.json';

const gestoresCatalogo = ['GESTOR', 'GESTOR_PATRIMONIO', 'DESENVOLVEDOR'];

async function verificarGestor(usuarioId: string, cliente: Prisma.TransactionClient) {
  const usuario = await cliente.usuario.findUnique({
    where: { id: usuarioId },
    select: { perfil: true, tipoConta: true, ativo: true },
  });
  if (!usuario?.ativo || usuario.perfil !== 'OPERADOR' || !gestoresCatalogo.includes(usuario.tipoConta ?? '')) {
    throw new AppError('Apenas gestores do catálogo e desenvolvedores podem cadastrar ou alterar a nomenclatura patrimonial.', 403);
  }
}

export async function verificarGestaoCatalogo(req: Request, cliente: Prisma.TransactionClient = prisma) {
  await verificarGestor(req.usuario!.sub, cliente);
  if (req.usuario!.impersonadoPor) await verificarGestor(req.usuario!.impersonadoPor.id, cliente);
}

export async function verificarEdicaoComplementar(req: Request, cliente: Prisma.TransactionClient = prisma) {
  const { perfil, permissoes } = req.usuario!;
  if (perfil === 'GALPAO' || (perfil === 'OPERADOR' && permissoes.includes('CONFIGURACOES_GERENCIAR'))) return;
  await verificarGestaoCatalogo(req, cliente);
}

export const exigirGestaoCatalogo: RequestHandler = async (req, _res, next) => {
  await verificarGestaoCatalogo(req);
  next();
};
export const exigirEdicaoComplementar: RequestHandler = async (req, _res, next) => {
  await verificarEdicaoComplementar(req);
  next();
};

export function chaveNomenclatura(valor: string) {
  return valor.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
}

export async function travarCatalogo(tx: Prisma.TransactionClient) {
  await tx.$queryRaw`SELECT 1 AS bloqueado FROM pg_advisory_xact_lock(4209102, 2)`;
}

type TipoCatalogo = { nome: string; nomesAlternativos: string[] };

export function chavesTipo(tipo: TipoCatalogo) {
  return [tipo.nome, ...tipo.nomesAlternativos].map(chaveNomenclatura);
}

export async function conferirNomeTipo(tx: Prisma.TransactionClient, tipo: TipoCatalogo, id?: string) {
  const chaves = chavesTipo(tipo);
  if (referencia.pendencias.some((item) => chaves.includes(chaveNomenclatura(item.descricao)))) {
    throw new AppError('Descrição pendente de identificação. Informe a finalidade e o nome técnico específico do item.', 422);
  }
  const tipos = await tx.tipoEquipamento.findMany({
    where: id ? { id: { not: id } } : undefined,
    select: { nome: true, nomesAlternativos: true },
  });
  const conflito = tipos.find((outro) => chavesTipo(outro).some((chave) => chaves.includes(chave)));
  if (conflito) throw new AppError(`Nome ou variação já vinculada a “${conflito.nome}”.`, 409);
  const referenciaTecnica = referencia.familias.flatMap((familia) => familia.itens).find((item) =>
    item.nome !== tipo.nome && [item.nome, ...item.aliases].map(chaveNomenclatura).some((chave) => chaves.includes(chave)),
  );
  if (referenciaTecnica) throw new AppError(`Use a nomenclatura técnica “${referenciaTecnica.nome}”.`, 409);
}

export async function conferirNomeFamilia(tx: Prisma.TransactionClient, nome: string, id?: string) {
  const categorias = await tx.categoria.findMany({
    where: id ? { id: { not: id } } : undefined,
    select: { nome: true },
  });
  const conflito = categorias.find((categoria) => chaveNomenclatura(categoria.nome) === chaveNomenclatura(nome));
  if (conflito) throw new AppError(`Já existe uma família com o nome “${conflito.nome}”.`, 409);
}

async function prepararReferencia(tx: Prisma.TransactionClient) {
  const [categorias, tipos] = await Promise.all([
    tx.categoria.findMany({ select: { id: true, nome: true } }),
    tx.tipoEquipamento.findMany({ select: { id: true, codigo: true, nome: true, categoriaId: true, nomesAlternativos: true } }),
  ]);
  const codigos = new Set(tipos.map((tipo) => tipo.codigo.toUpperCase()));
  const tiposPorNome = new Map<string, Set<typeof tipos[number]>>();
  for (const tipo of tipos) {
    for (const chave of chavesTipo(tipo)) {
      const candidatos = tiposPorNome.get(chave) ?? new Set();
      candidatos.add(tipo);
      tiposPorNome.set(chave, candidatos);
    }
  }

  const familias = referencia.familias.map((familia) => {
    const candidatas = categorias.filter((categoria) => chaveNomenclatura(categoria.nome) === chaveNomenclatura(familia.nome));
    const categoriaId = candidatas[0]?.id;
    return {
      nome: familia.nome,
      categoriaId,
      itens: familia.itens.map((item) => {
        const chaves = chavesTipo({ nome: item.nome, nomesAlternativos: item.aliases });
        const encontrados = [...new Set(chaves.flatMap((chave) => [...(tiposPorNome.get(chave) ?? [])]))];
        const tipo = encontrados[0];
        const codigo = tipo?.codigo ?? `PAT-${chaves[0].replaceAll(' ', '-').toUpperCase()}`;
        const motivo = candidatas.length > 1 ? 'Há famílias duplicadas com esse nome.'
          : encontrados.length > 1 ? 'Há tipos diferentes associados aos nomes desta referência.'
          : tipo && (tipo.categoriaId !== categoriaId || tipo.nome !== item.nome) ? 'Já existe um tipo com nomenclatura ou família diferente.'
          : !tipo && codigos.has(codigo) ? 'O código da referência já está em uso.'
          : null;
        const estado = motivo ? 'CONFERIR' : tipo ? 'CADASTRADO' : 'NOVO';
        return { ...item, codigo, estado, motivo, tipo };
      }),
    };
  });
  // Uma correspondência legada não pode servir de referência para dois tipos oficiais.
  const ocorrencias = new Map<string, number>();
  const itens = familias.flatMap((familia) => familia.itens);
  for (const { tipo } of itens) {
    if (tipo) ocorrencias.set(tipo.id, (ocorrencias.get(tipo.id) ?? 0) + 1);
  }
  for (const item of itens) {
    if (item.tipo && ocorrencias.get(item.tipo.id)! > 1) {
      item.estado = 'CONFERIR';
      item.motivo = 'O mesmo cadastro anterior corresponde a mais de um tipo da referência.';
    }
  }
  return familias;
}

export async function consultarReferenciaPatrimonial() {
  const familias = await prisma.$transaction(prepararReferencia, { isolationLevel: 'RepeatableRead' });
  return {
    ...referencia,
    familias: familias.map(({ nome, itens }) => ({
      nome,
      itens: itens.map(({ tipo, ...item }) => ({ ...item, vinculo: tipo?.nome ?? null, vinculoId: tipo?.id ?? null })),
    })),
  };
}

export async function aplicarReferenciaPatrimonial(usuarioId: string) {
  return prisma.$transaction(async (tx) => {
    await travarCatalogo(tx);
    const familias = await prepararReferencia(tx);
    let familiasCriadas = 0;
    let tiposCriados = 0;
    let aliasesAtualizados = 0;
    let vinculosParaConferir = 0;

    for (const familia of familias) {
      const novos = familia.itens.filter((item) => item.estado === 'NOVO');
      if (novos.length) {
        let categoriaId = familia.categoriaId;
        if (!categoriaId) {
          categoriaId = (await tx.categoria.create({ data: { nome: familia.nome } })).id;
          familiasCriadas += 1;
        }
        const grupoChamado = familia.nome === 'Periféricos Odontológicos' ? 'PERIFERICO' : 'EQUIPAMENTO';
        tiposCriados += (await tx.tipoEquipamento.createMany({
          data: novos.map((item) => ({
            nome: item.nome, codigo: item.codigo, categoriaId, nomesAlternativos: item.aliases, grupoChamado,
            permitePreventiva: false, permiteCorretiva: false,
          })),
        })).count;
      }

      for (const item of familia.itens) {
        if (item.estado === 'CONFERIR') vinculosParaConferir += 1;
        if (item.estado !== 'CADASTRADO' || !item.tipo) continue;
        const nomesAlternativos = [...new Set([...item.tipo.nomesAlternativos, ...item.aliases])];
        if (nomesAlternativos.length === item.tipo.nomesAlternativos.length) continue;
        await tx.tipoEquipamento.update({ where: { id: item.tipo.id }, data: { nomesAlternativos } });
        aliasesAtualizados += 1;
      }
    }

    const resultado = { familiasCriadas, tiposCriados, aliasesAtualizados, vinculosParaConferir };
    if (familiasCriadas || tiposCriados || aliasesAtualizados) {
      await registrarAuditoria({ usuarioId, acao: 'APLICAR_REFERENCIA_PATRIMONIAL', entidade: 'catalogo_patrimonial', dadosDepois: resultado }, tx);
    }
    return resultado;
  }, { timeout: 30000 });
}
