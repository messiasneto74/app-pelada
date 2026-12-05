/**
 * No iOS (Safari e WebView do app), tocar num campo com fonte < 16px dá zoom
 * automático e a tela não volta sozinha ao sair do campo. Com
 * `maximum-scale=1` no viewport o iOS deixa de fazer esse zoom automático,
 * mas o usuário continua podendo dar zoom com pinça (o iOS ignora o limite
 * para gesto desde o iOS 10).
 *
 * Só aplicamos no iOS: no Android `maximum-scale=1` bloquearia a pinça.
 */
export function isIosDevice(nav: Pick<Navigator, 'userAgent' | 'platform' | 'maxTouchPoints'>): boolean {
  if (/iPad|iPhone|iPod/.test(nav.userAgent)) {
    return true;
  }
  // iPadOS 13+ se apresenta como Mac; diferencia pelo toque.
  return nav.platform === 'MacIntel' && nav.maxTouchPoints > 1;
}

export function preventIosInputZoom(
  doc: Document = document,
  nav: Pick<Navigator, 'userAgent' | 'platform' | 'maxTouchPoints'> = navigator,
): boolean {
  if (!isIosDevice(nav)) {
    return false;
  }
  const meta = doc.querySelector<HTMLMetaElement>('meta[name="viewport"]');
  if (!meta) {
    return false;
  }
  const content = meta.content ?? '';
  if (/maximum-scale\s*=/.test(content)) {
    return false;
  }
  meta.content = content.trim() ? `${content}, maximum-scale=1` : 'width=device-width, initial-scale=1, maximum-scale=1';
  return true;
}
