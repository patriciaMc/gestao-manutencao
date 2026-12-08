import request from 'supertest';
import { prismaMock } from './prisma-mock';
import { criarApp } from '../src/app';
import { auth, mockUsuarioFindFirst } from './helpers';
import { verificarSenha } from '../src/modules/auth/senha';

const app = criarApp();
const UUID = '4fa8b6a4-6f7e-4f7e-8b6a-46f7e4f7e8b6';

describe('Usuários (RF02)', () => {
  beforeEach(() => mockUsuarioFindFirst(prismaMock.usuario.findFirst));

  it('lista usuários para o Gestor de Patrimônio', async () => {
    prismaMock.usuario.findMany.mockResolvedValue([] as never);
    const res = await request(app).get('/usuarios').set(auth('OPERADOR'));
    expect(res.status).toBe(200);
  });

  it('cadastra usuário com matrícula funcional e perfil', async () => {
    mockUsuarioFindFirst(prismaMock.usuario.findFirst);
    prismaMock.usuario.create.mockResolvedValue({ id: 'u-novo' } as never);
    const res = await request(app)
      .post('/usuarios')
      .set(auth('OPERADOR'))
      .send({
        nome: 'Nova Servidora',
        email: 'nova@joinville.sc.gov.br',
        matricula: '20001',
        perfil: 'UNIDADE',
        unidadeId: UUID,
      });
    expect(res.status).toBe(201);
    expect(prismaMock.logAuditoria.create).toHaveBeenCalled();
  });

  it('cadastro prévio só com e-mail e perfil: nome e matrícula provisórios saem do e-mail', async () => {
    mockUsuarioFindFirst(prismaMock.usuario.findFirst);
    prismaMock.usuario.create.mockResolvedValue({ id: 'u-novo' } as never);
    const res = await request(app)
      .post('/usuarios')
      .set(auth('OPERADOR'))
      .send({ email: 'ana.paula@joinville.sc.gov.br', perfil: 'OPERADOR' });
    expect(res.status).toBe(201);
    expect(prismaMock.usuario.create.mock.calls[0][0].data).toMatchObject({
      nome: 'ana.paula',
      matricula: 'ana.paula@joinville.sc.gov.br',
      perfil: 'OPERADOR',
    });
    expect(prismaMock.usuario.create.mock.calls[0][0].data).not.toHaveProperty('senhaHash');
  });

  it('redefine a senha local com hash e audita a operação sem registrar credenciais', async () => {
    const senha = 'nova senha local de teste';
    prismaMock.usuario.findUnique.mockResolvedValue({ id: 'u-1', perfil: 'UNIDADE', ativo: true, unidadeId: UUID, prestadorId: null } as never);
    prismaMock.usuario.update.mockResolvedValue({ id: 'u-1' } as never);
    const res = await request(app).patch('/usuarios/u-1').set(auth('OPERADOR')).send({ senha });
    expect(res.status).toBe(200);
    const dados = prismaMock.usuario.update.mock.calls[0][0].data;
    expect(dados).not.toHaveProperty('senha');
    expect(await verificarSenha(senha, dados.senhaHash as string)).toBe(true);
    expect(res.body).not.toHaveProperty('senhaHash');
    const auditoria = prismaMock.logAuditoria.create.mock.calls[0][0].data;
    expect(auditoria.dadosDepois).toMatchObject({ senhaRedefinida: true });
    expect(JSON.stringify(auditoria)).not.toContain(senha);
    expect(JSON.stringify(auditoria)).not.toContain(dados.senhaHash);
  });

  it('o usuário de teste nasce desmarcado e pode ser marcado no cadastro e na edição, com auditoria', async () => {
    mockUsuarioFindFirst(prismaMock.usuario.findFirst);
    prismaMock.usuario.create.mockResolvedValue({ id: 'u-novo' } as never);
    await request(app).post('/usuarios').set(auth('OPERADOR')).send({ email: 'a@joinville.sc.gov.br', perfil: 'OPERADOR' });
    expect(prismaMock.usuario.create.mock.calls[0][0].data).toMatchObject({ usuarioTeste: false });
    await request(app).post('/usuarios').set(auth('OPERADOR')).send({ email: 'b@joinville.sc.gov.br', perfil: 'OPERADOR', usuarioTeste: true });
    expect(prismaMock.usuario.create.mock.calls[1][0].data).toMatchObject({ usuarioTeste: true });

    mockUsuarioFindFirst(prismaMock.usuario.findFirst);
    prismaMock.usuario.findUnique.mockResolvedValue({ id: 'u-1', perfil: 'UNIDADE', ativo: true, usuarioTeste: false, permissoes: [], prestadorId: null, unidadeId: UUID } as never);
    prismaMock.unidade.findFirst.mockResolvedValue(null);
    prismaMock.usuario.update.mockResolvedValue({ id: 'u-1', usuarioTeste: true } as never);
    const res = await request(app).patch('/usuarios/u-1').set(auth('OPERADOR')).send({ usuarioTeste: true });
    expect(res.status).toBe(200);
    expect(prismaMock.usuario.update.mock.calls[0][0].data).toMatchObject({ usuarioTeste: true });
    expect(prismaMock.logAuditoria.create).toHaveBeenCalled();
    expect((await request(app).patch('/usuarios/u-1').set(auth('OPERADOR')).send({ usuarioTeste: 'sim' })).status).toBe(422);
  });

  it('exige unidade para perfis UNIDADE e GALPAO', async () => {
    mockUsuarioFindFirst(prismaMock.usuario.findFirst);
    const res = await request(app)
      .post('/usuarios')
      .set(auth('OPERADOR'))
      .send({
        nome: 'Sem Unidade',
        email: 'sem@joinville.sc.gov.br',
        matricula: '20002',
        perfil: 'UNIDADE',
      });
    expect(res.status).toBe(422);
  });

  it('usuário terceirizado exige um prestador existente; os demais perfis não podem ter prestador', async () => {
    mockUsuarioFindFirst(prismaMock.usuario.findFirst);
    const base = { nome: 'Técnico Tecnomed', email: 'tec@tecnomed.com.br', matricula: '30001', senha: 'senha local de teste' };
    const enviar = (corpo: Record<string, unknown>) =>
      request(app).post('/usuarios').set(auth('OPERADOR')).send({ ...base, ...corpo });

    expect((await enviar({ perfil: 'TERCEIRIZADA' })).status).toBe(422);
    prismaMock.prestadorServico.findUnique.mockResolvedValueOnce(null);
    expect((await enviar({ perfil: 'TERCEIRIZADA', prestadorId: UUID })).status).toBe(422);
    expect((await enviar({ perfil: 'OPERADOR', prestadorId: UUID })).status).toBe(422);
    expect(prismaMock.usuario.create).not.toHaveBeenCalled();

    prismaMock.prestadorServico.findUnique.mockResolvedValueOnce({ id: UUID } as never);
    prismaMock.usuario.create.mockResolvedValue({ id: 'u-t' } as never);
    expect((await enviar({ perfil: 'TERCEIRIZADA', prestadorId: UUID })).status).toBe(201);
    expect(prismaMock.usuario.create.mock.calls[0][0].data).toMatchObject({ perfil: 'TERCEIRIZADA', prestadorId: UUID });
  });

  it('impede mudar o tipo da conta de terceiros', async () => {
    prismaMock.usuario.findUnique.mockResolvedValue({
      id: 'u-1',
      perfil: 'TERCEIRIZADA',
      ativo: true,
      unidadeId: null,
      prestadorId: UUID,
    } as never);
    prismaMock.unidade.findFirst.mockResolvedValue(null);
    prismaMock.usuario.update.mockResolvedValue({ id: 'u-1' } as never);
    const res = await request(app)
      .patch('/usuarios/u-1')
      .set(auth('OPERADOR'))
      .send({ perfil: 'OPERADOR' });
    expect(res.status).toBe(422);
    expect(prismaMock.usuario.update).not.toHaveBeenCalled();
  });

  it('lista as modalidades da empresa para administração de usuários', async () => {
    prismaMock.prestadorServico.findMany.mockResolvedValue([{
      id: UUID, nome: 'Empresa Fictícia', cnpj: '00000000000001', telefone: null, email: 'empresa@example.invalid',
      manutencaoPredial: false, categoriasCivisIds: [], categoriasEquipamentosIds: [UUID],
      contratos: [{ itens: [{ modalidade: 'CIVIL' }, { modalidade: null }] }],
    }] as never);
    const resposta = await request(app).get('/usuarios/prestadores-vinculo').set(auth('OPERADOR'));
    expect(resposta.status).toBe(200);
    expect(resposta.body[0].modalidades).toEqual(expect.arrayContaining(['CIVIL', 'EQUIPAMENTO']));
    expect(resposta.body[0]).not.toHaveProperty('contratos');
    expect((await request(app).get('/usuarios/prestadores-vinculo').set(auth('UNIDADE'))).status).toBe(403);
  });

  it('valida a modalidade no vínculo do modelo de prestador na criação e na edição', async () => {
    prismaMock.prestadorServico.findUnique.mockResolvedValue({
      id: UUID, manutencaoPredial: true, categoriasCivisIds: [], categoriasEquipamentosIds: [], contratos: [],
    } as never);
    prismaMock.usuario.create.mockResolvedValue({ id: 'novo' } as never);
    const enviar = (tipoConta: string, perfil = 'TERCEIRIZADA') => request(app).post('/usuarios').set(auth('OPERADOR'))
      .send({ email: 'tecnico@example.invalid', perfil, tipoConta, prestadorId: UUID, permissoes: ['USUARIOS_ADMINISTRAR'] });

    expect((await enviar('PRESTADOR_EQUIPAMENTOS')).status).toBe(422);
    expect((await enviar('PRESTADOR_CIVIL', 'OPERADOR')).status).toBe(422);
    expect((await enviar('PRESTADOR_CIVIL')).status).toBe(201);
    expect(prismaMock.usuario.create).toHaveBeenCalledTimes(1);
    expect(prismaMock.usuario.create.mock.calls[0][0].data).toMatchObject({
      tipoConta: 'PRESTADOR_CIVIL', perfil: 'TERCEIRIZADA', prestadorId: UUID, permissoes: [],
    });

    prismaMock.usuario.findUnique.mockResolvedValue({
      id: 'novo', perfil: 'TERCEIRIZADA', tipoConta: 'PRESTADOR_CIVIL', ativo: true, prestadorId: UUID, permissoes: [],
    } as never);
    const resposta = await request(app).patch('/usuarios/novo').set(auth('OPERADOR'))
      .send({ tipoConta: 'PRESTADOR_EQUIPAMENTOS' });
    expect(resposta.status).toBe(422);
    expect(prismaMock.usuario.update).not.toHaveBeenCalled();
  });

  it('cadastra pelo e-mail com empresa e perfil fixos no cadastro do prestador', async () => {
    mockUsuarioFindFirst(prismaMock.usuario.findFirst);
    prismaMock.prestadorServico.findUnique.mockResolvedValue({ id: UUID } as never);
    prismaMock.usuario.create.mockResolvedValue({ id: 'terceiro-1' } as never);
    const res = await request(app).post(`/usuarios/prestador/${UUID}`).set(auth('OPERADOR'))
      .send({ email: 'Teste@exemplo.org', perfil: 'OPERADOR', prestadorId: 'ignorado', numeroUsuarioPrefeitura: '321' });
    expect(res.status).toBe(201);
    const dados = prismaMock.usuario.create.mock.calls[0][0].data;
    expect(dados).toMatchObject({ email: 'teste@exemplo.org', perfil: 'TERCEIRIZADA', prestadorId: UUID, unidadeId: null, permissoes: [] });
    expect(dados).not.toHaveProperty('numeroUsuarioPrefeitura');
  });

  it('valida o setor municipal pela unidade antes de gravar os dados funcionais', async () => {
    mockUsuarioFindFirst(prismaMock.usuario.findFirst);
    prismaMock.setor.findFirst.mockResolvedValue(null);
    const dados = { email: 'servidor@exemplo.org', perfil: 'UNIDADE', unidadeId: UUID, setorId: UUID,
      numeroUsuarioPrefeitura: '00123', funcao: 'Triagem', usuarioSei: 'servidor.teste' };
    const enviar = () => request(app).post('/usuarios').set(auth('OPERADOR')).send(dados);
    expect((await enviar()).status).toBe(422);
    prismaMock.setor.findFirst.mockResolvedValue({ id: UUID } as never);
    prismaMock.usuario.create.mockResolvedValue({ id: 'servidor-1' } as never);
    expect((await enviar()).status).toBe(201);
    expect(prismaMock.setor.findFirst).toHaveBeenCalledWith({
      where: { id: UUID, unidadeId: UUID, ativo: true }, select: { id: true },
    });
    expect(prismaMock.usuario.create.mock.calls[0][0].data).toMatchObject(dados);
  });

  it('rejeita e-mail ou matrícula duplicados', async () => {
    mockUsuarioFindFirst(prismaMock.usuario.findFirst, { id: 'existente' });
    const res = await request(app)
      .post('/usuarios')
      .set(auth('OPERADOR'))
      .send({
        nome: 'Duplicada',
        email: 'nova@joinville.sc.gov.br',
        matricula: '20001',
        perfil: 'OPERADOR',
      });
    expect(res.status).toBe(409);
  });

  it('desativa usuário preservando auditoria (LGPD)', async () => {
    prismaMock.usuario.findUnique.mockResolvedValue({ id: 'u-1', ativo: true } as never);
    prismaMock.unidade.findFirst.mockResolvedValue(null);
    prismaMock.usuario.update.mockResolvedValue({ id: 'u-1', ativo: false } as never);
    const res = await request(app)
      .patch('/usuarios/u-1')
      .set(auth('OPERADOR'))
      .send({ ativo: false });
    expect(res.status).toBe(200);
    expect(prismaMock.logAuditoria.create).toHaveBeenCalled();
  });

  it('bloqueia desativação de usuário responsável por unidade', async () => {
    prismaMock.usuario.findUnique.mockResolvedValue({ id: 'u-1', ativo: true } as never);
    prismaMock.unidade.findFirst.mockResolvedValue({ nome: 'UBS Centro' } as never);
    const res = await request(app)
      .patch('/usuarios/u-1')
      .set(auth('OPERADOR'))
      .send({ ativo: false });
    expect(res.status).toBe(422);
    expect(res.body.mensagem).toContain('responsável pela unidade UBS Centro');
    expect(prismaMock.usuario.update).not.toHaveBeenCalled();
  });

  it('bloqueia transferência de unidade de usuário responsável', async () => {
    prismaMock.usuario.findUnique.mockResolvedValue({
      id: 'u-1',
      ativo: true,
      unidadeId: 'unidade-1',
    } as never);
    prismaMock.unidade.findFirst.mockResolvedValue({ nome: 'UBS Centro' } as never);
    const res = await request(app)
      .patch('/usuarios/u-1')
      .set(auth('OPERADOR'))
      .send({ unidadeId: UUID });
    expect(res.status).toBe(422);
    expect(res.body.mensagem).toContain('transferido de unidade');
  });

  it('permite editar nome de usuário responsável (sem mudar unidade/status)', async () => {
    prismaMock.usuario.findUnique.mockResolvedValue({
      id: 'u-1',
      ativo: true,
      unidadeId: 'unidade-1',
    } as never);
    prismaMock.usuario.update.mockResolvedValue({ id: 'u-1' } as never);
    const res = await request(app)
      .patch('/usuarios/u-1')
      .set(auth('OPERADOR'))
      .send({ nome: 'Rodrigo S. Silva' });
    expect(res.status).toBe(200);
    expect(prismaMock.unidade.findFirst).not.toHaveBeenCalled();
  });

  it('bloqueia na criação de unidade responsável que já responde por outra', async () => {
    prismaMock.unidade.findUnique.mockResolvedValue(null);
    prismaMock.usuario.findUnique.mockResolvedValue({ id: UUID, ativo: true } as never);
    prismaMock.unidade.findFirst.mockResolvedValue({ nome: 'UBS Norte' } as never);
    const res = await request(app)
      .post('/unidades')
      .set(auth('OPERADOR'))
      .send({ nome: 'UBS Oeste', tipo: 'UBSF', responsavelId: UUID });
    expect(res.status).toBe(422);
    expect(res.body.mensagem).toContain('já é responsável pela unidade UBS Norte');
    expect(prismaMock.unidade.create).not.toHaveBeenCalled();
  });

  it('somente o Gestor de Patrimônio administra usuários', async () => {
    const res = await request(app).get('/usuarios').set(auth('GALPAO', { unidadeId: 'g-1' }));
    expect(res.status).toBe(403);
  });
});

