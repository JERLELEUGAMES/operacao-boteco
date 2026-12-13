import { WEAPONS } from '../config/survivalConfig';
import type { Point, Survival } from './Survival';

export const FIRE_RADIUS = 1.65;

// Use the same footprint for the floor guide, target selection and impact.
export function aimStrike(game: Survival) {
  const { hero, aim, reach, weapon } = game;
  const line = weapon === 'taco';
  const width = WEAPONS[weapon].width;
  const along = (p: Point) => (p.x - hero.x) * aim.x + (p.y - hero.y) * aim.y;
  const across = (p: Point) => Math.abs((p.x - hero.x) * aim.y - (p.y - hero.y) * aim.x);
  const inLine = (p: Point, extra = 0) => along(p) >= 0 && along(p) <= reach + extra && across(p) <= width + extra;
  const targets = game.enemies.filter(e => e.hp > 0 && inLine(e));
  const boxes = game.boxes.filter(b => inLine(b, 0.6));
  const length = line ? reach : Math.min(reach, ...targets.map(along), ...boxes.map(along));
  const end = { x: hero.x + aim.x * length, y: hero.y + aim.y * length };
  const radius = weapon === 'fogo' ? FIRE_RADIUS : 1.9;
  const near = (p: Point, extra = 0) =>
    along(p) >= 0 && Math.hypot(p.x - end.x, p.y - end.y) <= radius + extra;
  return {
    end, length, radius,
    foes: line ? targets : game.enemies.filter(e => e.hp > 0 && near(e)),
    crates: line ? boxes : game.boxes.filter(b => near(b, 0.65)),
    hit: targets.length + boxes.length > 0,
  };
}
