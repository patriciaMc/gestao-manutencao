import { type ReactNode, useEffect, useId, useRef, useState } from 'react';
import { api } from '../api/client';
import type { EdicaoAvaliacao } from '../hooks/useEdicaoAvaliacao';
import { CampoPrioridadeCivil } from './PrioridadeCivil';
import type { ItemSinapi, Manutencao, PrioridadeCivil } from '../types';
import { formatarMoeda } from '../utils/format';
import { nomeEquipamento } from '../utils/manutencao';
import { useCategoriasCivis } from '../hooks/useCategoriasCivis';
import { TabelaItens } from './ManutencaoCivil';
import { MultiSelecao } from './MultiSelecao';
import { RequisitosCotacao } from './RequisitosCotacao';
import { rotuloSinapi, SelecaoItem } from './SelecaoItem';

type Executar = (operacao: () => Promise<unknown>) => Promise<void>;

// Tudo o que a avaliação técnica produziu, num único box: parecer, orientações, itens previstos e encerramento.
// Os itens previstos só aparecem até o prestador iniciar; depois viram o relatório de execução.
export function ResumoAvaliacaoTecnica({ m }: { m: Manutencao }) {
  const previstos = m.status === 'AGUARDANDO_EXECUCAO' ? (m.linhasRelatorio ?? []) : [];
  const encerrada = m.status === 'ENCERRADA' && m.motivoEncerramento;
  if (!m.parecerTecnico && !m.parecerVistoria && !m.orientacoesTerceirizada && previstos.length === 0 && !encerrada) return null;
  const tituloEncerramento =
    m.tipoEncerramento === 'DUPLICADO' ? 'Chamado duplicado' : m.tipoEncerramento === 'UNIFICADO' ? 'Chamado unificado' : 'Chamado encerrado';
  return (
    <section className="equipamento-secao" aria-labelledby="resumo-avaliacao-titulo">
      <h3 id="resumo-avaliacao-titulo">Avaliação Técnica</h3>
      <dl className="equipamento-dados equipamento-dados--lateral">
        {m.parecerTecnico && (
          <div>
            <dt>Anotação da Avaliação Técnica</dt>
            <dd className="avaliacao-texto">{m.parecerTecnico}</dd>
          </div>
        )}
        {m.parecerVistoria && (
          <div>
            <dt>Parecer da Vistoria</dt>
            <dd className="avaliacao-texto">{m.parecerVistoria}</dd>
          </div>
        )}
        {m.orientacoesTerceirizada && (
          <div>
            <dt>Orientações para a Terceirizada</dt>
            <dd className="avaliacao-texto">{m.orientacoesTerceirizada}</dd>
          </div>
        )}
        {previstos.length > 0 && (
          <div>
            <dt>Itens Previstos</dt>
            <dd>
              <TabelaItens linhas={previstos} rotulo="Itens Previstos" encaixada />
            </dd>
          </div>
        )}
        {encerrada && (
          <div>
            <dt>{tituloEncerramento}</dt>
            <dd className="avaliacao-texto">
              {m.motivoEncerramento}
              {m.chamadoOriginal && (
                <span className="dado-apoio">
                  Segue no chamado MAN-{String(m.chamadoOriginal.numero).padStart(4, '0')}
                  {m.chamadoOriginal.titulo ? ` · ${m.chamadoOriginal.titulo}` : ''}
                </span>
              )}
            </dd>
          </div>
        )}
      </dl>
    </section>
  );
}

