import type { EnemyType } from '../config/enemiesConfig';
import type { HelperType } from '../config/helpersConfig';
import { GameEngine } from './GameEngine';

export const ORDER_IDS = ['copo', 'pedrada', 'latinha', 'trabuco'] as const;
export type OrderId = typeof ORDER_IDS[number];

interface Order {
  title: string;
  goal: string;
  hint: string;
  wave: number;
  anchors: { type: HelperType; col: number; hp?: number }[];
  enemies: EnemyType[];
  interval: number;
}

export const ORDERS: Record<OrderId, Order> = {
  copo: {
    title: 'A última Garrafa',
    goal: 'A Garrafa só tem 25 PV. Coloque o Copo e termine a corrida com os dois de pé.',
    hint: 'Coloque o Copo à frente da Garrafa, perto o suficiente para ela protegê-lo.',
    wave: 6,
    anchors: [{ type: 'garrafa', col: 2, hp: 25 }],
    enemies: ['amante', 'vizinha', 'vizinha', 'amante'],
    interval: 4.4,
  },
  pedrada: {
    title: 'Bolsa de ferro',
    goal: 'Duas Sogras blindadas vêm aí. Posicione a Pedrada e mantenha o trio de pé.',
    hint: 'A Cadeira segura a fila. Quanto mais perto dela, mais cedo a Pedrada acerta.',
    wave: 12,
    anchors: [{ type: 'garrafa', col: 1 }, { type: 'cadeira', col: 5 }],
    enemies: ['sogra', 'sogra', 'amante', 'amante'],
    interval: 2,
  },
  latinha: {
    title: 'Fila na calçada',
    goal: 'Alinhe a Latinha com a fila. Preserve o trio e pelo menos 250 PV da Cadeira.',
    hint: 'Observe onde a rajada atravessa três alvos antes que a fila chegue à Cadeira.',
    wave: 16,
    anchors: [{ type: 'garrafa', col: 0 }, { type: 'cadeira', col: 5 }],
    enemies: Array<EnemyType>(8).fill('esposa'),
    interval: 0.72,
  },
  trabuco: {
    title: 'A saideira',
    goal: 'Proteja o Copo da corrida com a rajada do Trabuco. Os dois precisam sobreviver.',
    hint: 'Ganhe tempo com a poça e encurte a distância que a rajada percorre.',
    wave: 21,
    anchors: [{ type: 'copo', col: 4 }],
    enemies: ['filho', 'filho', 'amante', 'amante'],
    interval: 2.3,
  },
};

export function unlockedOrders(turns: number) {
  return ORDER_IDS.slice(0, turns);
}

// Each attempt has a private board. Only its earned coaster leaves the challenge.
export class OrderAttempt {
  readonly game = new GameEngine();
  readonly order: Order;
  firstFall: HelperType | null = null;
  firstPuddle: number | null = null;
  result: 'won' | 'lost' | null = null;

  constructor(readonly id: OrderId, readonly col: number) {
    const order = ORDERS[id];
    this.order = order;
    const game = this.game;
    const turn = ORDER_IDS.indexOf(id) + 1;
    game.completedTurns = turn;
    game.startNewGame(turn);
    const ws = game.waveSystem;
    ws.prepareWaveConfig(order.wave - 1);
    ws.queue = order.enemies.map(type => ({ type, row: 2, delay: order.interval, isCaravana: id === 'latinha' }));
    ws.totalInWave = ws.queue.length;
    for (const anchor of order.anchors) {
      const tower = game.placeHelper(2, anchor.col, anchor.type)!;
      if (anchor.hp) tower.hp = anchor.hp;
    }
    if (!game.placeHelper(2, col, id)) throw new Error('Casa indisponível na comanda.');
    game.subscribe(event => {
      if (event.type === 'helper_defeat' && event.helperType) this.firstFall ??= event.helperType;
      if (event.type === 'puddle_splash' && event.x !== undefined) this.firstPuddle ??= Math.floor(event.x) + 1;
    });
    game.startWave();
  }

  update(seconds: number) {
    if (this.result) return;
    const game = this.game;
    game.update(seconds);
    if (this.firstFall || game.lives < 3 || (this.id === 'latinha' && (game.getHelperAt(2, 5)?.hp ?? 0) < 250)) {
      this.result = 'lost';
    } else if (game.waveSystem.waveState === 'prep') {
      this.result = 'won';
    }
  }
}
