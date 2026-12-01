import { TestBed } from '@angular/core/testing';
import { Router } from '@angular/router';
import { HttpClient } from '@angular/common/http';
import { Capacitor } from '@capacitor/core';
import { OAuthService } from 'angular-oauth2-oidc';
import { of, throwError } from 'rxjs';
import {
  AuthService,
  endKeycloakSession,
  isOfflineNotAllowed,
  withoutOfflineAccess,
  mapPasswordLoginError,
  mapRegisterError,
} from './auth.service';
import { nativeBridge } from './native-bridge';
import { PeladaApiService } from '../core/pelada/pelada-api.service';
import { PeladaContextService } from '../core/pelada/pelada-context.service';
import { PendingInviteService } from '../core/pelada/pending-invite.service';

describe('mapPasswordLoginError', () => {
  it('credenciais inválidas', () => {
    expect(
      mapPasswordLoginError({ status: 401, error: { error: 'invalid_grant' } }),
    ).toContain('incorretos');
  });

  it('client sem Direct Access Grants', () => {
    expect(
      mapPasswordLoginError({
        status: 400,
        error: { error: 'unauthorized_client' },
      }),
    ).toContain('Direct Access Grants');
  });

  it('rede / IdP fora', () => {
    expect(mapPasswordLoginError({ status: 0 })).toContain('Keycloak');
  });
});

describe('mapRegisterError', () => {
  it('conflito de e-mail', () => {
    expect(mapRegisterError({ status: 409 })).toContain('Já existe');
  });

  it('validação', () => {
    expect(
      mapRegisterError({
        status: 400,
        error: { message: 'email must be an email' },
      }),
    ).toContain('email must be an email');
  });
});

describe('AuthService.loginWithPassword', () => {
  let service: AuthService;
  let oauth: {
    fetchTokenUsingPasswordFlowAndLoadUserProfile: jasmine.Spy;
    loadDiscoveryDocument: jasmine.Spy;
    tokenEndpoint: string;
    getIdentityClaims: jasmine.Spy;
    configure: jasmine.Spy;
    initLoginFlow: jasmine.Spy;
    oidc: boolean;
  };
  let peladaContext: { refreshFromStorage: jasmine.Spy };

  beforeEach(() => {
    oauth = {
      fetchTokenUsingPasswordFlowAndLoadUserProfile: jasmine
        .createSpy('fetchTokenUsingPasswordFlowAndLoadUserProfile')
        .and.resolveTo({}),
      loadDiscoveryDocument: jasmine
        .createSpy('loadDiscoveryDocument')
        .and.resolveTo({}),
      tokenEndpoint: 'http://keycloak/token',
      getIdentityClaims: jasmine
        .createSpy('getIdentityClaims')
        .and.returnValue({ sub: 'keycloak-sub-login' }),
      configure: jasmine.createSpy('configure'),
      initLoginFlow: jasmine.createSpy('initLoginFlow'),
      oidc: true,
    };
    peladaContext = {
      refreshFromStorage: jasmine.createSpy('refreshFromStorage'),
    };

    TestBed.configureTestingModule({
      providers: [
        AuthService,
        { provide: OAuthService, useValue: oauth },
        {
          provide: HttpClient,
          useValue: {
            get: jasmine.createSpy('get'),
            post: jasmine.createSpy('post'),
          },
        },
        {
          provide: Router,
          useValue: {
            navigateByUrl: jasmine.createSpy('navigateByUrl').and.resolveTo(true),
          },
        },
        { provide: PeladaContextService, useValue: peladaContext },
        {
          provide: PeladaApiService,
          useValue: { listMyPeladas: jasmine.createSpy('listMyPeladas') },
        },
      ],
    });
    service = TestBed.inject(AuthService);
  });

  it('carrega user profile no password grant (sub disponível)', async () => {
    await service.loginWithPassword(' dev@pelada.local ', 'pass-ok');
    expect(oauth.fetchTokenUsingPasswordFlowAndLoadUserProfile).toHaveBeenCalledWith(
      'dev@pelada.local',
      'pass-ok',
    );
    expect(oauth.getIdentityClaims()).toEqual(
      jasmine.objectContaining({ sub: 'keycloak-sub-login' }),
    );
    expect(peladaContext.refreshFromStorage).toHaveBeenCalled();
  });

  it('desliga oidc só durante o grant password, restaurando depois (issue #193)', async () => {
    let oidcDuringCall: boolean | undefined;
    oauth.fetchTokenUsingPasswordFlowAndLoadUserProfile.and.callFake(() => {
      oidcDuringCall = oauth.oidc;
      return Promise.resolve({});
    });

    await service.loginWithPassword('dev@pelada.local', 'pass-ok');

    expect(oidcDuringCall).toBe(false);
    expect(oauth.oidc).toBe(true);
  });

  it('restaura oidc mesmo quando o grant password falha', async () => {
    oauth.fetchTokenUsingPasswordFlowAndLoadUserProfile.and.rejectWith(
      new Error('invalid_grant'),
    );

    await expectAsync(
      service.loginWithPassword('dev@pelada.local', 'senha-errada'),
    ).toBeRejected();

    expect(oauth.oidc).toBe(true);
  });

  it('loginWithGoogle inicia o code flow com kc_idp_hint=google', async () => {
    await service.loginWithGoogle();
    expect(oauth.initLoginFlow).toHaveBeenCalledWith('', { kc_idp_hint: 'google' });
  });

  it('loginWithApple inicia o code flow com kc_idp_hint=apple (#283)', async () => {
    await service.loginWithApple();
    expect(oauth.initLoginFlow).toHaveBeenCalledWith('', { kc_idp_hint: 'apple' });
  });
});

