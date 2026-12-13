import { expect, it } from 'vitest';
import { ORDER_IDS, ORDERS, OrderAttempt, unlockedOrders } from '../game/Orders';

it('libera uma comanda a cada torre conquistada', () => {
  for (let turn = 0; turn <= 6; turn++) expect(unlockedOrders(turn)).toEqual(ORDER_IDS.slice(0, turn));
});

it.each(ORDER_IDS)('a comanda de %s tem posições que vencem e outras que perdem', id => {
  const solutions: number[] = [];
  for (let col = 0; col < 9; col++) {
    if (ORDERS[id].anchors.some(h => h.col === col)) {
      expect(() => new OrderAttempt(id, col)).toThrow();
      continue;
    }
    const attempt = new OrderAttempt(id, col);
    for (let frame = 0; frame < 800 && !attempt.result; frame++) attempt.update(0.05);
    expect(attempt.result).not.toBeNull();
    if (attempt.result === 'won') solutions.push(col + 1);
  }
  if (id === 'copo') expect(solutions).toEqual([4, 5]);
  if (id === 'trabuco') expect(solutions).toEqual([1, 2, 3, 4]);
  expect(solutions.length).toBeGreaterThan(0);
  expect(solutions.length).toBeLessThan(9 - ORDERS[id].anchors.length);
});
