import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Router } from '@angular/router';
import { Capacitor } from '@capacitor/core';
import { OAuthService } from 'angular-oauth2-oidc';
import { firstValueFrom } from 'rxjs';
import { environment } from '../../environments/environment';
import { PeladaApiService } from '../core/pelada/pelada-api.service';
import { PeladaContextService } from '../core/pelada/pelada-context.service';
import { PendingInviteService } from '../core/pelada/pending-invite.service';
import { buildAuthConfig, NATIVE_REDIRECT_URI } from './auth.config';
import { nativeBridge } from './native-bridge';

export type MeProfile = {
  id: string;
  keycloakSub: string;
  email: string | null;
  phone: string | null;
  /** Issue #226 */
  name?: string | null;
  photoUrl?: string | null;
};

export type RegisterAccountInput = {
  email: string;
  password: string;
  name: string;
};

/** Mensagem amigável a partir do erro do token endpoint / password grant. */
export function mapPasswordLoginError(err: unknown): string {
  const http = err as HttpErrorResponse | undefined;
  const status = http?.status;
  const body = http?.error as
    | { error?: string; error_description?: string }
    | string
    | null
    | undefined;
  const code =
    typeof body === 'object' && body
      ? body.error
      : typeof body === 'string'
        ? body
        : undefined;

  if (status === 401 || code === 'invalid_grant') {
    return 'E-mail ou senha incorretos.';
  }
  if (status === 0 || status === 503) {
    return 'Não foi possível contactar o Keycloak. Verifique se o IdP está no ar.';
  }
  if (code === 'unauthorized_client') {
    return 'Direct Access Grants desligado no client pelada-web. Ative no Keycloak ou rode keycloak:reset.';
  }
  return 'Não foi possível entrar. Tente novamente.';
}

export function mapRegisterError(err: unknown): string {
  const http = err as HttpErrorResponse | undefined;
  const status = http?.status;
  const message =
    typeof http?.error === 'object' && http?.error && 'message' in http.error
      ? String((http.error as { message: unknown }).message)
      : undefined;

  if (status === 409) {
    return 'Já existe uma conta com este e-mail.';
  }
  if (status === 400) {
    return message || 'Dados inválidos. Confira e-mail e senha (mín. 8 caracteres).';
  }
  if (status === 0 || status === 503) {
    return 'Cadastro indisponível no momento (Keycloak/API).';
  }
  return 'Não foi possível criar a conta. Tente novamente.';
}

