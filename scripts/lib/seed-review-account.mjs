/**
 * Issue #284 — conta de demonstração para os revisores da Google Play e da
 * App Store: login com e-mail e senha, telefone preenchido, uma pelada já
 * montada (elenco, partida marcada e presença) para o revisor navegar.
 */
import { randomBytes } from 'node:crypto';
import { passwordGrantToken, registerUser, requestJson } from './seed-test-users.mjs';

export const REVIEW_PLAYERS = [
  ['Carlos Goleiro', true], ['André Lima', false], ['Bruno Costa', false], ['Diego Rocha', false],
  ['Eduardo Melo', false], ['Felipe Nunes', false], ['Gustavo Reis', false], ['Henrique Paz', false],
  ['Igor Santos', false], ['João Pedro', false], ['Leandro Dias', false], ['Marcos Vidal', true],
];

/** Senha forte e legível (o revisor digita): letras, números e símbolo. */
export function reviewPassword(bytes = randomBytes(9)) {
  return `Revisao-${Buffer.from(bytes).toString('base64url')}9!`;
}

/** Próxima data do dia da semana (0=domingo) às 20h, a partir de `from`. */
export function nextWeekdayAt20(weekday, from = new Date()) {
  const d = new Date(from);
  d.setHours(20, 0, 0, 0);
  const delta = (weekday - d.getDay() + 7) % 7 || 7;
  d.setDate(d.getDate() + delta);
  return d.toISOString();
}

export async function seedReviewAccount(deps) {
  const {
    apiUrl,
    tokenUrl,
    clientId,
    email,
    phone,
    password = reviewPassword(),
    name = 'Revisor Lojas',
    fetchFn = globalThis.fetch,
    log = console.log,
    now = new Date(),
  } = deps;
  if (!email || !phone) {
    throw new Error('Informe o e-mail e o telefone da conta de revisão.');
  }

  await registerUser(fetchFn, apiUrl, { email, password, name }, log);
  const token = await passwordGrantToken(fetchFn, tokenUrl, clientId, email, password);
  log(`  login ok: ${email}`);
  await requestJson(fetchFn, `${apiUrl}/me`, { method: 'PATCH', token, body: JSON.stringify({ phone }) });

  const mine = await requestJson(fetchFn, `${apiUrl}/me/peladas`, { token });
  if (Array.isArray(mine) && mine.length > 0) {
    log('  a conta já tem pelada: nada a criar.');
    return { email, password, peladaId: mine[0].id, created: false };
  }

  const pelada = await requestJson(fetchFn, `${apiUrl}/peladas`, {
    method: 'POST',
    token,
    body: JSON.stringify({ name: 'Pelada de Demonstração', defaultWeekday: 4, defaultLocation: 'Quadra Central' }),
  });
  log(`  pelada criada: ${pelada.id}`);

  const players = [];
  for (const [displayName, isGoalkeeper] of REVIEW_PLAYERS) {
    const p = await requestJson(fetchFn, `${apiUrl}/peladas/${pelada.id}/players`, {
      method: 'POST',
      token,
      body: JSON.stringify({ displayName, isGoalkeeper, rating: 5 + (players.length % 5), isFixedList: true }),
    });
    players.push(p);
  }
  log(`  ${players.length} jogadores no elenco`);

  const match = await requestJson(fetchFn, `${apiUrl}/peladas/${pelada.id}/matches`, {
    method: 'POST',
    token,
    body: JSON.stringify({
      scheduledAt: nextWeekdayAt20(4, now),
      location: 'Quadra Central',
      notes: 'Partida de demonstração',
      presenceMode: 'ORGANIZER_CLOSES',
    }),
  });
  for (const p of players.slice(0, 10)) {
    await requestJson(fetchFn, `${apiUrl}/peladas/${pelada.id}/matches/${match.id}/attendance/${p.id}`, {
      method: 'PATCH',
      token,
      body: JSON.stringify({ status: 'CONFIRMED' }),
    });
  }
  log('  partida marcada com 10 confirmados');
  return { email, password, peladaId: pelada.id, created: true };
}