describe('AuthService — deep link nativo (Capacitor)', () => {
  let service: AuthService;
  let oauth: {
    tryLoginCodeFlow: jasmine.Spy;
    loadDiscoveryDocumentAndTryLogin: jasmine.Spy;
    setupAutomaticSilentRefresh?: jasmine.Spy;
    getRefreshToken?: jasmine.Spy;
    hasValidAccessToken: jasmine.Spy;
    getIdentityClaims: jasmine.Spy;
    configure: jasmine.Spy;
    events: { subscribe: jasmine.Spy };
  };
  let peladaContext: { refreshFromStorage: jasmine.Spy };
  let appUrlOpenCallback: ((event: { url: string }) => void) | undefined;
  const originalIsNativePlatform = Capacitor.isNativePlatform;

  beforeEach(() => {
    appUrlOpenCallback = undefined;
    Capacitor.isNativePlatform = () => true;
    spyOn(nativeBridge, 'onAppUrlOpen').and.callFake((cb) => {
      appUrlOpenCallback = cb;
    });
    spyOn(nativeBridge, 'closeSystemBrowser').and.resolveTo();

    oauth = {
      tryLoginCodeFlow: jasmine.createSpy('tryLoginCodeFlow').and.resolveTo(),
      loadDiscoveryDocumentAndTryLogin: jasmine
        .createSpy('loadDiscoveryDocumentAndTryLogin')
        .and.resolveTo(),
      hasValidAccessToken: jasmine.createSpy('hasValidAccessToken').and.returnValue(true),
      getIdentityClaims: jasmine.createSpy('getIdentityClaims').and.returnValue({}),
      configure: jasmine.createSpy('configure'),
      events: { subscribe: jasmine.createSpy('subscribe') },
      setupAutomaticSilentRefresh: jasmine.createSpy('setupAutomaticSilentRefresh'),
      getRefreshToken: jasmine.createSpy('getRefreshToken').and.returnValue(null),
    };
    peladaContext = {
      refreshFromStorage: jasmine.createSpy('refreshFromStorage'),
    };

    TestBed.configureTestingModule({
      providers: [
        AuthService,
        { provide: OAuthService, useValue: oauth },
        { provide: HttpClient, useValue: { get: jasmine.createSpy('get') } },
        { provide: Router, useValue: { navigateByUrl: jasmine.createSpy('navigateByUrl').and.resolveTo(true) } },
        { provide: PeladaContextService, useValue: peladaContext },
        { provide: PeladaApiService, useValue: { listMyPeladas: jasmine.createSpy('listMyPeladas') } },
      ],
    });
    service = TestBed.inject(AuthService);
  });

  afterEach(() => {
    Capacitor.isNativePlatform = originalIsNativePlatform;
  });

  it('captura o retorno do navegador do sistema e completa o code flow', async () => {
    await service.init();
    expect(nativeBridge.onAppUrlOpen).toHaveBeenCalledWith(jasmine.any(Function));

    appUrlOpenCallback?.({
      url: 'com.messiasneto.vamoplay://callback?code=abc123&state=xyz',
    });
    await Promise.resolve();
    await Promise.resolve();

    expect(nativeBridge.closeSystemBrowser).toHaveBeenCalled();
    expect(oauth.tryLoginCodeFlow).toHaveBeenCalledWith({
      customHashFragment: '?code=abc123&state=xyz',
    });
    expect(peladaContext.refreshFromStorage).toHaveBeenCalled();
  });

  it('ignora URLs que não são o callback OIDC', async () => {
    await service.init();
    appUrlOpenCallback?.({ url: 'com.messiasneto.vamoplay://outra-coisa' });
    await Promise.resolve();
    expect(oauth.tryLoginCodeFlow).not.toHaveBeenCalled();
  });
});

