import { expect, it } from 'vitest';
import { report, runSeeds, seeds, withSeed } from './simulation';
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

function playWave(game: GameEngine, collect = false): boolean {
  const wave = game.waveSystem.currentWaveNumber;
  expect(game.startWave()).toBe(true);
  // Limit the simulation to 400 seconds of game time per wave.
  for (let frame = 0; frame < 8000 && isFighting(game); frame++) {
    game.update(0.05);
    if (collect && game.pickups.length) game.collectGorjeta(game.pickups[0].id);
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

type TacticalPlan = 'bloquear' | 'desacelerar';
type Plan = 'repetir' | 'garrafas' | TacticalPlan;

function prepareBottles(game: GameEngine, turn: number): void {
  const { incomingBossRow, incomingRows } = game.getSnapshot();
  if (incomingBossRow !== null) {
    for (let col = 0; col < 7; col++) {
      const bottle = game.getHelperAt(incomingBossRow, col) ?? game.placeHelper(incomingBossRow, col, 'garrafa');
      if (!bottle) break;
      game.upgradeHelper(bottle.id);
      game.upgradeHelper(bottle.id);
    }
    return;
  }
  for (let col = 0; col < [1, 2, 3, 4, 5, 5][turn]; col++) {
    for (const row of incomingRows) {
      if (!game.getHelperAt(row, col)) game.placeHelper(row, col, 'garrafa');
    }
  }
}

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

function simulateCampaign(seed: number, plan: Plan, collect = false): number {
  return withSeed(seed, game => {
    for (let turn = 0; turn < CAMPAIGN.length; turn++) {
      expect(game.startNewGame(turn)).toBe(true);
      for (let wave = 0; wave < WAVES_PER_TURN; wave++) {
        if (plan === 'garrafas') prepareBottles(game, turn);
        else if (turn === 0) prepareFirstTurn(game, wave);
        else if (plan === 'repetir') prepareUniformLineup(game, turn);
        else prepareLaterTurn(game, turn, wave, plan);
        const currentWave = game.waveSystem.currentWaveNumber;
        if (!playWave(game, collect)) return currentWave - 1;
      }
      expect(game.completedTurns).toBe(turn + 1);
    }
    return game.waveSystem.currentWaveNumber;
  });
}

it.each(['repetir', 'garrafas', 'bloquear', 'desacelerar'] as const)(
  'compara a campanha com economia-base e plano de %s',
  async (plan) => {
    const results = await runSeeds(seed => simulateCampaign(seed, plan));
    const wins = results.filter(waves => waves === 30).length;
    if (report) {
      const defeats: Record<number, number> = {};
      for (const wave of results) if (wave < 30) defeats[wave + 1] = (defeats[wave + 1] ?? 0) + 1;
      console.log(plan, { vitorias: wins, derrotasPorOnda: defeats });
    }
    if (plan === 'repetir') expect(wins).toBe(0);
    else if (plan === 'garrafas') expect(wins / seeds.length).toBeLessThan(0.6);
    else expect(wins / seeds.length).toBeGreaterThanOrEqual(0.64);
  },
  60000,
);

if (report) {
  it('compara dois Copos nas pontas ou nos corredores 2 e 4 durante o segundo turno', async () => {
    for (const rows of [[1, 3], [0, 4]]) {
      const results = await runSeeds(seed => withSeed(seed, game => {
        game.completedTurns = 1;
        game.startNewGame(1);
        for (let row = 0; row < GRID_ROWS; row++) game.placeHelper(row, 0, 'garrafa');
        for (const row of rows) game.placeHelper(row, 1, 'copo');
        expect(game.gorjetas).toBe(0);

        for (let wave = 0; wave < WAVES_PER_TURN; wave++) {
          if (wave > 0) {
            const { incomingBossRow, laneForecast } = game.getSnapshot();
            const row = incomingBossRow ?? [...laneForecast].sort((a, b) => b.enemies - a.enemies)[0].row;
            const bottle = game.getHelperAt(row, 0);
            if (bottle) game.upgradeHelper(bottle.id);
            else game.placeHelper(row, 0, 'garrafa');
          }
          if (!playWave(game)) return false;
        }
        return true;
      }));
      console.log('Copos', rows.map(row => row + 1), { vitorias: results.filter(Boolean).length });
    }
  }, 30000);

  it('mede a vantagem da coleta automática para o plano só de Garrafas', async () => {
    const results = await runSeeds(seed => simulateCampaign(seed, 'garrafas', true));
    console.log('Garrafas com coleta', { vitorias: results.filter(waves => waves === 30).length });
  }, 60000);
}

it('reproduz a mesma onda da Síndica com quadros lentos, rápidos e irregulares', () => {
  withSeed(59, game => {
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
  });
});

it('compara as três blindagens sem alterar a fila do checkpoint', () => {
  const normal = new GameEngine();
  normal.completedTurns = 4;
  for (const [wave, armor] of [[12, 16], [14, 16], [23, 8]] as const) {
    normal.startNewGame(Math.floor((wave - 1) / 5));
    normal.waveSystem.prepareWaveConfig(wave - 1);
    const save = normal.getCheckpoint()!;
    for (const profile of ['classica', 'onda12', 'campanha'] as const) {
      const game = new GameEngine(profile);
      game.completedTurns = 4;
      expect(game.restoreCheckpoint(save)).toBe(true);
      const reduction = profile === 'campanha' || (profile === 'onda12' && wave === 12) ? armor : 6;
      expect(game.getSnapshot().armor).toBe(reduction);
      expect(game.waveSystem.queue).toEqual(save.queue);
      expect(game.spawnEnemy('sogra', 0).armor).toBe(reduction);
    }
  }
});

if (report) {
  it.each(['classica', 'onda12', 'campanha'] as const)('mede a Pedrada no turno Bolsa pesada com blindagem %s', async profile => {
    for (const middle of ['garrafa', 'pedrada'] as const) {
      const results = await runSeeds(seed => withSeed(seed, game => {
        game.completedTurns = 2;
        game.startNewGame(2);
        let losses = 0;
        game.subscribe(event => { if (event.type === 'helper_defeat') losses++; });
        for (let wave = 0; wave < WAVES_PER_TURN; wave++) {
          const forecast = game.getSnapshot();
          if (forecast.incomingBossRow !== null) prepareBottles(game, 2);
          else {
            const lanes = [...forecast.laneForecast].sort((a, b) =>
              Number(b.armored > 0) - Number(a.armored > 0) || b.enemies - a.enemies || a.row - b.row);
            for (let col = 0; col < 3; col++) {
              for (const { row } of lanes) {
                if (!game.getHelperAt(row, col)) game.placeHelper(row, col, col === 1 ? middle : 'garrafa');
              }
            }
          }
          if (!playWave(game)) break;
        }
        return { won: game.phase === 'victory_anim', lives: game.lives, losses };
      }, profile));
      console.log(profile, middle, {
        vitorias: results.filter(r => r.won).length,
        perfeitas: results.filter(r => r.won && r.lives === 3).length,
        perdas: results.reduce((total, r) => total + r.losses, 0),
      });
    }
  }, 30000);
}
