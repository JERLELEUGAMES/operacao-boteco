import { GRID_ROWS, colToLogicalX } from '../config/gameConfig';

export const MOSAIC_ROW = 2;
export const MOSAIC_X = colToLogicalX(4);
export const MOSAIC_ROWS = [MOSAIC_ROW, MOSAIC_ROW - 1, MOSAIC_ROW + 1] as const;

export const SIDEWALK_EXPERIMENTS = {
  sinuca: { title: 'Sinuca de calçada', firstTurn: 0, defaultRow: 2 },
  portas: { title: 'Portas de enrolar em contrapeso', firstTurn: 1, defaultRow: 1 },
  mosaico: { title: 'Mosaico da calçada', firstTurn: 1, defaultRow: MOSAIC_ROW },
} as const;

export type SidewalkKind = keyof typeof SIDEWALK_EXPERIMENTS;

export interface SidewalkSetup {
  kind: SidewalkKind;
  row: number;
}

export const CARAVAN_GATES = [1, 3] as const;

export const SHOT_START = { x: 0.5, row: 2 };
export const SHOT_END_X = 7.5;
export const BANK_ROW = -0.5;
export const SHOT_DURATION = 0.85;
export const SHOT_BARRICADE_HP = 90;

export function getShotPath(targetRow: number) {
  // Reflect the target across the bench to find the point of impact.
  const fraction = (SHOT_START.row - BANK_ROW) / (SHOT_START.row + targetRow - 2 * BANK_ROW);
  const bounce = { x: SHOT_START.x + (SHOT_END_X - SHOT_START.x) * fraction, row: BANK_ROW };
  return [SHOT_START, bounce, { x: SHOT_END_X, row: targetRow }] as const;
}

export function getShotPosition(targetRow: number, elapsed: number) {
  const [start, bounce, end] = getShotPath(targetRow);
  const x = start.x + (end.x - start.x) * Math.min(1, elapsed / SHOT_DURATION);
  const [a, b] = x <= bounce.x ? [start, bounce] : [bounce, end];
  return { x, row: a.row + (b.row - a.row) * (x - a.x) / (b.x - a.x) };
}

export function isSidewalkKind(value: unknown, turnIndex: number): value is SidewalkKind {
  return typeof value === 'string' && Object.hasOwn(SIDEWALK_EXPERIMENTS, value)
    && turnIndex >= SIDEWALK_EXPERIMENTS[value as SidewalkKind].firstTurn;
}

export function isSidewalkRow(kind: SidewalkKind, row: unknown): row is number {
  if (kind === 'portas') return CARAVAN_GATES.some((lane) => lane === row);
  if (kind === 'mosaico') return MOSAIC_ROWS.some((lane) => lane === row);
  return typeof row === 'number' && Number.isInteger(row) && row >= 0 && row < GRID_ROWS;
}
