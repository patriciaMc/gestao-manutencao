import { it, expect, vi } from 'vitest';
import { baixarArquivoProtegido } from '../api/client';
import { carregarFotoOS } from '../components/FotosOrdemServico';
vi.mock('../api/client', () => ({ baixarArquivoProtegido: vi.fn() }));
it('usa download protegido e libera a URL temporária após incorporar a imagem', async () => {
  vi.mocked(baixarArquivoProtegido).mockResolvedValue('blob:foto-teste');
  const revogar = vi.fn(); Object.defineProperty(URL, 'revokeObjectURL', { configurable: true, value: revogar });
  vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response(new Uint8Array([1,2,3]), { headers: { 'content-type': 'image/png' } })));
  const foto = await carregarFotoOS('/uploads/solicitacoes/foto.png');
  expect(baixarArquivoProtegido).toHaveBeenCalledWith('/uploads/solicitacoes/foto.png');
  expect(foto.formato).toBe('png'); expect(foto.bytes).toEqual(new Uint8Array([1,2,3]));
  expect(revogar).toHaveBeenCalledWith('blob:foto-teste');
});
it('recusa URL externa e não omite falha no download', async () => {
  await expect(carregarFotoOS('https://externo.test/foto.jpg')).rejects.toThrow('inválido');
  vi.mocked(baixarArquivoProtegido).mockRejectedValueOnce(new Error('Sem acesso'));
  await expect(carregarFotoOS('/uploads/solicitacoes/foto.jpg')).rejects.toThrow('Sem acesso');
});
