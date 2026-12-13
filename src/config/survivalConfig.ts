export const STREET = {
  halfWidth: 6, start: -3, end: 69,
  stop: { x: 1.5, y: 64 }, stopRadius: 3.35, wait: 25, rushAfter: 14,
  speed: 3.7, reach: 1.85, punchInterval: 0.69, hp: 100,
  choiceSpeed: 0.16, maxEnemies: 28, reinforcementsPerBlock: 8,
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
    effects: ['Caramelo atrai moedas a 3 m.', 'Atração de moedas até 4,5 m.', 'Atração de moedas até 6 m.', 'Alcance de 7 m e você também atrai a 4 m.'],
  },
  mao: {
    name: 'Mão pesada',
    effects: ['Soco de 27 de dano, inclusive nas caixas.', 'Soco de 34 de dano.', 'Soco de 41 de dano.', 'Soco de 48. Dano duplo em caixotes.'],
  },
  gelo: {
    name: 'Copo gelado',
    effects: ['Soco desacelera 40% por 2 s. Mordida dobra.', 'Desacelera 55% por 2,5 s.', 'Desacelera 65% por 3 s.', 'Cada soco congela por 0,45 s antes da lentidão.'],
  },
  troco: {
    name: 'Troco quente',
    effects: ['Moedas aceleram socos e latinhas em 30% por 3 s.', 'Acelera 45% por 4 s.', 'Acelera 60% por 5 s.', 'Acelera 80% por 6 s.'],
  },
  mordida: {
    name: 'Mordida dupla',
    effects: ['Caramelo morde 2 alvos por 19 de dano.', 'Morde 3 alvos por 23.', 'Morde 4 alvos por 27.', 'Morde 4 por 31 e paralisa por 0,4 s.'],
  },
  roda: {
    name: 'Abre a roda',
    effects: ['+0,4 m de alcance e empurrão mais forte.', 'Mais 0,4 m e empurrão maior.', 'Mais 0,4 m e empurrão maior.', 'Mais 0,4 m. Abra caminho com o dobro de força.'],
  },
  lata: {
    name: 'Latinha giratória',
    effects: ['Uma latinha gira e causa 15 de dano.', 'Duas latinhas em órbita.', 'Três latinhas em órbita.', 'Três latinhas de 23 de dano giram 30% mais rápido.'],
  },
  lanche: {
    name: 'Pastel da feira',
    effects: ['Cura 15 agora e 1 a cada 4 moedas.', 'Cura 18 agora e 2 a cada 4 moedas.', 'Cura 21 agora e 3 a cada 4 moedas.', 'Cura 24 agora e 4 a cada 4 moedas. Ganhe um escudo.'],
  },
} as const;
export type Power = keyof typeof POWERS;
export const POWER_IDS = Object.keys(POWERS) as Power[];
export const RANKS = ['I', 'II', 'III', 'IV'];

// A combo needs both powers and four ranks between them.
export const COMBOS = {
  cashback: { pair: ['faro', 'troco'], name: 'Troco em dobro', effect: 'Cada 5ª moeda solta uma onda de 22 de dano.' },
  impacto: { pair: ['mao', 'roda'], name: 'Chega pra lá', effect: 'A cada 3 socos, onda de choque até 1,3 m além do alcance.' },
  granizo: { pair: ['gelo', 'mordida'], name: 'Quebra-gelo', effect: 'Morder um alvo lento espalha gelo e 20 de dano.' },
  lata: { pair: ['troco', 'lata'], name: 'Latinha elétrica', effect: 'Com Troco ativo, cada acerto salta para outro alvo.' },
  escudo: { pair: ['lanche', 'faro'], name: 'Marmita reserva', effect: 'Cada 12 moedas protegem contra um golpe.' },
  nevasca: { pair: ['gelo', 'roda'], name: 'Frente fria', effect: 'A cada 3 socos, congele a roda por 0,7 s.' },
} as const satisfies Record<string, { pair: [Power, Power]; name: string; effect: string }>;
export type Combo = keyof typeof COMBOS;
export const COMBO_IDS = Object.keys(COMBOS) as Combo[];

export const ITEMS = {
  caldo: { name: 'Caldo de cana', effect: '+28 de vida', color: '#ff6477', seconds: 0 },
  cafe: { name: 'Cafezinho', effect: '+35% de velocidade e mais empurrão', color: '#ffdc60', seconds: 8 },
  espuma: { name: 'Canhão de espuma', effect: 'Rajadas automáticas dão dano e lentidão em área', color: '#52deff', seconds: 7 },
  pimenta: { name: 'Pimenta braba', effect: '+60% no soco e −25% de velocidade', color: '#ff9142', seconds: 9 },
  fiado: { name: 'Fiado', effect: '+6 moedas e 4 cobradores atrás de você', color: '#cf9dff', seconds: 0 },
} as const;
export type StreetItem = keyof typeof ITEMS;
export const STREET_ITEMS = [
  { x: 0, y: 4.6, kind: 'cafe' },
  { x: -3, y: 13, kind: 'pimenta' }, { x: 3, y: 13, kind: 'fiado' },
  { x: 2.4, y: 23, kind: 'caldo' }, { x: -3.4, y: 24, kind: 'espuma' },
  { x: -2.8, y: 33, kind: 'caldo' }, { x: 3.4, y: 33, kind: 'cafe' },
  { x: -3.8, y: 42, kind: 'fiado' }, { x: 2.6, y: 42, kind: 'pimenta' },
  { x: 3.1, y: 51, kind: 'espuma' }, { x: -2.2, y: 51, kind: 'caldo' },
  { x: -2.6, y: 61, kind: 'pimenta' }, { x: 4.7, y: 63, kind: 'caldo' },
  { x: 0, y: 66.4, kind: 'espuma' },
] satisfies { x: number; y: number; kind: StreetItem }[];
