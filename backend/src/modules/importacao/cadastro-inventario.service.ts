import { parse } from 'csv-parse/sync';
import { EstadoConservacao, Prisma, TipoUnidade } from '@prisma/client';
import { prisma } from '../../lib/prisma';
import { AppError } from '../../errors/AppError';
import { registrarAuditoria } from '../../services/auditoria.service';

const colunas = ['tombamento', 'descricao', 'unidade', 'tipo_unidade', 'setor', 'familia', 'tipo_codigo', 'tipo_nome', 'estado_conservacao'] as const;
type Linha = Record<typeof colunas[number], string> & { grupo?: string; nomenclatura_epublica?: string };
const chave = (valor: string) => valor.trim().normalize('NFC').toLocaleLowerCase('pt-BR');
const enumTexto = (valor: string) => valor.normalize('NFD').replace(/\p{M}/gu, '').toUpperCase();

function lerArquivo(conteudo: Buffer) {
  let linhas: Linha[];
  const cabecalho = conteudo.toString('utf8').split(/\r?\n/, 1)[0];
  try {
    linhas = parse(conteudo, {
      columns: (nomes: string[]) => nomes.map(chave),
      delimiter: cabecalho.includes('\t') ? '\t' : cabecalho.includes(';') ? ';' : ',',
      bom: true, trim: true, skip_empty_lines: true,
    });
  } catch {
    throw new AppError('Não foi possível ler a planilha. Use o modelo em CSV ou exporte como TSV.', 422);
  }
  if (!linhas.length || linhas.length > 10000) throw new AppError('O arquivo deve ter de 1 a 10.000 linhas de dados.', 422);
  const ausentes = colunas.filter((coluna) => !Object.hasOwn(linhas[0], coluna));
  if (ausentes.length) throw new AppError(`Colunas ausentes: ${ausentes.join(', ')}.`, 422);
  return linhas;
}

