import { Component, inject, OnInit, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { Capacitor } from '@capacitor/core';
import {
  AuthService,
  mapPasswordLoginError,
  mapRegisterError,
} from '../../auth/auth.service';
import { nativeBridge } from '../../auth/native-bridge';
import { environment } from '../../../environments/environment';
import { PeladaButtonComponent } from '../../ui/button.component';
import { PeladaFieldComponent } from '../../ui/field.component';
import { PeladaInputDirective } from '../../ui/input.directive';
import { ScreenHeaderComponent } from '../../ui/screen-header.component';

/** Tempo dado pro deep link de retorno do navegador do sistema chegar antes de considerar que o usuário cancelou. */
const GOOGLE_CANCEL_GRACE_MS = 1500;

type EntrarMode = 'login' | 'register';

@Component({
  selector: 'app-entrar',
  standalone: true,
  imports: [
    FormsModule,
    RouterLink,
    PeladaButtonComponent,
    PeladaFieldComponent,
    PeladaInputDirective,
    ScreenHeaderComponent,
  ],
  template: `
    <main class="pelada-shell entrar">
      <pelada-screen-header
        eyebrow="Resenha"
        [title]="mode() === 'login' ? 'Entrar' : 'Criar conta'"
        [subtitle]="
          mode() === 'login'
            ? 'Use e-mail e senha — sem sair do app.'
            : 'Cadastro fica no Resenha; a identidade vai para o Keycloak.'
        "
      />

      @if (loading()) {
        <p class="pelada-muted">Preparando sessão…</p>
      } @else if (auth.isLoggedIn()) {
        <p class="pelada-text-ok">Você já está autenticado.</p>
        <button type="button" peladaButton [peladaButtonBlock]="true" (click)="continue()">
          Continuar
        </button>
        <button type="button" peladaButton variant="ghost" (click)="logout()">Sair</button>
      } @else {
        <div class="mode-tabs" role="tablist" aria-label="Modo de acesso">
          <button
            type="button"
            role="tab"
            class="mode-tab"
            [class.mode-tab--active]="mode() === 'login'"
            [attr.aria-selected]="mode() === 'login'"
            (click)="setMode('login')"
          >
            Entrar
          </button>
          <button
            type="button"
            role="tab"
            class="mode-tab"
            [class.mode-tab--active]="mode() === 'register'"
            [attr.aria-selected]="mode() === 'register'"
            (click)="setMode('register')"
          >
            Criar conta
          </button>
        </div>

        <form class="form" (ngSubmit)="submit()">
          @if (mode() === 'register') {
            <pelada-field label="Nome e sobrenome" forId="entrar-nome">
              <input
                id="entrar-nome"
                name="name"
                peladaInput
                [(ngModel)]="name"
                required
                autocomplete="name"
                placeholder="Ana Silva"
              />
            </pelada-field>
          }

          <pelada-field label="E-mail" forId="entrar-email" [error]="fieldError()">
            <input
              id="entrar-email"
              name="email"
              type="email"
              peladaInput
              [peladaInputInvalid]="!!fieldError()"
              [(ngModel)]="email"
              required
              autocomplete="username"
              placeholder="voce@email.com"
            />
          </pelada-field>

          <pelada-field label="Senha" forId="entrar-senha">
            <input
              id="entrar-senha"
              name="password"
              type="password"
              peladaInput
              [(ngModel)]="password"
              required
              [attr.minlength]="mode() === 'register' ? 8 : null"
              [autocomplete]="mode() === 'login' ? 'current-password' : 'new-password'"
              [placeholder]="mode() === 'register' ? 'Mínimo 8 caracteres' : 'Sua senha'"
            />
          </pelada-field>

          @if (error()) {
            <p class="pelada-field__error" role="alert">{{ error() }}</p>
          }

          <button
            type="submit"
            peladaButton
            variant="lime"
            [peladaButtonBlock]="true"
            [disabled]="submitting()"
          >
            {{
              submitting()
                ? 'Aguarde…'
                : mode() === 'login'
                  ? 'Entrar'
                  : 'Criar conta e entrar'
            }}
          </button>
        </form>

        <div class="divider" role="separator">ou</div>

        <button
          type="button"
          peladaButton
          variant="secondary"
          [peladaButtonBlock]="true"
          [disabled]="googleSubmitting()"
          (click)="loginWithGoogle()"
        >
          {{ googleSubmitting() ? 'Abrindo o Google…' : 'Entrar com Google' }}
        </button>

        @if (appleEnabled) {
          <!-- Issue #283 — Sign in with Apple (botão preto, padrão da Apple). -->
          <button
            type="button"
            class="apple-btn"
            [disabled]="appleSubmitting()"
            (click)="loginWithApple()"
          >
            <svg aria-hidden="true" viewBox="0 0 814 1000" width="16" height="19">
              <path
                fill="currentColor"
                d="M788 341c-6 4-102 58-102 178 0 139 122 188 126 189-1 3-19 67-64 132-40 57-82 114-145 114s-79-37-152-37c-71 0-96 38-154 38s-98-53-145-118C98 760 50 629 50 504c0-200 130-306 258-306 68 0 125 45 168 45 41 0 105-48 182-48 30 0 135 3 130 146zM554 156c31-37 54-89 54-140 0-7-1-14-2-20-51 2-112 34-149 76-28 32-55 84-55 136 0 8 1 16 2 18 3 1 9 1 14 1 46 0 103-31 136-71z"
              />
            </svg>
            {{ appleSubmitting() ? 'Abrindo a Apple…' : 'Entrar com Apple' }}
          </button>
        }
      }

      <p class="hint pelada-muted">
        <a routerLink="/inicio">Voltar ao início</a> (sem login) ·
        <a routerLink="/dev/tema">T1</a> · <a routerLink="/dev/componentes">T2</a>
      </p>
    </main>
  `,
  styles: [
    `
      .entrar {
        max-width: 26rem;
      }
      .mode-tabs {
        display: grid;
        grid-template-columns: 1fr 1fr;
        gap: var(--pelada-space-2);
        margin: var(--pelada-space-4) 0 var(--pelada-space-5);
      }
      .mode-tab {
        border: 1px solid var(--pelada-line);
        background: transparent;
        color: inherit;
        border-radius: var(--pelada-radius-md);
        padding: 0.55rem 0.75rem;
        font-weight: 600;
        cursor: pointer;
      }
      .mode-tab--active {
        border-color: var(--pelada-lime, #b7f34a);
        background: color-mix(in srgb, var(--pelada-lime, #b7f34a) 18%, transparent);
      }
      .form {
        display: flex;
        flex-direction: column;
        gap: var(--pelada-space-4);
      }
      .apple-btn {
        display: flex;
        align-items: center;
        justify-content: center;
        gap: var(--pelada-space-2);
        width: 100%;
        min-height: var(--pelada-touch-min);
        margin-top: var(--pelada-space-2);
        border: none;
        border-radius: var(--pelada-radius-md);
        background: #000;
        color: #fff;
        font: inherit;
        font-weight: 600;
        cursor: pointer;
      }
      .apple-btn:disabled {
        opacity: 0.6;
        cursor: default;
      }
      .divider {
        display: flex;
        align-items: center;
        justify-content: center;
        margin: var(--pelada-space-4) 0;
        color: var(--pelada-muted);
        font-size: 0.8125rem;
        text-transform: uppercase;
      }
      .hint {
        margin-top: var(--pelada-space-6);
        font-size: 0.85rem;
      }
      [peladaButton] {
        margin-top: var(--pelada-space-2);
      }
    `,
  ],
})
export class EntrarComponent implements OnInit {
  readonly auth = inject(AuthService);
  readonly loading = signal(true);
  readonly submitting = signal(false);
  readonly googleSubmitting = signal(false);
  readonly appleSubmitting = signal(false);
  /** Lido do environment; sem o provedor Apple no Keycloak o botão fica escondido. */
  appleEnabled = environment.loginProviders?.apple === true;
  readonly error = signal<string | null>(null);
  readonly fieldError = signal<string | null>(null);
  readonly mode = signal<EntrarMode>('login');

  email = '';
  password = '';
  name = '';

  private appActiveListenerBound = false;

  async ngOnInit(): Promise<void> {
    this.bindAppActiveReset();
    await this.auth.init();
    this.loading.set(false);
    if (this.auth.isLoggedIn()) {
      await this.auth.continueAfterLogin();
    }
  }

  /**
   * No app empacotado, se o usuário fechar o navegador do sistema sem
   * concluir o login do Google, nenhum callback chega — sem isso o botão
   * ficaria "Abrindo o Google…" travado pra sempre (achado do Codex na
   * revisão da PR #170).
   */
  private bindAppActiveReset(): void {
    if (this.appActiveListenerBound || !Capacitor.isNativePlatform()) {
      return;
    }
    this.appActiveListenerBound = true;
    nativeBridge.onAppActive((state) => {
      if (!state.isActive || !(this.googleSubmitting() || this.appleSubmitting())) {
        return;
      }
      setTimeout(() => {
        if (!this.auth.isLoggedIn()) {
          this.googleSubmitting.set(false);
          this.appleSubmitting.set(false);
        }
      }, GOOGLE_CANCEL_GRACE_MS);
    });
  }

  setMode(next: EntrarMode): void {
    this.mode.set(next);
    this.error.set(null);
    this.fieldError.set(null);
  }

  async submit(): Promise<void> {
    this.error.set(null);
    this.fieldError.set(null);
    const email = this.email.trim();
    const password = this.password;
    if (!email || !password) {
      this.fieldError.set('Informe e-mail e senha.');
      return;
    }
    if (this.mode() === 'register') {
      const name = this.name.trim();
      if (!/\S+\s+\S+/.test(name)) {
        this.fieldError.set('Informe nome e sobrenome.');
        return;
      }
      if (password.length < 8) {
        this.error.set('A senha precisa ter pelo menos 8 caracteres.');
        return;
      }
    }

    this.submitting.set(true);
    try {
      if (this.mode() === 'register') {
        await this.auth.registerAccount({
          email,
          password,
          name: this.name.trim(),
        });
      } else {
        await this.auth.loginWithPassword(email, password);
      }
      await this.auth.continueAfterLogin();
    } catch (err) {
      this.error.set(
        this.mode() === 'register'
          ? mapRegisterError(err)
          : mapPasswordLoginError(err),
      );
    } finally {
      this.submitting.set(false);
    }
  }

  async loginWithGoogle(): Promise<void> {
    this.error.set(null);
    this.googleSubmitting.set(true);
    try {
      await this.auth.loginWithGoogle();
    } catch {
      this.error.set('Não foi possível abrir o login do Google. Tente novamente.');
      this.googleSubmitting.set(false);
    }
    // Em caso de sucesso, a navegação sai da tela (redirect/navegador externo);
    // não há "finally" que reseta o estado aqui.
  }

  /** Issue #283 — Sign in with Apple via Keycloak. */
  async loginWithApple(): Promise<void> {
    this.error.set(null);
    this.appleSubmitting.set(true);
    try {
      await this.auth.loginWithApple();
    } catch {
      this.error.set('Não foi possível abrir o login da Apple. Tente novamente.');
      this.appleSubmitting.set(false);
    }
  }

  async continue(): Promise<void> {
    await this.auth.continueAfterLogin();
  }

  logout(): void {
    this.auth.logout();
  }
}
