import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { runInNewContext } from 'node:vm';

const adaptador = readFileSync(resolve(__dirname, '../../deploy/firebase/demonstracao.js'), 'utf8');

async function iniciarDemonstracao(email = 'demo@exemplo.org') {
  const armazenamento = new Map<string, string>();
  const navegador = { fetch: jest.fn() as typeof fetch };
  runInNewContext(adaptador, {
    window: navegador, location: { origin: 'https://demo.example.invalid' },
    localStorage: { getItem: (chave: string) => armazenamento.get(chave) ?? null,
      setItem: (chave: string, valor: string) => armazenamento.set(chave, valor) },
    document: { addEventListener: jest.fn() }, URL, Headers, Response, crypto: { randomUUID: () => 'contrato-criado' },
  });
  const chamar = (rota: string, init?: RequestInit) => navegador.fetch('/api' + rota, init);
  const login = await chamar('/auth/login', {
    method: 'POST', body: JSON.stringify({ email, senha: 'triagem-demonstracao' }),
  });
  const { token } = await login.json();
  return {
    salvar: (chave: string, dados: unknown) => armazenamento.set('sgp-previa-inventario-' + chave, JSON.stringify(dados)),
    chamar: (rota: string, init?: RequestInit) => chamar(rota, { ...init, headers: { Authorization: 'Bearer ' + token } }),
  };
}

it.each([
  ['equipamentos', 'EQUIPAMENTO', 'modelo-medicao-equipamentos', 180],
  ['civil', 'CIVIL', 'modelo-medicao-civil', 120],
] as const)('permite ao prestador de %s emitir a medição inicial do seu contrato fictício', async (conta, modalidade, id, total) => {
  const demo = await iniciarDemonstracao(`prestador-${conta}@example.invalid`);
  const rota = '/medicao-prestador';
  const fila = await demo.chamar(`${rota}?modalidade=${modalidade}`);
  expect(fila.status).toBe(200);
  expect((await fila.json()).chamados).toContainEqual(expect.objectContaining({ id, osAssinada: true, tipo: modalidade }));
  const outra = modalidade === 'CIVIL' ? 'EQUIPAMENTO' : 'CIVIL';
  expect((await demo.chamar(`${rota}?modalidade=${outra}`)).status).toBe(403);
  const emissao = await demo.chamar(rota, { method: 'POST', body: JSON.stringify({ numero: 'SIM-01', chamadosIds: [id] }) });
  expect(emissao.status).toBe(200);
  expect(await emissao.json()).toMatchObject({ numero: 'SIM-01', total });
  const historico = await demo.chamar(`${rota}?modalidade=${modalidade}`);
  expect((await historico.json()).medicoes).toMatchObject([{ numero: 'SIM-01', chamadosAtivos: [id] }]);
});

it('preserva as peças cadastradas em um navegador já usado e acrescenta os exemplos ausentes', async () => {
  const demo = await iniciarDemonstracao('prestador-equipamentos@example.invalid');
  const contrato = 'contrato-empresa-equipamentos-ficticia';
  demo.salvar('pecas-equipamentos-' + contrato, [{ id: 'peca-antiga', codigo: 'PEC-CAP', descricao: 'Capacitor cadastrado', unidade: 'un', preco: '99.00' }]);
  const catalogo = await demo.chamar('/medicao-prestador/catalogo/equipamentos?contratoId=' + contrato);
  expect((await catalogo.json()).itens).toMatchObject([
    { id: 'peca-antiga', codigo: 'PEC-CAP', preco: '99.00' }, { codigo: 'SRV-CORR' },
  ]);
});

it('localiza o fornecedor de um contrato cadastrado na demonstração, mesmo após editar seu nome', async () => {
  const demo = await iniciarDemonstracao();
  const resposta = await demo.chamar('/contratos', {
    method: 'POST', body: JSON.stringify({ numero: 'DEMO-NOVO', prestadorId: 'prestador-demo', ativo: true,
      vigenciaInicio: '2026-01-01', vigenciaFim: '2099-12-31', itens: [] }),
  });
  expect(resposta.status).toBe(201);
  const { id } = await resposta.json();
  const fornecedor = 'Fornecedor Renomeado de Teste';
  expect((await demo.chamar('/prestadores/prestador-demo', { method: 'PATCH', body: JSON.stringify({ nome: fornecedor }) })).status).toBe(200);

  const lista = await demo.chamar('/monitoramento/contratos?busca=' + encodeURIComponent(fornecedor));
  expect(lista.status).toBe(200);
  expect((await lista.json()).registros).toContainEqual(expect.objectContaining({ id, numero: 'DEMO-NOVO', fornecedor }));
  const detalhe = await demo.chamar('/monitoramento/contratos/' + id);
  expect((await detalhe.json()).instrumento).toMatchObject({ id, fornecedor });
});

it('mantém a consulta de contratos e atas com registros incompletos ou antigos', async () => {
  const demo = await iniciarDemonstracao();
  demo.salvar('contratos', [{ id: 'legado', numero: 'LEGADO', ativo: true, prestadorId: 'fora-do-catalogo' }]);
  demo.salvar('atas', [
    { id: 'ata-legada', numero: 'ATA-LEGADA', ativo: true, fornecedor: 'Fornecedor Histórico', vencimento: '2099-12-31' },
    { id: 'ata-cadastrada', numero: 'ATA-CADASTRADA', ativo: true, prestadorId: 'prestador-demo', vencimento: '2099-12-31' },
  ]);
  const contratos = await demo.chamar('/monitoramento/contratos');
  expect((await contratos.json()).registros).toContainEqual(expect.objectContaining({
    id: 'legado', fornecedor: 'Fornecedor não localizado', fim: null, situacao: 'SEM_VIGENCIA',
  }));
  const atas = await demo.chamar('/monitoramento/atas');
  expect((await atas.json()).registros).toEqual([
    expect.objectContaining({ id: 'ata-cadastrada', fornecedor: 'Prestador de demonstração' }),
    expect.objectContaining({ id: 'ata-legada', fornecedor: 'Fornecedor Histórico' }),
    expect.objectContaining({ id: 'ata-demo-civil' }),
    expect.objectContaining({ id: 'ata-demo-equipamento' }),
  ]);

  const civil = await demo.chamar('/monitoramento/atas?modalidade=CIVIL');
  expect((await civil.json()).registros).toEqual([expect.objectContaining({ id: 'ata-demo-civil' })]);
  const equipamento = await demo.chamar('/monitoramento/atas?modalidade=EQUIPAMENTO');
  expect((await equipamento.json()).registros).toEqual([expect.objectContaining({ id: 'ata-demo-equipamento' })]);
  const patrimonio = await demo.chamar('/monitoramento/atas?modalidade=PATRIMONIO');
  expect((await patrimonio.json()).registros).toEqual([
    expect.objectContaining({ id: 'ata-cadastrada' }),
    expect.objectContaining({ id: 'ata-legada' }),
  ]);
});
