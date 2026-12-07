export const TIPO_SERVICO_VAZIO = { nome: '', descricao: '', exigeAvaliacaoTecnica: false, exigeOrcamentoPrevio: false };

type DadosTipoServico = typeof TIPO_SERVICO_VAZIO;

export const dadosTipoServico = (f: DadosTipoServico) => ({
  nome: f.nome.trim(),
  descricao: f.descricao.trim() || null,
  exigeAvaliacaoTecnica: f.exigeAvaliacaoTecnica,
  exigeOrcamentoPrevio: f.exigeOrcamentoPrevio,
});

export function CamposTipoServico({ id = 'servico', form, setForm, bloqueado }: {
  id?: string;
  form: DadosTipoServico;
  setForm: (dados: DadosTipoServico) => void;
  bloqueado: boolean;
}) {
  return (
    <div className="novo-equipamento-grade">
      <div className="field novo-equipamento-largura-total">
        <label htmlFor={id + "-nome"}>Nome do Tipo de Serviço</label>
        <input
          id={id + "-nome"}
          placeholder="Ex.: Serviço de manutenção preventiva e corretiva"
          value={form.nome}
          onChange={(e) => setForm({ ...form, nome: e.target.value })}
          disabled={bloqueado}
          required
          minLength={2}
          maxLength={160}
        />
      </div>
      <div className="field novo-equipamento-largura-total">
        <label htmlFor={id + "-avaliacao"}>Necessita Avaliação Técnica</label>
        <select
          id={id + "-avaliacao"}
          value={form.exigeAvaliacaoTecnica ? 'sim' : 'nao'}
          onChange={(e) => setForm({ ...form, exigeAvaliacaoTecnica: e.target.value === 'sim' })}
          disabled={bloqueado}
        >
          <option value="nao">Não</option>
          <option value="sim">Sim</option>
        </select>
      </div>
      <div className="field novo-equipamento-largura-total">
        <label htmlFor={id + "-orcamento"}>Exige Orçamento Prévio</label>
        <select
          id={id + "-orcamento"}
          value={form.exigeOrcamentoPrevio ? 'sim' : 'nao'}
          onChange={(e) => setForm({ ...form, exigeOrcamentoPrevio: e.target.value === 'sim' })}
          disabled={bloqueado}
        >
          <option value="nao">Não</option>
          <option value="sim">Sim: o Chamado Civil Só Segue com 3 Cotações e Orçamento Aprovado</option>
        </select>
      </div>
      <div className="field novo-equipamento-largura-total">
        <label htmlFor={id + "-descricao"}>Descrição</label>
        <textarea
          id={id + "-descricao"}
          rows={3}
          maxLength={500}
          value={form.descricao}
          onChange={(e) => setForm({ ...form, descricao: e.target.value })}
          disabled={bloqueado}
        />
      </div>
    </div>
  );
}
