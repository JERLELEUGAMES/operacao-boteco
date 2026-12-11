import { describe, expect, it } from 'vitest';
import { GameEngine } from '../game/GameEngine';

describe('Desafio Trinca do Boteco', () => {
  it.each([false, true])('conta todas as instalações do turno, inclusive a que foi vendida (%s)', (extra) => {
    const game = new GameEngine();
    game.startNewGame();

    const middle = game.placeHelper(2, 0, 'garrafa')!;
    if (extra) {
      // A caixa garante a abertura enquanto recuperamos fichas para a quarta instalação.
      game.openCoolerGate(2);
    }

    for (let wave = 1; wave <= 5; wave++) {
      if (wave === 2) expect(game.placeHelper(0, 0, 'garrafa')).toBeTruthy();
      if (wave === 3) expect(game.upgradeHelper(middle.id)).toBe(true);
      if (wave === 4) expect(game.placeHelper(4, 0, 'garrafa')).toBeTruthy();
      if (wave === 5) {
        expect(game.upgradeHelper(middle.id)).toBe(true);
        if (extra) {
          const temporary = game.placeHelper(1, 0, 'cadeira')!;
          expect(game.removeHelper(temporary.id)).toBeGreaterThan(0);
        }
      }
      expect(game.startWave()).toBe(true);
      for (let i = 0; i < 2400 && game.waveSystem.currentWaveNumber === wave && game.phase === 'playing'; i++) {
        game.update(0.05);
      }
    }

    expect(game.phase).toBe('victory_anim');
    expect(game.getSnapshot().trincaEarned).toBe(!extra);
  });
});

describe('Velocidade da onda', () => {
  it('equivale a dois passos normais sem acelerar pausas ou a preparação', () => {
    const normal = new GameEngine();
    const fast = new GameEngine();
    for (const game of [normal, fast]) {
      game.startNewGame();
      game.placeHelper(2, 0, 'garrafa');
    }

    fast.toggleWaveSpeed();
    expect(fast.getSnapshot().waveSpeed).toBe(2);
    fast.update(0.05);
    expect(fast.enemies).toHaveLength(0);
    for (const game of [normal, fast]) game.startWave();

    fast.setPaused(true);
    fast.update(0.05);
    expect(fast.waveSystem.spawnTimer).toBe(0.25);
    fast.setPaused(false);

    for (let i = 0; i < 10; i++) {
      normal.update(0.05);
      normal.update(0.05);
      fast.update(0.05);
    }
    expect(fast.enemies).toEqual(normal.enemies);
    expect(fast.enemies.length).toBeGreaterThan(0);
    expect(fast.waveSystem.spawnTimer).toBe(normal.waveSystem.spawnTimer);

    fast.startNewGame();
    expect(fast.getSnapshot().waveSpeed).toBe(1);
  });
});
