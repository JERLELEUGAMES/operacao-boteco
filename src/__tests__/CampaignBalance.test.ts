import { expect, it, vi } from 'vitest';
import { CAMPAIGN } from '../config/campaignConfig';
import { GRID_ROWS } from '../config/gameConfig';
import { HELPERS_CONFIG, type HelperType } from '../config/helpersConfig';
import { WAVES_PER_TURN } from '../config/wavesConfig';
import { GameEngine } from '../game/GameEngine';

const attackByTurn: readonly HelperType[] = ['garrafa', 'garrafa', 'pedrada', 'latinha', 'trabuco', 'trabuco'];
const supportByTurn: readonly HelperType[] = ['cadeira', 'garrafa', 'pedrada', 'pedrada', 'trabuco', 'garrafa'];

function isFighting(game: GameEngine): boolean {
  return game.phase === 'playing' && game.waveSystem.waveState !== 'prep';
}

function playWave(game: GameEngine): void {
  const wave = game.waveSystem.currentWaveNumber;
  expect(game.startWave()).toBe(true);
  // Limit the simulation to 400 seconds of game time per wave.
  for (let frame = 0; frame < 8000 && isFighting(game); frame++) {
    game.update(0.05);
  }
  expect(game.phase, `onda ${wave}`).not.toBe('defeat');
  expect(game.gorjetas).toBeGreaterThanOrEqual(0);
  expect(game.waveSystem.currentWaveNumber > wave || game.phase === 'victory_anim').toBe(true);
}

function prepareFirstTurn(game: GameEngine, wave: number): void {
  if (wave === 0) game.placeHelper(2, 0, 'garrafa');
  if (wave === 1) game.placeHelper(0, 0, 'garrafa');
  if (wave === 3) {
    game.placeHelper(4, 0, 'garrafa');
    game.upgradeHelper(game.getHelperAt(2, 0)!.id);
  }
  if (wave === 4) game.placeHelper(2, 4, 'cadeira');
}

function prepareLaterTurn(game: GameEngine, turn: number, wave: number): void {
  const attack = attackByTurn[turn];
  const support = supportByTurn[turn];
  const queue = game.waveSystem.queue;
  const pressure = Array.from({ length: GRID_ROWS }, (_, row) =>
    queue.filter((enemy) => enemy.row === row).reduce((total, enemy) => {
      return total + (enemy.type === 'chefe' ? 80 : enemy.type === 'sogra' ? 2 : 1);
    }, 0),
  );
  const rows = pressure.map((_, row) => row).filter((row) => pressure[row] > 0);
  rows.sort((a, b) => pressure[b] - pressure[a]);

  // Reserve funds when the next wave moves to a different pair of lanes or adds the boss.
  const reserve = turn === 4 ? (wave === 0 ? 850 : wave === 2 ? 260 : 0)
    : turn >= 3 && wave === 3 ? 410 : 0;
  for (const row of rows) {
    if (!game.getHelperAt(row, 0)) game.placeHelper(row, 0, attack);
  }
  for (const row of rows) {
    if (!game.getHelperAt(row, 1) && game.gorjetas - reserve >= HELPERS_CONFIG[support].cost) {
      game.placeHelper(row, 1, support);
    }
  }
  while (game.gorjetas - reserve >= 145) {
    const strength = (row: number) => game.helpers.filter((helper) => helper.row === row)
      .reduce((total, helper) => total + [1, 1.5, 2.2][helper.level - 1], 0);
    rows.sort((a, b) => pressure[b] / (1 + strength(b)) - pressure[a] / (1 + strength(a)));
    const row = rows[0];
    const helper = game.helpers.find((item) => item.row === row && item.level < 3);
    if (game.gorjetas - reserve >= 220 && helper && game.upgradeHelper(helper.id)) continue;

    const col = [0, 1, 2, 3, 4, 5, 6].find((candidate) => !game.getHelperAt(row, candidate));
    const type = game.gorjetas - reserve >= HELPERS_CONFIG[attack].cost ? attack : 'garrafa';
    if (col === undefined || !game.placeHelper(row, col, type)) break;
  }
}

it.each([7, 123, 32])('conclui as 30 ondas com a economia-base (semente %i)', (seed) => {
  let rng = seed;
  const random = vi.spyOn(Math, 'random').mockImplementation(() => {
    rng = (Math.imul(1664525, rng) + 1013904223) >>> 0;
    return rng / 4294967296;
  });
  try {
    const game = new GameEngine();
    for (let turn = 0; turn < CAMPAIGN.length; turn++) {
      expect(game.startNewGame(turn)).toBe(true);
      for (let wave = 0; wave < WAVES_PER_TURN; wave++) {
        if (turn === 0) prepareFirstTurn(game, wave);
        else prepareLaterTurn(game, turn, wave);
        playWave(game);
      }
      expect(game.completedTurns).toBe(turn + 1);
    }
  } finally {
    random.mockRestore();
  }
});
