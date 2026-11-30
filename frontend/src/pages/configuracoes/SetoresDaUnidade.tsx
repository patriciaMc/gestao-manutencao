import { useCallback, useEffect, useState } from 'react';
import { api } from '../../api/client';
import { normalizarNomeSetor, setoresSugeridos } from './setoresSugeridos';
import type { Setor, Unidade } from '../../types';

// Cadastro, edição e exclusão de setores compartilhados com Patrimônio e Manutenção.
// Fica dentro do formulário da unidade, então todo botão é type="button" e o Enter não envia o formulário.
export function SetoresDaUnidade({ unidadeId, tipoUnidade, onErro }: { unidadeId: string; tipoUnidade: Unidade['tipo']; onErro: (mensagem: string) => void }) {
  const [setores, setSetores] = useState<Setor[] | null>(null);
  const [falha, setFalha] = useState<string | null>(null);
  const [sugestao, setSugestao] = useState('');
  const [novo, setNovo] = useState('');
  const [ocupado, setOcupado] = useState(false);
  const [busca, setBusca] = useState('');
  const [edicao, setEdicao] = useState<{ id: string; nome: string } | null>(null);

  const carregar = useCallback(() => {
    setFalha(null);
    api
      .get<Setor[]>(`/setores?unidadeId=${encodeURIComponent(unidadeId)}`)
      .then(setSetores)
      .catch((e) => setFalha(e instanceof Error ? e.message : 'Não foi possível carregar os setores.'));
  }, [unidadeId]);

  useEffect(carregar, [carregar]);

  async function executar(operacao: () => Promise<unknown>) {
    if (ocupado) return;
    setOcupado(true);
    try {
      await operacao();
      carregar();
    } catch (e) {
      onErro(e instanceof Error ? e.message : 'Não foi possível concluir a operação.');
    } finally {
      setOcupado(false);
    }
  }

  const adicionar = (nome = novo) =>
    executar(async () => {
      await api.post('/setores', { nome: nome.trim(), unidadeId });
      if (nome === novo) setNovo('');
      setSugestao('');
    });

  const excluir = (s: Setor) => {
    if (!window.confirm(`Excluir o setor "${s.nome}"?`)) return;
    void executar(() => api.delete(`/setores/${s.id}`));
  };

  function salvarNome() {
    if (!edicao || edicao.nome.trim().length < 2 || setores?.find((setor) => setor.id === edicao.id)?.nome === edicao.nome.trim()) return;
    void executar(async () => {
      await api.patch(`/setores/${edicao.id}`, { nome: edicao.nome.trim() });
      setEdicao(null);
      setBusca('');
    });
  }

  const visiveis = setores?.filter((setor) => normalizarNomeSetor(setor.nome).includes(normalizarNomeSetor(busca))) ?? [];
  const modelo = tipoUnidade === 'UBSF' || tipoUnidade === 'UPA' ? setoresSugeridos[tipoUnidade] : [];
  const cadastrados = new Set(setores?.map((setor) => normalizarNomeSetor(setor.nome)));
  const sugestoes = modelo.filter((nome) => !cadastrados.has(normalizarNomeSetor(nome)));

  return (
    <section className="equipamento-secao" aria-labelledby="setores-unidade-titulo">
      <h3 id="setores-unidade-titulo">Setores</h3>
      {falha && (
        <div className="error-banner" role="alert">
          {falha}{' '}
          <button type="button" className="btn btn-outline" onClick={carregar}>
            Tentar novamente
          </button>
        </div>
      )}
      {setores && sugestoes.length > 0 && (
        <div className="field">
          <label htmlFor="setor-sugerido">Setores sugeridos para {tipoUnidade}</label>
          <div className="setores-novo">
            <select id="setor-sugerido" value={sugestao} disabled={ocupado || Boolean(falha)}
              onChange={(evento) => setSugestao(evento.target.value)}>
              <option value="">Selecione um setor</option>
              {sugestoes.map((nome) => <option key={nome}>{nome}</option>)}
            </select>
            <button type="button" className="btn btn-outline" disabled={ocupado || !sugestoes.some((nome) => nome === sugestao)}
              onClick={() => void adicionar(sugestao)}>Adicionar setor sugerido</button>
          </div>
        </div>
      )}
      <div className="setores-novo">
        <input
          aria-label="Novo setor"
          placeholder="Nome do setor"
          maxLength={80}
          value={novo}
          onChange={(e) => setNovo(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault();
              if (novo.trim().length >= 2) void adicionar();
            }
          }}
        />
        <button type="button" className="btn btn-outline" disabled={ocupado || novo.trim().length < 2} onClick={() => void adicionar()}>
          Adicionar
        </button>
      </div>
      {setores && setores.length > 0 && <>
        <div className="field">
          <label htmlFor="setores-edicao-busca">Buscar setor</label>
          <input id="setores-edicao-busca" value={busca} onChange={(e) => setBusca(e.target.value)} />
        </div>
        {visiveis.length > 0 ? <ul className="setores-lista">
          {visiveis.map((s) => (
            <li key={s.id}>
              {edicao?.id === s.id ? <div className="setores-edicao-linha">
                <input aria-label={`Novo nome de ${s.nome}`} value={edicao.nome} maxLength={80} disabled={ocupado}
                  onChange={(e) => setEdicao({ id: s.id, nome: e.target.value })}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      salvarNome();
                    }
                  }} />
                <button type="button" className="btn btn-primary" disabled={ocupado || edicao.nome.trim().length < 2 || edicao.nome.trim() === s.nome}
                  onClick={salvarNome}>Salvar nome</button>
                <button type="button" className="btn btn-outline" disabled={ocupado} onClick={() => setEdicao(null)}>Cancelar</button>
              </div> : <>
                <span className="setores-nome">
                  {s.nome}
                  {!s.ativo && <span className="setores-inativo"> · inativo</span>}
                </span>
                <div className="setores-edicao-acoes">
                  <button type="button" className="btn btn-outline" disabled={ocupado || Boolean(edicao)}
                    aria-label={`Editar setor ${s.nome}`} onClick={() => setEdicao({ id: s.id, nome: s.nome })}>Editar</button>
                  <button type="button" className="avaliacao-remover" disabled={ocupado || Boolean(edicao)}
                    aria-label={`Excluir o setor ${s.nome}`} onClick={() => excluir(s)}>Excluir</button>
                </div>
              </>}
            </li>
          ))}
        </ul> : <p>Nenhum setor encontrado.</p>}
      </>}
      {setores && setores.length === 0 && !falha && <p className="itens-aviso">Nenhum setor cadastrado nesta unidade.</p>}
    </section>
  );
}