describe('Unidades (RNF12)', () => {
  it('limita os dados de gestão à unidade do perfil logado', async () => {
    const credencial = auth('UNIDADE', { unidadeId: UUID });
    expect((await request(app).get('/unidades/outra/gestao').set(credencial)).status).toBe(403);
    prismaMock.unidade.findUnique.mockResolvedValue({ id: UUID, nome: 'UBS', setores: [], documentosGestao: [] } as never);
    const resultado = await request(app).get('/unidades/minha/gestao').set(credencial);
    expect(resultado.status).toBe(200);
    expect(resultado.body.id).toBe(UUID);
    expect(prismaMock.unidade.findUnique).toHaveBeenCalledWith(expect.objectContaining({ where: { id: UUID } }));
  });

  it('salva caixas e cisternas por quantidade e capacidade para a manutenção', async () => {
    const credencial = auth('OPERADOR', { permissoes: ['MANUTENCAO_TRIAR'] });
    const rota = `/unidades/${UUID}/gestao`;
    prismaMock.unidade.findUnique.mockResolvedValue({ id: UUID, dadosGestao: null } as never);
    const dadosGestao = {
      hidrantes: 'SIM', bombasIncendio: 'NAO', modeloBombas: '', sprinklers: 'DESCONHECIDO',
      reservatorios: [
        { tipo: 'CAIXA_DAGUA', quantidade: 2, capacidadeLitros: 1000 },
        { tipo: 'CISTERNA', quantidade: 1, capacidadeLitros: 5000 },
      ],
      residuos: [],
    };
    expect((await request(app).patch(rota).set(credencial).send({
      ...dadosGestao, reservatorios: [{ tipo: 'CISTERNA', quantidade: 0, capacidadeLitros: 1000 }],
    })).status).toBe(422);
    expect((await request(app).patch(rota).set(credencial).send(dadosGestao)).body).toEqual(dadosGestao);
    expect(prismaMock.unidade.update).toHaveBeenCalledWith({ where: { id: UUID }, data: { dadosGestao } });
  });

  it('permite a Projetos anexar PBA com referência na unidade cadastrada', async () => {
    const projetos = auth('OPERADOR', { permissoes: ['PROJETOS_GERENCIAR'] });
    const unidade = auth('UNIDADE', { unidadeId: UUID });
    prismaMock.unidade.findUnique.mockResolvedValue({ id: UUID } as never);
    prismaMock.documentoGestaoUnidade.create.mockResolvedValue({ id: 'pba', tipo: 'PBA' } as never);
    const enviar = (credencial: ReturnType<typeof auth>, referencia: string) => request(app)
      .post(`/unidades/${UUID}/gestao/documentos`).set(credencial)
      .field('tipo', 'PBA').field('titulo', 'Planta aprovada').field('data', '2026-11-24')
      .field('referencia', referencia).attach('arquivo', Buffer.from('%PDF-1.4'), 'planta.pdf');
    expect((await enviar(unidade, 'VISA-01')).status).toBe(403);
    expect((await enviar(projetos, '')).status).toBe(422);
    expect((await enviar(projetos, 'VISA-01')).status).toBe(201);
    expect(prismaMock.documentoGestaoUnidade.create).toHaveBeenCalledWith(expect.objectContaining({
      data: expect.objectContaining({ unidadeId: UUID, tipo: 'PBA', referencia: 'VISA-01' }),
    }));
  });

  it('lista unidades ativas para qualquer perfil autenticado', async () => {
    prismaMock.unidade.findMany.mockResolvedValue([] as never);
    const res = await request(app)
      .get('/unidades')
      .set(auth('UNIDADE', { unidadeId: 'u-1' }));
    expect(res.status).toBe(200);
  });

  it('cadastra nova unidade sem responsável — definido depois (RNF12)', async () => {
    prismaMock.unidade.findUnique.mockResolvedValue(null);
    prismaMock.unidade.create.mockResolvedValue({ id: 'nova' } as never);
    const res = await request(app)
      .post('/unidades')
      .set(auth('OPERADOR'))
      .send({ nome: 'UBS Leste', tipo: 'UBSF', emailBase: 'leste@joinville.sc.gov.br', complexidade: 'MEDIA' });
    expect(res.status).toBe(201);
    expect(prismaMock.unidade.create).toHaveBeenCalledWith(expect.objectContaining({
      data: expect.objectContaining({ complexidade: 'MEDIA' }),
    }));
  });

  it('na criação, vincula o responsável automaticamente à nova unidade', async () => {
    prismaMock.unidade.findUnique.mockResolvedValue(null);
    prismaMock.usuario.findUnique.mockResolvedValue({
      id: UUID,
      ativo: true,
      unidadeId: 'outra-unidade',
    } as never);
    prismaMock.unidade.create.mockResolvedValue({
      id: 'nova-unidade',
      nome: 'UBS Leste',
      tipo: 'UBSF',
      responsavelId: UUID,
    } as never);
    const res = await request(app)
      .post('/unidades')
      .set(auth('OPERADOR'))
      .send({ nome: 'UBS Leste', tipo: 'UBSF', responsavelId: UUID });
    expect(res.status).toBe(201);
    // o usuário selecionado passa a pertencer à unidade criada
    expect(prismaMock.usuario.update).toHaveBeenCalledWith({
      where: { id: UUID },
      data: { unidadeId: 'nova-unidade' },
    });
    expect(prismaMock.logAuditoria.create).toHaveBeenCalled();
  });

  it('rejeita responsável inativo na criação', async () => {
    prismaMock.unidade.findUnique.mockResolvedValue(null);
    prismaMock.usuario.findUnique.mockResolvedValue({ id: UUID, ativo: false } as never);
    const res = await request(app)
      .post('/unidades')
      .set(auth('OPERADOR'))
      .send({ nome: 'UBS Leste', tipo: 'UBSF', responsavelId: UUID });
    expect(res.status).toBe(422);
    expect(prismaMock.unidade.create).not.toHaveBeenCalled();
  });

  it('define responsável vinculado à própria unidade na edição', async () => {
    prismaMock.unidade.findUnique.mockResolvedValue({ id: 'unidade-1' } as never);
    prismaMock.usuario.findUnique.mockResolvedValue({
      id: UUID,
      ativo: true,
      unidadeId: 'unidade-1',
    } as never);
    prismaMock.unidade.update.mockResolvedValue({ id: 'unidade-1' } as never);
    const res = await request(app)
      .patch('/unidades/unidade-1')
      .set(auth('OPERADOR'))
      .send({ responsavelId: UUID });
    expect(res.status).toBe(200);
  });

  it('rejeita responsável de outra unidade', async () => {
    prismaMock.unidade.findUnique.mockResolvedValue({ id: 'unidade-1' } as never);
    prismaMock.usuario.findUnique.mockResolvedValue({
      id: UUID,
      ativo: true,
      unidadeId: 'outra-unidade',
    } as never);
    const res = await request(app)
      .patch('/unidades/unidade-1')
      .set(auth('OPERADOR'))
      .send({ responsavelId: UUID });
    expect(res.status).toBe(422);
    expect(res.body.mensagem).toContain('vinculado a esta unidade');
  });

  it('rejeita responsável inexistente ou inativo', async () => {
    prismaMock.unidade.findUnique.mockResolvedValue({ id: 'unidade-1' } as never);
    prismaMock.usuario.findUnique.mockResolvedValue({
      id: UUID,
      ativo: false,
      unidadeId: 'unidade-1',
    } as never);
    const res = await request(app)
      .patch('/unidades/unidade-1')
      .set(auth('OPERADOR'))
      .send({ responsavelId: UUID });
    expect(res.status).toBe(422);
    expect(res.body.mensagem).toContain('usuário ativo');
  });

  it('rejeita nome duplicado', async () => {
    prismaMock.unidade.findUnique.mockResolvedValue({ id: 'existente' } as never);
    const res = await request(app)
      .post('/unidades')
      .set(auth('OPERADOR'))
      .send({ nome: 'UBS Leste', tipo: 'UBSF' });
    expect(res.status).toBe(409);
  });

  it('atualiza unidade com auditoria', async () => {
    prismaMock.unidade.findUnique.mockResolvedValue({ id: 'u-1', nome: 'UBS Leste' } as never);
    prismaMock.unidade.update.mockResolvedValue({ id: 'u-1' } as never);
    const res = await request(app)
      .patch('/unidades/u-1')
      .set(auth('OPERADOR'))
      .send({ responsavel: 'Novo Responsável' });
    expect(res.status).toBe(200);
    expect(prismaMock.logAuditoria.create).toHaveBeenCalled();
  });
});

