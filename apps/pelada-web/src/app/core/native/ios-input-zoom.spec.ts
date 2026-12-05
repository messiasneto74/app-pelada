import { isIosDevice, preventIosInputZoom } from './ios-input-zoom';

describe('ios-input-zoom (sem zoom automático ao focar campo no iOS)', () => {
  const iphone = { userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X)', platform: 'iPhone', maxTouchPoints: 5 };
  const ipad = { userAgent: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)', platform: 'MacIntel', maxTouchPoints: 5 };
  const mac = { userAgent: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)', platform: 'MacIntel', maxTouchPoints: 0 };
  const android = { userAgent: 'Mozilla/5.0 (Linux; Android 15; Pixel 8)', platform: 'Linux armv8l', maxTouchPoints: 5 };

  let doc: Document;
  let meta: HTMLMetaElement;

  beforeEach(() => {
    doc = document.implementation.createHTMLDocument('t');
    meta = doc.createElement('meta');
    meta.name = 'viewport';
    meta.content = 'width=device-width, initial-scale=1';
    doc.head.appendChild(meta);
  });

  it('detecta iPhone e iPad (iPadOS se apresenta como Mac com toque)', () => {
    expect(isIosDevice(iphone)).toBeTrue();
    expect(isIosDevice(ipad)).toBeTrue();
    expect(isIosDevice(mac)).toBeFalse();
    expect(isIosDevice(android)).toBeFalse();
  });

  it('no iOS acrescenta maximum-scale=1 ao viewport', () => {
    expect(preventIosInputZoom(doc, iphone)).toBeTrue();
    expect(meta.content).toBe('width=device-width, initial-scale=1, maximum-scale=1');
  });

  it('no Android não mexe (manteria a pinça bloqueada)', () => {
    expect(preventIosInputZoom(doc, android)).toBeFalse();
    expect(meta.content).toBe('width=device-width, initial-scale=1');
  });

  it('não duplica se já houver maximum-scale', () => {
    meta.content = 'width=device-width, maximum-scale=2';
    expect(preventIosInputZoom(doc, iphone)).toBeFalse();
    expect(meta.content).toBe('width=device-width, maximum-scale=2');
  });
});
