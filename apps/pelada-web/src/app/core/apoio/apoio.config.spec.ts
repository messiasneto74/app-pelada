import { TestBed } from '@angular/core/testing';
import {
  type ActivatedRouteSnapshot,
  provideRouter,
  Router,
  type RouterStateSnapshot,
  UrlTree,
} from '@angular/router';
import { routes } from '../../app.routes';
import {
  APOIO_PIX_CONFIG,
  apoioDisponivelGuard,
  type ApoioPixConfig,
  apoioPixConfig,
} from './apoio.config';

describe('apoioPixConfig', () => {
  const env = { apoio: { pixKey: 'eu@x.com', pixName: 'Resenha', pixCity: 'Recife' } };

  it('devolve a config na web quando a chave está configurada', () => {
    expect(apoioPixConfig(env, () => false)).toEqual({ key: 'eu@x.com', name: 'Resenha', city: 'Recife' });
  });

  it('esconde no app de loja (Capacitor)', () => {
    expect(apoioPixConfig(env, () => true)).toBeNull();
  });

  it('esconde quando o deploy não configurou a chave', () => {
    expect(apoioPixConfig({}, () => false)).toBeNull();
    expect(apoioPixConfig({ apoio: { pixKey: '', pixName: 'A', pixCity: 'B' } }, () => false)).toBeNull();
  });
});

describe('apoioDisponivelGuard', () => {
  function run(config: ApoioPixConfig | null) {
    TestBed.configureTestingModule({
      providers: [provideRouter([]), { provide: APOIO_PIX_CONFIG, useValue: config }],
    });
    return TestBed.runInInjectionContext(() =>
      apoioDisponivelGuard({} as ActivatedRouteSnapshot, {} as RouterStateSnapshot),
    );
  }

  it('libera /apoie com Pix configurado', () => {
    expect(run({ key: 'k', name: 'n', city: 'c' })).toBeTrue();
  });

  it('sem Pix, redireciona para o início', () => {
    const result = run(null);
    expect(result instanceof UrlTree).toBeTrue();
    expect(TestBed.inject(Router).serializeUrl(result as UrlTree)).toBe('/inicio');
  });
});

describe('rota /apoie', () => {
  it('é protegida por apoioDisponivelGuard', () => {
    const shell = routes.find((r) => r.children?.some((c) => c.path === 'apoie'));
    const apoie = shell?.children?.find((c) => c.path === 'apoie');
    expect(apoie?.canActivate).toEqual([apoioDisponivelGuard]);
  });
});
