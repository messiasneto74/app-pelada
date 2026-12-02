export const environment = {
  production: true,
  apiUrl: 'https://api.example.com',
  /** URL pública do web app (links de convite gerados dentro do app nativo) — PELADA_WEB_URL no build. */
  webUrl: '',
  keycloak: {
    url: 'https://auth.example.com',
    realm: 'pelada',
    clientId: 'pelada-web',
  },
  /** Apoio voluntário via Pix — preenchido no build (PELADA_APOIO_PIX_*); vazio esconde a tela. */
  apoio: { pixKey: '', pixName: '', pixCity: '' },
  /** Issue #283 — "Entrar com Apple" só aparece com o provedor Apple configurado no Keycloak (PELADA_LOGIN_APPLE=1). */
  loginProviders: { apple: false },
};
