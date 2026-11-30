import type { GoalkeeperMode } from '@prisma/client';
import {
  attributeKeyFromLabel,
  computeAttributeScore,
  drawAttributeKeys,
  mapGoalkeeperMode,
  parseDrawWeights,
} from './match-draw-map.logic';

describe('match-draw-map.logic', () => {
  describe('mapGoalkeeperMode', () => {
    it.each<[GoalkeeperMode, 'ONE_PER_TEAM' | 'FIXED_OFF_LINE']>([
      ['FIXED_PER_TEAM', 'ONE_PER_TEAM'],
      ['ROTATING', 'FIXED_OFF_LINE'],
      ['FIXED_GLOBAL', 'FIXED_OFF_LINE'],
    ])('%s → %s', (mode, expected) => {
      expect(mapGoalkeeperMode(mode)).toBe(expected);
    });
  });

  describe('parseDrawWeights', () => {
    it('mapeia flags UI (useRating / useAttributes)', () => {
      expect(
        parseDrawWeights({
          useRating: false,
          useAttributes: true,
          useStyleTags: false,
        }),
      ).toEqual({ rating: 0, attribute: 1 });
    });

    it('preserva pesos numéricos legados', () => {
      expect(
        parseDrawWeights({ rating: 2, attribute: 0.5, tags: { forte: 1 } }),
      ).toEqual({ rating: 2, attribute: 0.5, tags: { forte: 1 } });
    });
  });

  describe('nota XOR atributos', () => {
    it('regra antiga com os dois ligados pontua só pela nota', () => {
      expect(parseDrawWeights({ useRating: true, useAttributes: true })).toEqual({
        rating: 1,
        attribute: 0,
      });
      expect(parseDrawWeights({ useAttributes: true })).toEqual({
        rating: 1,
        attribute: 0,
      });
    });
  });

  describe('atributos configurados', () => {
    it('attributeKeyFromLabel gera a mesma chave da web', () => {
      expect(attributeKeyFromLabel('Técnica')).toBe('tecnica');
      expect(attributeKeyFromLabel('Força')).toBe('forca');
      expect(attributeKeyFromLabel(' Visão de jogo ')).toBe('visao-de-jogo');
    });

    it('drawAttributeKeys usa o padrão quando não configurado', () => {
      expect(drawAttributeKeys({})).toEqual([
        'tecnica',
        'forca',
        'chute',
        'passe',
        'defesa',
        'velocidade',
      ]);
      expect(drawAttributeKeys({ drawAttributes: [] })).toHaveLength(6);
    });

    it('drawAttributeKeys lê rótulos e remove duplicados', () => {
      expect(
        drawAttributeKeys({ drawAttributes: ['Drible', 'drible', 'Raça', 3] }),
      ).toEqual(['drible', 'raca']);
    });

    it('computeAttributeScore faz a média dos atributos (não avaliado = 5)', () => {
      expect(computeAttributeScore({ drible: 9, raca: 7 }, ['drible', 'raca'])).toBe(8);
      expect(computeAttributeScore({ drible: 8 }, ['drible', 'raca'])).toBe(6.5);
      expect(computeAttributeScore({ chute: 99 }, ['chute'])).toBe(5);
    });

    it('computeAttributeScore respeita score legado', () => {
      expect(computeAttributeScore({ score: 12, tecnica: 1 }, ['tecnica'])).toBe(10);
      expect(computeAttributeScore({ attributeScore: 3 }, ['tecnica'])).toBe(3);
      expect(computeAttributeScore({}, [])).toBeUndefined();
    });
  });
});
