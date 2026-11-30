import { apoioPixConfig } from './apoio.config';

describe('apoioPixConfig', () => {
  const env = { apoio: { pixKey: 'eu@x.com', pixName: 'Resenha', pixCity: 'Recife' } };

  it('devolve a config na web quando a chave está configurada', () => {
    expect(apoioPixConfig(env, () => false)).toEqual({ key: 'eu@x.com', name: 'Resenha', city: 'Recife' });
  });

  it('esconde no app de loja (Capacitor)', () => {
    expect(apoioPixConfig(env, () => true)).toBeNull();
  });

  it('esconde quando o deploy não configurou a chave', () => {
    expect(apoioPixConfig({}, () => false)).toBeNull();
    expect(apoioPixConfig({ apoio: { pixKey: '', pixName: 'A', pixCity: 'B' } }, () => false)).toBeNull();
  });
});
