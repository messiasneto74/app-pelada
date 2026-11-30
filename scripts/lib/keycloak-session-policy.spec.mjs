import { describe, expect, it, vi } from 'vitest';
import {
  ensureLongSessions,
  hasLongSessionPolicy,
  LONG_SESSION_POLICY,
  OFFLINE_IDLE_SECONDS,
} from './keycloak-session-policy.mjs';

const json = (body, status = 200) => ({ ok: status < 300, status, json: async () => body });

describe('keycloak-session-policy (issue #267 — login não expira)', () => {
  it('reconhece o realm já configurado', () => {
    expect(hasLongSessionPolicy({ offlineSessionIdleTimeout: OFFLINE_IDLE_SECONDS, offlineSessionMaxLifespanEnabled: false })).toBe(true);
    expect(hasLongSessionPolicy({ offlineSessionIdleTimeout: 2_592_000, offlineSessionMaxLifespanEnabled: false })).toBe(false);
    expect(hasLongSessionPolicy({ offlineSessionIdleTimeout: OFFLINE_IDLE_SECONDS, offlineSessionMaxLifespanEnabled: true })).toBe(false);
    expect(hasLongSessionPolicy(undefined)).toBe(false);
  });

  it('grava a política quando o realm está no padrão (30 dias)', async () => {
    const fetchFn = vi
      .fn()
      .mockResolvedValueOnce(json({ offlineSessionIdleTimeout: 2_592_000 }))
      .mockResolvedValueOnce(json({}, 204));
    const r = await ensureLongSessions({ fetchFn, baseUrl: 'http://kc', realm: 'pelada', token: 't' });
    expect(r).toEqual({ changed: true });
    const [url, init] = fetchFn.mock.calls[1];
    expect(url).toBe('http://kc/admin/realms/pelada');
    expect(init.method).toBe('PUT');
    expect(JSON.parse(init.body)).toEqual(LONG_SESSION_POLICY);
  });

  it('não regrava quando já está configurado', async () => {
    const fetchFn = vi.fn().mockResolvedValueOnce(json(LONG_SESSION_POLICY));
    expect(await ensureLongSessions({ fetchFn, baseUrl: 'http://kc', realm: 'pelada', token: 't' })).toEqual({ changed: false });
    expect(fetchFn).toHaveBeenCalledTimes(1);
  });

  it('erros do Keycloak viram mensagem clara', async () => {
    await expect(
      ensureLongSessions({ fetchFn: vi.fn().mockResolvedValueOnce(json({}, 403)), baseUrl: 'http://kc', realm: 'pelada', token: 't' }),
    ).rejects.toThrow('Falha ao ler o realm pelada: HTTP 403');
    const fetchFn = vi.fn().mockResolvedValueOnce(json({})).mockResolvedValueOnce(json({}, 500));
    await expect(ensureLongSessions({ fetchFn, baseUrl: 'http://kc', realm: 'pelada', token: 't' })).rejects.toThrow(
      'Falha ao gravar a sessão longa no realm pelada: HTTP 500',
    );
  });
});
