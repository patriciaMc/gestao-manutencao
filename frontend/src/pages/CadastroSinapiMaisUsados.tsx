import { useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../api/client';
import { SelecaoItem, rotuloSinapi } from '../components/SelecaoItem';
import { SinapiMaisUsados } from '../components/SinapiMaisUsados';
import { useCarga } from '../hooks/useCarga';
import type { Contrato, ItemSinapi } from '../types';

export function CadastroSinapiMaisUsados() {
  const carga = useCarga(() => api.get<Contrato[]>('/contratos'), true, 'Não foi possível carregar os contratos.');
  const [contratoId, setContrato] = useState('');
  const contratos = carga.dados?.filter(contrato => !contrato.itens.length ||
    contrato.itens.some(item => item.modalidade === 'CIVIL')) ?? [];
  const selecionado = contratos.find(contrato => contrato.id === contratoId) ?? (contratos.length === 1 ? contratos[0] : undefined);
  return <section className="gestao-page medicao-prestador-pagina" aria-labelledby="mais-usados-sinapi-titulo">
    <header className="page-header">
      <h2 id="mais-usados-sinapi-titulo">Códigos SINAPI Mais Usados</h2>
      <Link className="btn btn-outline" to="/medicao/prestador">Voltar à Medição</Link>
    </header>
    <section className="equipamento-secao">
      <label className="field medicao-sinapi-contrato">Contrato
        <select disabled={carga.carregando || contratos.length === 0} value={selecionado?.id ?? ''}
          onChange={evento => setContrato(evento.target.value)}>
          <option value="">Selecione o Contrato</option>
          {contratos.map(contrato => <option key={contrato.id} value={contrato.id}>{contrato.numero}</option>)}
        </select>
      </label>
      {carga.carregando && <p role="status">Carregando contratos…</p>}
      {carga.falha && <p role="alert">{carga.falha} <button className="btn btn-outline" type="button" onClick={carga.recarregar}>Tentar Novamente</button></p>}
      {carga.dados && contratos.length === 0 && <p role="status">Nenhum contrato de manutenção civil disponível.</p>}
      {selecionado && <CodigosDoContrato key={selecionado.id} contrato={selecionado} />}
    </section>
  </section>;
}

function CodigosDoContrato({ contrato }: { contrato: Contrato }) {
  const [busca, setBusca] = useState('');
  const [item, setItem] = useState<ItemSinapi>();
  const termo = busca.trim();
  const resultados = useCarga(() => api.get<ItemSinapi[]>(
    `/sinapi?contratoId=${encodeURIComponent(contrato.id)}&busca=${encodeURIComponent(termo)}&origem=SINAPI`,
  ), Boolean(termo && !item), 'Não foi possível consultar o SINAPI.', termo);
  return <>
    <p>Busque um item da tabela vigente do contrato para deixá-lo disponível nas próximas medições.</p>
    <div className="field medicao-sinapi-busca">
      <label htmlFor="sinapi-codigo-atalho">Código ou Descrição</label>
      <SelecaoItem id="sinapi-codigo-atalho" texto={busca} itens={item || resultados.carregando ? [] : resultados.dados ?? []}
        onTexto={texto => { setBusca(texto); setItem(undefined); }}
        onEscolher={selecionado => { setItem(selecionado); setBusca(rotuloSinapi(selecionado)); }} />
    </div>
    {termo && !item && resultados.carregando && <p role="status">Consultando o SINAPI…</p>}
    {termo && !item && resultados.falha && <p role="alert">{resultados.falha} <button type="button" className="btn btn-outline"
      onClick={resultados.recarregar}>Tentar Novamente</button></p>}
    {termo && !item && resultados.dados?.length === 0 && !resultados.carregando && <p role="status">Nenhum código encontrado na tabela vigente.</p>}
    <SinapiMaisUsados contratoId={contrato.id} contrato={contrato.numero} item={item} />
  </>;
}
