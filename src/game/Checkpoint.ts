import { CAMPAIGN, getTurnHelpers, getTurnStart } from '../config/campaignConfig';
import { COOLER_GATES, COOLER_STACKS } from '../config/coolerConfig';
import { ENEMIES_CONFIG } from '../config/enemiesConfig';
import { GRID_COLS, GRID_ROWS, INITIAL_LIVES, colToLogicalX } from '../config/gameConfig';
import { HELPERS_CONFIG, getHelperLevelStats, isHelperSpecialization } from '../config/helpersConfig';
import { WAVES_CONFIG } from '../config/wavesConfig';
import type { CoolerLoad } from './CoolerSystem';
import { isSidewalkKind, isSidewalkRow, type SidewalkSetup } from './Sidewalk';
import type { ScheduledSpawn } from './WaveSystem';
import { JUNCTION_WAVE, type JunctionMode } from './Junction';
import type { HelperEntity, HudSnapshot, WeatherType } from './types';

export interface Checkpoint {
  version: 1;
  turnIndex: number;
  freeLoadout: boolean;
  sidewalk?: SidewalkSetup;
  waveIndex: number;
  junction?: JunctionMode;
  gorjetas: number;
  lives: number;
  totalDefeated: number;
  totalGorjetasCollected: number;
  helpersPlacedCount: number;
  routes: HudSnapshot['routes'];
  helpers: HelperEntity[];
  queue: ScheduledSpawn[];
  coolerDrawn: readonly number[];
  coolerDelivery: CoolerLoad | null;
  taskAvailable: boolean;
  taskReward?: 'pending' | 'bonus';
  weather: WeatherType;
  weatherTimer: number;
  idSeq: number;
}

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

const isCount = (value: unknown, min = 0, max = Number.MAX_SAFE_INTEGER): value is number =>
  typeof value === 'number' && Number.isSafeInteger(value) && value >= min && value <= max;

const isTimer = (value: unknown): value is number =>
  typeof value === 'number' && Number.isFinite(value) && value >= 0;

function isHelper(value: unknown): value is HelperEntity {
  if (!isRecord(value) || typeof value.type !== 'string' || !Object.hasOwn(HELPERS_CONFIG, value.type)
    || typeof value.id !== 'string' || !/^helper_\d+$/.test(value.id)
    || !isCount(value.row, 0, GRID_ROWS - 1) || !isCount(value.col, 0, GRID_COLS - 1)
    || value.x !== colToLogicalX(value.col) || !isCount(value.level, 1, 3) || value.dead !== false) {
    return false;
  }

  const type = value.type as HelperEntity['type'];
  const level = value.level as HelperEntity['level'];
  const specialization = value.specialization;
  if (specialization !== undefined && (level !== 3 || !isHelperSpecialization(type, specialization))) return false;
  if (type === 'copo' && level === 3 && specialization === undefined) return false;
  if (value.pushCooldown !== undefined && (specialization !== 'cadeirada' || !isTimer(value.pushCooldown))) return false;
  const stats = getHelperLevelStats(type, level, specialization);
  return value.maxHp === stats.maxHp && isTimer(value.hp) && value.hp > 0 && value.hp <= stats.maxHp
    && isCount(value.totalInvested, HELPERS_CONFIG[type].cost)
    && isCount(value.burstRemaining, 0, 4)
    && ['attackCooldown', 'attackAnimTimer', 'hitFlashTimer', 'stunTimer',
      'upgradeAnimTimer', 'burstTimer', 'deathTimer'].every((key) => isTimer(value[key]));
}

export function isCheckpoint(value: unknown, completedTurns: number): value is Checkpoint {
  if (!isRecord(value) || value.version !== 1
    || !isCount(value.turnIndex, 0, Math.min(completedTurns, CAMPAIGN.length - 1))
    || typeof value.freeLoadout !== 'boolean' || (value.freeLoadout && completedTurns !== CAMPAIGN.length)
    || !isCount(value.waveIndex, getTurnStart(value.turnIndex), getTurnStart(value.turnIndex + 1) - 1)) {
    return false;
  }
  const cfg = WAVES_CONFIG[value.waveIndex];
  if (value.junction !== undefined && (cfg.waveNumber !== JUNCTION_WAVE
    || (value.junction !== 'esquina' && value.junction !== 'livre'))) return false;
  const expectedSpawns = cfg.lineup?.length ?? Object.values(cfg.enemies ?? {}).reduce((a, b) => a + b, 0);
  const allowed = getTurnHelpers(value.turnIndex, value.freeLoadout);
  const delivery = value.coolerDelivery;

  const sidewalk = value.sidewalk;
  return (sidewalk === undefined || (isRecord(sidewalk) && isSidewalkKind(sidewalk.kind, value.turnIndex)
    && isSidewalkRow(sidewalk.kind, sidewalk.row)))
    && isCount(value.lives, 1, INITIAL_LIVES)
    && ['gorjetas', 'totalDefeated', 'totalGorjetasCollected', 'helpersPlacedCount'].every((key) => isCount(value[key]))
    && typeof value.taskAvailable === 'boolean'
    && (value.taskReward === undefined || (!value.taskAvailable
      && (value.taskReward === 'pending' || value.taskReward === 'bonus')))
    && ((!value.taskAvailable && !value.taskReward) || value.waveIndex > getTurnStart(value.turnIndex))
    && ['sol', 'noite', 'chuva', 'tempestade'].some((weather) => value.weather === weather)
    && isTimer(value.weatherTimer) && isCount(value.idSeq, 1)
    && Array.isArray(value.routes) && value.routes.length === GRID_ROWS
    && value.routes.every((route) => isRecord(route) && isCount(route.spawned) && isCount(route.leaked, 0, route.spawned))
    && Array.isArray(value.helpers) && value.helpers.length <= GRID_COLS * GRID_ROWS
    && value.helpers.every((helper) => isHelper(helper) && allowed.includes(helper.type))
    && new Set(value.helpers.map((helper: HelperEntity) => helper.id)).size === value.helpers.length
    && new Set(value.helpers.map((helper: HelperEntity) => helper.row * GRID_COLS + helper.col)).size === value.helpers.length
    && Array.isArray(value.queue) && value.queue.length === expectedSpawns
    && value.queue.every((spawn) => isRecord(spawn) && typeof spawn.type === 'string'
      && Object.hasOwn(ENEMIES_CONFIG, spawn.type) && isCount(spawn.row, 0, GRID_ROWS - 1)
      && isTimer(spawn.delay) && typeof spawn.isCaravana === 'boolean')
    && Array.isArray(value.coolerDrawn) && value.coolerDrawn.length === COOLER_STACKS.length
    && value.coolerDrawn.every((count, col) => isCount(count, 0, COOLER_STACKS[col].length))
    && (delivery === null || (cfg.coolerAvailable && isRecord(delivery)
      && COOLER_GATES.some((gate) => gate.row === delivery.row)
      && isCount(delivery.ice, 0, 3) && isCount(delivery.crates, 0, 3)
      && delivery.ice + delivery.crates >= 1 && delivery.ice + delivery.crates <= 3)) === true;
}
