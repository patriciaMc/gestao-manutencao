export function correspondeOpcao(texto: string, busca: string) {
  const normalizar = (valor: string) => valor.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
  return normalizar(busca).split(/\s+/).every((termo) => normalizar(texto).includes(termo));
}
