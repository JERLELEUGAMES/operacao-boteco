import { ENEMIES_CONFIG } from '../config/enemiesConfig';
import { crossJunction, type JunctionMode } from './Junction';
import {
  COOLER_BARRICADE_X,
  COOLER_ICE_RADIUS,
  COOLER_ICE_X,
  COOLER_SLOW_DURATION,
  COOLER_SLOW_PERCENT,
} from '../config/coolerConfig';
import { BOTECO_LINE_X, ENEMY_SPAWN_X } from '../config/gameConfig';
import { getHelperLevelStats, LATINHA_TARGETS_PER_CAN } from '../config/helpersConfig';
import { MOSAIC_ROW, MOSAIC_X } from './Sidewalk';
import type {
  BeerPuddleEntity,
  CoolerDefense,
  EnemyEntity,
  GameEventPayload,
  HelperEntity,
  ProjectileEntity,
  ProjectileKind,
  SidewalkBarricade,
} from './types';

const PROJECTILE_HIT_RADIUS = 0.42;
const BLOCKING_REACH = 0.52;

export interface CombatContext {
  junction: JunctionMode | null;
  helpers: HelperEntity[];
  enemies: EnemyEntity[];
  projectiles: ProjectileEntity[];
  puddles: BeerPuddleEntity[];
  coolerDefense: CoolerDefense | null;
  sidewalkBarricade: SidewalkBarricade | null;
  mosaicExit: number | null;
  nextId: (prefix: string) => string;
  emit: (event: GameEventPayload) => void;
  addBubble: (
    text: string,
    x: number,
    row: number,
    variant: 'enemy' | 'owner' | 'tip' | 'damage' | 'warning',
    ttl?: number
  ) => void;
  onEnemyDefeated: (enemy: EnemyEntity) => void;
  onEnemyReachedBoteco: (enemy: EnemyEntity) => void;
  onHelperDefeated: (helper: HelperEntity) => void;
}

export class CombatSystem {
  public update(dt: number, ctx: CombatContext): void {
    this.updateHelpers(dt, ctx);
    this.updateProjectiles(dt, ctx);
    this.updatePuddles(dt, ctx);
    this.updateEnemies(dt, ctx);
  }

