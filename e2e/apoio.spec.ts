import { test, expect } from '@playwright/test';
import { loginAndOpenShell } from './helpers/shell-ready';

/**
 * Issue #274 — fluxo real logado: aba "Apoiar" da barra de baixo → /apoie (QR + copia e cola).
 * Usa o Pix fictício de `environment.development.ts`. Screenshots 390×844 em `test-results/apoio/`.
 */
test.describe('E2E — Apoie o VamoPlay (#274)', () => {
  test.use({ viewport: { width: 390, height: 844 } });

  test('aba Apoiar leva à tela de apoio com QR Pix e copia o código', async ({ page, context }, testInfo) => {
    await context.grantPermissions(['clipboard-read', 'clipboard-write']);
    await loginAndOpenShell(page);

    const nav = page.getByRole('navigation', { name: 'Navegação principal' });
    const apoiar = nav.getByRole('link', { name: 'Apoiar' });
    await expect(apoiar).toBeVisible();
    await page.screenshot({ path: testInfo.outputPath('1-barra-com-apoiar-390.png') });

    await apoiar.click({ force: true });
    await expect(page).toHaveURL(/\/apoie$/);
    await expect(page.getByText('Apoie o VamoPlay').first()).toBeVisible();
    await expect(page.locator('pelada-qr-code svg')).toBeVisible();
    await expect(page.getByText('não libera recursos')).toBeVisible();
    await page.screenshot({ path: testInfo.outputPath('2-apoie-qr-390.png') });

    const copiar = page.getByRole('button', { name: 'Copiar Pix copia e cola' });
    await copiar.scrollIntoViewIfNeeded();
    await copiar.click({ force: true });
    await expect(page.getByText('Código copiado')).toBeVisible();
    const copied = await page.evaluate(() => navigator.clipboard.readText());
    expect(copied).toMatch(/^000201.*br\.gov\.bcb\.pix.*apoio@pelada\.local.*6304[0-9A-F]{4}$/);
    await page.screenshot({ path: testInfo.outputPath('3-apoie-copiado-390.png') });
  });
});
