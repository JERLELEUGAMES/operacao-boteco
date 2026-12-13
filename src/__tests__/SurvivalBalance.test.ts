import { expect, it } from 'vitest';
import { STREET, type Power, type Route } from '../config/survivalConfig';
import { Survival } from '../game/Survival';

const plans: Power[][] = [
  ['faro', 'troco', 'lanche', 'lata'],
  ['mao', 'roda', 'lata'],
  ['gelo', 'mordida', 'roda'],
  ['faro', 'mordida', 'lata'],
];

function cross(seed: number, plan: Power[], pace: number, holdStill: boolean, route: Route) {
  const game = new Survival(route);
  game.start();
  // Reuse the same changes of direction, helper and post across all loadouts.
  let n = seed * 10501;
  let xGoal = 0;
  let thinking = 0;
  let walking = 0;
  let arrival = 0;
  for (let tick = 0; tick < 240 * 30; tick++) {
    if (game.phase === 'upgrade') {
      // Give the player 2.5 real seconds to read each offer without steering.
      if (thinking++ < 75) {
        game.update(1 / 30, { x: 0, y: 0 });
        continue;
      }
      thinking = 0;
      game.choose(plan.find(power => game.choices.includes(power)) ?? game.choices[0]);
    }
    if (game.phase === 'deploy') {
      arrival = game.level;
      game.deploy(seed % 2 ? 'pedrada' : 'copo', seed % 3);
    }
    if (walking++ % (80 / pace) === 0) {
      n = n * 16807 % 2147483647;
      xGoal = 8 * n / 2147483647 - 4;
    }
    const { x, y } = game.hero;
    // Follow the objective arrow once the stop comes into view.
    if (holdStill && game.decided) {
      game.update(1 / 30, { x: 0, y: 0 });
    } else if (game.finale) {
      const goal = game.boss ?? game.destination;
      game.update(1 / 30, { x: goal.x - x, y: goal.y - y });
    } else if (y >= STREET.stop.y - 5) {
      game.update(1 / 30, {
        x: STREET.stop.x + Math.sin(game.elapsed * 1.3) - x,
        y: STREET.stop.y + Math.cos(game.elapsed * 1.3) - y,
      });
    } else {
      game.update(1 / 30, { x: pace * Math.max(-0.7, Math.min(0.7, xGoal - x)), y: pace });
    }
    if (game.phase === 'won' || game.phase === 'lost') break;
  }
  return { game, arrival };
}

it('atravessar em mais de dez minutos ainda deixa evoluções para a defesa', () => {
  const game = new Survival();
  game.start();
  const plan = plans[3]; // The pack collects coins even at walking speed.
  for (let tick = 0; tick < 720 * 30 && game.active; tick++) {
    if (game.phase === 'upgrade') {
      game.update(2.5, { x: 0, y: 0 });
      game.choose(plan.find(id => game.choices.includes(id)) ?? game.choices[0]);
    }
    game.update(1 / 30, { x: 0, y: 0.025 });
  }
  expect(game.phase).toBe('deploy');
  expect(game.elapsed).toBeGreaterThan(600);
  expect(game.level).toBeLessThanOrEqual(10);
  expect(game.maxed).toBe(false);
});

const report = import.meta.env.VITE_SIMULACAO === '1';
const routes: { name: string; pace: number; holdStill: boolean; route: Route }[] = [
  { name: 'avanço direto', pace: 1, holdStill: false, route: 'rua' },
  { name: 'avanço lento', pace: 0.25, holdStill: false, route: 'rua' },
  { name: 'beco', pace: 1, holdStill: false, route: 'beco' },
];
routes.push({ name: 'parado no ponto', pace: 1, holdStill: true, route: 'rua' });

for (const plan of plans) {
  it.each(routes)('$name com ' + plan.join(' + '), ({ name, pace, holdStill, route }) => {
    const results = Array.from({ length: report ? 100 : 6 }, (_, i) => cross(i + 1, plan, pace, holdStill, route));
    const runs = results.map(r => r.game);
    const wins = runs.filter(game => game.phase === 'won');
    const arrived = results.filter(r => r.arrival);
    expect(runs.every(game => game.phase === 'won' || game.phase === 'lost')).toBe(true);
    // At most 79 coins before the stop, even with both Fiados and their collectors.
    expect(arrived.every(r => r.arrival <= 10)).toBe(true);
    if (holdStill) expect(wins).toHaveLength(0);
    else {
      expect(wins.length).toBeGreaterThan(0);
      expect(wins.some(game => game.combos.length > 0)).toBe(true);
    }
    if (report) {
      const mean = (values: number[]) => values.length ? values.reduce((a, b) => a + b) / values.length : null;
      console.log(plan.join(' + '), {
        trajeto: name, partidas: runs.length, ponto: arrived.length, vitorias: wins.length,
        chefeVencido: runs.filter(g => g.bossDefeated).length,
        sinal: runs.filter(g => g.signalled).length,
        nivelAoChegar: mean(arrived.map(r => r.arrival)),
        nivelMedioNaVitoria: mean(wins.map(game => game.level)),
        combosPorVitoria: mean(wins.map(game => game.combos.length)),
        vidaPorVitoria: mean(wins.map(game => game.hero.hp)),
      });
    }
  }, 30000);
}
