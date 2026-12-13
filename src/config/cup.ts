export const CUP_TABLES = [
  {
    name: 'Quartas',
    shots: 5,
    balls: [
      [216, 220],
      [116, 118],
      [625, 307],
    ],
  },
  {
    name: 'Semifinal',
    shots: 6,
    balls: [
      [195, 245],
      [400, 98],
      [600, 158],
      [533, 338],
    ],
  },
  {
    name: 'Final',
    shots: 8,
    balls: [
      [180, 220],
      [328, 105],
      [652, 312],
      [595, 130],
      [416, 278],
    ],
  },
] as const;
export const BALL_NUMBERS = [0, 1, 3, 2, 8];
export const BALL_COLORS = ['#fffef1', '#ffc52b', '#ea4434', '#2977db', '#1c1d2d'];
export const POOL_RADIUS = 17;
export const HOLES = [
  [8, 8],
  [400, 2],
  [792, 8],
  [8, 432],
  [400, 438],
  [792, 432],
];
