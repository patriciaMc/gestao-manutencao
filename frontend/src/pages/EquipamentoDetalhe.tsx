import { acessosOperacao } from './operacao/acesso';
import { NumeroChamado } from '../components/NumeroChamado';
import { useEffect, useState, type FormEvent } from 'react';
import { Link, useParams } from 'react-router-dom';
import { api } from '../api/client';
import { useAuth } from '../auth/AuthContext';
import { HistoricoRecolhivel } from '../components/HistoricoRecolhivel';
import { QrCodeEquipamento } from '../components/QrCodeEquipamento';
import type { Equipamento } from '../types';
import {
  codigoManutencao,
  codigoSolicitacao,
  formatarData,
  formatarMoeda,
  ROTULO_ESTADO,
  ROTULO_MOVIMENTACAO,
  ROTULO_STATUS_EQUIPAMENTO,
} from '../utils/format';
import { EsqueletoDetalhe } from '../components/Esqueletos';
import { LocalizacaoEquipamento } from '../components/LocalizacaoEquipamento';
import { localDaEtiqueta } from '../utils/etiquetasInventario';
import { pode } from '../utils/permissoes';
import { DepreciacaoEquipamento } from '../components/DepreciacaoEquipamento';
import { LinkArquivoProtegido } from '../components/ArquivoProtegido';
import { StatusPill } from '../components/StatusPill';