describe('Categorias e tipos (taxonomia e-Pública)', () => {
  beforeEach(() => {
    prismaMock.usuario.findUnique.mockResolvedValue({ ativo: true, perfil: 'OPERADOR', tipoConta: 'GESTOR_PATRIMONIO' } as never);
    prismaMock.categoria.findMany.mockResolvedValue([]);
    prismaMock.tipoEquipamento.findMany.mockResolvedValue([]);
  });

  it('lista categorias com tipos', async () => {
    prismaMock.categoria.findMany.mockResolvedValue([] as never);
    const res = await request(app)
      .get('/categorias')
      .set(auth('UNIDADE', { unidadeId: 'u-1' }));
    expect(res.status).toBe(200);
  });

  it('lista tipos de equipamento', async () => {
    prismaMock.tipoEquipamento.findMany.mockResolvedValue([] as never);
    const res = await request(app)
      .get('/categorias/tipos')
      .set(auth('OPERADOR'));
    expect(res.status).toBe(200);
  });

  it('cadastra categoria e tipo', async () => {
    prismaMock.categoria.findUnique.mockResolvedValue(null);
    prismaMock.categoria.create.mockResolvedValue({ id: 'cat-1' } as never);
    let res = await request(app)
      .post('/categorias')
      .set(auth('OPERADOR'))
      .send({ nome: 'Imagem' });
    expect(res.status).toBe(201);

    prismaMock.tipoEquipamento.findUnique.mockResolvedValue(null);
    prismaMock.tipoEquipamento.create.mockResolvedValue({ id: 'tipo-1' } as never);
    res = await request(app)
      .post('/categorias/tipos')
      .set(auth('OPERADOR'))
      .send({ codigo: 'RX-01', nome: 'Raio-X Portátil', categoriaId: UUID });
    expect(res.status).toBe(201);
  });

  it('cadastra tipo de equipamento com preço de referência (feedback 21/08)', async () => {
    prismaMock.tipoEquipamento.findUnique.mockResolvedValue(null);
    prismaMock.tipoEquipamento.create.mockResolvedValue({ id: 'tipo-2', preco: 4500.5 } as never);
    const res = await request(app)
      .post('/categorias/tipos')
      .set(auth('OPERADOR'))
      .send({ codigo: 'RX-02', nome: 'Raio-X Fixo', categoriaId: UUID, preco: 4500.5 });
    expect(res.status).toBe(201);
    expect(prismaMock.tipoEquipamento.create).toHaveBeenCalledWith(
      expect.objectContaining({ data: expect.objectContaining({ preco: 4500.5 }) }),
    );
  });

  it('rejeita preço negativo ou zero no tipo de equipamento', async () => {
    const res = await request(app)
      .post('/categorias/tipos')
      .set(auth('OPERADOR'))
      .send({ codigo: 'RX-03', nome: 'Raio-X', categoriaId: UUID, preco: -10 });
    expect(res.status).toBe(422);
    expect(prismaMock.tipoEquipamento.create).not.toHaveBeenCalled();
  });
});

