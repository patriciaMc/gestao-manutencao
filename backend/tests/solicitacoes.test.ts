import request from 'supertest';
import { Prisma } from '@prisma/client';
import { prismaMock } from './prisma-mock';
import { criarApp } from '../src/app';
import { auth } from './helpers';

const app = criarApp();

const UUID = '4fa8b6a4-6f7e-4f7e-8b6a-46f7e4f7e8b6';
const UUID2 = '4fa8b6a4-6f7e-4f7e-8b6a-46f7e4f7e8b7';
const EQUIP_UUID = '4fa8b6a4-6f7e-4f7e-8b6a-46f7e4f7e8b8';

const equipamentoAtivo = {
  id: 'eq-1',
  tombamento: '12348/2023',
  unidadeId: 'unidade-1',
  tipoEquipamentoId: 'tipo-1',
  status: 'ATIVO',
};

const solicitacaoBase = {
  id: 'sol-1',
  tipo: 'CESSAO_USO',
  status: 'PENDENTE_APROVACAO',
  unidadeOrigemId: 'unidade-1',
  unidadeDestinoId: null,
  entidadeExternaNome: 'Hospital Regional (outro município)',
  equipamentoId: 'eq-1',
  tipoEquipamentoId: null,
  quantidade: null,
  justificativa: 'Necessidade urgente',
  origemRecurso: null,
  ataId: null,
  valorVinculado: null,
  motivoNegacao: null,
  anexoUrl: null,
  dataRetornoPrevista: null,
  estadoRecebimento: null,
  numeroPedidoBranet: null,
  prioridade: null,
  recebimentoOk: null,
  observacaoRecebimento: null,
  automatica: false,
  criadoPorId: 'user-2',
  decididoPorId: null,
  criadoEm: new Date(),
  atualizadoEm: new Date(),
  unidadeOrigem: { id: 'unidade-1', nome: 'UBS Sul', emailBase: 'sul@jlle.gov' },
  unidadeDestino: null,
  equipamento: {
    id: 'eq-1',
    tombamento: '12348/2023',
    descricao: 'Autoclave 21L',
    status: 'ATIVO',
    emendaParlamentar: false,
    tipoEquipamentoId: 'tipo-1',
  },
  tipoEquipamento: null,
  ata: null,
  criadoPor: { nome: 'Carlos' },
  decididoPor: null,
  itensGerados: [] as Array<{ id: string; tombamento: string; descricao: string }>,
};

