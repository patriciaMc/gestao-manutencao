import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { Prisma, TipoUnidade } from '@prisma/client';
import { z } from 'zod';
import { prisma } from '../lib/prisma';
import { registrarAuditoria } from '../services/auditoria.service';
import { lerCsv, prepararEdificacoes } from '../modules/unidades/sci-importacao.service';

const pasta = resolve(process.cwd(), 'prisma/simulacao-sci');
const unidadeSchema = z.array(z.object({
  nome: z.string().regex(/^[A-Z ]+ SIMULADA \d{3}$/),
  tipo: z.nativeEnum(TipoUnidade),
  endereco: z.string().startsWith('Endereço fictício'),
  emailBase: z.string().endsWith('@example.invalid'),
})).length(66);

async function executar() {
  // Defesa adicional: não executar automaticamente nem contra um endereço externo.
  if (process.env.SCI_SIMULACAO_LOCAL !== 'SIM' || process.argv[2] !== '--confirmar-dados-ficticios') {
    throw new Error('Execução restrita à simulação local explicitamente autorizada.');
  }
  const url = new URL(process.env.DATABASE_URL ?? '');
  if (url.hostname !== 'db' || url.pathname !== '/sgp') {
    throw new Error('Use o PostgreSQL local do projeto Docker sgp-teste.');
  }
  const unidades = unidadeSchema.parse(JSON.parse(readFileSync(resolve(pasta, 'unidades.json'), 'utf8')));
  const ed = lerCsv('Edificacoes_SCI', readFileSync(resolve(pasta, 'Edificacoes_SCI.csv')));
  const doc = lerCsv('Documentacao_SCI', readFileSync(resolve(pasta, 'Documentacao_SCI.csv')));
  const sis = lerCsv('Sistemas_SCI', readFileSync(resolve(pasta, 'Sistemas_SCI.csv')));
  const nomes = new Set(unidades.map(u => u.nome));
  if (nomes.size !== unidades.length || [...ed, ...doc, ...sis].some(l => !nomes.has(l.unidade))) {
    throw new Error('Referência de unidade fictícia inválida.');
  }
  // Validação integral antes de escrever. A mesma regra usada pelo importador SCI.
  const planos = unidades.map(u => ({
    u,
    edificacoes: prepararEdificacoes([], ed.filter(l => l.unidade === u.nome),
      doc.filter(l => l.unidade === u.nome), sis.filter(l => l.unidade === u.nome)),
  }));
  let criadas = 0;
  let existentes = 0;
  await prisma.$transaction(async tx => {
    for (const p of planos) {
      const anterior = await tx.unidade.findUnique({ where: { nome: p.u.nome }, select: { id: true, emailBase: true } });
      if (anterior) {
        if (anterior.emailBase !== p.u.emailBase) throw new Error('Conflito com cadastro não identificado como simulação.');
        existentes++;
        continue; // Não sobrescreve edições feitas durante os testes.
      }
      const dados = { edificacoes: p.edificacoes } as Prisma.InputJsonObject;
      const unidade = await tx.unidade.create({ data: { ...p.u, dadosGestao: dados } });
      await registrarAuditoria({ acao: 'CRIAR_SIMULACAO_SCI', entidade: 'unidade', entidadeId: unidade.id,
        dadosDepois: { origem: 'SIMULACAO_FICTICIA', nome: p.u.nome, edificacoes: p.edificacoes.length } }, tx);
      criadas++;
    }
  }, { timeout: 60000 });
  console.log('Simulação SCI concluída. Unidades criadas: ' + criadas + '; existentes preservadas: ' + existentes);
  console.log('Base: ' + unidades.length + ' unidades, ' + ed.length + ' edificações, ' + doc.length + ' documentos, ' + sis.length + ' sistemas.');
}
void executar().catch((e: unknown) => {
  console.error(e instanceof Error ? e.message : 'Falha na simulação SCI.');
  process.exitCode = 1;
}).finally(() => prisma.$disconnect());
