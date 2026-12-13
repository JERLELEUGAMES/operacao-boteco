import {
  ARRIVALS,
  BARRIERS,
  CREW,
  EXIT,
  LAST_ROUND,
  PARK_HEIGHT,
  PARK_WIDTH,
  ROAD,
  TICKETS,
} from '../config/parking';

type Rival = { id: number; type: (typeof ARRIVALS)[number]['type']; hp: number; pos: number; frozen: boolean };
type Partner = { pos: number; hp: number; moved: boolean; used: boolean };
export const spaces = Array.from({ length: PARK_HEIGHT * PARK_WIDTH }, (_, n) => n);
export const row = (n: number) => Math.floor(n / PARK_WIDTH);
export const col = (n: number) => n % PARK_WIDTH;
function adjacent(n: number) {
  return [n - 1, n + 1, n - PARK_WIDTH, n + PARK_WIDTH].filter(
    (p) => spaces.includes(p) && Math.abs(row(p) - row(n)) + Math.abs(col(p) - col(n)) === 1,
  );
}

function initial() {
  return {
    team: CREW.map(({ start, hp }): Partner => ({ pos: start, hp, moved: false, used: false })),
    rivals: [] as Rival[],
    car: ROAD,
    round: 1,
    hull: 3,
    tickets: [] as number[],
  };
}
function occupied(s: ReturnType<typeof initial>, n: number) {
  return (
    n === s.car ||
    BARRIERS.includes(n) ||
    s.team.some((p) => p.hp && p.pos === n) ||
    s.rivals.some((p) => p.pos === n)
  );
}

// Rivals try to enter the driveway and then converge on the car. A partner can
// intercept the step. Everyone sees the same intentions until the player acts.
function intent(r: Rival, car: number) {
  const step = row(r.pos) === row(car) ? Math.sign(car - r.pos) : Math.sign(row(car) - row(r.pos)) * PARK_WIDTH;
  return r.frozen || BARRIERS.includes(r.pos + step) ? r.pos : r.pos + step;
}

export class Parking {
  state = initial();
  history: (typeof this.state)[] = [];
  result: 'escape' | 'timeout' | 'wreck' | null = null;

  constructor() {
    this.reinforce();
  }

  private reinforce() {
    const s = this.state;
    ARRIVALS.forEach(({ turn, pos, type, hp }, id) => {
      if (turn === s.round && !occupied(s, pos)) s.rivals.push({ pos, type, hp, id, frozen: false });
    });
  }

  steps(id: number) {
    const s = this.state;
    const hero = s.team[id];
    if (this.result || !hero?.hp || hero.moved || hero.used) return [];
    const visited = new Set<number>();
    let frontier = [hero.pos];
    for (let i = 0; i < 3; i++) {
      frontier = frontier.flatMap(adjacent).filter((n) => !visited.has(n) && !occupied(s, n));
      frontier.forEach((n) => visited.add(n));
    }
    return [...visited];
  }

  move(id: number, n: number) {
    if (!this.steps(id).includes(n)) return false;
    const s = this.state;
    this.history.push(structuredClone(s));
    s.team[id].pos = n;
    s.team[id].moved = true;
    if (TICKETS.includes(n) && !s.tickets.includes(n)) s.tickets.push(n);
    return true;
  }

  // Each list is one complete attack footprint, including empty tiles.
  areas(id: number): number[][] {
    const hero = this.state.team[id];
    if (this.result || !hero?.hp || hero.used) return [];
    const from = hero.pos;
    switch (CREW[id].type) {
      case 'copo':
        return [spaces.filter((n) => Math.max(Math.abs(row(n) - row(from)), Math.abs(col(n) - col(from))) === 1)];
      case 'cadeira':
        return adjacent(from).map((n) => [n]);
      case 'latinha':
        return adjacent(from).map((n) => {
          const ray: number[] = [];
          const delta = n - from;
          while (ray.length < 4 && adjacent(n - delta).includes(n) && !BARRIERS.includes(n)) {
            ray.push(n);
            n += delta;
          }
          return ray;
        });
    }
  }

  attack(id: number, n: number) {
    const area = this.areas(id).find((cells) => cells.includes(n));
    if (!area) return false;
    const s = this.state;
    const targets = s.rivals.filter((r) => area.includes(r.pos));
    if (!targets.length) return false;
    this.history.push(structuredClone(s));
    const hero = s.team[id];
    hero.used = true;
    for (const r of targets) {
      const type = CREW[id].type;
      r.hp -= type === 'copo' ? 1 : 2;
      if (type === 'copo') r.frozen = true;
      if (type === 'cadeira') {
        const dest = 2 * r.pos - hero.pos;
        if (adjacent(r.pos).includes(dest) && !occupied(s, dest)) r.pos = dest;
        else r.hp--;
      }
    }
    s.rivals = s.rivals.filter((r) => r.hp > 0);
    return true;
  }

  undo() {
    const old = this.history.pop();
    if (old) this.state = old;
  }

  forecast() {
    const s = structuredClone(this.state);
    const orders = s.rivals.map((r) => {
      const target = intent(r, s.car);
      const blocker = s.team.find((p) => p.hp && p.pos === target);
      const from = r.pos;
      if (target === s.car) s.hull = Math.max(0, s.hull - 1);
      else if (blocker) blocker.hp--;
      else if (!occupied(s, target)) r.pos = target;
      r.frozen = false;
      return { from, to: blocker || target === s.car ? target : r.pos };
    });
    const next = s.car + 1;
    // A teammate steps onto the vacated square to let the car pass.
    if (s.hull && (next < EXIT || s.tickets.length === TICKETS.length) && !s.rivals.some((r) => r.pos === next)) {
      const guide = s.team.find((p) => p.hp && p.pos === next);
      if (guide) guide.pos = s.car;
      s.car = next;
    }
    return { after: s, orders };
  }

  endRound() {
    if (this.result) return;
    this.history = [];
    const s = (this.state = this.forecast().after);
    this.result = !s.hull ? 'wreck' : s.car === EXIT ? 'escape' : s.round === LAST_ROUND ? 'timeout' : null;
    if (!this.result) {
      s.round++;
      for (const p of s.team) p.used = p.moved = false;
      this.reinforce();
    }
  }
}
