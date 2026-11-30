import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { App } from 'supertest/types';
import type { PrismaService } from '../src/prisma/prisma.service';
import { createUser } from './factories/user.factory';
import { createTestApp } from './helpers/create-test-app';
import { resetDatabase } from './helpers/reset-database';
import { signTestJwt } from './helpers/sign-test-jwt';

const runHarness =
  process.env.RUN_DB_TESTS === '1' && process.env.DATABASE_URL_TEST;

const TAKEN =
  'Este telefone já está cadastrado em outra conta. Use outro número ou entre na conta que já usa esse telefone.';

if (runHarness) {
  describe('Issue #235 — telefone único', () => {
    let app: INestApplication<App>;
    let prisma: PrismaService;

    beforeAll(async () => {
      const ctx = await createTestApp();
      app = ctx.app;
      prisma = ctx.prisma;
    });

    beforeEach(async () => {
      await resetDatabase(prisma);
    });

    afterAll(async () => {
      await app.close();
    });

    async function account(tag: string) {
      const sub = `phone-${tag}-${Math.random().toString(36).slice(2, 8)}`;
      const user = await createUser(prisma, { keycloakSub: sub });
      const token = signTestJwt({ sub, email: user.email ?? `${tag}@t.e` });
      const patch = (body: Record<string, unknown>) =>
        request(app.getHttpServer()).patch('/me').set('Authorization', `Bearer ${token}`).send(body);
      return { user, patch };
    }

    it('segundo cadastro com o mesmo número é recusado (409) com mensagem clara', async () => {
      const a = await account('a');
      const b = await account('b');
      await a.patch({ phone: '11 98888-7777' }).expect(200);
      const dup = await b.patch({ phone: '11988887777' }).expect(409);
      expect(dup.body.message).toBe(TAKEN);
      // mesmo número escrito de outro jeito também conta
      await b.patch({ phone: '(11) 98888-7777' }).expect(409);
      const bRow = await prisma.user.findUniqueOrThrow({ where: { id: b.user.id } });
      expect(bRow.phone).toBeNull();
      await b.patch({ phone: '11 97777-6666' }).expect(200);
    });

    it('salvar o próprio número de novo (ou trocar o nome) continua funcionando', async () => {
      const a = await account('self');
      await a.patch({ phone: '21 95555-4444' }).expect(200);
      await a.patch({ phone: '(21) 95555-4444' }).expect(200);
    });

    it('nome inválido (só espaços) junto com telefone: 400 e o telefone não é gravado', async () => {
      const a = await account('badname');
      const res = await a.patch({ phone: '61 91111-0000', name: '   ' }).expect(400);
      expect(res.body.message).toBe('Informe nome e sobrenome');
      const row = await prisma.user.findUniqueOrThrow({ where: { id: a.user.id } });
      expect(row.phone).toBeNull();
    });

    it('tirar o telefone (null) continua funcionando', async () => {
      const a = await account('clear');
      await a.patch({ phone: '51 92222-1111' }).expect(200);
      await a.patch({ phone: null }).expect(200);
      const row = await prisma.user.findUniqueOrThrow({ where: { id: a.user.id } });
      expect(row.phone).toBeNull();
    });

    it('número recusado não altera o nome da conta', async () => {
      const a = await account('n1');
      const b = await account('n2');
      await a.patch({ phone: '31 94444-3333' }).expect(200);
      const before = await prisma.user.findUniqueOrThrow({ where: { id: b.user.id } });
      await b.patch({ phone: '31944443333', name: 'Outro Nome' }).expect(409);
      const after = await prisma.user.findUniqueOrThrow({ where: { id: b.user.id } });
      expect(after.name).toBe(before.name);
    });

    it('duas contas salvando o mesmo número ao mesmo tempo: só uma consegue', async () => {
      const accounts = await Promise.all([account('r1'), account('r2'), account('r3'), account('r4')]);
      const results = await Promise.all(accounts.map((a) => a.patch({ phone: '41 93333-2222' })));
      expect(results.map((r) => r.status).sort()).toEqual([200, 409, 409, 409]);
      const owners = await prisma.user.count({ where: { phone: '41 93333-2222' } });
      expect(owners).toBe(1);
    });
  });
}
