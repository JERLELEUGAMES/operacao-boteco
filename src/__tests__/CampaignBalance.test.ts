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

function playWave(game: GameEngine): boolean {
  const wave = game.waveSystem.currentWaveNumber;
  expect(game.startWave()).toBe(true);
  // Limit the simulation to 400 seconds of game time per wave.
  for (let frame = 0; frame < 8000 && isFighting(game); frame++) {
    game.update(0.05);
  }
  expect(game.gorjetas).toBeGreaterThanOrEqual(0);
  return game.waveSystem.currentWaveNumber > wave || game.phase === 'victory_anim';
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

type Plan = 'repetir' | 'bloquear' | 'desacelerar';
type TacticalPlan = Exclude<Plan, 'repetir'>;

function prepareUniformLineup(game: GameEngine, turn: number): void {
  const { incomingRows } = game.getSnapshot();
  for (let col = 0; col < 7; col++) {
    for (const row of incomingRows) game.placeHelper(row, col, attackByTurn[turn]);
  }
}

function prepareLaterTurn(game: GameEngine, turn: number, wave: number, plan: TacticalPlan): void {
  const attack = attackByTurn[turn];
  const support = supportByTurn[turn];
  const forecast = game.getSnapshot();
  const pressure = Array<number>(GRID_ROWS).fill(0);
  for (const { row, enemies, armored } of forecast.laneForecast) pressure[row] = enemies + armored;
  if (forecast.incomingBossRow !== null) pressure[forecast.incomingBossRow] += 79;
  const rows = pressure.map((_, row) => row).filter((row) => pressure[row] > 0);
  rows.sort((a, b) => pressure[b] - pressure[a]);

  // Cover the two independent flanks before spending on upgrades. Save for the boss lane.
  const reserve = turn === 4 ? (wave === 0 ? 850 : wave === 2 ? 260 : 0)
    : turn >= 3 && wave === 3 ? 410 : 0;
  for (const row of rows) {
    // Waves 21 and 23 share the right-hand lanes. Invest in heavy hits ahead of the armored wave.
    const type = turn === 4 && row >= 3 && row !== forecast.incomingBossRow ? 'pedrada' : attack;
    if (!game.getHelperAt(row, 0)) game.placeHelper(row, 0, type);
  }
  for (const row of rows) {
    if (!game.getHelperAt(row, 1) && game.gorjetas - reserve >= HELPERS_CONFIG[support].cost) {
      game.placeHelper(row, 1, support);
    }
  }
  if (forecast.incomingBossRow !== null && turn >= 4) {
    const type = plan === 'bloquear' ? 'cadeira' : 'copo';
    game.placeHelper(forecast.incomingBossRow, type === 'copo' ? 5 : 4, type);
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

// Reset the generator before building each wave so differences in combat length or collected
// fichas cannot change the next lineup for the other policy.
function simulateCampaign(seed: number, plan: Plan): number {
  let rng = seed;
  const random = vi.spyOn(Math, 'random').mockImplementation(() => {
    rng = (Math.imul(1664525, rng) + 1013904223) >>> 0;
    return rng / 4294967296;
  });
  try {
    const game = new GameEngine();
    const prepare = game.waveSystem.prepareWaveConfig.bind(game.waveSystem);
    vi.spyOn(game.waveSystem, 'prepareWaveConfig').mockImplementation((index) => {
      rng = (Math.imul(seed, 2940299) + Math.imul(index + 1, 20412317)) >>> 0;
      prepare(index);
    });

    for (let turn = 0; turn < CAMPAIGN.length; turn++) {
      expect(game.startNewGame(turn)).toBe(true);
      for (let wave = 0; wave < WAVES_PER_TURN; wave++) {
        if (turn === 0) prepareFirstTurn(game, wave);
        else if (plan === 'repetir') prepareUniformLineup(game, turn);
        else prepareLaterTurn(game, turn, wave, plan);
        const currentWave = game.waveSystem.currentWaveNumber;
        if (!playWave(game)) return currentWave - 1;
      }
      expect(game.completedTurns).toBe(turn + 1);
    }
    return game.waveSystem.currentWaveNumber;
  } finally {
    random.mockRestore();
  }
}

const seeds = Array.from({ length: 25 }, (_, index) => index + 1);

it('repetir uma torre de nível 1 por turno não basta para fechar a campanha', () => {
  const wins = seeds.filter((seed) => simulateCampaign(seed, 'repetir') === 30);
  expect(wins).toHaveLength(0);
});

it.each(['bloquear', 'desacelerar'] as const)(
  'permite fechar a campanha com economia-base usando o plano de %s',
  (plan) => {
    const wins = seeds.filter((seed) => simulateCampaign(seed, plan) === 30);
    expect(wins.length).toBeGreaterThanOrEqual(16);
  },
);

it('reproduz a mesma onda da Síndica com quadros lentos, rápidos e irregulares', () => {
  // Semente 59 da regressão #61. Usar um único checkpoint, inclusive PV e recargas.
  let rng = 59;
  const random = vi.spyOn(Math, 'random').mockImplementation(() => {
    rng = (Math.imul(1664525, rng) + 1013904223) >>> 0;
    return rng / 4294967296;
  });
  try {
    const game = new GameEngine();
    const prepare = game.waveSystem.prepareWaveConfig.bind(game.waveSystem);
    vi.spyOn(game.waveSystem, 'prepareWaveConfig').mockImplementation((index) => {
      rng = (Math.imul(59, 2940299) + Math.imul(index + 1, 20412317)) >>> 0;
      prepare(index);
    });
    game.completedTurns = 1;
    game.startNewGame(1);
    for (let wave = 0; wave < 5; wave++) {
      prepareLaterTurn(game, 1, wave, 'bloquear');
      if (wave < 4) expect(playWave(game)).toBe(true);
    }
    const checkpoint = game.getCheckpoint();
    const replay = (intervals: number[], fast = false) => {
      const attempt = new GameEngine();
      attempt.completedTurns = 1;
      expect(attempt.restoreCheckpoint(checkpoint)).toBe(true);
      if (fast) attempt.toggleWaveSpeed();
      const events: string[] = [];
      attempt.subscribe(event => events.push(event.type));
      expect(attempt.startWave()).toBe(true);
      for (let i = 0; i < 24000 && isFighting(attempt); i++) {
        attempt.update(intervals[i % intervals.length]);
      }
      expect(isFighting(attempt)).toBe(false);
      return { events, phase: attempt.phase, lives: attempt.lives, helpers: attempt.helpers, routes: attempt.getSnapshot().routes };
    };
    const expected = replay([1 / 60]);
    for (const intervals of [[1 / 20], [1 / 30], [1 / 120], [0.012, 0.023, 0.1, 0.005]]) {
      expect(replay(intervals)).toEqual(expected);
      expect(replay(intervals, true)).toEqual(expected);
    }
  } finally {
    random.mockRestore();
  }
});
