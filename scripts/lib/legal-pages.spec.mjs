import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

/** Issue #282 — páginas exigidas pelas lojas: nada pendente e contato preenchido. */
const pub = join(import.meta.dirname, '..', '..', 'apps', 'pelada-web', 'public');
const read = (f) => readFileSync(join(pub, f), 'utf8');

describe.each(['privacidade.html', 'excluir-conta.html'])('%s (#282)', (file) => {
  it('não tem campo pendente nem colchete de preencher', () => {
    const html = read(file);
    expect(html).not.toMatch(/data-campo|class="pendente"|\[e-mail de contato\]|\[responsável/);
  });

  it('tem o e-mail de contato com link', () => {
    expect(read(file)).toContain('<a href="mailto:netomessias74@gmail.com">netomessias74@gmail.com</a>');
  });
});

describe.each(['privacidade.html', 'excluir-conta.html'])('%s (#286)', (file) => {
  it('cita o nome do app no título e no cabeçalho (a Play confere)', () => {
    const html = read(file);
    expect(html).toMatch(/<title>[^<]*VamoPlay<\/title>/);
    expect(html).toMatch(/<h1>[^<]*VamoPlay<\/h1>/);
  });
});

describe('privacidade.html (#282)', () => {
  it('nomeia o responsável e aponta para a página de exclusão', () => {
    const html = read('privacidade.html');
    expect(html).toContain('Responsável pelo tratamento (controlador): Messias Neto.');
    expect(html).toContain('href="/excluir-conta.html"');
  });
});
