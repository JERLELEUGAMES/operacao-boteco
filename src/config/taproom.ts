import { CHOPE_ORDERS } from '../game/Chope';

export const TAPS = ['Pilsen', 'Escuro'] as const;
const ORDERS = [
  ['Dona Cida', 0, 0, 24],
  ['Seu Nélson', 0, 1, 29],
  ['Tia da Rifa', 1, 0, 28],
  ['Mecânico', 1, 1, 23],
  ['Seu Zé', 0, 0, 16],
  ['Cunhado', 0, 1, 22],
  ['Véio do Copo', 1, 1, 18],
  ['Grandão', 1, 0, 17],
  ['Rei da Latinha', 0, 1, 16],
] as const;
export const CUSTOMERS = ORDERS.map(([customer, tap, style, patience]) => ({
  ...CHOPE_ORDERS[style],
  customer,
  tap,
  patience,
}));
export const SERVICE_TARGET = 7;