@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly oauth = inject(OAuthService);
  private readonly http = inject(HttpClient);
  private readonly router = inject(Router);
  private readonly peladaContext = inject(PeladaContextService);
  private readonly peladaApi = inject(PeladaApiService);
  private readonly pendingInvite = inject(PendingInviteService);

  private configured = false;
  private oauthSideEffectsBound = false;
  private nativeDeepLinkListenerBound = false;
  private continueAfterLoginInFlight: Promise<void> | null = null;

  async init(): Promise<void> {
    if (!this.configured) {
      this.oauth.configure(buildAuthConfig());
      this.configured = true;
    }
    this.bindOAuthSideEffects();
    this.bindNativeDeepLinkListener();
    try {
      const login = this.oauth.loadDiscoveryDocumentAndTryLogin();
      void login.finally(() => {
        this.peladaContext.refreshFromStorage();
      });
      if (environment.production) {
        await login;
      } else {
        await Promise.race([
          login,
          new Promise<void>((resolve) => setTimeout(resolve, 4_000)),
        ]);
      }
    } catch {
      /* IdP indisponível — rotas /dev e fluxo manual em localhost */
    }
    // Issue #267 — continua logado: renova o token vencido ao abrir o app e
    // mantém renovando sozinho enquanto ele estiver aberto.
    await this.ensureFreshToken();
    this.oauth.setupAutomaticSilentRefresh();
    this.peladaContext.refreshFromStorage();
  }

  /** Dev: bootstrap não bloqueia no OIDC; ao concluir login, recarrega pelada do sub correto. */
  private bindOAuthSideEffects(): void {
    if (this.oauthSideEffectsBound) {
      return;
    }
    this.oauthSideEffectsBound = true;
    this.oauth.events.subscribe((event) => {
      if (
        event.type !== 'token_received' &&
        event.type !== 'token_refreshed' &&
        event.type !== 'silently_refreshed'
      ) {
        return;
      }
      this.peladaContext.refreshFromStorage();
      if (environment.production) {
        return;
      }
      const path = this.router.url.split('?')[0];
      if (path === '/entrar' && this.isLoggedIn()) {
        void this.continueAfterLogin();
      }
    });
  }

  /**
   * No app empacotado (Capacitor), o fluxo de código roda no navegador do
   * sistema (ver `openUri` em {@link buildAuthConfig}); o retorno chega via
   * deep link (`com.messiasneto.vamoplay://callback`) e não por `window.location`.
   */
  private bindNativeDeepLinkListener(): void {
    if (this.nativeDeepLinkListenerBound || !Capacitor.isNativePlatform()) {
      return;
    }
    this.nativeDeepLinkListenerBound = true;
    nativeBridge.onAppUrlOpen((event) => {
      if (!event.url.startsWith(NATIVE_REDIRECT_URI)) {
        return;
      }
      void nativeBridge.closeSystemBrowser().catch(() => {
        /* já pode estar fechado pelo usuário */
      });
      const query = event.url.slice(NATIVE_REDIRECT_URI.length);
      this.oauth
        .tryLoginCodeFlow({ customHashFragment: `?${query.replace(/^[?]/, '')}` })
        .then(() => {
          this.peladaContext.refreshFromStorage();
          if (this.isLoggedIn()) {
            void this.continueAfterLogin();
          }
        })
        .catch(() => {
          /* erro vira evento OAuthErrorEvent, tratado em bindOAuthSideEffects se necessário */
        });
    });
  }

  /**
   * Login in-app (Resource Owner Password / Direct Access Grants).
   * Não redireciona para a UI do Keycloak.
   *
   * Issue #193 — esse grant não tem nonce (não passa pelo redirect do IdP),
   * mas o angular-oauth2-oidc sempre roda a checagem de nonce no id_token
   * quando `oidc` está ligado, rejeitando com "Wrong nonce: undefined" no
   * console. Desligo `oidc` só durante essa chamada (nonce continua
   * validado normalmente no login por redirect/Google); `sub` e demais
   * claims básicas vêm do access_token via {@link decodeJwtClaims}, lido em
   * `PeladaContextService`.
   */
  async loginWithPassword(username: string, password: string): Promise<void> {
    await this.ensureDiscovery();
    const previousOidc = this.oauth.oidc;
    this.oauth.oidc = false;
    try {
      try {
        await this.oauth.fetchTokenUsingPasswordFlowAndLoadUserProfile(
          username.trim(),
          password,
        );
      } catch (err) {
        // Issue #267 — conta sem permissão de sessão longa (offline_access) no
        // Keycloak: entra assim mesmo, sem a sessão longa (renova enquanto a
        // sessão normal do Keycloak durar).
        // O Keycloak responde esse erro sem cabeçalho CORS, então no navegador
        // ele chega como status 0 (sem corpo): também tenta sem a sessão longa.
        // Se o Keycloak estiver mesmo fora, a 2ª tentativa falha igual.
        if (!isOfflineNotAllowed(err) && (err as { status?: number })?.status !== 0) {
          throw err;
        }
        const previousScope = this.oauth.scope;
        this.oauth.scope = withoutOfflineAccess(previousScope);
        try {
          await this.oauth.fetchTokenUsingPasswordFlowAndLoadUserProfile(
            username.trim(),
            password,
          );
        } finally {
          this.oauth.scope = previousScope;
        }
      }
    } finally {
      this.oauth.oidc = previousOidc;
    }
    this.peladaContext.refreshFromStorage();
  }

  /** Cria usuário no Keycloak via API Nest (`POST /register`) e faz login. */
  async registerAccount(input: RegisterAccountInput): Promise<void> {
    await firstValueFrom(
      this.http.post(`${environment.apiUrl}/register`, {
        email: input.email.trim(),
        password: input.password,
        name: input.name.trim(),
      }),
    );
    await this.loginWithPassword(input.email, input.password);
  }

  /**
   * Authorization Code + PKCE (redirect Keycloak) — legado / IdP Google.
   * Preferir {@link loginWithPassword} para permanecer no Resenha.
   */
  loginWithRedirect(): void {
    this.oauth.initLoginFlow();
  }

  /**
   * Login/cadastro via Google, com o Keycloak como IdP broker
   * (`kc_idp_hint` pula a tela própria do Keycloak e vai direto pro Google).
   */
  async loginWithGoogle(): Promise<void> {
    await this.ensureDiscovery();
    this.oauth.initLoginFlow('', { kc_idp_hint: 'google' });
  }

  /**
   * Issue #283 — Sign in with Apple (exigido pela App Store ao lado do Google),
   * pelo provedor `apple` do Keycloak (extensão apple-identity-provider).
   */
  async loginWithApple(): Promise<void> {
    await this.ensureDiscovery();
    this.oauth.initLoginFlow('', { kc_idp_hint: 'apple' });
  }

  /** @deprecated Use {@link loginWithPassword} ou {@link loginWithRedirect}. */
  login(): void {
    this.loginWithRedirect();
  }

  /**
   * Issue #224 — sai no app **e no Keycloak**: encerra a sessão do usuário no
   * IdP (logout back-channel com o refresh token) e limpa os tokens locais.
   * Sem isso a sessão SSO do Keycloak (ex.: entrou com Google) continuava viva
   * e o próximo "Entrar" voltava pra mesma conta sem pedir nada.
   */
  logout(): Promise<void> {
    // Issue #267 — uma renovação em andamento não pode "religar" a sessão.
    this.sessionGeneration++;
    const refreshToken = this.oauth.getRefreshToken();
    const issuer = this.oauth.issuer;
    const clientId = this.oauth.clientId;
    this.peladaContext.clearActivePelada();
    // true = limpa tokens localmente sem redirecionar pra tela de logout do Keycloak
    this.oauth.logOut(true);
    void this.router.navigateByUrl('/entrar');
    if (!refreshToken || !issuer || !clientId) {
      return Promise.resolve();
    }
    return endKeycloakSession(issuer, clientId, refreshToken).catch(() => {
      /* IdP fora do ar: tokens locais já foram apagados */
    });
  }

  private refreshInFlight: Promise<boolean> | null = null;
  /** Sobe a cada "Sair da conta": resposta de renovação antiga é descartada. */
  private sessionGeneration = 0;

  /**
   * Issue #267 — garante um token válido: se o de acesso venceu mas há refresh
   * token guardado, renova sem pedir login. `true` = logado.
   */
  ensureFreshToken(force = false): Promise<boolean> {
    if (!force && this.oauth.hasValidAccessToken()) {
      return Promise.resolve(true);
    }
    if (!this.oauth.getRefreshToken()) {
      return Promise.resolve(false);
    }
    if (!this.refreshInFlight) {
      const generation = this.sessionGeneration;
      this.refreshInFlight = this.ensureDiscovery()
        .then(() => this.oauth.refreshToken())
        .then(() => {
          if (generation !== this.sessionGeneration) {
            // saiu da conta enquanto renovava: apaga o que a renovação gravou
            this.oauth.logOut(true);
            return false;
          }
          return this.oauth.hasValidAccessToken();
        })
        .catch(() => false)
        .finally(() => {
          this.refreshInFlight = null;
        });
    }
    return this.refreshInFlight;
  }

  isLoggedIn(): boolean {
    return this.oauth.hasValidAccessToken();
  }

  getMe(): Promise<MeProfile> {
    return new Promise((resolve, reject) => {
      this.http.get<MeProfile>(`${environment.apiUrl}/me`).subscribe({
        next: (body) => resolve(body),
        error: (err) => reject(err),
      });
    });
  }

  patchMe(phone: string): Promise<MeProfile> {
    return new Promise((resolve, reject) => {
      this.http
        .patch<MeProfile>(`${environment.apiUrl}/me`, { phone })
        .subscribe({
          next: (body) => resolve(body),
          error: (err) => reject(err),
        });
    });
  }

  /** Após login OIDC: início ou completar telefone. */
  async continueAfterLogin(): Promise<void> {
    if (!this.isLoggedIn()) {
      return;
    }
    if (!this.continueAfterLoginInFlight) {
      this.continueAfterLoginInFlight = this.runContinueAfterLogin().finally(() => {
        this.continueAfterLoginInFlight = null;
      });
    }
    await this.continueAfterLoginInFlight;
  }

  private async runContinueAfterLogin(): Promise<void> {
    try {
      const me = await this.getMe();
      if (!me.phone?.trim()) {
        await this.router.navigateByUrl('/entrar/completar', { replaceUrl: true });
        return;
      }
    } catch {
      await this.router.navigateByUrl('/inicio', { replaceUrl: true });
      return;
    }
    const target = await this.resolveAppEntryAfterProfile();
    await this.router.navigateByUrl(target, { replaceUrl: true });
  }

  /** Mesma decisão que `peladaOnboardingGuard` — evita ping-pong via `/inicio`. */
  private async resolveAppEntryAfterProfile(): Promise<string> {
    const pendingInviteToken = this.pendingInvite.consume();
    if (pendingInviteToken) {
      try {
        const joined = await this.peladaApi.redeemInvite(pendingInviteToken);
        this.peladaContext.setActivePelada({
          id: joined.peladaId,
          name: joined.name,
          defaultWeekday: joined.defaultWeekday,
          defaultLocation: joined.defaultLocation ?? '',
          photoPreviewUrl: joined.photoUrl,
        });
        return '/inicio';
      } catch {
        // Convite ficou inválido durante o login (expirou/já usado/etc.) —
        // volta pra tela do convite, que mostra o motivo (L1 do onboarding
        // normal não se aplica aqui: entrada direta é o objetivo da #172).
        return `/convite/${pendingInviteToken}`;
      }
    }
    if (this.peladaContext.hasActivePelada()) {
      return '/inicio';
    }
    try {
      const peladas = await this.peladaApi.listMyPeladas();
      const first = peladas[0];
      if (first) {
        this.peladaContext.setActivePelada({
          id: first.id,
          name: first.name,
          defaultWeekday: first.defaultWeekday,
          defaultLocation: first.defaultLocation ?? '',
          photoPreviewUrl: null,
        });
        return '/inicio';
      }
    } catch {
      /* API indisponível — segue para criar pelada. */
    }
    return '/onboarding/pelada';
  }

  private async ensureDiscovery(): Promise<void> {
    if (!this.configured) {
      this.oauth.configure(buildAuthConfig());
      this.configured = true;
    }
    if (!this.oauth.tokenEndpoint) {
      await this.oauth.loadDiscoveryDocument();
    }
  }
}

