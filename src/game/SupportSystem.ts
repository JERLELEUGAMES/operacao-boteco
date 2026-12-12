import { colToLogicalX, GRID_COLS, GRID_ROWS } from '../config/gameConfig';
import { CARAMELO, POWERS, TASK_BONUSES } from '../config/supportConfig';
import type { CombatContext } from './CombatSystem';
import { hasLineOfSight } from './Junction';
import type { BotecoTaskType, EnemyEntity, HelperEntity } from './types';

export type SupportAction = 'caramelo' | 'pedra' | 'rodada' | 'caipirinha';

export interface Caramelo {
  x: number;
  row: number;
  targetRow: number | null;
  targetX: number;
  moving: boolean;
  maxHp: number;
  hp: number;
  respawn: number;
  attackCooldown: number;
  attackAnim: number;
  hitFlash: number;
}

export interface SupportState {
  dog: Caramelo;
  selected: Exclude<SupportAction, 'rodada'> | null;
  cooldown: number;
  boost: number;
  bonus: BotecoTaskType | null;
  saves: number;
}

export function createSupport(): SupportState {
  return {
    dog: {
      x: 0, row: 2, targetRow: null, targetX: 0, moving: false,
      maxHp: CARAMELO.hp, hp: CARAMELO.hp, respawn: 0,
      attackCooldown: 0, attackAnim: 0, hitFlash: 0,
    },
    selected: null, cooldown: 0, boost: 0, bonus: null, saves: 0,
  };
}

export function armBonus(support: SupportState, type: BotecoTaskType) {
  support.bonus = type;
  support.saves = type === 'futebol' ? TASK_BONUSES.futebol.saves : 0;
}

function nearestEnemy(enemies: EnemyEntity[], row: number, exclude?: EnemyEntity) {
  let first: EnemyEntity | undefined;
  for (const enemy of enemies) {
    if (enemy !== exclude && enemy.row === row && enemy.state !== 'dying' && (!first || enemy.x < first.x)) first = enemy;
  }
  return first;
}

function injuredHelper(helpers: HelperEntity[], row: number, col?: number) {
  let candidate: HelperEntity | undefined;
  for (const h of helpers) {
    if (h.dead || h.row !== row || h.hp >= h.maxHp) continue;
    if (col !== undefined) {
      if (h.col === col) return h;
    } else if (!candidate || h.hp / h.maxHp < candidate.hp / candidate.maxHp) {
      candidate = h;
    }
  }
  return candidate;
}

export function validSupportTarget(
  action: SupportState['selected'], row: number, col: number, enemies: EnemyEntity[], helpers: HelperEntity[],
) {
  if (action === 'pedra') return Boolean(nearestEnemy(enemies, row));
  if (action === 'caipirinha') return Boolean(injuredHelper(helpers, row, col));
  return action === 'caramelo';
}

type DealDamage = (enemy: EnemyEntity, amount: number, ctx: CombatContext) => number;

// A numbered shortcut chooses a lane. A tap also specifies the exact tile.
export function useSupport(
  action: SupportAction, ctx: CombatContext, damage: DealDamage, row?: number, col?: number,
): boolean {
  const { support, helpers, enemies } = ctx;
  const { dog } = support;
  if (action === 'caramelo' ? dog.respawn > 0 : support.cooldown > 0) return false;
  if (action === 'rodada') {
    const team = helpers.filter(h => !h.dead);
    if (!team.length) return false;
    support.boost = support.bonus === 'chope' ? TASK_BONUSES.chope.duration : POWERS.boostDuration;
    if (support.bonus === 'chope') support.bonus = null;
    for (const h of team) h.upgradeAnimTimer = 0.6;
    ctx.emit({ type: 'team_boost' });
  } else {
    if (row === undefined || !Number.isInteger(row) || row < 0 || row >= GRID_ROWS
      || (col !== undefined && (!Number.isInteger(col) || col < 0 || col >= GRID_COLS))) return false;
    if (action === 'caramelo') {
      const enemy = nearestEnemy(enemies, row);
      const targetCol = col ?? (enemy ? Math.max(0, Math.floor(enemy.x - 1)) : 2);
      dog.targetX = colToLogicalX(targetCol);
      dog.targetRow = row;
      dog.moving = dog.x !== dog.targetX || dog.row !== row;
      support.selected = null;
      ctx.emit({ type: 'dog_call', x: dog.targetX, row });
      return true;
    }
    if (action === 'pedra') {
      const enemy = nearestEnemy(enemies, row);
      if (!enemy) return false;
      const second = support.bonus === 'sinuca' ? nearestEnemy(enemies, row, enemy) : undefined;
      const hit = damage(enemy, POWERS.stoneDamage, ctx);
      ctx.emit({ type: 'projectile_hit', projectileKind: 'stone', row, x: enemy.x, value: hit });
      if (second) {
        support.bonus = null;
        const bounce = damage(second, POWERS.stoneDamage * TASK_BONUSES.sinuca.fraction, ctx);
        ctx.emit({ type: 'projectile_hit', projectileKind: 'stone', row, x: second.x, value: bounce });
        ctx.addBubble('De tabela!', second.x, row, 'tip', 1.2);
      }
    } else if (action === 'caipirinha') {
      const helper = injuredHelper(helpers, row, col);
      if (!helper) return false;
      const restored = Math.min(POWERS.heal, helper.maxHp - helper.hp);
      helper.hp += restored;
      ctx.addBubble(`+${restored} PV`, helper.x, row, 'tip', 1.3);
      ctx.emit({ type: 'heal_helper', row, x: helper.x, value: restored });
    } else return false;
  }
  support.cooldown = POWERS.cooldown;
  support.selected = null;
  return true;
}