describe('AuthService.continueAfterLogin', () => {
  let service: AuthService;
  let oauth: { hasValidAccessToken: jasmine.Spy };
  let http: { get: jasmine.Spy };
  let router: { navigateByUrl: jasmine.Spy };
  let peladaContext: {
    hasActivePelada: jasmine.Spy;
    setActivePelada: jasmine.Spy;
  };
  let peladaApi: { listMyPeladas: jasmine.Spy };

  beforeEach(() => {
    oauth = {
      hasValidAccessToken: jasmine
        .createSpy('hasValidAccessToken')
        .and.returnValue(true),
    };
    http = { get: jasmine.createSpy('get') };
    router = {
      navigateByUrl: jasmine
        .createSpy('navigateByUrl')
        .and.resolveTo(true),
    };
    peladaContext = {
      hasActivePelada: jasmine.createSpy('hasActivePelada').and.returnValue(false),
      setActivePelada: jasmine.createSpy('setActivePelada'),
    };
    peladaApi = {
      listMyPeladas: jasmine.createSpy('listMyPeladas').and.resolveTo([]),
    };

  TestBed.configureTestingModule({
      providers: [
        AuthService,
        { provide: OAuthService, useValue: oauth },
        { provide: HttpClient, useValue: http },
        { provide: Router, useValue: router },
        {
          provide: PeladaContextService,
          useValue: {
            refreshFromStorage: () => {},
            ...peladaContext,
          },
        },
        { provide: PeladaApiService, useValue: peladaApi },
      ],
    });
    service = TestBed.inject(AuthService);
  });

  it('vai para /entrar/completar sem telefone', async () => {
    http.get.and.returnValue(
      of({
        id: '1',
        keycloakSub: 'sub',
        email: 'a@b.com',
        phone: null,
      }),
    );
    await service.continueAfterLogin();
    expect(router.navigateByUrl).toHaveBeenCalledWith('/entrar/completar', {
      replaceUrl: true,
    });
  });

  it('vai para /inicio com telefone e pelada na API', async () => {
    http.get.and.returnValue(
      of({
        id: '1',
        keycloakSub: 'sub',
        email: 'a@b.com',
        phone: '11999990000',
      }),
    );
    peladaApi.listMyPeladas.and.resolveTo([
      {
        id: 'p1',
        name: 'Pelada',
        defaultWeekday: 6,
        defaultLocation: 'Campo',
      },
    ]);
    await service.continueAfterLogin();
    expect(peladaContext.setActivePelada).toHaveBeenCalled();
    expect(router.navigateByUrl).toHaveBeenCalledWith('/inicio', {
      replaceUrl: true,
    });
  });

  it('vai para onboarding/pelada sem pelada ativa', async () => {
    http.get.and.returnValue(
      of({
        id: '1',
        keycloakSub: 'sub',
        email: 'a@b.com',
        phone: '11999990000',
      }),
    );
    peladaApi.listMyPeladas.and.resolveTo([]);
    await service.continueAfterLogin();
    expect(router.navigateByUrl).toHaveBeenCalledWith('/onboarding/pelada', {
      replaceUrl: true,
    });
  });

  it('vai para /inicio quando /me falha (guard não deve devolver a /entrar)', async () => {
    http.get.and.returnValue(throwError(() => new Error('api')));
    await service.continueAfterLogin();
    expect(router.navigateByUrl).toHaveBeenCalledWith('/inicio', {
      replaceUrl: true,
    });
  });

  describe('convite pendente (issue #172)', () => {
    let pendingInvite: PendingInviteService;

    beforeEach(() => {
      pendingInvite = TestBed.inject(PendingInviteService);
      http.get.and.returnValue(
        of({ id: '1', keycloakSub: 'sub', email: 'a@b.com', phone: '11999990000' }),
      );
    });

    it('resgata o convite pendente após login e entra direto na pelada', async () => {
      pendingInvite.set('tok-1');
      (peladaApi as unknown as { redeemInvite: jasmine.Spy }).redeemInvite =
        jasmine.createSpy('redeemInvite').and.resolveTo({
          peladaId: 'pel-convite',
          name: 'Pelada Convidada',
          photoUrl: null,
          defaultWeekday: 3,
          defaultLocation: 'Quadra Y',
        });

      await service.continueAfterLogin();

      expect(
        (peladaApi as unknown as { redeemInvite: jasmine.Spy }).redeemInvite,
      ).toHaveBeenCalledWith('tok-1');
      expect(peladaContext.setActivePelada).toHaveBeenCalledWith(
        jasmine.objectContaining({ id: 'pel-convite', name: 'Pelada Convidada' }),
      );
      expect(router.navigateByUrl).toHaveBeenCalledWith('/inicio', {
        replaceUrl: true,
      });
      expect(pendingInvite.consume()).toBeNull();
    });

    it('convite inválido durante o login volta pra tela do convite', async () => {
      pendingInvite.set('tok-x');
      (peladaApi as unknown as { redeemInvite: jasmine.Spy }).redeemInvite =
        jasmine.createSpy('redeemInvite').and.rejectWith({ status: 410 });

      await service.continueAfterLogin();

      expect(router.navigateByUrl).toHaveBeenCalledWith('/convite/tok-x', {
        replaceUrl: true,
      });
      expect(peladaContext.setActivePelada).not.toHaveBeenCalled();
    });
  });
});

