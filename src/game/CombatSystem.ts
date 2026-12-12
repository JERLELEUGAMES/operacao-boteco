import { POWERS } from '../config/supportConfig';
import { dogGuards, hitDog, updateSupport, type SupportState } from './SupportSystem';
import type { BossReinforcement } from '../config/wavesConfig';
import { ENEMIES_CONFIG, NEIGHBOR_ABILITIES } from '../config/enemiesConfig';
import { crossJunction, hasLineOfSight, limitKnockbackX, type JunctionMode } from './Junction';
import {
  COOLER_BARRICADE_X,
  COOLER_ICE_RADIUS,
  COOLER_ICE_X,
  COOLER_SLOW_DURATION,
  COOLER_SLOW_PERCENT,
} from '../config/coolerConfig';
import { BOTECO_LINE_X, ENEMY_SPAWN_X } from '../config/gameConfig';
import { getHelperLevelStats, HELPER_SPECIALIZATIONS, LATINHA_TARGETS_PER_CAN } from '../config/helpersConfig';
import { MOSAIC_ROW, MOSAIC_X } from './Sidewalk';
import { absorbBossDamage, onBossDamaged, registerBossShot, updateBoss } from './BossSystem';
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
const RANGED_ATTACKS = {
  garrafa: { kind: 'bottle', speed: 6 },
  pedrada: { kind: 'stone', speed: 5.2 },
  trabuco: { kind: 'pellet', speed: 9.8 },
  latinha: { kind: 'can', speed: 6.8 },
  cadeira: null,
  copo: null,
} as const;

export interface CombatContext {
  support: SupportState;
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
  onBossReinforcements: (group: BossReinforcement) => void;
  onEnemyReachedBoteco: (enemy: EnemyEntity) => void;
  onHelperDefeated: (helper: HelperEntity) => void;
}

export class CombatSystem {
  private readonly bottleFocus = new WeakMap<HelperEntity, { targetId: string; hits: number }>();
  private readonly chairBlockHits = new WeakMap<HelperEntity, number>();

  public update(dt: number, ctx: CombatContext): void {
    this.updateHelpers(dt, ctx);
    updateSupport(dt, ctx, CombatSystem.damageEnemy);
    this.updateProjectiles(dt, ctx);
    this.updatePuddles(dt, ctx);
    this.updateEnemies(dt, ctx);
  }

