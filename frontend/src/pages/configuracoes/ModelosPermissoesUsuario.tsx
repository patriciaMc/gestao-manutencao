import { useState } from 'react';
import { api } from '../../api/client';
import { useCarga } from '../../hooks/useCarga';

interface Modelo {
  id: string;
  nome: string;
  permissoes: string[];
}

interface Props {
  permissoes: string[];
  bloqueado: boolean;
  onAplicar: (permissoes: string[]) => void;
}

const ROTA_MODELOS = '/usuarios/modelos-permissoes';

export function ModelosPermissoesUsuario({ permissoes, bloqueado, onAplicar }: Props) {
  const { dados, carregando, falha, recarregar } = useCarga(
    () => api.get<Modelo[]>(ROTA_MODELOS), true, 'Não foi possível carregar os modelos.',
  );
  const [modelosSalvos, setModelosSalvos] = useState<Modelo[] | null>(null);
  const modelos = modelosSalvos ?? dados ?? [];
  const [selecionadoId, setSelecionadoId] = useState('');
  const [editor, setEditor] = useState<{ id?: string; nome: string } | null>(null);
  const [salvando, setSalvando] = useState(false);
  const [aviso, setAviso] = useState('');
  const [erro, setErro] = useState('');
  const selecionado = modelos.find(modelo => modelo.id === selecionadoId);

  async function salvarModelo() {
    if (!editor || salvando || bloqueado || !permissoes.length) return;
    const nome = editor.nome.trim().replace(/\s+/g, ' ');
    if (nome.length < 3) return;
    setErro('');
    setSalvando(true);
    const payload = { nome, permissoes };
    try {
      const salvo = editor.id
        ? await api.patch<Modelo>(`${ROTA_MODELOS}/${editor.id}`, payload)
        : await api.post<Modelo>(ROTA_MODELOS, payload);
      setModelosSalvos([...modelos.filter(modelo => modelo.id !== salvo.id), salvo]
        .sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR')));
      setSelecionadoId(salvo.id);
      setEditor(null);
      setAviso(`Modelo ${salvo.nome} salvo.`);
    } catch (falha) {
      setErro(falha instanceof Error ? falha.message : 'Não foi possível salvar o modelo.');
    } finally {
      setSalvando(false);
    }
  }

  function abrirEditor(modelo?: Modelo) {
    setErro('');
    setAviso('');
    setEditor({ id: modelo?.id, nome: modelo?.nome ?? '' });
  }

  return (
    <div className="usuario-modelos">
      <div className="usuario-modelos-controles">
        <div className="field">
          <label htmlFor="usuario-modelo-permissoes">Modelo de Permissões</label>
          <select id="usuario-modelo-permissoes" value={selecionadoId}
            disabled={bloqueado || carregando || Boolean(falha) || Boolean(editor) || !modelos.length}
            onChange={e => { setSelecionadoId(e.target.value); setAviso(''); }}>
            <option value="">{carregando ? 'Carregando…' : modelos.length ? 'Selecione…' : 'Nenhum Modelo Salvo'}</option>
            {modelos.map(modelo => <option key={modelo.id} value={modelo.id}>{modelo.nome}</option>)}
          </select>
        </div>
        <button type="button" className="btn btn-outline" disabled={bloqueado || !selecionado || Boolean(editor)}
          onClick={() => {
            if (!selecionado) return;
            onAplicar(selecionado.permissoes);
            setAviso(`Modelo ${selecionado.nome} aplicado à conta em edição.`);
          }}>Aplicar Modelo</button>
      </div>
      {falha && <p role="status" className="usuario-permissoes-nota">
        {falha} <button type="button" className="btn btn-outline" onClick={recarregar}>Tentar Novamente</button>
      </p>}
      {editor ? (
        <div className="usuario-modelos-editor">
          <div className="field">
            <label htmlFor="usuario-modelo-nome">Nome do Modelo</label>
            <input id="usuario-modelo-nome" value={editor.nome} minLength={3} maxLength={80}
              disabled={bloqueado || salvando}
              onKeyDown={e => { if (e.key === 'Enter') e.preventDefault(); }}
              onChange={e => setEditor({ ...editor, nome: e.target.value })} />
          </div>
          <p className="usuario-permissoes-nota">O modelo usa as permissões marcadas abaixo. As alterações valem para as próximas aplicações do modelo.</p>
          <div className="usuario-permissoes-acoes">
            <button type="button" className="btn btn-outline" disabled={salvando}
              onClick={() => { setEditor(null); setErro(''); }}>Cancelar Modelo</button>
            <button type="button" className="btn btn-primary"
              disabled={bloqueado || salvando || !permissoes.length || editor.nome.trim().replace(/\s+/g, ' ').length < 3}
              onClick={() => void salvarModelo()}>
              {salvando ? 'Salvando…' : editor.id ? 'Atualizar Modelo' : 'Salvar Modelo'}
            </button>
          </div>
        </div>
      ) : (
        <>
          <p className="usuario-permissoes-nota">Marque as permissões por categoria ou aplique um modelo para substituir a seleção desta conta.</p>
          <div className="usuario-permissoes-acoes">
            <button type="button" className="btn btn-outline"
              disabled={bloqueado || carregando || Boolean(falha) || !permissoes.length}
              onClick={() => abrirEditor()}>Salvar como Modelo</button>
            <button type="button" className="btn btn-outline" disabled={bloqueado || !selecionado}
              onClick={() => abrirEditor(selecionado)}>Atualizar com a Seleção</button>
          </div>
        </>
      )}
      {aviso && <p role="status" className="usuario-permissoes-nota">{aviso}</p>}
      {erro && <p role="alert" className="error-banner">{erro}</p>}
    </div>
  );
}