// Nas seções de cima da página, durante a avaliação técnica, os próprios dados do chamado viram campos editáveis
export function LinhasEditaveis({ m, edicao }: { m: Manutencao; edicao: EdicaoAvaliacao }) {
  const { form, setForm, campo } = edicao;
  const civil = m.tipo === 'CIVIL';
  const { categorias } = useCategoriasCivis(civil);
  const linha = (id: string, rotulo: string, controle: ReactNode, larga = false) => (
    <div className={larga ? 'avaliacao-largura-total' : undefined}>
      <dt>
        <label htmlFor={id}>{rotulo}</label>
      </dt>
      <dd>{controle}</dd>
    </div>
  );
  return (
    <>
      {linha(
        'aval-unidade',
        'Unidade',
        <select
          id="aval-unidade"
          value={form.unidadeId}
          disabled={Boolean(edicao.equipamentoId)}
          onChange={(e) => setForm({ ...form, unidadeId: e.target.value, setorIds: [] })}
        >
          {edicao.unidades.length === 0 && <option value={form.unidadeId}>{m.unidade.nome}</option>}
          {edicao.unidades.map((u) => (
            <option key={u.id} value={u.id}>
              {u.nome}
            </option>
          ))}
        </select>,
      )}
      {linha(
        'aval-setor',
        'Setor afetado',
        <MultiSelecao
          id="aval-setor"
          opcoes={edicao.setores}
          valor={form.setorIds}
          onChange={(ids) => setForm({ ...form, setorIds: ids })}
          placeholder="Não informado"
          semOpcoes="Esta unidade não tem setores cadastrados"
        />,
      )}
      {linha('aval-solicitante', 'Solicitado por', <span>{m.solicitante.nome}</span>)}
      {linha('aval-titulo', 'Título', <input id="aval-titulo" maxLength={80} value={form.titulo} onChange={campo('titulo')} />)}
      {!civil &&
        linha(
          'aval-equip-busca',
          'Item',
          <>
            <span>
              {nomeEquipamento(m)}
              <span className="dado-apoio">{m.equipamento?.tombamento}</span>
            </span>
            <span className="avaliacao-linha">
              <input
                id="aval-equip-busca"
                placeholder="Trocar: tombamento ou descrição"
                value={edicao.buscaEquip}
                onChange={(e) => edicao.setBuscaEquip(e.target.value)}
              />
              <button type="button" className="btn btn-outline" disabled={!edicao.buscaEquip.trim()} onClick={() => void edicao.buscarEquipamento()}>
                Buscar
              </button>
            </span>
            {edicao.achados.length > 0 && (
              <select aria-label="Equipamento encontrado" value={edicao.equipamentoId} onChange={(e) => edicao.setEquipamentoId(e.target.value)}>
                <option value="">Manter o Equipamento Atual</option>
                {edicao.achados.map((eq) => (
                  <option key={eq.id} value={eq.id}>
                    {eq.tombamento} · {eq.descricao} ({eq.unidade.nome})
                  </option>
                ))}
              </select>
            )}
          </>,
          true,
        )}
      {civil &&
        linha(
          'aval-categoria',
          'Tipo de Problema',
          <select id="aval-categoria" value={form.categoriaCivilId} onChange={campo('categoriaCivilId')}>
            <option value="">Não Informado</option>
            {categorias.map((c) => (
              <option key={c.id} value={c.id}>
                {c.nome}
              </option>
            ))}
            {/* categoria já desativada continua aparecendo no chamado que a usa */}
            {m.categoriaCivil && !categorias.some((c) => c.id === m.categoriaCivil?.id) && (
              <option value={m.categoriaCivil.id}>{m.categoriaCivil.nome}</option>
            )}
          </select>,
        )}
      {civil && (m.contrato?.prestador.nome || edicao.prestadorId) && linha(
        'aval-prestador-civil', 'Prestador',
        <output id="aval-prestador-civil">{m.contrato?.prestador.nome ?? edicao.prestadores.find((p) => p.id === edicao.prestadorId)?.nome}</output>,
      )}
      {!civil && linha(
        'aval-prestador',
        'Prestador',
        <select id="aval-prestador" value={edicao.prestadorId} onChange={(e) => edicao.trocarPrestador(e.target.value)}>
          <option value="">Selecione…</option>
          {edicao.prestadores.map((p) => (
            <option key={p.id} value={p.id}>
              {p.nome}
            </option>
          ))}
        </select>,
      )}
      {!civil && linha(
        'aval-item',
        'Item do Contrato',
        <select id="aval-item" value={form.contratoItemId} onChange={campo('contratoItemId')} disabled={!edicao.prestadorId}>
          <option value="">Selecione…</option>
          {edicao.itensContrato.map((i) => (
            <option key={i.id} value={i.id} title={i.rotulo}>
              {i.servico} — {i.saldoGlobal ? 'Saldo Global' : 'Saldo'} {formatarMoeda(i.saldo)}
            </option>
          ))}
        </select>,
      )}
      {linha(
        'aval-descricao',
        'Descrição do Problema',
        <textarea id="aval-descricao" rows={3} maxLength={2000} value={form.descricaoProblema} onChange={campo('descricaoProblema')} />,
        true,
      )}
    </>
  );
}

