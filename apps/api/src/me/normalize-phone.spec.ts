import { normalizePhone, PHONE_TAKEN_MESSAGE } from './me.service';

describe('Issue #235 — telefone único', () => {
  it('compara só os dígitos', () => {
    expect(normalizePhone('(11) 98888-7777')).toBe('11988887777');
    expect(normalizePhone('+55 11 98888 7777')).toBe('5511988887777');
  });

  it('mensagem clara', () => {
    expect(PHONE_TAKEN_MESSAGE).toContain('já está cadastrado em outra conta');
  });
});
