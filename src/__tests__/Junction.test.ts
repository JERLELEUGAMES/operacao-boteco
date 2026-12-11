import { expect, it } from 'vitest';
import type { HelperType } from '../config/helpersConfig';
import { GameEngine } from '../game/GameEngine';
import { JUNCTION_WAVE, MAIN_ROW, MERGE_X, SIDE_ROW, type JunctionMode } from '../game/Junction';
import { report, seeds, withSeed } from './simulation';

function prepare(game = new GameEngine()) {
  game.completedTurns = 3;
  game.startNewGame(3);
  game.waveSystem.prepareWaveConfig(JUNCTION_WAVE - 1);
  return game;
}

it('permite mudar de rota só na preparação da 17 sem sortear a fila nem cobrar fichas', () => {
  const game = prepare();
  const checkpoint = game.getCheckpoint()!;
  for (const mode of ['livre', 'esquina', null] as const) {
    expect(game.setJunction(mode)).toBe(true);
    const saved = game.getCheckpoint()!;
    expect(saved).toEqual(mode ? { ...checkpoint, junction: mode } : checkpoint);
    expect(game.restoreCheckpoint(saved)).toBe(true);
    expect(game.getSnapshot().junction).toBe(mode);
  }
  expect(game.restoreCheckpoint({ ...checkpoint, junction: 'inexistente' })).toBe(false);
  game.setJunction('livre');
  game.startWave();
  expect(game.setJunction(null)).toBe(false);
  game.waveSystem.prepareWaveConfig(JUNCTION_WAVE);
  expect(game.junction).toBeNull();
  expect(game.setJunction('livre')).toBe(false);
});

it.each([SIDE_ROW, MAIN_ROW])('Cadeira bloqueia e acerta a inimiga da entrada %i ao dobrar a esquina', row => {
  const game = prepare();
  game.setJunction('esquina');
  const chair = game.placeHelper(MAIN_ROW, 3, 'cadeira')!;
  game.waveSystem.waveState = 'clearing';
  const enemy = game.spawnEnemy('sogra', row);
  enemy.x = MERGE_X + 0.08;
  enemy.speed = 1;
  chair.attackCooldown = 0;
  game.update(0.05);
  expect(enemy.hp).toBe(enemy.maxHp);
  expect(enemy.blockedByHelperId).toBeNull();
  game.update(0.1);
  expect(enemy.row).toBe(MAIN_ROW);
  expect(enemy.blockedByHelperId).toBe(chair.id);
  expect(enemy.hp).toBeLessThan(enemy.maxHp);
});

it('contabiliza a fuga pela entrada original do desvio', () => {
  const game = prepare();
  game.setJunction('livre');
  game.waveSystem.waveState = 'clearing';
  const enemy = game.spawnEnemy('filho', SIDE_ROW);
  enemy.x = MERGE_X;
  game.update(0.05);
  expect(enemy.row).toBe(MAIN_ROW);
  enemy.x = 0.001;
  game.update(0.05);
  const { routes } = game.getSnapshot();
  expect(routes[SIDE_ROW].leaked).toBe(1);
  expect(routes[MAIN_ROW].leaked).toBe(0);
});

function playRoute(seed: number, mode: JunctionMode | null, concentrate: boolean) {
  return withSeed(seed, game => {
    prepare(game);
    game.setJunction(mode);
    const put = (row: number, col: number, type: HelperType, level = 1) => {
      const tower = game.placeHelper(row, col, type)!;
      if (level === 2) game.upgradeHelper(tower.id);
    };
    for (const row of [0, 3, 4]) {
      put(row, 0, 'garrafa', 2);
      put(row, 1, 'garrafa');
    }
    if (concentrate) {
      put(2, 0, 'latinha', 2);
      put(2, 1, 'garrafa', 2);
      put(2, 2, 'copo');
      put(2, 3, 'cadeira');
    } else {
      put(1, 2, 'latinha', 2);
      put(1, 4, 'cadeira');
      put(2, 4, 'garrafa', 2);
      put(2, 5, 'pedrada');
    }
    expect(game.gorjetas).toBe(30);
    let losses = 0;
    game.subscribe(event => { if (event.type === 'helper_defeat') losses++; });
    game.startWave();
    for (let i = 0; i < 3000 && game.phase === 'playing' && game.waveSystem.waveState !== 'prep'; i++) {
      game.update(0.05);
    }
    const won = game.waveSystem.currentWaveNumber === JUNCTION_WAVE + 1;
    expect(won || game.phase === 'defeat').toBe(true);
    return { won, losses, leaks: 3 - game.lives };
  });
}

it('compara as duas defesas com as mesmas entradas e 1.620 fichas gastas', () => {
  for (const mode of [null, 'livre', 'esquina'] as const) {
    for (const concentrate of [false, true]) {
      const results = seeds.map(seed => playRoute(seed, mode, concentrate));
      const wins = results.filter(r => r.won).length;
      if (report) {
        console.log(mode ?? 'retas', concentrate ? 'junção' : 'entradas', {
          vitorias: wins,
          fugas: results.reduce((sum, r) => sum + r.leaks, 0),
          perdas: results.reduce((sum, r) => sum + r.losses, 0),
        });
      }
      if (mode === 'livre' || !concentrate) expect(wins).toBeGreaterThan(seeds.length / 2);
      if (mode === 'esquina' && concentrate) expect(wins).toBeGreaterThan(0);
      if (!mode && concentrate) expect(wins).toBe(0);
    }
  }
}, 30000);
