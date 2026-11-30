import { HttpClient, provideHttpClient, withInterceptors } from '@angular/common/http';
import {
  HttpTestingController,
  provideHttpClientTesting,
} from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { Router } from '@angular/router';
import { OAuthService } from 'angular-oauth2-oidc';
import { environment } from '../../environments/environment';
import { authBearerInterceptor } from './auth-bearer.interceptor';
import { AuthService } from './auth.service';

const apiMe = `${environment.apiUrl.replace(/\/$/, '')}/me`;
const tick = () => new Promise((r) => setTimeout(r, 0));

describe('authBearerInterceptor', () => {
  let http: HttpClient;
  let httpMock: HttpTestingController;
  let token: string;
  let refresh: string | null;
  let valid: boolean;
  let oauth: {
    getAccessToken: jasmine.Spy;
    getRefreshToken: jasmine.Spy;
    hasValidAccessToken: jasmine.Spy;
    logOut: jasmine.Spy;
  };
  let auth: { ensureFreshToken: jasmine.Spy };
  let router: { url: string; navigateByUrl: jasmine.Spy };

  beforeEach(() => {
    token = '';
    refresh = null;
    valid = true;
    oauth = {
      getAccessToken: jasmine.createSpy('getAccessToken').and.callFake(() => token),
      getRefreshToken: jasmine.createSpy('getRefreshToken').and.callFake(() => refresh),
      hasValidAccessToken: jasmine.createSpy('hasValidAccessToken').and.callFake(() => valid && !!token),
      logOut: jasmine.createSpy('logOut'),
    };
    auth = { ensureFreshToken: jasmine.createSpy('ensureFreshToken').and.resolveTo(false) };
    router = {
      url: '/inicio',
      navigateByUrl: jasmine.createSpy('navigateByUrl').and.resolveTo(true),
    };

    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(withInterceptors([authBearerInterceptor])),
        provideHttpClientTesting(),
        { provide: OAuthService, useValue: oauth },
        { provide: AuthService, useValue: auth },
        { provide: Router, useValue: router },
      ],
    });

    http = TestBed.inject(HttpClient);
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpMock.verify();
  });

  it('adds Bearer for API URLs when token exists', () => {
    token = 'jwt-abc';
    http.get(apiMe).subscribe();
    const req = httpMock.expectOne(apiMe);
    expect(req.request.headers.get('Authorization')).toBe('Bearer jwt-abc');
    req.flush({});
  });

  it('does not add Bearer without token', () => {
    http.get(apiMe).subscribe();
    const req = httpMock.expectOne(apiMe);
    expect(req.request.headers.has('Authorization')).toBe(false);
    req.flush({});
  });

  it('does not add Bearer for non-API URLs', () => {
    token = 'jwt-abc';
    http.get('/assets/config.json').subscribe();
    const req = httpMock.expectOne('/assets/config.json');
    expect(req.request.headers.has('Authorization')).toBe(false);
    req.flush({});
  });

  it('adds Bearer when API path has trailing slash on base URL', () => {
    token = 'jwt-xyz';
    const withSlash = `${environment.apiUrl}/me`;
    http.get(withSlash).subscribe();
    const req = httpMock.expectOne(withSlash);
    expect(req.request.headers.get('Authorization')).toBe('Bearer jwt-xyz');
    req.flush({});
  });

  it('#267 token vencido com refresh guardado: renova antes de chamar (sem pedir login)', async () => {
    token = 'jwt-old';
    valid = false;
    refresh = 'rt';
    auth.ensureFreshToken.and.callFake(async () => {
      token = 'jwt-new';
      valid = true;
      return true;
    });
    http.get(apiMe).subscribe();
    await tick();
    const req = httpMock.expectOne(apiMe);
    expect(req.request.headers.get('Authorization')).toBe('Bearer jwt-new');
    req.flush({});
    expect(oauth.logOut).not.toHaveBeenCalled();
  });

  it('#267 401: renova uma vez e repete a chamada com o token novo', async () => {
    token = 'jwt-revoked';
    refresh = 'rt';
    auth.ensureFreshToken.and.callFake(async () => {
      token = 'jwt-new';
      return true;
    });
    let body: unknown = null;
    http.get(apiMe).subscribe((b) => (body = b));
    httpMock.expectOne(apiMe).flush({ message: 'Unauthorized' }, { status: 401, statusText: 'Unauthorized' });
    await tick();
    const retry = httpMock.expectOne(apiMe);
    expect(retry.request.headers.get('Authorization')).toBe('Bearer jwt-new');
    retry.flush({ ok: true });
    expect(body).toEqual({ ok: true });
    expect(auth.ensureFreshToken).toHaveBeenCalledWith(true);
    expect(oauth.logOut).not.toHaveBeenCalled();
  });

  it('#267 renovou e a API recusou de novo (401): vai pro login', async () => {
    token = 'jwt-revoked';
    refresh = 'rt';
    auth.ensureFreshToken.and.callFake(async () => {
      token = 'jwt-new';
      return true;
    });
    http.get(apiMe).subscribe({ error: () => {} });
    httpMock.expectOne(apiMe).flush({}, { status: 401, statusText: 'Unauthorized' });
    await tick();
    httpMock.expectOne(apiMe).flush({}, { status: 401, statusText: 'Unauthorized' });
    expect(oauth.logOut).toHaveBeenCalledWith(true);
    expect(router.navigateByUrl).toHaveBeenCalledWith('/entrar');
  });

  it('on 401 sem conseguir renovar, logs out and redirects to /entrar', async () => {
    token = 'jwt-expired';
    http.get(apiMe).subscribe({ error: () => {} });
    httpMock.expectOne(apiMe).flush({ message: 'Unauthorized' }, { status: 401, statusText: 'Unauthorized' });
    await tick();

    expect(oauth.logOut).toHaveBeenCalledWith(true);
    expect(router.navigateByUrl).toHaveBeenCalledWith('/entrar');
  });

  it('on 401 already at /entrar, does not redirect again', async () => {
    router.url = '/entrar';
    token = 'jwt-expired';
    http.get(apiMe).subscribe({ error: () => {} });
    httpMock.expectOne(apiMe).flush({ message: 'Unauthorized' }, { status: 401, statusText: 'Unauthorized' });
    await tick();

    expect(oauth.logOut).not.toHaveBeenCalled();
    expect(router.navigateByUrl).not.toHaveBeenCalled();
  });

  it('on non-401 error, does not log out or redirect', () => {
    token = 'jwt-abc';
    http.get(apiMe).subscribe({ error: () => {} });
    const req = httpMock.expectOne(apiMe);
    req.flush({ message: 'Server error' }, { status: 500, statusText: 'Server Error' });

    expect(oauth.logOut).not.toHaveBeenCalled();
    expect(router.navigateByUrl).not.toHaveBeenCalled();
  });
});
