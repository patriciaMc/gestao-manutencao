export function lerCabecalhoSinapi(texto: string) {
  const cabecalho = texto.split(/\r?\n/, 15).join('\n');
  const referencia = cabecalho.match(/DATA\s+PRE[ÇC]O\s*:\s*(\d{2})\/(\d{4})/i)
    ?? cabecalho.match(/DATA\s+RT\s*:\s*(\d{2})\/(\d{4})/i);
  const emissao = cabecalho.match(/DATA\s+EMISS[ÃA]O\s*:\s*(\d{2})\/(\d{2})\/(\d{4})/i);
  const validade = cabecalho.match(/VALIDADE\s*:[^\n]*?\((\d{2})\/(\d{4})\)/i);
  const ultimoDia = validade && Number(validade[1]) >= 1 && Number(validade[1]) <= 12
    ? new Date(Date.UTC(Number(validade[2]), Number(validade[1]), 0)).toISOString().slice(0, 10)
    : undefined;
  return {
    nome: cabecalho.match(/^\s*(PCI[.\w-]+)\s+-\s+CUSTO/im)?.[1],
    dataBase: referencia ? `${referencia[2]}-${referencia[1]}` : undefined,
    emitidaEm: emissao ? `${emissao[3]}-${emissao[2]}-${emissao[1]}` : undefined,
    localidade: cabecalho.match(/LOCALIDADE\s*:\s*([^\t\r\n]+?)(?:\s*-\s*(?:\t|$)|\t|$)/im)?.[1]?.trim(),
    validaAte: ultimoDia,
    desconto: cabecalho.match(/DESCONTO DO TERMO DE CONTRATO\s*(\d+(?:[,.]\d+)?)\s*%/i)?.[1],
    bdi: cabecalho.match(/\bBDI\s*(\d+(?:[,.]\d+)?)\s*%/i)?.[1],
  };
}
