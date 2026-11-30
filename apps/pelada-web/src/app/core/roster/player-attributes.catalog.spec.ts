import {
  attributeDefsFromLabels,
  attributeKey,
  DEFAULT_ATTRIBUTE_LABELS,
  MAX_ATTRIBUTES,
  normalizeAttributeLabels,
  remainingAttributeSuggestions,
  toggleAttributeLabel,
} from './player-attributes.catalog';
import { PLAYER_PROFILE_ATTRIBUTES } from './player-profile.logic';

describe('player-attributes.catalog', () => {
  it('chaves dos atributos padrão batem com as já salvas no perfil', () => {
    expect(DEFAULT_ATTRIBUTE_LABELS.map(attributeKey)).toEqual(
      PLAYER_PROFILE_ATTRIBUTES.map((a) => a.key),
    );
    expect(attributeKey(' Visão de jogo ')).toBe('visao-de-jogo');
  });

  it('lista vazia cai no padrão sugerido', () => {
    expect(attributeDefsFromLabels([]).map((d) => d.label)).toEqual([
      ...DEFAULT_ATTRIBUTE_LABELS,
    ]);
    expect(attributeDefsFromLabels(['Drible'])).toEqual([{ key: 'drible', label: 'Drible' }]);
  });

  it('normaliza: tira vazios, duplicados e respeita o máximo', () => {
    expect(normalizeAttributeLabels(['  Drible ', 'drible', '', 3, 'Raça'])).toEqual([
      'Drible',
      'Raça',
    ]);
    const many = Array.from({ length: 15 }, (_, i) => `A${i}`);
    expect(normalizeAttributeLabels(many)).toHaveSize(MAX_ATTRIBUTES);
  });

  it('toggle adiciona e remove; sugestões excluem os já escolhidos', () => {
    const base = ['Técnica', 'Passe'];
    const added = toggleAttributeLabel(base, 'Drible');
    expect(added).toEqual(['Técnica', 'Passe', 'Drible']);
    expect(toggleAttributeLabel(added, 'tecnica')).toEqual(['Passe', 'Drible']);
    const remaining = remainingAttributeSuggestions(added);
    expect(remaining).not.toContain('Drible');
    expect(remaining).not.toContain('Técnica');
    expect(remaining).toContain('Raça');
  });

  it('rejeita rótulos que viram chaves reservadas da API', () => {
    expect(normalizeAttributeLabels(['Score', 'SCORE ', 'Attribute Score', 'Drible'])).toEqual([
      'Drible',
    ]);
    expect(toggleAttributeLabel(['Passe'], 'Score')).toEqual(['Passe']);
  });
});
