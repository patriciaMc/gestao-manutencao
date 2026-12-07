import { render } from '@testing-library/react';
import { it, expect, vi } from 'vitest';
import QRCode from 'qrcode';
import { OsPapel } from '../components/OsImpressao';
import type { Manutencao, OrdemServico } from '../types';
it('o QR da impressão localiza o chamado e a OS, sem conter resposta ou identidade', () => {
  const gerar = vi.spyOn(QRCode, 'create');
  const m = { id: 'chamado-1', numero: 12, unidade: { nome: 'Unidade de teste' }, descricaoProblema: 'Vazamento' } as Manutencao;
  const os = { id: 'os-1', equipe: 'Equipe', dataPrevista: '2026-12-04', escopo: 'Reparar' } as OrdemServico;
  render(<OsPapel m={m} os={os} codigo="OS-0001" />);
  const url = new URL(String(gerar.mock.calls[0][0]));
  expect(url.pathname).toBe('/manutencoes/chamado-1');
  expect([...url.searchParams]).toEqual([['conferirOS', 'os-1']]);
});
