import { useState, type FormEvent } from 'react';
import { api } from '../../api/client';
import { formatarMoeda } from '../../utils/format';
import type { RegistroOrcamento } from './dados';

const exibirData = (valor: string) => valor.slice(0, 10).split('-').reverse().join('/');

export function PrecoOrcamento({ registro, atualizar, podePublicar }: {
  registro: RegistroOrcamento; atualizar: () => void; podePublicar: boolean;
}) {
  const [dados, setDados] = useState({
    codigo: '', descricao: registro.dados.descricao, unidade: registro.dados.unidade || 'UN',
    preco: registro.dados.lojas[registro.decisao?.indice ?? 0]?.preco ?? '',
    dataPublicacao: '', referenciaSei: '',
  });
  const [ocupado, setOcupado] = useState(false);
  const [erro, setErro] = useState('');
  const publicada = registro.tabelaPublicada;
  const item = publicada?.itens[0];

  async function publicar(e: FormEvent) {
    e.preventDefault();
    if (ocupado) return;
    setOcupado(true);
    setErro('');
    try {
      await api.post(`/orcamentos/${encodeURIComponent(registro.id)}/publicar-preco`, { ...dados, preco: Number(dados.preco) });
      atualizar();
    } catch (falha) {
      setErro(falha instanceof Error ? falha.message : 'Não foi possível publicar o preço.');
    } finally {
      setOcupado(false);
    }
  }

  if (publicada && item) return <div className="orcamento-decisao">
    <h3>Preço Registrado no Contrato</h3>
    <p><strong>{item.codigo}</strong> · {item.descricao} · {formatarMoeda(Number(item.preco))} por {item.unidade}</p>
    <p>Vigência de {exibirData(publicada.dataBase)} a {exibirData(publicada.validaAte)} · Comunicado {publicada.referenciaSei}</p>
  </div>;
  if (!podePublicar) return null;

  function campo(chave: keyof typeof dados) {
    return { value: dados[chave], onChange: (e: React.ChangeEvent<HTMLInputElement>) =>
      setDados(anterior => ({ ...anterior, [chave]: e.target.value })) };
  }

  return <details className="orcamento-decisao">
    <summary>Registrar Preço no Contrato</summary>
    <p>Informe o item aprovado e o comunicado já publicado no SEI. A vigência é de 90 dias a partir da publicação.</p>
    <form onSubmit={publicar}>
      <fieldset className="orcamentos-campos" disabled={ocupado}>
        <legend>Dados do Preço Aprovado</legend>
        <label className="field">Código do Orçamento<input required maxLength={20} {...campo('codigo')} /></label>
        <label className="field">Descrição do Item<input required minLength={2} maxLength={1000} {...campo('descricao')} /></label>
        <label className="field">Unidade de Medida<input required maxLength={20} {...campo('unidade')} /></label>
        <label className="field">Preço Unitário (R$)<input required type="number" step="0.01" min="0.01" max="1000000000" {...campo('preco')} /></label>
        <label className="field">Data de Publicação no SEI<input required type="date" {...campo('dataPublicacao')} /></label>
        <label className="field">Referência do Comunicado SEI<input required minLength={3} maxLength={160} {...campo('referenciaSei')} /></label>
      </fieldset>
      {erro && <p className="error-banner" role="alert">{erro}</p>}
      <button type="submit" className="btn btn-primary" disabled={ocupado}>{ocupado ? 'Registrando…' : 'Registrar Preço'}</button>
    </form>
  </details>;
}
