import {
  BARRIERS, POSTS, POWER_IDS, POWERS, PURSUERS, STREET,
  type Ally, type Power, type Pursuer,
} from '../config/survivalConfig';

export interface Point { x: number; y: number }
export type StreetPhase = 'intro' | 'running' | 'paused' | 'upgrade' | 'deploy' | 'won' | 'lost';
interface Target extends Point { hp: number; maxHp: number; flash: number }
interface PursuingEnemy extends Target {
  kind: Pursuer;
  slow: number;
  canHit: number;
  facing: number;
}
interface Wave extends Point {
  kind: 'punch' | 'bite' | 'copo' | 'pedrada' | 'break' | 'coin';
  radius: number;
  age: number;
}
export type StreetSound = 'punch' | 'coin' | 'upgrade' | 'hit' | 'break' | 'won' | 'lost' | 'deploy';

const distance = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y);
const clamp = (n: number, min: number, max: number) => Math.max(min, Math.min(max, n));
const STEP = 1 / 60;
const LAYOUT = ['tia', 'cunhado', 'tia', 'filho', 'cunhado', 'sogra', 'filho'] as const;

function makeBarriers() {
  return BARRIERS.flatMap(({ y, layout }) => [...layout].flatMap((code, index) => {
    if (code === '.') return [];
    const hp = Number(code) * 56;
    return [{ x: index * 2 - 5, y, hp, maxHp: hp, flash: 0 }];
  }));
}

// Positive y follows the road towards the bus stop. Keep coordinates independent of the camera.
export class Survival {
  phase: StreetPhase = 'intro';
  hero = { x: 0, y: 0, hp: Number(STREET.hp), facing: 0, moving: false, immune: 0 };
  dog = { x: -0.9, y: -0.6, moving: false, facing: 0, attack: 0 };
  powers: Record<Power, number> = { faro: 0, mao: 0, gelo: 0, troco: 0, mordida: 0, roda: 0, lata: 0, lanche: 0 };
  ally: (Point & { kind: Ally; facing: number }) | null = null;
  decided = false;
  boxes = makeBarriers();
  enemies: PursuingEnemy[] = [];
  coins: Point[] = [];
  waves: Wave[] = [];
  sounds = new Set<StreetSound>();
  choices: Power[] = [];
  level = 1;
  xp = 0;
  collected = 0;
  defeated = 0;
  broken = 0;
  elapsed = 0;
  held = 0;
  haste = 0;
  swing = 0;
  angle = 0;
  cans: Point[] = [];

  private remainder = 0;
  private spawnIn = 1.6;
  private spawned = 0;
  private punchIn = 0;
  private biteIn = 0;
  private helperIn = 0;
  private snackCoins = 0;

  constructor() {
    this.spawn('tia', -1, 4);
    this.spawn('cunhado', 1.5, 5.8);
    this.spawn('tia', 3.6, 2.8);
  }

  get required() { return 3 + 2 * (this.level - 1); }
  get maxed() { return POWER_IDS.every(id => this.powers[id] >= POWERS[id].effects.length); }
  get reach() { return STREET.reach + this.powers.roda * 0.6; }
  get atStop() { return distance(this.hero, STREET.stop) <= STREET.stopRadius; }
  get meters() { return Math.ceil(Math.max(0, distance(this.hero, STREET.stop) - STREET.stopRadius)); }
  get blocked() { return this.boxes.some(b => Math.abs(this.hero.y - b.y) < 1.2 && Math.abs(this.hero.x - b.x) < 1.4); }

  start() {
    if (this.phase === 'intro' || this.phase === 'paused') this.phase = 'running';
  }

  pause() {
    if (this.phase === 'running') this.phase = 'paused';
  }

  choose(id: Power) {
    if (this.phase !== 'upgrade' || !this.choices.includes(id)) return;
    this.powers[id]++;
    if (id === 'lanche') this.heal(10 + 10 * this.powers.lanche);
    this.choices = [];
    this.phase = 'running';
    this.checkLevel();
  }

