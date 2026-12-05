import { environment } from '../../../environments/environment';
import { nativeDevice } from './native-device';
import {
  blobToBase64,
  canShare,
  hapticSuccess,
  hapticTap,
  publicWebOrigin,
  shareImage,
  shareLink,
} from './native-share.logic';

describe('native-share.logic (recursos nativos do app)', () => {
  const originalWebUrl = environment.webUrl;

  afterEach(() => {
    (environment as { webUrl: string }).webUrl = originalWebUrl;
  });

  describe('no app nativo', () => {
    beforeEach(() => {
      spyOn(nativeDevice, 'isNative').and.returnValue(true);
    });

    it('canShare é sempre true (menu nativo do sistema)', () => {
      expect(canShare()).toBeTrue();
    });

    it('link de convite usa a URL pública do web, não https://localhost', () => {
      (environment as { webUrl: string }).webUrl = 'https://app.vamoplay.test/';
      expect(publicWebOrigin()).toBe('https://app.vamoplay.test');
    });

    it('sem URL pública configurada, devolve null em vez de https://localhost', () => {
      (environment as { webUrl: string }).webUrl = '';
      expect(publicWebOrigin()).toBeNull();
    });

    it('shareLink abre o menu nativo com título, texto e link', async () => {
      const share = spyOn(nativeDevice, 'share').and.resolveTo();
      const outcome = await shareLink({
        title: 'Convite',
        text: 'Bora jogar?',
        url: 'https://app.t/convite/abc',
      });
      expect(outcome).toBe('shared');
      expect(share).toHaveBeenCalledWith({
        title: 'Convite',
        text: 'Bora jogar?',
        url: 'https://app.t/convite/abc',
        dialogTitle: 'Convite',
      });
    });

    it('shareLink devolve cancelled quando a pessoa fecha o menu', async () => {
      spyOn(nativeDevice, 'share').and.rejectWith(new Error('Share canceled'));
      expect(await shareLink({ title: 't', text: 'x', url: 'https://a.t' })).toBe('cancelled');
    });

    it('shareImage grava o PNG no cache e compartilha o arquivo', async () => {
      const write = spyOn(nativeDevice, 'writeCacheFile').and.resolveTo(
        'file:///cache/times-sorteados.png',
      );
      const share = spyOn(nativeDevice, 'share').and.resolveTo();
      const blob = new Blob(['png'], { type: 'image/png' });

      const outcome = await shareImage({
        title: 'Times sorteados',
        text: 'Time 1…',
        blob,
        fileName: 'times-sorteados.png',
      });

      expect(outcome).toBe('shared');
      expect(write).toHaveBeenCalledWith('times-sorteados.png', btoa('png'));
      expect(share).toHaveBeenCalledWith({
        title: 'Times sorteados',
        text: 'Time 1…',
        files: ['file:///cache/times-sorteados.png'],
        dialogTitle: 'Times sorteados',
      });
    });

    it('hapticTap e hapticSuccess vibram e ignoram falha do plugin', async () => {
      const tap = spyOn(nativeDevice, 'impactLight').and.rejectWith(new Error('sem motor'));
      const ok = spyOn(nativeDevice, 'notifySuccess').and.resolveTo();
      expect(() => hapticTap()).not.toThrow();
      hapticSuccess();
      await Promise.resolve();
      expect(tap).toHaveBeenCalled();
      expect(ok).toHaveBeenCalled();
    });
  });

  describe('no navegador', () => {
    beforeEach(() => {
      spyOn(nativeDevice, 'isNative').and.returnValue(false);
    });

    it('publicWebOrigin é a origem atual, mesmo com webUrl configurada', () => {
      (environment as { webUrl: string }).webUrl = 'https://app.vamoplay.test';
      expect(publicWebOrigin()).toBe(window.location.origin);
    });

    it('não vibra', () => {
      const tap = spyOn(nativeDevice, 'impactLight').and.resolveTo();
      const ok = spyOn(nativeDevice, 'notifySuccess').and.resolveTo();
      hapticTap();
      hapticSuccess();
      expect(tap).not.toHaveBeenCalled();
      expect(ok).not.toHaveBeenCalled();
    });

    it('sem Web Share: canShare false e shareLink unavailable', async () => {
      const original = navigator.share;
      Object.defineProperty(navigator, 'share', { value: undefined, configurable: true });
      try {
        expect(canShare()).toBeFalse();
        expect(await shareLink({ title: 't', text: 'x', url: 'https://a.t' })).toBe('unavailable');
        expect(
          await shareImage({ title: 't', text: 'x', blob: new Blob(['a']), fileName: 'a.png' }),
        ).toBe('unavailable');
      } finally {
        Object.defineProperty(navigator, 'share', { value: original, configurable: true });
      }
    });

    it('com Web Share: shareLink usa navigator.share', async () => {
      const original = navigator.share;
      const webShare = jasmine.createSpy('share').and.resolveTo();
      Object.defineProperty(navigator, 'share', { value: webShare, configurable: true });
      try {
        expect(canShare()).toBeTrue();
        const outcome = await shareLink({ title: 't', text: 'x', url: 'https://a.t' });
        expect(outcome).toBe('shared');
        expect(webShare).toHaveBeenCalledWith({ title: 't', text: 'x', url: 'https://a.t' });
      } finally {
        Object.defineProperty(navigator, 'share', { value: original, configurable: true });
      }
    });

    it('shareImage manda só o texto quando o navegador não aceita arquivo', async () => {
      const originalShare = navigator.share;
      const originalCanShare = navigator.canShare;
      const webShare = jasmine.createSpy('share').and.resolveTo();
      Object.defineProperty(navigator, 'share', { value: webShare, configurable: true });
      Object.defineProperty(navigator, 'canShare', { value: () => false, configurable: true });
      try {
        const outcome = await shareImage({
          title: 'Times',
          text: 'lista',
          blob: new Blob(['a'], { type: 'image/png' }),
          fileName: 'a.png',
        });
        expect(outcome).toBe('shared');
        expect(webShare).toHaveBeenCalledWith({ title: 'Times', text: 'lista' });
      } finally {
        Object.defineProperty(navigator, 'share', { value: originalShare, configurable: true });
        Object.defineProperty(navigator, 'canShare', { value: originalCanShare, configurable: true });
      }
    });
  });

  it('blobToBase64 tira o prefixo data:', async () => {
    expect(await blobToBase64(new Blob(['oi'], { type: 'text/plain' }))).toBe(btoa('oi'));
  });
});
