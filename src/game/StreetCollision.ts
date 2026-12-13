import { ALLEY, ROUTES, STREET, type Route } from '../config/survivalConfig';
import type { Point } from './Survival';

export const BODY_GAP = 0.84;
export const HERO_GAP = 0.91;
const EDGE = STREET.halfWidth - 0.42;
const limit = (n: number, lo: number, hi: number) => Math.max(lo, Math.min(n, hi));

interface Street {
  route?: Route;
  hero: Point;
  enemies: Point[];
  boxes: Point[];
}

export function streetEdge(route: Route | undefined, y: number) {
  return route === 'beco' && y < ALLEY.exit ? ALLEY.halfWidth - 0.42 : EDGE;
}

function start(route?: Route) {
  return route === 'beco' ? ROUTES.beco.start - 3 : STREET.start;
}

function crateAt(street: Street, x: number, y: number) {
  return street.boxes.some(b => Math.abs(b.y - y) < 0.99 && Math.abs(b.x - x) < 1.4);
}

function overlaps(x: number, y: number, p: Point, gap: number) {
  return (x - p.x) ** 2 + (y - p.y) ** 2 < gap * gap;
}

export function canSpawn(street: Street, x: number, y: number) {
  return Math.abs(x) <= streetEdge(street.route, y) && y >= start(street.route) && y <= STREET.end &&
    !crateAt(street, x, y) && !overlaps(x, y, street.hero, HERO_GAP) &&
    !street.enemies.some(other => overlaps(x, y, other, BODY_GAP));
}

// Only commit a legal position. If a body is pinned between neighbours and a wall,
// its old position stays available. A shove propagates through at most two bodies.
export function moveBody(street: Street, body: Point, dx: number, dy: number, shove = 0, depth = 0) {
  const player = body === street.hero;
  const gap = player ? HERO_GAP : BODY_GAP;
  const edge = streetEdge(street.route, body.y);
  let x = limit(body.x + dx, -edge, edge);
  let y = limit(body.y + dy, start(street.route), STREET.end);
  if (crateAt(street, x, body.y)) x = body.x;
  if (crateAt(street, x, y) || Math.abs(x) > streetEdge(street.route, y)) y = body.y;

  // Keep the tangential part of a step so a blocked pursuer can circle around.
  for (let pass = 0; pass < 4; pass++) {
    let adjusted = false;
    for (let i = -1; i < street.enemies.length; i++) {
      const other = i < 0 ? street.hero : street.enemies[i];
      if (other === body) continue;
      const separation = i < 0 ? HERO_GAP : gap;
      if (!overlaps(x, y, other, separation)) continue;
      const distance = Math.hypot(other.x - x, other.y - y);
      const nx = distance ? (other.x - x) / distance : 1;
      const ny = distance ? (other.y - y) / distance : 0;
      if (!pass && i >= 0 && shove > 0 && depth < 2) {
        const force = (separation - distance) * shove;
        moveBody(street, other, nx * force, ny * force, shove * 0.75, depth + 1);
      }
      x = limit(other.x - nx * (separation + 0.0001), -edge, edge);
      y = limit(other.y - ny * (separation + 0.0001), start(street.route), STREET.end);
      adjusted = true;
    }
    if (!adjusted) {
      if (!pass || (!crateAt(street, x, y) && Math.abs(x) <= streetEdge(street.route, y))) {
        body.x = x;
        body.y = y;
      }
      return;
    }
  }
}
