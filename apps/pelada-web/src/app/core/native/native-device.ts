import { Capacitor } from '@capacitor/core';
import { Directory, Filesystem } from '@capacitor/filesystem';
import { Haptics, ImpactStyle, NotificationType } from '@capacitor/haptics';
import { Share } from '@capacitor/share';

/**
 * Recursos nativos do app empacotado (Capacitor): menu de compartilhar do
 * sistema, arquivo temporário para compartilhar imagem e vibração.
 *
 * Como em `auth/native-bridge.ts`, os plugins Capacitor são `Proxy` que criam
 * uma função nova a cada acesso, então `spyOn(Share, 'share')` não pega nada
 * em teste. Este objeto expõe métodos reais (spyable) por cima deles.
 */
export const nativeDevice = {
  isNative(): boolean {
    return Capacitor.isNativePlatform();
  },
  async share(options: {
    title?: string;
    text?: string;
    url?: string;
    files?: string[];
    dialogTitle?: string;
  }): Promise<void> {
    await Share.share(options);
  },
  /** Grava no cache do app e devolve a URI `file://` que o menu de compartilhar aceita. */
  async writeCacheFile(fileName: string, base64Data: string): Promise<string> {
    const result = await Filesystem.writeFile({
      path: fileName,
      data: base64Data,
      directory: Directory.Cache,
    });
    return result.uri;
  },
  async impactLight(): Promise<void> {
    await Haptics.impact({ style: ImpactStyle.Light });
  },
  async notifySuccess(): Promise<void> {
    await Haptics.notification({ type: NotificationType.Success });
  },
};
