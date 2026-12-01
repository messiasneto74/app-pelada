import { describe, expect, it, vi } from 'vitest';
import { DEMO_PELADA_NAME, nextWeekdayAt20, REVIEW_PLAYERS, reviewPassword, seedReviewAccount } from './seed-review-account.mjs';

/** API falsa com estado: lembra pelada, elenco, partida e presença entre rodadas. */
function fakeApi({ existing = [], failOn } = {}) {
  const calls = [];
  const state = { peladas: [...existing], players: [], match: null, confirmed: new Set(), listClosed: false };
  const fetchFn = vi.fn(async (url, init = {}) => {
    const method = init.method ?? 'GET';
    calls.push({ url, method, body: init.body });
    const json = (status, body) => ({ ok: status < 400, status, text: async () => (body === undefined ? '' : JSON.stringify(body)), json: async () => body });
    if (failOn?.(url, method, state)) return json(503, { message: 'fora do ar' });
    if (url.endsWith('/token')) return json(200, { access_token: 'tok' });
    if (url.endsWith('/register')) return json(201, {});
    if (url.endsWith('/me/peladas')) return json(200, state.peladas);
    if (url.endsWith('/me')) return json(200, {});
    if (url.endsWith('/peladas')) {
      const p = { id: `pel${state.peladas.length + 1}`, name: JSON.parse(init.body).name };
      state.peladas.push(p);
      return json(201, p);
    }
    if (url.endsWith('/players') && method === 'GET') return json(200, { players: state.players });
    if (url.endsWith('/players')) {
      const p = { id: `pl${state.players.length + 1}`, displayName: JSON.parse(init.body).displayName };
      state.players.push(p);
      return json(201, p);
    }
    if (url.endsWith('/dashboard')) return json(200, { nextMatch: state.match });
    if (url.endsWith('/matches')) {
      state.match = { id: 'm1' };
      return json(201, state.match);
    }
    if (url.endsWith('/attendance')) {
      return json(200, { listClosed: state.listClosed, entries: [...state.confirmed].map((playerId) => ({ playerId, status: 'CONFIRMED' })) });
    }
    if (url.includes('/attendance/')) {
      if (state.listClosed) return json(400, { message: 'Lista fechada.' });
      state.confirmed.add(url.split('/').pop());
      return json(200, {});
    }
    return json(200, {});
  });
  return { fetchFn, calls, state };
}

const base = { password: 'Senha-Forte9!', apiUrl: 'http://api', tokenUrl: 'http://kc/token', clientId: 'pelada-web', email: 'rev@x.y', phone: '62999990000', log: () => {} };

describe('seedReviewAccount (#284)', () => {
  it('cadastra, entra, grava telefone e monta pelada, elenco, partida e presença', async () => {
    const { fetchFn, calls } = fakeApi();
    const r = await seedReviewAccount({ ...base, fetchFn, now: new Date('2026-12-01T12:00:00') });
    expect(r).toEqual({ email: 'rev@x.y', password: 'Senha-Forte9!', peladaId: 'pel1', created: true });
    expect(calls.find((c) => c.url === 'http://api/me').body).toBe(JSON.stringify({ phone: '62999990000' }));
    const players = calls.filter((c) => c.url.endsWith('/players') && c.method === 'POST');
    expect(players).toHaveLength(REVIEW_PLAYERS.length);
    expect(players.every((c) => !('isFixedList' in JSON.parse(c.body)))).toBe(true);
    const match = JSON.parse(calls.find((c) => c.url.endsWith('/matches')).body);
    expect(match.presenceMode).toBe('ORGANIZER_CLOSES');
    expect(calls.filter((c) => c.url.includes('/attendance/'))).toHaveLength(10);
  });

  it('rodar de novo não duplica nada', async () => {
    const { fetchFn, calls, state } = fakeApi();
    await seedReviewAccount({ ...base, fetchFn });
    calls.length = 0;
    const r = await seedReviewAccount({ ...base, fetchFn });
    expect(r).toMatchObject({ peladaId: 'pel1', created: false });
    expect(calls.some((c) => c.method === 'POST' && c.url.startsWith('http://api/') && !c.url.endsWith('/register'))).toBe(false);
    expect(state.players).toHaveLength(REVIEW_PLAYERS.length);
  });

  it('rodada que caiu depois de criar a pelada: a próxima completa elenco, partida e presença', async () => {
    let down = true;
    const { fetchFn, state } = fakeApi({
      // A API cai no 5º jogador da primeira rodada.
      failOn: (url, method, st) => down && method === 'POST' && url.endsWith('/players') && st.players.length === 4,
    });
    await expect(seedReviewAccount({ ...base, fetchFn })).rejects.toThrow();
    expect(state.peladas).toHaveLength(1);
    expect(state.players).toHaveLength(4);
    expect(state.match).toBeNull();

    down = false;
    const r = await seedReviewAccount({ ...base, fetchFn });
    expect(r).toMatchObject({ peladaId: 'pel1', created: true });
    expect(state.peladas).toHaveLength(1);
    expect(state.players.map((p) => p.displayName)).toEqual(REVIEW_PLAYERS.map(([n]) => n));
    expect(state.confirmed.size).toBe(10);
  });

  it('lista já fechada ou sorteada: rodar de novo não mexe na presença', async () => {
    const { fetchFn, calls, state } = fakeApi();
    await seedReviewAccount({ ...base, fetchFn });
    state.listClosed = true;
    calls.length = 0;
    const r = await seedReviewAccount({ ...base, fetchFn });
    expect(r).toMatchObject({ created: false });
    expect(calls.some((c) => c.method === 'PATCH' && c.url.includes('/attendance/'))).toBe(false);
  });

  it('conta que já participa de outra pelada ganha a de demonstração mesmo assim', async () => {
    const { fetchFn, state } = fakeApi({ existing: [{ id: 'outra', name: 'Pelada do Bairro' }] });
    const r = await seedReviewAccount({ ...base, fetchFn });
    expect(r).toMatchObject({ peladaId: 'pel2', created: true });
    expect(state.peladas.map((p) => p.name)).toEqual(['Pelada do Bairro', DEMO_PELADA_NAME]);
  });

  it('sem REVIEW_PASSWORD não cadastra nada e sugere uma senha', async () => {
    const { fetchFn } = fakeApi();
    await expect(seedReviewAccount({ ...base, password: '', fetchFn })).rejects.toThrow(/REVIEW_PASSWORD.*Sugestão: Revisao-/);
    expect(fetchFn).not.toHaveBeenCalled();
  });

  it('conta existente com outra senha: erro explica que precisa da senha original', async () => {
    const fetchFn = vi.fn(async (url) => {
      if (url.endsWith('/register')) return { ok: false, status: 409, text: async () => '{}' };
      return { ok: false, status: 401, text: async () => '{}' };
    });
    await expect(seedReviewAccount({ ...base, fetchFn })).rejects.toThrow(/senha original em REVIEW_PASSWORD/);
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
