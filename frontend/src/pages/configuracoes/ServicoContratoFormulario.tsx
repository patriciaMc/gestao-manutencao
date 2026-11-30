import { PaginaCadastro } from '../../components/PaginaCadastro';
import { useFormularioCadastro } from '../../hooks/useCadastro';
import type { ServicoContrato } from '../../types';
import { CamposTipoServico, TIPO_SERVICO_VAZIO as VAZIO, dadosTipoServico } from './CamposTipoServico';

export function ServicoContratoFormulario() {
  const c = useFormularioCadastro<ServicoContrato, typeof VAZIO>({
    rotaApi: '/servicos-contrato',
    rotaLista: '/configuracoes/servicos/prestadores/tipos',
    rotulo: 'o tipo de serviço',
    vazio: VAZIO,
    doItem: (s) => ({ nome: s.nome, descricao: s.descricao ?? '', exigeAvaliacaoTecnica: s.exigeAvaliacaoTecnica, exigeOrcamentoPrevio: s.exigeOrcamentoPrevio }),
    paraPayload: dadosTipoServico,
    nomeDoItem: (s) => s.nome,
  });
  const { form, setForm, bloqueado } = c;

  return (
    <PaginaCadastro
      id="servico-contrato"
      titulo={c.editando ? (c.item?.nome ?? 'Tipos de serviço') : 'Novo tipo de serviço'}
      formId="form-servico-contrato"
      onCancelar={c.voltar}
      onEnviar={c.aoEnviar}
      desabilitarSalvar={c.semAlteracao}
      enviando={c.enviando}
      erro={c.erro}
      aoExibirErro={() => c.setErro(null)}
      carregando={c.carregando}
      falha={c.falha}
      acoesExtras={
        c.item && (
          <button type="button" className="btn btn-outline" disabled={c.enviando} onClick={c.excluir}>
            Excluir
          </button>
        )
      }
    >
      <section className="equipamento-secao">
        <h3>Dados do tipo de serviço</h3>
        <CamposTipoServico form={form} setForm={setForm} bloqueado={bloqueado} />
      </section>
    </PaginaCadastro>
  );
}
