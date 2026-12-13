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
    expect(game.startNewGame(1)).toBe(true);
    expect(game.getSnapshot().trincaEarned).toBe(false);
    expect(game.trincaUnlocked).toBe(!extra);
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

describe('Sinuca de calçada', () => {
  it('ricocheteia no banco e aciona uma barricada por onda no corredor previsto', () => {
    const game = new GameEngine();
    game.startNewGame(0, false, 'sinuca');
    expect(game.playSidewalk(4)).toBe(true);
    expect(game.getCheckpoint()?.sidewalk).toEqual({ kind: 'sinuca', row: 4 });
    expect(game.sidewalkBall).toBeNull();
    expect(game.startWave()).toBe(true);
    expect(game.playSidewalk(5)).toBe(false);
    expect(game.playSidewalk(4)).toBe(true);
    expect(game.playSidewalk(3)).toBe(false);
    expect(game.sidewalkBall?.row).toBe(2);
    for (let i = 0; i < 6; i++) game.update(0.05);
    expect(game.sidewalkBall?.row).toBeLessThan(0);
    expect(game.sidewalkBarricade).toBeNull();

    for (let i = 0; i < 14; i++) game.update(0.05);
    expect(game.sidewalkBall).toBeNull();
    expect(game.sidewalkBarricade?.row).toBe(4);
    const past = game.spawnEnemy('esposa', 4);
    past.x = game.sidewalkBarricade!.x - 0.14;
    game.update(0.05);
    expect(past.state).toBe('walking');

    const enemy = game.spawnEnemy('esposa', 4);
    enemy.x = game.sidewalkBarricade!.x;
    game.update(0.05);
    expect(enemy.state).toBe('attacking');
    expect(game.playSidewalk(4)).toBe(false);

    game.enemies = [];
    game.waveSystem.queue = [];
    game.update(0.05);
    expect(game.sidewalkBarricade).toBeNull();
    expect(game.startWave()).toBe(true);
    expect(game.playSidewalk(3)).toBe(true);
  });

  it('protege a torre instalada no mesmo ladrilho do acionador', () => {
    const game = new GameEngine();
    game.startNewGame(0, false, 'sinuca');
    const helper = game.placeHelper(2, 7, 'garrafa')!;
    game.startWave();
    game.playSidewalk(2);
    for (let frame = 0; frame < 20; frame++) game.update(0.05);
    const barricade = game.sidewalkBarricade!;
    const enemy = game.enemies[0];
    enemy.x = barricade.x + 0.49;
    enemy.attackCooldown = 0;
    const barricadeHp = barricade.hp;
    game.update(0.05);
    expect(enemy.blockedByHelperId).toBeNull();
    expect(helper.hp).toBe(helper.maxHp);
    expect(barricade.hp).toBeLessThan(barricadeHp);
  });

  it('restaura o experimento e a mira sem alterar checkpoints antigos', () => {
    const game = new GameEngine();
    game.startNewGame(0, false, 'sinuca');
    game.playSidewalk(1);
    const saved = game.getCheckpoint()!;
    const restored = new GameEngine();
    expect(restored.restoreCheckpoint(saved)).toBe(true);
    expect(restored.getSnapshot().sidewalk).toMatchObject({ kind: 'sinuca', row: 1 });
    expect(restored.restoreCheckpoint({ ...saved, sidewalk: { kind: 'sinuca', row: -1 } })).toBe(false);
    delete saved.sidewalk;
    expect(restored.restoreCheckpoint(saved)).toBe(true);
    expect(restored.getSnapshot().sidewalk).toBeNull();
  });
});

describe('Portas em contrapeso', () => {
  it('troca a entrada de toda a caravana e conserva as outras rotas e a previsão após restaurar', () => {
    const game = new GameEngine();
    expect(game.startNewGame(0, false, 'portas')).toBe(false);
    game.completedTurns = 1;
    expect(game.startNewGame(1, false, 'portas')).toBe(true);
    expect(game.canUseSidewalk).toBe(false);
    game.waveSystem.prepareWaveConfig(8);
    expect(game.canUseSidewalk).toBe(true);
    expect(game.getSnapshot().laneForecast.find((lane) => lane.caravana > 0)?.row).toBe(1);
    expect(game.playSidewalk(2)).toBe(false);
    expect(game.playSidewalk(3)).toBe(true);
    const forecast = game.getSnapshot().laneForecast;
    expect(forecast.filter((lane) => lane.caravana > 0)).toMatchObject([{ row: 3, caravana: 4 }]);

    const saved = game.getCheckpoint()!;
    const restored = new GameEngine();
    restored.completedTurns = 1;
    expect(restored.restoreCheckpoint(saved)).toBe(true);
    expect(restored.getSnapshot().laneForecast).toEqual(forecast);
    expect(restored.startWave()).toBe(true);
    expect(restored.playSidewalk(1)).toBe(false);
    for (let i = 0; i < 2000 && restored.waveSystem.queue.length > 0; i++) {
      // Inspeciona as entradas reais sem deixar inimigas chegarem ao balcão.
      restored.update(0.05);
      restored.enemies.forEach((enemy) => { enemy.x = 9.4; });
    }
    expect(restored.enemies.map(({ row, isCaravana }) => ({ row, isCaravana }))).toEqual(
      saved.queue.map(({ row, isCaravana }) => ({ row: isCaravana ? 3 : row, isCaravana })),
    );
  });
});

describe('Mosaico da calçada', () => {
  it.each([
    { source: 1, target: 2, destination: 3 },
    { source: 2, target: 1, destination: 1 },
  ])('só desvia a poça que cai no azulejo, mesmo com o Copo no corredor $source', ({
    source, target, destination,
  }) => {
    const game = new GameEngine();
    game.completedTurns = 1;
    game.startNewGame(1, false, 'mosaico');
    game.playSidewalk(3);
    const copo = game.placeHelper(source, 3, 'copo')!;
    game.startWave();
    copo.attackCooldown = 0;
    game.spawnEnemy('esposa', target).x = 4.75;
    game.update(1 / 60);
    expect(game.puddles).toMatchObject([{ row: destination, x: 4.5 }]);
  });

  it.each([
    { channel: 1, target: 4.75, destination: 1 },
    { channel: 3, target: 4.75, destination: 3 },
    { channel: 3, target: 5.8, destination: 2 },
    { channel: 2, target: 4.75, destination: 2 },
  ])('com canaleta $channel e alvo em $target, a poça vai para o corredor $destination', ({
    channel, target, destination,
  }) => {
    const game = new GameEngine();
    game.completedTurns = 1;
    game.startNewGame(1, false, 'mosaico');
    expect(game.playSidewalk(0)).toBe(false);
    expect(game.playSidewalk(channel)).toBe(true);
    expect(game.placeHelper(2, 4, 'copo')).toBeTruthy();
    expect(game.restoreCheckpoint(game.getCheckpoint())).toBe(true);
    expect(game.startWave()).toBe(true);
    expect(game.playSidewalk(2)).toBe(false);

    const inFrontOfCopo = game.spawnEnemy('esposa', 2);
    inFrontOfCopo.x = target;
    const nextToCopo = game.spawnEnemy('esposa', channel === 2 ? 3 : channel);
    nextToCopo.x = target;
    for (let frame = 0; frame < 12 && game.puddles.length === 0; frame++) game.update(0.05);

    expect(game.puddles).toMatchObject([{ row: destination, slowPercent: 40 }]);
    expect(inFrontOfCopo.slowPercent).toBe(destination === 2 ? 40 : 0);
    expect(nextToCopo.slowPercent).toBe(destination === 2 ? 0 : 40);
  });
});
