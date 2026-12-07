import { Link, useInRouterContext } from 'react-router-dom';
import type { MouseEventHandler } from 'react';
import './NumeroChamado.css';

/** Referência humana do atendimento; `para` abre o registro, mantendo autorização da rota. */
export function NumeroChamado({ codigo, para, onClick }: { codigo: string; para?: string; onClick?: MouseEventHandler<HTMLAnchorElement> }) {
  const noRouter = useInRouterContext();
  const conteudo = <><span className="numero-chamado-rotulo">Número do Chamado</span><strong>{codigo}</strong></>;
  if (para) return noRouter
    ? <Link className="numero-chamado-destaque numero-chamado-link" to={para} onClick={onClick} aria-label={`Número do chamado ${codigo}`}>{conteudo}</Link>
    : <a className="numero-chamado-destaque numero-chamado-link" href={para} aria-label={`Número do chamado ${codigo}`}>{conteudo}</a>;
  return <span className="numero-chamado-destaque">{conteudo}</span>;
}