  private updateHelpers(dt: number, ctx: CombatContext): void {
    for (const helper of ctx.helpers) {
      if (helper.dead) {
        helper.deathTimer = Math.max(0, helper.deathTimer - dt);
        continue;
      }

      if (helper.hitFlashTimer > 0) helper.hitFlashTimer = Math.max(0, helper.hitFlashTimer - dt);
      if (helper.attackAnimTimer > 0) helper.attackAnimTimer = Math.max(0, helper.attackAnimTimer - dt);
      if (helper.upgradeAnimTimer > 0) helper.upgradeAnimTimer = Math.max(0, helper.upgradeAnimTimer - dt);

      if (helper.stunTimer > 0) {
        helper.stunTimer = Math.max(0, helper.stunTimer - dt);
        continue;
      }

      const stats = getHelperLevelStats(helper.type, helper.level, helper.specialization);

      // Continue Rei da Latinha's active burst.
      if (helper.type === 'latinha' && helper.burstRemaining > 0) {
        helper.burstTimer -= dt;
        if (helper.burstTimer <= 0) {
          this.spawnProjectile(helper, 'can', 6.8, stats.damage, ctx);
          helper.burstRemaining--;
          helper.burstTimer = 0.16;
          helper.attackAnimTimer = 0.22;
        }
      }

      if (stats.attackInterval <= 0) continue;

      if (helper.attackCooldown > 0) {
        helper.attackCooldown = Math.max(0, helper.attackCooldown - dt);
      }

      if (helper.attackCooldown > 0) continue;

      if (helper.type === 'garrafa' || helper.type === 'pedrada' || helper.type === 'trabuco') {
        const hasTarget = ctx.enemies.some(
          (e) =>
            e.state !== 'dying' &&
            e.row === helper.row &&
            e.x >= helper.x - 0.15 &&
            e.x <= helper.x + stats.range &&
            e.x <= ENEMY_SPAWN_X - 0.05
        );

        if (hasTarget) {
          const kind: ProjectileKind =
            helper.type === 'garrafa'
              ? 'bottle'
              : helper.type === 'pedrada'
              ? 'stone'
              : 'pellet';
          const speed = kind === 'pellet' ? 9.8 : kind === 'stone' ? 5.2 : 6.0;
          this.spawnProjectile(helper, kind, speed, stats.damage, ctx);
          helper.attackCooldown = stats.attackInterval;
          helper.attackAnimTimer = helper.type === 'trabuco' ? 0.22 : 0.35;
        }
      } else if (helper.type === 'latinha' && helper.burstRemaining === 0) {
        const hasTarget = ctx.enemies.some(
          (e) =>
            e.state !== 'dying' &&
            e.row === helper.row &&
            e.x >= helper.x - 0.15 &&
            e.x <= helper.x + stats.range &&
            e.x <= ENEMY_SPAWN_X - 0.05
        );

        if (hasTarget) {
          const count = stats.burstCount ?? 3;
          this.spawnProjectile(helper, 'can', 6.8, stats.damage, ctx);
          helper.burstRemaining = Math.max(0, count - 1);
          helper.burstTimer = 0.16;
          helper.attackCooldown = stats.attackInterval;
          helper.attackAnimTimer = 0.35;
        }
      } else if (helper.type === 'cadeira') {
        // Grandão da Cadeira: close-range chair smash on same lane
        let closest: EnemyEntity | null = null;
        let closestDist = Infinity;
        for (const e of ctx.enemies) {
          if (e.state === 'dying' || e.row !== helper.row) continue;
          if (e.x >= helper.x - 0.35 && e.x <= helper.x + stats.range) {
            const dist = Math.abs(e.x - helper.x);
            if (dist < closestDist) {
              closestDist = dist;
              closest = e;
            }
          }
        }

        if (closest) {
          const damage = this.damageEnemy(closest, stats.damage, ctx);
          helper.attackCooldown = stats.attackInterval;
          helper.attackAnimTimer = 0.38;
          ctx.emit({
            type: 'chair_hit',
            row: helper.row,
            x: closest.x,
            value: damage,
            helperType: 'cadeira',
          });
        }
      } else if (helper.type === 'copo') {
        // Véio do Copo: creates a beer puddle on the ground under the closest enemy in lane
        let closest: EnemyEntity | null = null;
        let closestX = Infinity;
        for (const e of ctx.enemies) {
          if (e.state === 'dying' || e.row !== helper.row) continue;
          if (e.x >= helper.x - 0.1 && e.x <= helper.x + stats.range && e.x < closestX) {
            closestX = e.x;
            closest = e;
          }
        }

        if (closest) {
          const targetX = Math.min(ENEMY_SPAWN_X - 0.5, Math.max(helper.x + 0.5, closest.x - 0.25));
          const puddleRow = ctx.mosaicExit !== null && helper.row === MOSAIC_ROW
            && Math.floor(targetX) === Math.floor(MOSAIC_X) ? ctx.mosaicExit : helper.row;
          // Cap at 2 puddles per destination lane.
          const lanePuddles = ctx.puddles.filter((p) => p.row === puddleRow);
          if (lanePuddles.length >= 2) {
            const oldest = lanePuddles[0];
            const idx = ctx.puddles.indexOf(oldest);
            if (idx !== -1) ctx.puddles.splice(idx, 1);
          }

          ctx.puddles.push({
            id: ctx.nextId('puddle'),
            row: puddleRow,
            x: targetX,
            radius: 0.72,
            slowPercent: stats.slowPercent ?? 40,
            slowDuration: stats.slowDuration ?? 4.0,
            age: 0,
            lifetime: stats.puddleDuration ?? 7.0,
          });

          if (stats.damage > 0) {
            this.damageEnemy(closest, stats.damage, ctx);
          }

          helper.attackCooldown = stats.attackInterval;
          helper.attackAnimTimer = 0.48;
          ctx.emit({
            type: 'puddle_splash',
            row: puddleRow,
            x: targetX,
            helperType: 'copo',
          });
        }
      }
    }
  }

