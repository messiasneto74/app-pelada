import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { ApoieComponent } from './apoie.component';

describe('ApoieComponent (apoio voluntário via Pix)', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [ApoieComponent],
      providers: [provideRouter([])],
    }).compileComponents();
  });

  it('sem chave Pix configurada, avisa que o apoio não está disponível', () => {
    const fixture = TestBed.createComponent(ApoieComponent);
    fixture.detectChanges();
    const text = fixture.nativeElement.textContent as string;
    expect(text).toContain('Apoie o Resenha');
    expect(text).toContain('não está disponível');
    expect(fixture.nativeElement.querySelector('pelada-qr-code')).toBeNull();
  });

  it('copia o Pix copia e cola e confirma na tela', async () => {
    const fixture = TestBed.createComponent(ApoieComponent);
    const write = jasmine.createSpy('writeText').and.returnValue(Promise.resolve());
    spyOnProperty(navigator, 'clipboard', 'get').and.returnValue({ writeText: write } as unknown as Clipboard);
    await fixture.componentInstance.copy('000201...');
    expect(write).toHaveBeenCalledWith('000201...');
    expect(fixture.componentInstance.copied()).toBeTrue();
  });
});
