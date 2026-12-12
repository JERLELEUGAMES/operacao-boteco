import { describe, expect, it } from 'vitest';
import type { EnemyType } from '../config/enemiesConfig';
import { HELPERS_CONFIG } from '../config/helpersConfig';
import { GameEngine } from '../game/GameEngine';
import type { GameEventPayload } from '../game/types';

function advanceUntil(engine: GameEngine, done: () => boolean, limit = 100): void {
  for (let frame = 0; frame < limit * 20 && !done(); frame++) {
    engine.update(0.05);
  }
  expect(done()).toBe(true);
}

describe('Primeiro turno', () => {
  it('shows the actual spawn corridors during prep and introduces one threat per wave', () => {
    const engine = new GameEngine();
    engine.startNewGame();

    const expectedRows = [[2], [0, 2], [0, 2], [0, 2, 4], [0, 2, 4]];
    const threats: EnemyType[][] = [['esposa'], [], ['amante'], ['sogra'], ['chefe']];
    const introduced = new Set<EnemyType>();
    threats.forEach((newTypes, index) => {
      engine.waveSystem.prepareWaveConfig(index);
      const preview = engine.getSnapshot().incomingRows;
      expect(preview).toEqual(expectedRows[index]);
      expect(preview).toEqual(
        [...new Set(engine.waveSystem.queue.map(({ row }) => row))].sort((a, b) => a - b),
      );
      const types = new Set(engine.waveSystem.queue.map(({ type }) => type));
      expect([...types].filter((type) => !introduced.has(type))).toEqual(newTypes);
      for (const type of types) introduced.add(type);

      expect(engine.startWave()).toBe(true);
      engine.update(0.05);
      expect(engine.getSnapshot().incomingRows).toEqual([]);
    });
  });

  it('starts with Garrafa and Cadeira and rejects locked cards even with enough fichas', () => {
    const engine = new GameEngine();
    engine.startNewGame();
    expect(engine.getSnapshot().availableHelpers).toEqual(['garrafa', 'cadeira']);
    engine.gorjetas = 2000;
    for (const type of ['copo', 'pedrada', 'latinha', 'trabuco'] as const) {
      engine.selectCard(type);
      expect(engine.selectedCard).toBeNull();
      expect(engine.placeHelper(2, 0, type)).toBeNull();
    }
    expect(engine.gorjetas).toBe(2000);
  });

  it('announces the boss lane before stunning only helpers in that lane', () => {
    const engine = new GameEngine();
    engine.startNewGame();
    engine.waveSystem.prepareWaveConfig(4);
    engine.gorjetas = 300;
    const inLane = engine.placeHelper(2, 0, 'garrafa')!;
    const outsideLane = engine.placeHelper(0, 4, 'cadeira')!;
    const events: GameEventPayload[] = [];
    engine.subscribe((event) => events.push(event));
    engine.startWave();
    const boss = engine.spawnEnemy('chefe', 2);
    boss.screamCooldown = 0;

    engine.update(0.05);
    expect(engine.getSnapshot()).toMatchObject({ bossScreamWarning: true, bossRow: 2 });
    expect(events.at(-1)).toMatchObject({ type: 'boss_scream_warn', row: 2 });
    expect(inLane.stunTimer).toBe(0);
    expect(outsideLane.stunTimer).toBe(0);
    advanceUntil(engine, () => inLane.stunTimer > 0, 3);
    expect(events.at(-1)).toMatchObject({ type: 'boss_scream', row: 2 });
    expect(outsideLane.stunTimer).toBe(0);
    expect(engine.getSnapshot().bossScreamWarning).toBe(false);
  });

  it.each([
    { plan: 'cover', sinuca: 'skip' },
    { plan: 'cover', sinuca: 'timeout' },
    { plan: 'cover', sinuca: 'win' },
    { plan: 'upgrade', sinuca: 'skip' },
  ])('wins all five waves with the $plan choice and sinuca outcome $sinuca', ({ plan, sinuca }) => {
    const engine = new GameEngine();
    const cleared: number[] = [];
    engine.subscribe((event) => {
      if (event.type === 'wave_clear' && event.waveNumber !== undefined) cleared.push(event.waveNumber);
    });
    engine.startNewGame();
    const first = engine.placeHelper(2, 0, 'garrafa')!;
    expect(first).toBeTruthy();

    function playWave(wave: number): void {
      const { activeTask, gorjetas, lives } = engine.getSnapshot();
      if (wave > 1) expect(activeTask).not.toBeNull();
      const playSinuca = activeTask?.type === 'sinuca' && sinuca !== 'skip';
      if (playSinuca) {
        expect(engine.openTask()).toBe(true);
        if (sinuca === 'timeout') {
          expect(activeTask.timeRemaining).not.toBeNull();
          advanceUntil(engine, () => engine.getSnapshot().activeTask === null, (activeTask.timeRemaining ?? 0) + 1);
        } else {
          expect(engine.finishTask(activeTask.id, true)).toBe(true);
          expect(engine.chooseTaskReward(activeTask.id, 'fichas')).toBe(true);
        }
        expect(engine.getSnapshot().waveState).toBe('prep');
      }
      expect(engine.lives).toBe(lives);
      expect(engine.gorjetas - gorjetas).toBe(playSinuca && sinuca === 'win' ? 25 : 0);
      expect(engine.startWave()).toBe(true);
      advanceUntil(engine, () => engine.waveSystem.currentWaveNumber > wave || engine.phase === 'victory_anim');
    }

    playWave(1);
    const upgrade = HELPERS_CONFIG.garrafa.levels[1].upgradeCost!;
    expect(engine.gorjetas).toBeGreaterThanOrEqual(HELPERS_CONFIG.garrafa.cost);
    expect(engine.gorjetas).toBeLessThan(upgrade + HELPERS_CONFIG.garrafa.cost);
    if (plan === 'cover') {
      expect(engine.placeHelper(0, 0, 'garrafa')).toBeTruthy();
    } else {
      expect(engine.upgradeHelper(first.id)).toBe(true);
    }
    playWave(2);
    expect(engine.lives).toBe(plan === 'cover' ? 3 : 2);

    if (plan === 'upgrade') expect(engine.placeHelper(0, 0, 'garrafa')).toBeTruthy();
    playWave(3);

    expect(engine.placeHelper(4, 0, 'garrafa')).toBeTruthy();
    if (first.level === 1) expect(engine.upgradeHelper(first.id)).toBe(true);
    playWave(4);

    expect(engine.getSnapshot().availableHelpers).not.toContain('copo');
    expect(engine.placeHelper(2, 4, 'cadeira')).toBeTruthy();
    playWave(5);
    expect(engine.lives).toBe(plan === 'cover' ? 3 : 2);
    expect(cleared).toEqual([1, 2, 3, 4, 5]);
    expect(engine.getSnapshot().turnReward).toBe('Copo');
    expect(engine.startNewGame(1)).toBe(true);
    expect(engine.getSnapshot().availableHelpers).toContain('copo');
    expect(engine.placeHelper(2, 1, 'copo')).toBeTruthy();

    engine.startNewGame();
    expect(engine.getSnapshot().availableHelpers).toEqual(['garrafa', 'cadeira']);
  });

  it('keeps Copo locked if the first boss reaches the boteco', () => {
    const engine = new GameEngine();
    engine.startNewGame();
    engine.waveSystem.prepareWaveConfig(4);
    engine.startWave();
    const boss = engine.spawnEnemy('chefe', 2);
    boss.x = 0.01;
    engine.update(0.05);
    expect(engine.phase).toBe('defeat');
    expect(engine.getSnapshot().availableHelpers).not.toContain('copo');
  });
});
