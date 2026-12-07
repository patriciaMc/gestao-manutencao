import { render, screen } from '@testing-library/react';
import { renderToStaticMarkup } from 'react-dom/server';
import userEvent from '@testing-library/user-event';
import { it, expect } from 'vitest';
import { MemoryRouter, Routes, Route, Link } from 'react-router-dom';
import { NumeroChamado } from '../components/NumeroChamado';
import { ListaConversas } from '../pages/conversas/Conversas';
import type { ConversaResumo } from '../types';
it('abre o chamado pelo código com teclado, usando link real', async () => {
  render(<MemoryRouter><Routes><Route path="/" element={<NumeroChamado codigo="MAN-0010" para="/manutencoes/m10" />} /><Route path="/manutencoes/m10" element={<h1>Detalhe do chamado</h1>} /></Routes></MemoryRouter>);
  const link = screen.getByRole('link', { name: 'Número do chamado MAN-0010' });
  expect(link).toHaveAttribute('href', '/manutencoes/m10');
  await userEvent.tab(); expect(link).toHaveFocus(); await userEvent.keyboard('{Enter}');
  expect(await screen.findByRole('heading', { name: 'Detalhe do chamado' })).toBeVisible();
});
it('não cria links aninhados quando o número já está dentro de um link', () => {
  const { container } = render(<MemoryRouter><Link to="/manutencoes/m10"><NumeroChamado codigo="MAN-0010" /></Link></MemoryRouter>);
  expect(container.querySelectorAll('a')).toHaveLength(1);
  expect(container.querySelector('a a')).toBeNull();
});
it('mantém a referência navegável em relatórios estáticos sem Router', () => {
  expect(renderToStaticMarkup(<NumeroChamado codigo="MAN-0010" para="/manutencoes/m10" />)).toContain('href="/manutencoes/m10"');
});
it('código na conversa abre o detalhe; o título mantém o acesso à conversa', () => {
  const c = { id: 'm10', numero: 10, contexto: 'manutencao', titulo: 'Reparo de torneira', naoLidas: 1, ultimaEm: '2026-12-06T10:00:00Z', ultimoAutor: 'Unidade', ultimoTexto: 'Mensagem' } as ConversaResumo;
  const { container } = render(<MemoryRouter><ListaConversas conversas={[c]} erro={null} aoTentar={() => {}} /></MemoryRouter>);
  expect(screen.getByRole('link', { name: 'Número do chamado MAN-0010' })).toHaveAttribute('href', '/manutencoes/m10');
  expect(screen.getByRole('link', { name: /Reparo de torneira/ })).toHaveAttribute('href', '/conversas/manutencao/m10');
  expect(container.querySelector('a a')).toBeNull();
});