describe('Issue #224 — sair também no Keycloak', () => {
  it('endKeycloakSession faz POST no logout do realm com client_id e refresh_token', async () => {
    const fetchFn = jasmine
      .createSpy('fetch')
      .and.resolveTo(new Response(null, { status: 204 }));
    await endKeycloakSession('http://kc/realms/pelada/', 'pelada-web', 'rt-123', fetchFn);
    const [url, init] = fetchFn.calls.mostRecent().args as [string, RequestInit];
    expect(url).toBe('http://kc/realms/pelada/protocol/openid-connect/logout');
    expect(init.method).toBe('POST');
    const body = new URLSearchParams(init.body as string);
    expect(body.get('client_id')).toBe('pelada-web');
    expect(body.get('refresh_token')).toBe('rt-123');
  });

  it('endKeycloakSession rejeita quando o Keycloak responde erro', async () => {
    const fetchFn = jasmine
      .createSpy('fetch')
      .and.resolveTo(new Response(null, { status: 400 }));
    await expectAsync(
      endKeycloakSession('http://kc/realms/pelada', 'pelada-web', 'rt', fetchFn),
    ).toBeRejected();
  });

  function setup(refreshToken: string | null) {
    const oauth = {
      getRefreshToken: jasmine.createSpy('getRefreshToken').and.returnValue(refreshToken),
      issuer: 'http://kc/realms/pelada',
      clientId: 'pelada-web',
      logOut: jasmine.createSpy('logOut'),
      configure: jasmine.createSpy('configure'),
    };
    const router = { navigateByUrl: jasmine.createSpy('navigateByUrl').and.resolveTo(true) };
    const peladaContext = { clearActivePelada: jasmine.createSpy('clearActivePelada') };
    TestBed.configureTestingModule({
      providers: [
        AuthService,
        { provide: OAuthService, useValue: oauth },
        { provide: HttpClient, useValue: { get: jasmine.createSpy('get'), post: jasmine.createSpy('post') } },
        { provide: Router, useValue: router },
        { provide: PeladaContextService, useValue: peladaContext },
        { provide: PeladaApiService, useValue: { listMyPeladas: jasmine.createSpy('listMyPeladas') } },
      ],
    });
    return { service: TestBed.inject(AuthService), oauth, router, peladaContext };
  }

  it('logout encerra a sessão no Keycloak, apaga tokens locais e vai pra /entrar', async () => {
    const fetchSpy = spyOn(window, 'fetch').and.resolveTo(new Response(null, { status: 204 }));
    const { service, oauth, router, peladaContext } = setup('rt-abc');
    await service.logout();
    expect(peladaContext.clearActivePelada).toHaveBeenCalled();
    expect(oauth.logOut).toHaveBeenCalledWith(true);
    expect(router.navigateByUrl).toHaveBeenCalledWith('/entrar');
    expect(fetchSpy).toHaveBeenCalledTimes(1);
    const [url, init] = fetchSpy.calls.mostRecent().args as [string, RequestInit];
    expect(url).toBe('http://kc/realms/pelada/protocol/openid-connect/logout');
    expect(new URLSearchParams(init.body as string).get('refresh_token')).toBe('rt-abc');
  });

  it('logout com Keycloak fora do ar ainda sai do app (sem erro)', async () => {
    spyOn(window, 'fetch').and.rejectWith(new TypeError('Failed to fetch'));
    const { service, oauth, router } = setup('rt-abc');
    await expectAsync(service.logout()).toBeResolved();
    expect(oauth.logOut).toHaveBeenCalledWith(true);
    expect(router.navigateByUrl).toHaveBeenCalledWith('/entrar');
  });

  it('logout sem refresh token não chama o Keycloak', async () => {
    const fetchSpy = spyOn(window, 'fetch');
    const { service, oauth } = setup(null);
    await service.logout();
    expect(oauth.logOut).toHaveBeenCalledWith(true);
    expect(fetchSpy).not.toHaveBeenCalled();
  });
});