  private updateHelpers(dt: number, ctx: CombatContext): void {
    const attackDt = ctx.support.boost > 0 ? dt * POWERS.boostRate : dt;
    for (const helper of ctx.helpers) {
      if (helper.dead) {
        helper.deathTimer = Math.max(0, helper.deathTimer - dt);
        continue;
      }

      if (helper.hitFlashTimer > 0) helper.hitFlashTimer = Math.max(0, helper.hitFlashTimer - dt);
      if (helper.attackAnimTimer > 0) helper.attackAnimTimer = Math.max(0, helper.attackAnimTimer - dt);
      if (helper.upgradeAnimTimer > 0) helper.upgradeAnimTimer = Math.max(0, helper.upgradeAnimTimer - dt);
      if (helper.pushCooldown) helper.pushCooldown = Math.max(0, helper.pushCooldown - dt);

      if (helper.stunTimer > 0) {
        helper.stunTimer = Math.max(0, helper.stunTimer - dt);
        continue;
      }

      const stats = getHelperLevelStats(helper.type, helper.level, helper.specialization);
      const ranged = RANGED_ATTACKS[helper.type];
      const burstInterval = helper.specialization === 'rajada_concentrada'
        ? HELPER_SPECIALIZATIONS.rajada_concentrada.burstInterval : 0.16;

      if (ranged && helper.burstRemaining > 0) {
        helper.burstTimer -= attackDt;
        if (helper.burstTimer <= 0) {
          this.spawnProjectile(helper, ranged.kind, ranged.speed, stats.damage, ctx);
          helper.burstRemaining--;
          helper.burstTimer = burstInterval;
          helper.attackAnimTimer = 0.22;
        }
      }

      if (stats.attackInterval <= 0) continue;

      if (helper.attackCooldown > 0) {
        helper.attackCooldown = Math.max(0, helper.attackCooldown - attackDt);
      }

      if (helper.attackCooldown > 0) continue;

      if (ranged) {
        const target = helper.burstRemaining === 0 ? this.findRangedTarget(helper, stats.range, ctx) : null;
        if (target) {
          this.spawnProjectile(helper, ranged.kind, ranged.speed, stats.damage, ctx, target);
          if (stats.burstCount) {
            helper.burstRemaining = stats.burstCount - 1;
            helper.burstTimer = burstInterval;
          }
          helper.attackCooldown = stats.attackInterval;
          helper.attackAnimTimer = helper.type === 'trabuco' ? 0.22 : 0.35;
        }
      } else if (helper.type === 'cadeira') {
        // Grandão da Cadeira: close-range chair smash on same lane
        let closest: EnemyEntity | null = null;
        let closestDist = Infinity;
        for (const e of ctx.enemies) {
          if (e.state === 'dying' || e.row !== helper.row || !hasLineOfSight(ctx.junction, e.row, helper.x, e.x)) continue;
          if (e.x >= helper.x - 0.35 && e.x <= helper.x + stats.range) {
            const dist = Math.abs(e.x - helper.x);
            if (dist < closestDist) {
              closestDist = dist;
              closest = e;
            }
          }
        }

        if (closest) {
          const damage = CombatSystem.damageEnemy(closest, stats.damage, ctx);
          helper.attackCooldown = stats.attackInterval;
          helper.attackAnimTimer = 0.38;
          ctx.emit({
            type: 'chair_hit',
            row: helper.row,
            x: closest.x,
            value: damage,
            helperType: 'cadeira',
          });
          if (helper.specialization === 'cadeirada' && closest.hp > 0 && !helper.pushCooldown) {
            this.pushEnemy(closest, helper, ctx);
          }
        }
      } else if (helper.type === 'copo') {
        // Véio do Copo: creates a beer puddle on the ground under the closest enemy in lane
        let closest: EnemyEntity | null = null;
        let closestX = Infinity;
        for (const e of ctx.enemies) {
          if (e.state === 'dying' || e.row !== helper.row || !hasLineOfSight(ctx.junction, e.row, helper.x, e.x)) continue;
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
            CombatSystem.damageEnemy(closest, stats.damage, ctx);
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

  private findRangedTarget(helper: HelperEntity, range: number, ctx: CombatContext): EnemyEntity | null {
    const rowReach = helper.specialization === 'pedrada_lateral' || helper.specialization === 'tiro_lateral' ? 1 : 0;
    let closest: EnemyEntity | null = null;
    for (const enemy of ctx.enemies) {
      if (enemy.state === 'dying' || Math.abs(enemy.row - helper.row) > rowReach
        || enemy.x < helper.x - 0.15 || enemy.x > helper.x + range || enemy.x > ENEMY_SPAWN_X - 0.05
        || !hasLineOfSight(ctx.junction, enemy.row, helper.x, enemy.x)) continue;
      if (!closest || enemy.x < closest.x || (enemy.x === closest.x && enemy.row === helper.row)) closest = enemy;
    }
    return closest;
  }

  private pushEnemy(enemy: EnemyEntity, helper: HelperEntity, ctx: CombatContext): void {
    const { knockback, cooldown } = HELPER_SPECIALIZATIONS.cadeirada;
    const distance = knockback * (1 - ENEMIES_CONFIG[enemy.type].knockbackResist);
    const nextX = limitKnockbackX(ctx.junction, enemy, Math.min(ENEMY_SPAWN_X - 0.05, enemy.x + distance));
    if (nextX <= enemy.x) return;
    enemy.x = nextX;
    helper.pushCooldown = cooldown;
    ctx.addBubble('Empurrou!', enemy.x, enemy.row, 'tip', 0.7);
  }

  private spawnProjectile(
    helper: HelperEntity,
    kind: ProjectileKind,
    speed: number,
    damage: number,
    ctx: CombatContext,
    target?: EnemyEntity,
  ): void {
    const row = target?.row ?? helper.row;
    const lateral = target && row !== helper.row;
    const proj: ProjectileEntity = {
      id: ctx.nextId('proj'),
      kind,
      row,
      x: helper.x + (lateral ? 0 : 0.35),
      speed,
      damage,
      sourceHelperId: helper.id,
      sourceX: helper.x,
      specialization: helper.specialization,
      ...(lateral && { sourceRow: helper.row, aimX: target.x }),
    };
    if (kind === 'can') proj.hitEnemyIds = new Set();
    ctx.projectiles.push(proj);
    registerBossShot(helper, ctx);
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
      const collisionStart = (hitEnemyIds || proj.sourceRow !== undefined ? previousX : proj.x) - PROJECTILE_HIT_RADIUS;
      const targetLimit = proj.specialization === 'lata_vazada' ? HELPER_SPECIALIZATIONS.lata_vazada.targets : LATINHA_TARGETS_PER_CAN;
      let hitsRemaining = hitEnemyIds ? targetLimit - hitEnemyIds.size : 1;
      while (hitsRemaining > 0) {
        const hitEnemy = this.findProjectileTarget(proj, collisionStart, ctx);
        if (!hitEnemy) break;

        const attackDamage = this.getProjectileDamage(proj, hitEnemy, ctx);
        hitEnemyIds?.add(hitEnemy.id);
        hitsRemaining--;
        const damage = CombatSystem.damageEnemy(hitEnemy, attackDamage, ctx);
        if (proj.specialization === 'quebra_armadura' && hitEnemy.type === 'sogra' && hitEnemy.hp > 0 && hitEnemy.armor > 0) {
          const armorBreak = Math.min(HELPER_SPECIALIZATIONS.quebra_armadura.armorBreak, hitEnemy.armor);
          hitEnemy.armor -= armorBreak;
          ctx.addBubble(`Armadura −${armorBreak}`, hitEnemy.x, hitEnemy.row, 'tip', 0.85);
        }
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

  private getProjectileDamage(proj: ProjectileEntity, enemy: EnemyEntity, ctx: CombatContext): number {
    let bonus = 0;
    switch (proj.specialization) {
      case 'mira_teimosa': {
        const helper = ctx.helpers.find((h) => h.id === proj.sourceHelperId);
        if (!helper) break;
        const focus = this.bottleFocus.get(helper);
        const previousHits = focus?.targetId === enemy.id ? focus.hits : 0;
        const { bonusPerHit, maxBonus } = HELPER_SPECIALIZATIONS.mira_teimosa;
        bonus = Math.min(previousHits * bonusPerHit, maxBonus);
        this.bottleFocus.set(helper, { targetId: enemy.id, hits: previousHits + 1 });
        break;
      }
      case 'garrafa_gelada':
        if (enemy.slowTimer > 0 && enemy.slowPercent > 0) bonus = HELPER_SPECIALIZATIONS.garrafa_gelada.slowBonus;
        break;
      case 'lata_pesada':
        bonus = (proj.hitEnemyIds?.size ?? 0) * HELPER_SPECIALIZATIONS.lata_pesada.bonusPerHit;
        break;
    }
    return Math.round(proj.damage * (1 + bonus / 100));
  }

  private findProjectileTarget(
    projectile: ProjectileEntity,
    collisionStart: number,
    ctx: CombatContext,
  ): EnemyEntity | null {
    const collisionEnd = projectile.x + PROJECTILE_HIT_RADIUS;
    let closest: EnemyEntity | null = null;
    for (const enemy of ctx.enemies) {
      if (enemy.state === 'dying' || enemy.row !== projectile.row) continue;
      if (projectile.hitEnemyIds?.has(enemy.id)) continue;
      if (enemy.x < collisionStart || enemy.x > collisionEnd) continue;
      if (!hasLineOfSight(ctx.junction, projectile.row, projectile.sourceX ?? projectile.x, enemy.x)) continue;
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

  private updateNeighbor(enemy: EnemyEntity, ctx: CombatContext): void {
    if (enemy.usedAbility) return;
    const { reach, interestSpeedBonus, repair, classSpeedBonus } = NEIGHBOR_ABILITIES;
    if (enemy.type === 'agiota' && enemy.x <= (ENEMY_SPAWN_X + BOTECO_LINE_X) / 2) {
      enemy.speed *= 1 + interestSpeedBonus / 100;
      enemy.usedAbility = true;
      ctx.addBubble(`Juros +${interestSpeedBonus}%`, enemy.x, enemy.row, 'warning', 1.2);
    }
    if (enemy.type !== 'mecanico' && enemy.type !== 'professora') return;

    const repairVisit = enemy.type === 'mecanico';
    let target: EnemyEntity | undefined;
    for (const ally of ctx.enemies) {
      if (ally === enemy || ally.row !== enemy.row || ally.type === 'chefe' || ally.state === 'dying') continue;
      if (repairVisit ? ally.hp >= ally.maxHp : ally.inspired) continue;
      const distance = Math.abs(ally.x - enemy.x);
      if (distance > reach || (target && distance >= Math.abs(target.x - enemy.x))) continue;
      target = ally;
    }
    if (!target) return;
    enemy.usedAbility = true;
    if (repairVisit) {
      const points = Math.min(repair, target.maxHp - target.hp);
      target.hp += points;
      ctx.addBubble(`Revisão +${points} PV`, target.x, target.row, 'warning', 1.2);
    } else {
      target.speed *= 1 + classSpeedBonus / 100;
      target.inspired = true;
      ctx.addBubble(`Pique +${classSpeedBonus}%`, target.x, target.row, 'warning', 1.2);
    }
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

      this.updateNeighbor(enemy, ctx);

      // Boss scream ability
      if (enemy.bossCombat && updateBoss(enemy, dt, ctx)) continue;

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

      // Caramelo covers a teammate on the same tile, but cannot block while running.
      if (dogGuards(ctx.support.dog, enemy, ctx)) {
        if (this.attackBarricade(enemy, dt)) hitDog(enemy, ctx);
        continue;
      }

      // Check for blocking helper on same row
      let blocker: HelperEntity | null = null;
      let blockerX = -Infinity;
      for (const h of ctx.helpers) {
        if (h.dead || h.row !== enemy.row || !hasLineOfSight(ctx.junction, h.row, h.x, enemy.x)) continue;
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
          const damage = this.getHelperDamage(enemy.damage, blocker);
          blocker.hp -= damage;
          blocker.hitFlashTimer = 0.18;
          if (enemy.type === 'eletricista' && !enemy.usedAbility) {
            enemy.usedAbility = true;
            blocker.stunTimer = Math.max(blocker.stunTimer, NEIGHBOR_ABILITIES.blackout);
            ctx.addBubble('Caiu a luz!', blocker.x, blocker.row, 'warning', 1.2);
          }
          ctx.emit({
            type: 'helper_hit',
            row: blocker.row,
            x: blocker.x,
            value: damage,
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
        const prevX = enemy.x;
        const speedMult = enemy.slowTimer > 0 ? Math.max(0.2, 1 - enemy.slowPercent / 100) : 1;
        enemy.x -= enemy.speed * speedMult * dt;

        // Prevent trailing enemies in the same lane from overtaking / passing through a leading enemy
        for (const other of ctx.enemies) {
          if (other === enemy || other.state === 'dying' || other.row !== enemy.row) continue;
          const minGap =
            enemy.type === 'mecanico' ||
            other.type === 'mecanico' ||
            enemy.type === 'chefe' ||
            other.type === 'chefe'
              ? 0.55
              : 0.24;
          const minAllowedX = other.x + minGap;
          if (prevX >= minAllowedX - 0.01 && enemy.x < minAllowedX) {
            enemy.x = Math.min(ENEMY_SPAWN_X + 0.35, minAllowedX);
          }
        }

        if (ctx.junction) crossJunction(enemy);

        if (enemy.x <= BOTECO_LINE_X) {
          ctx.enemies.splice(i, 1);
          ctx.onEnemyReachedBoteco(enemy);
        }
      }
    }

    for (const helper of ctx.helpers) {
      if (!this.chairBlockHits.has(helper)) continue;
      const isBlocking = ctx.enemies.some((enemy) => enemy.blockedByHelperId === helper.id
        && enemy.state !== 'dying' && enemy.row === helper.row
        && enemy.x >= helper.x - 0.2 && enemy.x <= helper.x + BLOCKING_REACH);
      if (!isBlocking) this.chairBlockHits.delete(helper);
    }
  }

  private getHelperDamage(damage: number, blocker: HelperEntity): number {
    if (blocker.specialization !== 'cadeira_firme') return damage;
    const hits = this.chairBlockHits.get(blocker) ?? 0;
    const { reductionPerHit, maxReduction } = HELPER_SPECIALIZATIONS.cadeira_firme;
    this.chairBlockHits.set(blocker, hits + 1);
    const reduction = Math.min(hits * reductionPerHit, maxReduction);
    return Math.max(1, Math.round(damage * (1 - reduction / 100)));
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

  static damageEnemy(enemy: EnemyEntity, amount: number, ctx: CombatContext): number {
    if (enemy.state === 'dying') return 0;
    const damage = Math.max(1, amount - enemy.armor);
    const previousHp = enemy.hp;
    const absorbed = absorbBossDamage(enemy, damage, ctx);
    enemy.hp = Math.max(0, enemy.hp - (damage - absorbed));
    if (enemy.bossCombat && enemy.hp < previousHp) onBossDamaged(enemy, previousHp, ctx);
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
