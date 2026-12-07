import { useEffect, useRef, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { useAuth } from '../auth/AuthContext';
import { api } from '../api/client';
import type { Manutencao } from '../types';
import { pode } from '../utils/permissoes';

export function ConferirExecucaoOS({ m, aoRegistrar, aoCancelar }: { m: Manutencao; aoRegistrar?: () => void; aoCancelar?: () => void }) {
  const { usuario } = useAuth();
  const { search } = useLocation();
  const referencia = new URLSearchParams(search).get('conferirOS');
  const [aberto, setAberto] = useState(Boolean(referencia || aoCancelar));
  const [resposta, setResposta] = useState('');
  const [observacao, setObservacao] = useState('');
  const [ocupado, setOcupado] = useState(false);
  const [erro, setErro] = useState('');
  const [registrado, setRegistrado] = useState('');
  const painel = useRef<HTMLElement>(null);
  useEffect(() => {
    if (aoCancelar) painel.current?.focus();
  }, [aoCancelar]);
  if (!m.ordemServico) return referencia ? <p role="alert">Gere a OS antes de conferir a execução.</p> : null;
  const os = m.ordemServico;
  const codigo = `OS-${String(os.numero).padStart(4, '0')}`;
  const autorizado = usuario?.perfil === 'UNIDADE' || pode(usuario, 'MANUTENCAO_CONSULTAR');
  if (referencia && referencia !== os.id) return <p role="alert">O QR Code não corresponde à OS deste chamado.</p>;
  if (!autorizado) return referencia ? <p role="alert">Entre com a conta da unidade ou da equipe interna autorizada para conferir esta OS.</p> : null;
  const salvar = async () => {
    if (ocupado || !resposta || (resposta === 'NAO' && observacao.trim().length < 3)) return;
    if (!window.confirm(`Registrar ${resposta === 'SIM' ? 'concordância' : 'discordância'} com a execução da ${codigo}, como ${usuario?.nome}?`)) return;
    setOcupado(true); setErro('');
    try {
      const r = await api.post<{ mensagem: string }>(`/manutencoes/${m.id}/conferir-os`, {
        ordemServicoId: os.id, concorda: resposta === 'SIM', observacao: observacao.trim(),
      });
      setRegistrado(r.mensagem);
      aoRegistrar?.();
    } catch (e) { setErro(e instanceof Error ? e.message : 'Não foi possível registrar. Tente novamente.'); }
    finally { setOcupado(false); }
  };
  return <section ref={painel} tabIndex={-1} className="equipamento-secao" aria-labelledby="conferir-os-titulo">
    <div className="manutencao-informacoes-topo"><h3 id="conferir-os-titulo">Conferência da Execução · {codigo}</h3>
      {!aberto && <button className="btn btn-primary" onClick={() => setAberto(true)}>Conferir Execução da OS</button>}</div>
    {aberto && (registrado ? <div role="status"><strong>Resposta registrada no chamado</strong><p>{registrado}</p><p>Você pode consultar a declaração na conversa e no histórico.</p>
      {aoCancelar && <button type="button" className="btn btn-outline" onClick={aoCancelar}>Fechar</button>}
    </div> : <>
      <p>Conectado como <strong>{usuario?.nome}</strong>. Revise o serviço e a OS antes de responder. A resposta será registrada com seu usuário, data e hora e ficará visível para a unidade no chamado.</p>
      <div className="field"><label htmlFor="conferir-os-resposta">O serviço foi executado e você concorda com a OS?</label>
        <select id="conferir-os-resposta" value={resposta} disabled={ocupado} onChange={e => setResposta(e.target.value)}>
          <option value="">Selecione sua resposta</option><option value="SIM">Sim, revisei o serviço e a OS e concordo</option><option value="NAO">Não, não concordo com a execução</option>
        </select></div>
      <div className="field"><label htmlFor="conferir-os-observacao">Observação{resposta === 'NAO' ? ' (Obrigatória)' : ' (Opcional)'}</label>
        <textarea id="conferir-os-observacao" rows={3} maxLength={2000} disabled={ocupado} value={observacao} onChange={e => setObservacao(e.target.value)} /></div>
      {erro && <p role="alert">{erro}</p>}
      <div className="actions-row"><button className="btn btn-outline" disabled={ocupado} onClick={() => aoCancelar ? aoCancelar() : setAberto(false)}>Cancelar</button>
        <button className="btn btn-primary" disabled={ocupado || !resposta || (resposta === 'NAO' && observacao.trim().length < 3)} onClick={salvar}>{ocupado ? 'Registrando…' : 'Registrar resposta'}</button></div>
    </>)}
  </section>;
}