describe('Prestadores de serviço', () => {
  it('Gestor de Patrimônio cadastra prestador e a ação é auditada', async () => {
    prismaMock.prestadorServico.findUnique.mockResolvedValue(null);
    prismaMock.prestadorServico.create.mockResolvedValue({ id: 'p-1', nome: 'TecSaúde' } as never);
    const res = await request(app)
      .post('/prestadores')
      .set(auth('OPERADOR'))
      .send({ nome: 'TecSaúde', cnpj: '12345678000190', email: 'contato@tecsaude.com.br' });
    expect(res.status).toBe(201);
    expect(prismaMock.logAuditoria.create).toHaveBeenCalled();
  });

  it('rejeita nome duplicado e e-mail inválido', async () => {
    prismaMock.prestadorServico.findUnique.mockResolvedValue({ id: 'p-9' } as never);
    const duplicado = await request(app).post('/prestadores').set(auth('OPERADOR')).send({ nome: 'TecSaúde' });
    expect(duplicado.status).toBe(409);
    const email = await request(app)
      .post('/prestadores')
      .set(auth('OPERADOR'))
      .send({ nome: 'Outra', email: 'invalido' });
    expect(email.status).toBe(422);
  });

  it('Administrador lista; Unidade e Galpão não acessam', async () => {
    prismaMock.prestadorServico.findMany.mockResolvedValue([] as never);
    expect((await request(app).get('/prestadores').set(auth('OPERADOR'))).status).toBe(200);
    expect((await request(app).get('/prestadores').set(auth('UNIDADE', { unidadeId: 'u-1' }))).status).toBe(403);
    expect((await request(app).post('/prestadores').set(auth('GALPAO', { unidadeId: 'g-1' })).send({ nome: 'X Ltda' })).status).toBe(403);
  });

  it('bloqueia exclusão de prestador com contratos', async () => {
    prismaMock.prestadorServico.findUnique.mockResolvedValue({ id: 'p-1', nome: 'TecSaúde', _count: { contratos: 2 } } as never);
    const res = await request(app).delete('/prestadores/p-1').set(auth('OPERADOR'));
    expect(res.status).toBe(422);
    expect(prismaMock.prestadorServico.delete).not.toHaveBeenCalled();
  });

  it('exclui prestador sem contratos', async () => {
    prismaMock.prestadorServico.findUnique.mockResolvedValue({ id: 'p-1', nome: 'TecSaúde', _count: { contratos: 0 } } as never);
    const res = await request(app).delete('/prestadores/p-1').set(auth('OPERADOR'));
    expect(res.status).toBe(204);
  });
});

describe('Serviços de contrato', () => {
  it('cadastra serviço, rejeita nome repetido e bloqueia exclusão em uso', async () => {
    prismaMock.servicoContrato.findUnique.mockResolvedValueOnce(null);
    prismaMock.servicoContrato.create.mockResolvedValue({ id: 's-1', nome: 'Manutenção' } as never);
    const ok = await request(app)
      .post('/servicos-contrato')
      .set(auth('OPERADOR'))
      .send({ nome: 'Serviço de manutenção preventiva e corretiva' });
    expect(ok.status).toBe(201);

    prismaMock.servicoContrato.findUnique.mockResolvedValueOnce({ id: 's-9' } as never);
    const dup = await request(app).post('/servicos-contrato').set(auth('OPERADOR')).send({ nome: 'Repetido' });
    expect(dup.status).toBe(409);

    prismaMock.servicoContrato.findUnique.mockResolvedValueOnce({ id: 's-1', nome: 'X', _count: { itens: 1 } } as never);
    const emUso = await request(app).delete('/servicos-contrato/s-1').set(auth('OPERADOR'));
    expect(emUso.status).toBe(422);
  });

  it('guarda se o tipo de serviço exige avaliação técnica (padrão: não) e audita a mudança', async () => {
    prismaMock.servicoContrato.findUnique.mockResolvedValueOnce(null);
    prismaMock.servicoContrato.create.mockResolvedValue({ id: 's-2', nome: 'Elétrica', exigeAvaliacaoTecnica: true } as never);
    const novo = await request(app).post('/servicos-contrato').set(auth('OPERADOR')).send({ nome: 'Elétrica', exigeAvaliacaoTecnica: true });
    expect(novo.status).toBe(201);
    expect(prismaMock.servicoContrato.create.mock.calls[0][0].data).toMatchObject({ exigeAvaliacaoTecnica: true });

    prismaMock.servicoContrato.findUnique.mockResolvedValueOnce({ id: 's-2', nome: 'Elétrica', exigeAvaliacaoTecnica: true } as never);
    prismaMock.servicoContrato.findUnique.mockResolvedValueOnce(null);
    prismaMock.servicoContrato.update.mockResolvedValue({ id: 's-2', nome: 'Elétrica', exigeAvaliacaoTecnica: false } as never);
    const edicao = await request(app).patch('/servicos-contrato/s-2').set(auth('OPERADOR')).send({ exigeAvaliacaoTecnica: false });
    expect(edicao.status).toBe(200);
    const log = prismaMock.logAuditoria.create.mock.calls.at(-1)![0].data;
    expect(log.dadosAntes).toMatchObject({ exigeAvaliacaoTecnica: true });
    expect(log.dadosDepois).toMatchObject({ exigeAvaliacaoTecnica: false });

    const invalido = await request(app).post('/servicos-contrato').set(auth('OPERADOR')).send({ nome: 'Outro', exigeAvaliacaoTecnica: 'talvez' });
    expect(invalido.status).toBe(422);
  });

  it('só o Administrador acessa', async () => {
    prismaMock.servicoContrato.findMany.mockResolvedValue([] as never);
    expect((await request(app).get('/servicos-contrato').set(auth('OPERADOR'))).status).toBe(200);
    expect((await request(app).post('/servicos-contrato').set(auth('UNIDADE', { unidadeId: 'u-1' })).send({ nome: 'Novo' })).status).toBe(403);
  });
});