type Destino = 'encerrar' | 'informacoes' | 'dispensa' | null;

export function AvaliacaoTecnica({
  m,
  edicao,
  executar,
  ocupado,
}: {
  m: Manutencao;
  edicao: EdicaoAvaliacao;
  executar: Executar;
  ocupado: boolean;
}) {
  const { ativo, form, campo, semMudanca } = edicao;
  const civil = m.tipo === 'CIVIL';
  const [prioridadeCivil, setPrioridadeCivil] = useState<PrioridadeCivil | ''>(m.prioridadeCivil ?? 'MEDIA');
  const [destino, setDestino] = useState<Destino>(null);
  const [tipoEncerramento, setTipoEncerramento] = useState('ENCERRADO');
  const dialogoOrcamento = useRef<HTMLDialogElement>(null);
  const tituloOrcamento = useId();
  const [erroOrcamento, setErroOrcamento] = useState('');
  const [itensOrcar, setItensOrcar] = useState(['']);
  const instrucoesOrcamento = itensOrcar.map((item) => item.trim()).filter(Boolean)
    .map((item, indice) => `${indice + 1}. ${item}`).join('\n');
  const [motivo, setMotivo] = useState('');
  const [numeroOriginal, setNumeroOriginal] = useState('');
  // O campo do item é também a busca: ao digitar, a lista (datalist) vem filtrada da tabela
  const [textoItem, setTextoItem] = useState('');
  const buscaSinapi = textoItem;
  const [itensSinapi, setItensSinapi] = useState<ItemSinapi[]>([]);
  const [material, setMaterial] = useState({ itemSinapiId: '', quantidade: '' });

  useEffect(() => {
    setDestino(null);
    setMotivo('');
    setNumeroOriginal('');
  }, [m.status]);

  useEffect(() => {
    if (!ativo || !civil) return;
    let vivo = true;
    api
      .get<ItemSinapi[]>(`/sinapi?manutencaoId=${encodeURIComponent(m.id)}&busca=${encodeURIComponent(buscaSinapi.trim())}`)
      .then((l) => vivo && setItensSinapi(l))
      .catch(() => vivo && setItensSinapi([]));
    return () => {
      vivo = false;
    };
  }, [ativo, civil, buscaSinapi, m.id, m.contratoItem?.id]);

  if (!ativo) return null;

  const parecerOk = form.parecerTecnico.trim().length >= 3;
  // Serviço que exige orçamento prévio: só segue ao prestador com orçamento aprovado ou, em risco à vida, justificando
  const exigeOrcamento = civil && m.contratoItem?.servico.exigeOrcamentoPrevio === true && !m.dispensaOrcamentoMotivo && !m.cotacaoAprovadaId;
  const linhas = m.linhasRelatorio ?? [];
  const encerramentoValido = motivo.trim().length >= 3 && (tipoEncerramento === 'ENCERRADO' || Number(numeroOriginal) > 0);

  return (
    <section className="equipamento-secao avaliacao-tecnica" aria-labelledby="avaliacao-titulo">
      <h3 id="avaliacao-titulo">Avaliação Técnica</h3>
      {/* Depois da vistoria o chamado volta à avaliação: o parecer precisa estar à vista de quem vai decidir de novo */}
      {m.parecerVistoria && (
        <dl className="equipamento-dados equipamento-dados--lateral">
          <div>
            <dt>Parecer da Vistoria</dt>
            <dd className="avaliacao-texto">{m.parecerVistoria}</dd>
          </div>
        </dl>
      )}
      {edicao.falhaApoio && (
        <p className="itens-aviso itens-aviso--acao" role="alert">
          {edicao.falhaApoio}
        </p>
      )}

      {civil && (
        <div className="avaliacao-bloco">
          <h4>Itens Previstos</h4>
          <div className="avaliacao-adicionar">
            <SelecaoItem
              ariaLabel="Pesquisar no SINAPI"
              texto={textoItem}
              itens={itensSinapi}
              onTexto={(t) => {
                setTextoItem(t);
                setMaterial((atual) => ({ ...atual, itemSinapiId: '' }));
              }}
              onEscolher={(i) => {
                setTextoItem(rotuloSinapi(i));
                setMaterial((atual) => ({ ...atual, itemSinapiId: i.id }));
              }}
            />
            <input
              aria-label="Quantidade"
              className="avaliacao-qtd"
              inputMode="decimal"
              placeholder="Qtd."
              value={material.quantidade}
              onChange={(e) => setMaterial({ ...material, quantidade: e.target.value })}
            />
            <button
              type="button"
              className="btn btn-outline"
              disabled={ocupado || !material.itemSinapiId || !(Number(material.quantidade.replace(',', '.')) > 0)}
              onClick={() =>
                executar(async () => {
                  await api.post(`/manutencoes/${m.id}/materiais`, {
                    itemSinapiId: material.itemSinapiId,
                    quantidade: Number(material.quantidade.replace(',', '.')),
                  });
                  setMaterial({ itemSinapiId: '', quantidade: '' });
                  setTextoItem('');
                })
              }
            >
              Adicionar
            </button>
          </div>
          {linhas.length > 0 && (
            <TabelaItens
              linhas={linhas}
              rotulo="Itens Previstos"
              encaixada
              ocupado={ocupado}
              onRemover={(l) => executar(() => api.delete(`/manutencoes/${m.id}/materiais/${l.id}`))}
            />
          )}
        </div>
      )}

      <div className="avaliacao-textos">
        <div className="field">
          <label htmlFor="aval-orientacoes">Orientações para a Terceirizada</label>
          <textarea id="aval-orientacoes" rows={2} maxLength={2000} value={form.orientacoesTerceirizada} onChange={campo('orientacoesTerceirizada')} />
        </div>
        <div className="field">
          <label htmlFor="aval-parecer">Anotação da Avaliação Técnica</label>
          <textarea id="aval-parecer" placeholder="Ex.: chamado revisado. Aguardando saldo do contrato." rows={2} maxLength={1000} value={form.parecerTecnico} onChange={campo('parecerTecnico')} />
        </div>
      </div>

      {destino === 'encerrar' && (
        <div className="avaliacao-encerrar" role="group" aria-label="Encerrar chamado">
          <div className="field">
            <label htmlFor="aval-tipo-encerramento">Como Encerrar</label>
            <select id="aval-tipo-encerramento" value={tipoEncerramento} onChange={(e) => setTipoEncerramento(e.target.value)}>
              <option value="ENCERRADO">Encerrado</option>
              <option value="DUPLICADO">Duplicado</option>
              <option value="UNIFICADO">Unificado a Outro Chamado</option>
            </select>
          </div>
          {tipoEncerramento !== 'ENCERRADO' && (
            <div className="field">
              <label htmlFor="aval-original">Chamado Original (Número) *</label>
              <input id="aval-original" inputMode="numeric" placeholder="Ex.: 12" value={numeroOriginal} onChange={(e) => setNumeroOriginal(e.target.value.replace(/\D/g, ''))} />
            </div>
          )}
          <div className="field avaliacao-encerrar-motivo">
            <label htmlFor="aval-motivo">Motivo *</label>
            <input id="aval-motivo" maxLength={500} value={motivo} onChange={(e) => setMotivo(e.target.value)} />
          </div>
        </div>
      )}

      {civil && <dialog className="avaliacao-dialogo-orcamento" aria-labelledby={tituloOrcamento} ref={dialogoOrcamento}>
        <h3 id={tituloOrcamento}>Solicitar Orçamento</h3>
        {itensOrcar.map((item, indice) => <div className="field avaliacao-cotacao-item" key={indice}>
          <label htmlFor={`${tituloOrcamento}-${indice}`}>Item {indice + 1} A Orçar</label>
          <div className="actions-row">
            <input id={`${tituloOrcamento}-${indice}`} placeholder="Descrição, quantidade e especificações" maxLength={500}
              value={item} onChange={(e) => setItensOrcar(itensOrcar.map((valor, i) => i === indice ? e.target.value : valor))} />
            {itensOrcar.length > 1 && <button type="button" className="btn btn-outline" aria-label={`Remover item ${indice + 1}`}
              onClick={() => setItensOrcar(itensOrcar.filter((_, i) => i !== indice))}>Remover</button>}
          </div>
        </div>)}
        <button type="button" className="btn btn-outline" disabled={itensOrcar.length >= 20}
          onClick={() => setItensOrcar([...itensOrcar, ''])}>Adicionar Item</button>
        <RequisitosCotacao />
        {erroOrcamento && <p role="alert">{erroOrcamento}</p>}
        {!edicao.itemEscolhido && <p role="status">A triagem precisa vincular um contrato e um serviço elegível ao chamado para enviar a solicitação.</p>}
        {instrucoesOrcamento.length > 2000 && <p role="alert">Reduza a descrição dos itens para até 2.000 caracteres no total.</p>}
        <div className="avaliacao-acoes">
          <button type="button" className="btn btn-outline" disabled={ocupado} onClick={() => dialogoOrcamento.current?.close()}>Cancelar</button>
          <button type="button" className="btn btn-primary"
            disabled={ocupado || !edicao.itemEscolhido || !prioridadeCivil || instrucoesOrcamento.length < 4 || instrucoesOrcamento.length > 2000}
            onClick={() => {
              setErroOrcamento('');
              void executar(async () => {
                try {
                  if (!semMudanca) await edicao.salvar();
                  await api.post(`/manutencoes/${m.id}/solicitar-orcamento`, { instrucoes: instrucoesOrcamento, prioridadeCivil });
                  setItensOrcar(['']);
                  dialogoOrcamento.current?.close();
                } catch (erro) {
                  setErroOrcamento(erro instanceof Error ? erro.message : 'Não foi possível solicitar o orçamento.');
                  throw erro;
                }
              });
            }}>Enviar Solicitação</button>
        </div>
      </dialog>}

      {destino === 'dispensa' && (
        <div className="avaliacao-encerrar avaliacao-encerrar--simples" role="group" aria-label="Encaminhar sem orçamento">
          <div className="field avaliacao-encerrar-motivo">
            <label htmlFor="aval-dispensa">Qual o Risco à Vida? *</label>
            <textarea id="aval-dispensa" rows={3} maxLength={1000} autoFocus value={motivo} onChange={(e) => setMotivo(e.target.value)} />
          </div>
          <p className="itens-aviso">Exceção: o chamado vai ao prestador sem orçamento prévio, com esta justificativa registrada, e a publicação é feita depois.</p>
        </div>
      )}

      {destino === 'informacoes' && (
        <div className="avaliacao-encerrar avaliacao-encerrar--simples" role="group" aria-label="Pedir informações">
          <div className="field avaliacao-encerrar-motivo">
            <label htmlFor="aval-informacoes">O Que Falta Saber? *</label>
            <input id="aval-informacoes" maxLength={500} autoFocus value={motivo} onChange={(e) => setMotivo(e.target.value)} />
          </div>
          <p className="itens-aviso">O chamado volta à triagem, que fala com o solicitante pelo chat. A escolha do item de contrato será refeita.</p>
        </div>
      )}

      {civil && (destino === null || destino === 'dispensa') &&
        <CampoPrioridadeCivil id="avaliacao-prioridade" valor={prioridadeCivil} onChange={setPrioridadeCivil} />}
      {exigeOrcamento && !destino && (
        <p className="itens-aviso" role="status">
          Este serviço exige orçamento prévio: solicite o orçamento ao prestador. Só em risco à vida o chamado segue sem ele.
        </p>
      )}

      <div className="avaliacao-acoes">
        {destino === 'dispensa' ? (
          <>
            <button type="button" className="btn btn-outline" onClick={() => setDestino(null)}>
              Cancelar
            </button>
            <button
              type="button"
              className="btn btn-primary"
              disabled={ocupado || !prioridadeCivil || motivo.trim().length < 10}
              onClick={() =>
                executar(async () => {
                  if (!semMudanca) await edicao.salvar();
                  await api.post(`/manutencoes/${m.id}/dispensar-orcamento`, { justificativa: motivo.trim(), prioridadeCivil });
                })
              }
            >
              Encaminhar sem Orçamento
            </button>
          </>
        ) : destino === 'informacoes' ? (
          <>
            <button type="button" className="btn btn-outline" onClick={() => setDestino(null)}>
              Cancelar
            </button>
            <button
              type="button"
              className="btn btn-primary"
              disabled={ocupado || motivo.trim().length < 3}
              onClick={() => executar(() => api.post(`/manutencoes/${m.id}/solicitar-informacoes`, { motivo: motivo.trim() }))}
            >
              Devolver à Triagem
            </button>
          </>
        ) : destino === 'encerrar' ? (
          <>
            <button type="button" className="btn btn-outline" onClick={() => setDestino(null)}>
              Cancelar
            </button>
            <button
              type="button"
              className="btn btn-primary"
              disabled={ocupado || !encerramentoValido}
              onClick={() =>
                executar(() =>
                  api.post(`/manutencoes/${m.id}/encerrar`, {
                    tipo: tipoEncerramento,
                    motivo: motivo.trim(),
                    ...(tipoEncerramento !== 'ENCERRADO' ? { chamadoOriginalNumero: Number(numeroOriginal) } : {}),
                  }),
                )
              }
            >
              Confirmar Encerramento
            </button>
          </>
        ) : (
          <>
            <button type="button" className="btn btn-outline avaliacao-acoes-esquerda" disabled={ocupado} onClick={() => { setMotivo(''); setDestino('encerrar'); }}>
              Encerrar Chamado
            </button>
            <button type="button" className="btn btn-outline" disabled={ocupado} onClick={() => { setMotivo(''); setDestino('informacoes'); }}>
              Pedir Informações
            </button>
            <button type="button" className="btn btn-outline" disabled={ocupado} onClick={() => executar(() => api.post(`/manutencoes/${m.id}/marcar-vistoria`, {}))}>
              Marcar Vistoria
            </button>
            {civil && (
              <button type="button" className="btn btn-outline" disabled={ocupado} onClick={() => { setErroOrcamento(''); dialogoOrcamento.current?.showModal(); }}>
                Solicitar Orçamento
              </button>
            )}
            {exigeOrcamento && (
              <button type="button" className="btn btn-outline" disabled={ocupado || !edicao.itemEscolhido} onClick={() => { setMotivo(''); setDestino('dispensa'); }}>
                Encaminhar sem Orçamento (Risco à Vida)
              </button>
            )}
            <button type="button" className="btn btn-outline" disabled={ocupado || semMudanca} onClick={() => executar(edicao.salvar)}>
              Salvar e Manter em Análise
            </button>
            <button
              type="button"
              className="btn btn-outline"
              disabled={ocupado || !parecerOk || exigeOrcamento}
              onClick={() =>
                executar(async () => {
                  if (!semMudanca) await edicao.salvar();
                  await api.post(`/manutencoes/${m.id}/devolver-avaliado`, { parecer: form.parecerTecnico.trim() });
                })
              }
            >
              Aprovar e Devolver à Triagem
            </button>
            <button
              type="button"
              className="btn btn-primary"
              disabled={ocupado || !parecerOk || !edicao.itemEscolhido || exigeOrcamento || (civil && !prioridadeCivil)}
              onClick={() =>
                executar(async () => {
                  if (!semMudanca) await edicao.salvar();
                  await api.post(`/manutencoes/${m.id}/concluir-avaliacao`, { parecer: form.parecerTecnico.trim(), ...(civil && { prioridadeCivil }) });
                })
              }
            >
              Encaminhar ao Prestador
            </button>
          </>
        )}
      </div>
    </section>
  );
}
