import { PDFDocument, StandardFonts } from 'pdf-lib';

export type MedicaoEmail = {
  numero: string;
  empresa: { nome: string; cnpj?: string | null; responsavelMedicao: string | null; creaMedicao: string | null };
  emitidaEm: string;
  total: number;
  chamados: {
    id?: string; numero: number; titulo: string | null; unidade: string; local: string | null; contrato: string;
    relatorioExecucao?: string | null; os: number | null; encerradoEm: string | null;
    linhas: { descricao: string; codigo: string | null; origem: string | null; unidade: string | null;
      quantidade: number; precoBase: number | null; unitario: number; total: number;
      quantidadeContratada?: number; vigenciaPreco?: string; referenciaPreco?: string }[];
  }[];
};
const codigo = (prefixo: string, numero: number) => `${prefixo}-${String(numero).padStart(4, '0')}`;
const decimal = (valor: number | null) => valor === null ? '' : valor.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const data = (iso: string | null) => iso ? new Intl.DateTimeFormat('pt-BR', { timeZone: 'America/Sao_Paulo' }).format(new Date(iso)) : '';

export function csvMedicao(documento: MedicaoEmail) {
  const colunas = ['Medição', 'Empresa', 'CNPJ', 'Contrato', 'Fechamento', 'Chamado', 'OS', 'Localização',
    'Origem', 'Código', 'Qtd.', 'Un.', 'Descrição', 'Vlr. tabela', 'Vlr. aplicado', 'Total (R$)', 'Responsável Técnico', 'CREA',
    'Quantidade Contratada', 'Vigência do Preço', 'Referência do Preço no SEI'];
  const { empresa } = documento;
  const linhas = documento.chamados.flatMap(c => c.linhas.map(l => [
    documento.numero, empresa.nome, empresa.cnpj ?? '', c.contrato, data(c.encerradoEm), codigo('MAN', c.numero),
    c.os == null ? '' : codigo('OS', c.os), [c.unidade, c.local].filter(Boolean).join(' / '),
    l.origem === 'ORCAMENTO' ? 'Orçamento' : l.origem === 'LICITACAO' ? 'Licitação' : l.origem ?? '', l.codigo ?? '', l.quantidade.toLocaleString('pt-BR', { maximumFractionDigits: 3 }),
    l.unidade ?? '', l.descricao, decimal(l.precoBase), decimal(l.unitario), decimal(l.total),
    empresa.responsavelMedicao ?? '', empresa.creaMedicao ?? '',
    l.quantidadeContratada?.toLocaleString('pt-BR', { maximumFractionDigits: 3 }) ?? '', l.vigenciaPreco ?? '', l.referenciaPreco ?? '',
  ]));
  return '\uFEFF' + [colunas, ...linhas, [...Array<string>(14).fill(''), 'Total da medição', decimal(documento.total)]]
    .map(linha => linha.map(valor => {
      const seguro = /^[\s\uFEFF]*[=+@-]|^[\t\r\n]/.test(valor) ? "'" + valor : valor;
      return '"' + seguro.replace(/"/g, '""') + '"';
    }).join(';')).join('\r\n');
}

export async function pdfMedicaoEmail(documento: MedicaoEmail) {
  const pdf = await PDFDocument.create();
  const fonte = await pdf.embedFont(StandardFonts.Helvetica);
  const negrito = await pdf.embedFont(StandardFonts.HelveticaBold);
  let pagina = pdf.addPage([595.28, 841.89]);
  let y = 797;
  pdf.setTitle(`Medição ${documento.numero}`);
  function escrever(texto: string, destaque = false) {
    const font = destaque ? negrito : fonte;
    const size = destaque ? 12 : 10;
    const seguro = Array.from(texto.replace(/[^\S\n]+/g, ' '), caractere => {
      try { font.encodeText(caractere); return caractere; } catch { return '\n' === caractere ? '\n' : '?'; }
    }).join('');
    for (const paragrafo of seguro.split('\n')) {
      let restante = paragrafo;
      do {
        let fim = restante.length;
        while (fim > 1 && font.widthOfTextAtSize(restante.slice(0, fim), size) > 510) fim--;
        const espaco = fim < restante.length ? restante.lastIndexOf(' ', fim) : -1;
        if (espaco > 0) fim = espaco;
        if (y < 48) { pagina = pdf.addPage([595.28, 841.89]); y = 797; }
        pagina.drawText(restante.slice(0, fim), { x: 42, y, size, font });
        restante = restante.slice(fim).trimStart();
        y -= 15;
      } while (restante);
    }
  }
  escrever(`Medição ${documento.numero} · Relatório de execução`, true);
  escrever(`${documento.empresa.nome} · Emissão ${data(documento.emitidaEm)}`);
  escrever('Cópia de conferência gerada pelo sistema.');
  for (const c of documento.chamados) {
    y -= 12;
    escrever(`${codigo('MAN', c.numero)} · ${c.titulo ?? 'Chamado'}`, true);
    escrever([c.unidade, c.local, c.contrato && `Contrato ${c.contrato}`].filter(Boolean).join(' · '));
    if (c.relatorioExecucao) escrever(c.relatorioExecucao);
    for (const l of c.linhas) {
      escrever([l.codigo, l.descricao, `${l.quantidade} ${l.unidade ?? ''} × R$ ${decimal(l.unitario)} = R$ ${decimal(l.total)}`].filter(Boolean).join(' · '));
    }
  }
  y -= 12;
  escrever(`Total da medição · R$ ${decimal(documento.total)}`, true);
  if (documento.empresa.responsavelMedicao) {
    escrever(`${documento.empresa.responsavelMedicao} · CREA ${documento.empresa.creaMedicao ?? ''}`);
  }
  return pdf.save();
}