describe('Regras de manutenção nos cadastros', () => {
  const CAT = '77777777-7777-4777-8777-777777777777';
  it('tipo de item grava os tipos de manutenção aceitos', async () => {
    prismaMock.usuario.findUnique.mockResolvedValue({ ativo: true, perfil: 'OPERADOR', tipoConta: 'GESTOR_PATRIMONIO' } as never);
    prismaMock.tipoEquipamento.findMany.mockResolvedValue([]);
    prismaMock.tipoEquipamento.findUnique.mockResolvedValue(null);
    prismaMock.tipoEquipamento.create.mockResolvedValue({ id: 't-1' } as never);
    const res = await request(app)
      .post('/categorias/tipos')
      .set(auth('OPERADOR'))
      .send({ codigo: 'RX-9', nome: 'Raio-X', categoriaId: CAT, permitePreventiva: false, permiteCorretiva: true });
    expect(res.status).toBe(201);
    expect(prismaMock.tipoEquipamento.create.mock.calls[0][0].data).toMatchObject({
      permitePreventiva: false,
      permiteCorretiva: true,
    });
  });

  it('tipo de item pode não permitir nenhuma manutenção', async () => {
    prismaMock.tipoEquipamento.findUnique.mockResolvedValue({ id: 't-1', codigo: 'RX', permitePreventiva: true, permiteCorretiva: false } as never);
    prismaMock.tipoEquipamento.update.mockResolvedValue({ id: 't-1' } as never);
    const res = await request(app)
      .patch('/categorias/tipos/t-1')
      .set(auth('OPERADOR'))
      .send({ permitePreventiva: false });
    expect(res.status).toBe(200);
    expect(prismaMock.tipoEquipamento.update.mock.calls[0][0].data).toMatchObject({ permitePreventiva: false });
  });

});

