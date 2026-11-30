import type { PeladaPlayerProfileDto } from './pelada-player-profile-api.model';
import type { PlayerPaymentPlan } from './pelada-player-profile-api.model';
import type { PlayerAttributeDef } from './player-attributes.catalog';
import { PLAYER_PROFILE_ATTRIBUTES } from './player-profile.logic';

export type PlayerProfileEditForm = {
  rating: number;
  tagsText: string;
  paymentPlan: PlayerPaymentPlan;
  /** Chave do atributo (ex.: `tecnica`, `visao-de-jogo`) → 1–10. */
  attributes: Record<string, number>;
};

export type PatchPlayerProfileBody = {
  rating?: number;
  tags?: string[];
  paymentPlan?: PlayerPaymentPlan;
  attributes?: Record<string, number>;
};

export function editProfileButtonLabel(isOrganizador: boolean): string {
  return isOrganizador ? 'Editar perfil (adm)' : 'Editar meu perfil';
}

export function profileToEditForm(
  profile: PeladaPlayerProfileDto,
  attributeDefs: readonly PlayerAttributeDef[] = PLAYER_PROFILE_ATTRIBUTES,
): PlayerProfileEditForm {
  const attributes: Record<string, number> = {};
  for (const { key } of attributeDefs) {
    attributes[key] = clampAttribute(profile.attributes[key]);
  }
  return {
    rating: clampRating(profile.rating ?? 5),
    tagsText: profile.tags.join(', '),
    paymentPlan: profile.paymentPlan ?? 'PER_MATCH',
    attributes,
  };
}

export function parseTagsText(text: string): string[] {
  return text
    .split(',')
    .map((t) => t.trim())
    .filter((t) => t.length > 0);
}

export type BuildPatchFromFormOptions = {
  /** Só envia `tags` no PATCH quando o usuário alterou o campo (evita truncar elenco existente). */
  includeTags?: boolean;
  /** Nota XOR atributos: manda só o que a pelada usa. Ausente = manda os dois. */
  scoringMode?: 'rating' | 'attributes';
};

export function buildPatchFromForm(
  form: PlayerProfileEditForm,
  isOrganizador: boolean,
  options: BuildPatchFromFormOptions = {},
): PatchPlayerProfileBody {
  const base: PatchPlayerProfileBody = {};
  if (options.scoringMode !== 'attributes') {
    base.rating = clampRating(form.rating);
  }
  if (options.scoringMode !== 'rating') {
    base.attributes = Object.fromEntries(
      Object.entries(form.attributes).map(([k, v]) => [k, clampAttribute(v)]),
    );
  }
  if (options.includeTags) {
    base.tags = parseTagsText(form.tagsText);
  }
  if (isOrganizador) {
    base.paymentPlan = form.paymentPlan;
  }
  return base;
}

export function clampRating(value: number): number {
  if (typeof value !== 'number' || Number.isNaN(value)) {
    return 5;
  }
  return Math.min(10, Math.max(1, Math.round(value)));
}

export function clampAttribute(value: number | undefined): number {
  if (typeof value !== 'number' || Number.isNaN(value)) {
    return 5;
  }
  return Math.min(10, Math.max(1, Math.round(value)));
}