describe('Solicitações — criação (UC10/UC13/UC16, RN02, RN05)', () => {
  beforeEach(() => {
    prismaMock.tipoEquipamento.count.mockImplementation(async (consulta) => {
      const ids = consulta?.where?.id;
      return typeof ids === 'object' && Array.isArray(ids.in) ? ids.in.length : 0;
    });
  });

  it('Gestor cria cessão de uso reservando 1 unidade do estoque de galpão por item', async () => {
    prismaMock.estoqueGalpao.findMany.mockResolvedValue([
      { id: 'est-1', unidadeId: 'galpao-1', quantidade: 5 },
    ] as never);
    prismaMock.solicitacao.create.mockResolvedValue({
      ...solicitacaoBase,
      status: 'RESERVADO',
      unidadeOrigemId: 'galpao-1',
      equipamentoId: null,
      equipamento: null,
      tipoEquipamentoId: 'tipo-1',
      quantidade: 1,
    } as never);
    const res = await request(app)
      .post('/solicitacoes')
      .set(auth('OPERADOR'))
      .send({
        titulo: 'Título do pedido', tipo: 'CESSAO_USO',
        itens: [{ tipoEquipamentoId: UUID, numerosPatrimonio: ['12345/2026'] }],
        entidadeExternaNome: 'Hospital Regional (outro município)',
        justificativa: 'Necessidade urgente de equipamento adicional',
      });
    expect(res.status).toBe(201);
    expect(res.body.ids).toEqual(['sol-1']);
    // Sem aprovação — já reserva do estoque e nasce RESERVADO — a origem é
    // o galpão que tinha saldo (o Gestor não tem unidade própria).
    expect(prismaMock.estoqueGalpao.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: 'est-1', quantidade: { gte: 1 } },
        data: { quantidade: { decrement: 1 } },
      }),
    );
    expect(prismaMock.solicitacao.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          status: 'RESERVADO',
          unidadeOrigemId: 'galpao-1',
          quantidade: 1,
          numerosPatrimonio: ['12345/2026'],
        }),
      }),
    );
  });

  it('Gestor cria cessão com múltiplos tipos de equipamento: uma Solicitacao por item', async () => {
    prismaMock.estoqueGalpao.findMany.mockResolvedValue([
      { id: 'est-1', unidadeId: 'galpao-1', quantidade: 5 },
    ] as never);
    prismaMock.solicitacao.create.mockResolvedValue({
      ...solicitacaoBase,
      status: 'RESERVADO',
      unidadeOrigemId: 'galpao-1',
      equipamentoId: null,
      equipamento: null,
    } as never);
    const res = await request(app)
      .post('/solicitacoes')
      .set(auth('OPERADOR'))
      .send({
        titulo: 'Título do pedido', tipo: 'CESSAO_USO',
        itens: [
          { tipoEquipamentoId: UUID, numerosPatrimonio: ['12345/2026'] },
          { tipoEquipamentoId: EQUIP_UUID, numerosPatrimonio: ['12346/2026'] },
        ],
        entidadeExternaNome: 'Hospital Regional (outro município)',
        justificativa: 'Cessão de dois tipos de equipamento',
      });
    expect(res.status).toBe(201);
    expect(res.body.ids).toEqual(['sol-1', 'sol-1']);
  });

  it('cessão de uso exige o nº de patrimônio de cada item', async () => {
    const res = await request(app)
      .post('/solicitacoes')
      .set(auth('OPERADOR'))
      .send({
        titulo: 'Título do pedido', tipo: 'CESSAO_USO',
        itens: [{ tipoEquipamentoId: UUID }],
        entidadeExternaNome: 'Hospital Regional (outro município)',
        justificativa: 'Faltando o nº de patrimônio',
      });
    expect(res.status).toBe(422);
    expect(prismaMock.solicitacao.create).not.toHaveBeenCalled();
  });

  it('bloqueia UNIDADE de abrir cessão de uso — exclusiva do Gestor de Patrimônio', async () => {
    const res = await request(app)
      .post('/solicitacoes')
      .set(auth('UNIDADE', { unidadeId: 'unidade-1' }))
      .send({
        titulo: 'Título do pedido', tipo: 'CESSAO_USO',
        itens: [{ tipoEquipamentoId: UUID, quantidade: 1 }],
        entidadeExternaNome: 'Hospital Regional (outro município)',
        justificativa: 'Necessidade urgente de equipamento adicional',
      });
    expect(res.status).toBe(403);
    expect(prismaMock.solicitacao.create).not.toHaveBeenCalled();
  });

  it('cessão de uso exige ao menos um item', async () => {
    const res = await request(app)
      .post('/solicitacoes')
      .set(auth('OPERADOR'))
      .send({
        titulo: 'Título do pedido', tipo: 'CESSAO_USO',
        entidadeExternaNome: 'Hospital Regional (outro município)',
        justificativa: 'Necessidade urgente de equipamento adicional',
      });
    expect(res.status).toBe(422);
    expect(prismaMock.solicitacao.create).not.toHaveBeenCalled();
  });

  it('cessão de uso exige o nome da entidade externa', async () => {
    const res = await request(app)
      .post('/solicitacoes')
      .set(auth('OPERADOR'))
      .send({
        titulo: 'Título do pedido', tipo: 'CESSAO_USO',
        itens: [{ tipoEquipamentoId: UUID, quantidade: 1 }],
        justificativa: 'Necessidade urgente de equipamento adicional',
      });
    expect(res.status).toBe(422);
    expect(prismaMock.solicitacao.create).not.toHaveBeenCalled();
  });

  it('bloqueia cessão de uso sem estoque suficiente (fluxo simples, sem aguardar disponibilidade)', async () => {
    prismaMock.estoqueGalpao.findMany.mockResolvedValue([
      { id: 'est-1', unidadeId: 'galpao-1', quantidade: 0 },
    ] as never);
    const res = await request(app)
      .post('/solicitacoes')
      .set(auth('OPERADOR'))
      .send({
        titulo: 'Título do pedido', tipo: 'CESSAO_USO',
        itens: [{ tipoEquipamentoId: UUID, numerosPatrimonio: ['12345/2026'] }],
        entidadeExternaNome: 'Hospital Regional',
        justificativa: 'Justificativa qualquer',
      });
    expect(res.status).toBe(422);
    expect(prismaMock.solicitacao.create).not.toHaveBeenCalled();
  });

  it('empréstimo é criado pendente de aprovação do Gestor, sem tocar no equipamento ainda', async () => {
    prismaMock.equipamento.findUnique.mockResolvedValue(equipamentoAtivo as never);
    prismaMock.solicitacao.create.mockResolvedValue({
      ...solicitacaoBase,
      tipo: 'EMPRESTIMO',
      status: 'PENDENTE_APROVACAO',
      unidadeDestinoId: 'unidade-2',
      unidadeDestino: { id: 'unidade-2', nome: 'UBS Centro', emailBase: 'centro@jlle.gov' },
    } as never);
    const res = await request(app)
      .post('/solicitacoes')
      .set(auth('UNIDADE', { unidadeId: 'unidade-1' }))
      .send({
        titulo: 'Título do pedido', tipo: 'EMPRESTIMO',
        processoSei: '26.0.000123-4',
        ambienteUso: 'FARMACIA', impactoAtendimento: 'SEM_IMPACTO',
        unidadeDestinoId: UUID2,
        dataRetornoPrevista: '2026-12-01',
        itens: [{ equipamentoId: UUID }],
        justificativa: 'Empréstimo durante manutenção do nosso equipamento',
      });
    expect(res.status).toBe(201);
    // Só passa a movimentar o equipamento quando a origem confirma a saída,
    // depois de aprovado pelo Gestor — não na criação.
    expect(prismaMock.equipamento.update).not.toHaveBeenCalled();
  });

  it('empréstimo exige a data final', async () => {
    prismaMock.equipamento.findUnique.mockResolvedValue(equipamentoAtivo as never);
    const res = await request(app)
      .post('/solicitacoes')
      .set(auth('UNIDADE', { unidadeId: 'unidade-1' }))
      .send({
        titulo: 'Título do pedido', tipo: 'EMPRESTIMO',
        processoSei: '26.0.000123-4',
        ambienteUso: 'FARMACIA', impactoAtendimento: 'SEM_IMPACTO',
        unidadeDestinoId: UUID2,
        itens: [{ equipamentoId: UUID }],
        justificativa: 'Empréstimo sem informar a data final',
      });
    expect(res.status).toBe(422);
    expect(prismaMock.solicitacao.create).not.toHaveBeenCalled();
  });

  it('empréstimo com múltiplos equipamentos: uma Solicitacao por item, mesma unidade de destino', async () => {
    prismaMock.equipamento.findUnique.mockResolvedValue(equipamentoAtivo as never);
    prismaMock.solicitacao.create.mockResolvedValue({
      ...solicitacaoBase,
      tipo: 'EMPRESTIMO',
      status: 'PENDENTE_APROVACAO',
      unidadeDestinoId: 'unidade-2',
      unidadeDestino: { id: 'unidade-2', nome: 'UBS Centro', emailBase: 'centro@jlle.gov' },
    } as never);
    const res = await request(app)
      .post('/solicitacoes')
      .set(auth('UNIDADE', { unidadeId: 'unidade-1' }))
      .send({
        titulo: 'Título do pedido', tipo: 'EMPRESTIMO',
        processoSei: '26.0.000123-4',
        ambienteUso: 'FARMACIA', impactoAtendimento: 'SEM_IMPACTO',
        unidadeDestinoId: UUID2,
        dataRetornoPrevista: '2026-12-01',
        itens: [{ equipamentoId: UUID }, { equipamentoId: EQUIP_UUID }],
        justificativa: 'Empréstimo de dois equipamentos para a mesma unidade',
      });
    expect(res.status).toBe(201);
    expect(res.body.ids).toEqual(['sol-1', 'sol-1']);
  });

  it('empréstimo rejeita o mesmo equipamento repetido na mesma solicitação', async () => {
    const res = await request(app)
      .post('/solicitacoes')
      .set(auth('UNIDADE', { unidadeId: 'unidade-1' }))
      .send({
        titulo: 'Título do pedido', tipo: 'EMPRESTIMO',
        processoSei: '26.0.000123-4',
        ambienteUso: 'FARMACIA', impactoAtendimento: 'SEM_IMPACTO',
        unidadeDestinoId: UUID2,
        itens: [{ equipamentoId: UUID }, { equipamentoId: UUID }],
        justificativa: 'Equipamento duplicado',
      });
    expect(res.status).toBe(422);
    expect(prismaMock.solicitacao.create).not.toHaveBeenCalled();
  });

  it('cria solicitação de ampliação com um item selecionado (RF28)', async () => {
    prismaMock.solicitacao.create.mockResolvedValue({
      ...solicitacaoBase,
      tipo: 'AMPLIACAO',
      equipamentoId: null,
      equipamento: null,
      entidadeExternaNome: null,
      tipoEquipamentoId: 'tipo-1',
      quantidade: 2,
    } as never);
    const res = await request(app)
      .post('/solicitacoes')
      .set(auth('UNIDADE', { unidadeId: 'unidade-1' }))
      .send({
        titulo: 'Título do pedido', tipo: 'AMPLIACAO',
        processoSei: '26.0.000123-4',
        ambienteUso: 'FARMACIA', impactoAtendimento: 'SEM_IMPACTO',
        itens: [{ tipoEquipamentoId: UUID, quantidade: 2 }],
        origemRecurso: 'EMENDA_PARLAMENTAR',
        justificativa: 'Ampliação da capacidade de atendimento',
      });
    expect(res.status).toBe(201);
    expect(res.body.ids).toEqual(['sol-1']);
  });

  it('cria ampliação com múltiplos itens: uma Solicitacao por item (feedback do cliente 17/08)', async () => {
    prismaMock.solicitacao.create
      .mockResolvedValueOnce({ ...solicitacaoBase, id: 'sol-a', tipo: 'AMPLIACAO' } as never)
      .mockResolvedValueOnce({ ...solicitacaoBase, id: 'sol-b', tipo: 'AMPLIACAO' } as never);
    const res = await request(app)
      .post('/solicitacoes')
      .set(auth('UNIDADE', { unidadeId: 'unidade-1' }))
      .send({
        titulo: 'Título do pedido', tipo: 'AMPLIACAO',
        processoSei: '26.0.000123-4',
        ambienteUso: 'FARMACIA', impactoAtendimento: 'SEM_IMPACTO',
        itens: [
          { tipoEquipamentoId: UUID, quantidade: 1 },
          { tipoEquipamentoId: UUID2, quantidade: 3 },
        ],
        justificativa: 'Ampliação da capacidade de atendimento',
      });
    expect(res.status).toBe(201);
    expect(res.body.ids).toEqual(['sol-a', 'sol-b']);
    expect(prismaMock.solicitacao.create).toHaveBeenCalledTimes(2);
  });

  it('o título é obrigatório: vai aparado para todas as solicitações criadas juntas e é recusado se faltar', async () => {
    prismaMock.solicitacao.create
      .mockResolvedValueOnce({ ...solicitacaoBase, id: 'sol-a', tipo: 'AMPLIACAO' } as never)
      .mockResolvedValueOnce({ ...solicitacaoBase, id: 'sol-b', tipo: 'AMPLIACAO' } as never);
    const corpo = {
      tipo: 'AMPLIACAO',
      processoSei: '26.0.000123-4',
      ambienteUso: 'FARMACIA', impactoAtendimento: 'SEM_IMPACTO',
      itens: [
        { tipoEquipamentoId: UUID, quantidade: 1 },
        { tipoEquipamentoId: UUID2, quantidade: 3 },
      ],
      justificativa: 'Ampliação da capacidade de atendimento',
    };
    const res = await request(app)
      .post('/solicitacoes')
      .set(auth('UNIDADE', { unidadeId: 'unidade-1' }))
      .send({ ...corpo, titulo: '  Consultório novo da UBS Norte  ' });
    expect(res.status).toBe(201);
    expect(prismaMock.solicitacao.create).toHaveBeenCalledTimes(2);
    for (const chamada of prismaMock.solicitacao.create.mock.calls) {
      expect((chamada[0] as { data: { titulo: string } }).data.titulo).toBe('Consultório novo da UBS Norte');
    }

    prismaMock.solicitacao.create.mockClear();
    const ausente = await request(app).post('/solicitacoes').set(auth('UNIDADE', { unidadeId: 'unidade-1' })).send(corpo);
    const emBranco = await request(app)
      .post('/solicitacoes')
      .set(auth('UNIDADE', { unidadeId: 'unidade-1' }))
      .send({ ...corpo, titulo: '   ' });
    expect(ausente.status).toBe(422);
    expect(emBranco.status).toBe(422);
    expect(prismaMock.solicitacao.create).not.toHaveBeenCalled();
  });

  it('recusa título com mais de 80 caracteres', async () => {
    const res = await request(app)
      .post('/solicitacoes')
      .set(auth('UNIDADE', { unidadeId: 'unidade-1' }))
      .send({
        titulo: 'Título do pedido', tipo: 'AMPLIACAO',
        processoSei: '26.0.000123-4',
        ambienteUso: 'FARMACIA', impactoAtendimento: 'SEM_IMPACTO',
        titulo: 'a'.repeat(81),
        itens: [{ tipoEquipamentoId: UUID, quantidade: 1 }],
        justificativa: 'Ampliação da capacidade de atendimento',
      });
    expect(res.status).toBe(422);
    expect(prismaMock.solicitacao.create).not.toHaveBeenCalled();
  });

  it('a busca da lista também procura no título', async () => {
    prismaMock.solicitacao.findMany.mockResolvedValue([]);
    await request(app).get('/solicitacoes?busca=consultorio').set(auth('OPERADOR'));
    const where = (prismaMock.solicitacao.findMany.mock.calls[0][0] as { where: { AND: Array<{ OR: unknown[] }> } }).where;
    expect(where.AND[0].OR).toContainEqual({ titulo: { contains: 'consultorio', mode: 'insensitive' } });
  });

  it('ampliação sem itens selecionados é rejeitada', async () => {
    const res = await request(app)
      .post('/solicitacoes')
      .set(auth('UNIDADE', { unidadeId: 'unidade-1' }))
      .send({ titulo: 'Título do pedido', tipo: 'AMPLIACAO',
        processoSei: '26.0.000123-4',
        ambienteUso: 'FARMACIA', impactoAtendimento: 'SEM_IMPACTO', itens: [], justificativa: 'Ampliação sem itens' });
    expect(res.status).toBe(422);
    expect(prismaMock.solicitacao.create).not.toHaveBeenCalled();
  });

  it('cria ampliação sem origem do recurso: assume REGULAR por padrão (campo tirado do formulário)', async () => {
    prismaMock.solicitacao.create.mockResolvedValue({
      ...solicitacaoBase,
      tipo: 'AMPLIACAO',
      equipamentoId: null,
      equipamento: null,
      entidadeExternaNome: null,
      tipoEquipamentoId: 'tipo-1',
      quantidade: 2,
      origemRecurso: 'REGULAR',
    } as never);
    const res = await request(app)
      .post('/solicitacoes')
      .set(auth('UNIDADE', { unidadeId: 'unidade-1' }))
      .send({
        titulo: 'Título do pedido', tipo: 'AMPLIACAO',
        processoSei: '26.0.000123-4',
        ambienteUso: 'FARMACIA', impactoAtendimento: 'SEM_IMPACTO',
        itens: [{ tipoEquipamentoId: UUID, quantidade: 2 }],
        justificativa: 'Ampliação da capacidade de atendimento',
      });
    expect(res.status).toBe(201);
    expect(prismaMock.solicitacao.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ origemRecurso: 'REGULAR' }),
      }),
    );
  });

  it('cria solicitação de substituição com equipamento a trocar e item de reposição', async () => {
    prismaMock.equipamento.findUnique.mockResolvedValue(equipamentoAtivo as never);
    prismaMock.solicitacao.create.mockResolvedValue({
      ...solicitacaoBase,
      tipo: 'SUBSTITUICAO',
      entidadeExternaNome: null,
      tipoEquipamentoId: 'tipo-1',
      quantidade: 1,
    } as never);
    const res = await request(app)
      .post('/solicitacoes')
      .set(auth('UNIDADE', { unidadeId: 'unidade-1' }))
      .send({
        titulo: 'Título do pedido', tipo: 'SUBSTITUICAO',
        processoSei: '26.0.000123-4',
        ambienteUso: 'FARMACIA', impactoAtendimento: 'SEM_IMPACTO',
        itens: [
          {
            equipamentoId: EQUIP_UUID,
            tipoEquipamentoId: UUID2,
            quantidade: 1,
            justificativa: 'Equipamento com defeito irreparável',
          },
        ],
        origemRecurso: 'REGULAR',
      });
    expect(res.status).toBe(201);
    expect(res.body.ids).toEqual(['sol-1']);
  });

  it('substituição aceita equipamento já baixado (fluxo automático RN07)', async () => {
    prismaMock.equipamento.findUnique.mockResolvedValue({
      ...equipamentoAtivo,
      status: 'BAIXADO',
    } as never);
    prismaMock.solicitacao.create.mockResolvedValue({
      ...solicitacaoBase,
      tipo: 'SUBSTITUICAO',
      tipoEquipamentoId: 'tipo-1',
      quantidade: 1,
    } as never);
    const res = await request(app)
      .post('/solicitacoes')
      .set(auth('UNIDADE', { unidadeId: 'unidade-1' }))
      .send({
        titulo: 'Título do pedido', tipo: 'SUBSTITUICAO',
        processoSei: '26.0.000123-4',
        ambienteUso: 'FARMACIA', impactoAtendimento: 'SEM_IMPACTO',
        itens: [
          {
            equipamentoId: EQUIP_UUID,
            tipoEquipamentoId: UUID2,
            quantidade: 1,
            justificativa: 'Equipamento já baixado por manutenção',
          },
        ],
        origemRecurso: 'REGULAR',
      });
    expect(res.status).toBe(201);
  });

  it('cria substituição com múltiplos equipamentos: uma Solicitacao por item (feedback do cliente 25/08)', async () => {
    prismaMock.equipamento.findUnique
      .mockResolvedValueOnce({ ...equipamentoAtivo, id: 'eq-1' } as never)
      .mockResolvedValueOnce({ ...equipamentoAtivo, id: 'eq-2' } as never);
    prismaMock.solicitacao.create
      .mockResolvedValueOnce({ ...solicitacaoBase, id: 'sol-a', tipo: 'SUBSTITUICAO' } as never)
      .mockResolvedValueOnce({ ...solicitacaoBase, id: 'sol-b', tipo: 'SUBSTITUICAO' } as never);
    const res = await request(app)
      .post('/solicitacoes')
      .set(auth('UNIDADE', { unidadeId: 'unidade-1' }))
      .send({
        titulo: 'Título do pedido', tipo: 'SUBSTITUICAO',
        processoSei: '26.0.000123-4',
        ambienteUso: 'FARMACIA', impactoAtendimento: 'SEM_IMPACTO',
        itens: [
          {
            equipamentoId: UUID,
            tipoEquipamentoId: UUID2,
            quantidade: 1,
            justificativa: 'Primeiro equipamento com defeito irreparável',
          },
          {
            equipamentoId: EQUIP_UUID,
            tipoEquipamentoId: UUID2,
            quantidade: 2,
            justificativa: 'Segundo equipamento com defeito irreparável',
          },
        ],
      });
    expect(res.status).toBe(201);
    expect(res.body.ids).toEqual(['sol-a', 'sol-b']);
    expect(prismaMock.solicitacao.create).toHaveBeenCalledTimes(2);
  });

  it('substituição sem itens selecionados é rejeitada', async () => {
    const res = await request(app)
      .post('/solicitacoes')
      .set(auth('UNIDADE', { unidadeId: 'unidade-1' }))
      .send({ titulo: 'Título do pedido', tipo: 'SUBSTITUICAO',
        processoSei: '26.0.000123-4',
        ambienteUso: 'FARMACIA', impactoAtendimento: 'SEM_IMPACTO', itens: [], justificativa: 'Substituição sem itens' });
    expect(res.status).toBe(422);
    expect(prismaMock.solicitacao.create).not.toHaveBeenCalled();
  });

  it('substituição rejeita item sem equipamento a substituir', async () => {
    const res = await request(app)
      .post('/solicitacoes')
      .set(auth('UNIDADE', { unidadeId: 'unidade-1' }))
      .send({
        titulo: 'Título do pedido', tipo: 'SUBSTITUICAO',
        processoSei: '26.0.000123-4',
        ambienteUso: 'FARMACIA', impactoAtendimento: 'SEM_IMPACTO',
        itens: [{ tipoEquipamentoId: UUID2, quantidade: 1 }],
        justificativa: 'Substituição sem equipamento informado',
      });
    expect(res.status).toBe(422);
    expect(prismaMock.solicitacao.create).not.toHaveBeenCalled();
  });

  it('substituição rejeita item sem justificativa própria (feedback do cliente 25/08)', async () => {
    const res = await request(app)
      .post('/solicitacoes')
      .set(auth('UNIDADE', { unidadeId: 'unidade-1' }))
      .send({
        titulo: 'Título do pedido', tipo: 'SUBSTITUICAO',
        processoSei: '26.0.000123-4',
        ambienteUso: 'FARMACIA', impactoAtendimento: 'SEM_IMPACTO',
        itens: [{ equipamentoId: UUID, tipoEquipamentoId: UUID2, quantidade: 1 }],
      });
    expect(res.status).toBe(422);
    expect(prismaMock.solicitacao.create).not.toHaveBeenCalled();
  });

  it('substituição rejeita o mesmo equipamento repetido na mesma solicitação', async () => {
    const res = await request(app)
      .post('/solicitacoes')
      .set(auth('UNIDADE', { unidadeId: 'unidade-1' }))
      .send({
        titulo: 'Título do pedido', tipo: 'SUBSTITUICAO',
        processoSei: '26.0.000123-4',
        ambienteUso: 'FARMACIA', impactoAtendimento: 'SEM_IMPACTO',
        itens: [
          { equipamentoId: UUID, tipoEquipamentoId: UUID2, quantidade: 1 },
          { equipamentoId: UUID, tipoEquipamentoId: UUID2, quantidade: 1 },
        ],
        justificativa: 'Mesmo equipamento duas vezes',
      });
    expect(res.status).toBe(422);
    expect(prismaMock.solicitacao.create).not.toHaveBeenCalled();
  });

  it('recolha exige ao menos um equipamento (feedback do cliente 26/08 — sem destino na criação)', async () => {
    const res = await request(app)
      .post('/solicitacoes')
      .set(auth('UNIDADE', { unidadeId: 'unidade-1' }))
      .send({ titulo: 'Título do pedido', tipo: 'RECOLHA',
        ambienteUso: 'FARMACIA', impactoAtendimento: 'SEM_IMPACTO', itens: [], justificativa: 'Recolha sem itens' });
    expect(res.status).toBe(422);
    expect(prismaMock.solicitacao.create).not.toHaveBeenCalled();
  });

  it('cria recolha com múltiplos equipamentos: uma Solicitacao por item, sem escolher destino (feedback do cliente 26/08)', async () => {
    prismaMock.equipamento.findUnique
      .mockResolvedValueOnce({ ...equipamentoAtivo, id: 'eq-1' } as never)
      .mockResolvedValueOnce({ ...equipamentoAtivo, id: 'eq-2' } as never);
    prismaMock.solicitacao.create
      .mockResolvedValueOnce({ ...solicitacaoBase, id: 'sol-a', tipo: 'RECOLHA' } as never)
      .mockResolvedValueOnce({ ...solicitacaoBase, id: 'sol-b', tipo: 'RECOLHA' } as never);
    const res = await request(app)
      .post('/solicitacoes')
      .set(auth('UNIDADE', { unidadeId: 'unidade-1' }))
      .send({
        titulo: 'Título do pedido', tipo: 'RECOLHA',
        ambienteUso: 'FARMACIA', impactoAtendimento: 'SEM_IMPACTO',
        itens: [{ equipamentoId: UUID }, { equipamentoId: EQUIP_UUID }],
        justificativa: 'Equipamentos sem uso',
      });
    expect(res.status).toBe(201);
    expect(res.body.ids).toEqual(['sol-a', 'sol-b']);
    expect(prismaMock.solicitacao.create).toHaveBeenCalledTimes(2);
    expect(prismaMock.solicitacao.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.not.objectContaining({ unidadeDestinoId: expect.anything() }),
      }),
    );
  });

  it('recolha rejeita o mesmo equipamento repetido na mesma solicitação', async () => {
    const res = await request(app)
      .post('/solicitacoes')
      .set(auth('UNIDADE', { unidadeId: 'unidade-1' }))
      .send({
        titulo: 'Título do pedido', tipo: 'RECOLHA',
        ambienteUso: 'FARMACIA', impactoAtendimento: 'SEM_IMPACTO',
        itens: [{ equipamentoId: UUID }, { equipamentoId: UUID }],
        justificativa: 'Equipamento sem uso',
      });
    expect(res.status).toBe(422);
    expect(prismaMock.solicitacao.create).not.toHaveBeenCalled();
  });
});