describe('Contratos de terceirizadas', () => {
  const PREST = '33333333-3333-4333-8333-333333333333';
  const S1 = '11111111-1111-4111-8111-111111111111';
  const S2 = '22222222-2222-4222-8222-222222222222';
  const base = {
    numero: 'CONT-2026-010',
    prestadorId: PREST,
    objeto: 'Manutenção de equipamentos',
    vigenciaInicio: '2026-01-01',
    vigenciaFim: '2026-12-31',
  };
  const itens = [
    { servicoId: S1, valor: 10000.1 },
    { servicoId: S2, valor: 20000.2 },
  ];

  function referenciasValidas() {
    prismaMock.prestadorServico.findUnique.mockResolvedValue({ id: PREST } as never);
    prismaMock.servicoContrato.count.mockResolvedValue(2 as never);
  }

  it('grava o valor global uma vez e cadastra os itens sem verba individual', async () => {
    prismaMock.contrato.findUnique.mockResolvedValue(null);
    referenciasValidas();
    prismaMock.contrato.create.mockResolvedValue({ id: 'c-global', itens: [] } as never);
    const res = await request(app)
      .post('/contratos')
      .set(auth('OPERADOR'))
      .send({ ...base, valorGlobal: 50000, itens });
    expect(res.status).toBe(201);
    expect(prismaMock.contrato.create.mock.calls[0][0].data).toMatchObject({
      saldoGlobal: true, valorTotal: 50000,
      itens: { create: [{ servicoId: S1, valor: 0 }, { servicoId: S2, valor: 0 }] },
    });
  });

  it('grava cobertura de equipamentos por categoria e tipo sem preço individual', async () => {
    prismaMock.contrato.findUnique.mockResolvedValue(null);
    referenciasValidas();
    prismaMock.categoria.count.mockResolvedValue(1);
    prismaMock.tipoEquipamento.findFirst.mockResolvedValue({ id: S2 } as never);
    prismaMock.servicoContrato.create.mockResolvedValue({ id: S1 } as never);
    prismaMock.contrato.create.mockResolvedValue({ id: 'c-cobertura', itens: [] } as never);
    const res = await request(app).post('/contratos').set(auth('OPERADOR')).send({
      ...base, valorGlobal: 50000,
      itens: [{ somenteCobertura: true, modalidade: 'EQUIPAMENTO', categoriaId: PREST,
        tipoEquipamentoId: S2, valor: 0, preventiva: true, corretiva: true, forneceMateriais: true }],
    });
    expect(res.status).toBe(201);
    expect(prismaMock.contrato.create.mock.calls[0][0].data).toMatchObject({
      itens: { create: [{ somenteCobertura: true, categoriaEquipamentoId: PREST, tipoEquipamentoId: S2,
        valor: 0, preventiva: true, corretiva: true, forneceMateriais: true }] },
    });
  });

  it('grava um item manual sem usar o catálogo de tipos ou categorias', async () => {
    prismaMock.contrato.findUnique.mockResolvedValue(null);
    referenciasValidas();
    prismaMock.servicoContrato.create.mockResolvedValue({ id: S1 } as never);
    prismaMock.contrato.create.mockResolvedValue({ id: 'c-1', itens: [] } as never);
    const res = await request(app)
      .post('/contratos')
      .set(auth('OPERADOR'))
      .send({ ...base, itens: [{
        nomeServicoManual: 'Inspeção de bombas', modalidade: 'CIVIL',
        categoriaManual: 'Casa de bombas', corretiva: true, valor: 500,
      }] });
    expect(res.status).toBe(201);
    expect(prismaMock.servicoContrato.count).not.toHaveBeenCalled();
    expect(prismaMock.categoriaCivil.count).not.toHaveBeenCalled();
    expect(prismaMock.servicoContrato.create.mock.calls[0][0].data).toMatchObject({
      nome: 'Inspeção de bombas', escopo: expect.not.stringMatching(/^CATALOGO$/),
    });
    expect(prismaMock.contrato.create.mock.calls[0][0].data).toMatchObject({
      itens: { create: [{ servicoId: S1, modalidade: 'CIVIL', categoriaManual: 'Casa de bombas' }] },
    });
  });

  it('cadastra contrato com itens e calcula o valor total pela soma', async () => {
    prismaMock.contrato.findUnique.mockResolvedValue(null);
    referenciasValidas();
    prismaMock.contrato.create.mockResolvedValue({ id: 'c-1', itens: [] } as never);
    const res = await request(app)
      .post('/contratos')
      .set(auth('OPERADOR'))
      .send({ ...base, valorTotal: 1, itens, escopoServicos: ['CORRETIVA', 'PREVENTIVA', 'INSUMOS', 'PECAS', 'MAO_DE_OBRA'] });
    expect(res.status).toBe(201);
    const data = prismaMock.contrato.create.mock.calls[0][0].data as Record<string, unknown>;
    expect(data.valorTotal).toBe(30000.3);
    expect(data.escopoServicos).toEqual(['CORRETIVA', 'PREVENTIVA', 'INSUMOS', 'PECAS', 'MAO_DE_OBRA']);
    for (const removido of ['tipo', 'tipoManutencao', 'condicoesPagamento', 'observacoes', 'empresa', 'cnpj']) {
      expect(data).not.toHaveProperty(removido);
    }
    expect(prismaMock.logAuditoria.create).toHaveBeenCalled();
  });

  it('reaproveita o mesmo serviço em coberturas distintas e valida o tipo de equipamento', async () => {
    const categoriaId = '13968b89-71eb-4481-8dc5-59ce084008a0';
    const tipoEquipamentoId = '23968b89-71eb-4481-8dc5-59ce084008a0';
    const itensCobertura = [
      { ...itens[0], modalidade: 'CIVIL', categoriaId, preventiva: true, corretiva: false, forneceMateriais: true },
      { ...itens[0], modalidade: 'EQUIPAMENTO', categoriaId, tipoEquipamentoId, preventiva: false, corretiva: true },
    ];
    prismaMock.contrato.findUnique.mockResolvedValue(null);
    prismaMock.prestadorServico.findUnique.mockResolvedValue({ id: PREST } as never);
    prismaMock.servicoContrato.count.mockResolvedValue(1 as never);
    prismaMock.categoriaCivil.count.mockResolvedValue(1 as never);
    prismaMock.categoria.count.mockResolvedValue(1 as never);
    prismaMock.tipoEquipamento.findFirst.mockResolvedValueOnce(null).mockResolvedValueOnce({ id: tipoEquipamentoId } as never);
    prismaMock.contrato.create.mockResolvedValue({ id: 'c-1', itens: [] } as never);
    const enviar = () => request(app).post('/contratos').set(auth('OPERADOR')).send({ ...base, itens: itensCobertura });
    expect((await enviar()).status).toBe(422);
    expect((await enviar()).status).toBe(201);
    expect(prismaMock.contrato.create.mock.calls[0][0].data.itens).toMatchObject({ create: [
      { categoriaCivilId: categoriaId, preventiva: true, corretiva: false, forneceMateriais: true },
      { categoriaEquipamentoId: categoriaId, tipoEquipamentoId, corretiva: true },
    ] });
  });

  it('exige ao menos um item', async () => {
    const res = await request(app).post('/contratos').set(auth('OPERADOR')).send({ ...base, itens: [] });
    expect(res.status).toBe(422);
    expect(prismaMock.contrato.create).not.toHaveBeenCalled();
  });

  it('rejeita serviço repetido e valor negativo', async () => {
    const enviar = (lista: unknown[]) =>
      request(app).post('/contratos').set(auth('OPERADOR')).send({ ...base, itens: lista });
    expect((await enviar([itens[0], itens[0]])).status).toBe(422);
    expect((await enviar([{ ...itens[0], valor: -1 }])).status).toBe(422);
    expect(prismaMock.contrato.create).not.toHaveBeenCalled();
  });

  it('rejeita prestador ou serviço inexistente', async () => {
    prismaMock.contrato.findUnique.mockResolvedValue(null);
    prismaMock.prestadorServico.findUnique.mockResolvedValue(null);
    const semPrestador = await request(app).post('/contratos').set(auth('OPERADOR')).send({ ...base, itens });
    expect(semPrestador.status).toBe(422);
    prismaMock.prestadorServico.findUnique.mockResolvedValue({ id: PREST } as never);
    prismaMock.servicoContrato.count.mockResolvedValue(1 as never);
    const semServico = await request(app).post('/contratos').set(auth('OPERADOR')).send({ ...base, itens });
    expect(semServico.status).toBe(422);
    expect(prismaMock.contrato.create).not.toHaveBeenCalled();
  });

  it('rejeita número de contrato duplicado', async () => {
    prismaMock.contrato.findUnique.mockResolvedValue({ id: 'c-1' } as never);
    const res = await request(app)
      .post('/contratos')
      .set(auth('OPERADOR'))
      .send({ ...base, itens });
    expect(res.status).toBe(409);
  });

  it('grava o desconto SINAPI por item e recusa percentual fora de 0 a 100', async () => {
    referenciasValidas();
    prismaMock.contrato.findUnique.mockResolvedValue(null as never);
    prismaMock.contrato.create.mockResolvedValue({ id: 'c-1', numero: base.numero, itens: [] } as never);
    const ok = await request(app)
      .post('/contratos')
      .set(auth('OPERADOR'))
      .send({ ...base, itens: itens.map((i) => ({ ...i, descontoPercentual: 12.5 })) });
    expect(ok.status).toBe(201);
    expect(prismaMock.contrato.create.mock.calls[0][0].data.itens).toEqual({
      create: expect.arrayContaining([expect.objectContaining({ descontoPercentual: 12.5 })]),
    });
    for (const descontoPercentual of [-1, 100.5]) {
      const res = await request(app)
        .post('/contratos')
        .set(auth('OPERADOR'))
        .send({ ...base, itens: itens.map((i) => ({ ...i, descontoPercentual })) });
      expect(res.status).toBe(422);
    }
  });

  it('edita itens no lugar: atualiza o mantido, cria o novo e remove o que saiu', async () => {
    prismaMock.contrato.findUnique.mockResolvedValue({
      id: 'c-1',
      numero: 'CONT-2026-010',
      status: 'ATIVO',
      valorTotal: 1,
      itens: [
        { id: 'it-1', servicoId: S1 },
        { id: 'it-3', servicoId: '99999999-9999-4999-8999-999999999999' },
      ],
    } as never);
    referenciasValidas();
    prismaMock.manutencao.count.mockResolvedValue(0 as never);
    prismaMock.contrato.update.mockResolvedValue({ id: 'c-1', itens: [] } as never);
    const res = await request(app).patch('/contratos/c-1').set(auth('OPERADOR')).send({ itens });
    expect(res.status).toBe(200);
    expect(prismaMock.contratoItem.deleteMany).toHaveBeenCalledWith({ where: { id: { in: ['it-3'] } } });
    expect(prismaMock.contratoItem.update).toHaveBeenCalledWith({
      where: { id: 'it-1' },
      data: { valor: 10000.1, descontoPercentual: 0 },
    });
    expect(prismaMock.contratoItem.create).toHaveBeenCalledTimes(1);
    // os itens mantidos são travados antes de conferir o saldo comprometido
    expect(prismaMock.$queryRaw).toHaveBeenCalled();
    expect(prismaMock.contrato.update.mock.calls[0][0].data).toMatchObject({ valorTotal: 30000.3 });
    expect(prismaMock.logAuditoria.create).toHaveBeenCalled();
  });

  it('converte cobertura global em item com valor sem trocar seus vínculos', async () => {
    const id = '99999999-9999-4999-8999-999999999999';
    prismaMock.contrato.findUnique.mockResolvedValue({
      id: 'c-1', saldoGlobal: true, valorTotal: 5000,
      itens: [{ id, servicoId: S1, somenteCobertura: true, descontoPercentual: 0 }],
    } as never);
    prismaMock.categoriaCivil.count.mockResolvedValue(1);
    prismaMock.$queryRaw.mockResolvedValue([]);
    prismaMock.contrato.update.mockResolvedValue({ id: 'c-1', itens: [] } as never);

    const item = { id, servicoId: S1, modalidade: 'CIVIL', categoriaId: S2, valor: 5000 };
    const enviar = (itens: unknown[]) => request(app).patch('/contratos/c-1')
      .set(auth('OPERADOR')).send({ valorGlobal: null, itens });

    expect((await enviar([item])).status).toBe(422);
    expect((await enviar([{ ...item, somenteCobertura: false }])).status).toBe(200);
    expect(prismaMock.contratoItem.update).toHaveBeenCalledWith({
      where: { id }, data: expect.objectContaining({ somenteCobertura: false, categoriaCivilId: S2, valor: 5000 }),
    });
    expect(prismaMock.contratoItem.deleteMany).not.toHaveBeenCalled();
    expect(prismaMock.contrato.update.mock.calls[0][0].data).toMatchObject({ saldoGlobal: false, valorTotal: 5000 });
  });

  it('não altera o desconto SINAPI enquanto houver chamado em andamento no item', async () => {
    prismaMock.contrato.findUnique.mockResolvedValue({
      id: 'c-1',
      numero: 'CONT-2026-010',
      status: 'ATIVO',
      valorTotal: 1,
      itens: [{ id: 'it-1', servicoId: S1, descontoPercentual: 0 }],
    } as never);
    referenciasValidas();
    prismaMock.manutencao.count.mockResolvedValue(1 as never);
    prismaMock.$queryRaw.mockResolvedValue([] as never);
    const res = await request(app)
      .patch('/contratos/c-1')
      .set(auth('OPERADOR'))
      .send({ itens: itens.map((i) => ({ ...i, descontoPercentual: 15 })) });
    expect(res.status).toBe(422);
    expect(prismaMock.contratoItem.update).not.toHaveBeenCalled();
  });

  it('não permite baixar o valor de um item abaixo do já comprometido por manutenções', async () => {
    prismaMock.contrato.findUnique.mockResolvedValue({
      id: 'c-1',
      numero: 'CONT-2026-010',
      status: 'ATIVO',
      itens: [{ id: 'it-1', servicoId: S1 }],
    } as never);
    referenciasValidas();
    prismaMock.manutencao.count.mockResolvedValue(0 as never);
    prismaMock.$queryRaw.mockResolvedValue([{ item: 'it-1', total: 12000 }] as never);
    const res = await request(app).patch('/contratos/c-1').set(auth('OPERADOR')).send({ itens });
    expect(res.status).toBe(422);
    expect(prismaMock.contratoItem.update).not.toHaveBeenCalled();
    expect(prismaMock.contrato.update).not.toHaveBeenCalled();
  });

  it('não troca o prestador quando já há manutenção vinculada', async () => {
    prismaMock.contrato.findUnique.mockResolvedValue({
      id: 'c-1',
      numero: 'CONT-2026-010',
      prestadorId: PREST,
      status: 'ATIVO',
      itens: [{ id: 'it-1', servicoId: S1 }],
    } as never);
    prismaMock.manutencao.count.mockResolvedValue(1 as never);
    prismaMock.$queryRaw.mockResolvedValue([] as never);
    const prestador = await request(app)
      .patch('/contratos/c-1')
      .set(auth('OPERADOR'))
      .send({ prestadorId: '88888888-8888-4888-8888-888888888888' });
    expect(prestador.status).toBe(422);
    expect(prismaMock.contrato.update).not.toHaveBeenCalled();
  });

  it('não remove item vinculado a manutenção', async () => {
    prismaMock.contrato.findUnique.mockResolvedValue({
      id: 'c-1',
      numero: 'CONT-2026-010',
      status: 'ATIVO',
      itens: [{ id: 'it-3', servicoId: '99999999-9999-4999-8999-999999999999' }],
    } as never);
    referenciasValidas();
    prismaMock.manutencao.count.mockResolvedValue(1 as never);
    const res = await request(app).patch('/contratos/c-1').set(auth('OPERADOR')).send({ itens });
    expect(res.status).toBe(422);
    expect(prismaMock.contratoItem.deleteMany).not.toHaveBeenCalled();
  });

  it('não permite esvaziar os itens de um contrato que já os tem', async () => {
    prismaMock.contrato.findUnique.mockResolvedValue({
      id: 'c-1',
      numero: 'CONT-2026-010',
      itens: [{ servicoId: S1 }],
    } as never);
    const res = await request(app).patch('/contratos/c-1').set(auth('OPERADOR')).send({ itens: [] });
    expect(res.status).toBe(422);
    expect(prismaMock.contrato.update).not.toHaveBeenCalled();
  });

  it('contrato antigo sem itens mantém o valor total ao mudar só o status', async () => {
    prismaMock.contrato.findUnique.mockResolvedValue({
      id: 'c-1',
      numero: 'CONT-2024-045',
      status: 'ATIVO',
      valorTotal: 18500,
      itens: [],
    } as never);
    prismaMock.contrato.update.mockResolvedValue({ id: 'c-1', itens: [] } as never);
    const res = await request(app)
      .patch('/contratos/c-1')
      .set(auth('OPERADOR'))
      .send({ status: 'EXPIRADO', itens: [] });
    expect(res.status).toBe(200);
    expect(prismaMock.contratoItem.deleteMany).not.toHaveBeenCalled();
    expect(prismaMock.contrato.update.mock.calls[0][0].data).not.toHaveProperty('valorTotal');
  });

  it('bloqueia exclusão de contrato com manutenções vinculadas', async () => {
    prismaMock.contrato.findUnique.mockResolvedValue({
      id: 'c-1',
      numero: 'CONT-2026-010',
      _count: { manutencoes: 3 },
    } as never);
    const res = await request(app)
      .delete('/contratos/c-1')
      .set(auth('OPERADOR'));
    expect(res.status).toBe(422);
  });

  it('exclui contrato sem vínculos', async () => {
    prismaMock.contrato.findUnique.mockResolvedValue({
      id: 'c-1',
      numero: 'CONT-2026-010',
      prestadorId: 'p-1',
      _count: { manutencoes: 0 },
    } as never);
    const res = await request(app)
      .delete('/contratos/c-1')
      .set(auth('OPERADOR'));
    expect(res.status).toBe(204);
    expect(prismaMock.contrato.delete).toHaveBeenCalled();
  });

  it('lista contratos para os gestores', async () => {
    prismaMock.contrato.findMany.mockResolvedValue([] as never);
    const res = await request(app).get('/contratos').set(auth('OPERADOR'));
    expect(res.status).toBe(200);
  });

  it('terceirizada consulta só os contratos do próprio prestador e não altera nada', async () => {
    prismaMock.contrato.findMany.mockResolvedValue([] as never);
    const lista = await request(app).get('/contratos').set(auth('TERCEIRIZADA', { prestadorId: 'prest-1' }));
    expect(lista.status).toBe(200);
    expect(prismaMock.contrato.findMany.mock.calls[0][0]?.where).toMatchObject({ prestadorId: 'prest-1' });
    const comBusca = await request(app).get('/contratos?busca=CONT').set(auth('TERCEIRIZADA', { prestadorId: 'prest-1' }));
    expect(comBusca.status).toBe(200);
    expect(prismaMock.contrato.findMany.mock.calls[1][0]?.where).toMatchObject({
      prestadorId: 'prest-1',
      numero: { contains: 'CONT' },
    });
    const t = auth('TERCEIRIZADA', { prestadorId: 'prest-1' });
    expect((await request(app).post('/contratos').set(t).send({})).status).toBe(403);
    expect((await request(app).patch('/contratos/c-1').set(t).send({ status: 'EXPIRADO' })).status).toBe(403);
    expect((await request(app).delete('/contratos/c-1').set(t)).status).toBe(403);
    expect((await request(app).get('/prestadores').set(t)).status).toBe(403);
  });

  it('unidade não acessa contratos', async () => {
    const res = await request(app)
      .get('/contratos')
      .set(auth('UNIDADE', { unidadeId: 'u-1' }));
    expect(res.status).toBe(403);
  });
});

