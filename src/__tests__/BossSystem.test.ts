import { expect, it } from 'vitest';
import { BOSS_REINFORCEMENT_WARNING, WAVES_CONFIG } from '../config/wavesConfig';
import { GameEngine } from '../game/GameEngine';
import type { EnemyEntity } from '../game/types';

function advance(engine: GameEngine, seconds: number): void {
  for (let frame = 0; frame < Math.ceil(seconds * 60); frame++) engine.update(1 / 60);
}

function prepareBoss(wave: number): GameEngine {
  const engine = new GameEngine();
  engine.completedTurns = 5;
  engine.startNewGame(wave / 5 - 1);
  engine.waveSystem.prepareWaveConfig(wave - 1);
  return engine;
}

function spawnBoss(engine: GameEngine): EnemyEntity {
  engine.waveSystem.waveState = 'clearing';
  const { bossInfo } = engine.waveSystem.currentWaveConfig;
  const enemy = engine.spawnEnemy('chefe', bossInfo?.row ?? 2);
  enemy.x = 7;
  enemy.speed = 0;
  return enemy;
}

let projectileId = 0;
function hit(engine: GameEngine, enemy: EnemyEntity, damage: number): void {
  engine.projectiles.push({
    id: `projectile_${++projectileId}`,
    kind: 'bottle',
    row: enemy.row,
    x: enemy.x,
    speed: 0,
    damage,
    sourceHelperId: 'anonymous',
  });
  advance(engine, 1 / 60);
}

it('a Síndica avisa e desativa a torre que mais disparou em qualquer corredor', () => {
  const engine = prepareBoss(10);
  const shooter = engine.placeHelper(0, 1, 'garrafa')!;
  const bossShooter = engine.placeHelper(2, 0, 'garrafa')!;
  const boss = spawnBoss(engine);
  const escort = engine.spawnEnemy('sogra', 0);
  escort.x = boss.x;
  escort.speed = 0;
  const shots = [0, 0, 0, 0, 0];
  engine.subscribe((event) => {
    if (event.type === 'projectile_fire' && event.row !== undefined) shots[event.row]++;
  });
  advance(engine, 0.5);
  bossShooter.attackCooldown = 120;
  advance(engine, 4);
  expect(shots[0]).toBeGreaterThan(shots[2]);
  expect(shots[2]).toBe(1);
  expect(boss.hp).toBeLessThan(boss.maxHp);
  boss.bossCombat!.fineCooldown = 0;

  advance(engine, 1 / 60);
  expect(engine.getSnapshot().bossCombat?.warnings).toEqual([
    'Multa iminente em Garrafa no corredor 1, casa 2!',
  ]);
  expect(shooter.stunTimer).toBe(0);
  expect(bossShooter.stunTimer).toBe(0);
  advance(engine, 2);
  expect(shooter.stunTimer).toBeGreaterThan(2);
  expect(bossShooter.stunTimer).toBe(0);
  expect(engine.getSnapshot().bossCombat?.warnings).toEqual([]);
  advance(engine, 3);
  expect(shooter.stunTimer).toBe(0);
});

it('quebra a bolsa blindada da Sogra Suprema antes de tirar os pontos de vida', () => {
  const engine = prepareBoss(15);
  const boss = spawnBoss(engine);
  const shield = engine.getSnapshot().bossCombat!.shieldMaxHp;
  expect(shield).toBeGreaterThan(0);

  hit(engine, boss, shield - 15);
  expect(boss.hp).toBe(boss.maxHp);
  expect(engine.getSnapshot().bossCombat?.shieldHp).toBe(15);
  hit(engine, boss, 20);
  expect(boss.hp).toBe(boss.maxHp - 5);
  expect(engine.getSnapshot().bossCombat).toMatchObject({
    shieldHp: 0,
    status: 'Bolsa quebrada · Chefe exposta',
  });
  hit(engine, boss, 25);
  expect(boss.hp).toBe(boss.maxHp - 30);
});

