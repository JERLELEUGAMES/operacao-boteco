import { describe, expect, it } from 'vitest';
import {
  INITIAL_GORJETAS,
  INITIAL_LIVES,
  MAX_PICKUPS_PER_WAVE,
  PICKUP_LIFETIME,
  PICKUP_VALUE,
} from '../config/gameConfig';
import { COOLER_BARRICADE_X, COOLER_CRATE_HP, COOLER_ICE_X, COOLER_SLOW_PERCENT } from '../config/coolerConfig';
import { HELPERS_CONFIG } from '../config/helpersConfig';
import { TOTAL_WAVES, WAVES_CONFIG } from '../config/wavesConfig';
import { GameEngine } from '../game/GameEngine';

function stepEngine(engine: GameEngine, seconds: number, dt = 0.04): void {
  const steps = Math.ceil(seconds / dt);
  for (let i = 0; i < steps; i++) {
    engine.update(dt);
  }
}

describe('Operação Boteco — GameEngine, 30 Waves, Bosses, Tasks & Climas', () => {
  it('starts with 200 fichas, 3 lives, 30 campaign waves, and bosses every 5 waves', () => {
    const engine = new GameEngine();
    engine.startNewGame();

    expect(engine.phase).toBe('playing');
    expect(engine.gorjetas).toBe(INITIAL_GORJETAS);
    expect(engine.lives).toBe(INITIAL_LIVES);
    expect(TOTAL_WAVES).toBe(30);
    expect(WAVES_CONFIG.length).toBe(30);

    WAVES_CONFIG.forEach((cfg, idx) => {
      engine.waveSystem.prepareWaveConfig(idx);
      const totalExpected = cfg.lineup?.length ?? Object.values(cfg.enemies ?? {}).reduce((a, b) => a + b, 0);
      expect(engine.waveSystem.totalInWave).toBe(totalExpected);
    });

    // Boss every 5 waves (5, 10, 15, 20, 25, 30)
    const bossIndices = [4, 9, 14, 19, 24, 29];
    for (const idx of bossIndices) {
      expect(WAVES_CONFIG[idx].isBossWave).toBe(true);
      expect(WAVES_CONFIG[idx].bossInfo).toBeDefined();
    }
    expect(WAVES_CONFIG[4].bossInfo?.isFinalBoss).toBeFalsy();
    expect(WAVES_CONFIG[29].bossInfo?.isFinalBoss).toBe(true);
  });

  it('spawns and collects optional fichas during combat, with no passive income', () => {
    const engine = new GameEngine();
    engine.startNewGame();
    engine.startWave();

    stepEngine(engine, 7.1);
    expect(engine.gorjetas).toBe(INITIAL_GORJETAS);
    expect(engine.pickups.length).toBeGreaterThan(0);

    const beforeCollect = engine.gorjetas;
    const pickup = engine.spawnPickup(3.5, 2);
    expect(engine.collectGorjeta(pickup.id)).toBe(true);
    expect(engine.gorjetas).toBe(beforeCollect + PICKUP_VALUE);
    expect(engine.collectGorjeta(pickup.id)).toBe(false);

    const expiring = engine.spawnPickup(4.5, 1);
    stepEngine(engine, PICKUP_LIFETIME + 0.2);
    expect(engine.pickups.some((p) => p.id === expiring.id)).toBe(false);
  });

  it('limita as fichas coletáveis por onda mesmo se o combate for prolongado', () => {
    const engine = new GameEngine();
    engine.startNewGame();
    engine.startWave();
    engine.waveSystem.spawnTimer = 180;

    for (let i = 0; i < 20; i++) {
      stepEngine(engine, 7);
      for (const pickup of [...engine.pickups]) engine.collectGorjeta(pickup.id);
    }
    expect(engine.gorjetas - INITIAL_GORJETAS).toBe(MAX_PICKUPS_PER_WAVE * PICKUP_VALUE);

    engine.waveSystem.waveState = 'clearing';
    engine.update(0.05);
    const balance = engine.gorjetas;
    expect(engine.startWave()).toBe(true);
    stepEngine(engine, 4);
    expect(engine.pickups).toHaveLength(1);
    expect(engine.collectGorjeta(engine.pickups[0].id)).toBe(true);
    expect(engine.gorjetas - balance).toBe(PICKUP_VALUE);
  });

  it('validates placement rules (cost, cooldown, occupancy, bounds)', () => {
    const engine = new GameEngine();
    engine.startNewGame();

    expect(engine.placeHelper(-1, 0, 'garrafa')).toBeNull();
    expect(engine.placeHelper(0, 9, 'garrafa')).toBeNull();

    const h1 = engine.placeHelper(2, 1, 'garrafa');
    expect(h1).not.toBeNull();
    expect(engine.gorjetas).toBe(200 - HELPERS_CONFIG.garrafa.cost);

    // Same tile rejected even when there are enough fichas.
    expect(engine.placeHelper(2, 1, 'garrafa')).toBeNull();
    // Insufficient fichas rejected (remaining 100, cadeira costs 125)
    expect(engine.placeHelper(0, 0, 'cadeira')).toBeNull();
    expect(engine.placeHelper(1, 1, 'garrafa')).not.toBeNull();
    engine.startWave();
    engine.gorjetas = 500;
    expect(engine.placeHelper(0, 0, 'cadeira')).not.toBeNull();
    expect(engine.placeHelper(0, 1, 'cadeira')).toBeNull();
  });

  it('isolates attacks strictly to the same lane', () => {
    const engine = new GameEngine();
    engine.startNewGame();
    engine.waveSystem.waveState = 'spawning';
    engine.waveSystem.spawnTimer = 999;

    const shooter = engine.placeHelper(0, 0, 'garrafa');
    expect(shooter).not.toBeNull();

    const otherLaneEnemy = engine.spawnEnemy('esposa', 1);
    stepEngine(engine, 5.0);
    expect(otherLaneEnemy.hp).toBe(otherLaneEnemy.maxHp);
    expect(engine.projectiles.length).toBe(0);

    const sameLaneEnemy = engine.spawnEnemy('esposa', 0);
    stepEngine(engine, 6.5);
    expect(sameLaneEnemy.hp).toBe(0);
  });

  it('exercises all 6 Bebuns: Garrafa, Pedrada, Trabuco, Rei da Latinha burst, Grandão da Cadeira, Véio do Copo puddle', () => {
    const engine = new GameEngine();
    engine.completedTurns = 6;
    engine.startNewGame(1, true);
    engine.gorjetas = 3000;
    engine.waveSystem.waveState = 'spawning';
    engine.waveSystem.spawnTimer = 999;

    // 1. Tio da Pedrada (70 dmg)
    engine.placeHelper(0, 0, 'pedrada');
    const e0 = engine.spawnEnemy('esposa', 0);
    e0.x = 5.0;
    stepEngine(engine, 2.2);
    expect(e0.maxHp - e0.hp).toBe(70);

    // 2. Bêbado do Trabuco (rapid 0.35s cartoon shots of 15 dmg)
    engine.placeHelper(1, 0, 'trabuco');
    const e1 = engine.spawnEnemy('sogra', 1);
    e1.x = 5.0;
    stepEngine(engine, 3.0);
    expect(e1.maxHp - e1.hp).toBeGreaterThan(60);

    // 3. Rei da Latinha (3-can burst, 12 dmg each = 36 total)
    engine.placeHelper(2, 0, 'latinha');
    const e2 = engine.spawnEnemy('esposa', 2);
    e2.x = 5.5;
    stepEngine(engine, 2.0);
    expect(e2.maxHp - e2.hp).toBe(36);

    // 4. Grandão da Cadeira (500 HP block + 40 dmg melee)
    const cadeira = engine.placeHelper(3, 3, 'cadeira')!;
    expect(cadeira.maxHp).toBe(500);
    const e3 = engine.spawnEnemy('sogra', 3);
    e3.x = cadeira.x + 0.45;
    stepEngine(engine, 1.8);
    expect(e3.hp).toBeLessThan(e3.maxHp);

    // 5. Véio do Copo creates a beer puddle slowing enemies by 40%
    const copo = engine.placeHelper(4, 0, 'copo')!;
    const e4 = engine.spawnEnemy('vizinha', 4);
    e4.x = copo.x + 1.0;
    const xStart = e4.x;
    stepEngine(engine, 1.5);
    expect(engine.puddles.length).toBeGreaterThan(0);
    expect(e4.slowTimer).toBeGreaterThan(0);
    expect(e4.slowPercent).toBe(40);
    // Should have moved less than full unslowed distance (0.56 * 1.5 = 0.84)
    expect(xStart - e4.x).toBeLessThan(0.75);

    // 6. O Filho (18 Anos) moves at 0.64 after the first turn
    const filho = engine.spawnEnemy('filho', 0);
    expect(filho.speed).toBe(0.64);
    const fx0 = filho.x;
    stepEngine(engine, 1.0);
    expect(filho.x).toBeLessThan(fx0);
  });

  it('lets each can hit the first three enemies in its lane once', () => {
    const engine = new GameEngine();
    engine.completedTurns = 6;
    engine.startNewGame(1, true);
    engine.waveSystem.waveState = 'spawning';
    engine.waveSystem.spawnTimer = 999;
    engine.placeHelper(0, 0, 'latinha');
    stepEngine(engine, 0.5);

    // Spawn the farthest targets first so array order can't decide who gets hit.
    const aligned = [2.3, 2.2, 2.1, 2].map((x) => {
      const enemy = engine.spawnEnemy('esposa', 0);
      enemy.x = x;
      enemy.speed = 0;
      return enemy;
    });
    const otherLaneEnemy = engine.spawnEnemy('esposa', 1);
    otherLaneEnemy.x = 2;
    otherLaneEnemy.speed = 0;

    const hits: number[] = [];
    engine.subscribe((event) => {
      if (event.type === 'projectile_hit' && event.projectileKind === 'can' && event.x !== undefined) {
        hits.push(event.x);
      }
    });

    stepEngine(engine, 0.2);
    expect(aligned.map((enemy) => enemy.maxHp - enemy.hp)).toEqual([0, 12, 12, 12]);
    expect(hits).toEqual([2, 2.1, 2.2]);

    stepEngine(engine, 1.5);
    expect(aligned.map((enemy) => enemy.maxHp - enemy.hp)).toEqual([0, 36, 36, 36]);
    expect(otherLaneEnemy.hp).toBe(otherLaneEnemy.maxHp);
    expect(hits).toHaveLength(9);
    expect(engine.projectiles).toHaveLength(0);
  });

  it.each(['garrafa', 'pedrada', 'trabuco'] as const)('stops %s shots at the first enemy', (type) => {
    const engine = new GameEngine();
    engine.completedTurns = 6;
    engine.startNewGame(1, true);
    engine.waveSystem.waveState = 'spawning';
    engine.waveSystem.spawnTimer = 999;
    engine.placeHelper(0, 0, type);
    stepEngine(engine, 0.5);

    const far = engine.spawnEnemy('esposa', 0);
    far.x = 1.35;
    const near = engine.spawnEnemy('esposa', 0);
    near.x = 1.25;

    engine.update(0.05);
    expect(near.maxHp - near.hp).toBe(HELPERS_CONFIG[type].levels[0].damage);
    expect(far.hp).toBe(far.maxHp);
    expect(engine.projectiles).toHaveLength(0);
  });

  it.each([
    { wave: 11, armored: 0, rapidDamage: 15, heavyDamage: 70 },
    { wave: 12, armored: 5, rapidDamage: 1, heavyDamage: 54 },
  ])('aplica a armadura anunciada por acerto durante a onda $wave', ({ wave, armored, rapidDamage, heavyDamage }) => {
    const engine = new GameEngine();
    engine.completedTurns = 6;
    engine.startNewGame(2, true);
    engine.waveSystem.prepareWaveConfig(wave - 1);
    expect(engine.getSnapshot().laneForecast.reduce((count, lane) => count + lane.armored, 0)).toBe(armored);

    engine.placeHelper(0, 0, 'trabuco');
    engine.placeHelper(1, 0, 'pedrada');
    engine.startWave();
    engine.waveSystem.spawnTimer = 99;
    stepEngine(engine, 0.5);
    const targets = [0, 1].map((row) => {
      const enemy = engine.spawnEnemy('sogra', row);
      enemy.x = 1.25;
      return enemy;
    });

    engine.update(0.05);
    expect(targets.map((enemy) => enemy.maxHp - enemy.hp)).toEqual([rapidDamage, heavyDamage]);
  });

  it('antecipa o corredor da chefe em vez de concentrar todas no meio', () => {
    const engine = new GameEngine();
    engine.completedTurns = 5;
    for (const [turn, lane] of [2, 2, 4, 1, 2, 3].entries()) {
      engine.startNewGame(turn);
      engine.waveSystem.prepareWaveConfig((turn + 1) * 5 - 1);
      expect(engine.getSnapshot().incomingBossRow).toBe(lane);
      expect(engine.waveSystem.queue.find(({ type }) => type === 'chefe')?.row).toBe(lane);
    }
  });

  it('supports upgrades up to level 3 and removal refund', () => {
    const engine = new GameEngine();
    engine.startNewGame();
    engine.gorjetas = 1500;

    const helper = engine.placeHelper(2, 2, 'cadeira')!;
    expect(helper.level).toBe(1);
    expect(helper.maxHp).toBe(500);

    expect(engine.upgradeHelper(helper.id)).toBe(true);
    expect(helper.level).toBe(2);
    expect(helper.maxHp).toBe(750);

    expect(engine.upgradeHelper(helper.id)).toBe(true);
    expect(helper.level).toBe(3);
    expect(helper.maxHp).toBe(1050);

    expect(engine.upgradeHelper(helper.id)).toBe(false);

    const beforeRemove = engine.gorjetas;
    const refund = engine.removeHelper(helper.id);
    expect(refund).toBeGreaterThan(0);
    expect(engine.gorjetas).toBe(beforeRemove + refund);
    expect(engine.getHelperAt(2, 2)).toBeUndefined();
  });

  it('stuns during boss combat and ends a turn only after its entire last wave clears', () => {
    const engine = new GameEngine();
    engine.startNewGame();
    engine.gorjetas = 2000;

    // A boss kill alone does not complete the turn while an escort remains.
    engine.waveSystem.prepareWaveConfig(4);
    engine.waveSystem.waveState = 'clearing';
    const shooter = engine.placeHelper(2, 0, 'garrafa')!;
    const midBoss = engine.spawnEnemy('chefe', 2);
    expect(midBoss.isFinalBoss).toBe(false);
    midBoss.screamCooldown = 0.2;

    stepEngine(engine, 1.9);
    expect(shooter.stunTimer).toBeGreaterThan(1.0);

    const escort = engine.spawnEnemy('esposa', 0);
    escort.speed = 0;
    midBoss.hp = 10;
    shooter.stunTimer = 0;
    shooter.attackCooldown = 0;
    stepEngine(engine, 2.5);
    expect(midBoss.hp).toBe(0);
    expect(engine.phase).toBe('playing');

    escort.x = 0.01;
    escort.speed = 1;
    stepEngine(engine, 3);
    expect(engine.phase).toBe('victory');
    expect(engine.completedTurns).toBe(1);

    // The same rule applies to the final boss.
    engine.completedTurns = 5;
    engine.startNewGame(5);
    engine.waveSystem.prepareWaveConfig(29);
    engine.waveSystem.waveState = 'clearing';
    const finalShooter = engine.placeHelper(2, 0, 'garrafa')!;
    const finalBoss = engine.spawnEnemy('chefe', 2);
    expect(finalBoss.isFinalBoss).toBe(true);
    finalBoss.hp = 10;
    finalShooter.attackCooldown = 0;
    stepEngine(engine, 2.5);
    expect(engine.phase === 'victory_anim' || engine.phase === 'victory').toBe(true);
    stepEngine(engine, 3.0);
    expect(engine.phase).toBe('victory');
  });

  it('offers optional minigames and keeps planning open until the player starts', () => {
    const engine = new GameEngine();
    engine.startNewGame();
    expect(engine.getSnapshot().activeTask).toBeNull();
    for (const type of ['sinuca', 'futebol', 'chope'] as const) {
      engine.waveSystem.waveState = 'clearing';
      engine.update(0.04);
      const before = engine.getSnapshot();
      expect(before.activeTask).toMatchObject({ type, isOpen: false });
      expect(engine.finishTask(before.activeTask!.id, true)).toBe(false);

      stepEngine(engine, 30);
      expect(engine.getSnapshot().waveState).toBe('prep');
      expect(engine.startWave()).toBe(true);
      expect(engine.getSnapshot().waveState).toBe('spawning');
      expect(engine.getSnapshot().activeTask).toBeNull();
      expect(engine.openTask()).toBe(false);
      expect(engine.lives).toBe(before.lives);
    }
  });

  it.each(['victory', 'timeout', 'abandon'] as const)('settles an optional task on %s and resumes prep', (outcome) => {
    const engine = new GameEngine();
    engine.startNewGame();
    engine.waveSystem.prepareWaveConfig(3);
    engine.waveSystem.waveState = 'clearing';
    engine.update(0.04);
    engine.update(0.5);
    const before = engine.getSnapshot();
    const task = before.activeTask!;
    expect(engine.openTask()).toBe(true);
    expect(engine.startWave()).toBe(false);
    stepEngine(engine, 8);
    expect(engine.getSnapshot().waveState).toBe('prep');
    expect(engine.gorjetas).toBe(before.gorjetas);

    if (outcome === 'timeout') {
      stepEngine(engine, engine.getSnapshot().activeTask!.timeRemaining! + 0.04);
    } else {
      expect(engine.finishTask(task.id, outcome === 'victory')).toBe(true);
      if (outcome === 'victory') expect(engine.chooseTaskReward(task.id, 'fichas')).toBe(true);
    }
    const after = engine.getSnapshot();
    expect(after.activeTask).toBeNull();
    expect(after.waveState).toBe('prep');
    expect(after.lives).toBe(before.lives);
    expect(after.gorjetas - before.gorjetas).toBe(outcome === 'victory' ? 25 : 0);
    expect(after.totalGorjetasCollected - before.totalGorjetasCollected).toBe(outcome === 'victory' ? 25 : 0);
    expect(engine.finishTask(task.id, true)).toBe(false);
    expect(engine.openTask()).toBe(false);
    expect(engine.startWave()).toBe(true);
    expect(engine.getSnapshot().activeTask).toBeNull();
  });

  it('skips an optional task immediately without spending fichas or lives', () => {
    const engine = new GameEngine();
    engine.startNewGame();
    engine.waveSystem.waveState = 'clearing';
    engine.update(0.04);
    const before = engine.getSnapshot();
    expect(before.activeTask?.type).toBe('sinuca');
    expect(engine.startWave()).toBe(true);
    expect(engine.getSnapshot().activeTask).toBeNull();
    expect(engine.openTask()).toBe(false);
    expect(engine.lives).toBe(before.lives);
    expect(engine.gorjetas).toBe(before.gorjetas);
  });

  it('supports weather switching', () => {
    const engine = new GameEngine();
    engine.startNewGame();
    engine.setWeather('tempestade');
    expect(engine.weather).toBe('tempestade');
    engine.setWeather('sol');
    expect(engine.weather).toBe('sol');
  });

  it('loses lives when enemies reach the boteco, triggers defeat at 0, pauses cleanly, and resets on restart', () => {
    const engine = new GameEngine();
    engine.startNewGame();
    engine.waveSystem.waveState = 'spawning';
    engine.waveSystem.spawnTimer = 999;

    const runner = engine.spawnEnemy('amante', 0);
    runner.x = 1.0;
    engine.setPaused(true);
    stepEngine(engine, 3.0);
    expect(runner.x).toBe(1.0);
    expect(engine.lives).toBe(3);

    engine.setPaused(false);
    const r2 = engine.spawnEnemy('amante', 1);
    r2.x = 0.5;
    const r3 = engine.spawnEnemy('vizinha', 2);
    r3.x = 0.5;

    stepEngine(engine, 3.0);
    expect(engine.lives).toBe(0);
    expect(engine.phase).toBe('defeat');
    expect(engine.getSnapshot().routes).toEqual([
      { spawned: 1, leaked: 1 },
      { spawned: 1, leaked: 1 },
      { spawned: 1, leaked: 1 },
      { spawned: 0, leaked: 0 },
      { spawned: 0, leaked: 0 },
    ]);

    engine.startNewGame();
    expect(engine.phase).toBe('playing');
    expect(engine.lives).toBe(INITIAL_LIVES);
    expect(engine.gorjetas).toBe(INITIAL_GORJETAS);
    expect(engine.enemies.length).toBe(0);
    expect(engine.helpers.length).toBe(0);
    expect(engine.puddles.length).toBe(0);
    expect(engine.waveSystem.currentWaveNumber).toBe(1);
  });
});