describe('Solicitações — aprovação e atas (UC17, RN08, RN09, FA03, FA04)', () => {
  const ampliacaoPendente = {
    ...solicitacaoBase,
    tipo: 'AMPLIACAO',
    equipamentoId: null,
    equipamento: null,
    unidadeDestinoId: null,
    unidadeDestino: null,
    entidadeExternaNome: null,
    tipoEquipamentoId: 'tipo-1',
    tipoEquipamento: { id: 'tipo-1', nome: 'Autoclave', codigo: 'AUT' },
    quantidade: 1,
  };

  it('nega solicitação com motivo (FA03)', async () => {
    prismaMock.solicitacao.findUnique.mockResolvedValue(solicitacaoBase as never);
    prismaMock.solicitacao.update.mockResolvedValue({
      ...solicitacaoBase,
      status: 'NEGADA',
      motivoNegacao: 'Sem disponibilidade',
    } as never);
    const res = await request(app)
      .post('/solicitacoes/sol-1/negar')
      .set(auth('OPERADOR'))
      .send({ motivo: 'Sem disponibilidade' });
    expect(res.status).toBe(200);
    expect(prismaMock.equipamento.update).not.toHaveBeenCalled();
    expect(prismaMock.notificacao.create).toHaveBeenCalled();
  });

  it('bloqueia negar depois de aprovada, mesmo aguardando disponibilidade (feedback 18/08: uma vez aprovada está aprovada)', async () => {
    prismaMock.solicitacao.findUnique.mockResolvedValue({
      ...solicitacaoBase,
      status: 'AGUARDANDO_DISPONIBILIDADE',
    } as never);
    const res = await request(app)
      .post('/solicitacoes/sol-1/negar')
      .set(auth('OPERADOR'))
      .send({ motivo: 'Mudança de plano' });
    expect(res.status).toBe(422);
    expect(prismaMock.solicitacao.update).not.toHaveBeenCalled();
  });

  it('aprova ampliação sem estoque: AGUARDANDO_DISPONIBILIDADE (sem expor ata ao solicitante)', async () => {
    prismaMock.$queryRaw.mockResolvedValue([{ id: 'sol-1' }]);
    prismaMock.solicitacao.findUnique.mockResolvedValue(ampliacaoPendente as never);
    prismaMock.estoqueGalpao.findMany.mockResolvedValue([] as never);
    prismaMock.solicitacao.update.mockResolvedValue({
      ...ampliacaoPendente,
      status: 'AGUARDANDO_DISPONIBILIDADE',
    } as never);
    const res = await request(app)
      .post('/solicitacoes/sol-1/aprovar')
      .set(auth('OPERADOR'))
      .send({ prioridade: 2 });
    expect(res.status).toBe(200);
    expect(res.body.status).toBe('AGUARDANDO_DISPONIBILIDADE');
    expect(prismaMock.estoqueGalpao.updateMany).not.toHaveBeenCalled();
  });

  it('bloqueia aprovar ampliação/substituição sem prioridade (feedback 18/08)', async () => {
    prismaMock.solicitacao.findUnique.mockResolvedValue(ampliacaoPendente as never);
    const res = await request(app)
      .post('/solicitacoes/sol-1/aprovar')
      .set(auth('OPERADOR'))
      .send();
    expect(res.status).toBe(422);
    expect(res.body.mensagem).toContain('prioridade');
    expect(prismaMock.solicitacao.update).not.toHaveBeenCalled();
  });

  it('aprova ampliação com estoque suficiente: RESERVADO direto, decrementando o galpão com mais saldo', async () => {
    prismaMock.$queryRaw.mockResolvedValue([{ id: 'sol-1' }]);
    prismaMock.solicitacao.findUnique.mockResolvedValue(ampliacaoPendente as never);
    // Já na ordem que o orderBy: { quantidade: 'desc' } devolveria de verdade
    prismaMock.estoqueGalpao.findMany.mockResolvedValue([
      { id: 'est-2', unidadeId: 'galpao-2', quantidade: 5 },
      { id: 'est-1', unidadeId: 'galpao-1', quantidade: 2 },
    ] as never);
    prismaMock.solicitacao.update.mockResolvedValue({
      ...ampliacaoPendente,
      status: 'RESERVADO',
    } as never);
    const res = await request(app)
      .post('/solicitacoes/sol-1/aprovar')
      .set(auth('OPERADOR'))
      .send({ prioridade: 3 });
    expect(res.status).toBe(200);
    expect(res.body.status).toBe('RESERVADO');
    expect(prismaMock.estoqueGalpao.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: 'est-2', quantidade: { gte: 1 } },
        data: { quantidade: { decrement: 1 } },
      }),
    );
  });

  it('aprova com prioridade definida pelo Gestor (feedback 17/08)', async () => {
    prismaMock.$queryRaw.mockResolvedValue([{ id: 'sol-1' }]);
    prismaMock.solicitacao.findUnique.mockResolvedValue(ampliacaoPendente as never);
    prismaMock.estoqueGalpao.findMany.mockResolvedValue([] as never);
    prismaMock.solicitacao.update.mockResolvedValue({
      ...ampliacaoPendente,
      status: 'AGUARDANDO_DISPONIBILIDADE',
      prioridade: 1,
    } as never);
    const res = await request(app)
      .post('/solicitacoes/sol-1/aprovar')
      .set(auth('OPERADOR'))
      .send({ prioridade: 1 });
    expect(res.status).toBe(200);
    expect(prismaMock.solicitacao.update).toHaveBeenCalledWith(
      expect.objectContaining({ data: expect.objectContaining({ prioridade: 1 }) }),
    );
  });

  it('aprova recolha marcando aguardando Patrimônio: vai pro galpão padrão sem lançamento no Branet ainda (feedback 27/08)', async () => {
    prismaMock.solicitacao.findUnique.mockResolvedValue({
      ...solicitacaoBase,
      tipo: 'RECOLHA',
      status: 'PENDENTE_APROVACAO',
    } as never);
    prismaMock.unidade.findFirst.mockResolvedValue({ id: 'galpao-1', tipo: 'GALPAO', nome: 'Galpão CIAD/Branet' } as never);
    prismaMock.solicitacao.update.mockResolvedValue({
      ...solicitacaoBase,
      tipo: 'RECOLHA',
      status: 'AGUARDANDO_ENTREGA',
      unidadeDestinoId: 'galpao-1',
      pedidoEntregaRegistradoEm: null,
    } as never);
    const res = await request(app)
      .post('/solicitacoes/sol-1/aprovar')
      .set(auth('OPERADOR'))
      .send({ etapaRecolha: 'PATRIMONIO' });
    expect(res.status).toBe(200);
    expect(prismaMock.solicitacao.update).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ unidadeDestinoId: 'galpao-1', pedidoEntregaRegistradoEm: null }),
      }),
    );
  });

  it('aprova recolha marcando direto aguardando Branet, pulando a etapa Patrimônio (feedback 27/08)', async () => {
    prismaMock.solicitacao.findUnique.mockResolvedValue({
      ...solicitacaoBase,
      tipo: 'RECOLHA',
      status: 'PENDENTE_APROVACAO',
    } as never);
    prismaMock.unidade.findFirst.mockResolvedValue({ id: 'galpao-1', tipo: 'GALPAO', nome: 'Galpão CIAD/Branet' } as never);
    prismaMock.solicitacao.update.mockResolvedValue({
      ...solicitacaoBase,
      tipo: 'RECOLHA',
      status: 'AGUARDANDO_ENTREGA',
      unidadeDestinoId: 'galpao-1',
      pedidoEntregaRegistradoEm: new Date(),
    } as never);
    const res = await request(app)
      .post('/solicitacoes/sol-1/aprovar')
      .set(auth('OPERADOR'))
      .send({ etapaRecolha: 'BRANET' });
    expect(res.status).toBe(200);
    expect(prismaMock.solicitacao.update).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ unidadeDestinoId: 'galpao-1', pedidoEntregaRegistradoEm: expect.any(Date) }),
      }),
    );
  });

  it('bloqueia aprovar recolha sem informar a etapa (Patrimônio ou Branet)', async () => {
    prismaMock.solicitacao.findUnique.mockResolvedValue({
      ...solicitacaoBase,
      tipo: 'RECOLHA',
      status: 'PENDENTE_APROVACAO',
    } as never);
    const res = await request(app)
      .post('/solicitacoes/sol-1/aprovar')
      .set(auth('OPERADOR'))
      .send({});
    expect(res.status).toBe(422);
    expect(prismaMock.solicitacao.update).not.toHaveBeenCalled();
  });

  it('bloqueia vínculo com ata vencida (RN08)', async () => {
    prismaMock.solicitacao.findUnique.mockResolvedValue({
      ...ampliacaoPendente,
      status: 'AGUARDANDO_DISPONIBILIDADE',
    } as never);
    prismaMock.estoqueGalpao.findMany.mockResolvedValue([]);
    prismaMock.ata.findUnique.mockResolvedValue({
      id: 'ata-1',
      numero: '045/2025',
      saldo: new Prisma.Decimal(100000),
      valorTotal: new Prisma.Decimal(100000),
      vencimento: new Date('2020-01-01'),
      ativo: true,
    } as never);
    const res = await request(app)
      .post('/solicitacoes/sol-1/vincular-ata')
      .set(auth('OPERADOR'))
      .send({ ataId: UUID, valorVinculado: 5000 });
    expect(res.status).toBe(422);
    expect(res.body.mensagem).toContain('vencida');
  });

  it('bloqueia aprovação acima do saldo da ata (RN09)', async () => {
    prismaMock.solicitacao.findUnique.mockResolvedValue({
      ...ampliacaoPendente,
      status: 'AGUARDANDO_DISPONIBILIDADE',
    } as never);
    prismaMock.estoqueGalpao.findMany.mockResolvedValue([]);
    prismaMock.ata.findUnique.mockResolvedValue({
      id: 'ata-1',
      numero: '045/2025',
      saldo: new Prisma.Decimal(1000),
      valorTotal: new Prisma.Decimal(100000),
      vencimento: new Date(Date.now() + 90 * 24 * 60 * 60 * 1000),
      ativo: true,
    } as never);
    const res = await request(app)
      .post('/solicitacoes/sol-1/vincular-ata')
      .set(auth('OPERADOR'))
      .send({ ataId: UUID, valorVinculado: 5000 });
    expect(res.status).toBe(422);
    expect(res.body.mensagem).toContain('Saldo insuficiente');
  });

  it('vincula ata válida com saldo: vira RESERVADO sem tocar o estoque (UC17/RF29)', async () => {
    prismaMock.solicitacao.findUnique.mockResolvedValue({
      ...ampliacaoPendente,
      status: 'AGUARDANDO_DISPONIBILIDADE',
    } as never);
    prismaMock.estoqueGalpao.findMany.mockResolvedValue([]);
    prismaMock.ata.findUnique.mockResolvedValue({
      id: 'ata-1',
      numero: '045/2025',
      saldo: new Prisma.Decimal(100000),
      valorTotal: new Prisma.Decimal(250000),
      vencimento: new Date(Date.now() + 90 * 24 * 60 * 60 * 1000),
      ativo: true,
    } as never);
    prismaMock.solicitacao.update.mockResolvedValue({
      ...ampliacaoPendente,
      status: 'RESERVADO',
      ata: { id: 'ata-1', numero: '045/2025' },
    } as never);
    const res = await request(app)
      .post('/solicitacoes/sol-1/vincular-ata')
      .set(auth('OPERADOR'))
      .send({ ataId: UUID, valorVinculado: 5000 });
    expect(res.status).toBe(200);
    expect(res.body.status).toBe('RESERVADO');
    expect(prismaMock.estoqueGalpao.updateMany).not.toHaveBeenCalled();
  });

  it('tenta reservar do estoque de novo quando ainda não há disponibilidade', async () => {
    prismaMock.solicitacao.findUnique.mockResolvedValue({
      ...ampliacaoPendente,
      status: 'AGUARDANDO_DISPONIBILIDADE',
    } as never);
    prismaMock.estoqueGalpao.findMany.mockResolvedValue([] as never);
    const res = await request(app)
      .post('/solicitacoes/sol-1/tentar-reservar-estoque')
      .set(auth('OPERADOR'))
      .send();
    expect(res.status).toBe(422);
    expect(res.body.mensagem).toContain('estoque suficiente');
  });

  it('tenta reservar do estoque de novo e consegue: vira RESERVADO', async () => {
    prismaMock.solicitacao.findUnique.mockResolvedValue({
      ...ampliacaoPendente,
      status: 'AGUARDANDO_DISPONIBILIDADE',
    } as never);
    prismaMock.estoqueGalpao.findMany.mockResolvedValue([
      { id: 'est-1', unidadeId: 'galpao-1', quantidade: 3 },
    ] as never);
    prismaMock.solicitacao.update.mockResolvedValue({
      ...ampliacaoPendente,
      status: 'RESERVADO',
    } as never);
    const res = await request(app)
      .post('/solicitacoes/sol-1/tentar-reservar-estoque')
      .set(auth('OPERADOR'))
      .send();
    expect(res.status).toBe(200);
    expect(res.body.status).toBe('RESERVADO');
  });

  it('Gestor aprova empréstimo: vira AGUARDANDO_SAIDA, sem tocar no equipamento ainda', async () => {
    prismaMock.solicitacao.findUnique.mockResolvedValue({
      ...solicitacaoBase,
      tipo: 'EMPRESTIMO',
      status: 'PENDENTE_APROVACAO',
      unidadeDestinoId: 'unidade-2',
      unidadeDestino: { id: 'unidade-2', nome: 'UBS Centro', emailBase: 'centro@jlle.gov' },
    } as never);
    prismaMock.solicitacao.update.mockResolvedValue({
      ...solicitacaoBase,
      tipo: 'EMPRESTIMO',
      status: 'AGUARDANDO_SAIDA',
    } as never);
    const res = await request(app)
      .post('/solicitacoes/sol-1/aprovar')
      .set(auth('OPERADOR'))
      .send();
    expect(res.status).toBe(200);
    expect(res.body.status).toBe('AGUARDANDO_SAIDA');
    expect(prismaMock.equipamento.update).not.toHaveBeenCalled();
  });

  it('cessão de uso não passa por aprovação — já nasce em AGUARDANDO_SAIDA', async () => {
    prismaMock.solicitacao.findUnique.mockResolvedValue({
      ...solicitacaoBase,
      tipo: 'CESSAO_USO',
      status: 'AGUARDANDO_SAIDA',
    } as never);
    const res = await request(app)
      .post('/solicitacoes/sol-1/aprovar')
      .set(auth('OPERADOR'))
      .send();
    expect(res.status).toBe(422);
    expect(prismaMock.solicitacao.update).not.toHaveBeenCalled();
  });
});

