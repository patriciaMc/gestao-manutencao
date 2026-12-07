import { readFileSync } from 'node:fs';
import { z } from 'zod';
import { AppError } from '../errors/AppError';
import { prisma } from '../lib/prisma';
import { PERMISSOES_INICIAIS_SAP, TODAS_PERMISSOES } from '../lib/permissoes';
import { registrarAuditoria } from '../services/auditoria.service';
import { gerarHashSenha, schemaNovaSenha } from '../modules/auth/senha';

async function executar() {
  const [endereco, opcoes] = process.argv.slice(2);
  const email = z.string().trim().max(254).email().parse(endereco).toLowerCase();
  if ((opcoes && !['--criar-administrador', '--criar-sap'].includes(opcoes)) || process.argv.length > 4) {
    throw new AppError('Uso: definir-senha <e-mail> [--criar-administrador | --criar-sap]. Informe a senha pela entrada padrão.');
  }
  const entrada = readFileSync(0, 'utf8').replace(/\r?\n$/, '');
  const senha = schemaNovaSenha.parse(entrada);
  if (opcoes === '--criar-sap') {
    const senhaHash = await gerarHashSenha(senha);
    await prisma.$transaction(async tx => {
      await tx.$executeRaw`LOCK TABLE "usuario" IN SHARE ROW EXCLUSIVE MODE`;
      const existentes = await tx.usuario.findMany({
        where: { OR: [
          { tipoConta: 'SAP', ativo: true, usuarioTeste: false, permissoes: { has: 'USUARIOS_ADMINISTRAR' } },
          { email: { equals: email, mode: 'insensitive' } },
        ] },
        select: { id: true, email: true }, take: 2,
      });
      if (existentes.some(conta => conta.email.toLowerCase() === email)) {
        throw new AppError('Já existe uma conta com este e-mail. Preserve a conta existente e revise o cadastro.');
      }
      if (existentes.length) throw new AppError('Já existe uma conta SAP ativa com permissão de administrar usuários.');
      const conta = await tx.usuario.create({
        data: {
          email, nome: 'SAP', matricula: email, perfil: 'OPERADOR', tipoConta: 'SAP',
          usuarioTeste: false, permissoes: [...PERMISSOES_INICIAIS_SAP], senhaHash,
        },
        select: { id: true },
      });
      await registrarAuditoria({ acao: 'CRIAR_ACESSO_INICIAL_SAP',
        entidade: 'usuario', entidadeId: conta.id, dadosDepois: { tipoConta: 'SAP' } }, tx);
    });
    console.log('Conta inicial da SAP criada.');
    return;
  }
  const contas = await prisma.usuario.findMany({
    where: { email: { equals: email, mode: 'insensitive' } },
    select: { id: true },
    take: 2,
  });
  if (contas.length > 1) throw new AppError('Há mais de uma conta com este e-mail.');
  if (opcoes === '--criar-administrador') {
    if (contas.length) throw new AppError('A conta já existe. Execute sem --criar-administrador para definir a senha.');
    await prisma.usuario.create({
      data: {
        email,
        nome: email.split('@')[0],
        matricula: email,
        perfil: 'OPERADOR',
        permissoes: [...TODAS_PERMISSOES],
        senhaHash: await gerarHashSenha(senha),
      },
      select: { id: true },
    });
  } else {
    if (!contas.length) throw new AppError('Conta não encontrada.');
    await prisma.usuario.update({
      where: { id: contas[0].id },
      data: { senhaHash: await gerarHashSenha(senha) },
      select: { id: true },
    });
  }
  console.log('Senha definida.');
}

void executar()
  .catch((erro: unknown) => {
    console.error(erro instanceof AppError || erro instanceof z.ZodError ? erro.message : 'Não foi possível definir a senha. Confira o acesso ao banco e a configuração do ambiente.');
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
