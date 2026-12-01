import { describe, expect, it, vi } from 'vitest';
import { nextWeekdayAt20, REVIEW_PLAYERS, reviewPassword, seedReviewAccount } from './seed-review-account.mjs';

function fakeApi({ existing = [] } = {}) {
  const calls = [];
  let n = 0;
  const fetchFn = vi.fn(async (url, init = {}) => {
    calls.push({ url, method: init.method ?? 'GET', body: init.body });
    const json = (status, body) => ({ ok: status < 400, status, text: async () => (body === undefined ? '' : JSON.stringify(body)), json: async () => body });
    if (url.endsWith('/token')) return json(200, { access_token: 'tok' });
    if (url.endsWith('/register')) return json(201, {});
    if (url.endsWith('/me/peladas')) return json(200, existing);
    if (url.endsWith('/me')) return json(200, {});
    if (url.endsWith('/peladas')) return json(201, { id: 'pel1' });
    if (url.endsWith('/players')) return json(201, { id: `pl${++n}` });
    if (url.endsWith('/matches')) return json(201, { id: 'm1' });
    return json(200, {});
  });
  return { fetchFn, calls };
}

const base = { apiUrl: 'http://api', tokenUrl: 'http://kc/token', clientId: 'pelada-web', email: 'rev@x.y', phone: '62999990000', log: () => {} };

describe('seedReviewAccount (#284)', () => {
  it('cadastra, entra, grava telefone e monta pelada, elenco, partida e presença', async () => {
    const { fetchFn, calls } = fakeApi();
    const r = await seedReviewAccount({ ...base, password: 'Senha-Forte9!', fetchFn, now: new Date('2026-12-01T12:00:00') });
    expect(r).toEqual({ email: 'rev@x.y', password: 'Senha-Forte9!', peladaId: 'pel1', created: true });
    expect(calls.find((c) => c.url === 'http://api/me').body).toBe(JSON.stringify({ phone: '62999990000' }));
    expect(calls.filter((c) => c.url.endsWith('/players'))).toHaveLength(REVIEW_PLAYERS.length);
    const match = JSON.parse(calls.find((c) => c.url.endsWith('/matches')).body);
    expect(match.presenceMode).toBe('ORGANIZER_CLOSES');
    expect(calls.filter((c) => c.url.includes('/attendance/'))).toHaveLength(10);
  });

  it('rodar de novo não duplica a pelada', async () => {
    const { fetchFn, calls } = fakeApi({ existing: [{ id: 'old' }] });
    const r = await seedReviewAccount({ ...base, fetchFn });
    expect(r).toMatchObject({ peladaId: 'old', created: false });
    expect(r.password).toMatch(/^Revisao-.+9!$/);
    expect(calls.some((c) => c.url.endsWith('/peladas') && c.method === 'POST')).toBe(false);
  });

  it('sem e-mail ou telefone é erro', async () => {
    await expect(seedReviewAccount({ ...base, email: '' })).rejects.toThrow(/e-mail e o telefone/);
  });
});

describe('helpers (#284)', () => {
  it('reviewPassword tem letras, número e símbolo', () => {
    expect(reviewPassword(Buffer.alloc(9, 1))).toBe('Revisao-AQEBAQEBAQEB9!');
  });

  it('nextWeekdayAt20 pega a próxima quinta às 20h (nunca hoje)', () => {
    const thu = new Date(nextWeekdayAt20(4, new Date('2026-12-01T12:00:00')));
    expect(thu.getDay()).toBe(4);
    expect(thu.getHours()).toBe(20);
    const fromThu = new Date(nextWeekdayAt20(4, new Date('2026-12-03T10:00:00')));
    expect(fromThu.getDate()).toBe(10);
  });
});
