import { GRUPOS_PERMISSOES, type Permissao } from '../../utils/permissoes';
import { ModelosPermissoesUsuario } from './ModelosPermissoesUsuario';

const PERMISSOES = GRUPOS_PERMISSOES.flatMap(grupo => grupo.permissoes.map(({ id }) => id));
const CATEGORIAS_MANUTENCAO: ReadonlyArray<{ nome: string; ids: ReadonlyArray<(typeof PERMISSOES)[number]> }> = [
  { nome: 'Chamados', ids: ['MANUTENCAO_CONSULTAR', 'MANUTENCAO_ESCREVER'] },
  { nome: 'Triagem', ids: ['MANUTENCAO_TRIAR'] },
  { nome: 'Avaliação Técnica e Vistorias', ids: ['MANUTENCAO_AVALIAR', 'MANUTENCAO_VISTORIAR'] },
  { nome: 'Medição e Gestão', ids: ['MANUTENCAO_MEDICAO_PREPARAR', 'MANUTENCAO_MEDICAO_CONFERIR', 'MANUTENCAO_FISCALIZAR'] },
];
const NIVEIS: ReadonlyArray<{ modulo: string; leitura: Permissao; edicao: Permissao }> = [
  { modulo: 'Planejamento', leitura: 'PLANEJAMENTO_CONSULTAR', edicao: 'PLANEJAMENTO_EDITAR' },
  { modulo: 'Orçamentos', leitura: 'ORCAMENTOS_CONSULTAR', edicao: 'ORCAMENTOS_EDITAR' },
  { modulo: 'Administração · Contratos', leitura: 'CONTRATOS_CONSULTAR', edicao: 'CONTRATOS_GERENCIAR' },
  { modulo: 'Administração · Atas', leitura: 'ATAS_CONSULTAR', edicao: 'ATAS_GERENCIAR' },
  { modulo: 'Administração · Monitoramento', leitura: 'MONITORAMENTO_CONTRATUAL_CONSULTAR', edicao: 'MONITORAMENTO_CONTRATUAL_EDITAR' },
];
const idsComNivel = new Set(NIVEIS.flatMap(({ leitura, edicao }) => [leitura, edicao]));
const [manutencao, ...demaisGrupos] = GRUPOS_PERMISSOES;
const CATEGORIAS = [
  ...CATEGORIAS_MANUTENCAO.map(({ nome, ids }) => ({
    nome: `Manutenção · ${nome}`, opcoes: manutencao.permissoes.filter(({ id }) => ids.includes(id)),
  })),
  ...demaisGrupos.map(({ grupo, permissoes }) => ({ nome: grupo, opcoes: permissoes.filter(({ id }) => !idsComNivel.has(id)) }))
    .filter(({ opcoes }) => opcoes.length > 0),
];

interface Props {
  permissoes: string[];
  bloqueado: boolean;
  onChange: (permissoes: string[]) => void;
  sugestao: { nome: string; permissoes: string[] } | null;
}

export function PermissoesUsuario({ permissoes, bloqueado, onChange, sugestao }: Props) {
  function atualizar(ids: readonly string[], marcada: boolean) {
    onChange(PERMISSOES.filter(id => ids.includes(id) ? marcada : permissoes.includes(id)));
  }

  return (
    <section className="equipamento-secao usuario-permissoes" aria-labelledby="usuario-permissoes-titulo">
      <div className="usuario-permissoes-cabecalho">
        <h3 id="usuario-permissoes-titulo" tabIndex={-1}>Permissões de Acesso</h3>
        <span className="usuario-permissoes-contagem" role="status">
          {permissoes.length} de {PERMISSOES.length} selecionadas
        </span>
      </div>
      <ModelosPermissoesUsuario
        permissoes={permissoes}
        bloqueado={bloqueado}
        onAplicar={ids => onChange(PERMISSOES.filter(id => ids.includes(id)))}
      />
      {sugestao && <button type="button" className="btn btn-outline usuario-permissoes-sugestao"
        disabled={bloqueado || sugestao.permissoes.every(id => permissoes.includes(id))}
        onClick={() => atualizar(sugestao.permissoes, true)}>
        Adicionar Sugestões de {sugestao.nome}
      </button>}
      <fieldset disabled={bloqueado} className="usuario-permissoes-niveis">
        <legend>Nível de Acesso por Área</legend>
        {NIVEIS.map(({ modulo, leitura, edicao }) => (
          <div className="field" key={modulo}>
            <label htmlFor={leitura}>{modulo}</label>
            <select id={leitura} value={permissoes.includes(edicao) ? edicao : permissoes.includes(leitura) ? leitura : ''}
              onChange={e => {
                const nivel = e.target.value;
                onChange(PERMISSOES.filter(id => id === leitura || id === edicao ? id === nivel : permissoes.includes(id)));
              }}>
              <option value="">Sem Acesso</option>
              <option value={leitura}>Somente Leitura</option>
              <option value={edicao}>Editar</option>
            </select>
          </div>
        ))}
      </fieldset>
      <div className="usuario-permissoes-categorias" aria-label="Categorias de Permissões">
        {CATEGORIAS.map(({ nome, opcoes }) => {
          const selecionadas = opcoes.filter(({ id }) => permissoes.includes(id)).length;
          const ids = opcoes.map(({ id }) => id);
          return (
            <details key={nome} className="usuario-permissoes-categoria">
              <summary>
                <strong>{nome}</strong>
                <span className="usuario-permissoes-contagem" data-selecionada={selecionadas > 0}>
                  {selecionadas}/{opcoes.length}
                </span>
              </summary>
              <fieldset disabled={bloqueado} aria-label={nome}>
                <div className="usuario-permissoes-opcoes">
                  {opcoes.map(({ id, rotulo }) => <label key={id} className="permissoes-opcao">
                    <input type="checkbox" checked={permissoes.includes(id)} onChange={e => atualizar([id], e.target.checked)} />
                    {rotulo}
                  </label>)}
                </div>
                {opcoes.length > 1 && <div className="usuario-permissoes-acoes">
                  <button type="button" className="btn btn-outline" disabled={selecionadas === opcoes.length}
                    onClick={() => atualizar(ids, true)}>Marcar Categoria</button>
                  <button type="button" className="btn btn-outline" disabled={!selecionadas}
                    onClick={() => atualizar(ids, false)}>Limpar Categoria</button>
                </div>}
              </fieldset>
            </details>
          );
        })}
      </div>
    </section>
  );
}