  deploy(kind: Ally | null, post: number) {
    if (this.phase !== 'deploy' || !POSTS[post]) return;
    if (kind) this.ally = { ...POSTS[post], kind, facing: Math.PI };
    this.decided = true;
    this.heal(20);
    this.phase = 'running';
  }

  update(dt: number, move: Point) {
    if (this.phase !== 'running') return;
    this.remainder += dt;
    while (this.remainder + 1e-10 >= STEP && this.phase === 'running') {
      this.remainder -= STEP;
      this.step(move);
    }
    if (this.phase !== 'running') this.remainder = 0;
  }

  private step(move: Point) {
    const h = this.hero;
    this.elapsed += STEP;
    this.haste = Math.max(0, this.haste - STEP);
    this.swing = Math.max(0, this.swing - STEP);
    h.immune = Math.max(0, h.immune - STEP);
    for (const wave of this.waves) wave.age += STEP;
    this.waves = this.waves.filter(w => w.age < 0.31);
    for (const b of this.boxes) b.flash = Math.max(0, b.flash - STEP);

    const magnitude = Math.hypot(move.x, move.y);
    const speed = STREET.speed * STEP / Math.max(1, magnitude);
    h.moving = magnitude > 0.01;
    if (h.moving) h.facing = Math.atan2(move.x, move.y);
    this.move(h, move.x * speed, move.y * speed);

    if (this.atStop && !this.decided) {
      this.phase = 'deploy';
      this.sounds.add('deploy');
      return;
    }
    this.spawnWave();
    this.advanceEnemies();
    this.attack();
    this.follow();
    this.assist();
    this.collect();
    for (const e of this.enemies) {
      if (e.hp <= 0) {
        this.coins.push({ x: e.x, y: e.y });
        this.defeated++;
      } else if (distance(e, h) < 0.72 && h.immune <= 0) {
        h.hp = Math.max(0, h.hp - PURSUERS[e.kind].hit);
        h.immune = 0.95;
        this.sounds.add('hit');
      }
    }
    this.enemies = this.enemies.filter(e => e.hp > 0);
    if (this.atStop) this.held += STEP;
    if (!h.hp || this.held >= STREET.wait - 1e-8) {
      this.phase = h.hp ? 'won' : 'lost';
      this.sounds.add(this.phase);
    } else this.checkLevel();
  }

  private move(p: Point, dx: number, dy: number) {
    const collides = (x: number, y: number) =>
      this.boxes.some(b => Math.abs(x - b.x) < 1.31 && Math.abs(y - b.y) < 0.9);
    const x = clamp(p.x + dx, -STREET.halfWidth + 0.34, STREET.halfWidth - 0.34);
    const y = clamp(p.y + dy, STREET.start, STREET.end);
    if (!collides(x, p.y)) p.x = x;
    if (!collides(p.x, y)) p.y = y;
  }

  private spawn(kind: Pursuer, x: number, y: number) {
    const hp = PURSUERS[kind].hp;
    this.enemies.push({ kind, x, y, hp, maxHp: hp, slow: 0, canHit: 0, flash: 0, facing: Math.PI });
  }

  private spawnWave() {
    this.spawnIn -= STEP;
    if (this.spawnIn > 0) return;
    const h = this.hero;
    const count = this.decided ? (this.held > 14 ? 4 : 3) : h.y > 22 ? 2 : 1;
    this.spawnIn = this.decided ? 1.33 : 1.08;
    for (let i = 0; i < count && this.enemies.length < STREET.maxEnemies; i++) {
      const n = this.spawned++;
      const angle = n * 2.4;
      const x = clamp(h.x + Math.cos(angle) * 6.4, -5.6, 5.6);
      let y = clamp(h.y + Math.sin(angle) * 6.6, STREET.start, STREET.end);
      if (Math.hypot(x - h.x, y - h.y) < 4) y = h.y > 6 ? h.y - 6 : h.y + 6;
      const box = this.boxes.find(b => Math.abs(b.y - y) < 1 && Math.abs(b.x - x) < 1.32);
      if (box) y = box.y + (box.y >= h.y ? 1 : -1);
      this.spawn(LAYOUT[n % LAYOUT.length], x, y);
    }
  }

