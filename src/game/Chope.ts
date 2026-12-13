export const CHOPE_ORDERS = [
  { customer: 'Dona Cida', request: 'Só um dedinho de espuma!', min: 0.05, max: 0.12 },
  { customer: 'Seu Nélson', request: 'Capricha no colarinho!', min: 0.18, max: 0.25 },
] as const;
export type ChopeOrder = typeof CHOPE_ORDERS[number];

// There is no interval after a boss, including every fifteenth wave.
export function chopeOrder(completedWave: number): ChopeOrder {
  const servings = Math.floor(completedWave / 3) - Math.floor(completedWave / 15);
  return CHOPE_ORDERS[(servings - 1) % CHOPE_ORDERS.length];
}

export const CHOPE_MARK = 0.9;
const FLOW = 0.2;
const EPSILON = 1e-10;
export interface ChopeState {
  volume: number;
  foam: number;
  result: 'serving' | 'ready' | 'spill' | 'short' | 'tooMuch' | 'tooLittle';
}
export const INITIAL_CHOPE: ChopeState = { volume: 0, foam: 0, result: 'serving' };

// Inclination goes from 0 (tilted) to 1 (upright). Only the incoming flow changes.
export function stepChope(state: ChopeState, upright: number, dt: number): ChopeState {
  if (state.result !== 'serving' || dt <= 0) return state;
  const volume = Math.min(1, state.volume + dt * FLOW);
  const fraction = 0.05 + 0.55 * Math.max(0, Math.min(1, upright));
  const foam = state.foam + (volume - state.volume) * fraction;
  if (volume >= 1 - EPSILON) return { volume: 1, foam, result: 'spill' };
  return { volume, foam, result: 'serving' };
}

export function serveChope(state: ChopeState, order: Pick<ChopeOrder, 'min' | 'max'>): ChopeState {
  if (state.result !== 'serving') return state;
  const result = state.volume < CHOPE_MARK - EPSILON ? 'short'
    : state.foam < order.min - EPSILON ? 'tooLittle'
    : state.foam > order.max + EPSILON ? 'tooMuch' : 'ready';
  return { ...state, result };
}