export function EquipamentoDetalhe() {
  const { id } = useParams();
  const { usuario } = useAuth();
  const [equipamento, setEquipamento] = useState<Equipamento | null>(null);
  const [editandoLocal, setEditandoLocal] = useState(false);
  const [valorEmEdicao, setValorEmEdicao] = useState<string | null>(null);
  const [salvandoValor, setSalvandoValor] = useState(false);
  const [erroValor, setErroValor] = useState('');
  const [erro, setErro] = useState<string | null>(null);

  useEffect(() => {
    if (!id) return;
    api
      .get<Equipamento>(`/equipamentos/${id}`)
      .then(setEquipamento)
      .catch((e) => setErro(e instanceof Error ? e.message : 'Não foi possível carregar o equipamento.'));
  }, [id]);

  if (erro) {
    return (
      <section className="gestao-page equipamento-pagina">
        <div className="error-banner" role="alert">{erro}</div>
      </section>
    );
  }

  if (!equipamento) {
    return <EsqueletoDetalhe rotulo="Carregando equipamento…" />;
  }

  const localEtiqueta = localDaEtiqueta(equipamento);
  const unidadeProprietaria = usuario?.perfil === 'UNIDADE' && equipamento.unidade.id === usuario.unidadeId;
  const podeAbrirManutencao = (unidadeProprietaria || pode(usuario, 'MANUTENCAO_ESCREVER')) &&
    (equipamento.tipoEquipamento.permiteCorretiva !== false || equipamento.tipoEquipamento.permitePreventiva !== false);

  const fluxo = equipamento.fluxoPatrimonial;
  const manutencoes = equipamento.manutencoes ?? [];
  const requisitos = [
    equipamento.tipoEquipamento.requerEletrica && 'Elétrica',
    equipamento.tipoEquipamento.requerHidraulica && 'Hidráulica',
    equipamento.tipoEquipamento.requerRede && 'Rede / Tecnologia',
  ].filter(Boolean);

  async function salvarValor(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault();
    if (!id || valorEmEdicao === null || salvandoValor) return;
    setSalvandoValor(true);
    setErroValor('');
    try {
      const atualizado = await api.patch<Equipamento>(`/equipamentos/${id}`, {
        valorAquisicao: valorEmEdicao === '' ? null : Number(valorEmEdicao),
      });
      setEquipamento((atual) => atual?.id === id ? { ...atual, valorAquisicao: atualizado.valorAquisicao } : atual);
      setValorEmEdicao(null);
    } catch (falha) {
      setErroValor(falha instanceof Error ? falha.message : 'Não foi possível salvar o valor de aquisição.');
    } finally {
      setSalvandoValor(false);
    }
  }

  return (
    <section className="gestao-page equipamento-pagina" aria-labelledby="equipamento-titulo">
      <div className="equipamento-pagina-cabecalho">
        <div>
          <div className="equipamento-titulo-linha">
            <h2 id="equipamento-titulo">{equipamento.tipoEquipamento.nome}</h2>
            <StatusPill valor={equipamento.status}>{ROTULO_STATUS_EQUIPAMENTO[equipamento.status]}</StatusPill>
          </div>
          <div className="equipamento-tombamento-linha">
            <span className="equipamento-tombamento">Tombamento {equipamento.tombamento}</span>
            {acessosOperacao(usuario).historico && <Link className="btn btn-outline" to={`/historico-do-bem/${equipamento.id}`}>
              Histórico e Comunicação do Bem
            </Link>}
            <QrCodeEquipamento
              key={equipamento.id}
              equipamentoId={equipamento.id}
              tombamento={equipamento.tombamento}
              descricao={equipamento.tipoEquipamento.nome}
              unidade={localEtiqueta.unidade}
              setor={localEtiqueta.setor}
            />
          </div>
        </div>
        {pode(usuario, 'INVENTARIO_GERENCIAR') && equipamento.status === 'ATIVO' && !equipamento.unidadeTemporaria &&
          <button type="button" className="btn btn-outline" disabled={editandoLocal} onClick={() => setEditandoLocal(true)}>
            Alterar Localização
          </button>}
        {equipamento.status === 'ATIVO' && !equipamento.unidadeTemporaria && (unidadeProprietaria || podeAbrirManutencao) && (
            <div className="inventario-lista-acoes">
              {unidadeProprietaria && <Link className="btn btn-outline" to={`/solicitacoes/nova?equipamento=${equipamento.id}`}>
                Abrir Solicitação
              </Link>}
              {podeAbrirManutencao && <Link className="btn btn-outline" to={`/solicitacoes/nova?modulo=equipamentos&tipo=MANUTENCAO&equipamento=${equipamento.id}`}>
                Abrir Manutenção
              </Link>}
            </div>
          )}
      </div>

      <div className="equipamento-detalhe-layout">
        <div className="equipamento-detalhe-principal">
          {editandoLocal && <LocalizacaoEquipamento equipamento={equipamento}
            salvar={(atualizado) => { setEquipamento(atualizado); setEditandoLocal(false); }}
            cancelar={() => setEditandoLocal(false)} />}
          <section className="equipamento-secao">
            <h3>Informações do Equipamento</h3>
            <dl className="equipamento-dados">
              <div>
                <dt>Tipo de Equipamento</dt>
                <dd>{equipamento.tipoEquipamento.nome}</dd>
              </div>
              {equipamento.nomenclaturaEpublica && <div><dt>Nomenclatura do EPública</dt><dd>{equipamento.nomenclaturaEpublica}</dd></div>}
              {equipamento.descricao && equipamento.descricao !== equipamento.tipoEquipamento.nome && (
                <div>
                  <dt>Descrição do Cadastro Anterior</dt>
                  <dd>{equipamento.descricao}</dd>
                </div>
              )}
              <div>
                <dt>Tombamento</dt>
                <dd>{equipamento.tombamento}</dd>
              </div>
              <div>
                <dt>Estado de Conservação</dt>
                <dd>{ROTULO_ESTADO[equipamento.estadoConservacao]}</dd>
              </div>
              <div>
                <dt>Data de Aquisição</dt>
                <dd>{formatarData(equipamento.dataAquisicao)}</dd>
              </div>
              <div>
                <dt>Valor de Aquisição</dt>
                <dd>
                  {valorEmEdicao === null ? <>
                    {formatarMoeda(equipamento.valorAquisicao)}
                    {(usuario?.perfil === 'GALPAO' || pode(usuario, 'INVENTARIO_GERENCIAR')) && (
                      <div className="actions-row">
                        <button type="button" className="btn btn-outline"
                          onClick={() => setValorEmEdicao(String(equipamento.valorAquisicao ?? ''))}>
                          Editar Valor de Aquisição
                        </button>
                      </div>
                    )}
                  </> : <form className="field" onSubmit={salvarValor}>
                    <label htmlFor="equipamento-valor">Valor de Aquisição (R$)</label>
                    <input id="equipamento-valor" type="number" min="0" max="9999999999.99" step="0.01"
                      inputMode="decimal" value={valorEmEdicao} disabled={salvandoValor}
                      onChange={(e) => setValorEmEdicao(e.target.value)} />
                    {erroValor && <p role="alert">{erroValor}</p>}
                    <div className="actions-row">
                      <button type="submit" className="btn btn-primary" disabled={salvandoValor}>Salvar Valor</button>
                      <button type="button" className="btn btn-outline" disabled={salvandoValor}
                        onClick={() => { setErroValor(''); setValorEmEdicao(null); }}>Cancelar</button>
                    </div>
                  </form>}
                </dd>
              </div>
              <div>
                <dt>Origem do Recurso</dt>
                <dd>{equipamento.emendaParlamentar ? 'Emenda parlamentar' : 'Regular'}</dd>
              </div>
            </dl>
          </section>

          {pode(usuario, 'INVENTARIO_GERENCIAR') && (
            <DepreciacaoEquipamento key={`${equipamento.id}-${equipamento.valorAquisicao}`} valorAquisicao={equipamento.valorAquisicao} />
          )}

          {equipamento.observacoes && (
            <section className="equipamento-secao">
              <h3>Observações</h3>
              <p>{equipamento.observacoes}</p>
            </section>
          )}

          <section className="equipamento-secao" aria-labelledby="fluxo-patrimonio-titulo">
            <h3 id="fluxo-patrimonio-titulo">Chamados e Substituição deste Patrimônio</h3>
            {requisitos.length > 0 && <p><strong>Infraestrutura de Instalação</strong> · {requisitos.join(', ')}</p>}
            {requisitos.length > 0 && equipamento.status === 'ATIVO' && !equipamento.unidadeTemporaria &&
              pode(usuario, 'MANUTENCAO_TRIAR') && <p>
                <Link className="btn btn-outline"
                  to={`/programacoes/layout/nova?modalidade=CIVIL&unidadeId=${equipamento.unidade.id}&equipamentoId=${equipamento.id}`}>
                  Programar Preparação para Instalação
                </Link>
              </p>}
            {!!manutencoes.length && <ul className="historico-lista">
              {manutencoes.map((chamado) => <li key={chamado.id}>
                <Link to={`/manutencoes/${chamado.id}`}>
                  {chamado.numero != null && <NumeroChamado codigo={codigoManutencao(chamado.numero)} />}{chamado.titulo || chamado.descricaoProblema}
                </Link>
                {chamado.laudoBaixa && <> · <LinkArquivoProtegido caminho={chamado.laudoBaixa}>Laudo de baixa em PDF</LinkArquivoProtegido></>}
              </li>)}
            </ul>}
            {fluxo?.origem && <p>
              <strong>Recebido por Substituição</strong>{' · '}
              <Link to={`/solicitacoes/${fluxo.origem.id}`}>{codigoSolicitacao(fluxo.origem.numero)}</Link>
              {fluxo.origem.anterior && <> · Bem anterior{' '}
                <Link to={`/inventario/${fluxo.origem.anterior.id}`}>{fluxo.origem.anterior.tombamento} · {fluxo.origem.anterior.descricao}</Link>
              </>}
            </p>}
            {fluxo?.substituicoes.map((pedido) => <div key={pedido.id}>
              <p><strong>Solicitação de Substituição</strong> · <Link to={`/solicitacoes/${pedido.id}`}>{codigoSolicitacao(pedido.numero)}</Link></p>
              {pedido.itensGerados.map((bem) => <p key={bem.id}>Bem substituto{' '}
                <Link to={`/inventario/${bem.id}`}>{bem.tombamento} · {bem.descricao}</Link>
              </p>)}
            </div>)}
            {fluxo?.instalacoesLayout?.map((item) => <p key={item.id}>
              <strong>Preparação para Instalação</strong> · <Link to={`/programacoes/layout?modalidade=${item.modalidade ?? 'CIVIL'}&programacaoId=${item.id}`}>{item.titulo}</Link>
              {' · '}{item.concluidaEm ? 'Concluída' : 'Programada'}
            </p>)}
            {!manutencoes.length && !fluxo?.origem && !fluxo?.substituicoes.length && !fluxo?.instalacoesLayout?.length &&
              <p className="dado-apoio">Nenhum chamado ou substituição vinculado a este patrimônio.</p>}
          </section>

          <HistoricoRecolhivel id="historico-equipamento">
            {(equipamento.movimentacoes ?? []).length === 0 ? (
              <div className="equipamento-historico-vazio">Sem movimentações registradas.</div>
            ) : (
              <ol className="equipamento-historico historico-lista">
                {(equipamento.movimentacoes ?? []).map((movimentacao) => (
                  <li className="equipamento-evento" key={movimentacao.id}>
                    <div>
                      <strong>{ROTULO_MOVIMENTACAO[movimentacao.tipo] ?? movimentacao.tipo}</strong>
                      <p>{movimentacao.descricao}</p>
                      <p>
                        <time dateTime={movimentacao.criadoEm}>{formatarData(movimentacao.criadoEm)}</time>
                      </p>
                    </div>
                  </li>
                ))}
              </ol>
            )}
          </HistoricoRecolhivel>
        </div>

        <aside className="equipamento-detalhe-lateral" aria-label="Resumo do equipamento">
          <section className="equipamento-secao">
            <h3>Situação</h3>
            <dl className="equipamento-dados equipamento-dados--lateral">
              <div>
                <dt>Status</dt>
                <dd>{ROTULO_STATUS_EQUIPAMENTO[equipamento.status]}</dd>
              </div>
              <div>
                <dt>Conservação</dt>
                <dd>{ROTULO_ESTADO[equipamento.estadoConservacao]}</dd>
              </div>
            </dl>
          </section>

          <section className="equipamento-secao">
            <h3>Localização</h3>
            <dl className="equipamento-dados equipamento-dados--lateral">
              <div>
                <dt>Unidade Responsável</dt>
                <dd>{equipamento.unidade.nome}</dd>
              </div>
              {equipamento.setor && <div><dt>Setor na Unidade Proprietária</dt><dd>{equipamento.setor.nome}</dd></div>}
              {equipamento.unidadeTemporaria && (
                <div>
                  <dt>Localização Temporária</dt>
                  <dd>{equipamento.unidadeTemporaria.nome}</dd>
                </div>
              )}
            </dl>
          </section>

        </aside>
      </div>
    </section>
  );
}
