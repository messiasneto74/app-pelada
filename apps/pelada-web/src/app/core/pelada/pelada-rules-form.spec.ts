import {
  DEFAULT_PELADA_RULES,
  mapPeladaRulesApiError,
  scoringModeFromFlags,
  scoringModeToFlags,
  toGoalkeeperMode,
  toDrawWeights,
  validateGoalkeeperToggles,
  validatePeladaRulesForm,
} from './pelada-rules.model';

describe('pelada rules form (3.2)', () => {
  it('bloqueia goleiro por time e fixo ao mesmo tempo', () => {
    expect(
      validateGoalkeeperToggles(true, true),
    ).toContain('não podem ficar ligados');
  });

  it('aceita combinações válidas de goleiro', () => {
    expect(validateGoalkeeperToggles(false, false)).toBeNull();
    expect(validateGoalkeeperToggles(true, false)).toBeNull();
    expect(validateGoalkeeperToggles(false, true)).toBeNull();
  });

  it('mapeia modo de goleiro', () => {
    expect(toGoalkeeperMode({ goalkeeperPerTeam: false, fixedGoalkeeper: false })).toBe(
      'ROTATING',
    );
    expect(toGoalkeeperMode({ goalkeeperPerTeam: true, fixedGoalkeeper: false })).toBe(
      'FIXED_PER_TEAM',
    );
    expect(toGoalkeeperMode({ goalkeeperPerTeam: false, fixedGoalkeeper: true })).toBe(
      'FIXED_GLOBAL',
    );
  });

  it('padrão pontua por nota — atributos desligados (nota XOR atributos)', () => {
    expect(DEFAULT_PELADA_RULES.drawUseAttributes).toBe(false);
  });

  it('desliga edição de perfil pelo jogador por padrão (história 27)', () => {
    expect(DEFAULT_PELADA_RULES.allowPlayerSelfEdit).toBe(false);
  });

  describe('scoringModeFromFlags / scoringModeToFlags (issue #186)', () => {
    it('mapeia nota e atributos como modos excludentes', () => {
      expect(scoringModeFromFlags(true, false)).toBe('rating');
      expect(scoringModeFromFlags(false, true)).toBe('attributes');
    });

    it('cai em nota quando os dois flags ligados (default legado, história §3.2)', () => {
      expect(scoringModeFromFlags(true, true)).toBe('rating');
    });

    it('cai em nota quando os dois flags desligados', () => {
      expect(scoringModeFromFlags(false, false)).toBe('rating');
    });

    it('scoringModeToFlags sempre liga um e desliga o outro', () => {
      expect(scoringModeToFlags('rating')).toEqual({
        drawUseRating: true,
        drawUseAttributes: false,
      });
      expect(scoringModeToFlags('attributes')).toEqual({
        drawUseRating: false,
        drawUseAttributes: true,
      });
    });

    it('é round-trip para os dois modos', () => {
      for (const mode of ['rating', 'attributes'] as const) {
        const flags = scoringModeToFlags(mode);
        expect(
          scoringModeFromFlags(flags.drawUseRating, flags.drawUseAttributes),
        ).toBe(mode);
      }
    });
  });

  it('mapeia drawWeights para API', () => {
    expect(
      toDrawWeights({
        drawMode: 'BALANCED',
        drawUseRating: true,
        drawUseAttributes: false,
        drawUseStyleTags: true,
      }),
    ).toEqual({
      mode: 'BALANCED',
      useRating: true,
      useAttributes: false,
      useStyleTags: true,
    });
  });

  it('valida limites de formato', () => {
    expect(
      validatePeladaRulesForm({ ...DEFAULT_PELADA_RULES, playersPerTeam: 3 }),
    ).toContain('4 e 11');
    expect(
      validatePeladaRulesForm({ ...DEFAULT_PELADA_RULES, teamCount: 7 }),
    ).toContain('2 e 6');
  });

  it('mapPeladaRulesApiError traduz 401 e API offline', () => {
    expect(mapPeladaRulesApiError({ status: 401 })).toContain('Sessão expirada');
    expect(mapPeladaRulesApiError({ status: 0 })).toContain('contactar a API');
    expect(mapPeladaRulesApiError({ status: 403 })).toContain('organizador');
  });

  it('pontuação por atributos exige pelo menos um atributo', () => {
    const attrs = { ...DEFAULT_PELADA_RULES, ...scoringModeToFlags('attributes') };
    expect(validatePeladaRulesForm(attrs)).toBeNull();
    expect(validatePeladaRulesForm({ ...attrs, drawAttributes: [] })).toContain(
      'pelo menos um atributo',
    );
    // Pontuação por nota ignora a lista de atributos.
    expect(validatePeladaRulesForm({ ...DEFAULT_PELADA_RULES, drawAttributes: [] })).toBeNull();
  });
});
