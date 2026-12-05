import { environment } from '../../../environments/environment';
import { nativeDevice } from './native-device';

/**
 * Compartilhar e vibrar funcionando igual no navegador e no app nativo.
 *
 * No app (Android/iOS) o conteúdo roda numa WebView em `https://localhost`:
 * `navigator.share` não existe na WebView do Android e baixar um Blob por
 * `<a download>` não salva nada. Por isso, no app, tudo passa pelos plugins
 * nativos (`@capacitor/share`, `@capacitor/filesystem`, `@capacitor/haptics`).
 */

export type ShareOutcome = 'shared' | 'cancelled' | 'unavailable';

/** Há algum menu de compartilhar (nativo do app ou Web Share do navegador)? */
export function canShare(): boolean {
  if (nativeDevice.isNative()) {
    return true;
  }
  return typeof navigator !== 'undefined' && typeof navigator.share === 'function';
}

/**
 * Origem pública do web app para montar links que outras pessoas vão abrir
 * (convite). No app nativo `window.location.origin` é `https://localhost`,
 * que não abre no celular de quem recebe; usa a URL pública do build.
 *
 * Sem `webUrl` configurada (ex.: `npm run build:mobile` sem o overlay de
 * staging), devolve `null` em vez de cair em `https://localhost` — gerar um
 * link assim é pior do que não gerar nenhum.
 */
export function publicWebOrigin(): string | null {
  const configured = (environment.webUrl ?? '').replace(/\/$/, '');
  if (nativeDevice.isNative()) {
    return configured || null;
  }
  return window.location.origin;
}

export async function shareLink(options: {
  title: string;
  text: string;
  url: string;
}): Promise<ShareOutcome> {
  if (nativeDevice.isNative()) {
    return runShare(() =>
      nativeDevice.share({ ...options, dialogTitle: options.title }),
    );
  }
  if (typeof navigator === 'undefined' || typeof navigator.share !== 'function') {
    return 'unavailable';
  }
  return runShare(() => navigator.share(options));
}

export async function shareImage(options: {
  title: string;
  text: string;
  blob: Blob;
  fileName: string;
}): Promise<ShareOutcome> {
  const { title, text, blob, fileName } = options;
  if (nativeDevice.isNative()) {
    return runShare(async () => {
      const uri = await nativeDevice.writeCacheFile(fileName, await blobToBase64(blob));
      await nativeDevice.share({ title, text, files: [uri], dialogTitle: title });
    });
  }
  if (typeof navigator === 'undefined' || typeof navigator.share !== 'function') {
    return 'unavailable';
  }
  const file = new File([blob], fileName, { type: blob.type || 'image/png' });
  const withFile: ShareData = { title, text, files: [file] };
  const payload = navigator.canShare?.(withFile) ? withFile : { title, text };
  return runShare(() => navigator.share(payload));
}

/** Toque leve (marcar presença, trocar jogador). No navegador não faz nada. */
export function hapticTap(): void {
  if (nativeDevice.isNative()) {
    void nativeDevice.impactLight().catch(() => undefined);
  }
}

/** Vibração de sucesso (times sorteados). No navegador não faz nada. */
export function hapticSuccess(): void {
  if (nativeDevice.isNative()) {
    void nativeDevice.notifySuccess().catch(() => undefined);
  }
}

export function blobToBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const result = String(reader.result ?? '');
      const comma = result.indexOf(',');
      resolve(comma >= 0 ? result.slice(comma + 1) : result);
    };
    reader.onerror = () => reject(reader.error ?? new Error('Falha ao ler a imagem'));
    reader.readAsDataURL(blob);
  });
}

async function runShare(action: () => Promise<void>): Promise<ShareOutcome> {
  try {
    await action();
    return 'shared';
  } catch {
    // Usuário fechou o menu (AbortError no web, "Share canceled" no nativo)
    // ou o sistema recusou: em ambos os casos não há o que mostrar de erro.
    return 'cancelled';
  }
}
