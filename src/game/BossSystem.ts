import { ENEMIES_CONFIG } from '../config/enemiesConfig';
import { HELPERS_CONFIG } from '../config/helpersConfig';
import {
  BOSS_REINFORCEMENT_WARNING,
  type BossReinforcement,
  type BossWaveInfo,
} from '../config/wavesConfig';
import type { CombatContext } from './CombatSystem';
import type { EnemyEntity, HelperEntity } from './types';

const SCREAM_COOLDOWN = ENEMIES_CONFIG.chefe.screamCooldown ?? 10;
const SCREAM_TELEGRAPH = ENEMIES_CONFIG.chefe.screamTelegraph ?? 1.5;
const SCREAM_STUN = ENEMIES_CONFIG.chefe.screamStunDuration ?? 2;
const FINE_COOLDOWN = 11;
const FINE_TELEGRAPH = 1.8;
const FINE_STUN = 2.6;

export interface BossCombatState {
  behavior: BossWaveInfo['behavior'];
  phase: 1 | 2 | 3;
  shieldHp: number;
  shieldMaxHp: number;
  shotsByHelper: Map<string, number>;
  fineCooldown: number;
  fine: { target: HelperEntity; warning: number; remaining: number } | null;
  reinforcements: readonly BossReinforcement[];
  groupsCalled: number;
  warnedRoutes: { row: number; remaining: number }[];
}

export interface BossCombatSnapshot {
  phaseLabel: string | null;
  shieldHp: number;
  shieldMaxHp: number;
  warnings: string[];
  status: string | null;
}

export function createBossCombat(info?: BossWaveInfo): BossCombatState {
  return {
    behavior: info?.behavior ?? 'scream',
    phase: 1,
    shieldHp: info?.shieldHp ?? 0,
    shieldMaxHp: info?.shieldHp ?? 0,
    shotsByHelper: new Map(),
    fineCooldown: FINE_COOLDOWN,
    fine: null,
    reinforcements: info?.reinforcements ?? [],
    groupsCalled: 0,
    warnedRoutes: [],
  };
}

export function absorbBossDamage(enemy: EnemyEntity, damage: number, ctx: CombatContext): number {
  const boss = enemy.bossCombat;
  if (!boss || boss.shieldHp <= 0) return 0;
  const absorbed = Math.min(boss.shieldHp, damage);
  boss.shieldHp -= absorbed;
  if (boss.shieldHp <= 0) {
    ctx.addBubble('BOLSA QUEBROU! CHEFE EXPOSTA!', enemy.x, enemy.row, 'warning', 2.4);
  }
  return absorbed;
}

export function registerBossShot(helper: HelperEntity, ctx: CombatContext): void {
  for (const enemy of ctx.enemies) {
    const boss = enemy.bossCombat;
    if (enemy.state === 'dying' || (boss?.behavior !== 'fine' && boss?.behavior !== 'final')) continue;
    boss.shotsByHelper.set(helper.id, (boss.shotsByHelper.get(helper.id) ?? 0) + 1);
  }
}

export function onBossDamaged(enemy: EnemyEntity, previousHp: number, ctx: CombatContext): void {
  const boss = enemy.bossCombat;
  if (!boss) return;
  if (boss.behavior === 'final' && previousHp > enemy.maxHp / 3) {
    if (enemy.hp <= enemy.maxHp / 3) {
      boss.phase = 3;
      boss.fine = null;
      enemy.screamCooldown = SCREAM_TELEGRAPH + FINE_TELEGRAPH;
      ctx.addBubble('ÚLTIMO TERÇO! VOLTAM OS GRITOS!', enemy.x, enemy.row, 'warning', 2.2);
    } else if (boss.phase === 1 && enemy.hp <= enemy.maxHp * 2 / 3) {
      boss.phase = 2;
      boss.fineCooldown = 0;
      if (enemy.state === 'scream_charge') enemy.state = 'walking';
      ctx.addBubble('SEGUNDO TERÇO! VEM MULTA AÍ!', enemy.x, enemy.row, 'warning', 2.2);
    }
  }

  while (boss.groupsCalled < boss.reinforcements.length) {
    const group = boss.reinforcements[boss.groupsCalled];
    const threshold = enemy.maxHp * group.hpFraction;
    if (enemy.hp > threshold) break;
    boss.groupsCalled++;
    if (previousHp <= threshold) continue;
    boss.warnedRoutes.push({ row: group.row, remaining: BOSS_REINFORCEMENT_WARNING });
    ctx.onBossReinforcements(group);
  }
}

