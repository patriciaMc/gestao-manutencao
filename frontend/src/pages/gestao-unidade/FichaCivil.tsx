import { useState, type FormEvent } from 'react';
import { api } from '../../api/client';
import { AcoesEdicao } from './AcoesEdicao';

type Alvo = { id: string; nome: string };
type Dados = Record<string, string | number>;
export type DadosFichaCivil = { unidade?: Dados; edificacoes?: Record<string, Dados>; ambientes?: Record<string, Dados> };
type Tipo = 'UNIDADE' | 'EDIFICACAO' | 'AMBIENTE';
type Campo = { chave: string; rotulo: string; tipo?: 'number' | 'date' | 'textarea'; inteiro?: boolean; minimo?: number; maximo?: number };

const peDireito: Campo = { chave: 'peDireitoM', rotulo: 'Pé-direito Livre (m)', tipo: 'number' };
const referencia: Campo[] = [
  { chave: 'dataLevantamento', rotulo: 'Data do Levantamento', tipo: 'date' },
  { chave: 'fonte', rotulo: 'Fonte ou Referência' },
  { chave: 'observacoes', rotulo: 'Observações para Manutenção', tipo: 'textarea' },
];
const camposEdificacao: Campo[] = [
  { chave: 'areaConstruidaM2', rotulo: 'Área Construída (m²)', tipo: 'number' },
  { chave: 'areaTerrenoM2', rotulo: 'Área do Terreno (m²)', tipo: 'number' },
  { chave: 'areaExternaM2', rotulo: 'Área Externa (m²)', tipo: 'number' },
  peDireito,
  { chave: 'pavimentos', rotulo: 'Quantidade de Pavimentos', tipo: 'number', inteiro: true, minimo: 1, maximo: 200 },
  { chave: 'anoReferencia', rotulo: 'Ano de Construção ou Reforma', tipo: 'number', inteiro: true, minimo: 1000, maximo: 9999 },
  { chave: 'cobertura', rotulo: 'Cobertura e Telhado' },
  { chave: 'fachada', rotulo: 'Fachada' },
  { chave: 'drenagem', rotulo: 'Calhas e Drenagem' },
  { chave: 'acessibilidade', rotulo: 'Acessibilidade e Circulação' },
  { chave: 'acessoServico', rotulo: 'Acesso para Equipes e Materiais' },
  ...referencia,
];
const camposAmbiente: Campo[] = [
  { chave: 'areaUtilM2', rotulo: 'Área Útil (m²)', tipo: 'number' },
  { chave: 'comprimentoM', rotulo: 'Comprimento (m)', tipo: 'number' },
  { chave: 'larguraM', rotulo: 'Largura (m)', tipo: 'number' },
  peDireito,
  { chave: 'pavimento', rotulo: 'Pavimento' },
  { chave: 'piso', rotulo: 'Piso' },
  { chave: 'paredes', rotulo: 'Paredes e Revestimentos' },
  { chave: 'forro', rotulo: 'Forro' },
  ...referencia,
];

function campos(tipo: Tipo) {
  return tipo === 'AMBIENTE' ? camposAmbiente : camposEdificacao;
}

export function dadosPreenchidos(tipo: Tipo, dados: Dados = {}) {
  return campos(tipo).flatMap(({ chave, rotulo, tipo: formato }) => {
    const valor = dados[chave];
    if (valor == null || valor === '') return [];
    return [[rotulo, typeof valor === 'number' ? valor.toLocaleString('pt-BR', { maximumFractionDigits: 3 })
      : formato === 'date' ? valor.split('-').reverse().join('/') : valor]];
  });
}

