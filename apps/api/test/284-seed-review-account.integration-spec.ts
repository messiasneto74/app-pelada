import { ConflictException, INestApplication } from '@nestjs/common';
import { execFile } from 'node:child_process';
import { createServer, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { join } from 'node:path';
import { promisify } from 'node:util';
import { App } from 'supertest/types';
import type { PrismaService } from '../src/prisma/prisma.service';
import { KeycloakAdminClient } from '../src/register/keycloak-admin.client';
import { createTestApp } from './helpers/create-test-app';
import { resetDatabase } from './helpers/reset-database';
import { signTestJwt } from './helpers/sign-test-jwt';

const runHarness =
  process.env.RUN_DB_TESTS === '1' && process.env.DATABASE_URL_TEST;

const run = promisify(execFile);
const script = join(__dirname, '..', '..', '..', 'scripts', 'seed-review-account.mjs');

/**
 * Issue #284 — roda o `npm run seed:review-account` de verdade contra a API
 * (validação real dos DTOs e regras). O Keycloak é simulado: o cadastro guarda
 * a senha e o endpoint de token só aceita a senha cadastrada.
 */
if (runHarness) {
  describe('#284 seed:review-account contra a API real', () => {
    let app: INestApplication<App>;
    let prisma: PrismaService;
    let apiUrl: string;
    let kc: Server;
    let kcUrl: string;
    const passwords = new Map<string, string>();
    const keycloak = {
      createUser: jest.fn(async (u: { email: string; password: string }) => {
        if (passwords.has(u.email)) throw new ConflictException('Já existe uma conta com este e-mail.');
        passwords.set(u.email, u.password);
      }),
      deleteUser: jest.fn(),
      updateUserName: jest.fn(),
      resetPassword: jest.fn(),
      verifyPassword: jest.fn(),
    };

    beforeAll(async () => {
      const ctx = await createTestApp([[KeycloakAdminClient, keycloak]]);
      app = ctx.app;
      prisma = ctx.prisma;
      await app.listen(0, '127.0.0.1');
      apiUrl = `http://127.0.0.1:${(app.getHttpServer().address() as AddressInfo).port}`;
      kc = createServer((req, res) => {
        let body = '';
        req.on('data', (c) => (body += c));
        req.on('end', () => {
          const form = new URLSearchParams(body);
          const email = form.get('username') ?? '';
          if (passwords.get(email) !== form.get('password')) {
            res.writeHead(401).end('{"error":"invalid_grant"}');
            return;
          }
          res.writeHead(200, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify({ access_token: signTestJwt({ sub: `kc-${email}`, email }) }));
        });
      });
      await new Promise<void>((r) => kc.listen(0, '127.0.0.1', r));
      kcUrl = `http://127.0.0.1:${(kc.address() as AddressInfo).port}`;
    });

    beforeEach(async () => {
      await resetDatabase(prisma);
      passwords.clear();
    });

    afterAll(async () => {
      kc.close();
      await app.close();
    });

    function seed(password: string) {
      return run(process.execPath, [script], {
        env: {
          ...process.env,
          SEED_API_URL: apiUrl,
          SEED_KEYCLOAK_URL: kcUrl,
          REVIEW_EMAIL: 'revisao@pelada.test',
          REVIEW_PHONE: '62900000001',
          REVIEW_PASSWORD: password,
        },
      });
    }

    it('cria conta, pelada, 12 jogadores, partida e 10 confirmados; rerun não duplica', async () => {
      const first = await seed('Senha-Revisao9!');
      expect(first.stdout).toContain('Senha:  Senha-Revisao9!');

      const user = await prisma.user.findUniqueOrThrow({ where: { keycloakSub: 'kc-revisao@pelada.test' } });
      expect(user.phone).toBe('62900000001');
      const peladas = await prisma.pelada.findMany({ where: { ownerId: user.id } });
      expect(peladas.map((p) => p.name)).toEqual(['Pelada de Demonstração']);
      expect(await prisma.player.count({ where: { peladaId: peladas[0].id, userId: null } })).toBe(12);
      const matches = await prisma.match.findMany({ where: { peladaId: peladas[0].id } });
      expect(matches).toHaveLength(1);
      expect(
        await prisma.matchAttendance.count({ where: { matchId: matches[0].id, status: 'CONFIRMED' } }),
      ).toBe(10);

      const again = await seed('Senha-Revisao9!');
      expect(again.stdout).toContain('nada a criar');
      expect(await prisma.pelada.count({ where: { ownerId: user.id } })).toBe(1);
    }, 60_000);

    it('rodada que parou depois de criar a pelada: a próxima completa o que falta', async () => {
      await seed('Senha-Revisao9!');
      const user = await prisma.user.findUniqueOrThrow({ where: { keycloakSub: 'kc-revisao@pelada.test' } });
      const pelada = await prisma.pelada.findFirstOrThrow({ where: { ownerId: user.id } });
      // Simula a queda no meio: sobra a pelada com 4 jogadores e sem partida.
      await prisma.match.deleteMany({ where: { peladaId: pelada.id } });
      const extras = await prisma.player.findMany({
        where: { peladaId: pelada.id, userId: null },
        orderBy: { displayName: 'asc' },
        skip: 4,
      });
      await prisma.player.deleteMany({ where: { id: { in: extras.map((p) => p.id) } } });

      const again = await seed('Senha-Revisao9!');
      expect(again.stdout).not.toContain('nada a criar');
      expect(await prisma.pelada.count({ where: { ownerId: user.id } })).toBe(1);
      expect(await prisma.player.count({ where: { peladaId: pelada.id, userId: null } })).toBe(12);
      const matches = await prisma.match.findMany({ where: { peladaId: pelada.id } });
      expect(matches).toHaveLength(1);
      expect(
        await prisma.matchAttendance.count({ where: { matchId: matches[0].id, status: 'CONFIRMED' } }),
      ).toBe(10);
    }, 60_000);

    it('lista fechada ou sorteada pelo revisor: rodar de novo não falha nem mexe na presença', async () => {
      await seed('Senha-Revisao9!');
      for (const status of ['LIST_CLOSED', 'DRAWN'] as const) {
        await prisma.match.updateMany({ data: { status } });
        const again = await seed('Senha-Revisao9!');
        expect(again.stdout).toContain('lista fechada');
        const match = await prisma.match.findFirstOrThrow();
        expect(match.status).toBe(status);
        expect(await prisma.matchAttendance.count({ where: { matchId: match.id, status: 'CONFIRMED' } })).toBe(10);
      }
    }, 60_000);

    it('rerun com outra senha falha com a explicação', async () => {
      await seed('Senha-Revisao9!');
      await expect(seed('Outra-Senha9!')).rejects.toMatchObject({
        stderr: expect.stringContaining('senha original em REVIEW_PASSWORD'),
      });
    }, 60_000);
  });
}
