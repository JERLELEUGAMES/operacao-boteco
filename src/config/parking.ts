export const PARK_WIDTH = 8;
export const PARK_HEIGHT = 5;
export const ROAD = 2 * PARK_WIDTH;
export const EXIT = ROAD + PARK_WIDTH - 1;
export const LAST_ROUND = 12;
export const TICKETS = [3, 38];
export const BARRIERS = [2, 13, 26, 32, 7];
export const CREW = [
  {
    type: 'cadeira',
    start: 17,
    hp: 5,
    name: 'Grandão',
    skill: 'Empurrão',
    desc: '2 de dano no vizinho e empurra uma casa. +1 se bater em algo.',
  },
  {
    type: 'copo',
    start: 8,
    hp: 3,
    name: 'Véio',
    skill: 'Poça',
    desc: '1 de dano e paralisa os oito vizinhos por uma rodada.',
  },
  {
    type: 'latinha',
    start: 25,
    hp: 3,
    name: 'Rei',
    skill: 'Rajada',
    desc: '2 de dano em linha reta até quatro casas. Atravessa a turma.',
  },
] as const;
export const ARRIVALS = [
  { turn: 1, pos: 19, type: 'cunhado', hp: 4 },
  { turn: 1, pos: 11, type: 'tia', hp: 2 },
  { turn: 1, pos: 28, type: 'sogra', hp: 5 },
  { turn: 1, pos: 22, type: 'cunhado', hp: 4 },
  { turn: 2, pos: 6, type: 'tia', hp: 2 },
  { turn: 3, pos: 37, type: 'cunhado', hp: 4 },
  { turn: 4, pos: 23, type: 'sogra', hp: 6 },
  { turn: 5, pos: 14, type: 'tia', hp: 2 },
  { turn: 6, pos: 31, type: 'cunhado', hp: 4 },
  { turn: 7, pos: 15, type: 'sogra', hp: 5 },
] as const;
