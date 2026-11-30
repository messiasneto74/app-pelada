import { HttpErrorResponse, HttpInterceptorFn, HttpRequest } from '@angular/common/http';
import { inject } from '@angular/core';
import { Router } from '@angular/router';
import { OAuthService } from 'angular-oauth2-oidc';
import { catchError, from, switchMap, throwError } from 'rxjs';
import { environment } from '../../environments/environment';
import { AuthService } from './auth.service';

const withBearer = (req: HttpRequest<unknown>, token: string) =>
  req.clone({ setHeaders: { Authorization: `Bearer ${token}` } });

/**
 * Anexa JWT Keycloak nas chamadas à API (F0-6).
 *
 * Issue #267 — continua logado: com o token de acesso vencido (app ficou
 * fechado ou parado), renova com o refresh token antes de chamar; se a API
 * ainda responder 401, renova uma vez e tenta de novo. Só manda pro login
 * quando não dá mais pra renovar (saiu da conta, sessão revogada, 30 dias
 * sem abrir o app).
 */
export const authBearerInterceptor: HttpInterceptorFn = (req, next) => {
  const apiBase = environment.apiUrl.replace(/\/$/, '');
  const url = req.url.replace(/\/$/, '');
  if (!url.startsWith(apiBase)) {
    return next(req);
  }

  const oauth = inject(OAuthService);
  const auth = inject(AuthService);
  const router = inject(Router);

  const goToLogin = () => {
    if (router.url !== '/entrar') {
      oauth.logOut(true);
      void router.navigateByUrl('/entrar');
    }
  };

  const send = (token: string | null) =>
    next(token ? withBearer(req, token) : req).pipe(
      catchError((err: unknown) => {
        if (!(err instanceof HttpErrorResponse) || err.status !== 401 || !token) {
          return throwError(() => err);
        }
        // 401 com token: tenta renovar uma vez e repetir a chamada.
        return from(auth.ensureFreshToken(true)).pipe(
          switchMap((ok) => {
            const fresh = oauth.getAccessToken();
            if (!ok || !fresh || fresh === token) {
              goToLogin();
              return throwError(() => err);
            }
            // Renovou e a API recusou de novo: a sessão acabou de verdade.
            return next(withBearer(req, fresh)).pipe(
              catchError((retryErr: unknown) => {
                if (retryErr instanceof HttpErrorResponse && retryErr.status === 401) {
                  goToLogin();
                }
                return throwError(() => retryErr);
              }),
            );
          }),
        );
      }),
    );

  if (!oauth.getAccessToken() && !oauth.getRefreshToken()) {
    return next(req);
  }
  if (oauth.hasValidAccessToken()) {
    return send(oauth.getAccessToken());
  }
  // Token de acesso vencido: renova antes de chamar.
  return from(auth.ensureFreshToken()).pipe(
    switchMap((ok) => send(ok ? oauth.getAccessToken() : oauth.getAccessToken() || null)),
  );
};