describe('AuthService.ensureFreshToken (issue #267 — continua logado)', () => {
  function setup(o: Record<string, unknown>) {
    TestBed.configureTestingModule({
      providers: [
        AuthService,
        { provide: OAuthService, useValue: { configure: jasmine.createSpy('configure'), tokenEndpoint: 'http://kc/token', ...o } },
        { provide: HttpClient, useValue: { get: jasmine.createSpy('get'), post: jasmine.createSpy('post') } },
        { provide: Router, useValue: { navigateByUrl: jasmine.createSpy('navigateByUrl').and.resolveTo(true) } },
        { provide: PeladaContextService, useValue: { refreshFromStorage: jasmine.createSpy('r') } },
        { provide: PeladaApiService, useValue: { listMyPeladas: jasmine.createSpy('l') } },
      ],
    });
    return TestBed.inject(AuthService);
  }

  it('token válido: não renova', async () => {
    const refreshToken = jasmine.createSpy('refreshToken');
    const svc = setup({ hasValidAccessToken: () => true, getRefreshToken: () => 'rt', refreshToken });
    expect(await svc.ensureFreshToken()).toBeTrue();
    expect(refreshToken).not.toHaveBeenCalled();
  });

  it('token vencido + refresh guardado: renova uma vez só, mesmo com várias chamadas juntas', async () => {
    let valid = false;
    const refreshToken = jasmine.createSpy('refreshToken').and.callFake(async () => {
      valid = true;
    });
    const svc = setup({ hasValidAccessToken: () => valid, getRefreshToken: () => 'rt', refreshToken });
    const [a, b] = await Promise.all([svc.ensureFreshToken(), svc.ensureFreshToken()]);
    expect([a, b]).toEqual([true, true]);
    expect(refreshToken).toHaveBeenCalledTimes(1);
  });

  it('sem refresh token (nunca entrou ou saiu da conta): false', async () => {
    const svc = setup({ hasValidAccessToken: () => false, getRefreshToken: () => null, refreshToken: jasmine.createSpy('r') });
    expect(await svc.ensureFreshToken()).toBeFalse();
  });

  it('refresh recusado pelo Keycloak (sessão revogada): false', async () => {
    const svc = setup({
      hasValidAccessToken: () => false,
      getRefreshToken: () => 'rt',
      refreshToken: jasmine.createSpy('r').and.rejectWith(new Error('invalid_grant')),
    });
    expect(await svc.ensureFreshToken()).toBeFalse();
  });
});

