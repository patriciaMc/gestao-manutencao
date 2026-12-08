import { useState } from 'react';
import { Link, Navigate } from 'react-router-dom';
import { api } from '../api/client';
import { useAuth } from '../auth/AuthContext';
import { pode } from '../utils/permissoes';

interface Resumo {
  bens: number;
  unidades: number;
  setores: number;
  conflitos: string[];
  erros: string[];
  totalErros: number;
  porFamilia: { nome: string; quantidade: number }[];
}

const modelo = 'tombamento;descricao;unidade;tipo_unidade;setor;familia;tipo_codigo;tipo_nome;estado_conservacao;grupo;nomenclatura_epublica\r\n';

function baixarModelo() {
  const url = URL.createObjectURL(new Blob(['\uFEFF', modelo], { type: 'text/csv;charset=utf-8' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = 'modelo-importacao-patrimonio.csv';
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function ImportarInventario() {
  const { usuario } = useAuth();
  const [arquivo, setArquivo] = useState<File>();
  const [resumo, setResumo] = useState<Resumo>();
  const [importados, setImportados] = useState<number>();
  const [ocupado, setOcupado] = useState(false);
  const [erro, setErro] = useState('');
  if (!pode(usuario, 'INVENTARIO_GERENCIAR')) return <Navigate to="/inventario" replace />;

  async function enviar(confirmar: boolean) {
    if (!arquivo) return;
    setErro('');
    setOcupado(true);
    const dados = new FormData();
    dados.append('arquivo', arquivo);
    try {
      const resultado = await api.post<Resumo>(`/importacao/cadastro?confirmar=${confirmar}`, dados);
      if (!resultado) throw new Error('A análise e a gravação de planilhas precisam da API do inventário.');
      setResumo(resultado);
      if (confirmar) setImportados(resultado.bens);
    } catch (falha) {
      setErro(falha instanceof Error ? falha.message : 'Falha na importação.');
    } finally {
      setOcupado(false);
    }
  }

  return (
    <div className="page">
      <div className="page-header">
        <h1>Importar Cadastro em Lote</h1>
        <Link className="btn btn-outline" to="/inventario">Voltar ao Inventário</Link>
      </div>
      <section className="equipamento-secao">
        <h2>Planilha de Unidades, Setores e Bens</h2>
        <p>Preencha uma linha por bem. O tombamento identifica o bem. Use o código do Catálogo Patrimonial ou o nome técnico já cadastrado. A família vem do catálogo.</p>
        <button className="btn btn-outline" type="button" onClick={baixarModelo}>Baixar Modelo CSV</button>
        <p>Use CSV UTF-8 ou TSV de até 5 MB.</p>
        <label>
          Arquivo do Inventário
          <input type="file" accept=".csv,.tsv" disabled={ocupado} onChange={(evento) => {
            setArquivo(evento.target.files?.[0]);
            setResumo(undefined);
            setImportados(undefined);
            setErro('');
          }} />
        </label>
        <p><button type="button" className="btn btn-primary" disabled={!arquivo || ocupado || importados !== undefined} onClick={() => void enviar(false)}>Analisar Planilha</button></p>
        {ocupado && <p role="status">Processando Planilha…</p>}
        {erro && <p role="alert">{erro}</p>}
        {importados !== undefined && <p role="status">Importação concluída. {importados} bens cadastrados.</p>}
      </section>
      {resumo && <section className="equipamento-secao">
        <h2>{importados === undefined ? 'Conferência da Importação' : 'Resultado da Importação'}</h2>
        <p>{resumo.bens} bens · {resumo.unidades} novas unidades · {resumo.setores} novos setores</p>
        {resumo.porFamilia.length > 0 && <details open>
          <summary>Bens por Família</summary>
          <ul>{resumo.porFamilia.map(({ nome, quantidade }) => <li key={nome}>{nome} · {quantidade}</li>)}</ul>
        </details>}
        {resumo.conflitos.length > 0 && <details>
          <summary>{resumo.conflitos.length} Tombamentos Já Cadastrados e Ignorados</summary>
          <ul>{resumo.conflitos.map((numero) => <li key={numero}>{numero}</li>)}</ul>
        </details>}
        {resumo.totalErros > 0 && <div role="alert">
          <p>Corrija {resumo.totalErros} linhas na planilha antes de importar.</p>
          <ul>{resumo.erros.map((mensagem) => <li key={mensagem}>{mensagem}</li>)}</ul>
        </div>}
        {importados === undefined && <button type="button" className="btn btn-primary"
          disabled={ocupado || resumo.totalErros > 0 || resumo.bens === 0} onClick={() => void enviar(true)}>Confirmar Importação</button>}
      </section>}
    </div>
  );
}