export function FichaCivil({ rota, inicial, setores, edificacoes, podeEditar }: {
  rota: string; inicial?: DadosFichaCivil; setores: Alvo[]; edificacoes: Alvo[]; podeEditar: boolean;
}) {
  const [ficha, definirFicha] = useState<DadosFichaCivil>(inicial ?? {});
  const [tipo, definirTipo] = useState<Tipo>('UNIDADE');
  const [id, definirId] = useState('');
  const [editando, definirEdicao] = useState(false);
  const [salvando, definirSalvando] = useState(false);
  const [mensagem, definirMensagem] = useState('');
  const [erro, definirErro] = useState('');
  const dados = tipo === 'UNIDADE' ? ficha.unidade : tipo === 'EDIFICACAO' ? ficha.edificacoes?.[id] : ficha.ambientes?.[id];
  const resumo = dadosPreenchidos(tipo, dados);
  const locais = tipo === 'EDIFICACAO' ? edificacoes : setores;

  function mudarAlvo(proximoTipo: Tipo, proximoId = '') {
    definirTipo(proximoTipo);
    definirId(proximoId);
    definirMensagem('');
    definirErro('');
  }

  async function salvar(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault();
    if (!podeEditar || !editando || salvando) return;
    const form = new FormData(evento.currentTarget);
    const entrada: Dados = {};
    for (const campo of campos(tipo)) {
      const valor = String(form.get(campo.chave) ?? '').trim();
      if (valor) entrada[campo.chave] = campo.tipo === 'number' ? Number(valor) : valor;
    }
    definirErro('');
    definirSalvando(true);
    try {
      const salvo = await api.patch<{ fichaCivil: DadosFichaCivil }>(rota, {
        fichaCivil: { tipo, ...(tipo !== 'UNIDADE' && { id }), dados: entrada },
      });
      definirFicha(salvo.fichaCivil);
      definirEdicao(false);
      definirMensagem('Ficha técnica atualizada.');
    } catch (falha) {
      definirErro(falha instanceof Error ? falha.message : 'Não foi possível salvar a ficha técnica.');
    } finally { definirSalvando(false); }
  }

  return <details className="equipamento-secao unidade-detalhe ficha-civil" open>
    <summary><h3>Ficha Técnica para Manutenção Civil</h3></summary>
    <p>Preencha apenas os dados disponíveis. Na visão geral, informe as medidas da área ocupada pela unidade. Registre a fonte ou a data do levantamento.</p>
    <div className="ficha-civil-filtros">
      <label className="field" htmlFor="ficha-civil-tipo">Dados de
        <select id="ficha-civil-tipo" value={tipo} disabled={editando} onChange={e => mudarAlvo(e.target.value as Tipo)}>
          <option value="UNIDADE">Unidade · Visão Geral</option>
          <option value="EDIFICACAO" disabled={!edificacoes.length}>Prédio ou Bloco</option>
          <option value="AMBIENTE" disabled={!setores.length}>Sala ou Setor</option>
        </select>
      </label>
      {tipo !== 'UNIDADE' && <label className="field" htmlFor="ficha-civil-local">{tipo === 'AMBIENTE' ? 'Sala ou Setor' : 'Prédio ou Bloco'}
        <select id="ficha-civil-local" value={id} disabled={editando} onChange={e => mudarAlvo(tipo, e.target.value)}>
          <option value="">Selecione…</option>
          {locais.map(local => <option key={local.id} value={local.id}>{local.nome}</option>)}
        </select>
      </label>}
    </div>
    {(tipo === 'UNIDADE' || id) && <form onSubmit={salvar}>
      {editando ? <fieldset className="ficha-civil-campos" disabled={salvando}>
        <legend className="gestao-sr-only">Dados Técnicos Opcionais</legend>
        {campos(tipo).map(campo => <label className={campo.tipo === 'textarea' ? 'field ficha-civil-observacoes' : 'field'} key={campo.chave}>
          {campo.rotulo}
          {campo.tipo === 'textarea' ? <textarea name={campo.chave} rows={3} maxLength={1500} defaultValue={dados?.[campo.chave]} />
            : <input name={campo.chave} type={campo.tipo ?? 'text'} defaultValue={dados?.[campo.chave]}
              maxLength={campo.tipo ? undefined : 240}
              min={campo.tipo === 'number' ? campo.minimo ?? 0.001 : undefined}
              max={campo.tipo === 'number' ? campo.maximo ?? 10_000_000 : undefined}
              step={campo.tipo === 'number' ? campo.inteiro ? 1 : 'any' : undefined} />}
        </label>)}
      </fieldset> : resumo.length ? <dl className="ficha-civil-resumo">
        {resumo.map(([rotulo, valor]) => <div key={rotulo}><dt>{rotulo}</dt><dd>{valor}</dd></div>)}
      </dl> : <p>Nenhum dado técnico registrado para este local.</p>}
      {erro && <p role="alert" className="error-banner">{erro}</p>}
      {podeEditar && <AcoesEdicao editando={editando} salvando={salvando} editar={() => {
        definirMensagem(''); definirEdicao(true);
      }} cancelar={() => { definirErro(''); definirEdicao(false); }} rotuloSalvar="Salvar Ficha Técnica" />}
    </form>}
    {mensagem && <p role="status">{mensagem}</p>}
  </details>;
}
