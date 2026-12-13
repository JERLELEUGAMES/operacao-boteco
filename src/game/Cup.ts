import { CUP_TABLES, HOLES, POOL_RADIUS } from '../config/cup';
import { aimLine, direction, disc, distance, moving, roll, strike } from './Discs';

const FRICTION = 370;
const BASE_SPEED = 120;
const POWER_STEP = 9;
function rack(stage: number) {
  return CUP_TABLES[stage].balls.map(([x, y]) => disc(x, y, POOL_RADIUS));
}

export class Cup {
  stage = 0;
  shots: number = CUP_TABLES[0].shots;
  discs = rack(0);
  angle = direction(this.discs[0], this.discs[1]);
  power = 65;
  points = 0;
  fouls = 0;
  guide = false;
  chalk = true;
  status: 'aim' | 'rolling' | 'prize' | 'early' | 'lost' | 'champion' = 'aim';
  message = 'Encaçape as duas coloridas.';
  private early = false;
  private pocketed = 0;

  get cue() {
    return this.discs[0];
  }
  get remaining() {
    return this.discs.filter((d, i) => i && !d.out).length;
  }
  get preview() {
    return aimLine(this.discs, this.cue, this.angle);
  }

  // Aim for the center of the cue ball at contact, not for the center of
  // the color. Favor a straight cut with short, unobstructed paths.
  suggest() {
    if (!this.chalk || this.status !== 'aim') return;
    let best = -Infinity;
    for (const [i, ball] of this.discs.entries()) {
      if (ball.out || !i || (i === 4 && this.remaining > 1)) continue;
      for (const [x, y] of HOLES) {
        const hole = { x, y };
        const path = distance(ball, hole);
        const ghost = {
          x: ball.x + ((ball.x - x) / path) * POOL_RADIUS * 2,
          y: ball.y + ((ball.y - y) / path) * POOL_RADIUS * 2,
        };
        const angle = direction(this.cue, ghost);
        const cut = Math.cos(direction(ball, hole) - angle);
        if (cut < 0.45 || aimLine(this.discs, this.cue, angle).target !== ball) continue;
        const obstacle = aimLine(this.discs, ball, direction(ball, hole));
        if (obstacle.target && distance(obstacle.contact, hole) > 29) continue;
        const approach = distance(this.cue, ghost);
        const score = 600 * cut - 0.4 * approach - 0.45 * path;
        if (score <= best) continue;
        // v² = 2ad. Allow some energy loss in the collision and room to roll in.
        const speed = Math.sqrt(2 * FRICTION * (approach + (path + 55) / (0.94 * cut ** 2)));
        if (speed > BASE_SPEED + 100 * POWER_STEP) continue;
        this.angle = angle;
        this.power = Math.max(5, Math.ceil((speed - BASE_SPEED) / POWER_STEP));
        best = score;
      }
    }
    this.chalk = !Number.isFinite(best);
    this.message = this.chalk
      ? 'Sem linha direta. Tente outra posição.'
      : 'Seu Zé sugeriu mira e força. Ajuste se quiser.';
  }

  shoot() {
    if (this.status !== 'aim') return;
    this.shots--;
    this.pocketed = 0;
    this.status = 'rolling';
    this.message = 'Valendo…';
    strike(this.cue, this.angle, BASE_SPEED + this.power * POWER_STEP);
  }

  step() {
    if (this.status !== 'rolling') return 0;
    const impact = roll(this.discs, FRICTION, (d) => {
      if (!HOLES.some(([x, y]) => Math.hypot(x - d.x, y - d.y) < 29)) return false;
      if (d === this.discs[4] && this.remaining > 1) this.early = true;
      if (d !== this.cue) this.pocketed++;
      return true;
    });
    if (!this.discs.some(moving)) this.settle();
    return impact;
  }

  private settle() {
    const scratched = this.cue.out;
    if (scratched) {
      this.fouls++;
      this.shots = Math.max(0, this.shots - 1);
      const spots = [180, 260, 340, 420, 500].map((x) => disc(x, 220, POOL_RADIUS));
      this.discs[0] = spots.find((p) => this.discs.every((d) => d.out || distance(d, p) >= POOL_RADIUS * 2))!;
    }
    this.points += this.pocketed * 100;
    if (this.early) this.status = 'early';
    else if (!this.remaining) {
      this.points += this.shots * 25;
      this.status = scratched ? 'lost' : this.stage === 2 ? 'champion' : 'prize';
    } else if (!this.shots) this.status = 'lost';
    else this.status = 'aim';
    this.message = scratched
      ? 'Branca na caçapa! Uma tacada a menos.'
      : this.pocketed
        ? 'Boa! +' + this.pocketed * 100 + ' pontos.'
        : 'Acerte a colorida na direção da caçapa.';
  }

  next(reward: 'guide' | 'extra') {
    if (this.status !== 'prize') return;
    this.stage++;
    this.chalk = true;
    this.guide = reward === 'guide';
    this.shots = CUP_TABLES[this.stage].shots + (this.guide ? 0 : 2);
    this.discs = rack(this.stage);
    this.angle = direction(this.cue, this.discs[1]);
    this.message = this.stage === 2 ? 'Deixe a preta por último!' : 'Limpe a mesa para chegar à final.';
    this.status = 'aim';
  }
}
