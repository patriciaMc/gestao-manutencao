import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { PrismaClient, type EstadoConservacao, type TipoUnidade } from '@prisma/client';

type BaseFicticia = {
  unidades: { nome: string; tipo: TipoUnidade; setores: string[] }[];
  bens: { tombamento: string; unidade: number; setor: string; categoria: string; tipo: string; codigo: string; descricao: string; estado: EstadoConservacao }[];
};

const prisma = new PrismaClient();

async function popular() {
  const arquivo = resolve(__dirname, 'dados/inventario-ficticio.json');
  const dados = JSON.parse(readFileSync(arquivo, 'utf8')) as BaseFicticia;
  await prisma.$transaction(async (tx) => {
    const unidades = [];
    for (const { nome, tipo, setores } of dados.unidades) {
      const unidade = await tx.unidade.upsert({ where: { nome }, update: {}, create: { nome, tipo } });
      await tx.setor.createMany({
        data: setores.map((setor) => ({ unidadeId: unidade.id, nome: setor })),
        skipDuplicates: true,
      });
      const cadastrados = await tx.setor.findMany({ where: { unidadeId: unidade.id } });
      unidades.push({ id: unidade.id, setores: new Map(cadastrados.map(({ nome: setor, id }) => [setor, id])) });
    }

    const tipos = new Map<string, string>();
    for (const bem of dados.bens) {
      if (tipos.has(bem.codigo)) continue;
      const categoria = await tx.categoria.upsert({ where: { nome: bem.categoria }, update: {}, create: { nome: bem.categoria } });
      const existente = await tx.tipoEquipamento.findFirst({ where: { nome: bem.tipo, categoriaId: categoria.id } });
      const tipo = existente ?? await tx.tipoEquipamento.upsert({
        where: { codigo: bem.codigo },
        update: {},
        create: { nome: bem.tipo, codigo: bem.codigo, categoriaId: categoria.id },
      });
      tipos.set(bem.codigo, tipo.id);
    }

    const resultado = await tx.equipamento.createMany({
      skipDuplicates: true,
      data: dados.bens.map((bem) => {
        const unidade = unidades[bem.unidade];
        const setorId = unidade?.setores.get(bem.setor);
        const tipoEquipamentoId = tipos.get(bem.codigo);
        if (!unidade || !setorId || !tipoEquipamentoId) throw new Error(`Cadastro fictício incompleto para ${bem.tombamento}.`);
        return { tombamento: bem.tombamento, unidadeId: unidade.id, setorId, tipoEquipamentoId,
          descricao: bem.descricao, estadoConservacao: bem.estado };
      }),
    });
    return resultado.count;
  }, { timeout: 15000 }).then((total) => console.log(`${total} bens fictícios cadastrados.`));
}

popular().catch((erro: unknown) => {
  console.error(erro);
  process.exitCode = 1;
}).finally(() => prisma.$disconnect());
