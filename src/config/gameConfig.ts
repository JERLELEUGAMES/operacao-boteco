export const GRID_ROWS = 5;
export const GRID_COLS = 9;
export const TILE_SIZE = 1.65;

/** Logical X coordinate where the boteco door/counter boundary sits */
export const BOTECO_LINE_X = 0.0;
/** Logical X coordinate where enemies enter from the street on the right */
export const ENEMY_SPAWN_X = 9.4;

export const INITIAL_GORJETAS = 200;
export const INITIAL_LIVES = 3;

export const PICKUP_VALUE = 10;
export const PICKUP_SPAWN_INTERVAL = 7.5; // seconds
export const PICKUP_LIFETIME = 15; // real seconds of play, also at 2×
export const MAX_PICKUPS_PER_WAVE = 15;
export const SNACK_LIFETIME = 4;
export const SNACKS = ['coxinha', 'pastel', 'conserva'] as const;

export const TASK_REWARD_FICHAS = 25;
export const SELL_REFUND_RATIO = 0.6;

export const VICTORY_ANIM_DURATION = 2.4; // seconds before Victory modal appears

export function colToLogicalX(col: number): number {
  return col + 0.5;
}

export function logicalToWorldX(logicalX: number): number {
  return (logicalX - GRID_COLS / 2) * TILE_SIZE;
}

export function rowToWorldZ(row: number): number {
  return (row - (GRID_ROWS - 1) / 2) * TILE_SIZE;
}