describe('Issue #267 — login sem sessão longa permitida e saída durante renovação', () => {
  it('isOfflineNotAllowed / withoutOfflineAccess', () => {
    expect(isOfflineNotAllowed({ error: { error: 'not_allowed' } })).toBeTrue();
    expect(isOfflineNotAllowed({ error: { error_description: 'Offline tokens not allowed for the user or client' } })).toBeTrue();
    expect(isOfflineNotAllowed({ error: { error: 'invalid_grant' } })).toBeFalse();
    expect(withoutOfflineAccess('openid profile email offline_access')).toBe('openid profile email');
  });

  function setup(o: Record<string, unknown>) {
    TestBed.configureTestingModule({
      providers: [
        AuthService,
        { provide: OAuthService, useValue: { configure: jasmine.createSpy('configure'), tokenEndpoint: 'http://kc/token', oidc: true, ...o } },
        { provide: HttpClient, useValue: { get: jasmine.createSpy('get'), post: jasmine.createSpy('post') } },
        { provide: Router, useValue: { navigateByUrl: jasmine.createSpy('navigateByUrl').and.resolveTo(true) } },
        { provide: PeladaContextService, useValue: { refreshFromStorage: jasmine.createSpy('r'), clearActivePelada: jasmine.createSpy('c') } },
        { provide: PeladaApiService, useValue: { listMyPeladas: jasmine.createSpy('l') } },
      ],
    });
    return TestBed.inject(AuthService);
  }

  it('conta sem offline_access: tenta de novo sem a sessão longa e entra', async () => {
    const scopes: string[] = [];
    const oauth: Record<string, unknown> = { scope: 'openid profile email offline_access' };
    oauth['fetchTokenUsingPasswordFlowAndLoadUserProfile'] = jasmine
      .createSpy('fetch')
      .and.callFake(async function (this: { scope: string }) {
        scopes.push(this.scope);
        if (this.scope.includes('offline_access')) {
          throw { error: { error: 'not_allowed', error_description: 'Offline tokens not allowed for the user or client' } };
        }
        return {};
      });
    const svc = setup(oauth);
    await svc.loginWithPassword('dev@pelada.local', 'x');
    expect(scopes).toEqual(['openid profile email offline_access', 'openid profile email']);
    expect((TestBed.inject(OAuthService) as unknown as { scope: string }).scope).toBe(
      'openid profile email offline_access',
    );
  });

  it('recusa sem CORS (status 0 no navegador): também tenta sem a sessão longa', async () => {
    const fetch = jasmine
      .createSpy('fetch')
      .and.callFake(async function (this: { scope: string }) {
        if (this.scope.includes('offline_access')) throw { status: 0 };
        return {};
      });
    const svc = setup({ scope: 'openid offline_access', fetchTokenUsingPasswordFlowAndLoadUserProfile: fetch });
    await svc.loginWithPassword('dev@pelada.local', 'x');
    expect(fetch).toHaveBeenCalledTimes(2);
  });

  it('senha errada continua dando erro (não tenta de novo)', async () => {
    const fetch = jasmine.createSpy('fetch').and.rejectWith({ error: { error: 'invalid_grant' } });
    const svc = setup({ scope: 'openid offline_access', fetchTokenUsingPasswordFlowAndLoadUserProfile: fetch });
    await expectAsync(svc.loginWithPassword('a@b.c', 'x')).toBeRejected();
    expect(fetch).toHaveBeenCalledTimes(1);
  });

  it('"Sair da conta" no meio de uma renovação: a resposta da renovação não religa a sessão', async () => {
    let finish!: () => void;
    const logOut = jasmine.createSpy('logOut');
    spyOn(window, 'fetch').and.resolveTo(new Response(null, { status: 204 }));
    const svc = setup({
      hasValidAccessToken: () => false,
      getRefreshToken: () => 'rt',
      issuer: 'http://kc/realms/pelada',
      clientId: 'pelada-web',
      refreshToken: () => new Promise<void>((r) => (finish = r)),
      logOut,
    });
    const pending = svc.ensureFreshToken();
    await new Promise((r) => setTimeout(r, 0));
    await svc.logout();
    finish();
    expect(await pending).toBeFalse();
    expect(logOut).toHaveBeenCalledTimes(2); // no "Sair" e de novo depois da renovação atrasada
  });
});