  private spawnProjectile(
    helper: HelperEntity,
    kind: ProjectileKind,
    speed: number,
    damage: number,
    ctx: CombatContext
  ): void {
    const proj: ProjectileEntity = {
      id: ctx.nextId('proj'),
      kind,
      row: helper.row,
      x: helper.x + 0.35,
      speed,
      damage,
      sourceHelperId: helper.id,
    };
    if (kind === 'can') proj.hitEnemyIds = new Set();
    ctx.projectiles.push(proj);
    ctx.emit({
      type: kind === 'pellet' ? 'trabuco_fire' : 'projectile_fire',
      row: helper.row,
      x: helper.x,
      helperType: helper.type,
      projectileKind: kind,
    });
  }

  private updateProjectiles(dt: number, ctx: CombatContext): void {
    for (let i = ctx.projectiles.length - 1; i >= 0; i--) {
      const proj = ctx.projectiles[i];
      const previousX = proj.x;
      proj.x += proj.speed * dt;

      const hitEnemyIds = proj.hitEnemyIds;
      // A piercing can checks the full path it traveled this tick.
      const collisionStart = (hitEnemyIds ? previousX : proj.x) - PROJECTILE_HIT_RADIUS;
      let hitsRemaining = hitEnemyIds ? LATINHA_TARGETS_PER_CAN - hitEnemyIds.size : 1;
      while (hitsRemaining > 0) {
        const hitEnemy = this.findProjectileTarget(proj, collisionStart, ctx.enemies);
        if (!hitEnemy) break;

        hitEnemyIds?.add(hitEnemy.id);
        hitsRemaining--;
        const damage = this.damageEnemy(hitEnemy, proj.damage, ctx);
        ctx.emit({
          type: 'projectile_hit',
          row: proj.row,
          x: hitEnemy.x,
          value: damage,
          projectileKind: proj.kind,
        });
      }

      if (hitsRemaining === 0 || proj.x > ENEMY_SPAWN_X + 0.6) {
        ctx.projectiles.splice(i, 1);
      }
    }
  }

  private findProjectileTarget(
    projectile: ProjectileEntity,
    collisionStart: number,
    enemies: EnemyEntity[]
  ): EnemyEntity | null {
    const collisionEnd = projectile.x + PROJECTILE_HIT_RADIUS;
    let closest: EnemyEntity | null = null;
    for (const enemy of enemies) {
      if (enemy.state === 'dying' || enemy.row !== projectile.row) continue;
      if (projectile.hitEnemyIds?.has(enemy.id)) continue;
      if (enemy.x < collisionStart || enemy.x > collisionEnd) continue;
      if (!closest || enemy.x < closest.x) closest = enemy;
    }
    return closest;
  }

  private updatePuddles(dt: number, ctx: CombatContext): void {
    for (let i = ctx.puddles.length - 1; i >= 0; i--) {
      const puddle = ctx.puddles[i];
      puddle.age += dt;
      if (puddle.age >= puddle.lifetime) {
        ctx.puddles.splice(i, 1);
        continue;
      }

      for (const enemy of ctx.enemies) {
        if (enemy.state === 'dying' || enemy.row !== puddle.row) continue;
        if (Math.abs(enemy.x - puddle.x) <= puddle.radius) {
          this.applySlow(enemy, puddle.slowPercent, puddle.slowDuration);
        }
      }
    }
  }

  private applySlow(enemy: EnemyEntity, percent: number, duration: number): void {
    if (percent < enemy.slowPercent) return;
    enemy.slowTimer = percent === enemy.slowPercent ? Math.max(enemy.slowTimer, duration) : duration;
    enemy.slowPercent = percent;
  }

