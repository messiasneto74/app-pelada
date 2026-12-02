/**
 * Gera `environment.staging.generated.ts` a partir de variáveis de deploy (DEPLOY-1).
 */

export function resolveStagingWebEnvFromProcess(env = process.env) {
  const apiUrl = (env.STAGING_PELADA_API_URL ?? env.PELADA_API_URL ?? '').replace(/\/$/, '');
  // URL pública do web app: o app nativo usa para montar links de convite
  // (dentro do app a origem é https://localhost). Opcional.
  const webUrl = (env.STAGING_PELADA_WEB_URL ?? env.PELADA_WEB_URL ?? '').trim().replace(/\/$/, '');
  const keycloakUrl = (env.STAGING_KEYCLOAK_URL ?? env.KEYCLOAK_URL ?? '').replace(/\/$/, '');
  const realm = env.KEYCLOAK_REALM ?? 'pelada';
  const clientId = env.KEYCLOAK_CLIENT_ID ?? 'pelada-web';
  const missing = [];
  if (!apiUrl) {
    missing.push('STAGING_PELADA_API_URL ou PELADA_API_URL');
  }
  if (!keycloakUrl) {
    missing.push('STAGING_KEYCLOAK_URL ou KEYCLOAK_URL');
  }
  if (missing.length > 0) {
    throw new Error(`Variáveis obrigatórias ausentes: ${missing.join(', ')}`);
  }
  // Apoio voluntário via Pix (opcional): sem as três variáveis, a tela "Apoie o VamoPlay" fica escondida.
  const apoio = {
    pixKey: (env.PELADA_APOIO_PIX_KEY ?? '').trim(),
    pixName: (env.PELADA_APOIO_PIX_NAME ?? '').trim(),
    pixCity: (env.PELADA_APOIO_PIX_CITY ?? '').trim(),
  };
  // Issue #283 — "Entrar com Apple" só com o provedor `apple` configurado no Keycloak.
  const loginProviders = { apple: ['1', 'true', 'sim'].includes((env.PELADA_LOGIN_APPLE ?? '').trim().toLowerCase()) };
  return { apiUrl, webUrl, keycloakUrl, realm, clientId, apoio, loginProviders, production: true };
}

export function buildStagingWebEnvironmentSource(opts) {
  const apiUrl = opts.apiUrl.replace(/\\/g, '\\\\').replace(/'/g, "\\'");
  const keycloakUrl = opts.keycloakUrl.replace(/\\/g, '\\\\').replace(/'/g, "\\'");
  const realm = opts.realm.replace(/'/g, "\\'");
  const clientId = opts.clientId.replace(/'/g, "\\'");
  const esc = (v) => String(v ?? '').replace(/\\/g, '\\\\').replace(/'/g, "\\'");
  const apoio = opts.apoio ?? {};
  return `/** Gerado por scripts/prepare-staging-web-env.mjs — não editar. */
export const environment = {
  production: ${Boolean(opts.production)},
  apiUrl: '${apiUrl}',
  webUrl: '${esc(opts.webUrl)}',
  keycloak: {
    url: '${keycloakUrl}',
    realm: '${realm}',
    clientId: '${clientId}',
  },
  apoio: {
    pixKey: '${esc(apoio.pixKey)}',
    pixName: '${esc(apoio.pixName)}',
    pixCity: '${esc(apoio.pixCity)}',
  },
  loginProviders: { apple: ${opts.loginProviders?.apple === true} },
};
`;
}
