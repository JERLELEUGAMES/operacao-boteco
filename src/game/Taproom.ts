import { CUSTOMERS, SERVICE_TARGET } from '../config/taproom';
import { INITIAL_CHOPE, serveChope, stepChope } from './Chope';

const reaction = {
  ready: 'Saiu no capricho!',
  tooMuch: 'Espuma demais.',
  tooLittle: 'Faltou espuma.',
  short: 'Faltou chope.',
  spill: 'Transbordou!',
  serving: '',
};

export class Taproom {
  status: 'idle' | 'open' | 'won' | 'lost' = 'idle';
  queue: { id: number; left: number }[] = [];
  served = 0;
  missed = 0;
  points = 0;
  combo = 0;
  selected = 0;
  tap = 0;
  glass = INITIAL_CHOPE;
  pouring = false;
  upright = false;
  snack = true;
  message = 'Abra o balcão para chamar a turma.';
  private next = 0;
  private arrival = 0;

  get order() {
    return CUSTOMERS[this.selected];
  }
  get ready() {
    return this.tap === this.order.tap && serveChope(this.glass, this.order).result === 'ready';
  }

  open() {
    if (this.status !== 'idle') return;
    this.status = 'open';
    this.join();
    this.message = 'Encha até a faixa verde e sirva.';
  }

  private join() {
    const id = this.next++;
    this.queue.push({ id, left: CUSTOMERS[id].patience });
    this.arrival = id < 3 ? 4.8 : 3.4;
    if (this.queue.length === 1) this.selected = id;
  }

  private finish(id: number, success: boolean, feedback: string) {
    if (success) {
      this.combo = id === this.queue[0].id ? this.combo + 1 : 1;
      const tips = 100 + 20 * (this.combo - 1);
      this.points += tips;
      this.served++;
      this.message = feedback + ' +' + tips;
    } else {
      this.missed++;
      this.combo = 0;
      this.message = feedback;
    }
    this.queue = this.queue.filter((q) => q.id !== id);
    if (this.selected === id) {
      if (this.queue.length) this.selected = this.queue[0].id;
      else if (this.next < CUSTOMERS.length) this.join();
      this.resetGlass();
    }
    if (CUSTOMERS.length - this.missed < SERVICE_TARGET) this.status = 'lost';
    else if (!this.queue.length) this.status = 'won';
    if (this.status !== 'open') this.pouring = false;
  }

  select(id: number) {
    if (this.status === 'open' && !this.pouring && this.queue.some((q) => q.id === id)) this.selected = id;
  }
  private resetGlass() {
    this.glass = INITIAL_CHOPE;
    this.pouring = this.upright = false;
  }
  serve() {
    if (this.status !== 'open' || !this.glass.volume) return;
    const result = serveChope(this.glass, this.order).result;
    const correct = this.tap === this.order.tap;
    this.finish(this.selected, correct && result === 'ready', correct ? reaction[result] : 'Torneira errada!');
  }
  petiscos() {
    if (!this.snack || this.status !== 'open') return;
    this.snack = false;
    this.queue.forEach((q) => (q.left += 6));
    this.message = 'Torresmo pra mesa! +6 s por cliente.';
  }
  step(dt: number) {
    if (this.status !== 'open') return;
    this.arrival -= dt;
    if (this.arrival <= 0 && this.queue.length < 3 && this.next < CUSTOMERS.length) this.join();
    for (const q of [...this.queue]) {
      q.left -= dt;
      if (q.left <= 0) this.finish(q.id, false, CUSTOMERS[q.id].customer + ' foi embora.');
      if (this.status !== 'open') return;
    }
    if (!this.pouring) return;
    // The counter's tap still aerates a tilted mug slightly. At 90–99% full,
    // the low collar must be achievable without straightening the mug.
    this.glass = stepChope(this.glass, this.upright ? 1 : 0.06, dt * 1.35);
    if (this.glass.result === 'spill') this.finish(this.selected, false, reaction.spill);
  }
}
