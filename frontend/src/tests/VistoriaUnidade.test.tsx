import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { EmitirVistoria } from '../pages/gestao-unidade/VistoriaUnidade';
import { mockFetch } from './mock-fetch';

afterEach(() => { vi.restoreAllMocks(); vi.unstubAllGlobals(); });

it('pré-seleciona ambientes do layout e imprime as categorias e documentos escolhidos', async () => {
  mockFetch({
    '/unidades/u1/gestao': { body: { id: 'u1', nome: 'Unidade teste', tipo: 'UBSF', dadosGestao: null, documentosGestao: [],
      setores: [{ id: 'recepcao', nome: 'Recepção' }, { id: 'farmacia', nome: 'Farmácia' }] } },
    '/programacoes-manutencao': { body: { itens: [], total: 0 } },
  });
  const showModal = HTMLDialogElement.prototype.showModal;
  const close = HTMLDialogElement.prototype.close;
  HTMLDialogElement.prototype.showModal = function () { this.setAttribute('open', ''); };
  HTMLDialogElement.prototype.close = function () { this.removeAttribute('open'); };
  const write = vi.fn();
  vi.spyOn(window, 'open').mockReturnValue({
    opener: null, close: vi.fn(),
    document: { body: document.createElement('div'), open: vi.fn(), write, close: vi.fn(), getElementById: vi.fn() },
  } as unknown as Window);
  try {
    render(<EmitirVistoria rota="/unidades/u1/gestao" contexto="Mudança da recepção" tipo="ALTERACAO_LAYOUT" setores={['Recepção']} processoSei="SEI-42" />);
    fireEvent.click(screen.getByRole('button', { name: 'Emitir caderno de vistoria' }));
    expect(await screen.findByRole('checkbox', { name: 'Recepção' })).toBeChecked();
    expect(screen.getByRole('checkbox', { name: 'Farmácia' })).not.toBeChecked();
    fireEvent.click(screen.getByRole('checkbox', { name: 'Hidráulica' }));
    fireEvent.click(screen.getByRole('checkbox', { name: 'PBA aprovado e planta da situação atual' }));
    fireEvent.click(screen.getByRole('button', { name: 'Gerar caderno' }));
    await waitFor(() => expect(write).toHaveBeenCalledTimes(1));
    const html = write.mock.calls[0][0];
    expect(html).toContain('Conferência documental · Alteração de layout');
    expect(html).toContain('Processo SEI SEI-42');
    expect(html).toContain('<h2>Recepção</h2>');
    expect(html).toContain('<td>Fissuras</td>');
    expect(html).not.toContain('<h2>Farmácia</h2>');
    expect(html).not.toContain('<h3>Hidráulica</h3>');
    expect(html).not.toContain('PBA aprovado e planta da situação atual');
    expect(html).not.toContain('Registros de limpeza dos reservatórios');
  } finally {
    HTMLDialogElement.prototype.showModal = showModal;
    HTMLDialogElement.prototype.close = close;
  }
});
