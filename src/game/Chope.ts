export interface ChopeState {
  liquid: number;
  foam: number;
  result: 'serving' | 'ready' | 'spill';
}

export const CHOPE_MARK = 0.72;
export const INITIAL_CHOPE: ChopeState = { liquid: 0, foam: 0, result: 'serving' };

const LIQUID_RATE = 0.2;
const FOAM_RATE = 0.52;
const FOAM_SETTLE_RATE = 0.34;

export function stepChope(state: ChopeState, pouring: boolean, dt: number): ChopeState {
  if (state.result !== 'serving') return state;

  if (pouring) {
    const timeToRim = (1 - state.liquid - state.foam) / (LIQUID_RATE + FOAM_RATE);
    if (dt >= timeToRim) {
      const liquid = state.liquid + LIQUID_RATE * timeToRim;
      return { liquid, foam: 1 - liquid, result: 'spill' };
    }
    return { liquid: state.liquid + LIQUID_RATE * dt, foam: state.foam + FOAM_RATE * dt, result: 'serving' };
  }

  const foam = Math.max(0, state.foam - FOAM_SETTLE_RATE * dt);
  const ready = state.liquid >= CHOPE_MARK && state.liquid + foam <= 0.94;
  return { liquid: state.liquid, foam, result: ready ? 'ready' : 'serving' };
}
