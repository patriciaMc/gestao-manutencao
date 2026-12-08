import { useId, useState } from 'react';
import { api } from '../api/client';
import { useAuth } from '../auth/AuthContext';
import { useCarga } from '../hooks/useCarga';
import type { ItemSinapi } from '../types';
import { chaveMaisUsados, lerMaisUsados, removerMaisUsados } from '../utils/sinapiMaisUsados';

type Favorito = Pick<ItemSinapi, 'codigo' | 'descricao'>;

type Props = {
  chamadoId?: string;
  contratoId: string;
  contrato: string;
  item?: ItemSinapi;
  selecionar?: (item: ItemSinapi) => void;
};

export function SinapiMaisUsados({ chamadoId, contratoId, contrato, item, selecionar }: Props) {
  const id = useId();
  const { usuario } = useAuth();
  const [aberto, setAberto] = useState(!chamadoId);
  const [erro, setErro] = useState('');
  const [mensagem, setMensagem] = useState('');
  const [ocupado, setOcupado] = useState(false);
  const prestador = usuario?.prestadorId || usuario?.id;
  const chave = prestador ? chaveMaisUsados(prestador, contrato) : null;
  const rota = `/sinapi/favoritos?contratoId=${encodeURIComponent(contratoId)}`;
  const carga = useCarga(() => api.get<Favorito[]>(rota), aberto, 'Não foi possível carregar os códigos salvos.', contratoId);
  const locais = chave ? lerMaisUsados(chave) : [];
  const salvos = new Map((carga.dados ?? []).map(codigo => [codigo.codigo, codigo]));
  const codigos = [
    ...salvos.values(),
    ...locais.filter(codigo => !salvos.has(codigo.codigo)),
  ];
  const salvoNoContrato = item && salvos.has(item.codigo);

  async function salvar(selecionado: ItemSinapi) {
    setErro('');
    setMensagem('');
    setOcupado(true);
    try {
      await api.put('/sinapi/favoritos', { contratoId, itemId: selecionado.id });
      setMensagem(`Código ${selecionado.codigo} salvo no contrato.`);
      carga.recarregar();
    } catch (falha) {
      setErro(falha instanceof Error ? falha.message : 'Não foi possível salvar o código.');
    } finally {
      setOcupado(false);
    }
  }

  async function usar(codigo: string) {
    if (!chamadoId || !selecionar) return;
    setErro('');
    setMensagem('');
    setOcupado(true);
    try {
      const atuais = await api.get<ItemSinapi[]>(
        `/sinapi?manutencaoId=${encodeURIComponent(chamadoId)}&codigo=${encodeURIComponent(codigo)}&origem=SINAPI`,
      );
      if (atuais.length > 1) throw new Error('Há mais de uma referência vigente para este código. Escolha a tabela na busca da medição.');
      const atual = atuais[0];
      if (!atual) throw new Error('Código indisponível na tabela vigente para este chamado.');
      selecionar(atual);
    } catch (falha) {
      setErro(falha instanceof Error ? falha.message : 'Não foi possível consultar o código.');
    } finally {
      setOcupado(false);
    }
  }

  async function remover(codigo: string) {
    setErro('');
    setMensagem('');
    setOcupado(true);
    try {
      if (salvos.has(codigo)) await api.delete(`${rota}&codigo=${encodeURIComponent(codigo)}`);
      if (chave && locais.some(item => item.codigo === codigo)) removerMaisUsados(chave, codigo);
      setMensagem(`Código ${codigo} removido dos mais usados.`);
      carga.recarregar();
    } catch (falha) {
      setErro(falha instanceof Error ? falha.message : 'Não foi possível remover o código.');
    } finally {
      setOcupado(false);
    }
  }

  return <section className="sinapi-mais-usados" aria-label="Códigos SINAPI Mais Usados">
    {chamadoId && <button type="button" className="btn btn-outline" aria-expanded={aberto} aria-controls={id}
      onClick={() => setAberto(anterior => !anterior)}>Consultar Códigos Mais Usados</button>}
    {aberto && <div id={id} className="sinapi-mais-usados-conteudo">
      <button type="button" className="btn btn-outline"
        disabled={!item || item.tabelaPreco?.origem === 'ORCAMENTO' || ocupado || Boolean(salvoNoContrato)}
        onClick={() => item && void salvar(item)}>Cadastrar Código Selecionado</button>
      {salvoNoContrato && !mensagem && <small>Esse código já está salvo no contrato.</small>}
      {erro && <p role="alert">{erro}</p>}
      {mensagem && <p role="status">{mensagem}</p>}
      {carga.carregando && <p role="status">Carregando códigos salvos…</p>}
      {carga.falha && <p role="alert">{carga.falha} <button type="button" className="btn btn-outline"
        onClick={carga.recarregar}>Tentar Novamente</button></p>}
      {!carga.carregando && !carga.falha && !codigos.length && <p role="status">Nenhum código cadastrado para este contrato.</p>}
      {codigos.length > 0 && <ul>{codigos.map(({ codigo, descricao }) => <li key={codigo}>
        <span><strong>{codigo}</strong> · {descricao}{!salvos.has(codigo) && <small> · Neste navegador</small>}</span>
        <div className="actions-row">
          {chamadoId && <button type="button" className="btn btn-outline" disabled={ocupado}
            aria-label={`Usar Código ${codigo}`} onClick={() => void usar(codigo)}>Usar Código</button>}
          <button type="button" className="btn btn-outline" disabled={ocupado || carga.carregando || Boolean(carga.falha)}
            aria-label={`Remover Código ${codigo}`} onClick={() => void remover(codigo)}>Remover</button>
        </div>
      </li>)}</ul>}
    </div>}
  </section>;
}