describe('Exclusões e edições das Configurações do Sistema', () => {
  it('bloqueia exclusão de unidade com vínculos', async () => {
    prismaMock.unidade.findUnique.mockResolvedValue({
      id: 'u-1',
      nome: 'UBS Centro',
      _count: { equipamentos: 3, usuarios: 1, solicitacoesOrigem: 0, manutencoes: 0 },
    } as never);
    const res = await request(app).delete('/unidades/u-1').set(auth('OPERADOR'));
    expect(res.status).toBe(422);
    expect(prismaMock.unidade.delete).not.toHaveBeenCalled();
  });

  it('exclui unidade sem vínculos com auditoria', async () => {
    prismaMock.unidade.findUnique.mockResolvedValue({
      id: 'u-1',
      nome: 'UBS Nova',
      tipo: 'UBSF',
      _count: { equipamentos: 0, usuarios: 0, solicitacoesOrigem: 0, manutencoes: 0 },
    } as never);
    const res = await request(app).delete('/unidades/u-1').set(auth('OPERADOR'));
    expect(res.status).toBe(204);
    expect(prismaMock.logAuditoria.create).toHaveBeenCalled();
  });

  it('edita categoria com cor de identificação', async () => {
    prismaMock.categoria.findUnique.mockResolvedValueOnce({ id: 'cat-1', nome: 'Esterilização' } as never);
    prismaMock.categoria.update.mockResolvedValue({ id: 'cat-1' } as never);
    const res = await request(app)
      .patch('/categorias/cat-1')
      .set(auth('OPERADOR'))
      .send({ descricao: 'Equipamentos de esterilização', cor: '#0d4f7e' });
    expect(res.status).toBe(200);
  });

  it('rejeita cor fora do formato #rrggbb', async () => {
    prismaMock.usuario.findUnique.mockResolvedValue({ ativo: true, perfil: 'OPERADOR', tipoConta: 'GESTOR_PATRIMONIO' } as never);
    const res = await request(app)
      .post('/categorias')
      .set(auth('OPERADOR'))
      .send({ nome: 'Imagem', cor: 'azul' });
    expect(res.status).toBe(422);
  });

  it('bloqueia exclusão de categoria com tipos vinculados', async () => {
    prismaMock.usuario.findUnique.mockResolvedValue({ ativo: true, perfil: 'OPERADOR', tipoConta: 'GESTOR_PATRIMONIO' } as never);
    prismaMock.categoria.findUnique.mockResolvedValue({
      id: 'cat-1',
      nome: 'Esterilização',
      _count: { tipos: 4 },
    } as never);
    const res = await request(app).delete('/categorias/cat-1').set(auth('OPERADOR'));
    expect(res.status).toBe(422);
  });

  it('exclui tipo de equipamento sem vínculos', async () => {
    prismaMock.usuario.findUnique.mockResolvedValue({ ativo: true, perfil: 'OPERADOR', tipoConta: 'GESTOR_PATRIMONIO' } as never);
    prismaMock.tipoEquipamento.findUnique.mockResolvedValue({
      id: 'tipo-1',
      codigo: 'RX-01',
      nome: 'Raio-X',
      _count: { equipamentos: 0, solicitacoes: 0 },
    } as never);
    const res = await request(app).delete('/categorias/tipos/tipo-1').set(auth('OPERADOR'));
    expect(res.status).toBe(204);
    expect(prismaMock.estoqueGalpao.deleteMany).toHaveBeenCalled();
  });

  it('bloqueia exclusão de tipo com equipamentos', async () => {
    prismaMock.usuario.findUnique.mockResolvedValue({ ativo: true, perfil: 'OPERADOR', tipoConta: 'GESTOR_PATRIMONIO' } as never);
    prismaMock.tipoEquipamento.findUnique.mockResolvedValue({
      id: 'tipo-1',
      codigo: 'AUT-V21',
      nome: 'Autoclave',
      _count: { equipamentos: 12, solicitacoes: 0 },
    } as never);
    const res = await request(app).delete('/categorias/tipos/tipo-1').set(auth('OPERADOR'));
    expect(res.status).toBe(422);
  });

  it('edita tipo de equipamento', async () => {
    prismaMock.tipoEquipamento.findUnique.mockResolvedValueOnce({
      id: 'tipo-1',
      codigo: 'AUT-V21',
      permitePreventiva: true,
      permiteCorretiva: true,
    } as never);
    prismaMock.tipoEquipamento.update.mockResolvedValue({ id: 'tipo-1' } as never);
    const res = await request(app)
      .patch('/categorias/tipos/tipo-1')
      .set(auth('OPERADOR'))
      .send({ descricao: 'Autoclave de pequeno porte', requerHidraulica: true, requerEletrica: true, requerRede: true, requerDrenoNovo: true });
    expect(res.status).toBe(200);
    expect(prismaMock.tipoEquipamento.update).toHaveBeenCalledWith({
      where: { id: 'tipo-1' },
      data: { descricao: 'Autoclave de pequeno porte', requerHidraulica: true, requerEletrica: true, requerRede: true, requerDrenoNovo: true },
    });
  });

  it('cadastra ata com fornecedor e unidade específica', async () => {
    prismaMock.ata.findUnique.mockResolvedValue(null);
    prismaMock.ata.create.mockResolvedValue({ id: 'ata-nova' } as never);
    const res = await request(app)
      .post('/atas')
      .set(auth('OPERADOR'))
      .send({
        numero: '070/2026',
        fornecedor: 'MedSupply',
        descricao: 'Ata específica',
        valorTotal: 90000,
        vencimento: '2027-01-01',
        unidadeEspecificaId: UUID,
      });
    expect(res.status).toBe(201);
    expect(prismaMock.ata.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ fornecedor: 'MedSupply', unidadeEspecificaId: UUID }),
      }),
    );
  });
});

