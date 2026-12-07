import { FormEvent, useEffect, useState } from 'react';
import { api } from '../api/client';
import type { Equipamento, Setor, Unidade } from '../types';

export function LocalizacaoEquipamento({ equipamento, salvar, cancelar }: {
  equipamento: Equipamento;
  salvar: (atualizado: Equipamento) => void;
  cancelar: () => void;
}) {
  const [unidades, setUnidades] = useState<Unidade[]>([]);
  const [setores, setSetores] = useState<Setor[]>([]);
  const [unidadeId, setUnidadeId] = useState(equipamento.unidade.id);
  const [setorId, setSetorId] = useState(equipamento.setor?.id ?? '');
  const [carregandoSetores, setCarregandoSetores] = useState(true);
  const [falhaSetores, setFalhaSetores] = useState(false);
  const [enviando, setEnviando] = useState(false);
  const [erro, setErro] = useState('');

  useEffect(() => {
    let ativo = true;
    api.get<Unidade[]>('/unidades')
      .then((resultado) => { if (ativo) setUnidades(resultado); })
      .catch(() => { if (ativo) setErro('Não foi possível carregar as unidades.'); });
    return () => { ativo = false; };
  }, []);

  useEffect(() => {
    let ativo = true;
    setCarregandoSetores(true);
    setFalhaSetores(false);
    api.get<Setor[]>(`/setores?unidadeId=${encodeURIComponent(unidadeId)}`)
      .then((resultado) => { if (ativo) setSetores(resultado.filter((setor) => setor.ativo && setor.unidadeId === unidadeId)); })
      .catch(() => { if (ativo) setFalhaSetores(true); })
      .finally(() => { if (ativo) setCarregandoSetores(false); });
    return () => { ativo = false; };
  }, [unidadeId]);

  const alterada = unidadeId !== equipamento.unidade.id || setorId !== (equipamento.setor?.id ?? '');
  const podeSalvar = alterada && !enviando && !carregandoSetores && !falhaSetores && unidades.some((unidade) => unidade.id === unidadeId);

  async function enviar(evento: FormEvent) {
    evento.preventDefault();
    if (!podeSalvar) return;
    setEnviando(true);
    setErro('');
    try {
      salvar(await api.patch<Equipamento>(`/equipamentos/${equipamento.id}/localizacao`, { unidadeId, setorId: setorId || null }));
    } catch (falha) {
      setErro(falha instanceof Error ? falha.message : 'Não foi possível salvar a localização.');
    } finally {
      setEnviando(false);
    }
  }

  return <form className="equipamento-secao" onSubmit={(evento) => void enviar(evento)}>
    <h3>Alterar Localização</h3>
    <div className="field">
      <label htmlFor="localizacao-unidade">Unidade de Destino</label>
      <select id="localizacao-unidade" value={unidadeId} disabled={enviando || !unidades.length}
        onChange={(evento) => { setUnidadeId(evento.target.value); setSetorId(''); setSetores([]); }}>
        {!unidades.some((unidade) => unidade.id === equipamento.unidade.id) &&
          <option value={equipamento.unidade.id}>{equipamento.unidade.nome}</option>}
        {unidades.map((unidade) => <option key={unidade.id} value={unidade.id}>{unidade.nome}</option>)}
      </select>
    </div>
    <div className="field">
      <label htmlFor="localizacao-setor">Setor de Destino</label>
      <select id="localizacao-setor" value={setorId} disabled={enviando || carregandoSetores || falhaSetores}
        onChange={(evento) => setSetorId(evento.target.value)}>
        <option value="">{carregandoSetores ? 'Carregando Setores…' : 'Sem Setor Informado'}</option>
        {setores.map((setor) => <option key={setor.id} value={setor.id}>{setor.nome}</option>)}
      </select>
    </div>
    {(erro || falhaSetores) && <p role="alert">{erro || 'Não foi possível carregar os setores desta unidade.'}</p>}
    <div className="inventario-lista-acoes">
      <button type="button" className="btn btn-outline" disabled={enviando} onClick={cancelar}>Cancelar</button>
      <button type="submit" className="btn btn-primary" disabled={!podeSalvar}>Salvar Localização</button>
    </div>
  </form>;
}