it('prevê a caravana da Ex e aguarda o reforço anunciado mesmo depois de derrotar a chefe', () => {
  const engine = prepareBoss(20);
  const group = WAVES_CONFIG[19].bossInfo!.reinforcements![0];
  const before = engine.getSnapshot();
  expect(before.incomingBossStrategy).toContain('À meia-vida');
  expect(before.laneForecast.find(({ row }) => row === group.row)?.caravana).toBe(group.count);
  expect(before.incomingTypes?.esposa).toBe((WAVES_CONFIG[19].enemies?.esposa ?? 0) + group.count);
  const resume = new GameEngine();
  resume.completedTurns = engine.completedTurns;
  expect(resume.restoreCheckpoint(engine.getCheckpoint())).toBe(true);
  expect(resume.getSnapshot().laneForecast).toEqual(before.laneForecast);

  // Isole a chefe e seus reforços para conferir o progresso pela fila normal.
  engine.waveSystem.queue = engine.waveSystem.queue.filter(({ type }) => type === 'chefe');
  engine.waveSystem.totalInWave = 1;
  expect(engine.startWave()).toBe(true);
  advance(engine, 0.3);
  const boss = engine.enemies.find(({ type }) => type === 'chefe')!;
  boss.x = 7;
  boss.speed = 0;
  hit(engine, boss, boss.maxHp / 2);
  expect(engine.getSnapshot().bossCombat?.warnings).toEqual(['Caravana chegando no corredor 2!']);
  expect(engine.getSnapshot().totalEnemiesInWave).toBe(group.count + 1);
  hit(engine, boss, boss.maxHp);
  expect(engine.getSnapshot().waveProgress).toBe(1 / (group.count + 1));
  expect(engine.getSnapshot().enemiesRemainingInWave).toBe(group.count);
  advance(engine, 1.8);
  expect(engine.phase).toBe('playing');
  expect(engine.enemies.filter((enemy) => enemy.isCaravana)).toHaveLength(0);
  advance(engine, BOSS_REINFORCEMENT_WARNING);
  const reinforcements = engine.enemies.filter((enemy) => enemy.isCaravana);
  expect(reinforcements.map((enemy) => enemy.row)).toEqual([1, 1, 1]);
  expect(engine.getSnapshot().routes[group.row].spawned).toBe(group.count + 1);
  for (const enemy of reinforcements) hit(engine, enemy, enemy.maxHp);
  advance(engine, 0.1);
  expect(engine.phase).toBe('victory_anim');
  expect(engine.getSnapshot().totalDefeated).toBe(group.count + 1);
  expect(engine.getSnapshot().waveProgress).toBe(1);
});

it('a Presidente alterna os corredores e anuncia cada grupo uma vez', () => {
  const engine = prepareBoss(25);
  const boss = spawnBoss(engine);
  const alerts: number[] = [];
  engine.subscribe((event) => {
    if (event.type === 'caravana_alert' && event.row !== undefined) alerts.push(event.row);
  });
  hit(engine, boss, boss.maxHp * 0.31);
  expect(alerts).toEqual([0]);
  advance(engine, BOSS_REINFORCEMENT_WARNING + 0.8);
  expect(engine.enemies.filter((enemy) => enemy.isCaravana).map((enemy) => enemy.row)).toEqual([0, 0]);
  hit(engine, boss, boss.maxHp * 0.35);
  expect(alerts).toEqual([0, 4]);
  advance(engine, BOSS_REINFORCEMENT_WARNING + 0.8);
  hit(engine, boss, 10);
  expect(alerts).toEqual([0, 4]);
  expect(engine.enemies.filter((enemy) => enemy.isCaravana).map((enemy) => enemy.row)).toEqual([0, 0, 4, 4]);
});

it('a Mulher do Dono muda de habilidade nos dois limites de vida', () => {
  const engine = prepareBoss(30);
  const helper = engine.placeHelper(3, 0, 'garrafa')!;
  helper.attackCooldown = 0;
  const boss = spawnBoss(engine);
  boss.screamCooldown = 0;
  advance(engine, 1 / 60);
  expect(engine.getSnapshot()).toMatchObject({
    bossScreamWarning: true,
    bossCombat: { phaseLabel: 'Fase 1 de 3 · Gritos' },
  });
  hit(engine, boss, boss.maxHp * 0.34);
  expect(engine.getSnapshot()).toMatchObject({
    bossScreamWarning: false,
    bossCombat: {
      phaseLabel: 'Fase 2 de 3 · Multas',
      warnings: ['Multa iminente em Garrafa no corredor 4, casa 1!'],
    },
  });
  hit(engine, boss, boss.maxHp * 0.34);
  expect(engine.getSnapshot().bossCombat).toMatchObject({
    phaseLabel: 'Fase 3 de 3 · Gritos e reforços',
    warnings: ['Caravana chegando no corredor 1!'],
  });
  advance(engine, 3.5);
  expect(engine.getSnapshot().bossScreamWarning).toBe(true);
});
