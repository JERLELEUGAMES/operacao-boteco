export type Point = { x: number; y: number };
export type Disc = Point & { radius: number; vx: number; vy: number; out: boolean };
export const TABLE_W = 800;
export const TABLE_H = 440;
export const FRAME = 1 / 120;
export function disc(x: number, y: number, radius: number): Disc {
  return { x, y, radius, vx: 0, vy: 0, out: false };
}
export const distance = (a: Point, b: Point) => Math.hypot(b.y - a.y, b.x - a.x);
export const direction = (a: Point, b: Point) => Math.atan2(b.y - a.y, b.x - a.x);
export const moving = (d: Disc) => !d.out && (d.vx !== 0 || d.vy !== 0);
export function strike(d: Disc, angle: number, speed: number) {
  d.vx = Math.cos(angle) * speed;
  d.vy = Math.sin(angle) * speed;
}

export function aimLine(discs: Disc[], start: Disc, angle: number) {
  const ux = Math.cos(angle),
    uy = Math.sin(angle);
  const edge = (p: number, size: number, speed: number) =>
    Math.abs(speed) < 1e-8 ? Infinity : ((speed > 0 ? size - start.radius : start.radius) - p) / speed;
  let length = Math.min(edge(start.x, TABLE_W, ux), edge(start.y, TABLE_H, uy));
  let target: Disc | undefined;
  for (const d of discs) {
    if (d === start || d.out) continue;
    const x = d.x - start.x,
      y = d.y - start.y;
    const along = x * ux + y * uy;
    const offset = x * uy - y * ux;
    const chord = (d.radius + start.radius) ** 2 - offset ** 2;
    if (along <= 0 || chord < 0) continue;
    const hit = Math.max(0, along - Math.sqrt(chord));
    if (hit < length) {
      length = hit;
      target = d;
    }
  }
  const contact = { x: start.x + ux * length, y: start.y + uy * length };
  return { contact, target, angle: target ? direction(contact, target) : angle };
}

// One fixed physics step. At full power a piece travels less than one radius.
// Mass follows disk area, so a light football responds differently from a cue ball.
export function roll(discs: Disc[], friction: number, sink: (d: Disc) => boolean) {
  let impact = 0;
  for (const d of discs) {
    if (!moving(d)) continue;
    d.x += d.vx * FRAME;
    d.y += d.vy * FRAME;
    if (sink(d)) {
      d.out = true;
      d.vx = d.vy = 0;
      continue;
    }
    const speed = Math.hypot(d.vx, d.vy);
    const factor = Math.max(0, 1 - (friction * FRAME) / speed);
    d.vx *= factor;
    d.vy *= factor;
  }
  // Settle simultaneous contacts near a rail without adding energy.
  for (let pass = 0; pass < 3; pass++) {
    for (let i = 0; i < discs.length; i++) {
      const a = discs[i];
      if (a.out) continue;
      for (let j = i + 1; j < discs.length; j++) {
        const b = discs[j];
        if (b.out) continue;
        const dx = b.x - a.x,
          dy = b.y - a.y,
          reach = a.radius + b.radius;
        if (dx * dx + dy * dy >= reach * reach) continue;
        const dist = Math.hypot(dx, dy);
        const nx = dist ? dx / dist : 1,
          ny = dist ? dy / dist : 0;
        const w = b.radius ** 2 / (a.radius ** 2 + b.radius ** 2);
        const overlap = reach - dist;
        a.x -= nx * overlap * w;
        a.y -= ny * overlap * w;
        b.x += nx * overlap * (1 - w);
        b.y += ny * overlap * (1 - w);
        const approach = (a.vx - b.vx) * nx + (a.vy - b.vy) * ny;
        if (approach <= 0) continue;
        impact = Math.max(impact, approach);
        const impulse = approach * 1.94;
        a.vx -= impulse * nx * w;
        a.vy -= impulse * ny * w;
        b.vx += impulse * nx * (1 - w);
        b.vy += impulse * ny * (1 - w);
      }
    }
    for (const d of discs) {
      if (d.out) continue;
      if (d.x < d.radius || d.x > TABLE_W - d.radius) {
        d.x = Math.max(d.radius, Math.min(d.x, TABLE_W - d.radius));
        d.vx = Math.abs(d.vx) * (d.x === d.radius ? 0.82 : -0.82);
      }
      if (d.y < d.radius || d.y > TABLE_H - d.radius) {
        d.y = Math.max(d.radius, Math.min(d.y, TABLE_H - d.radius));
        d.vy = Math.abs(d.vy) * (d.y === d.radius ? 0.82 : -0.82);
      }
    }
  }
  return impact;
}
