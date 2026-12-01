import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const repoRoot = resolve(fileURLToPath(new URL('.', import.meta.url)), '../..');

export function assertAndroidDeepLinks(
  manifestPath = resolve(repoRoot, 'apps/pelada-mobile/android/app/src/main/AndroidManifest.xml'),
) {
  const xml = readFileSync(manifestPath, 'utf8');
  if (!xml.includes('scheme="com.messiasneto.vamoplay"')) {
    throw new Error('AndroidManifest: falta scheme com.messiasneto.vamoplay para OAuth');
  }
  if (!xml.includes('pathPrefix="/entrar"')) {
    throw new Error('AndroidManifest: falta https App Link /entrar');
  }
  return true;
}

export function assertIosUrlScheme(
  plistPath = resolve(repoRoot, 'apps/pelada-mobile/ios/App/App/Info.plist'),
) {
  const plist = readFileSync(plistPath, 'utf8');
  if (!plist.includes('com.messiasneto.vamoplay')) {
    throw new Error('Info.plist: falta URL scheme com.messiasneto.vamoplay');
  }
  return true;
}
