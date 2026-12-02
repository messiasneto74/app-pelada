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

/**
 * Issue #288 — Capacitor 9: o iOS inicia pelo App.swift (SwiftUI). O retorno do
 * login (com.messiasneto.vamoplay://callback) só chega ao @capacitor/app se o
 * .onOpenURL repassar a URL e o SceneDelegate não a interceptar.
 */
export function assertIosOpenUrlForwarding(
  appSwiftPath = resolve(repoRoot, 'apps/pelada-mobile/ios/App/App/App.swift'),
  sceneDelegatePath = resolve(repoRoot, 'apps/pelada-mobile/ios/App/App/SceneDelegate.swift'),
) {
  const app = readFileSync(appSwiftPath, 'utf8');
  if (!/\.onOpenURL\s*\{\s*url\s+in\s+SceneDelegateProxy\.shared\.handle\(openURL:\s*url\)/.test(app)) {
    throw new Error('App.swift: .onOpenURL precisa repassar a URL para SceneDelegateProxy (login nativo)');
  }
  if (/func\s+scene\([^)]*openURLContexts/.test(readFileSync(sceneDelegatePath, 'utf8'))) {
    throw new Error('SceneDelegate.swift: não implemente scene(_:openURLContexts:), ele rouba o deep link do App.swift');
  }
  return true;
}

/** Issue #288 — Android na API mais nova (Capacitor 9 → API 37). */
export function assertAndroidSdkLevels(
  variablesPath = resolve(repoRoot, 'apps/pelada-mobile/android/variables.gradle'),
  { target = 37, appGradlePath = resolve(repoRoot, 'apps/pelada-mobile/android/app/build.gradle') } = {},
) {
  const vars = readFileSync(variablesPath, 'utf8');
  for (const key of ['compileSdkVersion', 'targetSdkVersion']) {
    const m = vars.match(new RegExp(`${key}\\s*=\\s*(\\d+)`));
    if (!m || Number(m[1]) < target) {
      throw new Error(`variables.gradle: ${key} precisa ser ${target} ou mais (achado: ${m ? m[1] : 'nada'})`);
    }
  }
  // Sem isto o módulo do app não usa a variável e o target cai para o minSdk.
  const app = readFileSync(appGradlePath, 'utf8');
  if (!/targetSdk(Version)?\s*=?\s*rootProject\.ext\.targetSdkVersion/.test(app)) {
    throw new Error('app/build.gradle: defaultConfig precisa de targetSdk = rootProject.ext.targetSdkVersion');
  }
  return true;
}
