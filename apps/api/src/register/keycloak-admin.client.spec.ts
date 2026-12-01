import { ServiceUnavailableException } from '@nestjs/common';
import type { ConfigService } from '@nestjs/config';
import {
  buildKeycloakAdminUrls,
  KeycloakAdminClient,
  splitDisplayName,
} from './keycloak-admin.client';

describe('buildKeycloakAdminUrls', () => {
  it('remove barra final e monta token/users', () => {
    expect(buildKeycloakAdminUrls('http://localhost:8080/', 'pelada')).toEqual({
      tokenUrl:
        'http://localhost:8080/realms/master/protocol/openid-connect/token',
      usersUrl: 'http://localhost:8080/admin/realms/pelada/users',
    });
  });

  it('encode realm com caracteres especiais', () => {
    expect(buildKeycloakAdminUrls('http://kc', 'a b').usersUrl).toBe(
      'http://kc/admin/realms/a%20b/users',
    );
  });
});

describe('splitDisplayName', () => {
  it('vazio usa defaults validados', () => {
    expect(splitDisplayName('')).toEqual({
      firstName: 'Jogador',
      lastName: 'Pelada',
    });
    expect(splitDisplayName('  ')).toEqual({
      firstName: 'Jogador',
      lastName: 'Pelada',
    });
  });

  it('só primeiro nome preenche sobrenome padrão', () => {
    expect(splitDisplayName('Ana')).toEqual({
      firstName: 'Ana',
      lastName: 'Pelada',
    });
  });

  it('nome completo', () => {
    expect(splitDisplayName('Ana Silva Costa')).toEqual({
      firstName: 'Ana',
      lastName: 'Silva Costa',
    });
  });
});

describe('KeycloakAdminClient.deleteUser (#280)', () => {
  const config = {
    get: (k: string) =>
      ({
        KEYCLOAK_URL: 'http://kc',
        KEYCLOAK_REALM: 'pelada',
        KEYCLOAK_ADMIN: 'admin',
        KEYCLOAK_ADMIN_PASSWORD: 'pw',
      })[k],
  } as unknown as ConfigService;
  const realFetch = global.fetch;

  afterEach(() => {
    global.fetch = realFetch;
  });

  function mockFetch(deleteStatus: number) {
    const fn = jest.fn().mockImplementation((url: string, init: RequestInit) => {
      if (url.endsWith('/token')) {
        return Promise.resolve(new Response(JSON.stringify({ access_token: 't' }), { status: 200 }));
      }
      expect(init.method).toBe('DELETE');
      expect(init.body).toBeUndefined();
      return Promise.resolve(new Response(null, { status: deleteStatus }));
    });
    global.fetch = fn as unknown as typeof fetch;
    return fn;
  }

  it('DELETE no usuário pelo sub', async () => {
    const fn = mockFetch(204);
    await new KeycloakAdminClient(config).deleteUser('abc');
    expect(fn).toHaveBeenLastCalledWith('http://kc/admin/realms/pelada/users/abc', expect.anything());
  });

  it('404 = já apagado, não é erro', async () => {
    mockFetch(404);
    await expect(new KeycloakAdminClient(config).deleteUser('abc')).resolves.toBeUndefined();
  });

  it('outro erro vira 503', async () => {
    mockFetch(500);
    await expect(new KeycloakAdminClient(config).deleteUser('abc')).rejects.toBeInstanceOf(
      ServiceUnavailableException,
    );
  });
});