/**
 * Issue #224 — `POST {issuer}/protocol/openid-connect/logout` com o refresh
 * token encerra a sessão do usuário no Keycloak (cliente público: só
 * `client_id`). Usa `fetch` (fora do interceptor de Bearer) com `keepalive`
 * pra terminar mesmo se a página navegar.
 */
export async function endKeycloakSession(
  issuer: string,
  clientId: string,
  refreshToken: string,
  fetchFn: typeof fetch = (...args) => fetch(...args),
): Promise<void> {
  const body = new URLSearchParams({ client_id: clientId, refresh_token: refreshToken });
  const res = await fetchFn(`${issuer.replace(/\/$/, '')}/protocol/openid-connect/logout`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: body.toString(),
    keepalive: true,
  });
  if (!res.ok) {
    throw new Error(`Keycloak logout falhou: ${res.status}`);
  }
}

/** Issue #267 — Keycloak recusou a sessão longa ("Offline tokens not allowed"). */
export function isOfflineNotAllowed(err: unknown): boolean {
  const body = (err as { error?: { error?: string; error_description?: string } })?.error;
  return (
    body?.error === 'not_allowed' ||
    /offline tokens not allowed/i.test(body?.error_description ?? '')
  );
}

export function withoutOfflineAccess(scope: string | undefined): string {
  return (scope ?? '').split(/\s+/).filter((s) => s && s !== 'offline_access').join(' ');
}
