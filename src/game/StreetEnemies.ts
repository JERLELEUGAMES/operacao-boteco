import { POWER_IDS, POWERS, PURSUERS, type Pursuer } from '../config/survivalConfig';
import type { Point, Survival } from './Survival';

export function makeEnemy(kind: Pursuer, x: number, y: number, rush: boolean, reward = true) {
  const hp = Math.round(PURSUERS[kind].hp * (rush && kind !== 'chefe' ? 1.12 : 1));
  return {
    kind, x, y, hp, maxHp: hp, reward, slow: 0, frozen: 0, canHit: 0, flash: 0, facing: Math.PI,
    cooldown: kind === 'sogra' ? 1.7 : 0.75, target: null as Point | null, dash: 0, stolen: 0,
  };
}
export type StreetEnemy = ReturnType<typeof makeEnemy>;
export const SLAM_RADIUS = 2.15;
export const CHARGE_TIME = 0.8;

export function steal(game: Survival, e: StreetEnemy) {
  if (e.kind !== 'batedor' || e.stolen || !game.xp) return;
  e.stolen = Math.min(3, game.xp);
  game.xp -= e.stolen;
  e.cooldown = 2;
  game.notice = { text: 'Pega o Batedor! −' + e.stolen + (e.stolen === 1 ? ' moeda' : ' moedas'), left: 2 };
}

// True while a telegraph locks the actor in place. Only the marked point is hit,
// so both the dash and the slam can be dodged even when the hero is surrounded.
export function specialAction(game: Survival, e: StreetEnemy, dt: number) {
  const h = game.hero;
  const d = Math.hypot(h.x - e.x, h.y - e.y);
  e.cooldown -= dt;
  if (e.target) {
    if (e.cooldown > 0) return true;
    if (e.kind === 'chefe') {
      game.pulse(e.target, 'slam', SLAM_RADIUS);
      if (Math.hypot(e.target.x - h.x, e.target.y - h.y) <= SLAM_RADIUS) game.hurt(16);
      e.cooldown = e.hp < e.maxHp / 2 ? 1.6 : 2.5;
    } else {
      e.facing = Math.atan2(e.target.x - e.x, e.target.y - e.y);
      e.dash = 0.82;
      e.cooldown = 4;
    }
    e.target = null;
    return true;
  }
  if (e.cooldown > 0) return false;
  switch (e.kind) {
    case 'chefe':
    case 'entregador':
      if (d > (e.kind === 'chefe' ? 3.9 : 7)) break;
      e.target = { x: h.x, y: h.y };
      e.cooldown = e.kind === 'chefe' ? 1.1 : CHARGE_TIME;
      return true;
    case 'sogra':
      if (d > 4.7) break;
      e.cooldown = Infinity;
      // Relatives add pressure without creating a second source of XP.
      for (const side of [-1, 1]) {
        for (const dy of [0, 1, -1]) {
          if (game.spawn('filho', e.x + side, e.y + dy, false)) break;
        }
      }
      game.pulse(e, 'call', 1.85);
      break;
    case 'enfermeira': {
      const allies = game.enemies.filter(o => o !== e && o.kind !== 'chefe' && o.hp > 0 && o.hp < o.maxHp &&
        Math.hypot(e.x - o.x, e.y - o.y) < 3.25);
      if (!allies.length) break;
      for (const ally of allies) ally.hp = Math.min(ally.maxHp, ally.hp + 14);
      game.pulse(e, 'heal', 3.25);
      e.cooldown = 2.4;
      break;
    }
    case 'fiscal': {
      if (game.suspended || d > 4.25) break;
      const id = POWER_IDS.reduce((a, b) => game.powers[a] >= game.powers[b] ? a : b);
      if (!game.powers[id]) break;
      game.suspended = { id, left: 4, source: e };
      game.notice = { text: 'Fiscal suspendeu ' + POWERS[id].name, left: 1.6 };
      game.pulse(e, 'audit', 4.25);
      e.cooldown = Infinity;
      break;
    }
  }
  return false;
}