describe('Fluxos complementares de solicitação (UC11/UC12, recolha)', () => {
  const cessaoAprovada = {
    id: 'sol-1',
    tipo: 'CESSAO_USO',
    status: 'RESERVADO',
    unidadeOrigemId: 'unidade-1',
    unidadeDestinoId: 'unidade-2',
    equipamentoId: 'eq-1',
    justificativa: 'x',
    dataRetornoPrevista: null,
    unidadeOrigem: { id: 'unidade-1', nome: 'UBS Sul', emailBase: 'sul@jlle.gov' },
    unidadeDestino: { id: 'unidade-2', nome: 'UBS Centro', emailBase: 'centro@jlle.gov' },
    equipamento: { id: 'eq-1', tombamento: '12348/2023', descricao: 'Autoclave', status: 'ATIVO' },
    tipoEquipamento: null,
    ata: null,
    criadoPor: null,
    decididoPor: null,
  };

  it('aprova empréstimo: AGUARDANDO_SAIDA (UC11)', async () => {
    prismaMock.solicitacao.findUnique.mockResolvedValue({
      ...cessaoAprovada,
      tipo: 'EMPRESTIMO',
      status: 'PENDENTE_APROVACAO',
    } as never);
    prismaMock.solicitacao.update.mockResolvedValue({
      ...cessaoAprovada,
      tipo: 'EMPRESTIMO',
      status: 'AGUARDANDO_SAIDA',
    } as never);
    const res = await request(app)
      .post('/solicitacoes/sol-1/aprovar')
      .set(auth('OPERADOR'))
      .send({});
    expect(res.status).toBe(200);
    expect(res.body.status).toBe('AGUARDANDO_SAIDA');
  });

  it('cessão de uso não passa mais por aprovação — só o Gestor abre, já nasce RESERVADO (estoque já reservado na criação)', async () => {
    prismaMock.solicitacao.findUnique.mockResolvedValue({
      ...cessaoAprovada,
      status: 'RESERVADO',
    } as never);
    const res = await request(app)
      .post('/solicitacoes/sol-1/aprovar')
      .set(auth('OPERADOR'))
      .send({});
    expect(res.status).toBe(422);
    expect(prismaMock.solicitacao.update).not.toHaveBeenCalled();
  });

  it('Gestor marca cessão de uso reservada como lançada no Branet: conclui direto, sem gerar tombamento (RF22)', async () => {
    prismaMock.solicitacao.findUnique.mockResolvedValue(cessaoAprovada as never);
    prismaMock.solicitacao.update.mockResolvedValue({
      ...cessaoAprovada,
      status: 'CONCLUIDA',
      numeroPedidoBranet: '12345',
    } as never);
    const res = await request(app)
      .post('/solicitacoes/sol-1/lancar-branet')
      .set(auth('OPERADOR'))
      .send({ numeroPedidoBranet: '12345' });
    expect(res.status).toBe(200);
    expect(res.body.status).toBe('CONCLUIDA');
    expect(prismaMock.equipamento.create).not.toHaveBeenCalled();
  });

  it('recolha aprovada, já lançada no Branet, é confirmada pela unidade de origem (feedback 26/08)', async () => {
    const recolha = {
      ...cessaoAprovada,
      tipo: 'RECOLHA',
      status: 'AGUARDANDO_ENTREGA',
      unidadeDestinoId: 'galpao-1',
      unidadeDestino: { id: 'galpao-1', nome: 'Galpão CIAD/Branet' },
      pedidoEntregaRegistradoEm: new Date(),
    };
    prismaMock.solicitacao.findUnique.mockResolvedValue(recolha as never);
    prismaMock.solicitacao.update.mockResolvedValue({ ...recolha, status: 'AGUARDANDO_VALIDACAO' } as never);
    const res = await request(app)
      .post('/solicitacoes/sol-1/confirmar-recolha')
      .set(auth('UNIDADE', { unidadeId: 'unidade-1' }));
    expect(res.status).toBe(200);
    expect(res.body.status).toBe('AGUARDANDO_VALIDACAO');
  });

  it('lista solicitações filtrando por unidade do usuário', async () => {
    prismaMock.solicitacao.findMany.mockResolvedValue([] as never);
    const res = await request(app)
      .get('/solicitacoes')
      .set(auth('UNIDADE', { unidadeId: 'unidade-1' }));
    expect(res.status).toBe(200);
    expect(prismaMock.solicitacao.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          OR: [{ unidadeOrigemId: 'unidade-1' }, { unidadeDestinoId: 'unidade-1' }],
        }),
      }),
    );
  });

  it('lista manutenções com filtro de status', async () => {
    prismaMock.manutencao.findMany.mockResolvedValue([] as never);
    const res = await request(app)
      .get('/manutencoes?status=PENDENTE_APROVACAO')
      .set(auth('OPERADOR'));
    expect(res.status).toBe(200);
  });
});
