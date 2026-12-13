import { describe, expect, it } from 'vitest';
import { Parking, row, col } from '../game/Parking';
import { EXIT, LAST_ROUND } from '../config/parking';

describe('Libera o Kadett', () => {
  it('exige um caminho livre, não vira a esquina da grade e desfaz movimento e ataque', () => {
    const p = new Parking();
    const original = structuredClone(p.state);
    for (const n of p.steps(1)) expect(Math.abs(col(n)) + Math.abs(row(n) - 1)).toBeLessThanOrEqual(3);
    for (const n of [2, 3, 7, 8, 11, 16, 17, 25]) expect(p.move(1, n)).toBe(false);
    expect(p.move(1, 10)).toBe(true);
    expect(p.move(1, 9)).toBe(false);
    expect(p.attack(1, 11)).toBe(true);
    expect(p.forecast().orders.find((o) => o.from === 11)?.to).toBe(11);
    expect(p.attack(1, 11)).toBe(false);
    p.undo();
    p.undo();
    expect(p.state).toEqual(original);
  });

  it('resolve tíquetes, empurrão, poça e rajada numa fuga completa', () => {
    const p = new Parking();
    const round = (...moves: [id: number, dest: number | null, attack?: number][]) => {
      for (const [partner, dest, enemy] of moves) {
        if (dest !== null) expect(p.move(partner, dest)).toBe(true);
        if (enemy !== undefined) expect(p.attack(partner, enemy)).toBe(true);
      }
      const { after } = p.forecast();
      p.endRound();
      expect(p.state.car).toBe(after.car);
      expect(p.state.hull).toBe(after.hull);
      expect(p.history).toHaveLength(0);
    };
    round([0, 18, 19], [1, 10, 11], [2, 17, 20]);
    round([1, null, 11], [0, 19, 20], [2, null, 20]);
    round([1, 3], [0, null, 20], [2, 17, 21]);
    round([1, 20, 29], [0, 12], [2, 34]);
    round([2, 37, 29], [1, 28, 21], [0, 19]);
    round([2, 38, 22], [1, 29, 21]);
    round([2, 22, 21], [1, 30, 21]);
    round([2, null, 21], [1, null, 23]);
    round([2, 14, 15], [1, 22, 23]);
    round([2, null, 15], [1, 30, 23]);
    expect(p.state.tickets).toEqual([3, 38]);
    expect(p.state.car).toBe(EXIT);
    expect(p.result).toBe('escape');
    expect(p.move(0, 18)).toBe(false);
  });

  it('permite interceptar, mas ficar parado custa a lataria', () => {
    const p = new Parking();
    for (let i = 0; i < LAST_ROUND; i++) p.endRound();
    expect(p.result).toBe('wreck');
    expect(p.state.hull).toBe(0);
  });

  it('fecha o portão no limite se faltar um tíquete', () => {
    const p = new Parking();
    p.state.car = EXIT - 1;
    p.state.rivals = [];
    p.state.tickets = [3];
    p.state.round = LAST_ROUND;
    p.endRound();
    expect(p.state.car).toBe(EXIT - 1);
    expect(p.result).toBe('timeout');
  });
});
