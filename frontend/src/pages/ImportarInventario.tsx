import { useState } from 'react';
import { Link, Navigate } from 'react-router-dom';
import { api } from '../api/client';
import { useAuth } from '../auth/AuthContext';
import { pode } from '../utils/permissoes';

interface Resumo {
  bens: number;
  unidades: number;
  setores: number;
  familias: number;
  tipos: number;
  conflitos: string[];
  erros: string[];
  totalErros: number;
  porFamilia: { nome: string; quantidade: number }[];
}

const modelo = [
  'tombamento;descricao;unidade;tipo_unidade;setor;familia;tipo_codigo;tipo_nome;estado_conservacao;grupo;nomenclatura_epublica',
  'FIC-001;Monitor multiparamétrico;UBSF Jardim Modelo;UBSF;Sala de Observação;Equipamentos Médicos;FIC-MON;Monitor multiparamétrico;BOM;EQUIPAMENTO;',
  'FIC-002;Bomba de infusão;UBSF Jardim Modelo;UBSF;Sala de Observação;Equipamentos de Enfermagem;FIC-BOM;Bomba de infusão;BOM;EQUIPAMENTO;',
  'FIC-003;Cadeira odontológica;UBSF Jardim Modelo;UBSF;Consultório Odontológico;Equipamentos Odontológicos;FIC-CAD;Cadeira odontológica;BOM;EQUIPAMENTO;',
  'FIC-004;Contra-ângulo;UBSF Jardim Modelo;UBSF;Consultório Odontológico;Periféricos Odontológicos;FIC-ANG;Contra-ângulo;BOM;PERIFERICO;',
  'FIC-005;Compressor odontológico;UBSF Jardim Modelo;UBSF;Sala Técnica;Compressores Odontológicos;FIC-COM;Compressor odontológico;BOM;EQUIPAMENTO;',
  'FIC-006;Armário;UBSF Jardim Modelo;UBSF;Recepção;Mobiliário;FIC-ARM;Armário;BOM;EQUIPAMENTO;',
  'FIC-007;Computador;UBSF Jardim Modelo;UBSF;Recepção;Informática;FIC-PC;Computador;BOM;EQUIPAMENTO;',
];

function baixarModelo() {
  const url = URL.createObjectURL(new Blob(['\uFEFF', modelo.join('\r\n')], { type: 'text/csv;charset=utf-8' }));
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
        <p>Preencha uma linha por bem. O tombamento identifica o bem. Informe a família, como Periféricos Odontológicos, e o tipo, como Contra-ângulo.</p>
        <button className="btn btn-outline" type="button" onClick={baixarModelo}>Baixar Modelo CSV</button>
        <p>Use CSV UTF-8 ou TSV de até 5 MB. O modelo contém exemplos fictícios. Apague essas linhas antes de preencher.</p>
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
        <p>{resumo.bens} bens · {resumo.unidades} novas unidades · {resumo.setores} novos setores · {resumo.familias} novas famílias · {resumo.tipos} novos tipos</p>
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
