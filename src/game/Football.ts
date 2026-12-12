export interface FootballPoint {
  x: number;
  y: number;
}

export interface FootballShot {
  button: FootballPoint;
  ball: FootballPoint;
  result: 'miss' | 'short' | 'wide' | 'block' | 'save' | 'goal';
}

export const FIELD_WIDTH = 320;
export const FIELD_HEIGHT = 200;
export const BUTTON_START = { x: 68, y: 100 };
export const BUTTON_RADIUS = 13;
export const BALL_START = { x: 118, y: 100 };
export const BALL_RADIUS = 7;
export const GOAL_X = 278;
export const GOAL_HALF_HEIGHT = 43;
export const KEEPER_X = 264;
export const KEEPER_HALF_HEIGHT = 13;
export const MAX_PULL = 56;

export const DEFENDER_X = 226;
export const DEFENSES = [
  { keeperY: 100, defenderY: 129 },
  { keeperY: 70, defenderY: 129 },
  { keeperY: 100, defenderY: 71 },
] as const;
type Defense = typeof DEFENSES[number];
export const FOOTBALL_ATTEMPTS = DEFENSES.length;
export const GOAL_TARGET = 2;

export function shuffle<T>(items: readonly T[]): T[] {
  const order = [...items];
  for (let i = order.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [order[i], order[j]] = [order[j], order[i]];
  }
  return order;
}

export const SECTORS = ['Alto', 'Meio', 'Baixo'] as const;
export type Sector = typeof SECTORS[number];

export function sectorY(sector: Sector) {
  return FIELD_HEIGHT / 2 + (SECTORS.indexOf(sector) - 1) * 29;
}

// The rival commits to the indicated line before the player moves the keeper.
export function rivalShot(target: Sector, keeper: Sector): FootballShot {
  const slope = (sectorY(target) - BALL_START.y) / (GOAL_X - BALL_START.x);
  const saved = Math.abs(BALL_START.y + slope * (KEEPER_X - BALL_START.x) - sectorY(keeper))
    <= KEEPER_HALF_HEIGHT + BALL_RADIUS;
  const x = saved ? KEEPER_X : GOAL_X;
  return {
    result: saved ? 'save' : 'goal',
    button: { x: BALL_START.x - BALL_RADIUS - BUTTON_RADIUS, y: BALL_START.y },
    ball: { x, y: BALL_START.y + slope * (x - BALL_START.x) },
  };
}

export function footballOutcome(attempts: number, goals: number, rivals = 0): boolean | null {
  if (rivals >= GOAL_TARGET) return false;
  if (goals >= GOAL_TARGET) return true;
  if (goals + FOOTBALL_ATTEMPTS - attempts < GOAL_TARGET) return false;
  return null;
}

function advance(point: FootballPoint, direction: FootballPoint, distance: number): FootballPoint {
  return { x: point.x + direction.x * distance, y: point.y + direction.y * distance };
}

function distanceToEdge(point: FootballPoint, direction: FootballPoint, radius: number): number {
  const horizontal = direction.x >= 0 ? FIELD_WIDTH - radius - point.x : point.x - radius;
  const vertical = direction.y >= 0 ? FIELD_HEIGHT - radius - point.y : point.y - radius;
  return Math.min(horizontal / Math.abs(direction.x), vertical / Math.abs(direction.y));
}

export function getFootballShot(push: FootballPoint, { keeperY, defenderY }: Defense): FootballShot | null {
  const pull = Math.hypot(push.x, push.y);
  if (pull < 10) return null;

  const direction = { x: push.x / pull, y: push.y / pull };
  const distance = Math.min(pull, MAX_PULL) * 3.7;
  const miss: FootballShot = {
    button: advance(BUTTON_START, direction, Math.min(distance, distanceToEdge(BUTTON_START, direction, BUTTON_RADIUS))),
    ball: BALL_START,
    result: 'miss',
  };

  const separation = BALL_START.x - BUTTON_START.x;
  const offset = separation * direction.y;
  const hitRadius = BALL_RADIUS + BUTTON_RADIUS;
  if (direction.x <= 0 || Math.abs(offset) >= hitRadius) return miss;

  // Find where the moving button first touches the ball along the shot line.
  const contact = separation * direction.x - Math.sqrt(hitRadius ** 2 - offset ** 2);
  if (contact >= distance) return miss;

  const button = advance(BUTTON_START, direction, contact);
  const reach = Math.min((distance - contact) * 1.25, distanceToEdge(BALL_START, direction, BALL_RADIUS));
  // Project the opposing button onto the shot and stop at the first contact.
  const dx = DEFENDER_X - BALL_START.x;
  const dy = defenderY - BALL_START.y;
  const perpendicular = dx * direction.y - dy * direction.x;
  if (Math.abs(perpendicular) <= hitRadius) {
    const toDefender = dx * direction.x + dy * direction.y - Math.sqrt(hitRadius ** 2 - perpendicular ** 2);
    if (reach >= toDefender) return { button, ball: advance(BALL_START, direction, toDefender), result: 'block' };
  }

  const toKeeper = (KEEPER_X - BALL_START.x) / direction.x;
  if (reach >= toKeeper && Math.abs(advance(BALL_START, direction, toKeeper).y - keeperY) <= KEEPER_HALF_HEIGHT + BALL_RADIUS) {
    return { button, ball: advance(BALL_START, direction, toKeeper), result: 'save' };
  }

  const toGoal = (GOAL_X - BALL_START.x) / direction.x;
  if (reach < toGoal) return { button, ball: advance(BALL_START, direction, reach), result: 'short' };

  const ball = advance(BALL_START, direction, toGoal);
  const insidePosts = Math.abs(ball.y - FIELD_HEIGHT / 2) <= GOAL_HALF_HEIGHT - BALL_RADIUS;
  return { button, ball, result: insidePosts ? 'goal' : 'wide' };
}
