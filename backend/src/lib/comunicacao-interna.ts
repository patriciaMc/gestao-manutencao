import type { AreaRecadoBem, Prisma } from '@prisma/client';
import type { AuthPayload } from '../middlewares/auth';
import { setorDosChamados } from './escopo-triagem';

export const TIPO_AVISO_INTERSETORIAL = 'COMUNICACAO_INTERSETORIAL';

type ContaInterna = Pick<AuthPayload, 'perfil' | 'tipoConta'> & { permissoes: readonly string[] };

export function areasInternas(conta: ContaInterna): AreaRecadoBem[] {
  if (conta.perfil !== 'OPERADOR') return [];
  const areas: AreaRecadoBem[] = [];
  if (conta.permissoes.some(p => ['INVENTARIO_GERENCIAR', 'SOLICITACOES_GERENCIAR'].includes(p))
      || (conta.tipoConta === 'ADMINISTRATIVO_PATRIMONIO' && conta.permissoes.includes('ATAS_GERENCIAR'))) {
    areas.push('PATRIMONIO');
  }
  if (conta.permissoes.includes('MANUTENCAO_CONSULTAR')) areas.push('CIVIL', 'EQUIPAMENTO');
  const setor = setorDosChamados(conta);
  return setor ? areas.filter(area => area === setor) : areas;
}

export function podeComunicacaoInterna(usuario: AuthPayload) {
  return (!usuario.impersonadoPor || usuario.impersonadoPor.perfil === 'OPERADOR') && areasInternas(usuario).length > 0;
}

export async function alertarArea(tx: Prisma.TransactionClient, autorId: string, destino: AreaRecadoBem,
  bem: { id: string; tombamento: string }, titulo: string) {
  const operadores = await tx.usuario.findMany({
    where: { ativo: true, perfil: 'OPERADOR', id: { not: autorId } },
    select: { id: true, perfil: true, tipoConta: true, permissoes: true },
  });
  const data = operadores.filter(conta => {
    const areas = areasInternas(conta);
    return destino === 'TODOS' ? areas.length > 0 : areas.includes(destino);
  }).map(({ id }) => ({
    usuarioId: id, tipo: TIPO_AVISO_INTERSETORIAL, titulo, mensagem: `Patrimônio ${bem.tombamento}`, href: `/historico-do-bem/${bem.id}`,
  }));
  if (data.length) await tx.avisoUsuario.createMany({ data });
}