describe('Caixa térmica', () => {
  it('waits for the player to begin the wave and supports starting without a delivery', () => {
    const engine = new GameEngine();
    expect(engine.openCoolerGate(0)).toBeNull();
    engine.startNewGame();
    stepEngine(engine, 20);

    expect(engine.getSnapshot().waveState).toBe('prep');
    expect(engine.gorjetas).toBe(INITIAL_GORJETAS);
    expect(engine.taskSystem.activeTask).toBeNull();
    expect(engine.getSnapshot().cooler?.gates.map((gate) => gate.enemies)).toEqual([0, 2, 0]);
    expect(engine.openCoolerGate(1)).toBeNull();

    expect(engine.startWave()).toBe(true);
    expect(engine.openCoolerGate(0)).toBeNull();
    stepEngine(engine, 0.5);
    expect(engine.getSnapshot().cooler).toBeNull();
    expect(engine.enemies[0].row).toBe(2);
    expect(engine.coolerDefense).toBeNull();
  });

  it('shares pieces between gates, keeps the pile across waves, and resets it on restart', () => {
    const engine = new GameEngine();
    engine.startNewGame();
    expect(engine.getSnapshot().cooler?.gates[1]).toEqual({ row: 2, ice: 2, crates: 1, enemies: 2 });
    expect(engine.openCoolerGate(0)).toEqual({ row: 0, ice: 2, crates: 1 });
    expect(engine.openCoolerGate(2)).toBeNull();
    expect(engine.getSnapshot().cooler?.drawn).toEqual([1, 1, 1, 0, 0, 0, 0]);

    engine.gorjetas = 1000;
    engine.placeHelper(2, 0, 'garrafa');
    engine.startWave();
    for (let frame = 0; frame < 640 && engine.waveSystem.currentWaveNumber === 1; frame++) {
      engine.update(0.05);
    }

    expect(engine.getSnapshot().currentWave).toBe(2);
    expect(engine.coolerDefense).toBeNull();
    expect(engine.getSnapshot().cooler?.gates[1]).toEqual({ row: 2, ice: 1, crates: 2, enemies: 4 });
    expect(engine.openCoolerGate(2)).toEqual({ row: 2, ice: 1, crates: 2 });

    engine.startNewGame();
    expect(engine.getSnapshot().cooler?.drawn).toEqual([0, 0, 0, 0, 0, 0, 0]);
    expect(engine.getSnapshot().cooler?.delivery).toBeNull();
    expect(engine.coolerDefense).toBeNull();
  });

  it('blocks and slows enemies only in the selected corridor and uses one cube per enemy', () => {
    const engine = new GameEngine();
    engine.startNewGame();
    engine.openCoolerGate(2);
    engine.startWave();
    stepEngine(engine, 0.5);

    const blocked = engine.enemies[0];
    blocked.x = COOLER_BARRICADE_X;
    const unaffected = engine.spawnEnemy('esposa', 0);
    unaffected.x = COOLER_BARRICADE_X;
    stepEngine(engine, 0.3);
    expect(blocked.x).toBe(COOLER_BARRICADE_X);
    expect(unaffected.x).toBeLessThan(COOLER_BARRICADE_X);
    expect(engine.coolerDefense?.crateHp).toBe(COOLER_CRATE_HP - blocked.damage);

    const firstSlip = engine.spawnEnemy('esposa', 2);
    firstSlip.x = COOLER_ICE_X;
    unaffected.x = COOLER_ICE_X;
    stepEngine(engine, 0.2);
    expect(firstSlip.slowPercent).toBe(COOLER_SLOW_PERCENT);
    expect(unaffected.slowPercent).toBe(0);
    expect(engine.coolerDefense?.ice).toBe(1);

    const secondSlip = engine.spawnEnemy('esposa', 2);
    secondSlip.x = COOLER_ICE_X;
    stepEngine(engine, 0.2);
    expect(secondSlip.slowPercent).toBe(COOLER_SLOW_PERCENT);
    expect(engine.coolerDefense?.ice).toBe(0);

    stepEngine(engine, 1.2);
    expect(engine.coolerDefense?.crateHp).toBe(0);
    expect(blocked.x).toBeLessThan(COOLER_BARRICADE_X);
  });

  it('prevents faster enemies from passing through slower enemies in the same lane', () => {
    const engine = new GameEngine();
    engine.startNewGame();

    const frontSlow = engine.spawnEnemy('sogra', 2);
    frontSlow.x = 6.0;
    const backFast = engine.spawnEnemy('amante', 2);
    backFast.x = 7.0;

    stepEngine(engine, 4.0);
    expect(backFast.x).toBeGreaterThanOrEqual(frontSlow.x + 0.22);
  });
});
