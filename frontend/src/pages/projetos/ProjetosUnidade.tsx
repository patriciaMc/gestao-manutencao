import { Link } from 'react-router-dom';
import { useAuth } from '../../auth/AuthContext';
import { pode } from '../../utils/permissoes';
import { useState, type FormEvent } from 'react';
import { api } from '../../api/client';
import { LinkArquivoProtegido } from '../../components/ArquivoProtegido';
import { arquivoPba, dataPba, SITUACOES_LAYOUT, type LayoutProjeto, type UnidadeProjeto } from './dados';

export function PbasDaUnidade({ unidade, atualizar, embutido = false }: {
  unidade: Pick<UnidadeProjeto, 'id' | 'documentosGestao' | 'pba'>; atualizar: () => void; embutido?: boolean;
}) {
  const [adicionando, setAdicionando] = useState(false);
  const [ocupado, setOcupado] = useState(false);
  const [erro, setErro] = useState('');
  const [mensagem, setMensagem] = useState('');

  async function enviar(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault();
    if (ocupado) return;
    const dados = new FormData(evento.currentTarget);
    const arquivo = dados.get('arquivo');
    if (!(arquivo instanceof File) || !arquivo.size || arquivo.size > 2 * 1024 * 1024) {
      setErro('Selecione um arquivo de até 2 MB.');
      return;
    }
    dados.append('tipo', 'PBA');
    setErro('');
    setOcupado(true);
    try {
      await api.post(`/unidades/${unidade.id}/gestao/documentos`, dados);
      setAdicionando(false);
      setMensagem('PBA salva na ficha da unidade.');
      atualizar();
    } catch (falha) {
      setErro(falha instanceof Error ? falha.message : 'Não foi possível salvar a PBA.');
    } finally {
      setOcupado(false);
    }
  }

  return <section className={embutido ? "projeto-documentos-embutidos" : "equipamento-secao projeto-secao"}>
    <header className="projeto-secao-topo">{!embutido && <h3>PBAs da Unidade</h3>}
      {!adicionando && <button className="btn btn-primary" type="button" onClick={() => { setMensagem(''); setAdicionando(true); }}>Anexar PBA Aprovada</button>}
    </header>
    {mensagem && <p role="status">{mensagem}</p>}
    {adicionando && <form className="projeto-formulario" onSubmit={enviar}>
      <fieldset disabled={ocupado}>
        <legend>Documento Aprovado pela Vigilância Sanitária</legend>
        <div className="projeto-campos">
          <label className="field">Título<input name="titulo" required minLength={2} maxLength={160} /></label>
          <label className="field">Referência da Aprovação<input name="referencia" required maxLength={100} /></label>
          <label className="field">Data da Aprovação<input name="data" type="date" required /></label>
        </div>
        <label className="field">Arquivo da PBA
          <input name="arquivo" type="file" required accept=".pdf,.png,.jpg,.jpeg,.webp" />
          <small>PDF, JPEG, PNG ou WebP até 2 MB.</small>
        </label>
        {erro && <p role="alert">{erro}</p>}
        <div className="actions-row">
          <button type="submit" className="btn btn-primary">{ocupado ? 'Salvando…' : 'Salvar PBA'}</button>
          <button type="button" className="btn btn-outline" onClick={() => { setAdicionando(false); setErro(''); }}>Cancelar</button>
        </div>
      </fieldset>
    </form>}
    {!unidade.documentosGestao.length ? <p>Nenhuma PBA anexada à unidade.</p> : <ul className="projeto-lista">
      {unidade.documentosGestao.map(pba => <li key={pba.id}>
        <div><strong>{pba.titulo}</strong><p>{[pba.referencia, dataPba(pba.data)].filter(Boolean).join(' · ')}</p>
          {pba.id === unidade.pba?.documento?.id && <small>Referência dos quantitativos</small>}</div>
        <LinkArquivoProtegido caminho={arquivoPba(unidade.id, pba.id)}>Abrir PBA</LinkArquivoProtegido>
      </li>)}
    </ul>}
  </section>;
}

