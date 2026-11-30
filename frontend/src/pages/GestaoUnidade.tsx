import { useState, type FormEvent } from 'react';
import { useParams } from 'react-router-dom';
import { api, baixarArquivoProtegido } from '../api/client';
import { useCarga } from '../hooks/useCarga';
import { ROTULO_TIPO_UNIDADE } from '../utils/format';
import './GestaoUnidade.css';

const TIPOS_RESIDUO = [
  ['COMUM', 'Lixo comum'], ['RECICLAVEL', 'Reciclável'],
  ['PERFUROCORTANTE', 'Perfurocortante'], ['MEDICAMENTOS', 'Resíduos de medicamentos'],
] as const;
const PRESENCA = { DESCONHECIDO: 'Não informado', SIM: 'Sim', NAO: 'Não' } as const;
const CAMPOS_INCENDIO = [
  ['hidrantes', 'Hidrantes'],
  ['bombasIncendio', 'Sistema de bombas de incêndio'],
  ['sprinklers', 'Sprinklers (chuveiros automáticos)'],
] as const;
type Presenca = keyof typeof PRESENCA;
interface Infraestrutura {
  hidrantes: Presenca;
  bombasIncendio: Presenca;
  modeloBombas: string;
  sprinklers: Presenca;
  reservatorios: number[];
  residuos: Array<(typeof TIPOS_RESIDUO)[number][0]>;
}
type Documento = { id: string; tipo: 'PBA' | 'LAUDO'; titulo: string; data: string; formato: string; referencia?: string };
type Unidade = { id: string; nome: string; tipo: string; setores: { id: string; nome: string }[]; dadosGestao: Infraestrutura | null; documentosGestao: Documento[] };
const INICIAL: Infraestrutura = {
  hidrantes: 'DESCONHECIDO', bombasIncendio: 'DESCONHECIDO', modeloBombas: '',
  sprinklers: 'DESCONHECIDO', reservatorios: [], residuos: [],
};

export function GestaoUnidade({ minha }: { minha?: boolean }) {
  const { id } = useParams();
  const rota = `/unidades/${minha ? 'minha' : encodeURIComponent(id ?? '')}/gestao`;
  const carga = useCarga(() => api.get<Unidade>(rota), true, 'Não foi possível carregar os dados da unidade.');
  if (carga.carregando) return <p role="status">Carregando unidade…</p>;
  if (!carga.dados || carga.falha) return <p role="alert">{carga.falha ?? 'Unidade não encontrada.'}</p>;
  return <DadosDaUnidade key={carga.dados.id} unidade={carga.dados} rota={rota} minha={Boolean(minha)} />;
}

