import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { OAuthService } from 'angular-oauth2-oidc';
import { AuthService } from './auth.service';

export const authGuard: CanActivateFn = async () => {
  const oauth = inject(OAuthService);
  const router = inject(Router);
  if (oauth.hasValidAccessToken()) {
    return true;
  }
  // Issue #267 — token de acesso vencido com o app fechado: renova com o
  // refresh token guardado em vez de mandar pro login.
  if (await inject(AuthService).ensureFreshToken()) {
    return true;
  }
  return router.createUrlTree(['/entrar']);
};
