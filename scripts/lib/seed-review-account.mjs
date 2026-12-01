/**
 * Issue #284 — conta de demonstração para os revisores da Google Play e da
 * App Store: login com e-mail e senha, telefone preenchido, uma pelada já
 * montada (elenco, partida marcada e presença) para o revisor navegar.
 */
import { randomBytes } from 'node:crypto';
import { passwordGrantToken, registerUser, requestJson } from './seed-test-users.mjs';

export const DEMO_PELADA_NAME = 'Pelada de Demonstração';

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
    password,
    name = 'Revisor Lojas',
    fetchFn = globalThis.fetch,
    log = console.log,
    now = new Date(),
  } = deps;
  if (!email || !phone) {
    throw new Error('Informe o e-mail e o telefone da conta de revisão.');
  }
  // A senha precisa ser a mesma em todas as rodadas: com a conta já criada,
  // o cadastro é pulado e só a senha original entra.
  if (!password) {
    throw new Error(
      `Defina REVIEW_PASSWORD (guarde num cofre e use a mesma nas próximas rodadas). Sugestão: ${reviewPassword()}`,
    );
  }

  await registerUser(fetchFn, apiUrl, { email, password, name }, log);
  let token;
  try {
    token = await passwordGrantToken(fetchFn, tokenUrl, clientId, email, password);
  } catch (err) {
    throw new Error(
      `Não deu para entrar como ${email}. Se a conta já existia, use a senha original em REVIEW_PASSWORD. (${err.message})`,
    );
  }
  log(`  login ok: ${email}`);
  await requestJson(fetchFn, `${apiUrl}/me`, { method: 'PATCH', token, body: JSON.stringify({ phone }) });

  // Cada etapa confere o que já existe e completa o que falta: se uma rodada
  // anterior parou no meio (rede, API fora), a próxima termina a demonstração.
  let created = false;
  const mine = await requestJson(fetchFn, `${apiUrl}/me/peladas`, { token });
  let pelada = (Array.isArray(mine) ? mine : []).find((p) => p.name === DEMO_PELADA_NAME);
  if (pelada) {
    log(`  pelada já existe: ${pelada.id}`);
  } else {
    pelada = await requestJson(fetchFn, `${apiUrl}/peladas`, {
      method: 'POST',
      token,
      body: JSON.stringify({ name: DEMO_PELADA_NAME, defaultWeekday: 4, defaultLocation: 'Quadra Central' }),
    });
    created = true;
    log(`  pelada criada: ${pelada.id}`);
  }
  const base = `${apiUrl}/peladas/${pelada.id}`;

  const roster = await requestJson(fetchFn, `${base}/players`, { token });
  const byName = new Map((roster?.players ?? []).map((p) => [p.displayName, p]));
  const players = [];
  for (const [i, [displayName, isGoalkeeper]] of REVIEW_PLAYERS.entries()) {
    let p = byName.get(displayName);
    if (!p) {
      p = await requestJson(fetchFn, `${base}/players`, {
        method: 'POST',
        token,
        // Sem isFixedList: a pelada nova tem fixedListOnly=false e a API recusa a combinação.
        body: JSON.stringify({ displayName, isGoalkeeper, rating: 5 + (i % 5) }),
      });
      created = true;
    }
    players.push(p);
  }
  log(`  ${players.length} jogadores no elenco`);

  const dashboard = await requestJson(fetchFn, `${base}/dashboard`, { token });
  let matchId = dashboard?.nextMatch?.id;
  if (!matchId) {
    const match = await requestJson(fetchFn, `${base}/matches`, {
      method: 'POST',
      token,
      body: JSON.stringify({
        scheduledAt: nextWeekdayAt20(4, now),
        location: 'Quadra Central',
        notes: 'Partida de demonstração',
        presenceMode: 'ORGANIZER_CLOSES',
      }),
    });
    matchId = match.id;
    created = true;
  }
  // Lista já fechada ou sorteada (o revisor seguiu o roteiro): a API recusa
  // mexer em presença, e a demonstração já está pronta. Fica como está.
  const attendance = await requestJson(fetchFn, `${base}/matches/${matchId}/attendance`, { token });
  if (attendance?.listClosed) {
    log('  partida com lista fechada: presença mantida como está');
  } else {
    const confirmed = new Set(
      (attendance?.entries ?? []).filter((e) => e.status === 'CONFIRMED').map((e) => e.playerId),
    );
    for (const p of players.slice(0, 10)) {
      if (confirmed.has(p.id)) continue;
      await requestJson(fetchFn, `${base}/matches/${matchId}/attendance/${p.id}`, {
        method: 'PATCH',
        token,
        body: JSON.stringify({ status: 'CONFIRMED' }),
      });
      created = true;
    }
  }
  log('  partida marcada com 10 confirmados');
  if (!created) log('  a demonstração já estava completa: nada a criar.');
  return { email, password, peladaId: pelada.id, created };
}
