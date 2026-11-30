import { Component } from '@angular/core';
import { ActivatedRoute } from '@angular/router';
import { of } from 'rxjs';
import { AuthService } from '../../auth/auth.service';
import type { ActivePelada } from '../../core/pelada/active-pelada.model';
import { PeladaContextService } from '../../core/pelada/pelada-context.service';
import { PeladaOrganizadorContextService } from '../../core/pelada/pelada-organizador-context.service';
import type { PeladaRulesApiDto } from '../../core/pelada/pelada-rules-api.mapper';
import {
  peladaRulesFromApi,
  peladaRulesToPatchBody,
} from '../../core/pelada/pelada-rules-api.mapper';
import type { PeladaRulesFormValues } from '../../core/pelada/pelada-rules.model';
import type { PatchPlayerProfileBody } from '../../core/roster/player-profile-edit.logic';
import { PeladaRulesApiService } from '../../core/pelada/pelada-rules-api.service';
import type { PeladaPlayerProfileDto } from '../../core/roster/pelada-player-profile-api.model';
import { PeladaPlayerProfileService } from '../../core/roster/pelada-player-profile.service';
import { PeladaRosterService } from '../../core/roster/pelada-roster.service';
import type { InicioDashboardView } from '../../core/inicio/inicio-dashboard.model';
import { PeladaDashboardService } from '../../core/inicio/pelada-dashboard.service';
import type { MatchDrawDetailDto } from '../../core/match/match-draw-api.model';
import { MatchDrawService } from '../../core/match/match-draw.service';
import { PeladaMatchAttendanceService } from '../../core/match/pelada-match-attendance.service';
import { PresenceSessionService } from '../../core/presence/presence-session.service';
import type { RosterPlayer } from '../../core/roster/roster-player.model';
import { RegrasPeladaComponent } from '../inicio/regras-pelada.component';
import { JogadoresListaComponent } from '../jogadores/jogadores-lista.component';
import { SorteioPartidaComponent } from '../partida/sorteio-partida.component';
import { JogadorPerfilComponent } from '../jogadores/jogador-perfil.component';

/**
 * Harness funcional (issue #273): pontuação por atributos — Regras com
 * atributos sugeridos e Perfil mostrando só os atributos escolhidos (sem nota).
 * Rotas: /dev/avaliacao-atributos/{regras,perfil,elenco,sorteio}.
 *
 * Regras e perfil ficam em `sessionStorage` (mesma aba): salvar nas regras e
 * depois abrir o perfil, editar, salvar e recarregar reproduz o fluxo real.
 * `?inicial=atributos` começa já no modo atributos (screenshots); sem ele,
 * começa no padrão (nota) como uma pelada nova.
 */

const pelada: ActivePelada = {
  id: 'dev-avaliacao-atributos',
  name: 'Pelada Resenha',
  defaultWeekday: null,
  defaultLocation: '',
  photoPreviewUrl: null,
};

const attributesRulesDto: PeladaRulesApiDto = {
  peladaId: pelada.id,
  playersPerTeam: 6,
  teamCount: 2,
  modality: 'society',
  goalkeeperMode: 'ROTATING',
  fixedListOnly: false,
  allowPlayerSelfEdit: false,
  drawWeights: { mode: 'BALANCED', useRating: false, useAttributes: true, useStyleTags: true },
  extra: { drawAttributes: ['Técnica', 'Passe', 'Velocidade', 'Drible', 'Raça'] },
};

const initialProfile: PeladaPlayerProfileDto = {
  id: 'dev-player-attrs',
  displayName: 'Bruno Ferreira',
  isGoalkeeper: false,
  position: 'Meio',
  rating: 7,
  tags: ['driblador', 'passa bem'],
  isFixedList: false,
  userId: null,
  photoUrl: null,
  paymentPlan: 'MONTHLY',
  attributes: {
    tecnica: 8,
    forca: 6,
    chute: 5,
    passe: 7,
    defesa: 4,
    velocidade: 9,
    drible: 9,
    raca: 8,
  },
};

