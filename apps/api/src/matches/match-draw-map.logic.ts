import type { GoalkeeperMode } from '@prisma/client';
import type { DrawGoalkeeperMode, DrawWeightInput } from '@pelada/core';

/** Prisma → motor CORE-1 (`drawTeams`). */
export function mapGoalkeeperMode(mode: GoalkeeperMode): DrawGoalkeeperMode {
  if (mode === 'FIXED_PER_TEAM') {
    return 'ONE_PER_TEAM';
  }
  // ROTATING e FIXED_GLOBAL: sem exigir GK dedicado por time no sorteio.
  return 'FIXED_OFF_LINE';
}

/**
 * Converte `drawWeights` persistidos (flags 3.2 ou pesos numéricos legados) → `DrawWeightInput`.
 */
export function parseDrawWeights(
  json: Record<string, unknown>,
): DrawWeightInput | undefined {
  const w = json;
  const ratingNum = typeof w['rating'] === 'number' ? w['rating'] : undefined;
  const attributeNum =
    typeof w['attribute'] === 'number' ? w['attribute'] : undefined;
  const tags =
    typeof w['tags'] === 'object' && w['tags'] && !Array.isArray(w['tags'])
      ? (w['tags'] as Record<string, number>)
      : undefined;
  const position =
    typeof w['position'] === 'object' && w['position'] && !Array.isArray(w['position'])
      ? (w['position'] as Record<string, number>)
      : undefined;

  // Nota e atributos são excludentes: atributos só valem com a nota desligada
  // (mesma regra da tela de regras). Evita somar os dois em regras antigas.
  const useAttributes = w['useAttributes'] === true && w['useRating'] === false;
  const useRating = !useAttributes && w['useRating'] !== false;
  const useStyleTags = w['useStyleTags'] === true;

  const rating = ratingNum ?? (useRating ? 1 : 0);
  const attribute = attributeNum ?? (useAttributes ? 1 : 0);

  const out: DrawWeightInput = { rating, attribute };
  if (tags && Object.keys(tags).length) {
    out.tags = tags;
  } else if (useStyleTags) {
    out.tags = { default: 1 };
  }
  if (position && Object.keys(position).length) {
    out.position = position;
  }

  if (
    rating === 0 &&
    attribute === 0 &&
    !out.tags &&
    !out.position
  ) {
    return { rating: 0, attribute: 0 };
  }
  return out;
}

/** Atributos padrão quando a pelada não configurou `extra.drawAttributes`. */
export const DEFAULT_DRAW_ATTRIBUTE_KEYS = [
  'tecnica',
  'forca',
  'chute',
  'passe',
  'defesa',
  'velocidade',
] as const;

/** Mesma chave da web: "Visão de jogo" → "visao-de-jogo". */
export function attributeKeyFromLabel(label: string): string {
  return label
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

/** `extra.drawAttributes` (rótulos) → chaves; vazio usa o padrão. */
export function drawAttributeKeys(extra: Record<string, unknown>): string[] {
  const raw = extra['drawAttributes'];
  const keys = Array.isArray(raw)
    ? [
        ...new Set(
          raw
            .filter((l): l is string => typeof l === 'string')
            .map(attributeKeyFromLabel)
            .filter((k) => k.length > 0),
        ),
      ]
    : [];
  return keys.length ? keys : [...DEFAULT_DRAW_ATTRIBUTE_KEYS];
}

/**
 * Pontuação 0–10 por atributos: `score`/`attributeScore` explícitos (legado)
 * ou média dos atributos configurados (não avaliado conta 5, igual à tela).
 */
export function computeAttributeScore(
  attrs: Record<string, unknown>,
  keys: readonly string[],
): number | undefined {
  for (const legacy of ['score', 'attributeScore']) {
    const v = attrs[legacy];
    if (typeof v === 'number' && !Number.isNaN(v)) {
      return Math.max(0, Math.min(10, v));
    }
  }
  if (!keys.length) {
    return undefined;
  }
  let sum = 0;
  for (const key of keys) {
    const v = attrs[key];
    sum += typeof v === 'number' && v >= 1 && v <= 10 ? v : 5;
  }
  return Math.round((sum / keys.length) * 10) / 10;
}
