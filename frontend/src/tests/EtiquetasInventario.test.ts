import { expect, it } from 'vitest';
import { enderecoEquipamento } from '../utils/etiquetasInventario';

it('mantém o endereço do equipamento e inclui o patrimônio completo no QR Code', () => {
  const endereco = new URL(enderecoEquipamento('eq-teste', '000417/2026 A'));
  expect(endereco.pathname).toBe('/inventario/eq-teste');
  expect(endereco.searchParams.get('patrimonio')).toBe('000417/2026 A');
});
