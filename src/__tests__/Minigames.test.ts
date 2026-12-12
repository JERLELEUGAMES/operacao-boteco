import { describe, expect, it } from 'vitest';
import { DEFENSES, drawDefenses, footballOutcome, getFootballShot, MAX_PULL } from '../game/Football';
import { INITIAL_CHOPE, CHOPE_MARK, CHOPE_ORDERS, chopeOrder, serveChope, stepChope } from '../game/Chope';

describe('Futebol de botão', () => {
  it('distingue força insuficiente, erro, corte e defesa', () => {
    const defense = DEFENSES[0];
    expect(getFootballShot({ x: 9, y: 0 }, defense)).toBeNull();
    expect(getFootballShot({ x: 23, y: 0 }, defense)?.result).toBe('short');
    expect(getFootballShot({ x: 52, y: 32 }, defense)?.result).toBe('miss');
    expect(getFootballShot({ x: 56, y: 0 }, defense)?.result).toBe('save');
    expect(getFootballShot({ x: 56, y: 10 }, defense)?.result).toBe('block');
  });

  it('oferece cada setor uma vez e aceita a mira do teclado nos três', () => {
    expect(new Set(drawDefenses())).toEqual(new Set(DEFENSES));
    for (const [i, defense] of DEFENSES.entries()) {
      const angle = (i - 1) * .16;
      const push = { x: Math.cos(angle) * .85 * MAX_PULL, y: Math.sin(angle) * .85 * MAX_PULL };
      expect(getFootballShot(push, defense)?.result).toBe('goal');
    }
  });

  it('repetir a direção nunca basta para vencer, mesmo com força máxima', () => {
    for (let step = -500; step <= 500; step++) {
      const push = { x: Math.cos(step / 1000) * MAX_PULL, y: Math.sin(step / 1000) * MAX_PULL };
      const goals = DEFENSES.filter(defense => getFootballShot(push, defense)?.result === 'goal');
      expect(goals.length).toBeLessThan(2);
    }
  });

  it('encerra após dois gols ou dois erros', () => {
    expect(footballOutcome(1, 0)).toBeNull();
    expect(footballOutcome(1, 1)).toBeNull();
    expect(footballOutcome(2, 0)).toBe(false);
    expect(footballOutcome(2, 2)).toBe(true);
    expect(footballOutcome(2, 1)).toBeNull();
    expect(footballOutcome(3, 1)).toBe(false);
    expect(footballOutcome(3, 2)).toBe(true);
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