const defaultRulesDto: PeladaRulesApiDto = {
  ...attributesRulesDto,
  drawWeights: { mode: 'BALANCED', useRating: true, useAttributes: false, useStyleTags: true },
  extra: {},
};

const RULES_KEY = 'dev-avaliacao-atributos:rules';
const PROFILE_KEY = 'dev-avaliacao-atributos:profile';

function read<T>(key: string, fallback: T): T {
  try {
    const raw = sessionStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

function write(key: string, value: unknown): void {
  try {
    sessionStorage.setItem(key, JSON.stringify(value));
  } catch {
    /* preview sem storage: segue em memória */
  }
}

function startInAttributes(): boolean {
  return new URLSearchParams(location.search).get('inicial') === 'atributos';
}

function currentRules(): PeladaRulesApiDto {
  return read(RULES_KEY, startInAttributes() ? attributesRulesDto : defaultRulesDto);
}

function currentProfile(): PeladaPlayerProfileDto {
  return read(PROFILE_KEY, initialProfile);
}

const sharedProviders = [
  {
    provide: PeladaContextService,
    useValue: {
      activePelada: () => pelada,
      hasActivePelada: () => true,
      getActivePelada: () => pelada,
      setActivePelada: () => {},
      clearActivePelada: () => {},
      refreshFromStorage: () => {},
    } as unknown as PeladaContextService,
  },
  {
    provide: PeladaRulesApiService,
    useValue: {
      fetchRules: () => of(currentRules()),
      mapFromApi: (d: PeladaRulesApiDto) => peladaRulesFromApi(d),
      saveRules: (_id: string, values: PeladaRulesFormValues) => {
        const body = peladaRulesToPatchBody(values);
        const saved: PeladaRulesApiDto = {
          ...currentRules(),
          drawWeights: body['drawWeights'] as Record<string, unknown>,
          extra: body['extra'] as Record<string, unknown>,
        };
        write(RULES_KEY, saved);
        return of(saved);
      },
    },
  },
  {
    provide: PeladaOrganizadorContextService,
    useValue: {
      isOrganizador: () => true,
      isOwner: () => false,
      refreshMembership: () => {},
    },
  },
];

@Component({
  selector: 'app-avaliacao-atributos-regras-preview',
  standalone: true,
  imports: [RegrasPeladaComponent],
  providers: sharedProviders,
  template: `<app-regras-pelada />`,
})
export class AvaliacaoAtributosRegrasPreviewComponent {}

@Component({
  selector: 'app-avaliacao-atributos-perfil-preview',
  standalone: true,
  imports: [JogadorPerfilComponent],
  providers: [
    ...sharedProviders,
    {
      provide: PeladaPlayerProfileService,
      useValue: {
        loadProfile: (
          _p: ActivePelada,
          _id: string,
          onResult: (p: PeladaPlayerProfileDto | null) => void,
        ) => onResult(currentProfile()),
        updateProfile: (_peladaId: string, _playerId: string, body: PatchPlayerProfileBody) => {
          const p = currentProfile();
          const updated: PeladaPlayerProfileDto = {
            ...p,
            ...(body.rating !== undefined ? { rating: body.rating } : {}),
            ...(body.tags !== undefined ? { tags: body.tags } : {}),
            ...(body.paymentPlan !== undefined ? { paymentPlan: body.paymentPlan } : {}),
            attributes: { ...p.attributes, ...(body.attributes ?? {}) },
          };
          write(PROFILE_KEY, updated);
          return of(updated);
        },
      },
    },
    {
      provide: PeladaRosterService,
      useValue: { loadRoster: (_p: ActivePelada, cb: (players: []) => void) => cb([]) },
    },
    {
      provide: AuthService,
      useValue: { getMe: () => Promise.reject(new Error('dev preview')) },
    },
    {
      provide: ActivatedRoute,
      useValue: { snapshot: { paramMap: { get: () => initialProfile.id } } },
    },
  ],
  template: `<app-jogador-perfil />`,
})
export class AvaliacaoAtributosPerfilPreviewComponent {}

const roster: RosterPlayer[] = [
  { id: 'dev-player-attrs', displayName: 'Bruno Ferreira', isGoalkeeper: false, position: 'Meio', rating: 7, tags: ['driblador'], isFixedList: false },
  { id: 'dev-p2', displayName: 'Ana Silva', isGoalkeeper: false, position: 'Ataque', rating: 8, tags: ['rápido'], isFixedList: false },
  { id: 'dev-p3', displayName: 'Carlos Lima', isGoalkeeper: false, position: 'Defesa', rating: 6, tags: [], isFixedList: false },
  { id: 'dev-p4', displayName: 'Diego Souza', isGoalkeeper: false, position: 'Meio', rating: 5, tags: [], isFixedList: false },
];

const rosterProvider = {
  provide: PeladaRosterService,
  useValue: {
    loadRoster: (_p: ActivePelada, cb: (list: RosterPlayer[], o: 'api') => void) => cb(roster, 'api'),
    loadGuests: (_p: ActivePelada, cb: (list: RosterPlayer[], o: 'api') => void) => cb([], 'api'),
  },
};

@Component({
  selector: 'app-avaliacao-atributos-elenco-preview',
  standalone: true,
  imports: [JogadoresListaComponent],
  providers: [...sharedProviders, rosterProvider],
  template: `<app-jogadores-lista />`,
})
export class AvaliacaoAtributosElencoPreviewComponent {}

const matchId = 'dev-match-attrs';
const draw: MatchDrawDetailDto = {
  drawId: 'dev-draw',
  matchId,
  balanceScore: 92,
  seed: '7',
  metrics: { balanceScore: 92, teamAverages: [6.5, 6.5], maxAverageDiff: 0, summaryText: 'Times equilibrados.' },
  teams: [
    { id: 't0', name: 'Time A', sortOrder: 0, playerIds: ['dev-player-attrs', 'dev-p4'], players: [{ playerId: 'dev-player-attrs', sortOrder: 0 }, { playerId: 'dev-p4', sortOrder: 1 }] },
    { id: 't1', name: 'Time B', sortOrder: 1, playerIds: ['dev-p2', 'dev-p3'], players: [{ playerId: 'dev-p2', sortOrder: 0 }, { playerId: 'dev-p3', sortOrder: 1 }] },
  ],
};
const dash: InicioDashboardView = {
  peladaName: pelada.name,
  nextMatch: {
    matchId,
    dateLabel: 'qua., 02 dez.',
    timeLabel: '20:00',
    locationLabel: 'Society',
    modalityLabel: 'Society',
    confirmedCount: 4,
    capacity: 12,
    vacancyPercent: 33,
    confirmedPlayers: roster.map((p) => ({ id: p.id, displayName: p.displayName })),
    presenceLink: '/partida/presenca',
  },
  rosterPlayerCount: roster.length,
  cashReceivedLabel: 'R$ 0,00',
  cashExpectedLabel: 'R$ 0,00',
  cashPercent: 0,
};

function sessionWithClosedList(): PresenceSessionService {
  const session = new PresenceSessionService();
  session.save({
    matchId,
    listClosed: true,
    statusByPlayerId: {},
    guests: [],
    extraPlayers: [],
    queueOrder: [],
    presenceMode: 'ORGANIZER_CLOSES',
  });
  return session;
}

@Component({
  selector: 'app-avaliacao-atributos-sorteio-preview',
  standalone: true,
  imports: [SorteioPartidaComponent],
  providers: [
    ...sharedProviders,
    rosterProvider,
    {
      provide: PeladaDashboardService,
      useValue: { loadDashboard: (_p: unknown, cb: (v: InicioDashboardView) => void) => cb(dash) },
    },
    {
      provide: MatchDrawService,
      useValue: { getDraw: () => of(draw), postDraw: () => of(draw), patchSwap: () => of(draw) },
    },
    {
      provide: PeladaMatchAttendanceService,
      useValue: { closeList: () => of({}), reopenList: () => of({}) },
    },
    { provide: PresenceSessionService, useFactory: sessionWithClosedList },
  ],
  template: `<app-sorteio-partida />`,
})
export class AvaliacaoAtributosSorteioPreviewComponent {}
