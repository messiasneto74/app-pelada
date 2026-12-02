/** Alinhado a .env.example na raiz do monorepo — ver docs/ambiente-dev-auth.md */
export const environment = {
  production: false,
  apiUrl: 'http://localhost:3000',
  webUrl: 'http://localhost:4200',
  keycloak: {
    url: 'http://localhost:8080',
    realm: 'pelada',
    clientId: 'pelada-web',
  },
  /** Pix fictício de apoio só para dev/E2E (tela "Apoie o VamoPlay"); produção usa PELADA_APOIO_PIX_*. */
  apoio: { pixKey: 'apoio@pelada.local', pixName: 'Resenha Dev', pixCity: 'Recife' },
  /** Issue #283 — mostra "Entrar com Apple" no dev (precisa do provedor `apple` no Keycloak local para concluir). */
  loginProviders: { apple: true },
};
