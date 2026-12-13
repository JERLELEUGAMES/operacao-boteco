import { expect, it } from 'vitest';
import { STREET, type Power } from '../config/survivalConfig';
import { Survival } from '../game/Survival';

const plans: Power[][] = [
  ['faro', 'troco', 'lanche', 'lata'],
  ['mao', 'roda', 'lata'],
  ['gelo', 'mordida', 'roda'],
  ['faro', 'mordida', 'lata'],
];

function cross(seed: number, plan: Power[]) {
  const game = new Survival();
  game.start();
  // Reuse the same changes of direction, helper and post across all loadouts.
  let n = seed * 10501;
  let xGoal = 0;
  let thinking = 0;
  let walking = 0;
  for (let tick = 0; tick < 180 * 30; tick++) {
    if (game.phase === 'upgrade') {
      // Give the player 2.5 real seconds to read each offer without steering.
      if (thinking++ < 75) {
        game.update(1 / 30, { x: 0, y: 0 });
        continue;
      }
      thinking = 0;
      game.choose(plan.find(power => game.choices.includes(power)) ?? game.choices[0]);
    }
    if (game.phase === 'deploy') game.deploy(seed % 2 ? 'pedrada' : 'copo', seed % 3);
    if (walking++ % 80 === 0) {
      n = n * 16807 % 2147483647;
      xGoal = 8 * n / 2147483647 - 4;
    }
    const { x, y } = game.hero;
    // Follow the objective arrow once the stop comes into view.
    game.update(1 / 30, y >= STREET.stop.y - 5 ? {
      x: STREET.stop.x + Math.sin(game.elapsed * 1.3) - x,
      y: STREET.stop.y + Math.cos(game.elapsed * 1.3) - y,
    } : { x: Math.max(-0.7, Math.min(0.7, xGoal - x)), y: 1 });
    if (game.phase === 'won' || game.phase === 'lost') break;
  }
  return game;
}

const report = import.meta.env.VITE_SIMULACAO === '1';
for (const plan of plans) {
  it('testa a travessia priorizando ' + plan.join(' + '), () => {
    const runs = Array.from({ length: report ? 100 : 6 }, (_, i) => cross(i + 1, plan));
    const wins = runs.filter(game => game.phase === 'won');
    const arrived = runs.filter(game => game.decided);
    expect(runs.every(game => game.phase === 'won' || game.phase === 'lost')).toBe(true);
    expect(wins.length).toBeGreaterThan(0);
    expect(wins.some(game => game.combos.length > 0)).toBe(true);
    if (report) {
      const level = wins.reduce((sum, game) => sum + game.level, 0) / wins.length;
      console.log(plan.join(' + '), {
        partidas: runs.length, ponto: arrived.length, vitorias: wins.length, nivelMedioNaVitoria: level,
        combosPorVitoria: wins.reduce((sum, game) => sum + game.combos.length, 0) / wins.length,
        vidaPorVitoria: wins.reduce((sum, game) => sum + game.hero.hp, 0) / wins.length,
      });
    }
  }, 30000);
}