  private updateEnemies(dt: number, ctx: CombatContext): void {
    for (let i = ctx.enemies.length - 1; i >= 0; i--) {
      const enemy = ctx.enemies[i];

      if (enemy.hitFlashTimer > 0) {
        enemy.hitFlashTimer = Math.max(0, enemy.hitFlashTimer - dt);
      }
      if (enemy.attackAnimTimer > 0) {
        enemy.attackAnimTimer = Math.max(0, enemy.attackAnimTimer - dt);
      }
      if (enemy.screamJustFiredTimer > 0) {
        enemy.screamJustFiredTimer = Math.max(0, enemy.screamJustFiredTimer - dt);
      }
      if (enemy.slowTimer > 0) {
        enemy.slowTimer = Math.max(0, enemy.slowTimer - dt);
        if (enemy.slowTimer <= 0) {
          enemy.slowPercent = 0;
        }
      }

      if (enemy.state === 'dying') {
        enemy.deathTimer -= dt;
        if (enemy.deathTimer <= 0) {
          ctx.enemies.splice(i, 1);
        }
        continue;
      }

      // Boss scream ability
      if (enemy.type === 'chefe') {
        const bossCfg = ENEMIES_CONFIG.chefe;
        if (enemy.state === 'scream_charge') {
          enemy.screamTelegraphTimer -= dt;
          if (enemy.screamTelegraphTimer <= 0) {
            const stunDuration = bossCfg.screamStunDuration ?? 2.0;
            for (const h of ctx.helpers) {
              if (!h.dead && h.row === enemy.row) {
                h.stunTimer = Math.max(h.stunTimer, stunDuration);
              }
            }
            enemy.screamCooldown = bossCfg.screamCooldown ?? 10.0;
            enemy.screamJustFiredTimer = 0.85;
            enemy.state = 'walking';
            ctx.addBubble('OLHA O QUE EU FAÇO!!', enemy.x, enemy.row, 'warning', 2.0);
            ctx.emit({
              type: 'boss_scream',
              row: enemy.row,
              x: enemy.x,
              enemyType: 'chefe',
            });
          }
          continue;
        } else {
          enemy.screamCooldown -= dt;
          if (enemy.screamCooldown <= 0) {
            enemy.state = 'scream_charge';
            enemy.screamTelegraphTimer = bossCfg.screamTelegraph ?? 1.5;
            ctx.addBubble('RESPIRA FUNDO... SILÊNCIO!!', enemy.x, enemy.row, 'warning', 1.5);
            ctx.emit({
              type: 'boss_scream_warn',
              row: enemy.row,
              x: enemy.x,
              enemyType: 'chefe',
            });
            continue;
          }
        }
      }

      const cooler = ctx.coolerDefense;
      if (cooler?.row === enemy.row) {
        if (cooler.ice > 0 && Math.abs(enemy.x - COOLER_ICE_X) <= COOLER_ICE_RADIUS
          && !cooler.icedEnemies.has(enemy.id)) {
          cooler.ice--;
          cooler.icedEnemies.add(enemy.id);
          this.applySlow(enemy, COOLER_SLOW_PERCENT, COOLER_SLOW_DURATION);
          ctx.addBubble('Escorregou!', enemy.x, enemy.row, 'warning', 1.05);
        }
        if (cooler.crateHp > 0 && Math.abs(enemy.x - COOLER_BARRICADE_X) <= 0.28) {
          if (this.attackBarricade(enemy, dt)) {
            cooler.crateHp = Math.max(0, cooler.crateHp - enemy.damage);
            if (cooler.crateHp === 0) {
              ctx.addBubble('Engradado quebrou!', COOLER_BARRICADE_X, enemy.row, 'warning', 1.05);
            }
          }
          continue;
        }
      }

      const barricade = ctx.sidewalkBarricade;
      if (barricade?.row === enemy.row && barricade.hp > 0
        && enemy.x >= barricade.x && enemy.x <= barricade.x + BLOCKING_REACH) {
        if (this.attackBarricade(enemy, dt)) {
          barricade.hp = Math.max(0, barricade.hp - enemy.damage);
          if (barricade.hp === 0) {
            ctx.addBubble('Barricada quebrou!', barricade.x, enemy.row, 'warning', 1.05);
          }
        }
        continue;
      }

      // Check for blocking helper on same row
      let blocker: HelperEntity | null = null;
      let blockerX = -Infinity;
      for (const h of ctx.helpers) {
        if (h.dead || h.row !== enemy.row) continue;
        if (enemy.x >= h.x - 0.2 && enemy.x <= h.x + BLOCKING_REACH && h.x > blockerX) {
          blockerX = h.x;
          blocker = h;
        }
      }

      if (blocker) {
        enemy.state = 'attacking';
        enemy.blockedByHelperId = blocker.id;
        enemy.attackCooldown -= dt;
        if (enemy.attackCooldown <= 0) {
          enemy.attackCooldown = enemy.attackInterval;
          enemy.attackAnimTimer = 0.35;
          blocker.hp -= enemy.damage;
          blocker.hitFlashTimer = 0.18;
          ctx.emit({
            type: 'helper_hit',
            row: blocker.row,
            x: blocker.x,
            value: enemy.damage,
            helperType: blocker.type,
          });
          if (blocker.hp <= 0) {
            blocker.hp = 0;
            blocker.dead = true;
            blocker.deathTimer = 0.45;
            enemy.blockedByHelperId = null;
            enemy.state = 'walking';
            ctx.emit({
              type: 'helper_defeat',
              row: blocker.row,
              x: blocker.x,
              helperType: blocker.type,
            });
            ctx.onHelperDefeated(blocker);
          }
        }
      } else {
        enemy.blockedByHelperId = null;
        enemy.state = 'walking';
        enemy.attackCooldown = Math.min(enemy.attackCooldown, 0.25);
        const speedMult = enemy.slowTimer > 0 ? Math.max(0.2, 1 - enemy.slowPercent / 100) : 1;
        enemy.x -= enemy.speed * speedMult * dt;
        if (ctx.junction) crossJunction(enemy);

        if (enemy.x <= BOTECO_LINE_X) {
          ctx.enemies.splice(i, 1);
          ctx.onEnemyReachedBoteco(enemy);
        }
      }
    }
  }