describe('Solicitações — cessão externa, empréstimo e recolha (UC12, UC14, UC15, UC18)', () => {
  it('cessão de uso não usa mais o endpoint de confirmar-saida (fluxo passou a ser via lançar no Branet)', async () => {
    prismaMock.solicitacao.findUnique.mockResolvedValue({
      ...solicitacaoBase,
      status: 'RESERVADO',
    } as never);
    const res = await request(app)
      .post('/solicitacoes/sol-1/confirmar-saida')
      .set(auth('UNIDADE', { unidadeId: 'unidade-1' }))
      .send();
    expect(res.status).toBe(422);
    expect(prismaMock.solicitacao.update).not.toHaveBeenCalled();
  });

  it('Gestor marca cessão de uso reservada como lançada no Branet: conclui direto, sem gerar equipamento novo (RF22)', async () => {
    prismaMock.solicitacao.findUnique.mockResolvedValue({
      ...solicitacaoBase,
      status: 'RESERVADO',
      unidadeOrigemId: 'galpao-1',
      equipamentoId: null,
      equipamento: null,
      tipoEquipamentoId: 'tipo-1',
      quantidade: 3,
    } as never);
    prismaMock.solicitacao.update.mockResolvedValue({
      ...solicitacaoBase,
      status: 'CONCLUIDA',
      numeroPedidoBranet: '99999',
    } as never);
    const res = await request(app)
      .post('/solicitacoes/sol-1/lancar-branet')
      .set(auth('OPERADOR'))
      .send({ numeroPedidoBranet: '99999' });
    expect(res.status).toBe(200);
    expect(res.body.status).toBe('CONCLUIDA');
    expect(prismaMock.equipamento.create).not.toHaveBeenCalled();
    expect(prismaMock.solicitacao.update).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ status: 'CONCLUIDA', numeroPedidoBranet: '99999' }),
      }),
    );
  });

  it('empréstimo não usa mais o endpoint de confirmar-recebimento (fluxo passou a ser via confirmar-saida)', async () => {
    prismaMock.solicitacao.findUnique.mockResolvedValue({
      ...solicitacaoBase,
      tipo: 'EMPRESTIMO',
      status: 'AGUARDANDO_SAIDA',
      unidadeDestinoId: 'unidade-2',
      unidadeDestino: { id: 'unidade-2', nome: 'UBS Centro', emailBase: 'centro@jlle.gov' },
    } as never);
    const res = await request(app)
      .post('/solicitacoes/sol-1/confirmar-recebimento')
      .set(auth('UNIDADE', { unidadeId: 'unidade-2' }))
      .send({});
    expect(res.status).toBe(422);
    expect(prismaMock.solicitacao.update).not.toHaveBeenCalled();
  });

  it('empréstimo: origem confirma saída, equipamento vai pro inventário do destino como EMPRESTADO (RF25/RN06)', async () => {
    prismaMock.solicitacao.findUnique.mockResolvedValue({
      ...solicitacaoBase,
      tipo: 'EMPRESTIMO',
      status: 'AGUARDANDO_SAIDA',
      unidadeDestinoId: 'unidade-2',
      unidadeDestino: { id: 'unidade-2', nome: 'UBS Centro', emailBase: 'centro@jlle.gov' },
    } as never);
    prismaMock.solicitacao.update.mockResolvedValue({
      ...solicitacaoBase,
      tipo: 'EMPRESTIMO',
      status: 'AGUARDANDO_RETORNO',
      unidadeDestinoId: 'unidade-2',
      unidadeDestino: { id: 'unidade-2', nome: 'UBS Centro', emailBase: 'centro@jlle.gov' },
    } as never);
    const res = await request(app)
      .post('/solicitacoes/sol-1/confirmar-saida')
      .set(auth('UNIDADE', { unidadeId: 'unidade-1' }))
      .send();
    expect(res.status).toBe(200);
    expect(res.body.status).toBe('AGUARDANDO_RETORNO');
    expect(prismaMock.equipamento.update).toHaveBeenCalledWith(
      expect.objectContaining({
        data: { status: 'EMPRESTADO', unidadeTemporariaId: 'unidade-2' },
      }),
    );
  });

  it('origem confirma retorno do empréstimo: equipamento volta a ATIVO (RF27)', async () => {
    prismaMock.solicitacao.findUnique.mockResolvedValue({
      ...solicitacaoBase,
      tipo: 'EMPRESTIMO',
      status: 'AGUARDANDO_RETORNO',
    } as never);
    prismaMock.solicitacao.update.mockResolvedValue({
      ...solicitacaoBase,
      tipo: 'EMPRESTIMO',
      status: 'CONCLUIDA',
    } as never);
    const res = await request(app)
      .post('/solicitacoes/sol-1/confirmar-retorno')
      .set(auth('UNIDADE', { unidadeId: 'unidade-1' }))
      .send();
    expect(res.status).toBe(200);
    expect(prismaMock.equipamento.update).toHaveBeenCalledWith(
      expect.objectContaining({
        data: { status: 'ATIVO', unidadeTemporariaId: null },
      }),
    );
  });

  it('origem confirma retorno após a data final: sinaliza atraso no histórico, sem bloquear (FA05)', async () => {
    prismaMock.solicitacao.findUnique.mockResolvedValue({
      ...solicitacaoBase,
      tipo: 'EMPRESTIMO',
      status: 'AGUARDANDO_RETORNO',
      dataRetornoPrevista: new Date('2020-01-01'),
    } as never);
    prismaMock.solicitacao.update.mockResolvedValue({
      ...solicitacaoBase,
      tipo: 'EMPRESTIMO',
      status: 'CONCLUIDA',
    } as never);
    const res = await request(app)
      .post('/solicitacoes/sol-1/confirmar-retorno')
      .set(auth('UNIDADE', { unidadeId: 'unidade-1' }))
      .send();
    expect(res.status).toBe(200);
    expect(prismaMock.movimentacao.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          descricao: expect.stringContaining('devolução após o prazo previsto'),
        }),
      }),
    );
  });

  it('bloqueia o Gestor de Patrimônio de confirmar saída — só a unidade de origem', async () => {
    const res = await request(app)
      .post('/solicitacoes/sol-1/confirmar-saida')
      .set(auth('OPERADOR'))
      .send();
    expect(res.status).toBe(403);
    expect(prismaMock.solicitacao.update).not.toHaveBeenCalled();
  });

  it('bloqueia o Gestor de Patrimônio de confirmar retorno — só a unidade de origem', async () => {
    const res = await request(app)
      .post('/solicitacoes/sol-1/confirmar-retorno')
      .set(auth('OPERADOR'))
      .send();
    expect(res.status).toBe(403);
    expect(prismaMock.solicitacao.update).not.toHaveBeenCalled();
  });

  it('unidade confirma a recolha aprovada como Aguardando Branet: vira Aguardando Validação (feedback 26/08)', async () => {
    prismaMock.solicitacao.findUnique.mockResolvedValue({
      ...solicitacaoBase,
      tipo: 'RECOLHA',
      status: 'AGUARDANDO_ENTREGA',
      unidadeDestinoId: 'galpao-1',
      pedidoEntregaRegistradoEm: new Date(),
    } as never);
    prismaMock.solicitacao.update.mockResolvedValue({
      ...solicitacaoBase,
      tipo: 'RECOLHA',
      status: 'AGUARDANDO_VALIDACAO',
    } as never);
    const res = await request(app)
      .post('/solicitacoes/sol-1/confirmar-recolha')
      .set(auth('UNIDADE', { unidadeId: 'unidade-1' }))
      .send();
    expect(res.status).toBe(200);
    expect(prismaMock.solicitacao.update).toHaveBeenCalledWith(
      expect.objectContaining({ data: { status: 'AGUARDANDO_VALIDACAO' } }),
    );
    expect(prismaMock.equipamento.update).not.toHaveBeenCalled();
  });

  it('unidade confirma a recolha mesmo aprovada como Aguardando Patrimônio — a etapa não é um pré-requisito (feedback 27/08)', async () => {
    prismaMock.solicitacao.findUnique.mockResolvedValue({
      ...solicitacaoBase,
      tipo: 'RECOLHA',
      status: 'AGUARDANDO_ENTREGA',
      unidadeDestinoId: 'galpao-1',
      pedidoEntregaRegistradoEm: null,
    } as never);
    prismaMock.solicitacao.update.mockResolvedValue({
      ...solicitacaoBase,
      tipo: 'RECOLHA',
      status: 'AGUARDANDO_VALIDACAO',
    } as never);
    const res = await request(app)
      .post('/solicitacoes/sol-1/confirmar-recolha')
      .set(auth('UNIDADE', { unidadeId: 'unidade-1' }))
      .send();
    expect(res.status).toBe(200);
    expect(prismaMock.solicitacao.update).toHaveBeenCalledWith(
      expect.objectContaining({ data: { status: 'AGUARDANDO_VALIDACAO' } }),
    );
  });

  it('unidade não vê solicitação de outras unidades', async () => {
    prismaMock.solicitacao.findUnique.mockResolvedValue(solicitacaoBase as never);
    const res = await request(app)
      .get('/solicitacoes/sol-1')
      .set(auth('UNIDADE', { unidadeId: 'unidade-999' }));
    expect(res.status).toBe(403);
  });
});

