import { describe, expect, it } from 'vitest';
import { Cup } from '../game/Cup';
import { Derby } from '../game/Derby';
import { aimLine, disc, distance, roll, strike } from '../game/Discs';

function settle(game: Cup | Derby) {
  game.shoot();
  for (let i = 0; i < 1800 && ['rolling', 'rival', 'goal'].includes(game.status); i++) game.step();
  expect(['rolling', 'rival', 'goal']).not.toContain(game.status);
}

describe('Mesas do salão', () => {
  it('a guia aponta a primeira colisão e o disco mais leve ganha velocidade', () => {
    const d = disc(100, 200, 29),
      b = disc(200, 200, 16),
      other = disc(300, 200, 29);
    const discs = [d, other, b];
    const prediction = aimLine(discs, d, 0);
    expect(prediction.target).toBe(b);
    expect(prediction.contact.x).toBe(155);
    strike(d, 0, 600);
    for (let i = 0; i < 12; i++) roll(discs, 0, () => false);
    expect(distance(b, d)).toBeGreaterThanOrEqual(45);
    expect(b.vx).toBeGreaterThan(600);
    expect(d.vx).toBeLessThan(600);
  });

  it('completa a copa com nove tacadas, alternando prêmios, sem mexer nas bolas', () => {
    const c = new Cup();
    const path = [
      [
        [-2.3460668461940752, 36],
        [0.30681199460998654, 67],
      ],
      [
        [0.25996145208355353, 60],
        [-1.1269734124931952, 52],
        [-3.050168057531738, 56],
      ],
      [
        [-0.5957893831621233, 40],
        [0.45793471066762836, 55],
        [-1.6657738899532093, 75],
        [2.8842914068387326, 71],
      ],
    ];
    for (const [table, shots] of path.entries()) {
      if (table > 0) {
        expect(c.status).toBe('prize');
        c.next(table === 1 ? 'extra' : 'guide');
        expect(c.guide).toBe(table === 2);
        expect(c.shots).toBe(8);
      }
      for (const [angle, power] of shots) {
        const before = c.remaining;
        c.angle = angle;
        c.power = power;
        settle(c);
        expect(c.remaining).toBe(before - 1);
      }
    }
    expect(c.status).toBe('champion');
    expect(c.fouls).toBe(0);
    expect(c.points).toBe(1200);
  });

  it('sugere uma abertura sem executar a tacada e recarrega o giz na mesa seguinte', () => {
    const c = new Cup();
    for (let i = 0; i < 3; i++) {
      if (i) {
        c.status = 'prize';
        c.next('guide');
      }
      expect(c.chalk).toBe(true);
      c.suggest();
      expect(c.status).toBe('aim');
      expect(c.chalk).toBe(false);
      settle(c);
      expect(c.remaining).toBe(i + 1);
      expect(c.fouls).toBe(0);
      c.angle = 0;
      c.suggest();
      expect(c.angle).toBe(0);
    }
  });

  it('aplica a falta da branca, reposiciona e termina quando faltam tacadas', () => {
    const c = new Cup();
    c.cue.x = 400;
    c.angle = -Math.PI / 2;
    settle(c);
    expect(c.fouls).toBe(1);
    expect(c.shots).toBe(3);
    expect(c.cue.out).toBe(false);
    c.power = 5;
    c.angle = 0;
    for (let i = 0; i < 3; i++) settle(c);
    expect(c.status).toBe('lost');
  });

  it('cair com a preta antes das coloridas encerra a final', () => {
    const c = new Cup();
    c.stage = 1;
    c.status = 'prize';
    c.next('extra');
    c.cue.x = c.discs[4].x = 400;
    c.angle = Math.PI / 2;
    settle(c);
    expect(c.status).toBe('early');
  });

  it('dá exatamente uma jogada em sequência, sem reposicionar a equipe', () => {
    const d = new Derby();
    d.extra = 'armed';
    d.power = 5;
    const x = d.player.x;
    settle(d);
    expect(d.extra).toBe('spent');
    expect(d.player.x).toBeGreaterThan(x);
    expect(d.kicks).toBe(0);
    settle(d);
    expect(d.kicks).toBe(2);
  });

  it('a Oficina responde ao gol e a Breja pode fechar no contra-ataque', () => {
    const d = new Derby();
    d.angle = -0.09;
    settle(d);
    expect([d.home, d.away, d.kicks]).toEqual([1, 0, 2]);
    expect(d.discs[0].x).toBeLessThan(400);
    d.select(1);
    d.angle -= 0.065;
    d.power = 100;
    settle(d);
    expect(d.home).toBe(2);
    expect(d.status).toBe('won');
  });

  it('a Oficina pune repetir a mesma palhetada e a partida termina', () => {
    const d = new Derby();
    for (let i = 0; i < 10 && d.status === 'aim'; i++) settle(d);
    expect(d.status).toBe('lost');
    expect(d.away).toBe(2);
  });
});