function updateScream(enemy: EnemyEntity, dt: number, ctx: CombatContext, frantic: boolean): boolean {
  if (enemy.state === 'scream_charge') {
    enemy.screamTelegraphTimer -= dt;
    if (enemy.screamTelegraphTimer <= 0) {
      for (const helper of ctx.helpers) {
        if (!helper.dead && helper.row === enemy.row) {
          helper.stunTimer = Math.max(helper.stunTimer, SCREAM_STUN);
        }
      }
      enemy.screamCooldown = frantic ? 8 : SCREAM_COOLDOWN;
      enemy.screamJustFiredTimer = 0.85;
      enemy.state = 'walking';
      ctx.addBubble('OLHA O QUE EU FAÇO!!', enemy.x, enemy.row, 'warning', 2);
      ctx.emit({ type: 'boss_scream', row: enemy.row, x: enemy.x, enemyType: 'chefe' });
    }
    return true;
  }
  enemy.screamCooldown -= dt;
  if (enemy.screamCooldown > 0) return false;
  enemy.state = 'scream_charge';
  enemy.screamTelegraphTimer = SCREAM_TELEGRAPH;
  ctx.addBubble('RESPIRA FUNDO... SILÊNCIO!!', enemy.x, enemy.row, 'warning', SCREAM_TELEGRAPH);
  ctx.emit({ type: 'boss_scream_warn', row: enemy.row, x: enemy.x, enemyType: 'chefe' });
  return true;
}

function updateFine(boss: BossCombatState, dt: number, ctx: CombatContext): void {
  boss.fineCooldown -= dt;
  const fine = boss.fine;
  if (fine) {
    const target = fine.target;
    if (target.dead || !ctx.helpers.includes(target)) {
      boss.fine = null;
    } else if (fine.warning > 0) {
      fine.warning = Math.max(0, fine.warning - dt);
      if (fine.warning === 0) {
        fine.remaining = FINE_STUN;
        target.stunTimer = Math.max(target.stunTimer, FINE_STUN);
        ctx.addBubble('TORRE MULTADA!', target.x, target.row, 'warning', FINE_STUN);
      }
    } else {
      fine.remaining = Math.max(0, fine.remaining - dt);
      if (fine.remaining === 0) boss.fine = null;
    }
    return;
  }
  if (boss.fineCooldown > 0 || boss.shotsByHelper.size === 0) return;
  let mostShots = 0;
  let target: HelperEntity | null = null;
  for (const helper of ctx.helpers) {
    if (helper.dead) continue;
    const shots = boss.shotsByHelper.get(helper.id) ?? 0;
    if (shots > mostShots) {
      mostShots = shots;
      target = helper;
    }
  }
  if (!target) return;
  boss.fine = { target, warning: FINE_TELEGRAPH, remaining: 0 };
  boss.fineCooldown = FINE_COOLDOWN + FINE_TELEGRAPH;
  ctx.addBubble('VAI LEVAR MULTA!', target.x, target.row, 'warning', FINE_TELEGRAPH);
}

/** Returns true when a scream stops the boss in place for this tick. */
export function updateBoss(enemy: EnemyEntity, dt: number, ctx: CombatContext): boolean {
  const boss = enemy.bossCombat;
  if (!boss) return false;
  for (let i = boss.warnedRoutes.length - 1; i >= 0; i--) {
    boss.warnedRoutes[i].remaining -= dt;
    if (boss.warnedRoutes[i].remaining <= 0) boss.warnedRoutes.splice(i, 1);
  }
  if (boss.behavior === 'fine' || (boss.behavior === 'final' && boss.phase === 2)) {
    updateFine(boss, dt, ctx);
    return false;
  }
  if (boss.behavior === 'scream' || boss.behavior === 'final') {
    return updateScream(enemy, dt, ctx, boss.phase === 3);
  }
  return false;
}

export function getBossCombatSnapshot(enemy: EnemyEntity): BossCombatSnapshot | null {
  const boss = enemy.bossCombat;
  if (!boss) return null;
  const warnings = boss.warnedRoutes.map(({ row }) => `Caravana chegando no corredor ${row + 1}!`);
  const fine = boss.fine;
  const target = fine?.target;
  const targetName = target
    ? `${HELPERS_CONFIG[target.type].shortName} no corredor ${target.row + 1}, casa ${target.col + 1}`
    : null;
  if (fine && fine.warning > 0) warnings.push(`Multa iminente em ${targetName}!`);
  if (enemy.state === 'scream_charge') warnings.push(`Grito no corredor ${enemy.row + 1}! As torres vão paralisar.`);
  const phaseLabel = boss.behavior === 'final'
    ? ['Fase 1 de 3 · Gritos', 'Fase 2 de 3 · Multas', 'Fase 3 de 3 · Gritos e reforços'][boss.phase - 1]
    : null;
  const status = fine && fine.remaining > 0
    ? `Multa aplicada em ${targetName}`
    : boss.shieldMaxHp > 0 && boss.shieldHp === 0 ? 'Bolsa quebrada · Chefe exposta' : null;
  return { phaseLabel, shieldHp: boss.shieldHp, shieldMaxHp: boss.shieldMaxHp, warnings, status };
}
