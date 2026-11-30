import { TestBed } from '@angular/core/testing';
import { OAuthService } from 'angular-oauth2-oidc';
import { PeladaContextService } from './pelada-context.service';
import { ACTIVE_PELADA_STORAGE_KEY } from './active-pelada.model';

describe('PeladaContextService', () => {
  let service: PeladaContextService;
  const storageKey = `${ACTIVE_PELADA_STORAGE_KEY}:user-test`;

  beforeEach(() => {
    localStorage.clear();
    TestBed.configureTestingModule({
      providers: [
        {
          provide: OAuthService,
          useValue: { getIdentityClaims: () => ({ sub: 'user-test' }) },
        },
      ],
    });
    service = TestBed.inject(PeladaContextService);
  });

  afterEach(() => {
    service.clearActivePelada();
  });

  it('persists metadata in localStorage escopado ao usuário', () => {
    service.setActivePelada({
      id: 'p1',
      name: 'Pelada Teste',
      defaultWeekday: 3,
      defaultLocation: 'Campo',
      photoPreviewUrl: null,
    });
    expect(service.hasActivePelada()).toBe(true);
    expect(localStorage.getItem(storageKey)).toContain('Pelada Teste');
    expect(localStorage.getItem(ACTIVE_PELADA_STORAGE_KEY)).toBeNull();

    TestBed.resetTestingModule();
    TestBed.configureTestingModule({
      providers: [
        {
          provide: OAuthService,
          useValue: { getIdentityClaims: () => ({ sub: 'user-test' }) },
        },
      ],
    });
    const reloaded = TestBed.inject(PeladaContextService);
    expect(reloaded.getActivePelada()?.name).toBe('Pelada Teste');
  });

  it('ignora JSON inválido ou incompleto no localStorage', () => {
    localStorage.setItem(storageKey, '{bad');
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({
      providers: [
        {
          provide: OAuthService,
          useValue: { getIdentityClaims: () => ({ sub: 'user-test' }) },
        },
      ],
    });
    expect(TestBed.inject(PeladaContextService).hasActivePelada()).toBe(false);
  });

  it('revoga blob URL ao limpar pelada', () => {
    const revoke = spyOn(URL, 'revokeObjectURL');
    service.setActivePelada({
      id: 'p1',
      name: 'Com foto',
      defaultWeekday: null,
      defaultLocation: '',
      photoPreviewUrl: 'blob:http://localhost/fake',
    });
    service.clearActivePelada();
    expect(revoke).toHaveBeenCalledWith('blob:http://localhost/fake');
  });

  it('refreshFromStorage não apaga pelada ativa só em memória (token após POST /peladas)', () => {
    localStorage.clear();
    service.setActivePelada({
      id: 'p-novo',
      name: 'Pelada recém-criada',
      defaultWeekday: 3,
      defaultLocation: 'Campo',
      photoPreviewUrl: null,
    });
    localStorage.removeItem(storageKey);

    service.refreshFromStorage();

    expect(service.getActivePelada()?.id).toBe('p-novo');
    expect(localStorage.getItem(storageKey)).toContain('Pelada recém-criada');
  });

  it('refreshFromStorage descarta pelada em memória de outro sub (troca de usuário)', () => {
    const oauthMock = {
      getIdentityClaims: jasmine
        .createSpy('getIdentityClaims')
        .and.returnValue({ sub: 'user-a' }),
    };
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({
      providers: [{ provide: OAuthService, useValue: oauthMock }],
    });
    const svcA = TestBed.inject(PeladaContextService);
    svcA.setActivePelada({
      id: 'p-a',
      name: 'Pelada do A',
      defaultWeekday: null,
      defaultLocation: '',
      photoPreviewUrl: null,
    });
    localStorage.removeItem(`${ACTIVE_PELADA_STORAGE_KEY}:user-a`);

    oauthMock.getIdentityClaims.and.returnValue({ sub: 'user-b' });
    svcA.refreshFromStorage();

    expect(svcA.hasActivePelada()).toBe(false);
    expect(localStorage.getItem(`${ACTIVE_PELADA_STORAGE_KEY}:user-b`)).toBeNull();
  });

  it('refreshFromStorage migra chave legacy só com posse na mesma sessão', () => {
    localStorage.clear();
    service.setActivePelada({
      id: 'p-legacy',
      name: 'Pelada legacy',
      defaultWeekday: null,
      defaultLocation: '',
      photoPreviewUrl: null,
    });
    localStorage.removeItem(storageKey);

    service.refreshFromStorage();

    expect(service.getActivePelada()?.id).toBe('p-legacy');
    expect(localStorage.getItem(storageKey)).toContain('p-legacy');
    expect(localStorage.getItem(ACTIVE_PELADA_STORAGE_KEY)).toBeNull();
  });

  it('usa sub do access_token quando getIdentityClaims está vazio (login por senha, issue #193)', () => {
    localStorage.clear();
    const base64url = (s: string) =>
      btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
    const accessToken = [
      base64url(JSON.stringify({ alg: 'RS256' })),
      base64url(JSON.stringify({ sub: 'user-sem-id-token' })),
      'fake-signature',
    ].join('.');

    TestBed.resetTestingModule();
    TestBed.configureTestingModule({
      providers: [
        {
          provide: OAuthService,
          useValue: {
            getIdentityClaims: () => null,
            getAccessToken: () => accessToken,
          },
        },
      ],
    });
    const svc = TestBed.inject(PeladaContextService);
    svc.setActivePelada({
      id: 'p-senha',
      name: 'Pelada via senha',
      defaultWeekday: null,
      defaultLocation: '',
      photoPreviewUrl: null,
    });

    expect(
      localStorage.getItem(`${ACTIVE_PELADA_STORAGE_KEY}:user-sem-id-token`),
    ).toContain('Pelada via senha');
  });

  it('não importa chave legacy para outro sub sem pelada em memória', () => {
    localStorage.clear();
    localStorage.setItem(
      ACTIVE_PELADA_STORAGE_KEY,
      JSON.stringify({
        id: 'p-outro',
        name: 'Pelada alheia',
        defaultWeekday: null,
        defaultLocation: '',
      }),
    );

    service.refreshFromStorage();

    expect(service.hasActivePelada()).toBe(false);
    expect(localStorage.getItem(storageKey)).toBeNull();
    expect(localStorage.getItem(ACTIVE_PELADA_STORAGE_KEY)).toContain('p-outro');
  });
});
