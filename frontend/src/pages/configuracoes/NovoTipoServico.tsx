import { useId, useLayoutEffect, useRef, useState, type FormEvent } from 'react';
import { createPortal } from 'react-dom';
import { api } from '../../api/client';
import type { ServicoContrato } from '../../types';
import { CamposTipoServico, dadosTipoServico, TIPO_SERVICO_VAZIO } from './CamposTipoServico';

export function NovoTipoServico({ onCriado }: { onCriado?: (servico: ServicoContrato) => void }) {
  const id = useId();
  const dialogo = useRef<HTMLDialogElement>(null);
  const [aberto, setAberto] = useState(false);
  const [form, setForm] = useState(TIPO_SERVICO_VAZIO);
  const [enviando, setEnviando] = useState(false);
  const [erro, setErro] = useState('');
  const [confirmacao, setConfirmacao] = useState('');

  useLayoutEffect(() => {
    if (aberto && !dialogo.current?.open) dialogo.current?.showModal();
  }, [aberto]);

  async function salvar(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault();
    evento.stopPropagation();
    if (enviando) return;
    setEnviando(true);
    setErro('');
    try {
      const servico = await api.post<ServicoContrato>('/servicos-contrato', dadosTipoServico(form));
      onCriado?.(servico);
      setConfirmacao(`Tipo de serviço cadastrado: ${servico.nome}.`);
      dialogo.current?.close();
    } catch (e) {
      setErro(e instanceof Error ? e.message : 'Não foi possível cadastrar o tipo de serviço.');
    } finally {
      setEnviando(false);
    }
  }

  return (
    <>
      <button type="button" className="btn btn-outline" onClick={() => {
        setForm(TIPO_SERVICO_VAZIO);
        setErro('');
        setConfirmacao('');
        setAberto(true);
      }}>Novo tipo de serviço</button>
      {confirmacao && <small role="status">{confirmacao}</small>}
      {aberto && createPortal(
        <dialog ref={dialogo} className="setores-dialogo" aria-labelledby={`${id}-titulo`}
          onClose={() => setAberto(false)}
          onCancel={(e) => { if (enviando) e.preventDefault(); }}>
          <section className="equipamento-secao">
            <h3 id={`${id}-titulo`}>Novo tipo de serviço</h3>
            <p>O tipo cadastrado poderá ser usado nos itens dos contratos.</p>
            <form onSubmit={salvar}>
              <CamposTipoServico id={id} form={form} setForm={setForm} bloqueado={enviando} />
              {erro && <p className="error-banner" role="alert">{erro}</p>}
              <div className="novo-equipamento-acoes">
                <button type="button" className="btn btn-outline" disabled={enviando}
                  onClick={() => dialogo.current?.close()}>Cancelar</button>
                <button type="submit" className="btn btn-primary" disabled={enviando || form.nome.trim().length < 2}>
                  {enviando ? 'Cadastrando…' : 'Cadastrar tipo de serviço'}
                </button>
              </div>
            </form>
          </section>
        </dialog>,
        document.body,
      )}
    </>
  );
}
