import { BadRequestException } from '@nestjs/common';
import type { Player } from '@prisma/client';
import {
  assertFixedListAllowed,
  canPatchPlayerProfile,
  mergeAttributesPatchFirst,
  normalizePlayerAttributes,
  resolveIsFixedListForWrite,
  toRosterPlayerDto,
} from './pelada-roster.logic';

const samplePlayer = {
  id: 'p1',
  peladaId: 'pel1',
  userId: null,
  displayName: 'Ana',
  isGuest: false,
  isGoalkeeper: false,
  position: 'Meio',
  rating: 8,
  attributes: {},
  tags: ['passe'],
  paymentPlan: 'PER_MATCH',
  isFixedList: true,
  photoUrl: null,
  createdAt: new Date(),
  updatedAt: new Date(),
} satisfies Player;

describe('pelada roster logic (3.7-API)', () => {
  it('toRosterPlayerDto mapeia campos da lista §3.7', () => {
    expect(toRosterPlayerDto(samplePlayer)).toEqual({
      id: 'p1',
      displayName: 'Ana',
      isGoalkeeper: false,
      position: 'Meio',
      rating: 8,
      tags: ['passe'],
      isFixedList: true,
      isGuest: false,
      userId: null,
      photoUrl: null,
    });
  });

  it('assertFixedListAllowed rejeita fixo sem fixedListOnly', () => {
    expect(() => assertFixedListAllowed(false, true)).toThrow(BadRequestException);
    expect(() => assertFixedListAllowed(false, false)).not.toThrow();
    expect(() => assertFixedListAllowed(true, true)).not.toThrow();
  });

  it('resolveIsFixedListForWrite força false quando regra desligada', () => {
    expect(resolveIsFixedListForWrite(false, undefined, true)).toBe(false);
    expect(resolveIsFixedListForWrite(true, true, false)).toBe(true);
  });

  it('normalizePlayerAttributes preenche padrão 5', () => {
    expect(normalizePlayerAttributes({ chute: 8 })).toMatchObject({
      chute: 8,
      tecnica: 5,
    });
  });

  it('normalizePlayerAttributes mantém atributos personalizados válidos', () => {
    const out = normalizePlayerAttributes({
      drible: 8,
      'visao-de-jogo': 6,
      ruim: 42,
      'Chave Inválida': 7,
      score: 9,
    });
    expect(out).toMatchObject({ drible: 8, 'visao-de-jogo': 6, tecnica: 5 });
    expect(out).not.toHaveProperty('ruim');
    expect(out).not.toHaveProperty('Chave Inválida');
    expect(out).not.toHaveProperty('score');
  });

  it('não limita a quantidade de atributos personalizados', () => {
    const many: Record<string, number> = {};
    for (let i = 0; i < 30; i++) many[`attr-${i}`] = 7;
    const out = normalizePlayerAttributes(many);
    expect(Object.keys(out).filter((k) => k.startsWith('attr-'))).toHaveLength(30);
  });

  it('atributo novo não é descartado quando o perfil já tem 20 personalizados antigos', () => {
    const old: Record<string, number> = {};
    for (let i = 0; i < 20; i++) old[`antigo-${i}`] = 6;
    const out = normalizePlayerAttributes(mergeAttributesPatchFirst(old, { drible: 9 }));
    expect(out['drible']).toBe(9);
    expect(mergeAttributesPatchFirst({ chute: 4, passe: 6 }, { chute: 8 })).toEqual({
      chute: 8,
      passe: 6,
    });
  });

  it('canPatchPlayerProfile respeita organizador e L27', () => {
    expect(
      canPatchPlayerProfile({
        isOrganizador: true,
        allowPlayerSelfEdit: false,
        playerUserId: 'u2',
        currentUserId: 'u1',
      }),
    ).toBe(true);
    expect(
      canPatchPlayerProfile({
        isOrganizador: false,
        allowPlayerSelfEdit: true,
        playerUserId: 'u1',
        currentUserId: 'u1',
      }),
    ).toBe(true);
    expect(
      canPatchPlayerProfile({
        isOrganizador: false,
        allowPlayerSelfEdit: false,
        playerUserId: 'u1',
        currentUserId: 'u1',
      }),
    ).toBe(false);
  });
});
