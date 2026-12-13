import type { EnemyType } from './enemiesConfig';

type Period = {
  title: string;
  hint: string;
  delay: number;
  line: [number, EnemyType][];
  kicks: { time: number; row: number }[];
};
export const PERIODS: Period[] = [
  {
    kicks: [{ time: 10, row: 4 }],
    title: '1º tempo',
    hint: 'A torcida vem em peso pelo meio. Reforce a faixa 3.',
    delay: 1.05,
    line: [
      [2, 'professora'],
      [2, 'van'],
      [0, 'esposa'],
      [4, 'cunhado'],
      [2, 'tia'],
      [2, 'sogra'],
      [0, 'amante'],
      [4, 'filho'],
      [2, 'mecanico'],
      [2, 'esposa'],
      [4, 'tia'],
      [0, 'esposa'],
    ],
  },
  {
    kicks: [
      { time: 8, row: 1 },
      { time: 16, row: 3 },
    ],
    title: '2º tempo',
    hint: 'Virada de lado! Olho nas duplas das faixas 2 e 4.',
    delay: 0.83,
    line: [
      [1, 'sogra'],
      [1, 'mecanico'],
      [3, 'professora'],
      [3, 'van'],
      [2, 'amante'],
      [4, 'esposa'],
      [1, 'filho'],
      [3, 'sogra'],
      [0, 'vizinha'],
      [3, 'mecanico'],
      [1, 'cunhado'],
      [1, 'tia'],
      [4, 'esposa'],
      [0, 'amante'],
      [3, 'filho'],
      [1, 'amante'],
      [2, 'esposa'],
    ],
  },
  {
    kicks: [
      { time: 7, row: 0 },
      { time: 14, row: 4 },
      { time: 21, row: 2 },
    ],
    title: 'Acréscimos',
    hint: 'Dois ônibus nas pontas! Use rajadas e troque a faixa do bandeirão.',
    delay: 0.58,
    line: [
      [0, 'sogra'],
      [0, 'mecanico'],
      [0, 'tia'],
      [4, 'sogra'],
      [4, 'professora'],
      [4, 'van'],
      [2, 'sogra'],
      [1, 'esposa'],
      [3, 'amante'],
      [0, 'cunhado'],
      [4, 'mecanico'],
      [2, 'tia'],
      [1, 'vizinha'],
      [3, 'esposa'],
      [0, 'sogra'],
      [4, 'sogra'],
      [2, 'mecanico'],
      [1, 'filho'],
      [3, 'cunhado'],
      [2, 'esposa'],
      [0, 'tia'],
      [4, 'amante'],
      [0, 'esposa'],
      [4, 'filho'],
    ],
  },
];
export const KICKOFF_FUNDS = 650;
export const FLAG_DELAY = 4;
export const KICK_WARNING = 6;
