import { describe, expect, it } from 'vitest';
import { GameEngine } from '../game/GameEngine';
import { getRangeTiles, previewAim, type AimSource } from '../game/HelperRange';
import { JUNCTION_WAVE } from '../game/Junction';

function prepare(row = 2) {
  const game = new GameEngine();
  game.completedTurns = 3;
  game.startNewGame(3);
  game.waveSystem.prepareWaveConfig(JUNCTION_WAVE - 1);
  const copo = game.placeHelper(row, 1, 'copo')!;
  copo.attackCooldown = 0;
  const spawn = (lane: number, x: number) => {
    const enemy = game.spawnEnemy('esposa', lane);
    enemy.x = x;
    enemy.speed = 0;
    return enemy;
  };
  return { game, copo, spawn };
}

describe('Mira do Véio do Copo', () => {
  it.each([1, 3])('atinge o corredor %i desde o nível 1, com uma poça por ataque', row => {
    const { game, copo, spawn } = prepare();
    game.startWave();
    const otherSide = spawn(row === 1 ? 3 : 1, 5);
    const nearby = spawn(row, 4);
    const outside = spawn(0, 2);
    const behind = spawn(row, 1);
    game.update(1 / 60);
    expect(copo.attackCooldown).toBe(5);
    expect(game.puddles).toMatchObject([{ row, x: 3.75, slowPercent: 40 }]);
    expect(nearby.slowPercent).toBe(40);
    expect([otherSide, outside, behind].map(e => e.slowPercent)).toEqual([0, 0, 0]);
  });

  it.each([3, 4, 5])('prioriza a própria fila com a vizinha em x = %i', x => {
    const { game, spawn } = prepare();
    game.startWave();
    spawn(1, x);
    spawn(2, 4);
    game.update(1 / 60);
    expect(game.puddles).toMatchObject([{ row: 2 }]);
  });

  it('respeita distância e esquina no corredor de destino da poça', () => {
    const { game, copo, spawn } = prepare(1);
    game.setJunction('esquina');
    game.startWave();
    spawn(2, 4.5);
    const far = spawn(0, copo.x + 6.01);
    game.update(1 / 60);
    expect(game.puddles).toHaveLength(0);
    expect(copo.attackCooldown).toBe(0);
    far.x = copo.x + 6;
    game.update(1 / 60);
    expect(game.puddles).toMatchObject([{ row: 0 }]);
  });

  it.each([['forte', 72], ['duradoura', 45]] as const)(
    'mantém o dano e a lentidão da poça %s na lateral', (choice, percent) => {
      const { game, copo, spawn } = prepare(4);
      game.upgradeHelper(copo.id);
      game.upgradeHelper(copo.id, choice);
      game.startWave();
      const enemy = spawn(3, 5);
      const hp = enemy.hp;
      game.update(1 / 60);
      expect(enemy.hp).toBe(hp - 10);
      expect(enemy.slowPercent).toBe(percent);
    },
  );
});

describe('Área de mira no tabuleiro', () => {
  const source: AimSource = { type: 'copo', x: 1.5, row: 1, level: 1 };

  it('recorta a área nas bordas e na curva', () => {
    const tiles = getRangeTiles(source, 'esquina');
    expect(tiles).toHaveLength(7 + 7 + 3);
    expect(tiles).toContainEqual({ row: 2, col: 3 });
    expect(tiles).not.toContainEqual({ row: 2, col: 4 });
    expect(getRangeTiles({ ...source, x: 8.5, row: 4 }, null)).toEqual([{ row: 3, col: 8 }, { row: 4, col: 8 }]);
  });

  it.each([['pedrada', 'pedrada_lateral'], ['trabuco', 'tiro_lateral']] as const)(
    'prévia da opção lateral de %s não altera o alcance atual', (type, option) => {
      const helper = { ...source, type, level: 2 as const };
      expect(getRangeTiles(previewAim(helper, option), null)).toHaveLength(24);
      expect(getRangeTiles(helper, null)).toHaveLength(8);
    },
  );

  it('mantém a Cadeira na própria fila e a curta distância', () => {
    expect(getRangeTiles({ ...source, type: 'cadeira' }, null)).toEqual([{ row: 1, col: 1 }, { row: 1, col: 2 }]);
  });
});