describe('Solicitações — Gestor lança no Branet (tombamento + nº do pedido, feedback 17/08)', () => {
  const ampliacaoReservada = {
    ...solicitacaoBase,
    tipo: 'AMPLIACAO',
    status: 'RESERVADO',
    equipamentoId: null,
    equipamento: null,
    tipoEquipamentoId: 'tipo-1',
    tipoEquipamento: { id: 'tipo-1', nome: 'Autoclave', codigo: 'AUT' },
    quantidade: 1,
  };

  it('lança no Branet: cadastra o tombamento e vira AGUARDANDO_ENTREGA', async () => {
    prismaMock.solicitacao.findUnique.mockResolvedValue(ampliacaoReservada as never);
    prismaMock.equipamento.findMany.mockResolvedValue([] as never);
    prismaMock.equipamento.create.mockResolvedValue({ id: 'eq-novo', unidadeId: 'unidade-1' } as never);
    prismaMock.solicitacao.update.mockResolvedValue({
      ...ampliacaoReservada,
      status: 'AGUARDANDO_ENTREGA',
      numeroPedidoBranet: 'PED-123',
    } as never);
    const res = await request(app)
      .post('/solicitacoes/sol-1/lancar-branet')
      .set(auth('OPERADOR'))
      .send({
        numeroPedidoBranet: 'PED-123',
        itens: [{ tombamento: '20001/2026', descricao: 'Autoclave nova' }],
      });
    expect(res.status).toBe(200);
    expect(res.body.status).toBe('AGUARDANDO_ENTREGA');
    expect(prismaMock.equipamento.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ tombamento: '20001/2026', descricao: 'Autoclave', criadoPorSolicitacaoId: 'sol-1' }),
      }),
    );
    expect(prismaMock.solicitacao.update).toHaveBeenCalledWith(
      expect.objectContaining({
        data: {
          status: 'AGUARDANDO_ENTREGA',
          numeroPedidoBranet: 'PED-123',
          pedidoEntregaRegistradoEm: expect.any(Date),
        },
      }),
    );
  });

  it('lança no Branet e debita o saldo da ata (item comprado, sem tocar o estoque)', async () => {
    prismaMock.solicitacao.findUnique.mockResolvedValue({
      ...ampliacaoReservada,
      ataId: 'ata-1',
      valorVinculado: new Prisma.Decimal(5000),
    } as never);
    prismaMock.equipamento.findMany.mockResolvedValue([] as never);
    prismaMock.equipamento.create.mockResolvedValue({ id: 'eq-novo', unidadeId: 'unidade-1' } as never);
    prismaMock.ata.findUnique.mockResolvedValue({ id: 'ata-1', saldo: new Prisma.Decimal(100000) } as never);
    prismaMock.solicitacao.update.mockResolvedValue({
      ...ampliacaoReservada,
      status: 'AGUARDANDO_ENTREGA',
    } as never);
    const res = await request(app)
      .post('/solicitacoes/sol-1/lancar-branet')
      .set(auth('OPERADOR'))
      .send({
        numeroPedidoBranet: 'PED-124',
        itens: [{ tombamento: '20005/2026', descricao: 'Autoclave nova' }],
      });
    expect(res.status).toBe(200);
    expect(prismaMock.ata.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: 'ata-1', saldo: { gte: new Prisma.Decimal(5000) } },
        data: { saldo: { decrement: new Prisma.Decimal(5000) } },
      }),
    );
    expect(prismaMock.estoqueGalpao.upsert).not.toHaveBeenCalled();
  });

  it('substituição: lança no Branet e baixa o equipamento antigo', async () => {
    prismaMock.solicitacao.findUnique.mockResolvedValue({
      ...ampliacaoReservada,
      tipo: 'SUBSTITUICAO',
      equipamentoId: 'eq-1',
      equipamento: { ...solicitacaoBase.equipamento, status: 'ATIVO' },
    } as never);
    prismaMock.equipamento.findMany.mockResolvedValue([] as never);
    prismaMock.equipamento.create.mockResolvedValue({ id: 'eq-novo', unidadeId: 'unidade-1' } as never);
    prismaMock.solicitacao.update.mockResolvedValue({
      ...ampliacaoReservada,
      tipo: 'SUBSTITUICAO',
      status: 'AGUARDANDO_ENTREGA',
    } as never);
    const res = await request(app)
      .post('/solicitacoes/sol-1/lancar-branet')
      .set(auth('OPERADOR'))
      .send({
        numeroPedidoBranet: 'PED-125',
        itens: [{ tombamento: '20002/2026', descricao: 'Autoclave nova' }],
      });
    expect(res.status).toBe(200);
    expect(prismaMock.equipamento.update).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: 'eq-1' },
        data: { status: 'BAIXADO', motivoBaixa: 'SUBSTITUICAO' },
      }),
    );
  });

  it('bloqueia tombamento já cadastrado em outro equipamento (RN01)', async () => {
    prismaMock.solicitacao.findUnique.mockResolvedValue(ampliacaoReservada as never);
    prismaMock.equipamento.findMany.mockResolvedValue([{ tombamento: '20001/2026' }] as never);
    const res = await request(app)
      .post('/solicitacoes/sol-1/lancar-branet')
      .set(auth('OPERADOR'))
      .send({
        numeroPedidoBranet: 'PED-126',
        itens: [{ tombamento: '20001/2026', descricao: 'Autoclave' }],
      });
    expect(res.status).toBe(409);
  });

  it('exige o tombamento de todos os itens da quantidade solicitada', async () => {
    prismaMock.solicitacao.findUnique.mockResolvedValue({ ...ampliacaoReservada, quantidade: 2 } as never);
    const res = await request(app)
      .post('/solicitacoes/sol-1/lancar-branet')
      .set(auth('OPERADOR'))
      .send({
        numeroPedidoBranet: 'PED-127',
        itens: [{ tombamento: '20001/2026', descricao: 'Autoclave' }],
      });
    expect(res.status).toBe(422);
  });

  it('bloqueia lançar no Branet fora do status Reservado', async () => {
    prismaMock.solicitacao.findUnique.mockResolvedValue({
      ...ampliacaoReservada,
      status: 'AGUARDANDO_DISPONIBILIDADE',
    } as never);
    prismaMock.estoqueGalpao.findMany.mockResolvedValue([]);
    const res = await request(app)
      .post('/solicitacoes/sol-1/lancar-branet')
      .set(auth('OPERADOR'))
      .send({
        numeroPedidoBranet: 'PED-128',
        itens: [{ tombamento: '20001/2026', descricao: 'Autoclave' }],
      });
    expect(res.status).toBe(422);
  });

  it('bloqueia o Galpão de lançar no Branet (só o Gestor de Patrimônio)', async () => {
    const res = await request(app)
      .post('/solicitacoes/sol-1/lancar-branet')
      .set(auth('GALPAO', { unidadeId: 'galpao-1' }))
      .send({ numeroPedidoBranet: 'PED-129', itens: [{ tombamento: '1', descricao: 'x' }] });
    expect(res.status).toBe(403);
  });
});

