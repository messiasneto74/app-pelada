import { Component, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { APOIO_PIX_CONFIG } from '../../core/apoio/apoio.config';
import { buildPixStaticPayload } from '../../core/apoio/pix-brcode';
import { PeladaButtonComponent } from '../../ui/button.component';
import { PeladaCardComponent } from '../../ui/card.component';
import { PeladaQrCodeComponent } from '../../ui/qr-code.component';
import { ScreenHeaderComponent } from '../../ui/screen-header.component';

/**
 * "Apoie o Resenha" — colaboração voluntária via Pix (só web/PWA).
 * É doação: não libera nada no app. Ver `core/apoio/apoio.config.ts`.
 */
@Component({
  selector: 'app-apoie',
  standalone: true,
  imports: [
    RouterLink,
    ScreenHeaderComponent,
    PeladaCardComponent,
    PeladaButtonComponent,
    PeladaQrCodeComponent,
  ],
  template: `
    <section class="pelada-shell">
      <pelada-screen-header
        eyebrow="Apoio"
        title="Apoie o Resenha"
        subtitle="O app é gratuito. Se ele ajuda a sua pelada, você pode colaborar com qualquer valor."
      />

      @if (pix(); as code) {
        <pelada-card title="Pix">
          <div class="apoio-qr">
            <pelada-qr-code [value]="code" [pixelSize]="220" ariaLabel="QR code Pix para apoiar o app" />
          </div>
          <p class="pelada-muted apoio-hint">
            Aponte a câmera do app do seu banco ou use o Pix copia e cola. Você escolhe o valor.
          </p>
          <button type="button" peladaButton variant="lime" [peladaButtonBlock]="true" (click)="copy(code)">
            Copiar Pix copia e cola
          </button>
          @if (copied() !== null) {
            <p [class]="copied() ? 'pelada-text-ok' : 'pelada-field__error'" role="status">
              {{ copied() ? 'Código copiado. Cole no app do seu banco.' : 'Não deu para copiar. Use o QR code.' }}
            </p>
          }
        </pelada-card>

        <p class="pelada-muted apoio-note">
          A colaboração é uma doação voluntária: ela não libera recursos nem muda nada na sua conta.
          Todo o app continua igual para quem apoia e para quem não apoia. Obrigado!
        </p>
      } @else {
        <p class="pelada-muted">O apoio não está disponível nesta versão do app.</p>
      }

      <a routerLink="/perfil" class="apoio-back">Voltar ao perfil</a>
    </section>
  `,
  styles: [
    `
      .apoio-qr {
        display: flex;
        justify-content: center;
        margin-bottom: var(--pelada-space-3);
      }
      .apoio-hint {
        margin: 0 0 var(--pelada-space-3);
      }
      .apoio-note {
        margin: var(--pelada-space-3) 0;
      }
      .apoio-back {
        display: inline-block;
        margin-top: var(--pelada-space-3);
      }
    `,
  ],
})
export class ApoieComponent {
  private readonly config = inject(APOIO_PIX_CONFIG);
  readonly pix = computed(() => (this.config ? buildPixStaticPayload(this.config) : null));
  readonly copied = signal<boolean | null>(null);

  async copy(code: string): Promise<void> {
    try {
      if (!navigator.clipboard?.writeText) {
        throw new Error('clipboard indisponível');
      }
      await navigator.clipboard.writeText(code);
      this.copied.set(true);
    } catch {
      this.copied.set(false);
    }
  }
}
