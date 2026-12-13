import {
  BARRIERS, COMBOS, COMBO_IDS, ITEMS, POSTS, POWER_IDS, POWERS, PURSUERS, STREET, STREET_ITEMS,
  type Ally, type Combo, type Power, type Pursuer, type StreetItem,
} from '../config/survivalConfig';
import { canSpawn, HERO_GAP, moveBody } from './StreetCollision';
import { offerPowers, unlocked } from './StreetPowers';

export interface Point { x: number; y: number }
export type StreetPhase = 'intro' | 'running' | 'paused' | 'upgrade' | 'deploy' | 'won' | 'lost';
interface Target extends Point { hp: number; maxHp: number; flash: number }
interface PursuingEnemy extends Target {
  kind: Pursuer;
  slow: number;
  frozen: number;
  canHit: number;
  facing: number;
}
interface Wave extends Point {
  kind: 'punch' | 'bite' | 'copo' | 'pedrada' | 'break' | 'coin' | 'ice' | 'foam' | 'spark';
  radius: number;
  age: number;
}
export type StreetSound = 'punch' | 'coin' | 'upgrade' | 'hit' | 'break' | 'won' | 'lost' | 'deploy' | 'item';

const distance = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y);
const clamp = (n: number, min: number, max: number) => Math.max(min, Math.min(max, n));
const STEP = 1 / 60;
const CHOICE_STEP = STREET.choiceSpeed / 120;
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
  combos: Combo[] = [];
  items = [...STREET_ITEMS];
  picked = 0;
  buffs = { cafe: 0, espuma: 0, pimenta: 0 };
  shield = false;
  notice: { text: string; left: number } | null = null;
  foam: (Point & { origin: Point; left: number }) | null = null;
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
  private blocksPassed = 0;
  private reinforcements: number = STREET.reinforcementsPerBlock;
  private punchIn = 0;
  private biteIn = 0;
  private helperIn = 0;
  private snackCoins = 0;
  private punches = 0;
  private comboCoins = 0;
  private foamIn = 0;
  private extraCrowd = 0;

  constructor() {
    this.spawn('tia', -1, 4);
    this.spawn('cunhado', 1.5, 5.8);
    this.spawn('tia', 3.6, 2.8);
  }

  get active() { return this.phase === 'running' || this.phase === 'upgrade'; }
  get timeScale() { return this.phase === 'upgrade' ? STREET.choiceSpeed : this.phase === 'running' ? 1 : 0; }
  get required() { return this.level + 2 + Math.max(0, this.level - 6); }
  get maxed() { return POWER_IDS.every(id => this.powers[id] >= POWERS[id].effects.length); }
  get reach() { return STREET.reach + this.powers.roda * 0.4; }
  get atStop() { return distance(this.hero, STREET.stop) <= STREET.stopRadius; }
  get meters() { return Math.ceil(Math.max(0, distance(this.hero, STREET.stop) - STREET.stopRadius)); }
  get blockClear() {
    return !this.decided && !this.enemies.length && !this.extraCrowd && !this.reinforcements;
  }
  get nearbyItem() {
    let nearest;
    let best = 4.1;
    for (const item of this.items) {
      const gap = distance(item, this.hero);
      if (gap < best) { nearest = item; best = gap; }
    }
    return nearest;
  }
  get blocked() { return this.boxes.some(b => Math.abs(this.hero.y - b.y) < 1.2 && Math.abs(this.hero.x - b.x) < 1.4); }

  start() {
    if (this.phase === 'intro' || this.phase === 'paused') this.phase = this.choices.length ? 'upgrade' : 'running';
  }

  pause() {
    if (this.active) this.phase = 'paused';
  }

  choose(id: Power) {
    if (this.phase !== 'upgrade' || !this.choices.includes(id)) return;
    this.powers[id]++;
    if (id === 'lanche') {
      this.heal(12 + 3 * this.powers.lanche);
      if (this.powers.lanche === 4) this.shield = true;
    }
    const activated = COMBO_IDS.filter(c => !this.combos.includes(c) && unlocked(this.powers, c));
    if (activated.length) {
      this.combos.push(...activated);
      this.notice = { text: 'Combo! ' + activated.map(c => COMBOS[c].name).join(' + '), left: 2 };
    }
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
    if (!this.active) return;
    const phase = this.phase;
    // Keep the accumulator in game seconds, including when the player chooses
    // between two frames. Shorter steps keep slow motion smooth up to 120 Hz.
    const step = phase === 'upgrade' ? CHOICE_STEP : STEP;
    this.remainder += dt * this.timeScale;
    while (this.remainder + 1e-10 >= step && this.phase === phase) {
      this.remainder -= step;
      this.step(move, step);
    }
    if (this.phase !== phase) this.remainder = 0;
  }

  private step(move: Point, dt: number) {
    const h = this.hero;
    this.elapsed += dt;
    if (this.notice && (this.notice.left -= dt) <= 0) this.notice = null;
    for (const key of ['cafe', 'espuma', 'pimenta'] as const) {
      this.buffs[key] = Math.max(0, this.buffs[key] - dt);
    }
    this.haste = Math.max(0, this.haste - dt);
    this.swing = Math.max(0, this.swing - dt);
    h.immune = Math.max(0, h.immune - dt);
    for (const wave of this.waves) wave.age += dt;
    this.waves = this.waves.filter(w => w.age < 0.31);
    for (const b of this.boxes) b.flash = Math.max(0, b.flash - dt);

    const magnitude = Math.hypot(move.x, move.y);
    const pace = (this.buffs.cafe ? 1.35 : 1) * (this.buffs.pimenta ? 0.75 : 1);
    const speed = STREET.speed * pace * dt / Math.max(1, magnitude);
    h.moving = magnitude > 0.01;
    if (h.moving) h.facing = Math.atan2(move.x, move.y);
    const shove = this.buffs.cafe || this.powers.roda === 4 ? 0.94 : 0.47;
    moveBody(this, h, move.x * speed, move.y * speed, shove);
    this.pickup();

    if (this.atStop && !this.decided && !this.choices.length) {
      this.phase = 'deploy';
      this.sounds.add('deploy');
      return;
    }
    this.spawnWave(dt);
    this.advanceEnemies(dt);
    this.spray(dt);
    this.attack(dt);
    this.follow(dt);
    this.assist(dt);
    this.collect(dt);
    for (const e of this.enemies) {
      if (e.hp <= 0) {
        this.coins.push({ x: e.x, y: e.y });
        this.defeated++;
      } else if (e.frozen <= 0 && distance(e, h) <= HERO_GAP + 0.035 && h.immune <= 0) {
        if (this.shield) this.shield = false;
        else h.hp = Math.max(0, h.hp - PURSUERS[e.kind].hit);
        h.immune = 0.95;
        this.sounds.add('hit');
      }
    }
    this.enemies = this.enemies.filter(e => e.hp > 0);
    if (this.decided && this.atStop) this.held += dt;
    if (!h.hp || this.held >= STREET.wait - 1e-8) {
      this.phase = h.hp ? 'won' : 'lost';
      this.sounds.add(this.phase);
    } else this.checkLevel();
  }

  private pickup() {
    const item = this.nearbyItem;
    if (!item || distance(this.hero, item) > 0.85) return;
    const kind: StreetItem = item.kind;
    if (kind === 'caldo' && this.hero.hp === STREET.hp) return;
    this.items.splice(this.items.indexOf(item), 1);
    this.picked++;
    if (kind === 'caldo') this.heal(28);
    else if (kind === 'fiado') {
      this.coins.push(...Array.from({ length: 6 }, () => ({ x: item.x, y: item.y })));
      this.extraCrowd += 4;
    } else {
      this.buffs[kind] = ITEMS[kind].seconds;
      if (kind === 'espuma') this.foamIn = 0;
    }
    this.notice = { text: ITEMS[kind].name + ' · ' + ITEMS[kind].effect, left: 1.8 };
    this.sounds.add('item');
  }

  private spray(dt: number) {
    this.foamIn -= dt;
    if (this.foam && (this.foam.left -= dt) <= 0) {
      const point = this.foam;
      this.burst(point, 'foam', 2.3, 38, 1.8);
      this.foam = null;
    }
    if (!this.buffs.espuma || this.foamIn > 0) return;
    const target = this.enemies.filter(e => distance(this.hero, e) <= 6.5)
      .sort((a, b) => distance(this.hero, a) - distance(this.hero, b))[0];
    if (!target) return;
    this.foam = { x: target.x, y: target.y, origin: { x: this.hero.x, y: this.hero.y }, left: 0.25 };
    this.foamIn = 1.15;
  }

  private spawn(kind: Pursuer, x: number, y: number) {
    if (!canSpawn(this, x, y)) return false;
    const hp = Math.round(PURSUERS[kind].hp * (this.held > STREET.rushAfter ? 1.25 : 1));
    this.enemies.push({ kind, x, y, hp, maxHp: hp, slow: 0, frozen: 0, canHit: 0, flash: 0, facing: Math.PI });
    return true;
  }

  private spawnWave(dt: number) {
    const h = this.hero;
    // Only the first crossing of each barricade adds reinforcements.
    while (this.blocksPassed < BARRIERS.length && h.y > BARRIERS[this.blocksPassed].y) {
      this.blocksPassed++;
      this.reinforcements += STREET.reinforcementsPerBlock;
    }
    // Fiado always brings its own collectors. At the stop, only time defended
    // advances the wave clock. Existing pursuers follow the player outside.
    const fiado = this.extraCrowd > 0;
    let count = this.extraCrowd;
    if (!fiado) {
      if (this.decided ? !this.atStop : !this.reinforcements) return;
      this.spawnIn -= dt;
      if (this.spawnIn > 0) return;
      count = this.decided ? (this.held > STREET.rushAfter ? 7 : 4)
        : Math.min(this.reinforcements, h.y > 22 ? 2 : 1);
      this.spawnIn = this.decided ? 1.35 : 1.08;
    }
    for (let i = 0; i < count && this.enemies.length < STREET.maxEnemies; i++) {
      const n = this.spawned++;
      const angle = n * 2.4;
      const x = clamp(h.x + Math.cos(angle) * 6.4, -5.55, 5.55);
      let y = clamp(h.y + Math.sin(angle) * 6.6, STREET.start, STREET.end);
      if (Math.hypot(x - h.x, y - h.y) < 4) y = h.y > 6 ? h.y - 6 : h.y + 6;
      const box = this.boxes.find(b => Math.abs(b.y - y) < 1 && Math.abs(b.x - x) < 1.41);
      if (box) y = box.y + (box.y >= h.y ? 1 : -1);
      if (!this.spawn(LAYOUT[n % LAYOUT.length], x, y)) continue;
      if (fiado) this.extraCrowd--;
      else if (!this.decided) this.reinforcements--;
    }
  }

  private advanceEnemies(dt: number) {
    const h = this.hero;
    for (const e of this.enemies) {
      e.flash = Math.max(0, e.flash - dt);
      e.slow = Math.max(0, e.slow - dt);
      e.canHit = Math.max(0, e.canHit - dt);
      e.frozen = Math.max(0, e.frozen - dt);
      if (e.frozen > 0) continue;
      let dx = h.x - e.x, dy = h.y - e.y;
      // Seek an opening instead of piling up behind the broken barricade.
      const wall = this.boxes.find(b => Math.abs(e.y - b.y) < 1.2 &&
        (b.y - e.y) * (b.y - h.y) < 0 && Math.abs(b.x - e.x) < 1.41);
      if (wall) {
        const gaps = [-5, -3, -1, 1, 3, 5].filter(x => !this.boxes.some(b => b.y === wall.y && b.x === x));
        if (gaps.length) dx = (gaps.sort((a, b) => Math.abs(a - e.x) - Math.abs(b - e.x))[0] - e.x) * 6;
      }
      e.facing = Math.atan2(dx, dy);
      const speed = PURSUERS[e.kind].speed * dt * (e.slow > 0 ? [0.6, 0.6, 0.45, 0.35, 0.35][this.powers.gelo] : 1);
      const scale = speed / Math.max(0.1, Math.hypot(dx, dy));
      moveBody(this, e, dx * scale, dy * scale);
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

  private burst(point: Point, kind: Wave['kind'], radius: number, damage: number, slow = 0) {
    this.pulse(point, kind, radius);
    for (const e of this.enemies) {
      if (distance(e, point) > radius) continue;
      this.damage(e, damage);
      e.slow = Math.max(e.slow, slow);
    }
  }

  private attack(dt: number) {
    const h = this.hero;
    const rate = this.haste > 0 ? [1, 1.3, 1.45, 1.6, 1.8][this.powers.troco] : 1;
    const cans = Math.min(3, this.powers.lata);
    this.angle += dt * 3.7 * rate * (this.powers.lata === 4 ? 1.3 : 1);
    this.cans = [];
    for (let i = 0; i < cans; i++) {
      const a = this.angle + 2 * Math.PI * i / cans;
      const can = { x: h.x + Math.sin(a) * 1.65, y: h.y + Math.cos(a) * 1.65 };
      this.cans.push(can);
      for (const e of this.enemies) {
        if (e.canHit <= 0 && distance(e, can) < 0.72) {
          this.damage(e, this.powers.lata === 4 ? 23 : 15);
          if (this.haste && this.combos.includes('lata')) {
            const next = this.enemies.find(o => o !== e && o.hp > 0 && distance(e, o) < 2.8);
            if (next) { this.damage(next, 12); this.pulse(next, 'spark', 0.8); }
          }
          e.canHit = 0.32;
        }
      }
    }
    this.punchIn -= dt * rate;
    if (this.punchIn > 0) return;
    const foes = this.enemies.filter(e => e.hp > 0 && distance(h, e) < this.reach);
    const crates = this.boxes.filter(b =>
      Math.hypot(Math.max(0, Math.abs(b.x - h.x) - 1), Math.max(0, Math.abs(b.y - h.y) - 0.58)) < this.reach);
    if (!crates.length && !foes.length) return;
    this.punchIn = STREET.punchInterval;
    this.swing = 0.27;
    this.sounds.add('punch');
    this.pulse(h, 'punch', this.reach);
    const amount = Math.round((20 + this.powers.mao * 7) * (this.buffs.pimenta ? 1.6 : 1));
    const third = ++this.punches % 3 === 0;
    if (third && this.combos.includes('impacto')) this.burst(h, 'punch', this.reach + 1.3, 15);
    for (const e of foes) {
      this.damage(e, amount);
      if (this.powers.gelo) e.slow = Math.max(e.slow, 1.5 + this.powers.gelo * 0.5);
      if (this.powers.gelo === 4) e.frozen = 0.45;
      if (third && this.combos.includes('nevasca')) e.frozen = 0.7;
      const push = (0.2 + this.powers.roda * 0.1) / Math.max(0.1, distance(e, h));
      moveBody(this, e, (e.x - h.x) * push, (e.y - h.y) * push);
    }
    for (const b of crates) {
      this.damage(b, this.powers.mao === 4 ? amount * 2 : amount);
      if (b.hp > 0) continue;
      this.broken++;
      this.sounds.add('break');
      this.pulse(b, 'break', 1.1);
    }
    if (crates.length) this.boxes = this.boxes.filter(b => b.hp > 0);
  }

  private follow(dt: number) {
    const d = this.dog;
    const h = this.hero;
    d.attack = Math.max(0, d.attack - dt);
    this.biteIn -= dt;
    const nearby = this.enemies.filter(e => e.hp > 0 && distance(e, h) < 3)
      .sort((a, b) => distance(a, h) - distance(b, h));
    const aim = nearby[0] ?? { x: h.x > -4.4 ? h.x - 0.9 : h.x + 0.9, y: h.y - 0.65 };
    const dist = distance(d, aim);
    d.moving = dist > (nearby.length ? 0.68 : 0.06);
    if (d.moving) {
      d.facing = Math.atan2(aim.x - d.x, aim.y - d.y);
      const speed = Math.min(dist, 6.7 * dt);
      d.x += Math.sin(d.facing) * speed;
      d.y += Math.cos(d.facing) * speed;
    }
    if (this.biteIn > 0) return;
    const targets = nearby.filter(e => distance(e, d) < 1.32).slice(0, Math.min(4, 1 + this.powers.mordida));
    if (!targets.length) return;
    this.biteIn = 0.72 - 0.09 * this.powers.mordida;
    d.attack = 0.24;
    this.pulse(d, 'bite', 1.32);
    const damage = 15 + 4 * this.powers.mordida;
    const chilled = targets.find(e => e.slow);
    for (const e of targets) {
      this.damage(e, damage * (e.slow ? 2 : 1));
      if (this.powers.mordida === 4) e.frozen = Math.max(e.frozen, 0.4);
    }
    if (chilled && this.combos.includes('granizo')) this.burst(chilled, 'ice', 2.2, 20, 2);
  }

  private assist(dt: number) {
    const a = this.ally;
    this.helperIn -= dt;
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
      if (a.kind === 'copo') e.slow = Math.max(e.slow, 2.8);
      else this.damage(e, e.slow > 0 ? 48 : 26);
    }
  }

  private heal(n: number) { this.hero.hp = Math.min(STREET.hp, this.hero.hp + n); }

  private collect(dt: number) {
    const dogRange = [0, 3, 4.5, 6, 7][this.powers.faro];
    this.coins = this.coins.filter(c => {
      const collector = distance(c, this.hero) <= (this.powers.faro === 4 ? 4 : 1.49) ? this.hero :
        dogRange > 0 && distance(c, this.dog) <= dogRange ? this.dog : null;
      if (!collector) return true;
      const d = distance(c, collector);
      if (d > 0.72) {
        c.x += (collector.x - c.x) * 13 * dt / d;
        c.y += (collector.y - c.y) * 13 * dt / d;
        return true;
      }
      this.collected++;
      this.xp++;
      if (this.powers.troco) this.haste = 2 + this.powers.troco;
      if (this.combos.includes('cashback') && ++this.comboCoins % 5 === 0) this.burst(this.hero, 'spark', 3.4, 22);
      if (this.combos.includes('escudo') && this.collected % 12 === 0) this.shield = true;
      if (this.powers.lanche && ++this.snackCoins === 4) {
        this.heal(this.powers.lanche);
        this.snackCoins = 0;
      }
      this.pulse(c, 'coin', 0.6);
      this.sounds.add('coin');
      return false;
    });
  }

  private checkLevel() {
    if (this.choices.length || this.xp < this.required || this.maxed) return;
    this.xp -= this.required;
    this.choices = offerPowers(this.powers, this.level);
    this.level++;
    this.phase = 'upgrade';
    this.sounds.add('upgrade');
  }
}
