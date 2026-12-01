/**
 * Issue #283 — baixa a extensão "Sign in with Apple" do Keycloak
 * (klausbetz/apple-identity-provider-keycloak) para infra/keycloak/providers.
 *
 * Compatibilidade (README da extensão): Keycloak 25.0.0–26.2.x → 1.13.0–1.14.0;
 * 26.3.0–26.4.x → 1.15.0–1.16.0; 26.5.0+ → 1.17.0+. O compose usa 26.0.7.
 */
export const APPLE_PROVIDER_REPO = 'klausbetz/apple-identity-provider-keycloak';
export const APPLE_PROVIDER_VERSION = '1.14.0';

/** Escolhe o .jar principal da release (ignora -sources e -javadoc). */
export function pickJarAsset(release) {
  const assets = Array.isArray(release?.assets) ? release.assets : [];
  const jars = assets.filter(
    (a) => typeof a?.name === 'string' && a.name.endsWith('.jar') && !/-(sources|javadoc)\.jar$/.test(a.name),
  );
  if (jars.length === 0) {
    throw new Error(`Release ${release?.tag_name ?? '?'} sem .jar para baixar.`);
  }
  return { name: jars[0].name, url: jars[0].browser_download_url };
}

export async function downloadAppleProvider({
  version = APPLE_PROVIDER_VERSION,
  dir,
  fetchFn = fetch,
  writeFile,
  log = console.log,
}) {
  const api = `https://api.github.com/repos/${APPLE_PROVIDER_REPO}/releases/tags/${encodeURIComponent(version)}`;
  const res = await fetchFn(api, { headers: { Accept: 'application/vnd.github+json' } });
  if (!res.ok) {
    throw new Error(`GitHub respondeu ${res.status} para a release ${version}.`);
  }
  const asset = pickJarAsset(await res.json());
  const bin = await fetchFn(asset.url);
  if (!bin.ok) {
    throw new Error(`Falha ao baixar ${asset.name}: ${bin.status}.`);
  }
  const target = `${dir.replace(/[\\/]$/, '')}/${asset.name}`;
  await writeFile(target, Buffer.from(await bin.arrayBuffer()));
  log(`OK: ${asset.name} salvo em ${target}. Reinicie o Keycloak: docker compose restart keycloak`);
  return target;
}
