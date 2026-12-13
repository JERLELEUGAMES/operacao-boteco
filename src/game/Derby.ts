import { DERBY_ROUNDS, GOAL_OPENING, KICKOFF, OPPOSITION, TARGET_GOALS, TEAM_SIZE } from '../config/derby';
import { aimLine, direction, disc, FRAME, moving, roll, strike, TABLE_H, TABLE_W, type Disc } from './Discs';

function formation(home: boolean) {
  const lineup = (attack: boolean, away: boolean) =>
    (attack ? KICKOFF : OPPOSITION).map(([x, y]) => disc(away ? TABLE_W - x : x, y, 29));
  const players = lineup(home, false);
  // On an Oficina kickoff, press the middle to cut off the automatic equalizer.
  if (!home) players[TEAM_SIZE - 1] = disc(305, TABLE_H / 2, 29);
  return [disc(TABLE_W / 2, TABLE_H / 2, 16), ...players, ...lineup(!home, true)];
}

function play(discs: Disc[]) {
  return roll(
    discs,
    630,
    (d) =>
      d === discs[0] &&
      Math.abs(d.y - TABLE_H / 2) <= GOAL_OPENING - d.radius &&
      (d.x < d.radius || d.x > TABLE_W - d.radius),
  );
}

// Try contact angles on both sides of the ball with the actual match physics.
// Prioritize scoring, then territory. The rival has no extra turn.
export function chooseKick(discs: Disc[]) {
  let best = { value: -Infinity, id: 5, angle: 0, speed: 0 };
  for (let id = TEAM_SIZE + 1; id < discs.length; id++) {
    const player = discs[id],
      ball = discs[0];
    const arc = Math.asin(
      Math.min(1, (player.radius + ball.radius) / Math.hypot(player.x - ball.x, player.y - ball.y)),
    );
    for (const offset of [0, -0.24, 0.24, -0.55, 0.55, -0.82, 0.82]) {
      const angle = direction(player, ball) + arc * offset;
      const speed = 790;
      const copy = discs.map((d) => ({ ...d }));
      strike(copy[id], angle, speed);
      for (let t = 0; t < 2.5 && !copy[0].out && copy.some(moving); t += FRAME) play(copy);
      const b = copy[0];
      const value = b.out
        ? b.x < TABLE_W / 2
          ? 10000
          : -10000
        : -b.x - Math.abs(b.y - TABLE_H / 2) * 0.13 - Math.hypot(copy[id].x - b.x, copy[id].y - b.y) * 0.08;
      if (value > best.value) best = { id, angle, speed, value };
    }
  }
  return best;
}

export class Derby {
  discs = formation(true);
  selected = TEAM_SIZE;
  angle = 0;
  power = 83;
  home = 0;
  away = 0;
  kicks = 0;
  extra: 'ready' | 'armed' | 'spent' = 'ready';
  status: 'aim' | 'rolling' | 'rival' | 'goal' | 'won' | 'lost' = 'aim';
  message = 'Você ataca para a direita. Faça dois gols!';
  private timer = 0;
  private homeTurn = true;
  private restart: boolean | null = null;

  get player() {
    return this.discs[this.selected];
  }
  get preview() {
    return aimLine(this.discs, this.player, this.angle);
  }
  get overtime() {
    return this.kicks >= 2 * DERBY_ROUNDS;
  }

  select(id: number) {
    if (this.status !== 'aim' || !Number.isInteger(id) || id < 1 || id > TEAM_SIZE) return;
    this.selected = id;
    this.angle = direction(this.player, this.discs[0]);
  }

  shoot() {
    if (this.status !== 'aim') return;
    strike(this.player, this.angle, 110 + this.power * 8);
    this.status = 'rolling';
    this.message = 'Aquela Breja no ataque!';
  }

  step() {
    if (this.status === 'rival' && (this.timer -= FRAME) <= 0) {
      const { id, angle, speed } = chooseKick(this.discs);
      strike(this.discs[id], angle, speed);
      this.status = 'rolling';
    }
    if (this.status === 'goal' && (this.timer -= FRAME) <= 0) this.advance();
    if (this.status !== 'rolling') return 0;
    const impact = play(this.discs);
    const ball = this.discs[0];
    if (ball.out) {
      const goal = ball.x > TABLE_W / 2;
      if (goal) this.home++;
      else this.away++;
      this.message = goal ? 'GOOOL do Aquela Breja!' : 'Gol da Oficina!';
      this.restart = !goal;
      this.timer = 1.3;
      this.status = 'goal';
    } else if (!this.discs.some(moving)) this.advance();
    return impact;
  }

  private advance() {
    const extra = this.homeTurn && this.extra === 'armed';
    if (extra) this.extra = 'spent';
    if (!extra || this.restart !== null) this.kicks++;
    if (Math.max(this.home, this.away) >= TARGET_GOALS || (this.overtime && this.home !== this.away)) {
      this.status = this.home > this.away ? 'won' : 'lost';
      return;
    }
    this.homeTurn = this.restart ?? (extra || !this.homeTurn);
    if (this.restart !== null) this.discs = formation(this.homeTurn);
    this.restart = null;
    if (this.homeTurn) {
      this.status = 'aim';
      this.select(this.selected);
      this.message = extra ? 'Tabelinha! Você joga de novo.' : 'Sua vez. Mire ou escolha outro botão.';
    } else {
      this.status = 'rival';
      this.message = 'Oficina preparando a jogada…';
      this.timer = 1.1;
    }
  }
}
