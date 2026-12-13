import type { EnemyType } from '../config/enemiesConfig';
import type { HelperSpecialization, HelperType, UnlockableHelper } from '../config/helpersConfig';
import type { CoolerSnapshot } from './CoolerSystem';
import type { SidewalkSetup } from './Sidewalk';
import type { BossCombatSnapshot, BossCombatState } from './BossSystem';

export type GamePhase =
  | 'menu'
  | 'playing'
  | 'paused'
  | 'victory_anim'
  | 'victory'
  | 'defeat';

export type WaveState = 'prep' | 'spawning' | 'clearing' | 'complete';

export type WeatherType = 'sol' | 'noite' | 'chuva' | 'tempestade';

export type BotecoTaskType = 'sinuca' | 'futebol' | 'chope';

export interface ActiveBotecoTask {
  id: string;
  type: BotecoTaskType;
  title: string;
  subtitle: string;
  timeRemaining: number | null;
  isOpen: boolean;
  rewardPending: boolean;
}

export interface HelperEntity {
  id: string;
  type: HelperType;
  row: number;
  col: number;
  x: number;
  level: 1 | 2 | 3;
  specialization?: HelperSpecialization;
  hp: number;
  maxHp: number;
  totalInvested: number;
  attackCooldown: number;
  attackAnimTimer: number;
  hitFlashTimer: number;
  stunTimer: number;
  upgradeAnimTimer: number;
  burstRemaining: number;
  burstTimer: number;
  pushCooldown?: number;
  dead: boolean;
  deathTimer: number;
}

export type EnemyActionState = 'walking' | 'attacking' | 'scream_charge' | 'dying';

export interface EnemyEntity {
  entryRow?: number;
  id: string;
  type: EnemyType;
  row: number;
  x: number;
  hp: number;
  maxHp: number;
  speed: number;
  armor: number;
  damage: number;
  attackInterval: number;
  attackCooldown: number;
  state: EnemyActionState;
  blockedByHelperId: string | null;
  hitFlashTimer: number;
  attackAnimTimer: number;
  deathTimer: number;
  slowTimer: number;
  slowPercent: number;
  screamCooldown: number;
  screamTelegraphTimer: number;
  screamJustFiredTimer: number;
  isCaravana: boolean;
  usedAbility?: boolean;
  inspired?: boolean;
  bossName?: string;
  bossTintHex?: number;
  isFinalBoss?: boolean;
  bossCombat?: BossCombatState;
}

export type ProjectileKind = 'bottle' | 'stone' | 'pellet' | 'can';

export interface ProjectileEntity {
  id: string;
  kind: ProjectileKind;
  row: number;
  x: number;
  speed: number;
  damage: number;
  sourceHelperId: string;
  sourceX?: number;
  sourceRow?: number;
  aimX?: number;
  specialization?: HelperSpecialization;
  hitEnemyIds?: Set<string>;
}

export interface BeerPuddleEntity {
  id: string;
  row: number;
  x: number;
  radius: number;
  slowPercent: number;
  slowDuration: number;
  age: number;
  lifetime: number;
}

export interface SidewalkBarricade {
  row: number;
  x: number;
  hp: number;
}

export interface CoolerDefense {
  row: number;
  ice: number;
  crateHp: number;
  icedEnemies: Set<string>;
}

export type PickupKind = 'ficha' | typeof import('../config/gameConfig').SNACKS[number];

export interface GorjetaPickup {
  kind: PickupKind;
  id: string;
  x: number;
  row: number;
  value: number;
  age: number;
  lifetime: number;
  collected: boolean;
}

export interface SpeechBubbleEvent {
  id: string;
  text: string;
  x: number;
  row: number;
  ttl: number;
  maxTtl: number;
  variant: 'enemy' | 'owner' | 'tip' | 'damage' | 'warning';
}

export type GameEventType =
  | 'click'
  | 'dog_call'
  | 'team_boost'
  | 'heal_helper'
  | 'tip_collect'
  | 'place_helper'
  | 'upgrade_helper'
  | 'remove_helper'
  | 'projectile_fire'
  | 'projectile_hit'
  | 'trabuco_fire'
  | 'chair_hit'
  | 'puddle_splash'
  | 'enemy_hit'
  | 'enemy_defeat'
  | 'helper_hit'
  | 'helper_defeat'
  | 'checkpoint_changed'
  | 'wave_start'
  | 'wave_clear'
  | 'caravana_alert'
  | 'boss_arrival'
  | 'boss_scream_warn'
  | 'boss_scream'
  | 'task_complete'
  | 'lose_life'
  | 'victory'
  | 'defeat';

export interface GameEventPayload {
  type: GameEventType;
  row?: number;
  x?: number;
  value?: number;
  helperType?: HelperType;
  unlockedHelper?: UnlockableHelper;
  enemyType?: EnemyType;
  projectileKind?: ProjectileKind;
  waveNumber?: number;
}

export interface BannerMessage {
  id: string;
  title: string;
  subtitle?: string;
  variant: 'wave' | 'clear' | 'caravana' | 'boss' | 'warning';
  ttl: number;
}

export interface HudSnapshot {
  hasTeam: boolean;
  waveTips: { coins: number; snacks: number };
  support: import('./SupportSystem').SupportState;
  junction: import('./Junction').JunctionMode | null;
  armor: number;
  phase: GamePhase;
  gorjetas: number;
  lives: number;
  maxLives: number;
  currentWave: number;
  totalWaves: number;
  waveState: WaveState;
  waveSpeed: 1 | 2;
  sidewalk: SidewalkSetup | null;
  canUseSidewalk: boolean;
  openingPair: { types: readonly [EnemyType, EnemyType]; row: number } | null;
  waveTitle: string;
  waveSubtitle: string;
  turnIndex: number;
  turnWave: number;
  turnReward: string;
  freeLoadout: boolean;
  waveIncome: number | null;
  routes: { spawned: number; leaked: number }[];
  incomingTypes: Partial<Record<EnemyType, number>> | null;
  cooler: CoolerSnapshot | null;
  waveProgress: number;
  enemiesRemainingInWave: number;
  totalEnemiesInWave: number;
  selectedCard: HelperType | null;
  selectedHelperId: string | null;
  cardCooldowns: Record<HelperType, number>;
  availableHelpers: readonly HelperType[];
  incomingRows: readonly number[];
  laneForecast: { row: number; enemies: number; caravana: number; armored: number }[];
  incomingBossRow: number | null;
  incomingBossStrategy: string | null;
  totalDefeated: number;
  totalGorjetasCollected: number;
  helpersPlacedCount: number;
  trincaEarned: boolean;
  bossActive: boolean;
  bossName: string;
  bossHp: number;
  bossMaxHp: number;
  bossScreamWarning: boolean;
  bossRow: number | null;
  bossCombat: BossCombatSnapshot | null;
  weather: WeatherType;
  activeTask: ActiveBotecoTask | null;
  ownerAlertText: string | null;
  banner: BannerMessage | null;
  selectedHelperData: HelperEntity | null;
  bubbles: SpeechBubbleEvent[];
}
