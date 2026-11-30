import { Component } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter, Router, RouterOutlet } from '@angular/router';
import { BottomNavComponent } from './bottom-nav.component';
import { APOIO_PIX_CONFIG } from '../core/apoio/apoio.config';
import { PeladaContextService } from '../core/pelada/pelada-context.service';
import { PeladaOrganizadorContextService } from '../core/pelada/pelada-organizador-context.service';

/** Raiz com outlet para rotas filhas (partida/sorteio precisa de hierarquia com rota pai sem componente ou outro outlet). */
@Component({
  standalone: true,
  imports: [RouterOutlet],
  template: '<router-outlet />',
})
class NavTestHostComponent {}

describe('BottomNavComponent', () => {
  let fixture: ComponentFixture<NavTestHostComponent>;
  let router: Router;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [BottomNavComponent, NavTestHostComponent],
      providers: [
        provideRouter([
          {
            path: '',
            component: NavTestHostComponent,
            children: [
              { path: 'inicio', component: BottomNavComponent },
              {
                path: 'partida',
                children: [{ path: 'sorteio', component: BottomNavComponent }],
              },
            ],
          },
        ]),
        { provide: PeladaContextService, useValue: { activePelada: () => ({ id: 'p1' }) } },
        { provide: PeladaOrganizadorContextService, useValue: { isOrganizador: () => true } },
        { provide: APOIO_PIX_CONFIG, useValue: null },
      ],
    }).compileComponents();
    router = TestBed.inject(Router);
    fixture = TestBed.createComponent(NavTestHostComponent);
    fixture.detectChanges();
  });

  it('destaca Partida em /partida/sorteio', async () => {
    await router.navigateByUrl('/partida/sorteio');
    fixture.detectChanges();
    const nav = fixture.nativeElement.querySelector('pelada-bottom-nav');
    expect(nav).toBeTruthy();
    const links = nav!.querySelectorAll('.pelada-bottom-nav__link');
    expect(links[1].classList.contains('pelada-bottom-nav__link--active')).toBe(true);
  });

  it('renderiza 4 abas', async () => {
    await router.navigateByUrl('/inicio');
    fixture.detectChanges();
    const nav = fixture.nativeElement.querySelector('pelada-bottom-nav');
    expect(nav).toBeTruthy();
    const links = nav!.querySelectorAll('.pelada-bottom-nav__link');
    expect(links.length).toBe(4);
  });
});

describe('BottomNavComponent — aba Caixa só pro adm (issue #232)', () => {
  async function labels(role: 'ORGANIZADOR' | 'JOGADOR', pix: { key: string; name: string; city: string } | null = null) {
    TestBed.resetTestingModule();
    await TestBed.configureTestingModule({
      imports: [BottomNavComponent],
      providers: [
        provideRouter([]),
        { provide: PeladaContextService, useValue: { activePelada: () => ({ id: 'p1' }) } },
        { provide: PeladaOrganizadorContextService, useValue: { isOrganizador: () => role === 'ORGANIZADOR' } },
        { provide: APOIO_PIX_CONFIG, useValue: pix },
      ],
    }).compileComponents();
    const f = TestBed.createComponent(BottomNavComponent);
    f.detectChanges();
    return (Array.from(f.nativeElement.querySelectorAll('a')) as HTMLElement[]).map((a) => a.textContent?.trim());
  }

  it('adm vê Caixa', async () => {
    expect(await labels('ORGANIZADOR')).toEqual(['Início', 'Partida', 'Jogadores', 'Caixa']);
  });

  it('jogador não vê Caixa', async () => {
    expect(await labels('JOGADOR')).toEqual(['Início', 'Partida', 'Jogadores']);
  });

  it('com Pix de apoio configurado, "Apoiar" é a 5ª aba (adm e jogador)', async () => {
    const pix = { key: 'k', name: 'n', city: 'c' };
    expect(await labels('ORGANIZADOR', pix)).toEqual(['Início', 'Partida', 'Jogadores', 'Caixa', 'Apoiar']);
    expect(await labels('JOGADOR', pix)).toEqual(['Início', 'Partida', 'Jogadores', 'Apoiar']);
  });
});
