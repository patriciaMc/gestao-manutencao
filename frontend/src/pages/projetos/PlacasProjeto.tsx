import { useState, type FormEvent } from 'react';
import { api } from '../../api/client';
import { LinkArquivoProtegido } from '../../components/ArquivoProtegido';
import { useCarga } from '../../hooks/useCarga';
import { APLICACOES_PLACAS, dataPba, type ModeloPlaca } from './dados';

export function PlacasProjeto() {
  const carga = useCarga(() => api.get<ModeloPlaca[]>('/projetos/placas'), true, 'Não foi possível consultar os modelos.');
  const [adicionando, setAdicionando] = useState(false);
  const [ocupado, setOcupado] = useState(false);
  const [erro, setErro] = useState('');
  const [aplicacao, setAplicacao] = useState('');
  const [mensagem, setMensagem] = useState('');
  const modelos = (carga.dados ?? []).filter(modelo => !aplicacao || modelo.aplicacao === aplicacao);

  async function salvar(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault();
    if (ocupado) return;
    const dados = new FormData(evento.currentTarget);
    const arquivo = dados.get('arquivo');
    if (!(arquivo instanceof File) || !arquivo.size || arquivo.size > 5 * 1024 * 1024) {
      setErro('Selecione um PDF de até 5 MB.');
      return;
    }
    setErro('');
    setOcupado(true);
    try {
      await api.post('/projetos/placas', dados);
      setAdicionando(false);
      setAplicacao('');
      setMensagem('Modelo e PDF salvos.');
      carga.recarregar();
    } catch (falha) {
      setErro(falha instanceof Error ? falha.message : 'Não foi possível salvar o manual.');
    } finally {
      setOcupado(false);
    }
  }

  return <section className="equipamento-secao projeto-secao">
    <header className="projeto-secao-topo"><h3>Modelos de Placas e Manuais</h3>
      {!adicionando && <button type="button" className="btn btn-primary" onClick={() => { setMensagem(''); setAdicionando(true); }}>Cadastrar modelo ou manual</button>}
    </header>
    {mensagem && <p role="status">{mensagem}</p>}
    {adicionando && <form className="projeto-formulario" onSubmit={salvar}>
      <fieldset disabled={ocupado}>
        <legend>Modelo ou Manual de Placas</legend>
        <div className="projeto-campos">
          <label className="field">Nome<input name="titulo" minLength={3} maxLength={160} required /></label>
          <label className="field">Aplicação
            <select name="aplicacao" required>
              {Object.entries(APLICACOES_PLACAS).map(([valor, texto]) => <option key={valor} value={valor}>{texto}</option>)}
            </select>
          </label>
          <label className="field">Revisão<input name="revisao" maxLength={40} required /></label>
        </div>
        <label className="field">Manual ou Modelo em PDF
          <input name="arquivo" type="file" accept=".pdf,application/pdf" required />
          <small>PDF de até 5 MB.</small>
        </label>
        {erro && <p role="alert">{erro}</p>}
        <div className="actions-row">
          <button type="submit" className="btn btn-primary">{ocupado ? 'Salvando…' : 'Salvar PDF'}</button>
          <button type="button" className="btn btn-outline" onClick={() => { setErro(''); setAdicionando(false); }}>Cancelar</button>
        </div>
      </fieldset>
    </form>}
    {carga.falha && <p role="alert">{carga.falha}</p>}
    {carga.carregando && <p role="status">Carregando modelos…</p>}
    {!!carga.dados?.length && <label className="field projeto-filtro-manual">Filtrar por Aplicação
      <select value={aplicacao} onChange={evento => setAplicacao(evento.target.value)}>
        <option value="">Todas</option>
        {Object.entries(APLICACOES_PLACAS).map(([valor, texto]) => <option key={valor} value={valor}>{texto}</option>)}
      </select>
    </label>}
    {carga.dados && (!modelos.length ? <p>Nenhum modelo ou manual encontrado.</p> : <ul className="projeto-lista">
      {modelos.map(modelo => <li key={modelo.id}>
        <div><strong>{modelo.titulo}</strong><p>{APLICACOES_PLACAS[modelo.aplicacao]} · Revisão {modelo.revisao} · {dataPba(modelo.criadoEm)}</p></div>
        <LinkArquivoProtegido caminho={`/projetos/placas/${modelo.id}/pdf`}>Abrir PDF</LinkArquivoProtegido>
      </li>)}
    </ul>)}
  </section>;
}