  private advanceEnemies() {
    const h = this.hero;
    for (const e of this.enemies) {
      e.flash = Math.max(0, e.flash - STEP);
      e.slow = Math.max(0, e.slow - STEP);
      e.canHit = Math.max(0, e.canHit - STEP);
      let dx = h.x - e.x, dy = h.y - e.y;
      // Seek an opening instead of piling up behind the broken barricade.
      const wall = this.boxes.find(b => Math.abs(e.y - b.y) < 1.2 &&
        (b.y - e.y) * (b.y - h.y) < 0 && Math.abs(b.x - e.x) < 1.32);
      if (wall) {
        const gaps = [-5, -3, -1, 1, 3, 5].filter(x => !this.boxes.some(b => b.y === wall.y && b.x === x));
        if (gaps.length) dx = (gaps.sort((a, b) => Math.abs(a - e.x) - Math.abs(b - e.x))[0] - e.x) * 6;
      }
      e.facing = Math.atan2(dx, dy);
      const speed = PURSUERS[e.kind].speed * STEP * (e.slow > 0 ? (this.powers.gelo === 2 ? 0.3 : 0.55) : 1);
      const scale = speed / Math.max(0.1, Math.hypot(dx, dy));
      dx *= scale;
      dy *= scale;
      for (const other of this.enemies) {
        if (e === other) continue;
        const d = distance(e, other);
        if (d >= 0.82) continue;
        const force = (0.82 - d) * STEP * 6 / Math.max(0.01, d);
        dx += (e.x - other.x) * force;
        dy += (e.y - other.y) * force;
      }
      this.move(e, dx, dy);
    }
    this.enemies = this.enemies.filter(e => distance(e, h) < 14);
  }

  private pulse(p: Point, kind: Wave['kind'], radius: number) {
    this.waves.push({ x: p.x, y: p.y, kind, radius, age: 0 });
  }

  private damage(target: Target, amount: number) {
    target.hp -= amount;
    target.flash = 0.16;
  }

  private attack() {
    const h = this.hero;
    const rate = this.haste > 0 ? 1 + 0.5 * this.powers.troco : 1;
    this.angle += STEP * 3.7 * rate;
    this.cans = [];
    for (let i = 0; i < this.powers.lata; i++) {
      const a = this.angle + Math.PI * i;
      const can = { x: h.x + Math.sin(a) * 1.65, y: h.y + Math.cos(a) * 1.65 };
      this.cans.push(can);
      for (const e of this.enemies) {
        if (e.canHit <= 0 && distance(e, can) < 0.72) {
          this.damage(e, 18);
          e.canHit = 0.32;
        }
      }
    }
    this.punchIn -= STEP * rate;
    if (this.punchIn > 0) return;
    const foes = this.enemies.filter(e => e.hp > 0 && distance(h, e) < this.reach);
    const crates = this.boxes.filter(b =>
      Math.hypot(Math.max(0, Math.abs(b.x - h.x) - 1), Math.max(0, Math.abs(b.y - h.y) - 0.58)) < this.reach);
    if (!crates.length && !foes.length) return;
    this.punchIn = STREET.punchInterval;
    this.swing = 0.27;
    this.sounds.add('punch');
    this.pulse(h, 'punch', this.reach);
    const amount = 20 + this.powers.mao * 10;
    for (const e of foes) {
      this.damage(e, amount);
      if (this.powers.gelo) e.slow = 1 + this.powers.gelo;
      const push = 0.2 / Math.max(0.1, distance(e, h));
      this.move(e, (e.x - h.x) * push, (e.y - h.y) * push);
    }
    for (const b of crates) {
      this.damage(b, amount);
      if (b.hp > 0) continue;
      this.broken++;
      this.sounds.add('break');
      this.pulse(b, 'break', 1.1);
    }
    if (crates.length) this.boxes = this.boxes.filter(b => b.hp > 0);
  }