  private attackBarricade(enemy: EnemyEntity, dt: number): boolean {
    enemy.state = 'attacking';
    enemy.blockedByHelperId = null;
    enemy.attackCooldown -= dt;
    if (enemy.attackCooldown > 0) return false;
    enemy.attackCooldown = enemy.attackInterval;
    enemy.attackAnimTimer = 0.35;
    return true;
  }

  private damageEnemy(enemy: EnemyEntity, amount: number, ctx: CombatContext): number {
    if (enemy.state === 'dying') return 0;
    const damage = Math.max(1, amount - enemy.armor);
    enemy.hp = Math.max(0, enemy.hp - damage);
    enemy.hitFlashTimer = 0.16;
    ctx.addBubble(`-${damage}`, enemy.x, enemy.row, 'damage', 0.65);
    ctx.emit({
      type: 'enemy_hit',
      row: enemy.row,
      x: enemy.x,
      value: damage,
      enemyType: enemy.type,
    });

    if (enemy.hp <= 0) {
      enemy.state = 'dying';
      enemy.deathTimer = enemy.type === 'chefe' ? 1.1 : 0.55;
      enemy.blockedByHelperId = null;
      ctx.emit({
        type: 'enemy_defeat',
        row: enemy.row,
        x: enemy.x,
        enemyType: enemy.type,
      });
      ctx.onEnemyDefeated(enemy);
    }
    return damage;
  }
}
