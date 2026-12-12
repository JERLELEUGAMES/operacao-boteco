export const POCKETS = [
  [14, 14],
  [160, 12],
  [306, 14],
  [14, 176],
  [160, 178],
  [306, 176],
];

export const FOUL_SECONDS = 3;

export class SinucaTable {
  readonly balls = [
    { x: 75, y: 95, vx: 0, vy: 0, color: '#f8fafc', isCue: true, sunk: false },
    { x: 215, y: 65, vx: 0, vy: 0, color: '#facc15', isCue: false, sunk: false },
    { x: 245, y: 95, vx: 0, vy: 0, color: '#ef4444', isCue: false, sunk: false },
    { x: 215, y: 125, vx: 0, vy: 0, color: '#3b82f6', isCue: false, sunk: false },
  ];
  potted = 0;
  foulNotice = 0;
  aimX = 220;
  aimY = 95;

  get moving() {
    return this.balls.some(b => !b.sunk && (b.vx !== 0 || b.vy !== 0));
  }

  shoot() {
    if (this.moving || this.potted === 3) return;
    const cue = this.balls[0];
    const dx = this.aimX - cue.x;
    const dy = this.aimY - cue.y;
    const len = Math.hypot(dx, dy);
    if (len < 1) return;
    cue.vx = (dx / len) * 9.5;
    cue.vy = (dy / len) * 9.5;
  }

  // Fixed 1/60 s step. Keep the cue off the table until the shot has settled.
  step(): boolean {
    let scratched = false;
    this.foulNotice = Math.max(0, this.foulNotice - 1 / 60);
    for (const b of this.balls) {
      if (b.sunk) continue;
      b.x += b.vx;
      b.y += b.vy;
      b.vx *= 0.975;
      b.vy *= 0.975;
      if (Math.hypot(b.vx, b.vy) < 0.08) {
        b.vx = 0;
        b.vy = 0;
      }
      if (b.x < 18) {
        b.x = 18;
        b.vx = Math.abs(b.vx) * 0.85;
      } else if (b.x > 302) {
        b.x = 302;
        b.vx = -Math.abs(b.vx) * 0.85;
      }
      if (b.y < 18) {
        b.y = 18;
        b.vy = Math.abs(b.vy) * 0.85;
      } else if (b.y > 172) {
        b.y = 172;
        b.vy = -Math.abs(b.vy) * 0.85;
      }

      for (const [px, py] of POCKETS) {
        if (Math.hypot(b.x - px, b.y - py) < 15) {
          b.sunk = true;
          b.vx = b.vy = 0;
          if (b.isCue) {
            this.foulNotice = 1.6;
            scratched = true;
          } else {
            this.potted++;
          }
          break;
        }
      }
    }

    // Colisões entre bolas
    for (let i = 0; i < this.balls.length; i++) {
      for (let j = i + 1; j < this.balls.length; j++) {
        const a = this.balls[i];
        const b = this.balls[j];
        if (a.sunk || b.sunk) continue;
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const dist = Math.hypot(dx, dy);
        if (dist > 0 && dist < 20) {
          const nx = dx / dist;
          const ny = dy / dist;
          const overlap = 20 - dist;
          a.x -= nx * overlap * 0.5;
          a.y -= ny * overlap * 0.5;
          b.x += nx * overlap * 0.5;
          b.y += ny * overlap * 0.5;

          const dvx = a.vx - b.vx;
          const dvy = a.vy - b.vy;
          const dot = dvx * nx + dvy * ny;
          if (dot > 0) {
            a.vx -= dot * nx;
            a.vy -= dot * ny;
            b.vx += dot * nx;
            b.vy += dot * ny;
          }
        }
      }
    }

    const cue = this.balls[0];
    if (cue.sunk && !this.moving) {
      // Four non-overlapping spots guarantee room among at most three colors.
      cue.x = [75, 120, 165, 210].find(x =>
        this.balls.every(b => b.sunk || Math.hypot(b.x - x, b.y - 95) >= 20)
      )!;
      cue.y = 95;
      cue.sunk = false;
    }
    return scratched;
  }
}
