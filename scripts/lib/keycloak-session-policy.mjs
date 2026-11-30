/**
 * Issue #267 — o login do app não expira: a sessão longa (offline_access) do
 * Keycloak não vence por tempo parado nem por tempo máximo. Só sai quem toca
 * em "Sair da conta" ou troca de aparelho.
 *
 * O `pelada-realm.json` já vem assim, mas o `--import-realm` não altera um
 * realm que já existe — este ajuste aplica a mesma política num realm existente
 * (staging/produção) pela Admin REST API.
 */

/** ~10 anos parado (o Keycloak exige um número; 0 não desliga o limite). */
export const OFFLINE_IDLE_SECONDS = 315_360_000;

export const LONG_SESSION_POLICY = {
  offlineSessionIdleTimeout: OFFLINE_IDLE_SECONDS,
  offlineSessionMaxLifespanEnabled: false,
};

/** `true` se o realm já está com a política (nada pra mudar). */
export function hasLongSessionPolicy(realm) {
  return (
    Number(realm?.offlineSessionIdleTimeout) >= OFFLINE_IDLE_SECONDS &&
    realm?.offlineSessionMaxLifespanEnabled === false
  );
}

export async function ensureLongSessions({ fetchFn, baseUrl, realm, token }) {
  const headers = { Authorization: `Bearer ${token}` };
  const url = `${baseUrl}/admin/realms/${encodeURIComponent(realm)}`;
  const current = await fetchFn(url, { headers });
  if (!current.ok) {
    throw new Error(`Falha ao ler o realm ${realm}: HTTP ${current.status}`);
  }
  if (hasLongSessionPolicy(await current.json())) {
    return { changed: false };
  }
  const res = await fetchFn(url, {
    method: 'PUT',
    headers: { ...headers, 'Content-Type': 'application/json' },
    body: JSON.stringify(LONG_SESSION_POLICY),
  });
  if (!res.ok) {
    throw new Error(`Falha ao gravar a sessão longa no realm ${realm}: HTTP ${res.status}`);
  }
  return { changed: true };
}
