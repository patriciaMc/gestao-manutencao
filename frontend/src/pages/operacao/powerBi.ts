// Somente links autenticados de relatórios de workspaces institucionais.
export function urlRelatorioInstitucional(valor: string | undefined): string | null {
  if (!valor) return null;
  try {
    const url = new URL(valor.trim());
    const guid = '[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}';
    const caminho = new RegExp('^/groups/' + guid + '/reports/' + guid + '(?:/[^/]+)?/?$', 'i');
    if (url.origin !== 'https://app.powerbi.com' || url.username || url.password || !caminho.test(url.pathname)) return null;
    // Não repassar tokens, parâmetros de filtro ou outros dados na URL.
    url.search = '';
    url.hash = '';
    return url.toString();
  } catch { return null; }
}
