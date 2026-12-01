import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { APOIO_PIX_CONFIG, type ApoioPixConfig } from '../../core/apoio/apoio.config';
import { buildPixStaticPayload } from '../../core/apoio/pix-brcode';
import { ApoieComponent } from './apoie.component';

const PIX: ApoioPixConfig = { key: 'apoio@resenha.test', name: 'Resenha', city: 'Recife' };

function setup(config: ApoioPixConfig | null) {
  TestBed.configureTestingModule({
    imports: [ApoieComponent],
    providers: [provideRouter([]), { provide: APOIO_PIX_CONFIG, useValue: config }],
  });
  const fixture = TestBed.createComponent(ApoieComponent);
  fixture.detectChanges();
  return fixture;
}

describe('ApoieComponent (apoio voluntário via Pix)', () => {
  it('com Pix configurado, mostra QR, botão de copiar e o aviso de doação voluntária', () => {
    const fixture = setup(PIX);
    const el = fixture.nativeElement as HTMLElement;
    const text = el.textContent ?? '';
    expect(el.querySelector('pelada-qr-code')).not.toBeNull();
    const copyBtn = Array.from(el.querySelectorAll('button')).find(
      (b) => b.textContent?.trim() === 'Copiar Pix copia e cola',
    );
    expect(copyBtn).withContext('botão copiar').toBeDefined();
    expect(text).toContain('Apoie o VamoPlay');
    expect(text).toContain('doação voluntária');
    expect(text).toContain('não libera recursos');
    expect(fixture.componentInstance.pix()).toBe(buildPixStaticPayload(PIX));
  });

  it('o botão copia o Pix copia e cola e confirma na tela', async () => {
    const fixture = setup(PIX);
    const write = jasmine.createSpy('writeText').and.returnValue(Promise.resolve());
    spyOnProperty(navigator, 'clipboard', 'get').and.returnValue({ writeText: write } as unknown as Clipboard);
    const copyBtn = Array.from((fixture.nativeElement as HTMLElement).querySelectorAll('button')).find(
      (b) => b.textContent?.trim() === 'Copiar Pix copia e cola',
    )!;
    copyBtn.click();
    await fixture.whenStable();
    fixture.detectChanges();
    expect(write).toHaveBeenCalledWith(buildPixStaticPayload(PIX));
    expect(fixture.nativeElement.textContent).toContain('Código copiado');
  });

  it('se não der para copiar, orienta a usar o QR', async () => {
    const fixture = setup(PIX);
    spyOnProperty(navigator, 'clipboard', 'get').and.returnValue(undefined as unknown as Clipboard);
    await fixture.componentInstance.copy('x');
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('Use o QR code');
  });

  it('sem Pix configurado, avisa que o apoio não está disponível', () => {
    const fixture = setup(null);
    const text = fixture.nativeElement.textContent as string;
    expect(text).toContain('não está disponível');
    expect(fixture.nativeElement.querySelector('pelada-qr-code')).toBeNull();
  });
});
