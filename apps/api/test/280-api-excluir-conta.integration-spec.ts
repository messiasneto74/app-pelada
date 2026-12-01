import { INestApplication, ServiceUnavailableException } from '@nestjs/common';
import request from 'supertest';
import { App } from 'supertest/types';
import type { PrismaService } from '../src/prisma/prisma.service';
import { KeycloakAdminClient } from '../src/register/keycloak-admin.client';
import { createPelada } from './factories/pelada.factory';
import { createUser } from './factories/user.factory';
import { createTestApp } from './helpers/create-test-app';
import { resetDatabase } from './helpers/reset-database';
import { signTestJwt } from './helpers/sign-test-jwt';

const runHarness =
  process.env.RUN_DB_TESTS === '1' && process.env.DATABASE_URL_TEST;

if (runHarness) {
  describe('#280 Excluir minha conta — DELETE /me', () => {
    let app: INestApplication<App>;
    let prisma: PrismaService;
    const keycloak = {
      deleteUser: jest.fn().mockResolvedValue(undefined),
      updateUserName: jest.fn(),
      resetPassword: jest.fn(),
      verifyPassword: jest.fn(),
      createUser: jest.fn(),
    };

    beforeAll(async () => {
      const ctx = await createTestApp([[KeycloakAdminClient, keycloak]]);
      app = ctx.app;
      prisma = ctx.prisma;
    });

    beforeEach(async () => {
      await resetDatabase(prisma);
      jest.clearAllMocks();
      keycloak.deleteUser.mockResolvedValue(undefined);
    });

    afterAll(async () => {
      await app.close();
    });

    function del(sub: string) {
      return request(app.getHttpServer())
        .delete('/me')
        .set('Authorization', `Bearer ${signTestJwt({ sub, email: `${sub}@x.y` })}`);
    }

    it('apaga a conta, o vínculo e a conta no Keycloak; jogador fica sem vínculo e sem a foto da conta', async () => {
      const user = await prisma.user.update({
        where: { id: (await createUser(prisma, { keycloakSub: 'del-1' })).id },
        data: { photoUrl: 'http://x/uploads/user-a.png' },
      });
      const other = await createUser(prisma, { keycloakSub: 'del-1-org' });
      const p = await createPelada(prisma, { owner: other });
      await prisma.peladaMember.create({ data: { peladaId: p.id, userId: user.id } });
      const pl = await prisma.player.create({
        data: { peladaId: p.id, displayName: 'Zé', userId: user.id, photoUrl: user.photoUrl },
      });

      await del('del-1').expect(204);

      expect(keycloak.deleteUser).toHaveBeenCalledWith('del-1');
      expect(await prisma.user.findUnique({ where: { id: user.id } })).toBeNull();
      expect(await prisma.peladaMember.count({ where: { userId: user.id } })).toBe(0);
      const after = await prisma.player.findUniqueOrThrow({ where: { id: pl.id } });
      expect(after).toMatchObject({ userId: null, photoUrl: null, displayName: 'Zé' });
    });

    it('pelada de que é dona passa para outro organizador antes de um jogador mais antigo', async () => {
      const owner = await createUser(prisma, { keycloakSub: 'del-2' });
      const p = await createPelada(prisma, { owner });
      const jogador = await createUser(prisma, { keycloakSub: 'del-2-j' });
      const org = await createUser(prisma, { keycloakSub: 'del-2-o' });
      await prisma.peladaMember.create({
        data: { peladaId: p.id, userId: jogador.id, role: 'JOGADOR', joinedAt: new Date('2026-01-01') },
      });
      await prisma.peladaMember.create({
        data: { peladaId: p.id, userId: org.id, role: 'ORGANIZADOR', joinedAt: new Date('2026-06-01') },
      });

      await del('del-2').expect(204);

      expect((await prisma.pelada.findUniqueOrThrow({ where: { id: p.id } })).ownerId).toBe(org.id);
    });

    it('sem organizador, o membro mais antigo vira organizador e dono', async () => {
      const owner = await createUser(prisma, { keycloakSub: 'del-3' });
      const p = await createPelada(prisma, { owner });
      const novo = await createUser(prisma, { keycloakSub: 'del-3-n' });
      const antigo = await createUser(prisma, { keycloakSub: 'del-3-a' });
      await prisma.peladaMember.create({ data: { peladaId: p.id, userId: novo.id, joinedAt: new Date('2026-06-01') } });
      await prisma.peladaMember.create({ data: { peladaId: p.id, userId: antigo.id, joinedAt: new Date('2026-01-01') } });

      await del('del-3').expect(204);

      expect((await prisma.pelada.findUniqueOrThrow({ where: { id: p.id } })).ownerId).toBe(antigo.id);
      const m = await prisma.peladaMember.findUniqueOrThrow({
        where: { peladaId_userId: { peladaId: p.id, userId: antigo.id } },
      });
      expect(m.role).toBe('ORGANIZADOR');
    });

    it('pelada sem mais ninguém é apagada', async () => {
      const owner = await createUser(prisma, { keycloakSub: 'del-4' });
      const p = await createPelada(prisma, { owner });
      await prisma.player.create({ data: { peladaId: p.id, displayName: 'Convidado', isGuest: true } });

      await del('del-4').expect(204);

      expect(await prisma.pelada.findUnique({ where: { id: p.id } })).toBeNull();
      expect(await prisma.player.count({ where: { peladaId: p.id } })).toBe(0);
    });

    it('Keycloak recusou: nada é apagado no banco', async () => {
      keycloak.deleteUser.mockRejectedValue(new ServiceUnavailableException('Keycloak fora'));
      const owner = await createUser(prisma, { keycloakSub: 'del-5' });
      const p = await createPelada(prisma, { owner });

      await del('del-5').expect(503);

      expect(await prisma.user.findUnique({ where: { id: owner.id } })).not.toBeNull();
      expect(await prisma.pelada.findUnique({ where: { id: p.id } })).not.toBeNull();
    });

    it('sem login: 401', async () => {
      await request(app.getHttpServer()).delete('/me').expect(401);
      expect(keycloak.deleteUser).not.toHaveBeenCalled();
    });
  });
}
