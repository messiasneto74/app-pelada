import { Capacitor } from '@capacitor/core';
import { AuthConfig } from 'angular-oauth2-oidc';
import { environment } from '../../environments/environment';
import { nativeBridge } from './native-bridge';

/** Scheme nativo registrado no Android (`AndroidManifest.xml`) e no iOS (`Info.plist`). */
export const NATIVE_REDIRECT_URI = 'com.messiasneto.vamoplay://callback';

export function buildAuthConfig(): AuthConfig {
  const base = environment.keycloak.url.replace(/\/$/, '');
  const native = Capacitor.isNativePlatform();
  return {
    issuer: `${base}/realms/${environment.keycloak.realm}`,
    redirectUri: native ? NATIVE_REDIRECT_URI : `${window.location.origin}/entrar`,
    clientId: environment.keycloak.clientId,
    responseType: 'code',
    // offline_access: o refresh token não vence com o app fechado (só depois de
    // 30 dias sem abrir) — a pessoa entra uma vez e continua logada (#267).
    scope: 'openid profile email offline_access',
    // Renova o token antes de vencer usando o refresh token (sem iframe).
    useSilentRefresh: false,
    timeoutFactor: 0.75,
    showDebugInformation: !environment.production,
    requireHttps: environment.production,
    strictDiscoveryDocumentValidation: false,
    // No app empacotado, a Google recusa login OAuth dentro da WebView
    // embutida (erro `disallowed_useragent`) — por isso o fluxo precisa
    // abrir o navegador do sistema via @capacitor/browser.
    openUri: native
      ? (uri: string) => {
          void nativeBridge.openInSystemBrowser(uri);
        }
      : (uri: string) => {
          window.location.href = uri;
        },
  };
}
