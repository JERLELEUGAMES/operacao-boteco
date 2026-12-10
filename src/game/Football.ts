export interface FootballPoint {
  x: number;
  y: number;
}

export interface FootballShot {
  button: FootballPoint;
  ball: FootballPoint;
  result: 'miss' | 'short' | 'wide' | 'save' | 'goal';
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

const KEEPER_POSITIONS = [100, 70, 129];
export const FOOTBALL_ATTEMPTS = KEEPER_POSITIONS.length;

export function getKeeperPosition(attempt: number): number {
  return KEEPER_POSITIONS[attempt % FOOTBALL_ATTEMPTS];
}

function advance(point: FootballPoint, direction: FootballPoint, distance: number): FootballPoint {
  return { x: point.x + direction.x * distance, y: point.y + direction.y * distance };
}

function distanceToEdge(point: FootballPoint, direction: FootballPoint, radius: number): number {
  const horizontal = direction.x >= 0 ? FIELD_WIDTH - radius - point.x : point.x - radius;
  const vertical = direction.y >= 0 ? FIELD_HEIGHT - radius - point.y : point.y - radius;
  return Math.min(horizontal / Math.abs(direction.x), vertical / Math.abs(direction.y));
}

export function getFootballShot(push: FootballPoint, attempt: number): FootballShot | null {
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
  const toKeeper = (KEEPER_X - BALL_START.x) / direction.x;
  const keeperY = getKeeperPosition(attempt);
  if (reach >= toKeeper && Math.abs(advance(BALL_START, direction, toKeeper).y - keeperY) <= KEEPER_HALF_HEIGHT + BALL_RADIUS) {
    return { button, ball: advance(BALL_START, direction, toKeeper), result: 'save' };
  }

  const toGoal = (GOAL_X - BALL_START.x) / direction.x;
  if (reach < toGoal) return { button, ball: advance(BALL_START, direction, reach), result: 'short' };

  const ball = advance(BALL_START, direction, toGoal);
  const insidePosts = Math.abs(ball.y - FIELD_HEIGHT / 2) <= GOAL_HALF_HEIGHT - BALL_RADIUS;
  return { button, ball, result: insidePosts ? 'goal' : 'wide' };
}