describe('Solicitações — confirmação de recebimento OK/Não OK (feedback 17/08)', () => {
  const aguardandoEntrega = {
    ...solicitacaoBase,
    tipo: 'AMPLIACAO',
    status: 'AGUARDANDO_ENTREGA',
    equipamentoId: null,
    equipamento: null,
    tipoEquipamentoId: 'tipo-1',
    quantidade: 1,
    itensGerados: [{ id: EQUIP_UUID, tombamento: '20001/2026', descricao: 'Autoclave nova' }],
  };

  it('OK com tombamento batendo: vira AGUARDANDO_VALIDACAO sem anomalia', async () => {
    prismaMock.solicitacao.findUnique.mockResolvedValue(aguardandoEntrega as never);
    prismaMock.solicitacao.update.mockResolvedValue({
      ...aguardandoEntrega,
      status: 'AGUARDANDO_VALIDACAO',
      recebimentoOk: true,
    } as never);
    const res = await request(app)
      .post('/solicitacoes/sol-1/confirmar-recebimento')
      .set(auth('UNIDADE', { unidadeId: 'unidade-1' }))
      .send({ ok: true, itens: [{ equipamentoId: EQUIP_UUID, tombamentoConfirmado: '20001/2026' }] });
    expect(res.status).toBe(200);
    expect(prismaMock.solicitacao.update).toHaveBeenCalledWith(
      expect.objectContaining({
        data: { status: 'AGUARDANDO_VALIDACAO', recebimentoOk: true, observacaoRecebimento: null },
      }),
    );
  });

  it('OK com tombamento divergente: vira anomalia automaticamente', async () => {
    prismaMock.solicitacao.findUnique.mockResolvedValue(aguardandoEntrega as never);
    prismaMock.solicitacao.update.mockResolvedValue({
      ...aguardandoEntrega,
      status: 'AGUARDANDO_VALIDACAO',
      recebimentoOk: false,
    } as never);
    const res = await request(app)
      .post('/solicitacoes/sol-1/confirmar-recebimento')
      .set(auth('UNIDADE', { unidadeId: 'unidade-1' }))
      .send({ ok: true, itens: [{ equipamentoId: EQUIP_UUID, tombamentoConfirmado: '99999/2026' }] });
    expect(res.status).toBe(200);
    expect(prismaMock.solicitacao.update).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          recebimentoOk: false,
          observacaoRecebimento: expect.stringContaining('Divergência de patrimônio'),
        }),
      }),
    );
  });

  it('Não OK exige observação', async () => {
    prismaMock.solicitacao.findUnique.mockResolvedValue(aguardandoEntrega as never);
    const res = await request(app)
      .post('/solicitacoes/sol-1/confirmar-recebimento')
      .set(auth('UNIDADE', { unidadeId: 'unidade-1' }))
      .send({ ok: false });
    expect(res.status).toBe(422);
  });

  it('bloqueia o Gestor de Patrimônio de confirmar recebimento — só a Unidade (feedback 18/08)', async () => {
    prismaMock.solicitacao.findUnique.mockResolvedValue(aguardandoEntrega as never);
    const res = await request(app)
      .post('/solicitacoes/sol-1/confirmar-recebimento')
      .set(auth('OPERADOR'))
      .send({ ok: true, itens: [{ equipamentoId: EQUIP_UUID, tombamentoConfirmado: '20001/2026' }] });
    expect(res.status).toBe(403);
    expect(prismaMock.solicitacao.update).not.toHaveBeenCalled();
  });

  it('Não OK com observação: vira AGUARDANDO_VALIDACAO com o motivo registrado', async () => {
    prismaMock.solicitacao.findUnique.mockResolvedValue(aguardandoEntrega as never);
    prismaMock.solicitacao.update.mockResolvedValue({
      ...aguardandoEntrega,
      status: 'AGUARDANDO_VALIDACAO',
      recebimentoOk: false,
      observacaoRecebimento: 'Item chegou danificado',
    } as never);
    const res = await request(app)
      .post('/solicitacoes/sol-1/confirmar-recebimento')
      .set(auth('UNIDADE', { unidadeId: 'unidade-1' }))
      .send({ ok: false, observacao: 'Item chegou danificado' });
    expect(res.status).toBe(200);
    expect(res.body.status).toBe('AGUARDANDO_VALIDACAO');
  });
});

