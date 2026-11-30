import { buildPixStaticPayload, crc16Ccitt, sanitizePixText } from './pix-brcode';

describe('pix-brcode (apoio ao app)', () => {
  it('CRC16-CCITT bate com o vetor de referência', () => {
    expect(crc16Ccitt('123456789')).toBe('29B1');
  });

  it('gera o exemplo do manual do Pix (BCB)', () => {
    const payload = buildPixStaticPayload({
      key: '123e4567-e12b-12d1-a456-426655440000',
      name: 'Fulano de Tal',
      city: 'BRASILIA',
    });
    expect(payload).toBe(
      '00020126580014br.gov.bcb.pix0136123e4567-e12b-12d1-a456-426655440000' +
        '5204000053039865802BR5913Fulano de Tal6008BRASILIA62070503***63041D3D',
    );
  });

  it('remove acentos e respeita os limites de tamanho', () => {
    expect(sanitizePixText('São José dos Campos', 15)).toBe('Sao Jose dos Ca');
    const payload = buildPixStaticPayload({ key: 'eu@x.com', name: 'João', city: 'Goiânia' });
    expect(payload).toContain('5904Joao');
    expect(payload).toContain('6007Goiania');
  });

  it('exige chave, nome e cidade', () => {
    expect(() => buildPixStaticPayload({ key: ' ', name: 'A', city: 'B' })).toThrowError(/obrigat/);
  });
});
