import { CAMPAIGN } from '../config/campaignConfig';
import { GRID_ROWS } from '../config/gameConfig';
import { FLAG_DELAY, KICK_WARNING, KICKOFF_FUNDS, PERIODS } from '../config/paulista';
import { GameEngine } from './GameEngine';

// A private match borrows the campaign's combat, upgrades, income and powers.
// It has its own queues and never subscribes to campaign storage or rewards.
export class Paulista {
  readonly engine = new GameEngine();
  period = 0;
  flag = 2;
  wait = 0;
  clock = 0;
  saves = 0;
  kickIndex = 0;
  reaction = '';
  reactionTime = 0;

  get penalty() {
    const kick = PERIODS[this.period].kicks[this.kickIndex];
    if (this.phase !== 'playing' || !kick || kick.time - this.clock > KICK_WARNING) return null;
    return { row: kick.row, seconds: Math.ceil(kick.time - this.clock) };
  }
  phase: 'prep' | 'playing' | 'break' | 'won' | 'lost' = 'prep';

  constructor() {
    this.engine.completedTurns = CAMPAIGN.length;
    this.engine.startNewGame(0, true);
    this.engine.gorjetas = KICKOFF_FUNDS;
    this.prepare();
  }

  private prepare() {
    const { line, delay } = PERIODS[this.period];
    const wave = this.engine.waveSystem;
    wave.queue = line.map(([row, type]) => ({ row, type, delay, isCaravana: false }));
    wave.totalInWave = wave.queue.length;
    this.engine.taskSystem.clear();
    this.wait = this.kickIndex = this.clock = this.reactionTime = 0;
  }

  start() {
    if (this.phase === 'prep' && this.engine.helpers.length && this.engine.startWave()) this.phase = 'playing';
  }

  bonus(choice: 'cash' | 'repair') {
    if (this.phase !== 'break') return;
    if (choice === 'cash') this.engine.gorjetas += 175;
    else {
      for (const h of this.engine.helpers) h.hp = h.maxHp;
      this.engine.lives = Math.min(3, this.engine.lives + 1);
      this.engine.gorjetas += 75;
    }
    this.phase = 'prep';
  }

  cheer(row: number) {
    if (!Number.isInteger(row) || row < 0 || row >= GRID_ROWS || this.wait > 0 || row === this.flag) return;
    this.flag = row;
    if (this.phase === 'playing') this.wait = FLAG_DELAY;
  }

  step(dt: number) {
    if (this.phase !== 'playing') return;
    const game = this.engine;
    this.clock += dt;
    this.reactionTime = Math.max(0, this.reactionTime - dt);
    const kick = this.penalty;
    if (kick && kick.seconds <= 0) {
      this.kickIndex++;
      this.reactionTime = 1.65;
      if (kick.row === this.flag) {
        this.saves++;
        this.reaction = 'Defendeu! +25 fichas';
        game.gorjetas += 25;
      } else {
        this.reaction = 'Gol da visita! −1 vida';
        game.lives--;
        if (!game.lives) {
          this.phase = 'lost';
          return;
        }
      }
    }
    this.wait = Math.max(0, this.wait - dt);
    for (const h of game.helpers) {
      if (h.row === this.flag && !h.stunTimer) h.attackCooldown = Math.max(0, h.attackCooldown - dt * 0.65);
    }
    // Keep the whistle running even when a strong defense clears the pitch early.
    if (game.waveSystem.waveState !== 'prep') game.update(dt);
    for (const p of game.pickups) if (!p.collected && p.kind === 'ficha') game.collectGorjeta(p.id);
    if (game.phase === 'defeat') this.phase = 'lost';
    else if (game.waveSystem.waveState === 'prep' && this.kickIndex === PERIODS[this.period].kicks.length) {
      if (this.period + 1 === PERIODS.length) this.phase = 'won';
      else {
        this.period++;
        this.prepare();
        this.phase = 'break';
      }
    }
  }
}