export async function importarCadastroInventario(usuarioId: string, conteudo: Buffer, confirmar: boolean) {
  const linhas = lerArquivo(conteudo);
  return prisma.$transaction(async (tx) => {
    if (confirmar) await tx.$queryRaw`SELECT 1 AS bloqueado FROM pg_advisory_xact_lock(4209102, 1)`;
    const [unidades, setores, familias, tipos, bens] = await Promise.all([
      tx.unidade.findMany({ select: { id: true, nome: true, tipo: true, ativo: true } }),
      tx.setor.findMany({ select: { id: true, nome: true, nomeLevantamento: true, unidadeId: true, ativo: true } }),
      tx.categoria.findMany({ select: { id: true, nome: true } }),
      tx.tipoEquipamento.findMany({ select: { id: true, codigo: true, nome: true, categoriaId: true, grupoChamado: true } }),
      tx.equipamento.findMany({ where: { tombamento: { in: linhas.map((linha) => linha.tombamento) } }, select: { tombamento: true } }),
    ]);
    const unidadePorNome = new Map(unidades.map((item) => [chave(item.nome), item]));
    const setorPorNome = new Map(setores.map((item) => [JSON.stringify([item.unidadeId, chave(item.nome)]), item]));
    for (const setor of setores) {
      if (!setor.nomeLevantamento) continue;
      const anterior = JSON.stringify([setor.unidadeId, chave(setor.nomeLevantamento)]);
      if (!setorPorNome.has(anterior)) setorPorNome.set(anterior, setor);
    }
    const familiaPorNome = new Map(familias.map((item) => [chave(item.nome), item]));
    const tipoPorCodigo = new Map(tipos.map((item) => [chave(item.codigo), item]));
    const cadastrados = new Set(bens.map((item) => item.tombamento));
    const vistos = new Set<string>();
    const conflitos: string[] = [];
    const erros: string[] = [];
    const novasUnidades = new Map<string, Prisma.UnidadeCreateManyInput>();
    const novosSetores = new Map<string, Prisma.SetorUncheckedCreateInput>();
    const novasFamilias = new Map<string, Prisma.CategoriaCreateManyInput>();
    const novosTipos = new Map<string, Prisma.TipoEquipamentoUncheckedCreateInput>();
    const equipamentos: Prisma.EquipamentoCreateManyInput[] = [];
    const porFamilia = new Map<string, number>();

    for (const [indice, linha] of linhas.entries()) {
      const erro = (mensagem: string) => { erros.push(`Linha ${indice + 2}: ${mensagem}`); };
      const faltantes = colunas.filter((campo) => !linha[campo] && campo !== 'setor');
      const tipoUnidade = enumTexto(linha.tipo_unidade) as TipoUnidade;
      const estado = enumTexto(linha.estado_conservacao) as EstadoConservacao;
      const grupo = enumTexto(linha.grupo || 'EQUIPAMENTO');
      if (faltantes.length) { erro(`preencha ${faltantes.join(', ')}.`); continue; }
      if (vistos.has(linha.tombamento)) { erro(`tombamento duplicado: ${linha.tombamento}.`); continue; }
      vistos.add(linha.tombamento);
      if (cadastrados.has(linha.tombamento)) { conflitos.push(linha.tombamento); continue; }
      if (!Object.hasOwn(TipoUnidade, tipoUnidade) || !Object.hasOwn(EstadoConservacao, estado) || !['EQUIPAMENTO', 'PERIFERICO'].includes(grupo)) {
        erro('confira o tipo de unidade, o estado de conservação e o grupo.');
        continue;
      }
      if ((linha.nomenclatura_epublica?.length ?? 0) > 200) { erro('nomenclatura ePública acima de 200 caracteres.'); continue; }

      const chaveUnidade = chave(linha.unidade);
      let unidade = unidadePorNome.get(chaveUnidade);
      if (unidade && (!unidade.ativo || unidade.tipo !== tipoUnidade)) { erro(`unidade inativa ou com tipo diferente: ${linha.unidade}.`); continue; }
      if (!unidade) {
        unidade = { id: crypto.randomUUID(), nome: linha.unidade, tipo: tipoUnidade, ativo: true };
        unidadePorNome.set(chaveUnidade, unidade);
        novasUnidades.set(chaveUnidade, unidade);
      }

      const chaveSetor = JSON.stringify([unidade.id, chave(linha.setor)]);
      let setor = setorPorNome.get(chaveSetor);
      if (linha.setor && setor && !setor.ativo) { erro(`setor inativo: ${linha.setor}.`); continue; }
      if (linha.setor && !setor) {
        setor = { id: crypto.randomUUID(), nome: linha.setor, nomeLevantamento: null, unidadeId: unidade.id, ativo: true };
        setorPorNome.set(chaveSetor, setor);
        novosSetores.set(chaveSetor, setor);
      }

      const chaveFamilia = chave(linha.familia);
      let familia = familiaPorNome.get(chaveFamilia);
      if (!familia) {
        familia = { id: crypto.randomUUID(), nome: linha.familia };
        familiaPorNome.set(chaveFamilia, familia);
        novasFamilias.set(chaveFamilia, familia);
      }

      const codigo = chave(linha.tipo_codigo);
      let tipo = tipoPorCodigo.get(codigo);
      if (tipo && (tipo.categoriaId !== familia.id || chave(tipo.nome) !== chave(linha.tipo_nome) || tipo.grupoChamado !== grupo)) {
        erro(`código de tipo ${linha.tipo_codigo} já vinculado a outro nome, família ou grupo.`);
        continue;
      }
      if (!tipo) {
        tipo = { id: crypto.randomUUID(), codigo: linha.tipo_codigo, nome: linha.tipo_nome, categoriaId: familia.id, grupoChamado: grupo };
        tipoPorCodigo.set(codigo, tipo);
        novosTipos.set(codigo, tipo);
      }
      equipamentos.push({ id: crypto.randomUUID(), tombamento: linha.tombamento, descricao: linha.descricao, unidadeId: unidade.id,
        setorId: setor?.id, tipoEquipamentoId: tipo.id, estadoConservacao: estado, nomenclaturaEpublica: linha.nomenclatura_epublica || undefined });
      porFamilia.set(familia.nome, (porFamilia.get(familia.nome) ?? 0) + 1);
    }

    const resumo = { totalLinhas: linhas.length, bens: equipamentos.length, unidades: novasUnidades.size, setores: novosSetores.size,
      familias: novasFamilias.size, tipos: novosTipos.size, conflitos, totalErros: erros.length, erros: erros.slice(0, 40),
      porFamilia: [...porFamilia].map(([nome, quantidade]) => ({ nome, quantidade })) };
    if (confirmar && erros.length) throw new AppError(`Corrija os erros da planilha antes de importar. ${erros[0]}`, 422);
    if (!confirmar || !equipamentos.length) return resumo;
    await tx.unidade.createMany({ data: [...novasUnidades.values()] });
    await tx.setor.createMany({ data: [...novosSetores.values()] });
    await tx.categoria.createMany({ data: [...novasFamilias.values()] });
    await tx.tipoEquipamento.createMany({ data: [...novosTipos.values()] });
    await tx.equipamento.createMany({ data: equipamentos });
    await tx.movimentacao.createMany({ data: equipamentos.map((bem) => ({
      equipamentoId: bem.id!, tipo: 'IMPORTACAO_CSV', descricao: 'Importado com unidade, setor e família', unidadeDestinoId: bem.unidadeId, usuarioId,
    })) });
    await registrarAuditoria({ usuarioId, acao: 'IMPORTAR_CSV_COM_CADASTROS', entidade: 'equipamento', dadosDepois: resumo }, tx);
    return resumo;
  }, { timeout: 30000 });
}