  private follow() {
    const d = this.dog;
    const h = this.hero;
    d.attack = Math.max(0, d.attack - STEP);
    this.biteIn -= STEP;
    const nearby = this.enemies.filter(e => e.hp > 0 && distance(e, h) < 3)
      .sort((a, b) => distance(a, h) - distance(b, h));
    const aim = nearby[0] ?? { x: h.x > -4.4 ? h.x - 0.9 : h.x + 0.9, y: h.y - 0.65 };
    const dist = distance(d, aim);
    d.moving = dist > (nearby.length ? 0.68 : 0.06);
    if (d.moving) {
      d.facing = Math.atan2(aim.x - d.x, aim.y - d.y);
      const speed = Math.min(dist, 6.7 * STEP);
      d.x += Math.sin(d.facing) * speed;
      d.y += Math.cos(d.facing) * speed;
    }
    if (this.biteIn > 0) return;
    const targets = nearby.filter(e => distance(e, d) < 1.32).slice(0, 1 + this.powers.mordida);
    if (!targets.length) return;
    this.biteIn = 0.72 - 0.09 * this.powers.mordida;
    d.attack = 0.24;
    this.pulse(d, 'bite', 1.32);
    const damage = 15 + 4 * this.powers.mordida;
    for (const e of targets) this.damage(e, damage * (e.slow ? 2 : 1));
  }

  private assist() {
    const a = this.ally;
    this.helperIn -= STEP;
    if (!a || this.helperIn > 0) return;
    const target = this.enemies.filter(e => e.hp > 0 && distance(a, e) <= 5.5)
      .sort((p, q) => distance(a, p) - distance(a, q))[0];
    if (!target) return;
    a.facing = Math.atan2(target.x - a.x, target.y - a.y);
    this.helperIn = a.kind === 'copo' ? 1.35 : 1;
    const radius = a.kind === 'copo' ? 2.6 : 1.5;
    this.pulse(target, a.kind, radius);
    for (const e of this.enemies) {
      if (distance(target, e) > radius) continue;
      if (a.kind === 'copo') e.slow = 2.8;
      else this.damage(e, e.slow > 0 ? 48 : 26);
    }
  }

  private heal(n: number) { this.hero.hp = Math.min(STREET.hp, this.hero.hp + n); }

  private collect() {
    const dogRange = this.powers.faro ? 1 + 3 * this.powers.faro : 0;
    this.coins = this.coins.filter(c => {
      const collector = distance(c, this.hero) <= 1.42 ? this.hero :
        dogRange > 0 && distance(c, this.dog) <= dogRange ? this.dog : null;
      if (!collector) return true;
      const d = distance(c, collector);
      if (d > 0.72) {
        c.x += (collector.x - c.x) * 13 * STEP / d;
        c.y += (collector.y - c.y) * 13 * STEP / d;
        return true;
      }
      this.collected++;
      this.xp++;
      if (this.powers.troco) this.haste = 2 + 2 * this.powers.troco;
      if (this.powers.lanche && ++this.snackCoins === 3) {
        this.heal(this.powers.lanche);
        this.snackCoins = 0;
      }
      this.pulse(c, 'coin', 0.6);
      this.sounds.add('coin');
      return false;
    });
  }

  private checkLevel() {
    if (this.xp < this.required || this.maxed) return;
    this.xp -= this.required;
    const offset = (this.level - 1) * 3;
    const pool = POWER_IDS.map((_, i) => POWER_IDS[(i + offset) % POWER_IDS.length]);
    this.choices = pool.filter(id => this.powers[id] < POWERS[id].effects.length).slice(0, 3);
    this.level++;
    this.phase = 'upgrade';
    this.sounds.add('upgrade');
  }
}
