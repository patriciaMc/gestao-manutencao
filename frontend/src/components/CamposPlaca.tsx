import './CamposPlaca.css';
import { api } from '../api/client';
import { useCarga } from '../hooks/useCarga';
import { LinkArquivoProtegido } from './ArquivoProtegido';
import type { ModeloPlaca } from '../pages/projetos/dados';
import { CampoAnexo } from './CampoAnexo';

export type VinculoVila = 'SIM' | 'NAO' | 'DESCONHECIDO';
export type DadosPlaca = {
  largura: string; altura: string;
  producao: '' | 'SIM' | 'NAO'; setor: '' | 'SECOM' | 'Projetos';
  arte: File | null;
  mudouLayout: '' | 'SIM' | 'NAO' | 'NAO_SEI';
  placaAntiga: '' | 'SIM' | 'NAO' | 'NAO_SEI';
  solicitarNome: boolean;
  nomeSolicitado: string;
};

export const placaInicial: DadosPlaca = { largura: '', altura: '', producao: '', setor: '', arte: null,
  mudouLayout: '', placaAntiga: '', solicitarNome: false, nomeSolicitado: '' };

export function modeloPlaca(vila?: VinculoVila) {
  if (vila === 'SIM') return 'Identidade Visual da Vila da Saúde';
  if (vila === 'NAO') return 'Identidade Visual Padrão da Unidade';
  return 'A Definir Após Conferência do Cadastro';
}

export function CamposPlaca({ dados, alterar, vila, consultando, falha }: {
  dados: DadosPlaca; alterar: (dados: DadosPlaca) => void; vila?: VinculoVila; consultando: boolean; falha: boolean;
}) {
  const manuais = useCarga(() => api.get<ModeloPlaca[]>('/projetos/placas?vigentes=1'), true, 'Não foi possível consultar os manuais.');
  const aplicacao = vila === 'SIM' ? 'VILA_SAUDE' : vila === 'NAO' ? 'PADRAO' : undefined;
  const aplicaveis = manuais.dados?.filter(manual => manual.aplicacao === 'GERAL' || manual.aplicacao === aplicacao) ?? [];
  const vinculo = consultando ? 'Consultando…' : falha ? 'Consulta indisponível'
    : vila === 'SIM' ? 'Sim' : vila === 'NAO' ? 'Não' : 'Não informado';

  return <section className="equipamento-secao placa-especificacoes">
    <h3>Especificações da Placa</h3>
    <dl className="placa-modelo" aria-live="polite">
      <div><dt>Modelo da Arte</dt><dd>{consultando ? 'Consultando cadastro…' : modeloPlaca(vila)}</dd></div>
      <div><dt>Integra a Vila da Saúde</dt><dd><span className="placa-vinculo">{vinculo}</span></dd></div>
    </dl>
    <fieldset className="placa-grupo">
      <legend>Conferência com a PBA</legend>
      <div className="placa-grade">
        <label className="field">O Layout Mudou? *
          <select required value={dados.mudouLayout} onChange={e => alterar({ ...dados, mudouLayout: e.target.value as DadosPlaca['mudouLayout'] })}>
            <option value="">Selecione…</option><option value="SIM">Sim</option><option value="NAO">Não</option><option value="NAO_SEI">Não sei</option>
          </select>
        </label>
        <label className="field">A Placa Atual Diverge da PBA Aprovada? *
          <select required value={dados.placaAntiga} onChange={e => alterar({ ...dados, placaAntiga: e.target.value as DadosPlaca['placaAntiga'] })}>
            <option value="">Selecione…</option><option value="SIM">Sim</option><option value="NAO">Não</option><option value="NAO_SEI">Não sei</option>
          </select>
        </label>
      </div>
      <label className="checkbox-linha">
        <input type="checkbox" checked={dados.solicitarNome} onChange={e => alterar({ ...dados, solicitarNome: e.target.checked })} />
        Solicitar Alteração do Nome Oficial
      </label>
      {dados.solicitarNome && <label className="field">Novo Nome Solicitado *
        <input required minLength={2} maxLength={80} value={dados.nomeSolicitado}
          onChange={e => alterar({ ...dados, nomeSolicitado: e.target.value })} />
      </label>}
      <small>Selecione uma única sala para pedir mudança de nome. Projetos confere a PBA e o processo SEI aprovado. A Manutenção pode orientar o encaminhamento.</small>
    </fieldset>

    {!!aplicaveis.length && <div className="placa-manuais">
      <strong>Manuais e Modelos</strong>
      {aplicaveis.map(manual => <LinkArquivoProtegido key={manual.id} caminho={`/projetos/placas/${manual.id}/pdf`}>
        {manual.titulo} (PDF)
      </LinkArquivoProtegido>)}
    </div>}

    <div className="placa-grade">
      <fieldset className="placa-grupo">
        <legend>Dimensões</legend>
        <div className="placa-dimensoes">
          <label className="field">Largura (Cm)
            <input type="number" min="0.01" step="0.01" value={dados.largura} required={Boolean(dados.altura)}
              onChange={(e) => alterar({ ...dados, largura: e.target.value })} />
          </label>
          <label className="field">Altura (Cm)
            <input type="number" min="0.01" step="0.01" value={dados.altura} required={Boolean(dados.largura)}
              onChange={(e) => alterar({ ...dados, altura: e.target.value })} />
          </label>
        </div>
      </fieldset>
      <fieldset className="placa-grupo placa-producao">
        <legend>Produção da Arte</legend>
        <label className="field">Precisa Produzir a Arte? *
          <select required value={dados.producao} onChange={(e) => alterar({ ...dados, producao: e.target.value as DadosPlaca['producao'], setor: '' })}>
            <option value="">Selecione…</option><option value="SIM">Sim</option><option value="NAO">Não</option>
          </select>
        </label>
        {dados.producao === 'SIM' && <label className="field">Setor Responsável pela Arte *
          <select required value={dados.setor} onChange={(e) => alterar({ ...dados, setor: e.target.value as DadosPlaca['setor'] })}>
            <option value="">Selecione…</option><option value="SECOM">SECOM</option><option value="Projetos">Projetos</option>
          </select>
        </label>}
      </fieldset>
    </div>
    <div className="placa-anexo">
      <h4>Arte ou Referência <span>Opcional</span></h4>
      <CampoAnexo arquivo={dados.arte} preview={null} onSelecionar={(arte) => alterar({ ...dados, arte })}
        onRemover={() => alterar({ ...dados, arte: null })} />
    </div>
  </section>;
}
