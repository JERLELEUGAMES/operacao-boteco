import { describe, expect, it } from 'vitest';
import { Paulista } from '../game/Paulista';
import { PERIODS } from '../config/paulista';

function play(flag: boolean, dt: number) {
  const m = new Paulista();
  const g = m.engine;
  for (const rows of [
    [0, 2, 4, 2, 0, 4],
    [1, 3, 1, 3],
    [4, 0, 2, 0, 4],
  ]) {
    if (m.phase === 'break') m.bonus('cash');
    for (const r of rows) {
      const col = g.helpers.filter((h) => h.row === r).length;
      if (g.gorjetas >= 100) expect(g.placeHelper(r, col, 'garrafa')).not.toBeNull();
    }
    m.start();
    for (let i = 0; i < 12000 && m.phase === 'playing'; i++) {
      if (m.penalty && flag) m.cheer(m.penalty.row);
      m.step(dt);
    }
    if (m.phase === 'lost') break;
  }
  return m;
}

describe('Final do Paulista', () => {
  it.each([1 / 120, 1 / 60])('segura três períodos e seis cobranças a cada passo de %f', (dt) => {
    const m = play(true, dt);
    expect(m.phase).toBe('won');
    expect(m.saves).toBe(6);
    expect(m.engine.totalDefeated).toBe(PERIODS.flatMap((p) => p.line).length);
    expect(m.engine.lives).toBe(3);
  });

  it('não basta montar a mesma defesa e esquecer a bandeira', () => {
    const m = play(false, 1 / 120);
    expect(m.phase).toBe('lost');
    expect(m.engine.lives).toBe(0);
  });

  it('limita a troca em combate e entrega só um reforço no intervalo', () => {
    const m = new Paulista();
    const g = m.engine;
    m.start();
    expect(m.phase).toBe('prep');
    for (const r of [0, 2, 4]) g.placeHelper(r, 0, 'trabuco');
    m.start();
    m.cheer(0);
    m.cheer(1);
    expect(m.flag).toBe(0);
    for (let i = 0; i < 6000 && m.phase === 'playing'; i++) m.step(1 / 120);
    expect(m.phase).toBe('break');
    const money = g.gorjetas,
      lives = g.lives;
    g.helpers[0].hp = 1;
    m.bonus('repair');
    m.bonus('cash');
    expect(g.helpers[0].hp).toBe(g.helpers[0].maxHp);
    expect(g.lives).toBe(lives + 1);
    expect(g.gorjetas).toBe(money + 75);
  });
});
