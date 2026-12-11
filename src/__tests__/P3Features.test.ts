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
