export const environment = {
  production: true,
  apiUrl: 'https://api.example.com',
  keycloak: {
    url: 'https://auth.example.com',
    realm: 'pelada',
    clientId: 'pelada-web',
  },
  /** Apoio voluntário via Pix — preenchido no build (PELADA_APOIO_PIX_*); vazio esconde a tela. */
  apoio: { pixKey: '', pixName: '', pixCity: '' },
};
