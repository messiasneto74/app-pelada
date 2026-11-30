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
import { RegrasPeladaComponent } from '../inicio/regras-pelada.component';
import { JogadorPerfilComponent } from '../jogadores/jogador-perfil.component';

/**
 * Harness funcional (issue #273): pontuação por atributos — Regras com
 * atributos sugeridos e Perfil mostrando só os atributos escolhidos (sem nota).
 * Rotas: /dev/avaliacao-atributos/regras e /dev/avaliacao-atributos/perfil.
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