export function AlteracoesLayoutProjeto({ unidade, atualizar }: { unidade: UnidadeProjeto; atualizar: () => void }) {
  const { usuario } = useAuth();
  const [adicionando, setAdicionando] = useState(false);
  const [registro, setRegistro] = useState<LayoutProjeto>();
  const [erro, setErro] = useState('');
  const [ocupado, setOcupado] = useState(false);

  function abrir(item?: LayoutProjeto) {
    setErro('');
    setRegistro(item);
    setAdicionando(true);
  }

  async function salvar(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault();
    if (ocupado) return;
    const campos = new FormData(evento.currentTarget);
    const dados = {
      titulo: campos.get('titulo'), descricao: campos.get('descricao'), situacao: campos.get('situacao'),
      processoSei: String(campos.get('processoSei') ?? '').trim() || null, pbaId: campos.get('pbaId') || null,
    };
    const rota = `/projetos/unidades/${unidade.id}/layout`;
    setErro('');
    setOcupado(true);
    try {
      if (registro) await api.patch(`${rota}/${registro.id}`, dados);
      else await api.post(rota, dados);
      setAdicionando(false);
      atualizar();
    } catch (falha) {
      setErro(falha instanceof Error ? falha.message : 'Não foi possível salvar a alteração de layout.');
    } finally {
      setOcupado(false);
    }
  }

  return <section className="equipamento-secao projeto-secao">
    <header className="projeto-secao-topo"><h3>Alterações de Layout</h3>
      {!adicionando && <button className="btn btn-primary" type="button" onClick={() => abrir()}>Registrar Alteração</button>}
    </header>
    {adicionando && <form className="projeto-formulario" key={registro?.id ?? 'nova'} onSubmit={salvar}>
      <fieldset disabled={ocupado}>
        <legend>{registro ? 'Editar Alteração de Layout' : 'Nova Alteração de Layout'}</legend>
        <div className="projeto-campos">
          <label className="field">Título<input name="titulo" defaultValue={registro?.titulo} required minLength={3} maxLength={160} /></label>
          <label className="field">Processo SEI<input name="processoSei" defaultValue={registro?.processoSei ?? ''} maxLength={100} /></label>
          <label className="field">Situação
            <select name="situacao" defaultValue={registro?.situacao ?? 'EM_ESTUDO'}>
              {Object.entries(SITUACOES_LAYOUT).map(([valor, texto]) => <option key={valor} value={valor}>{texto}</option>)}
            </select>
          </label>
          <label className="field">PBA Relacionada
            <select name="pbaId" defaultValue={registro?.pba?.id ?? ''}>
              <option value="">A definir</option>
              {unidade.documentosGestao.filter(pba => pba.referencia).map(pba =>
                <option key={pba.id} value={pba.id}>{pba.titulo} · {pba.referencia}</option>)}
            </select>
          </label>
        </div>
        <label className="field">Descrição da Alteração<textarea name="descricao" required minLength={3} maxLength={4000} rows={4}
          defaultValue={registro?.descricao} placeholder="Ambientes, adequações propostas e observações" /></label>
        {erro && <p role="alert">{erro}</p>}
        <div className="actions-row">
          <button type="submit" className="btn btn-primary">{ocupado ? 'Salvando…' : 'Salvar Alteração'}</button>
          <button type="button" className="btn btn-outline" onClick={() => setAdicionando(false)}>Cancelar</button>
        </div>
      </fieldset>
    </form>}
    {!unidade.registrosLayout?.length ? <p>Nenhuma alteração de layout registrada para esta unidade.</p> : <ul className="projeto-lista">
      {unidade.registrosLayout.map(item => <li key={item.id}>
        <div><strong>{item.titulo}</strong> · {SITUACOES_LAYOUT[item.situacao]}
          <p className="projeto-descricao">{item.descricao}</p>
          {item.processoSei && <p>Processo SEI {item.processoSei}</p>}
          {item.pba && <LinkArquivoProtegido caminho={arquivoPba(unidade.id, item.pba.id)}>Abrir PBA Relacionada</LinkArquivoProtegido>}
        </div>
        {!adicionando && <button type="button" className="btn btn-outline" onClick={() => abrir(item)}>Editar</button>}
      </li>)}
    </ul>}
    {!!unidade.programacoesManutencao?.length && <section aria-label="Cronograma de manutenção">
      <h4>Alterações no Cronograma de Manutenção</h4>
      <ul className="projeto-lista">
        {unidade.programacoesManutencao.map(item => <li key={item.id}>
          <div><strong>{item.titulo}</strong>
            <p>{item.canceladaEm ? 'Cancelada' : item.concluidaEm ? 'Concluída' : 'Prevista'} · {dataPba(item.dataPrevista)}</p>
            {item.processoSei && <p>Processo SEI {item.processoSei}</p>}
          </div>
          {pode(usuario, 'MANUTENCAO_TRIAR') && <Link className="btn btn-outline"
            to={`/programacoes/layout?programacaoId=${item.id}${item.modalidade ? `&modalidade=${item.modalidade}` : ''}`}>Abrir Cronograma</Link>}
        </li>)}
      </ul>
    </section>}
  </section>;
}
