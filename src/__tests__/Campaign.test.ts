import { describe, expect, it } from 'vitest';
import { CAMPAIGN, getTurnHelpers } from '../config/campaignConfig';
import { GameEngine } from '../game/GameEngine';

describe('Campanha', () => {
  it('espera o jogador durante a preparação de qualquer onda', () => {
    const game = new GameEngine();
    game.startNewGame();
    game.waveSystem.prepareWaveConfig(2);
    const before = game.getSnapshot();
    for (let i = 0; i < 400; i++) game.update(0.05);
    expect(game.getSnapshot()).toMatchObject({
      currentWave: before.currentWave,
      waveState: 'prep',
      gorjetas: before.gorjetas,
      weather: before.weather,
      cardCooldowns: before.cardCooldowns,
      incomingRows: before.incomingRows,
    });
    expect(game.pickups).toEqual([]);
    expect(game.startWave()).toBe(true);
    expect(game.startWave()).toBe(false);
  });

  it('libera os turnos e as ferramentas na ordem anunciada', () => {
    const game = new GameEngine();
    expect(game.startNewGame(1)).toBe(false);
    for (const [index, turn] of CAMPAIGN.entries()) {
      expect(game.startNewGame(index)).toBe(true);
      expect(game.waveSystem.currentWaveNumber).toBe(index * 5 + 1);
      expect(game.availableHelpers).toEqual(getTurnHelpers(index));
      game.waveSystem.prepareWaveConfig(index * 5 + 4);
      game.waveSystem.waveState = 'clearing';
      game.update(0.05);
      expect(game.completedTurns).toBe(index + 1);
      expect(game.phase).toBe('victory_anim');
      expect(game.getSnapshot().turnReward).toBe(turn.reward);
    }
    expect(game.startNewGame(0)).toBe(true);
    expect(game.availableHelpers).toEqual(['garrafa', 'cadeira']);
    expect(game.startNewGame(0, true)).toBe(true);
    expect(game.availableHelpers).toHaveLength(6);
  });
});

it.each([
  ['forte', 72, 2.4, 3],
  ['duradoura', 45, 4.8, 12],
] as const)('aplica os atributos da poça %s no combate', (specialization, slowPercent, slowDuration, lifetime) => {
  const game = new GameEngine();
  game.completedTurns = 1;
  game.startNewGame(1);
  const helper = game.placeHelper(0, 0, 'copo')!;
  expect(game.upgradeHelper(helper.id)).toBe(true);
  const balance = game.gorjetas;
  expect(game.upgradeHelper(helper.id)).toBe(false);
  expect(game.gorjetas).toBe(balance);
  expect(game.upgradeHelper(helper.id, specialization)).toBe(true);
  expect(game.upgradeHelper(helper.id, specialization)).toBe(false);
  game.startWave();
  const enemy = game.spawnEnemy('esposa', 0);
  enemy.x = 3.5;
  for (let i = 0; i < 10; i++) game.update(0.05);
  expect(game.puddles[0]).toMatchObject({ slowPercent, slowDuration, lifetime });
  expect(enemy.slowPercent).toBe(slowPercent);
});

it('restaura o planejamento com os mesmos corredores, economia, caixa e atividade', () => {
  const game = new GameEngine();
  game.startNewGame();
  game.placeHelper(2, 0, 'garrafa');
  game.openCoolerGate(0);
  game.startWave();
  for (let i = 0; i < 1200 && game.waveSystem.currentWaveNumber === 1; i++) game.update(0.05);
  const task = game.getSnapshot().activeTask!;
  expect(game.openTask()).toBe(true);
  expect(game.finishTask(task.id, true)).toBe(true);
  expect(game.chooseTaskReward(task.id, 'fichas')).toBe(true);
  game.openCoolerGate(2);
  const before = game.getSnapshot();
  const save = JSON.parse(JSON.stringify(game.getCheckpoint()));
  game.startWave();
  expect(game.getCheckpoint()).toBeNull();

  const reopened = new GameEngine();
  expect(reopened.restoreCheckpoint(save)).toBe(true);
  expect(reopened.getSnapshot()).toMatchObject({
    phase: 'playing',
    currentWave: before.currentWave,
    waveState: 'prep',
    gorjetas: before.gorjetas,
    lives: before.lives,
    incomingRows: before.incomingRows,
    cooler: before.cooler,
    routes: before.routes,
    activeTask: null,
  });
  expect(reopened.helpers).toEqual(game.helpers);
  expect(reopened.waveSystem.queue).toEqual(game.waveSystem.queue);
  expect(reopened.restoreCheckpoint({ ...save, gorjetas: -1 })).toBe(false);
  expect(reopened.restoreCheckpoint({ ...save, version: 2 })).toBe(false);
  expect(reopened.restoreCheckpoint({ ...save, queue: [] })).toBe(false);
  expect(reopened.gorjetas).toBe(before.gorjetas);
});
