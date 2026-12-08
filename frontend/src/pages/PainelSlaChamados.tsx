import type { ReactNode } from 'react';

type Indicador = { id: string; nome: string; total: number };

type Props = {
  civil: boolean;
  situacoes: Indicador[];
  prazos: Indicador[];
  situacaoAtiva: string;
  prazoAtivo: string;
  carregando: boolean;
  indisponivel: boolean;
  selecionarSituacao: (id: string) => void;
  selecionarPrazo: (id: string) => void;
  exportacao: ReactNode;
};

function IndicadorSla({ indicador, ativo, desabilitado, selecionar }: {
  indicador: Indicador;
  ativo: boolean;
  desabilitado: boolean;
  selecionar: (id: string) => void;
}) {
  return <button type="button" className="chamados-card-sla" data-indicador={indicador.id}
    disabled={desabilitado} aria-pressed={ativo} onClick={() => selecionar(indicador.id)}>
    <span>{indicador.nome}</span>
    <strong>{desabilitado ? '—' : indicador.total}</strong>
  </button>;
}

export function PainelSlaChamados({ civil, situacoes, prazos, situacaoAtiva, prazoAtivo, carregando,
  indisponivel, selecionarSituacao, selecionarPrazo, exportacao }: Props) {
  const desabilitado = carregando || indisponivel;
  const semPrazo = prazos.find(({ id }) => id === 'sem_prazo');

  return <section className="card chamados-painel" aria-labelledby="chamados-painel-sla" aria-busy={carregando}>
    <header className="chamados-painel-cabecalho">
      <h3 id="chamados-painel-sla">{civil ? 'Painel de SLA Civil' : 'Painel de SLA de Equipamentos'}</h3>
      {exportacao}
    </header>
    <div className="chamados-painel-corpo">
      {indisponivel && <p className="chamados-painel-mensagem" role="status">Indicadores indisponíveis. Tente carregar os chamados novamente na lista abaixo.</p>}
      <div className="chamados-cards-sla chamados-cards-sla--situacoes" role="group" aria-label="Situação dos Chamados">
        {situacoes.map((indicador) => <IndicadorSla key={indicador.id} indicador={indicador}
          ativo={!prazoAtivo && situacaoAtiva === indicador.id} desabilitado={desabilitado} selecionar={selecionarSituacao} />)}
      </div>
      {civil ? <section className="chamados-prazos" aria-labelledby="chamados-prazos-titulo">
        <h4 id="chamados-prazos-titulo">Prazos de Atendimento</h4>
        <div className="chamados-cards-sla chamados-cards-sla--prazos">
          {prazos.map((indicador) => <IndicadorSla key={indicador.id} indicador={indicador}
            ativo={prazoAtivo === indicador.id} desabilitado={desabilitado} selecionar={selecionarPrazo} />)}
        </div>
      </section> : semPrazo && <div className="chamados-sla-sem-prazo">
        <div>
          <h4>Prazo de Atendimento</h4>
          <p>Os chamados de equipamentos ainda não têm prazo de SLA configurado.</p>
        </div>
        <IndicadorSla indicador={semPrazo} ativo={prazoAtivo === semPrazo.id}
          desabilitado={desabilitado} selecionar={selecionarPrazo} />
      </div>}
    </div>
  </section>;
}
