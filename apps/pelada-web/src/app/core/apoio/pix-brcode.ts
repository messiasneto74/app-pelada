/**
 * "Pix copia e cola" estático (BR Code / EMV-MPM) conforme o Manual de Padrões
 * para Iniciação do Pix do Banco Central. Sem valor fixo: quem apoia escolhe
 * quanto quer dar no app do banco.
 */
export type PixStaticInput = {
  /** Chave Pix (e-mail, telefone +55…, CPF/CNPJ ou chave aleatória). */
  key: string;
  /** Nome do recebedor (até 25 caracteres, sem acento). */
  name: string;
  /** Cidade do recebedor (até 15 caracteres, sem acento). */
  city: string;
  /** Identificador da transação (até 25 alfanuméricos). Padrão `***`. */
  txid?: string;
};

function field(id: string, value: string): string {
  return `${id}${value.length.toString().padStart(2, '0')}${value}`;
}

/** Remove acentos e caracteres fora de ASCII imprimível, e corta no limite. */
export function sanitizePixText(text: string, max: number): string {
  return text
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^\x20-\x7E]/g, '')
    .trim()
    .slice(0, max);
}

/** CRC16-CCITT (polinômio 0x1021, valor inicial 0xFFFF), em hexa maiúsculo com 4 dígitos. */
export function crc16Ccitt(payload: string): string {
  let crc = 0xffff;
  for (let i = 0; i < payload.length; i++) {
    crc ^= payload.charCodeAt(i) << 8;
    for (let bit = 0; bit < 8; bit++) {
      crc = crc & 0x8000 ? ((crc << 1) ^ 0x1021) & 0xffff : (crc << 1) & 0xffff;
    }
  }
  return crc.toString(16).toUpperCase().padStart(4, '0');
}

export function buildPixStaticPayload(input: PixStaticInput): string {
  const key = input.key.trim();
  const name = sanitizePixText(input.name, 25);
  const city = sanitizePixText(input.city, 15);
  const txid = (input.txid ?? '***').replace(/[^A-Za-z0-9*]/g, '').slice(0, 25) || '***';
  if (!key || !name || !city) {
    throw new Error('Pix: chave, nome e cidade são obrigatórios.');
  }
  const merchantAccount = field('00', 'br.gov.bcb.pix') + field('01', key);
  const body =
    field('00', '01') +
    field('26', merchantAccount) +
    field('52', '0000') +
    field('53', '986') +
    field('58', 'BR') +
    field('59', name) +
    field('60', city) +
    field('62', field('05', txid)) +
    '6304';
  return body + crc16Ccitt(body);
}
