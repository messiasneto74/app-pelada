import { Component } from '@angular/core';
import { ActivatedRoute } from '@angular/router';
import { of } from 'rxjs';
import { AuthService } from '../../auth/auth.service';
import type { ActivePelada } from '../../core/pelada/active-pelada.model';
import { PeladaContextService } from '../../core/pelada/pelada-context.service';
import { PeladaOrganizadorContextService } from '../../core/pelada/pelada-organizador-context.service';
import type { PeladaRulesApiDto } from '../../core/pelada/pelada-rules-api.mapper';
import { peladaRulesFromApi } from '../../core/pelada/pelada-rules-api.mapper';
import { PeladaRulesApiService } from '../../core/pelada/pelada-rules-api.service';
import type { PeladaPlayerProfileDto } from '../../core/roster/pelada-player-profile-api.model';
import { PeladaPlayerProfileService } from '../../core/roster/pelada-player-profile.service';
import { PeladaRosterService } from '../../core/roster/pelada-roster.service';
import { RegrasPeladaComponent } from '../inicio/regras-pelada.component';
import { JogadorPerfilComponent } from '../jogadores/jogador-perfil.component';

/**
 * Evidência visual (issue #273): pontuação por atributos — Regras com
 * atributos sugeridos e Perfil mostrando só os atributos escolhidos (sem nota).
 * Rotas: /dev/avaliacao-atributos/regras e /dev/avaliacao-atributos/perfil.
 */

const pelada: ActivePelada = {
  id: 'dev-avaliacao-atributos',
  name: 'Pelada Resenha',
  defaultWeekday: null,
  defaultLocation: '',
  photoPreviewUrl: null,
};

const rulesDto: PeladaRulesApiDto = {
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

const profile: PeladaPlayerProfileDto = {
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
      fetchRules: () => of(rulesDto),
      mapFromApi: (d: PeladaRulesApiDto) => peladaRulesFromApi(d),
      saveRules: () => of(rulesDto),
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
        ) => onResult(profile),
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
      useValue: { snapshot: { paramMap: { get: () => profile.id } } },
    },
  ],
  template: `<app-jogador-perfil />`,
})
export class AvaliacaoAtributosPerfilPreviewComponent {}