describe('Solicitações — validação final, ajuste de tombamento e conclusão', () => {
  const aguardandoValidacao = {
    ...solicitacaoBase,
    tipo: 'AMPLIACAO',
    status: 'AGUARDANDO_VALIDACAO',
    equipamentoId: null,
    equipamento: null,
    tipoEquipamentoId: 'tipo-1',
    itensGerados: [{ id: EQUIP_UUID, tombamento: '99999/2026', descricao: 'Autoclave nova' }],
  };

  it('Patrimônio conclui a solicitação depois que a unidade confirmou', async () => {
    prismaMock.solicitacao.findUnique.mockResolvedValue(aguardandoValidacao as never);
    prismaMock.solicitacao.update.mockResolvedValue({
      ...aguardandoValidacao,
      status: 'CONCLUIDA',
    } as never);
    const res = await request(app)
      .post('/solicitacoes/sol-1/concluir')
      .set(auth('OPERADOR'))
      .send();
    expect(res.status).toBe(200);
    expect(res.body.status).toBe('CONCLUIDA');
  });

  it('não deixa concluir antes da unidade confirmar', async () => {
    prismaMock.solicitacao.findUnique.mockResolvedValue({
      ...aguardandoValidacao,
      status: 'AGUARDANDO_ENTREGA',
    } as never);
    const res = await request(app)
      .post('/solicitacoes/sol-1/concluir')
      .set(auth('OPERADOR'))
      .send();
    expect(res.status).toBe(422);
  });

  it('Patrimônio conclui a recolha: move o equipamento pro galpão e registra a movimentação (feedback 26/08)', async () => {
    const recolhaAguardandoValidacao = {
      ...solicitacaoBase,
      tipo: 'RECOLHA',
      status: 'AGUARDANDO_VALIDACAO',
      equipamentoId: 'eq-1',
      unidadeDestinoId: 'galpao-1',
      itensGerados: [],
    };
    prismaMock.solicitacao.findUnique.mockResolvedValue(recolhaAguardandoValidacao as never);
    prismaMock.solicitacao.update.mockResolvedValue({
      ...recolhaAguardandoValidacao,
      status: 'CONCLUIDA',
    } as never);
    const res = await request(app)
      .post('/solicitacoes/sol-1/concluir')
      .set(auth('OPERADOR'))
      .send();
    expect(res.status).toBe(200);
    expect(res.body.status).toBe('CONCLUIDA');
    expect(prismaMock.equipamento.update).toHaveBeenCalledWith(
      expect.objectContaining({ where: { id: 'eq-1' }, data: { unidadeId: 'galpao-1', setorId: null } }),
    );
    expect(prismaMock.movimentacao.create).toHaveBeenCalledWith(
      expect.objectContaining({ data: expect.objectContaining({ tipo: 'RECOLHA', unidadeDestinoId: 'galpao-1' }) }),
    );
  });

  it('Gestor ajusta o tombamento divergente antes de concluir (exceção estreita à RN01)', async () => {
    prismaMock.solicitacao.findUnique.mockResolvedValue(aguardandoValidacao as never);
    prismaMock.equipamento.findMany.mockResolvedValue([] as never);
    prismaMock.solicitacao.update.mockResolvedValue(aguardandoValidacao as never);
    const res = await request(app)
      .patch('/solicitacoes/sol-1/ajustar-tombamento')
      .set(auth('OPERADOR'))
      .send({ itens: [{ equipamentoId: EQUIP_UUID, tombamento: '20001/2026' }] });
    expect(res.status).toBe(200);
    expect(prismaMock.equipamento.update).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: EQUIP_UUID },
        data: expect.objectContaining({ tombamento: '20001/2026' }),
      }),
    );
  });

  it('bloqueia ajustar tombamento fora de Aguardando Validação', async () => {
    prismaMock.solicitacao.findUnique.mockResolvedValue({
      ...aguardandoValidacao,
      status: 'AGUARDANDO_ENTREGA',
    } as never);
    const res = await request(app)
      .patch('/solicitacoes/sol-1/ajustar-tombamento')
      .set(auth('OPERADOR'))
      .send({ itens: [{ equipamentoId: EQUIP_UUID, tombamento: '20001/2026' }] });
    expect(res.status).toBe(422);
  });

  it('bloqueia ajustar tombamento de equipamento que não pertence à solicitação', async () => {
    prismaMock.solicitacao.findUnique.mockResolvedValue(aguardandoValidacao as never);
    const res = await request(app)
      .patch('/solicitacoes/sol-1/ajustar-tombamento')
      .set(auth('OPERADOR'))
      .send({ itens: [{ equipamentoId: 'eq-de-outra-solicitacao', tombamento: '20001/2026' }] });
    expect(res.status).toBe(422);
  });
});

describe('Solicitações — sinalização de disponibilidade (card avisa quando já dá pra reservar)', () => {
  const ampliacaoAguardando = {
    ...solicitacaoBase,
    id: 'sol-2',
    tipo: 'AMPLIACAO',
    equipamentoId: null,
    equipamento: null,
    status: 'AGUARDANDO_DISPONIBILIDADE',
    tipoEquipamentoId: 'tipo-1',
    tipoEquipamento: { id: 'tipo-1', nome: 'Autoclave', codigo: 'AUT' },
    quantidade: 3,
  };

  it('GET /solicitacoes/:id sinaliza disponivelParaReserva quando já chegou estoque suficiente', async () => {
    prismaMock.solicitacao.findUnique.mockResolvedValue(ampliacaoAguardando as never);
    prismaMock.estoqueGalpao.findMany.mockResolvedValue([
      { id: 'est-1', unidadeId: 'galpao-1', tipoEquipamentoId: 'tipo-1', quantidade: 5 },
    ] as never);
    const res = await request(app)
      .get('/solicitacoes/sol-2')
      .set(auth('OPERADOR'));
    expect(res.status).toBe(200);
    expect(res.body.disponivelParaReserva).toBe(true);
  });

  it('GET /solicitacoes/:id não sinaliza quando o estoque de nenhum galpão sozinho basta', async () => {
    prismaMock.solicitacao.findUnique.mockResolvedValue(ampliacaoAguardando as never);
    prismaMock.estoqueGalpao.findMany.mockResolvedValue([
      { id: 'est-1', unidadeId: 'galpao-1', tipoEquipamentoId: 'tipo-1', quantidade: 2 },
    ] as never);
    const res = await request(app)
      .get('/solicitacoes/sol-2')
      .set(auth('OPERADOR'));
    expect(res.status).toBe(200);
    expect(res.body.disponivelParaReserva).toBe(false);
  });

  it('GET /solicitacoes marca disponivelParaReserva só nos itens aguardando disponibilidade', async () => {
    prismaMock.solicitacao.findMany.mockResolvedValue([
      ampliacaoAguardando,
      { ...solicitacaoBase, id: 'sol-3', status: 'PENDENTE_APROVACAO' },
    ] as never);
    prismaMock.estoqueGalpao.findMany.mockResolvedValue([
      { id: 'est-1', unidadeId: 'galpao-1', tipoEquipamentoId: 'tipo-1', quantidade: 10 },
    ] as never);
    const res = await request(app).get('/solicitacoes').set(auth('OPERADOR'));
    expect(res.status).toBe(200);
    const [aguardando, pendente] = res.body;
    expect(aguardando.disponivelParaReserva).toBe(true);
    expect(pendente.disponivelParaReserva).toBe(false);
  });

  it('ordena Aguardando Disponibilidade por prioridade + antiguidade (feedback 17/08)', async () => {
    prismaMock.solicitacao.findMany.mockResolvedValue([] as never);
    prismaMock.estoqueGalpao.findMany.mockResolvedValue([] as never);
    await request(app)
      .get('/solicitacoes?status=AGUARDANDO_DISPONIBILIDADE')
      .set(auth('OPERADOR'));
    expect(prismaMock.solicitacao.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        orderBy: [{ prioridade: { sort: 'asc', nulls: 'last' } }, { criadoEm: 'asc' }],
      }),
    );
  });

  it('combina busca textual com o vínculo de origem ou destino da unidade', async () => {
    prismaMock.solicitacao.findMany.mockResolvedValue([] as never);
    const res = await request(app).get('/solicitacoes?busca=cadeira')
      .set(auth('UNIDADE', { unidadeId: 'unidade-1' }));
    expect(res.status).toBe(200);
    expect(prismaMock.solicitacao.findMany).toHaveBeenCalledWith(expect.objectContaining({
      where: {
        OR: [{ unidadeOrigemId: 'unidade-1' }, { unidadeDestinoId: 'unidade-1' }],
        AND: [{ OR: expect.arrayContaining([{ titulo: { contains: 'cadeira', mode: 'insensitive' } }]) }],
      },
    }));
  });

  it('mantém mais recente primeiro nos demais filtros', async () => {
    prismaMock.solicitacao.findMany.mockResolvedValue([] as never);
    await request(app).get('/solicitacoes').set(auth('OPERADOR'));
    expect(prismaMock.solicitacao.findMany).toHaveBeenCalledWith(
      expect.objectContaining({ orderBy: [{ criadoEm: 'desc' }] }),
    );
  });
});

