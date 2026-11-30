import type { PeladaPlayerProfileDto } from './pelada-player-profile-api.model';
import {
  buildPatchFromForm,
  editProfileButtonLabel,
  parseTagsText,
  profileToEditForm,
} from './player-profile-edit.logic';

const profile: PeladaPlayerProfileDto = {
  id: 'p1',
  displayName: 'Ana',
  isGoalkeeper: false,
  position: 'Meio',
  rating: 7,
  tags: ['passe', 'visão'],
  isFixedList: false,
  userId: 'u1',
  photoUrl: null,
  paymentPlan: 'MONTHLY',
  attributes: {
    tecnica: 8,
    forca: 6,
    chute: 5,
    passe: 9,
    defesa: 4,
    velocidade: 7,
  },
};

describe('player-profile-edit.logic (3.8-EDIT)', () => {
  it('rótulo do botão distingue adm e jogador', () => {
    expect(editProfileButtonLabel(true)).toBe('Editar perfil (adm)');
    expect(editProfileButtonLabel(false)).toBe('Editar meu perfil');
  });

  it('monta formulário a partir do perfil', () => {
    const form = profileToEditForm(profile);
    expect(form.rating).toBe(7);
    expect(form.tagsText).toBe('passe, visão');
    expect(form.paymentPlan).toBe('MONTHLY');
    expect(form.attributes['passe']).toBe(9);
  });

  it('parseTagsText normaliza vírgulas', () => {
    expect(parseTagsText(' a , b,, c ')).toEqual(['a', 'b', 'c']);
  });

  it('buildPatchFromForm inclui paymentPlan só para organizador', () => {
    const form = profileToEditForm(profile);
    form.paymentPlan = 'PER_MATCH';
    const self = buildPatchFromForm(form, false);
    expect(self.paymentPlan).toBeUndefined();
    expect(self.rating).toBe(7);
    expect(self.tags).toBeUndefined();

    const org = buildPatchFromForm(form, true);
    expect(org.paymentPlan).toBe('PER_MATCH');
    expect(org.tags).toBeUndefined();
  });

  it('omit tags no PATCH quando includeTags false (só nota/atributos)', () => {
    const manyTags: PeladaPlayerProfileDto = {
      ...profile,
      tags: ['t1', 't2', 't3', 't4', 't5', 't6', 't7', 't8', 't9', 't10'],
    };
    const form = profileToEditForm(manyTags);
    form.rating = 9;
    const patch = buildPatchFromForm(form, true, { includeTags: false });
    expect(patch.rating).toBe(9);
    expect(patch.tags).toBeUndefined();
  });

  it('envia todas as tags quando includeTags true', () => {
    const manyTags: PeladaPlayerProfileDto = {
      ...profile,
      tags: ['t1', 't2', 't3', 't4', 't5', 't6', 't7', 't8', 't9', 't10'],
    };
    const form = profileToEditForm(manyTags);
    const patch = buildPatchFromForm(form, true, { includeTags: true });
    expect(patch.tags?.length).toBe(10);
  });

  it('nota XOR atributos: PATCH manda só o que a pelada usa', () => {
    const form = profileToEditForm(profile);
    const byRating = buildPatchFromForm(form, true, { scoringMode: 'rating' });
    expect(byRating.rating).toBe(7);
    expect(byRating.attributes).toBeUndefined();

    const byAttrs = buildPatchFromForm(form, true, { scoringMode: 'attributes' });
    expect(byAttrs.rating).toBeUndefined();
    expect(byAttrs.attributes?.['passe']).toBe(9);
  });

  it('formulário usa os atributos escolhidos nas regras', () => {
    const custom: PeladaPlayerProfileDto = {
      ...profile,
      attributes: { ...profile.attributes, drible: 8 },
    };
    const form = profileToEditForm(custom, [
      { key: 'drible', label: 'Drible' },
      { key: 'raca', label: 'Raça' },
    ]);
    expect(form.attributes).toEqual({ drible: 8, raca: 5 });
  });
});
