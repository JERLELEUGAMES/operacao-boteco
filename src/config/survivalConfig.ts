export const STREET = {
  halfWidth: 6, start: -3, end: 69,
  stop: { x: 1.5, y: 64 }, stopRadius: 3.35, wait: 25,
  speed: 3.7, reach: 1.85, punchInterval: 0.69, hp: 100,
  maxEnemies: 23,
} as const;

// Each character is a two-metre section, from the left sidewalk to the right.
export const BARRIERS = [
  { y: 8, layout: '221122' },
  { y: 18, layout: '11223.' },
  { y: 28, layout: '132231' },
  { y: 37, layout: '.33221' },
  { y: 46, layout: '231233' },
  { y: 55, layout: '332213' },
] as const;

export const PURSUERS = {
  tia: { hp: 24, speed: 1.9, hit: 6 },
  cunhado: { hp: 40, speed: 2.15, hit: 7 },
  filho: { hp: 21, speed: 3.35, hit: 5 },
  sogra: { hp: 73, speed: 1.58, hit: 10 },
};
export type Pursuer = keyof typeof PURSUERS;

export const ALLIES = {
  copo: { name: 'Véio do Copo', detail: 'Deixa a turma lenta em área. Combina com Mordida dupla.' },
  pedrada: { name: 'Tio da Pedrada', detail: 'Acerta o grupo mais próximo. Dano extra em quem estiver lento.' },
};
export type Ally = keyof typeof ALLIES;
export const POSTS = [
  { x: -1.15, y: 64, label: 'Esquerda' },
  { x: 1.5, y: 66.65, label: 'Fundo' },
  { x: 4.15, y: 64, label: 'Direita' },
];

export const POWERS = {
  faro: {
    name: 'Faro de ouro',
    effects: ['Caramelo atrai moedas a até 4 m.', 'Caramelo atrai moedas a até 7 m.'],
    combo: 'Ativa Troco quente de longe.',
  },
  mao: {
    name: 'Mão pesada',
    effects: ['Cada soco causa 30 de dano em vez de 20.', 'Cada soco causa 40 de dano.'],
    combo: 'Também quebra caixotes mais rápido.',
  },
  gelo: {
    name: 'Copo gelado',
    effects: ['Soco reduz a velocidade em 45% por 2 s.', 'Soco reduz a velocidade em 70% por 3 s.'],
    combo: 'Aumenta o dano da mordida e da Pedrada.',
  },
  troco: {
    name: 'Troco quente',
    effects: ['Cada moeda acelera os socos em 50% por 4 s.', 'Cada moeda dobra o ritmo dos socos por 6 s.'],
    combo: 'Faro de ouro mantém o embalo.',
  },
  mordida: {
    name: 'Mordida dupla',
    effects: ['Caramelo morde mais rápido e causa 19 de dano em até 2 alvos.', 'Mordida ainda mais rápida com 23 de dano em até 3 alvos.'],
    combo: 'Mordidas causam o dobro de dano em alvos lentos.',
  },
  roda: {
    name: 'Abre a roda',
    effects: ['Aumenta o alcance dos socos em 0,6 m.', 'Mais 0,6 m de alcance nos socos.'],
    combo: 'Espalha o efeito do Copo gelado.',
  },
  lata: {
    name: 'Latinha giratória',
    effects: ['Uma latinha gira ao seu redor e acerta a turma.', 'Duas latinhas giram ao seu redor.'],
    combo: 'Gira mais rápido com Troco quente.',
  },
  lanche: {
    name: 'Pastel da feira',
    effects: ['Recupere 20 de vida e mais 1 a cada 3 moedas.', 'Recupere 30 de vida e mais 2 a cada 3 moedas.'],
    combo: 'As moedas do Caramelo também curam.',
  },
} as const;
export type Power = keyof typeof POWERS;
export const POWER_IDS = Object.keys(POWERS) as Power[];
