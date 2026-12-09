import { describe, expect, it } from 'vitest';
import { urlRelatorioInstitucional } from './powerBi';
const id = '11111111-1111-1111-1111-111111111111';
const caminho = '/groups/' + id + '/reports/' + id;
describe('urlRelatorioInstitucional', () => {
  it('aceita relatório de workspace institucional e remove parâmetros', () => {
    expect(urlRelatorioInstitucional('https://app.powerbi.com' + caminho + '?token=exemplo#x')).toBe('https://app.powerbi.com' + caminho);
  });
  it.each([undefined, '', 'https://app.powerbi.com/view?r=publico', 'https://app.powerbi.com.evil.test' + caminho, 'http://app.powerbi.com' + caminho, 'javascript:alert(1)', 'https://user@app.powerbi.com' + caminho, 'https://app.powerbi.com/groups/me/reports/' + id])('rejeita link inseguro: %s', valor => {
    expect(urlRelatorioInstitucional(valor)).toBeNull();
  });
});
