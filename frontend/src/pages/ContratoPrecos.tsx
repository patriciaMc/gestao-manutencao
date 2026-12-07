import './ContratoCadastro.css';
import { FormEvent, useEffect, useRef, useState } from 'react';
import { Link, useLocation, useParams, useSearchParams } from 'react-router-dom';
import { api } from '../api/client';
import { useCarga } from '../hooks/useCarga';
import type { Contrato, ItemSinapi, PrestadorServico, TipoItemPreco } from '../types';
import { lerCabecalhoSinapi } from '../utils/cabecalhoSinapi';
import { formatarMoeda } from '../utils/format';

type Tabela = {
  id: string; nome: string; origem: 'SINAPI' | 'ORCAMENTO'; dataBase: string; validaAte: string; ativo?: boolean; emitidaEm?: string | null; localidade?: string | null;
  descontoPercentual: string; bdiPercentual: string; _count: { itens: number };
};
const ITEM_VAZIO = { codigo: '', descricao: '', unidade: '', tipo: 'SERVICO', preco: '', categoria: '' };
const TIPOS: Record<TipoItemPreco, string> = {
  SERVICO: 'Serviço',
  MATERIAL: 'Material',
  COMPOSICAO: 'Composição — instalação e fornecimento',
};
const ORIGEM = { SINAPI: 'SINAPI', ORCAMENTO: 'Orçamento da empresa' };
const data = (iso: string) => iso.slice(0, 10).split('-').reverse().join('/');

function valorComAjustes(preco: string, tabela: Tabela | undefined) {
  const desconto = Number(tabela?.descontoPercentual ?? 0);
  const bdi = Number(tabela?.bdiPercentual ?? 0);
  const descontado = Math.round(Number(preco) * (1 - desconto / 100) * 100) / 100;
  return Math.round(descontado * (1 + bdi / 100) * 100) / 100;
}

export function PrecosEmConfiguracoes() {
  const { dados, carregando, falha, recarregar } = useCarga(
    () => api.get<Contrato[]>('/contratos').then((contratos) =>
      contratos.filter((contrato) => contrato.itens.some((item) => item.modalidade === 'CIVIL'))),
    true, 'Não foi possível consultar os contratos civis.',
  );
  return <section className="gestao-page equipamento-pagina">
    <h2>SINAPI e Orçamentos</h2>
    <section className="equipamento-secao">
      <h3>Selecione o Contrato Civil</h3>
      {carregando && <p role="status">Carregando…</p>}
      {falha && <p role="alert">{falha} <button type="button" className="btn btn-outline" onClick={recarregar}>Tentar Novamente</button></p>}
      {dados?.length === 0 && <p>Cadastre as categorias de cobertura Civil de um contrato para começar.</p>}
      {dados?.map((contrato) => <p key={contrato.id}>
        <Link to={`/configuracoes/servicos/precos/${contrato.id}`}>{contrato.numero} · {contrato.prestador.nome}</Link>
      </p>)}
    </section>
  </section>;
}

