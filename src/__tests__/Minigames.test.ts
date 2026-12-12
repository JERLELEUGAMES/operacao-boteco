import { describe, expect, it } from 'vitest';
import { getKeeperPosition, getFootballShot, FOOTBALL_ATTEMPTS } from '../game/Football';
import { INITIAL_CHOPE, CHOPE_MARK, CHOPE_ORDERS, chopeOrder, serveChope, stepChope } from '../game/Chope';

describe('Futebol de botão', () => {
  it('requires enough force to reach the goal and a direction that hits the ball', () => {
    expect(getFootballShot({ x: 9, y: 0 }, 1)).toBeNull();
    expect(getFootballShot({ x: 23, y: 0 }, 1)?.result).toBe('short');
    expect(getFootballShot({ x: 52, y: 32 }, 1)?.result).toBe('miss');
  });

  it('can score when aimed away from the keeper, who moves between all three shots', () => {
    expect(FOOTBALL_ATTEMPTS).toBe(3);
    expect(new Set([0, 1, 2].map(getKeeperPosition)).size).toBe(FOOTBALL_ATTEMPTS);
    expect(getFootballShot({ x: 56, y: 0 }, 0)?.result).toBe('save');
    expect(getFootballShot({ x: 56, y: 10 }, 0)?.result).toBe('goal');
    expect(getFootballShot({ x: 56, y: 0 }, 1)?.result).toBe('goal');
  });
});

describe('Tirar Chope', () => {
  const [low, high] = CHOPE_ORDERS;
  it('alterna pedidos mesmo quando a onda 15 pula o intervalo', () => {
    expect([3, 6, 9, 12, 18, 21, 24, 27].map(chopeOrder)).toEqual([low, high, low, high, low, high, low, high]);
  });

  it.each([30, 60, 120])('exige gestos diferentes para o mesmo volume a %i FPS', fps => {
    function pour(until: number, end: number) {
      let state = INITIAL_CHOPE;
      for (let frame = 0; frame < Math.round(fps * end); frame++) {
        state = stepChope(state, frame < Math.round(fps * until) ? 0 : 1, 1 / fps);
      }
      return state;
    }
    const little = pour(4.4, 4.7);
    const tall = pour(3.2, 4.7);
    expect(little.foam).toBeCloseTo(.08);
    expect(tall.foam).toBeCloseTo(.212);
    expect(serveChope(little, low).result).toBe('ready');
    expect(serveChope(little, high).result).toBe('tooLittle');
    expect(serveChope(tall, high).result).toBe('ready');
    expect(serveChope(tall, low).result).toBe('tooMuch');
    expect(serveChope(pour(4.7, 4.7), low).result).toBe('tooLittle');
    expect(serveChope(pour(0, 4.7), high).result).toBe('tooMuch');

    // Regressão #75. Acumular exatamente até a marca não pode mudar o resultado.
    expect(serveChope(pour(4.1, 4.5), low).result).toBe('ready');
    expect(serveChope({ ...little, volume: CHOPE_MARK - .00001 }, low).result).toBe('short');
    expect(serveChope(pour(4.4, 5), low).result).toBe('spill');
    for (const foam of [low.min, low.max]) {
      const won = serveChope({ ...little, foam }, low);
      expect(won.result).toBe('ready');
      expect(stepChope(won, 1, 4)).toBe(won);
    }
  });
});
