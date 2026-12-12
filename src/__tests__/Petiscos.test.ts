import { describe, expect, it } from 'vitest';
import { PICKUP_LIFETIME, PICKUP_VALUE, SNACK_LIFETIME } from '../config/gameConfig';
import { GameEngine } from '../game/GameEngine';

function advance(game: GameEngine, seconds: number) {
  for (let i = 0; i < seconds * 20; i++) game.update(0.05);
}

function setup() {
  const game = new GameEngine();
  game.startNewGame();
  game.placeHelper(2, 0, 'garrafa');
  game.startWave();
  game.waveSystem.spawnTimer = 150;
  return game;
}

describe('Petiscos e gorjetas', () => {
  it.each([1, 2])('continua soltando fichas e mantém a janela de coleta em %i×', speed => {
    const game = setup();
    if (speed === 2) game.toggleWaveSpeed();
    advance(game, 36);
    const coin = game.pickups.at(-1)!;
    expect(coin.kind).toBe('ficha');
    expect(coin.age).toBeLessThan(4);
    const balance = game.gorjetas;
    advance(game, PICKUP_LIFETIME - 4);
    expect(game.collectGorjeta(coin.id)).toBe(true);
    expect(game.gorjetas - balance).toBe(PICKUP_VALUE);
    expect(game.getSnapshot().waveTips).toEqual({ coins: PICKUP_VALUE, snacks: 0 });
  });

  it('dá um petisco por inimiga, só uma vez, com ou sem toque', () => {
    const game = setup();
    const balance = game.gorjetas;
    for (let i = 0; i < 3; i++) {
      const enemy = game.spawnEnemy('esposa', 2);
      enemy.hp = 1;
      enemy.x = 3;
    }
    advance(game, 4);
    const snacks = game.pickups.filter(p => p.kind !== 'ficha');
    expect(snacks.map(p => p.kind)).toEqual(['coxinha', 'pastel', 'conserva']);
    expect(game.collectGorjeta(snacks[0].id)).toBe(true);
    expect(game.collectGorjeta(snacks[0].id)).toBe(false);
    expect(game.gorjetas - balance).toBe(1);
    advance(game, SNACK_LIFETIME + 1);
    expect(game.gorjetas - balance).toBe(3);
    expect(game.totalGorjetasCollected).toBe(3);
    expect(game.getSnapshot().waveTips).toEqual({ coins: 0, snacks: 3 });
    expect(game.collectGorjeta(snacks[1].id)).toBe(false);
  });

  it('credita a última queda antes do checkpoint e exclui quem passou pelo balcão', () => {
    const game = setup();
    game.waveSystem.queue = [];
    const fleeing = game.spawnEnemy('esposa', 0);
    fleeing.x = 0.001;
    const target = game.spawnEnemy('esposa', 2);
    target.hp = 1;
    target.x = 3;
    advance(game, 2);
    expect(game.getCheckpoint()).toMatchObject({ lives: 2, totalDefeated: 1, totalGorjetasCollected: 51 });
    expect(game.pickups).toHaveLength(0);
  });
});
