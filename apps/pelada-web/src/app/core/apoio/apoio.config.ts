import { InjectionToken, inject } from '@angular/core';
import { type CanActivateFn, Router } from '@angular/router';
import { Capacitor } from '@capacitor/core';
import { environment } from '../../../environments/environment';

/**
 * Colaboração voluntária ao app ("Apoie o VamoPlay").
 *
 * Regras de produto (decisão do mantenedor):
 * - É doação: não libera recurso, selo nem nada em troca.
 * - Só aparece na versão web/PWA. Nos apps de loja (Capacitor) fica escondida,
 *   porque Google Play e App Store exigem a cobrança da própria loja para
 *   pagamentos dentro do app.
 * - Só aparece se o deploy configurar a chave Pix (PELADA_APOIO_PIX_*).
 */
export type ApoioPixConfig = { key: string; name: string; city: string };

type EnvWithApoio = { apoio?: { pixKey?: string; pixName?: string; pixCity?: string } };

export function apoioPixConfig(
  env: EnvWithApoio = environment as EnvWithApoio,
  isNative: () => boolean = () => Capacitor.isNativePlatform(),
): ApoioPixConfig | null {
  const a = env.apoio;
  const key = a?.pixKey?.trim();
  const name = a?.pixName?.trim();
  const city = a?.pixCity?.trim();
  if (!key || !name || !city || isNative()) {
    return null;
  }
  return { key, name, city };
}

/** Config resolvida do Pix de apoio (null = apoio indisponível). Injetável para testes. */
export const APOIO_PIX_CONFIG = new InjectionToken<ApoioPixConfig | null>('APOIO_PIX_CONFIG', {
  providedIn: 'root',
  factory: () => apoioPixConfig(),
});

/** Sem Pix configurado (ou no app nativo), `/apoie` volta para o início. */
export const apoioDisponivelGuard: CanActivateFn = () =>
  inject(APOIO_PIX_CONFIG) ? true : inject(Router).createUrlTree(['/inicio']);
