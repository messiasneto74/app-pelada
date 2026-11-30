import { readTieBreakRule } from '../match/tie-break.logic';
import { parseTagsText } from '../roster/player-profile-edit.logic';
import { normalizeAttributeLabels } from '../roster/player-attributes.catalog';
import type { PeladaRulesFormValues } from './pelada-rules.model';
import {
  DEFAULT_PELADA_RULES,
  toDrawWeights,
  toGoalkeeperMode,
} from './pelada-rules.model';

export type PeladaRulesApiDto = {
  peladaId: string;
  playersPerTeam: number;
  teamCount: number;
  modality: string;
  goalkeeperMode: string;
  fixedListOnly: boolean;
  /** Issue #234 */
  presenceMode?: string;
  allowPlayerSelfEdit?: boolean;
  drawWeights: Record<string, unknown>;
  extra: Record<string, unknown>;
};

export function peladaRulesFromApi(dto: PeladaRulesApiDto): PeladaRulesFormValues {
  const extra = dto.extra ?? {};
  const draw = dto.drawWeights ?? {};
  const gkMode = dto.goalkeeperMode;
  return {
    unpaidPolicy: extra['unpaidPolicy'] === 'BLOCK' ? 'BLOCK' : 'CHARGE',
    presenceMode:
      dto.presenceMode === 'SELF_CONFIRM' || dto.presenceMode === 'NAME_LIST'
        ? dto.presenceMode
        : 'ORGANIZER_CLOSES',
    waitlistSlots:
      typeof extra['waitlistSlots'] === 'number' &&
      Number.isFinite(extra['waitlistSlots']) &&
      (extra['waitlistSlots'] as number) > 0
        ? Math.floor(extra['waitlistSlots'] as number)
        : 0,
    tieBreak: readTieBreakRule(extra['tieBreak']),
    playersPerTeam: dto.playersPerTeam,
    teamCount: dto.teamCount,
    modality: (dto.modality as PeladaRulesFormValues['modality']) ?? 'campo',
    goalkeeperPerTeam: gkMode === 'FIXED_PER_TEAM',
    fixedGoalkeeper: gkMode === 'FIXED_GLOBAL',
    fixedGkRotation:
      (extra['fixedGkRotation'] as PeladaRulesFormValues['fixedGkRotation']) ??
      DEFAULT_PELADA_RULES.fixedGkRotation,
    fixedListOnly: dto.fixedListOnly,
    allowPlayerSelfEdit: dto.allowPlayerSelfEdit === true,
    paymentModel:
      (extra['paymentModel'] as PeladaRulesFormValues['paymentModel']) ??
      DEFAULT_PELADA_RULES.paymentModel,
    drawMode:
      (draw['mode'] as PeladaRulesFormValues['drawMode']) ??
      DEFAULT_PELADA_RULES.drawMode,
    drawUseRating: draw['useRating'] !== false,
    drawUseAttributes: draw['useAttributes'] !== false,
    drawUseStyleTags: draw['useStyleTags'] !== false,
    drawAttributes: readDrawAttributes(extra['drawAttributes']),
    summaryTemplate:
      typeof extra['summaryTemplate'] === 'string'
        ? (extra['summaryTemplate'] as string)
        : DEFAULT_PELADA_RULES.summaryTemplate,
    customStyleTagsText: Array.isArray(extra['customStyleTags'])
      ? (extra['customStyleTags'] as unknown[])
          .filter((t): t is string => typeof t === 'string')
          .join(', ')
      : DEFAULT_PELADA_RULES.customStyleTagsText,
    autoPromoteAfterPresences:
      typeof extra['autoPromoteAfterPresences'] === 'number' &&
      Number.isFinite(extra['autoPromoteAfterPresences']) &&
      (extra['autoPromoteAfterPresences'] as number) >= 0
        ? Math.floor(extra['autoPromoteAfterPresences'] as number)
        : DEFAULT_PELADA_RULES.autoPromoteAfterPresences,
    feeCents:
      typeof extra['feeCents'] === 'number' &&
      Number.isFinite(extra['feeCents']) &&
      (extra['feeCents'] as number) >= 0
        ? Math.floor(extra['feeCents'] as number)
        : DEFAULT_PELADA_RULES.feeCents,
    roundMinutes:
      typeof extra['roundMinutes'] === 'number' &&
      Number.isFinite(extra['roundMinutes']) &&
      (extra['roundMinutes'] as number) >= 1 &&
      (extra['roundMinutes'] as number) <= 120
        ? Math.floor(extra['roundMinutes'] as number)
        : DEFAULT_PELADA_RULES.roundMinutes,
    autoFillQueueOnCapacityIncrease: extra['autoFillQueueOnCapacityIncrease'] === true,
  };
}

export function peladaRulesToPatchBody(
  values: PeladaRulesFormValues,
): Record<string, unknown> {
  return {
    presenceMode: values.presenceMode,
    playersPerTeam: values.playersPerTeam,
    teamCount: values.teamCount,
    modality: values.modality,
    goalkeeperMode: toGoalkeeperMode(values),
    fixedListOnly: values.fixedListOnly,
    allowPlayerSelfEdit: values.allowPlayerSelfEdit,
    drawWeights: toDrawWeights(values),
    extra: {
      paymentModel: values.paymentModel,
      unpaidPolicy: values.unpaidPolicy,
      fixedGkRotation: values.fixedGkRotation,
      goalkeeperPerTeam: values.goalkeeperPerTeam,
      fixedGoalkeeper: values.fixedGoalkeeper,
      summaryTemplate: values.summaryTemplate,
      customStyleTags: parseTagsText(values.customStyleTagsText),
      autoPromoteAfterPresences: values.autoPromoteAfterPresences,
      feeCents: values.feeCents,
      roundMinutes: values.roundMinutes,
      autoFillQueueOnCapacityIncrease: values.autoFillQueueOnCapacityIncrease,
      waitlistSlots: values.waitlistSlots,
      drawAttributes: normalizeAttributeLabels(values.drawAttributes ?? []),
      ...(values.tieBreak ? { tieBreak: values.tieBreak } : {}),
    },
  };
}

/** `extra.drawAttributes` → lista de atributos; ausente/vazio usa o padrão. */
function readDrawAttributes(raw: unknown): string[] {
  const list = Array.isArray(raw) ? normalizeAttributeLabels(raw) : [];
  return list.length ? list : [...DEFAULT_PELADA_RULES.drawAttributes];
}