function DadosDaUnidade({ unidade, rota, minha }: { unidade: Unidade; rota: string; minha: boolean }) {
  const [infra, setInfra] = useState(unidade.dadosGestao ?? INICIAL);
  const [reservatorios, setReservatorios] = useState((unidade.dadosGestao?.reservatorios ?? []).join('\n'));
  const [documentos, setDocumentos] = useState(unidade.documentosGestao);
  const [busca, setBusca] = useState('');
  const [tipoDocumento, setTipoDocumento] = useState('LAUDO');
  const [mensagem, setMensagem] = useState('');
  const [erro, setErro] = useState('');
  const [salvando, setSalvando] = useState(false);

  async function salvarInfra(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault();
    setErro('');
    setMensagem('');
    const capacidades = reservatorios.split('\n').map((linha) => linha.trim()).filter(Boolean);
    if (capacidades.some((linha) => !/^\d+(?:[,.]\d+)?$/.test(linha) || Number(linha.replace(',', '.')) <= 0)) {
      setErro('Informe a capacidade em litros, com um valor positivo por linha.');
      return;
    }
    setSalvando(true);
    try {
      const salvo = await api.patch<Infraestrutura>(rota, { ...infra,
        modeloBombas: infra.bombasIncendio === 'SIM' ? infra.modeloBombas : '',
        reservatorios: capacidades.map((linha) => Number(linha.replace(',', '.'))),
      });
      setInfra(salvo);
      setMensagem('Dados da unidade salvos.');
    } catch (falha) {
      setErro(falha instanceof Error ? falha.message : 'Não foi possível salvar os dados.');
    } finally {
      setSalvando(false);
    }
  }

  async function anexar(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault();
    const formulario = evento.currentTarget;
    const dados = new FormData(formulario);
    const arquivo = dados.get('arquivo');
    setErro('');
    setMensagem('');
    if (!(arquivo instanceof File) || arquivo.size > 2 * 1024 * 1024) { setErro('Selecione um arquivo de até 2 MB.'); return; }
    setSalvando(true);
    try {
      const salvo = await api.post<Documento>(rota + '/documentos', dados);
      setDocumentos((lista) => [salvo, ...lista].sort((a, b) => b.data.localeCompare(a.data)));
      formulario.reset();
      setTipoDocumento('LAUDO');
      setMensagem('Documento registrado.');
    } catch (falha) {
      setErro(falha instanceof Error ? falha.message : 'Não foi possível anexar o documento.');
    } finally {
      setSalvando(false);
    }
  }

  async function baixar(documento: Documento) {
    setErro('');
    try {
      const url = await baixarArquivoProtegido(`${rota}/documentos/${documento.id}`);
      const link = document.createElement('a');
      link.href = url;
      link.download = `${documento.titulo}.${documento.formato}`;
      link.click();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch (falha) {
      setErro(falha instanceof Error ? falha.message : 'Não foi possível baixar o documento.');
    }
  }

  const normalizar = (texto: string) => texto.normalize('NFD').replace(/\p{M}/gu, '').toLocaleLowerCase('pt-BR');
  const termo = normalizar(busca.trim());
  const setoresVisiveis = unidade.setores.filter(({ nome }) => normalizar(nome).includes(termo));

  return <section className="gestao-page equipamento-pagina gestao-unidade" aria-labelledby="gestao-unidade-titulo">
    <header className="page-header">
      <div>
        <h2 id="gestao-unidade-titulo">{minha ? 'Minha unidade' : 'Gestão da unidade'}</h2>
        <p className="unidade-identificacao"><strong>{unidade.nome}</strong> · {ROTULO_TIPO_UNIDADE[unidade.tipo] ?? unidade.tipo}</p>
      </div>
    </header>
    {mensagem && <p role="status">{mensagem}</p>}
    {erro && <p role="alert" className="error-banner">{erro}</p>}
    <section className="equipamento-secao" aria-labelledby="unidade-setores">
      <div className="unidade-secao-topo">
        <h3 id="unidade-setores">Salas e setores</h3>
        <span>{termo ? `${setoresVisiveis.length} de ${unidade.setores.length}` : unidade.setores.length} {unidade.setores.length === 1 ? 'local' : 'locais'}</span>
      </div>
      {unidade.setores.length > 0 && <label className="field unidade-busca">Buscar sala ou setor
        <input type="search" value={busca} onChange={(e) => setBusca(e.target.value)} />
      </label>}
      {setoresVisiveis.length > 0 ? <ul className="unidade-setores-lista">
        {setoresVisiveis.map(({ id, nome }) => <li key={id}>{nome}</li>)}
      </ul> : <p className="unidade-texto-secundario">{unidade.setores.length
        ? 'Nenhuma sala ou setor encontrado para essa busca.'
        : 'Nenhuma sala ou setor cadastrado no Inventário.'}</p>}
    </section>
    <form className="equipamento-secao" onSubmit={salvarInfra}>
      <h3>Infraestrutura e resíduos</h3>
      <fieldset className="unidade-grupo">
        <legend>Proteção contra incêndio</legend>
        <div className="unidade-campos">
        {CAMPOS_INCENDIO.map(([campo, rotulo]) => <label key={campo} className="field">{rotulo}
          <select value={infra[campo]} onChange={(e) => setInfra({ ...infra, [campo]: e.target.value })}>
            {Object.entries(PRESENCA).map(([valor, nome]) => <option key={valor} value={valor}>{nome}</option>)}
          </select></label>)}
        {infra.bombasIncendio === 'SIM' && <label className="field">Modelos das bombas de incêndio
          <input value={infra.modeloBombas} maxLength={240} onChange={(e) => setInfra({ ...infra, modeloBombas: e.target.value })} /></label>}
        </div>
      </fieldset>
      <fieldset className="unidade-grupo">
        <legend>Abastecimento de água</legend>
        <label className="field unidade-capacidades">Capacidade das caixas-d’água em litros
          <textarea rows={3} value={reservatorios} onChange={(e) => setReservatorios(e.target.value)} />
          <small>Informe a capacidade de cada caixa, uma por linha.</small>
        </label>
      </fieldset>
      <fieldset className="unidade-grupo"><legend>Resíduos gerados na unidade</legend>
        <div className="unidade-campos">
        {TIPOS_RESIDUO.map(([tipo, rotulo]) => <label className="checkbox-linha" key={tipo}>
          <input type="checkbox" checked={infra.residuos.includes(tipo)} onChange={(e) => setInfra({ ...infra,
            residuos: e.target.checked ? [...infra.residuos, tipo] : infra.residuos.filter((r) => r !== tipo),
          })} />{rotulo}
        </label>)}
        </div>
      </fieldset>
      <button type="submit" className="btn btn-primary" disabled={salvando}>Salvar dados da unidade</button>
    </form>
    <section className="equipamento-secao">
      <h3>PBA aprovado pela Vigilância Sanitária e laudos</h3>
      <div className="unidade-campos unidade-documentos">
      {(['PBA', 'LAUDO'] as const).map((tipo) => <div key={tipo}>
        <h4>{tipo === 'PBA' ? 'Plantas aprovadas' : 'Laudos da unidade'}</h4>
        {documentos.some((item) => item.tipo === tipo) ? <ul>{documentos.filter((item) => item.tipo === tipo).map((item) =>
          <li key={item.id}><button type="button" className="btn btn-outline" onClick={() => void baixar(item)}>{item.titulo}</button>
            {' · '}{item.data.slice(0, 10).split('-').reverse().join('/')}{item.referencia && ` · ${item.referencia}`}</li>)}</ul>
          : <p>Nenhum documento registrado.</p>}
      </div>)}
      </div>
      <form className="unidade-anexo" onSubmit={anexar}>
        <div className="unidade-campos">
          <label className="field">Tipo de documento<select name="tipo" value={tipoDocumento} onChange={(e) => setTipoDocumento(e.target.value)}>
            <option value="LAUDO">Laudo</option>{!minha && <option value="PBA">PBA aprovado</option>}
          </select></label>
          <label className="field">Título<input name="titulo" required maxLength={160} /></label>
          <label className="field">{tipoDocumento === 'PBA' ? 'Data da aprovação' : 'Data do laudo'}<input name="data" type="date" required /></label>
          <label className="field">{tipoDocumento === 'PBA' ? 'Referência da aprovação' : 'Referência'}<input name="referencia" required={tipoDocumento === 'PBA'} maxLength={100} /></label>
          <label className="field">Arquivo<input name="arquivo" required type="file" accept=".pdf,.jpeg,.jpg,.png,.webp" />
            <small>PDF, JPEG, PNG ou WebP de até 2 MB.</small>
          </label>
        </div>
        <button type="submit" className="btn btn-outline" disabled={salvando}>Anexar documento</button>
      </form>
    </section>
  </section>;
}
