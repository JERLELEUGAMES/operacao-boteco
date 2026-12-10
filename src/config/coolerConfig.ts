export const COOLER_STACKS = [
  ['ice', 'ice', 'crate'],
  ['crate', 'ice', 'ice', 'crate', 'ice'],
  ['ice', 'crate', 'ice', 'ice', 'crate', 'ice'],
  ['ice', 'ice', 'ice', 'crate', 'ice', 'ice'],
  ['crate', 'ice', 'ice', 'ice', 'crate', 'ice'],
  ['crate', 'ice', 'ice', 'crate', 'ice'],
  ['ice', 'crate', 'ice'],
] as const;

export const COOLER_GATES = [
  { row: 0, columns: [0, 1, 2] },
  { row: 2, columns: [2, 3, 4] },
  { row: 4, columns: [4, 5, 6] },
] as const;

export const COOLER_ICE_X = 7.8;
export const COOLER_ICE_RADIUS = 0.45;
export const COOLER_SLOW_PERCENT = 45;
export const COOLER_SLOW_DURATION = 4;
export const COOLER_BARRICADE_X = 9;
export const COOLER_CRATE_HP = 50;
