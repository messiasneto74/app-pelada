import { describe, expect, it, vi } from 'vitest';
import { APPLE_PROVIDER_VERSION, downloadAppleProvider, pickJarAsset } from './keycloak-apple-provider.mjs';

const release = {
  tag_name: '1.14.0',
  assets: [
    { name: 'apple-identity-provider-1.14.0-sources.jar', browser_download_url: 'https://x/s.jar' },
    { name: 'apple-identity-provider-1.14.0.jar', browser_download_url: 'https://x/main.jar' },
  ],
};

describe('pickJarAsset (#283)', () => {
  it('pega o .jar principal e ignora sources/javadoc', () => {
    expect(pickJarAsset(release)).toEqual({ name: 'apple-identity-provider-1.14.0.jar', url: 'https://x/main.jar' });
  });

  it('release sem .jar é erro', () => {
    expect(() => pickJarAsset({ tag_name: '9', assets: [{ name: 'notes.txt' }] })).toThrow(/sem \.jar/);
    expect(() => pickJarAsset(null)).toThrow(/sem \.jar/);
  });
});

describe('downloadAppleProvider (#283)', () => {
  it('busca a release da versão padrão e grava o jar na pasta', async () => {
    const fetchFn = vi.fn(async (url) =>
      url.includes('api.github.com')
        ? { ok: true, json: async () => release }
        : { ok: true, arrayBuffer: async () => new Uint8Array([1, 2]).buffer },
    );
    const writeFile = vi.fn(async () => {});
    const target = await downloadAppleProvider({ dir: '/p/', fetchFn, writeFile, log: () => {} });
    expect(fetchFn.mock.calls[0][0]).toContain(`/releases/tags/${APPLE_PROVIDER_VERSION}`);
    expect(target).toBe('/p/apple-identity-provider-1.14.0.jar');
    expect(writeFile).toHaveBeenCalledWith(target, expect.any(Buffer));
  });

  it('erro do GitHub ou do download vira mensagem clara', async () => {
    await expect(
      downloadAppleProvider({ dir: '/p', version: '0.0.0', fetchFn: async () => ({ ok: false, status: 404 }), writeFile: vi.fn() }),
    ).rejects.toThrow(/404 para a release 0.0.0/);
    const fetchFn = vi.fn(async (url) =>
      url.includes('api.github.com') ? { ok: true, json: async () => release } : { ok: false, status: 500 },
    );
    await expect(downloadAppleProvider({ dir: '/p', fetchFn, writeFile: vi.fn() })).rejects.toThrow(/Falha ao baixar/);
  });
});
