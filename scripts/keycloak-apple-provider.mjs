import { mkdir, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { downloadAppleProvider } from './lib/keycloak-apple-provider.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const dir = join(root, 'infra', 'keycloak', 'providers');
await mkdir(dir, { recursive: true });
try {
  await downloadAppleProvider({ dir, writeFile, version: process.argv[2] });
} catch (err) {
  console.error(String(err instanceof Error ? err.message : err));
  process.exit(1);
}
