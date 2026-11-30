import { TestBed } from '@angular/core/testing';
import { Router, UrlTree } from '@angular/router';
import { OAuthService } from 'angular-oauth2-oidc';
import { authGuard } from './auth.guard';
import { AuthService } from './auth.service';

describe('authGuard', () => {
  let oauth: { hasValidAccessToken: jasmine.Spy };
  let auth: { ensureFreshToken: jasmine.Spy };
  let router: { createUrlTree: jasmine.Spy };
  const tree = {} as UrlTree;

  const runGuard = () =>
    TestBed.runInInjectionContext(() => authGuard({} as never, {} as never)) as Promise<boolean | UrlTree>;

  beforeEach(() => {
    oauth = { hasValidAccessToken: jasmine.createSpy('hasValidAccessToken') };
    auth = { ensureFreshToken: jasmine.createSpy('ensureFreshToken').and.resolveTo(false) };
    router = { createUrlTree: jasmine.createSpy('createUrlTree').and.returnValue(tree) };

    TestBed.configureTestingModule({
      providers: [
        { provide: OAuthService, useValue: oauth },
        { provide: AuthService, useValue: auth },
        { provide: Router, useValue: router },
      ],
    });
  });

  it('allows when access token is valid', async () => {
    oauth.hasValidAccessToken.and.returnValue(true);
    expect(await runGuard()).toBe(true);
    expect(auth.ensureFreshToken).not.toHaveBeenCalled();
  });

  it('#267 token vencido mas renovável: entra sem pedir login', async () => {
    oauth.hasValidAccessToken.and.returnValue(false);
    auth.ensureFreshToken.and.resolveTo(true);
    expect(await runGuard()).toBe(true);
    expect(router.createUrlTree).not.toHaveBeenCalled();
  });

  it('redirects to entrar when not authenticated', async () => {
    oauth.hasValidAccessToken.and.returnValue(false);
    expect(await runGuard()).toBe(tree);
    expect(router.createUrlTree).toHaveBeenCalledWith(['/entrar']);
  });
});