describe('Solicitações — anexo (PDF ou imagem, feedback 17/08)', () => {
  it('unidade de origem anexa um arquivo à própria solicitação', async () => {
    prismaMock.solicitacao.findUnique.mockResolvedValue(solicitacaoBase as never);
    prismaMock.solicitacao.update.mockResolvedValue({
      ...solicitacaoBase,
      anexoUrl: '/uploads/solicitacoes/anexo.pdf',
    } as never);
    const res = await request(app)
      .post('/solicitacoes/sol-1/anexo')
      .set(auth('UNIDADE', { unidadeId: 'unidade-1' }))
      .attach('anexo', Buffer.from('%PDF-1.4 fake'), { filename: 'comprovante.pdf', contentType: 'application/pdf' });
    expect(res.status).toBe(200);
    expect(prismaMock.solicitacao.update).toHaveBeenCalledWith(
      expect.objectContaining({ data: expect.objectContaining({ anexoUrl: expect.stringContaining('/uploads/solicitacoes/') }) }),
    );
  });

  it('exige o arquivo no campo anexo', async () => {
    const res = await request(app)
      .post('/solicitacoes/sol-1/anexo')
      .set(auth('UNIDADE', { unidadeId: 'unidade-1' }));
    expect(res.status).toBe(422);
  });
});

describe('GET /solicitacoes/:id/historico', () => {
  const abertura = new Date('2026-10-01T10:00:00.000Z');

  it('lista a abertura e os eventos da solicitação em ordem cronológica, sem expor dados internos', async () => {
    prismaMock.solicitacao.findUnique.mockResolvedValue({ ...solicitacaoBase, criadoEm: abertura } as never);
    prismaMock.logAuditoria.findMany.mockResolvedValue([
      {
        id: 'log-1',
        acao: 'APROVAR_SOLICITACAO',
        criadoEm: new Date('2026-10-02T09:00:00.000Z'),
        dadosDepois: { status: 'RESERVADO', reservadoDoEstoque: true },
        usuario: { nome: 'Samuel' },
      },
      {
        id: 'log-2',
        acao: 'CONFIRMAR_RECEBIMENTO_ITEM',
        criadoEm: new Date('2026-10-03T09:00:00.000Z'),
        dadosDepois: { recebimentoOk: false, observacaoRecebimento: 'segredo' },
        usuario: null,
      },
    ] as never);

    const res = await request(app).get('/solicitacoes/sol-1/historico').set(auth('OPERADOR'));

    expect(res.status).toBe(200);
    expect(prismaMock.logAuditoria.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { entidade: 'solicitacao', entidadeId: 'sol-1' },
        orderBy: { criadoEm: 'asc' },
      }),
    );
    expect(res.body.map((e: { acao: string }) => e.acao)).toEqual([
      'ABRIR_SOLICITACAO',
      'APROVAR_SOLICITACAO',
      'CONFIRMAR_RECEBIMENTO_ITEM',
    ]);
    expect(res.body[0]).toMatchObject({ usuario: 'Carlos', criadoEm: abertura.toISOString() });
    expect(res.body[1]).toMatchObject({ usuario: 'Samuel' });
    expect(res.body[2]).toMatchObject({ usuario: null, recebimentoOk: false });
    expect(JSON.stringify(res.body)).not.toContain('segredo');
    expect(JSON.stringify(res.body)).not.toContain('dadosDepois');
  });

  it('bloqueia unidade que não participa da solicitação', async () => {
    prismaMock.solicitacao.findUnique.mockResolvedValue(solicitacaoBase as never);
    const res = await request(app)
      .get('/solicitacoes/sol-1/historico')
      .set(auth('UNIDADE', { unidadeId: 'outra-unidade' }));
    expect(res.status).toBe(403);
    expect(prismaMock.logAuditoria.findMany).not.toHaveBeenCalled();
  });
});

describe('Solicitações — proteção contra corrida em estoque e saldo de ata', () => {
  const ampliacao = {
    ...solicitacaoBase,
    tipo: 'AMPLIACAO',
    equipamentoId: null,
    equipamento: null,
    tipoEquipamentoId: 'tipo-1',
    quantidade: 1,
  };
  const ataValida = {
    id: 'ata-1',
    numero: '045/2025',
    saldo: new Prisma.Decimal(10000),
    valorTotal: new Prisma.Decimal(10000),
    vencimento: new Date(Date.now() + 90 * 24 * 60 * 60 * 1000),
    ativo: true,
  };

  it('não reserva quando outra transação consumiu o estoque entre a leitura e a escrita', async () => {
    prismaMock.solicitacao.findUnique.mockResolvedValue({ ...ampliacao, status: 'AGUARDANDO_DISPONIBILIDADE' } as never);
    prismaMock.estoqueGalpao.findMany.mockResolvedValue([{ id: 'est-1', unidadeId: 'galpao-1', quantidade: 1 }] as never);
    (prismaMock.estoqueGalpao.updateMany as jest.Mock).mockResolvedValue({ count: 0 });
    const res = await request(app)
      .post('/solicitacoes/sol-1/tentar-reservar-estoque')
      .set(auth('OPERADOR'));
    expect(res.status).toBe(422);
    expect(prismaMock.solicitacao.update).not.toHaveBeenCalled();
  });

  it('tenta o próximo galpão quando o primeiro perdeu a corrida', async () => {
    prismaMock.solicitacao.findUnique.mockResolvedValue({ ...ampliacao, status: 'AGUARDANDO_DISPONIBILIDADE' } as never);
    prismaMock.estoqueGalpao.findMany.mockResolvedValue([
      { id: 'est-1', unidadeId: 'galpao-1', quantidade: 3 },
      { id: 'est-2', unidadeId: 'galpao-2', quantidade: 2 },
    ] as never);
    (prismaMock.estoqueGalpao.updateMany as jest.Mock)
      .mockResolvedValueOnce({ count: 0 })
      .mockResolvedValueOnce({ count: 1 });
    prismaMock.solicitacao.update.mockResolvedValue({ ...ampliacao, status: 'RESERVADO' } as never);
    const res = await request(app)
      .post('/solicitacoes/sol-1/tentar-reservar-estoque')
      .set(auth('OPERADOR'));
    expect(res.status).toBe(200);
    expect(prismaMock.estoqueGalpao.updateMany).toHaveBeenCalledTimes(2);
  });

  it('vínculo à ata desconta o que já está comprometido em outras solicitações reservadas', async () => {
    prismaMock.solicitacao.findUnique.mockResolvedValue({ ...ampliacao, status: 'AGUARDANDO_DISPONIBILIDADE' } as never);
    prismaMock.estoqueGalpao.findMany.mockResolvedValue([]);
    prismaMock.ata.findUnique.mockResolvedValue(ataValida as never);
    (prismaMock.solicitacao.aggregate as jest.Mock).mockResolvedValue({
      _sum: { valorVinculado: new Prisma.Decimal(8000) },
    });
    const res = await request(app)
      .post('/solicitacoes/sol-1/vincular-ata')
      .set(auth('OPERADOR'))
      .send({ ataId: UUID, valorVinculado: 3000 });
    expect(res.status).toBe(422);
    expect(res.body.mensagem).toContain('Saldo insuficiente');
    expect(res.body.mensagem).toContain('2000.00');
    expect(prismaMock.solicitacao.update).not.toHaveBeenCalled();
  });

  it('lançamento no Branet falha, sem mascarar com saldo zero, quando a ata não cobre o valor', async () => {
    prismaMock.solicitacao.findUnique.mockResolvedValue({
      ...ampliacao,
      status: 'RESERVADO',
      ataId: 'ata-1',
      tipoEquipamento: { id: 'tipo-1', nome: 'Autoclave', codigo: 'AUT' },
      valorVinculado: new Prisma.Decimal(5000),
    } as never);
    prismaMock.equipamento.findMany.mockResolvedValue([] as never);
    prismaMock.equipamento.create.mockResolvedValue({ id: 'eq-novo', unidadeId: 'unidade-1' } as never);
    (prismaMock.ata.updateMany as jest.Mock).mockResolvedValue({ count: 0 });
    const res = await request(app)
      .post('/solicitacoes/sol-1/lancar-branet')
      .set(auth('OPERADOR'))
      .send({ numeroPedidoBranet: 'PED-1', itens: [{ tombamento: '20005/2026', descricao: 'Autoclave' }] });
    expect(res.status).toBe(422);
    expect(res.body.mensagem).toContain('Saldo insuficiente');
    expect(prismaMock.solicitacao.update).not.toHaveBeenCalled();
  });
});
