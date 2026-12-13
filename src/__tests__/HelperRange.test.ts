import { describe, expect, it } from 'vitest';
import { GameEngine } from '../game/GameEngine';
import { getRangeTiles, previewAim, type AimSource } from '../game/HelperRange';
import { JUNCTION_WAVE } from '../game/Junction';

function prepare(type: 'copo' | 'trabuco', row = 2, col = 3) {
  const game = new GameEngine();
  game.completedTurns = 4;
  game.startNewGame(type === 'copo' ? 3 : 4);
  if (type === 'copo') game.waveSystem.prepareWaveConfig(JUNCTION_WAVE - 1);
  const helper = game.placeHelper(row, col, type)!;
  helper.attackCooldown = 0;
  const spawn = (lane: number, x: number) => {
    const enemy = game.spawnEnemy('esposa', lane);
    enemy.x = x;
    enemy.speed = 0;
    return enemy;
  };
  return { game, helper, spawn };
}

describe('Quadrado do Véio do Copo', () => {
  it.each([1, 3])('atinge a diagonal atrás dele no corredor %i, com uma poça por ataque', row => {
    const { game, helper, spawn } = prepare('copo');
    game.startWave();
    const otherSide = spawn(row === 1 ? 3 : 1, 4.5);
    const nearby = spawn(row, 2.5);
    const outside = spawn(0, 2.5);
    const behind = spawn(row, 1.5);
    game.update(1 / 60);
    expect(helper.attackCooldown).toBe(5);
    expect(game.puddles).toMatchObject([{ row, x: 2.25, slowPercent: 40 }]);
    expect(nearby.slowPercent).toBe(40);
    expect([otherSide, outside, behind].map(e => e.slowPercent)).toEqual([0, 0, 0]);
  });

  it('prioriza a própria fila mesmo com a vizinha mais perto do balcão', () => {
    const { game, spawn } = prepare('copo');
    game.startWave();
    spawn(1, 2.5);
    spawn(2, 4.5);
    game.update(1 / 60);
    expect(game.puddles).toMatchObject([{ row: 2 }]);
  });

  it('respeita o limite da casa e a esquina no corredor de destino', () => {
    const { game, helper, spawn } = prepare('copo', 1);
    game.setJunction('esquina');
    game.startWave();
    spawn(2, 4.5);
    const far = spawn(0, 5);
    game.update(1 / 60);
    expect(game.puddles).toHaveLength(0);
    expect(helper.attackCooldown).toBe(0);
    far.x = 4.99;
    game.update(1 / 60);
    expect(game.puddles).toMatchObject([{ row: 0 }]);
  });

  it.each([['forte', 72], ['duradoura', 45]] as const)(
    'mantém o dano e a lentidão da poça %s na lateral', (choice, percent) => {
      const { game, helper, spawn } = prepare('copo', 4);
      game.upgradeHelper(helper.id);
      game.upgradeHelper(helper.id, choice);
      game.startWave();
      const enemy = spawn(1, 6.5);
      const hp = enemy.hp;
      game.update(1 / 60);
      expect(enemy.hp).toBe(hp - 10);
      expect(enemy.slowPercent).toBe(percent);
    },
  );
});

describe('Área de mira no tabuleiro', () => {
  const source: AimSource = { type: 'copo', x: 3.5, row: 2, level: 1 };

  it('cresce ao redor do Copo e recorta a área nas bordas e na curva', () => {
    expect(getRangeTiles(source, null)).toHaveLength(9);
    expect(getRangeTiles({ ...source, level: 2 }, null)).toHaveLength(25);
    expect(getRangeTiles({ ...source, level: 3 }, null)).toHaveLength(35);
    expect(getRangeTiles({ ...source, x: 8.5, row: 4 }, null)).toHaveLength(4);
    const tiles = getRangeTiles(source, 'esquina');
    expect(tiles).toHaveLength(8);
    expect(tiles).toContainEqual({ row: 1, col: 4 });
    expect(tiles).not.toContainEqual({ row: 2, col: 4 });
  });

  it('abre o triângulo do Trabuco aos poucos e mostra cada opção sem alterar a torre', () => {
    const tower = { ...source, type: 'trabuco', x: 0.5, level: 2 } as const;
    const widths = (helper: AimSource) => {
      const tiles = getRangeTiles(helper, null);
      return Array.from({ length: 9 }, (_, col) => tiles.filter(t => t.col === col).length);
    };
    expect(widths(previewAim(tower, 'tiro_lateral'))).toEqual([1, 3, 5, 5, 5, 5, 5, 5, 5]);
    expect(widths(previewAim(tower, 'rajada_concentrada'))).toEqual([1, 1, 1, 1, 1, 1, 1, 1, 1]);
    expect(widths(tower)).toEqual([1, 1, 1, 3, 3, 3, 5, 5, 5]);
  });

  it('não deixa um alvo fora do triângulo interceptar o ataque lateral', () => {
    const { game, spawn } = prepare('trabuco', 2, 0);
    game.startWave();
    const outside = spawn(1, 2.5);
    game.update(1 / 60);
    expect(game.projectiles).toHaveLength(0);
    const inside = spawn(1, 3.5);
    game.update(0.25);
    game.update(0.1);
    expect(inside.hp).toBe(inside.maxHp - 15);
    expect(outside.hp).toBe(outside.maxHp);
  });

  it('mantém a faixa da Pedrada lateral e a curta distância da Cadeira', () => {
    const stone = { ...source, type: 'pedrada', level: 2 } as const;
    expect(getRangeTiles(previewAim(stone, 'pedrada_lateral'), null)).toHaveLength(18);
    expect(getRangeTiles(stone, null)).toHaveLength(6);
    expect(getRangeTiles({ ...source, type: 'cadeira' }, null)).toEqual([{ row: 2, col: 3 }, { row: 2, col: 4 }]);
  });
});
