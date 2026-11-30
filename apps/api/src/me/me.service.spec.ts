import { MeService } from './me.service';
import type { PrismaService } from '../prisma/prisma.service';

describe('MeService', () => {
  const prisma = {
    user: {
      upsert: jest.fn(),
      findUnique: jest.fn(),
      update: jest.fn(),
    },
    peladaMember: {
      findMany: jest.fn(),
    },
  } as unknown as PrismaService;

  const service = new MeService(prisma);
  const auth = { sub: 'kc-sub-1', email: 'a@b.com' };

  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('JIT user on getMe via upsert', async () => {
    prisma.user.upsert = jest.fn().mockResolvedValue({
      id: 'u1',
      keycloakSub: 'kc-sub-1',
      email: 'a@b.com',
      phone: null,
      name: null,
      photoUrl: null,
    });

    const result = await service.getMe(auth);

    expect(prisma.user.upsert).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { keycloakSub: 'kc-sub-1' },
        create: { keycloakSub: 'kc-sub-1', email: 'a@b.com' },
      }),
    );
    expect(result).toEqual({
      id: 'u1',
      keycloakSub: 'kc-sub-1',
      email: 'a@b.com',
      phone: null,
      name: null,
      photoUrl: null,
    });
  });

  it('patchMe updates phone', async () => {
    prisma.user.findUnique = jest.fn().mockResolvedValue({
      id: 'u1',
      keycloakSub: 'kc-sub-1',
      email: 'a@b.com',
      phone: null,
    });
    prisma.user.update = jest.fn().mockResolvedValue({
      id: 'u1',
      keycloakSub: 'kc-sub-1',
      email: 'a@b.com',
      phone: '11999990000',
    });

    // Issue #235 — grava numa transação com trava, depois de checar que o número é livre
    const raw = prisma as unknown as Record<string, unknown>;
    raw['$executeRaw'] = jest.fn().mockResolvedValue(1);
    raw['$queryRaw'] = jest.fn().mockResolvedValue([]);
    raw['$transaction'] = jest.fn((fn: (tx: unknown) => unknown) => fn(prisma));

    const result = await service.patchMe(auth, { phone: '11999990000' });

    expect(raw['$queryRaw']).toHaveBeenCalled();
    expect(prisma.user.update).toHaveBeenCalledWith({
      where: { keycloakSub: 'kc-sub-1' },
      data: { phone: '11999990000' },
    });
    expect(result.phone).toBe('11999990000');
  });

  it('#235 patchMe recusa telefone de outra conta (409) sem gravar', async () => {
    prisma.user.findUnique = jest.fn().mockResolvedValue({ id: 'u1', keycloakSub: 'kc-sub-1', phone: null });
    prisma.user.update = jest.fn();
    const raw = prisma as unknown as Record<string, unknown>;
    raw['$executeRaw'] = jest.fn().mockResolvedValue(1);
    raw['$queryRaw'] = jest.fn().mockResolvedValue([{ id: 'outro' }]);
    raw['$transaction'] = jest.fn((fn: (tx: unknown) => unknown) => fn(prisma));

    await expect(service.patchMe(auth, { phone: '(11) 99999-0000' })).rejects.toMatchObject({ status: 409 });
    expect(prisma.user.update).not.toHaveBeenCalled();
  });

  it('listMyPeladas retorna peladas com organizador primeiro (C1)', async () => {
    prisma.user.upsert = jest.fn().mockResolvedValue({
      id: 'u1',
      keycloakSub: 'kc-sub-1',
      email: 'a@b.com',
      phone: null,
    });
    prisma.peladaMember.findMany = jest.fn().mockResolvedValue([
      {
        role: 'JOGADOR',
        pelada: {
          id: 'p-jogador',
          name: 'Pelada B',
          photoUrl: null,
          defaultWeekday: null,
          defaultLocation: null,
        },
      },
      {
        role: 'ORGANIZADOR',
        pelada: {
          id: 'p-org',
          name: 'Pelada A',
          photoUrl: null,
          defaultWeekday: 2,
          defaultLocation: 'Quadra',
        },
      },
    ]);

    const result = await service.listMyPeladas(auth);

    expect(prisma.peladaMember.findMany).toHaveBeenCalledWith(
      expect.objectContaining({ where: { userId: 'u1' } }),
    );
    expect(result.map((r) => r.id)).toEqual(['p-org', 'p-jogador']);
    expect(result[0].role).toBe('ORGANIZADOR');
  });
});
