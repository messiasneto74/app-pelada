import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { envFromDotenv } from './lib/env-from-dotenv.mjs';
import { seedReviewAccount } from './lib/seed-review-account.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const envPath = join(root, '.env');
const apiUrl = (process.env.SEED_API_URL ?? 'http://localhost:3000').replace(/\/$/, '');
const keycloakUrl = (process.env.SEED_KEYCLOAK_URL ?? envFromDotenv('KEYCLOAK_URL', 'http://localhost:8080', envPath)).replace(/\/$/, '');
const realm = envFromDotenv('KEYCLOAK_REALM', 'pelada', envPath);
const clientId = envFromDotenv('KEYCLOAK_CLIENT_ID', 'pelada-web', envPath);

try {
  const r = await seedReviewAccount({
    apiUrl,
    tokenUrl: `${keycloakUrl}/realms/${realm}/protocol/openid-connect/token`,
    clientId,
    email: process.env.REVIEW_EMAIL,
    phone: process.env.REVIEW_PHONE,
    password: process.env.REVIEW_PASSWORD || undefined,
  });
  console.log('');
  console.log('Conta de revisão pronta. Cole nos formulários das lojas:');
  console.log(`  E-mail: ${r.email}`);
  console.log(`  Senha:  ${r.password}`);
  console.log('Guarde a senha num cofre; ela não fica salva em nenhum arquivo.');
} catch (err) {
  console.error(String(err instanceof Error ? err.message : err));
  console.error('Uso: REVIEW_EMAIL=... REVIEW_PHONE=... [REVIEW_PASSWORD=...] npm run seed:review-account (ver docs/conta-revisao-lojas.md)');
  process.exit(1);
}