export function ContratoPrecos() {
  const { id } = useParams();
  const emConfiguracoes = useLocation().pathname.startsWith('/configuracoes/');
  const { dados: contrato } = useCarga(
    () => api.get<Contrato[]>('/contratos').then((lista) => Array.isArray(lista) ? lista.find((item) => item.id === id) : undefined),
    Boolean(id), 'Não foi possível consultar o contrato.',
  );
  const { dados: prestadores } = useCarga(
    () => api.get<PrestadorServico[]>('/prestadores'), Boolean(contrato), 'Não foi possível consultar o prestador.',
  );
  const permiteSinapi = !Array.isArray(prestadores) ||
    prestadores.find((item) => item.id === contrato?.prestadorId)?.manutencaoPredial !== false;
  const categorias = [...new Set(contrato?.itens.flatMap((item) => item.categoriaCivil ? [item.categoriaCivil.nome] : []) ?? [])];
  const rota = `/contratos/${id}/precos`;
  const { dados, carregando, falha, recarregar } = useCarga(
    () => api.get<Tabela[]>(rota), true, 'Não foi possível consultar as tabelas.',
  );
  const [params] = useSearchParams();
  const [origem, setOrigem] = useState<Tabela['origem']>(params.get('origem') === 'ORCAMENTO' ? 'ORCAMENTO' : 'SINAPI');
  const [nome, setNome] = useState('');
  const [dataBase, setDataBase] = useState('');
  const [emitidaEm, setEmitidaEm] = useState('');
  const [localidade, setLocalidade] = useState('');
  const [validade, setValidade] = useState('');
  const [edicaoValidade, setEdicaoValidade] = useState<{ id: string; data: string }>();
  const [atualizando, setAtualizando] = useState('');
  const [avisoTabela, setAvisoTabela] = useState<{ texto: string; erro?: boolean }>();
  const [bdi, setBdi] = useState('0');
  const [desconto, setDesconto] = useState('0');
  const [tipoPadrao, setTipoPadrao] = useState('');
  const [categoriaPadrao, setCategoriaPadrao] = useState('');
  const [arquivo, setArquivo] = useState<File>();
  const campoArquivo = useRef<HTMLInputElement>(null);
  const [itens, setItens] = useState([{ ...ITEM_VAZIO }]);
  const [enviando, setEnviando] = useState(false);
  const [erro, setErro] = useState('');
  const [sucesso, setSucesso] = useState('');
  const [selecionada, setSelecionada] = useState('');
  const [busca, setBusca] = useState('');
  const [resultado, setResultado] = useState<{ itens?: ItemSinapi[]; falha?: string }>({});

  useEffect(() => {
    if (!permiteSinapi && origem === 'SINAPI') {
      setOrigem('ORCAMENTO');
      setDataBase('');
    }
  }, [origem, permiteSinapi]);

  useEffect(() => {
    if (!selecionada) return;
    let ativo = true;
    const timer = window.setTimeout(() => {
      api.get<ItemSinapi[]>(`${rota}/${selecionada}/itens?busca=${encodeURIComponent(busca.trim())}`)
        .then((lista) => { if (ativo) setResultado({ itens: lista }); })
        .catch(() => { if (ativo) setResultado({ falha: 'Não foi possível consultar os itens.' }); });
    }, 200);
    return () => { ativo = false; window.clearTimeout(timer); };
  }, [rota, selecionada, busca]);

  async function salvar(evento: FormEvent) {
    evento.preventDefault();
    if (enviando) return;
    setErro('');
    setSucesso('');
    setEnviando(true);
    try {
      const campos = { nome: nome.trim(), origem, dataBase, desconto, bdi,
        ...(origem === 'SINAPI' && validade ? { validaAte: validade } : {}),
        ...(origem === 'SINAPI' && emitidaEm ? { emitidaEm } : {}),
        ...(origem === 'SINAPI' && localidade.trim() ? { localidade: localidade.trim() } : {}),
        ...(categoriaPadrao ? { categoria: categoriaPadrao } : {}) };
      let corpo: FormData | Record<string, unknown>;
      if (arquivo) {
        const dadosArquivo = new FormData();
        Object.entries(campos).forEach(([chave, valor]) => dadosArquivo.append(chave, valor));
        dadosArquivo.append('arquivo', arquivo);
        if (tipoPadrao) dadosArquivo.append('tipoPadrao', tipoPadrao);
        corpo = dadosArquivo;
      } else {
        corpo = { ...campos, itens: itens.map((item) => ({ ...item, categoria: item.categoria || undefined, preco: Number(item.preco.replace(',', '.')) })) };
      }
      const tabela = await api.post<Tabela>(rota, corpo);
      setSucesso(`${tabela._count.itens} item(ns) cadastrados. Validade até ${data(tabela.validaAte)}.`);
      setArquivo(undefined);
      if (campoArquivo.current) campoArquivo.current.value = '';
      setNome('');
      setValidade('');
      setEmitidaEm('');
      setLocalidade('');
      setItens([{ ...ITEM_VAZIO }]);
      setBusca('');
      setResultado({});
      setSelecionada(tabela.id);
      recarregar();
    } catch (e) {
      setErro(e instanceof Error ? e.message : 'Não foi possível cadastrar os preços.');
    } finally {
      setEnviando(false);
    }
  }

  async function atualizarTabela(tabela: Tabela, dados: { ativo?: boolean; validaAte?: string }) {
    setAtualizando(tabela.id);
    setAvisoTabela(undefined);
    try {
      await api.patch(`${rota}/${tabela.id}`, dados);
      setEdicaoValidade(undefined);
      setAvisoTabela({ texto: dados.ativo === undefined ? 'Validade atualizada.' :
        dados.ativo ? 'Referência SINAPI ativada.' : 'Referência SINAPI desativada.' });
      recarregar();
    } catch (e) {
      setAvisoTabela({ texto: e instanceof Error ? e.message : 'Não foi possível atualizar a referência.', erro: true });
    } finally {
      setAtualizando('');
    }
  }

  const hoje = new Intl.DateTimeFormat('sv-SE', { timeZone: 'America/Sao_Paulo' }).format(new Date());

  async function escolherArquivo(novoArquivo: File | undefined) {
    setArquivo(novoArquivo);
    if (!novoArquivo || origem !== 'SINAPI') return;
    try {
      const dados = lerCabecalhoSinapi(await novoArquivo.slice(0, 8192).text());
      if (campoArquivo.current?.files?.[0] !== novoArquivo) return;
      if (dados.nome) setNome((atual) => atual || dados.nome!);
      if (dados.dataBase) setDataBase(dados.dataBase);
      if (dados.emitidaEm) setEmitidaEm(dados.emitidaEm);
      if (dados.localidade) setLocalidade(dados.localidade);
      if (dados.validaAte) setValidade(dados.validaAte);
      if (dados.desconto) setDesconto(dados.desconto);
      if (dados.bdi) setBdi(dados.bdi);
    } catch {
      setErro('Não foi possível ler o cabeçalho. Preencha os dados da referência manualmente.');
    }
  }

  const atualizarItem = (indice: number, campo: keyof typeof ITEM_VAZIO, valor: string) =>
    setItens((atuais) => atuais.map((item, i) => i === indice ? { ...item, [campo]: valor } : item));

  const tabelaSelecionada = dados?.find((tabela) => tabela.id === selecionada);

  return <section className="gestao-page equipamento-pagina contrato-precos" aria-labelledby="precos-titulo">
    <div className="page-header">
      <h2 id="precos-titulo">SINAPI e Orçamentos</h2>
      <Link to={emConfiguracoes ? '/configuracoes/servicos/precos' : `/contratos/${id}`} className="btn btn-outline">
        {emConfiguracoes ? 'Voltar aos Contratos Civis' : 'Voltar ao Contrato'}
      </Link>
    </div>
    <form className="equipamento-secao" onSubmit={(evento) => void salvar(evento)}>
      <h3>Cadastrar Tabela de Preços</h3>
      <fieldset className="precos-formulario" disabled={enviando}>
        <div className="novo-equipamento-grade">
          <label className="field">Origem dos Preços
            <select value={origem} onChange={(e) => {
              setOrigem(e.target.value as Tabela['origem']);
              setDataBase('');
              setValidade('');
              setArquivo(undefined);
              if (campoArquivo.current) campoArquivo.current.value = '';
            }}>
              {permiteSinapi && <option value="SINAPI">SINAPI</option>}
              <option value="ORCAMENTO">Orçamento da Empresa</option>
            </select>
          </label>
          <label className="field">{origem === 'SINAPI' ? 'Nome da Referência SINAPI' : 'Nome ou Número do Orçamento'}
            <input value={nome} onChange={(e) => setNome(e.target.value)} maxLength={120} required />
          </label>
          <label className="field">{origem === 'SINAPI' ? 'Mês de Referência' : 'Data de Emissão'}
            <input type={origem === 'SINAPI' ? 'month' : 'date'} value={dataBase} onChange={(e) => setDataBase(e.target.value)} required />
            <small>{origem === 'SINAPI' ? 'A vigência começa no primeiro dia do mês de referência.' : 'Válido por 90 dias corridos a partir da emissão.'}</small>
          </label>
          {origem === 'SINAPI' && <>
            <label className="field">Data de Emissão
              <input type="date" value={emitidaEm} onChange={(e) => setEmitidaEm(e.target.value)} />
            </label>
            <label className="field">Localidade da Referência
              <input value={localidade} maxLength={120} onChange={(e) => setLocalidade(e.target.value)} />
            </label>
            <label className="field">Válida Até
              <input type="date" min={dataBase ? `${dataBase}-01` : undefined} value={validade}
                onChange={(e) => setValidade(e.target.value)} />
              <small>Se ficar em branco, vale até o fim do mesmo mês no ano seguinte.</small>
            </label>
            <label className="field">Desconto Contratual (%)
              <input value={desconto} onChange={(e) => setDesconto(e.target.value)} inputMode="decimal" required />
            </label>
            <label className="field">BDI (%)
              <input value={bdi} onChange={(e) => setBdi(e.target.value)} inputMode="decimal" required />
            </label>
          </>}
          {!!categorias?.length && <label className="field">Categoria Padrão dos Itens
            <select value={categoriaPadrao} onChange={(e) => setCategoriaPadrao(e.target.value)}>
              <option value="">Sem Categoria Padrão</option>
              {categorias.map((categoria) => <option key={categoria}>{categoria}</option>)}
            </select>
            <small>Usada quando o item não informa categoria.</small>
          </label>}
        </div>
        <section className="precos-bloco" aria-labelledby="precos-importar">
          <div className="precos-acoes">
            <h4 id="precos-importar">Importar Itens</h4>
            <a className="btn btn-outline" href={'data:text/csv;charset=utf-8,' + encodeURIComponent('codigo;descricao;unidade;tipo;valor;categoria\nEX-01;Fornecimento e instalação de torneira;UN;COMPOSICAO;120,00;\n')}
              download="modelo-tabela-precos.csv">Baixar Modelo CSV</a>
          </div>
          <label className="field">Arquivo de Itens
            <input ref={campoArquivo} type="file" accept=".csv,.tsv,.txt" aria-describedby="precos-arquivo-ajuda"
              onChange={(e) => void escolherArquivo(e.target.files?.[0])} />
          </label>
          <p id="precos-arquivo-ajuda">Use CSV ou texto tabulado da planilha PCI. No CSV, use SERVICO, MATERIAL ou COMPOSICAO na coluna tipo. A categoria da linha tem prioridade sobre a categoria padrão.</p>
          {arquivo && <label className="field">Tipo Padrão para Itens sem Classificação
            <select value={tipoPadrao} onChange={(e) => setTipoPadrao(e.target.value)}>
              <option value="">O Arquivo Informa o Tipo de Cada Item</option>
              {Object.entries(TIPOS).map(([tipo, rotulo]) => <option key={tipo} value={tipo}>{rotulo}</option>)}
            </select>
          </label>}
        </section>
        {!arquivo && <section className="precos-bloco" aria-labelledby="precos-itens">
          <h4 id="precos-itens">{origem === 'SINAPI' ? 'Itens da Referência SINAPI' : 'Itens do Orçamento'}</h4>
          {itens.map((item, indice) => <div key={indice} className="novo-equipamento-grade precos-item" role="group" aria-label={`Item ${indice + 1}`}>
            <label className="field">Código<input required maxLength={20} value={item.codigo} onChange={(e) => atualizarItem(indice, 'codigo', e.target.value)} /></label>
            <label className="field">Descrição<input required maxLength={1500} value={item.descricao} onChange={(e) => atualizarItem(indice, 'descricao', e.target.value)} /></label>
            <label className="field">Unidade<input required maxLength={20} value={item.unidade} onChange={(e) => atualizarItem(indice, 'unidade', e.target.value)} /></label>
            <label className="field">Tipo<select value={item.tipo} onChange={(e) => atualizarItem(indice, 'tipo', e.target.value)}>
              {Object.entries(TIPOS).map(([tipo, rotulo]) => <option key={tipo} value={tipo}>{rotulo}</option>)}
            </select></label>
            {!!categorias?.length && <label className="field">Categoria
              <select value={item.categoria} onChange={(e) => atualizarItem(indice, 'categoria', e.target.value)}>
                <option value="">Usar Categoria Padrão</option>
                {categorias.map((categoria) => <option key={categoria}>{categoria}</option>)}
              </select>
            </label>}
            <label className="field">Valor Unitário (R$)<input type="number" step="0.01" min="0" required value={item.preco} onChange={(e) => atualizarItem(indice, 'preco', e.target.value)} /></label>
            {itens.length > 1 && <button className="btn btn-outline" type="button" onClick={() => setItens((atuais) => atuais.filter((_, i) => i !== indice))}>Remover Item {indice + 1}</button>}
          </div>)}
          <button type="button" className="btn btn-outline" onClick={() => setItens((atuais) => [...atuais, { ...ITEM_VAZIO }])}>Adicionar Item</button>
        </section>}
        <div className="precos-rodape">
          <button type="submit" className="btn btn-primary">{enviando ? 'Salvando…' : 'Salvar Tabela'}</button>
        </div>
      </fieldset>
      {erro && <p role="alert">{erro}</p>}
      {sucesso && <p role="status">{sucesso}</p>}
    </form>

    <section className="equipamento-secao">
      <h3>Tabelas Cadastradas</h3>
      {avisoTabela && <p role={avisoTabela.erro ? 'alert' : 'status'}>{avisoTabela.texto}</p>}
      {carregando && <p role="status">Carregando tabelas…</p>}
      {falha && <p role="alert">{falha} <button type="button" className="btn btn-outline" onClick={recarregar}>Tentar Novamente</button></p>}
      {dados?.length === 0 && <p>Nenhuma tabela cadastrada.</p>}
      {!!dados?.length && <div className="gestao-tabela-scroll"><table>
        <thead><tr><th>Referência</th><th>Origem</th><th>Válida Até</th><th>Situação</th><th>Desconto</th><th>BDI</th><th>Ações</th></tr></thead>
        <tbody>{dados.map((tabela) => {
          const vencida = tabela.validaAte.slice(0, 10) < hoje;
          const ativa = tabela.ativo !== false;
          const situacao = !ativa ? 'Desativada' : vencida ? 'Vencida' :
            tabela.dataBase.slice(0, 10) > hoje ? 'Programada' : 'Vigente';
          return <tr key={tabela.id}>
            <td>{tabela.nome}
              {(tabela.localidade || tabela.emitidaEm) && <div className="dado-apoio">
                {[tabela.localidade, tabela.emitidaEm && `Emissão ${data(tabela.emitidaEm)}`].filter(Boolean).join(' · ')}
              </div>}
            </td><td>{ORIGEM[tabela.origem]}</td>
            <td>{edicaoValidade?.id === tabela.id ? (
              <form onSubmit={(e) => { e.preventDefault(); void atualizarTabela(tabela, { validaAte: edicaoValidade.data }); }}>
                <input aria-label={`Validade de ${tabela.nome}`} type="date" min={tabela.dataBase.slice(0, 10)}
                  value={edicaoValidade.data} onChange={(e) => setEdicaoValidade({ id: tabela.id, data: e.target.value })} required />
                <button type="submit" className="btn btn-primary" disabled={Boolean(atualizando)}>Salvar Validade</button>
                <button type="button" className="btn btn-outline" disabled={Boolean(atualizando)}
                  onClick={() => setEdicaoValidade(undefined)}>Cancelar</button>
              </form>
            ) : data(tabela.validaAte)}</td>
            <td>{situacao}</td>
            <td>{Number(tabela.descontoPercentual).toLocaleString('pt-BR')}%</td><td>{Number(tabela.bdiPercentual).toLocaleString('pt-BR')}%</td>
            <td><div className="inventario-lista-acoes">
              <button type="button" className="btn btn-outline" aria-pressed={selecionada === tabela.id}
                onClick={() => { setSelecionada(tabela.id); setBusca(''); setResultado({}); }}>Ver {tabela._count.itens} Itens</button>
              {tabela.origem === 'SINAPI' && <>
                <button type="button" className="btn btn-outline" disabled={Boolean(atualizando)}
                  aria-label={`Editar validade de ${tabela.nome}`}
                  onClick={() => setEdicaoValidade({ id: tabela.id, data: tabela.validaAte.slice(0, 10) })}>Editar Validade</button>
                <button type="button" className="btn btn-outline" disabled={Boolean(atualizando) || (!ativa && vencida)}
                  aria-label={`${ativa ? 'Desativar' : 'Ativar'} ${tabela.nome}`}
                  onClick={() => void atualizarTabela(tabela, { ativo: !ativa })}>{ativa ? 'Desativar' : 'Ativar'}</button>
              </>}
            </div></td>
          </tr>;
        })}</tbody>
      </table></div>}
      {selecionada && <div className="field">
        <label htmlFor="precos-busca">Buscar Código, Descrição ou Categoria na Tabela Selecionada</label>
        <input id="precos-busca" value={busca} onChange={(e) => { setBusca(e.target.value); setResultado({}); }} />
        {resultado.falha && <p role="alert">{resultado.falha}</p>}
        {!resultado.itens && !resultado.falha && <p role="status">Consultando itens…</p>}
        {resultado.itens?.length === 0 && <p>Nenhum item encontrado.</p>}
        {!!resultado.itens?.length && <div className="gestao-tabela-scroll"><table>
          <thead><tr><th>Código</th><th>Descrição</th><th>Categoria</th><th>Tipo</th><th>Unidade</th><th>Valor Base</th><th>Valor Aplicado</th></tr></thead>
          <tbody>{resultado.itens.map((item) => <tr key={item.id}><td>{item.codigo}</td><td>{item.descricao}</td>
            <td>{item.categoriaCivil?.nome ?? '—'}</td><td>{TIPOS[item.tipo]}</td><td>{item.unidade}</td><td>{formatarMoeda(item.preco)}</td><td>{formatarMoeda(valorComAjustes(item.preco, tabelaSelecionada))}</td></tr>)}</tbody>
        </table></div>}
      </div>}
    </section>
  </section>;
}
