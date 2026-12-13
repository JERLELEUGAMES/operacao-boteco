import { expect, it } from 'vitest';
import { Taproom } from '../game/Taproom';

it.each([30, 60, 120])('atende a fila inteira com colarinho baixo e alto a %i FPS', (fps) => {
  const g = new Taproom();
  g.open();
  for (let i = 0; i < 9; i++) {
    for (let k = 0; k < fps; k++) g.step(1 / fps);
    expect(g.selected).toBe(i);
    g.tap = g.order.tap;
    g.pouring = true;
    for (let k = 0; k < fps * 4 && g.glass.volume < 0.94; k++) {
      g.upright = g.glass.volume >= 0.65 && g.order.min > 0.1;
      g.step(1 / fps);
    }
    expect(g.ready).toBe(true);
    g.serve();
  }
  expect([g.status, g.served, g.points]).toEqual(['won', 9, 1620]);
});

it('trata erros de torneira, transbordamento e espera, e serve torresmo uma só vez', () => {
  const g = new Taproom();
  g.open();
  g.tap = 1;
  g.pouring = true;
  g.step(3.5);
  expect(g.ready).toBe(false);
  g.serve();
  expect(g.missed).toBe(1);
  g.pouring = true;
  g.step(4);
  expect(g.missed).toBe(2);
  const left = g.queue[0].left;
  g.petiscos();
  g.petiscos();
  expect(g.queue[0].left).toBeCloseTo(left + 6);
  for (let i = 0; i < 400; i++) g.step(0.1);
  expect(g.status).toBe('lost');
  expect(g.missed).toBe(3);
});