export function dogGuards(dog: Caramelo, enemy: EnemyEntity, ctx: CombatContext): boolean {
  return dog.targetRow === enemy.row && !dog.moving && dog.hp > 0
    && enemy.x >= dog.x - 0.35 && enemy.x <= dog.x + 0.62
    && hasLineOfSight(ctx.junction, enemy.row, dog.x, enemy.x);
}

export function updateSupport(dt: number, ctx: CombatContext, damage: DealDamage) {
  const support = ctx.support;
  support.cooldown = Math.max(0, support.cooldown - dt);
  support.boost = Math.max(0, support.boost - dt);
  const dog = support.dog;
  if (dog.targetRow === null) return;
  dog.hitFlash = Math.max(0, dog.hitFlash - dt);
  dog.attackAnim = Math.max(0, dog.attackAnim - dt);
  dog.attackCooldown = Math.max(0, dog.attackCooldown - dt);
  if (dog.respawn > 0) {
    dog.respawn = Math.max(0, dog.respawn - dt);
    if (dog.respawn > 0) return;
    dog.hp = dog.maxHp;
    dog.x = 0;
    dog.moving = true;
    ctx.addBubble('Voltei!', dog.x, dog.row, 'tip', 1);
    ctx.emit({ type: 'dog_call', x: dog.targetX, row: dog.targetRow });
  }
  if (dog.moving) {
    const dx = dog.targetX - dog.x;
    const dr = dog.targetRow - dog.row;
    const distance = Math.hypot(dx, dr);
    const step = CARAMELO.speed * dt;
    if (distance > step) {
      dog.x += step * dx / distance;
      dog.row += step * dr / distance;
      return;
    }
    dog.x = dog.targetX;
    dog.row = dog.targetRow;
    dog.moving = false;
  }
  if (dog.attackCooldown > 0) return;
  let target: EnemyEntity | undefined;
  for (const enemy of ctx.enemies) {
    if (enemy.state !== 'dying' && dogGuards(dog, enemy, ctx) && (!target || enemy.x < target.x)) target = enemy;
  }
  if (target) {
    dog.attackCooldown = CARAMELO.interval;
    dog.attackAnim = 0.24;
    damage(target, CARAMELO.damage, ctx);
  }
}

export function hitDog(enemy: EnemyEntity, ctx: CombatContext) {
  const { dog } = ctx.support;
  if (ctx.support.saves > 0) {
    if (--ctx.support.saves === 0) ctx.support.bonus = null;
    ctx.addBubble('Defendeu!', dog.x, dog.row, 'tip', 1);
    return;
  }
  dog.hp = Math.max(0, dog.hp - enemy.damage);
  dog.hitFlash = 0.16;
  if (dog.hp > 0) return;
  dog.respawn = CARAMELO.rest;
  if (ctx.support.selected === 'caramelo') ctx.support.selected = null;
  ctx.addBubble('Pausa pra soneca!', dog.x, dog.row, 'warning', 1.3);
}
