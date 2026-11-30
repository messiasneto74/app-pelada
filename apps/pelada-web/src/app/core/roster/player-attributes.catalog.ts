/**
 * Atributos avaliados quando a pelada pontua por atributos (nota e atributos
 * são excludentes — pedido do Messias). O organizador escolhe a lista nas
 * regras; estas sugestões orientam a escolha para não começar em branco.
 */

export type PlayerAttributeDef = { key: string; label: string };

/** Lista padrão — já vem marcada quando o adm escolhe "Atributos". */
export const DEFAULT_ATTRIBUTE_LABELS: readonly string[] = [
  'Técnica',
  'Força',
  'Chute',
  'Passe',
  'Defesa',
  'Velocidade',
];

/** Sugestões extras mostradas como atalho nas regras. */
export const SUGGESTED_ATTRIBUTE_LABELS: readonly string[] = [
  ...DEFAULT_ATTRIBUTE_LABELS,
  'Drible',
  'Finalização',
  'Marcação',
  'Resistência',
  'Posicionamento',
  'Cabeceio',
  'Visão de jogo',
  'Raça',
];

export const MAX_ATTRIBUTES = 10;
/** Chaves usadas pela API para pontuação legada — não podem virar atributo. */
const RESERVED_ATTRIBUTE_KEYS = new Set(['score', 'attributescore', 'attribute-score']);
export const MAX_ATTRIBUTE_LABEL_LENGTH = 24;

/** Chave estável do atributo (ex.: "Técnica" → "tecnica", "Visão de jogo" → "visao-de-jogo"). */
export function attributeKey(label: string): string {
  return label
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

/** Limpa, remove duplicados (pela chave) e corta no máximo. */
export function normalizeAttributeLabels(labels: readonly unknown[]): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const raw of labels) {
    if (typeof raw !== 'string') continue;
    const label = raw.trim().replace(/\s+/g, ' ').slice(0, MAX_ATTRIBUTE_LABEL_LENGTH);
    const key = attributeKey(label);
    if (!key || key.length > 40 || seen.has(key) || RESERVED_ATTRIBUTE_KEYS.has(key)) continue;
    seen.add(key);
    out.push(label);
    if (out.length >= MAX_ATTRIBUTES) break;
  }
  return out;
}

/** Lista configurada → definições; vazia cai no padrão. */
export function attributeDefsFromLabels(labels: readonly string[]): PlayerAttributeDef[] {
  const normalized = normalizeAttributeLabels(labels);
  const source = normalized.length ? normalized : [...DEFAULT_ATTRIBUTE_LABELS];
  return source.map((label) => ({ key: attributeKey(label), label }));
}

export function hasAttributeLabel(labels: readonly string[], label: string): boolean {
  const key = attributeKey(label);
  return labels.some((l) => attributeKey(l) === key);
}

/** Liga/desliga um atributo na lista (respeitando o máximo). */
export function toggleAttributeLabel(labels: readonly string[], label: string): string[] {
  if (hasAttributeLabel(labels, label)) {
    const key = attributeKey(label);
    return labels.filter((l) => attributeKey(l) !== key);
  }
  return normalizeAttributeLabels([...labels, label]);
}

/** Sugestões que ainda não estão na lista. */
export function remainingAttributeSuggestions(labels: readonly string[]): string[] {
  return SUGGESTED_ATTRIBUTE_LABELS.filter((s) => !hasAttributeLabel(labels, s));
}
