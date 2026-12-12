import type { EnemyType } from './enemiesConfig';

export interface BossReinforcement {
  hpFraction: number;
  row: number;
  count: number;
}

export const BOSS_REINFORCEMENT_WARNING = 2.2;

export interface BossWaveInfo {
  name: string;
  hp: number;
  row?: number;
  speed: number;
  tintHex: number;
  arrivalBanner: string;
  behavior: 'scream' | 'fine' | 'shield' | 'half-caravan' | 'alternating-caravan' | 'final';
  strategy: string;
  shieldHp?: number;
  reinforcements?: readonly BossReinforcement[];
  isFinalBoss?: boolean;
}

interface WaveDetails {
  waveNumber: number;
  title: string;
  subtitle: string;
  spawnInterval: number;
  lanes?: readonly number[];
  /** Two members of the regular lineup open the wave together in one lane. */
  openingPair?: readonly [EnemyType, EnemyType];
  compactCaravana?: boolean;
  sograArmor?: number;
  coolerAvailable?: boolean;
  isBossWave?: boolean;
  bossInfo?: BossWaveInfo;
}

export type WaveConfig = WaveDetails & (
  | { lineup: ReadonlyArray<{ type: EnemyType; row: number }>; enemies?: never; caravanaCount?: never }
  | { lineup?: never; enemies: Partial<Record<EnemyType, number>>; caravanaCount?: number }
);

export const WAVES_PER_TURN = 5;

export const WAVES_CONFIG: WaveConfig[] = [
  {
    waveNumber: 1,
    title: 'Abertura do boteco',
    subtitle: 'A Esposa vem pelo meio. Posicione uma defesa no corredor 3.',
    lineup: [
      { type: 'esposa', row: 2 },
      { type: 'esposa', row: 2 },
    ],
    spawnInterval: 2.4,
    coolerAvailable: true,
  },
  {
    waveNumber: 2,
    title: 'Dois corredores',
    subtitle: 'Reforce o meio ou cubra o corredor 1. O grupo maior vem pelo meio.',
    lineup: [
      { type: 'esposa', row: 2 },
      { type: 'esposa', row: 2 },
      { type: 'esposa', row: 0 },
      { type: 'esposa', row: 2 },
      { type: 'esposa', row: 2 },
    ],
    spawnInterval: 1.2,
    coolerAvailable: true,
  },
  {
    waveNumber: 3,
    title: 'Salto alto',
    subtitle: 'A Amante é mais rápida que a Esposa.',
    lineup: [
      { type: 'amante', row: 0 },
      { type: 'esposa', row: 2 },
      { type: 'amante', row: 2 },
      { type: 'esposa', row: 0 },
      { type: 'esposa', row: 2 },
    ],
    spawnInterval: 1.8,
  },
  {
    waveNumber: 4,
    title: 'Bolsa pesada',
    subtitle: 'A Sogra aguenta mais pancadas. Prepare uma defesa para o corredor 5.',
    lineup: [
      { type: 'sogra', row: 4 },
      { type: 'esposa', row: 0 },
      { type: 'amante', row: 2 },
      { type: 'esposa', row: 2 },
    ],
    spawnInterval: 2.1,
  },
  {
    waveNumber: 5,
    title: 'A Tia do Zap',
    subtitle: 'A chefe paralisa as torres do seu corredor. Vença o turno para liberar o Copo.',
    lineup: [
      { type: 'esposa', row: 0 },
      { type: 'amante', row: 4 },
      { type: 'chefe', row: 2 },
      { type: 'esposa', row: 4 },
      { type: 'esposa', row: 2 },
    ],
    spawnInterval: 1.8,
    isBossWave: true,
    bossInfo: {
      name: 'A Tia do Zap',
      hp: 720,
      speed: 0.27,
      tintHex: 0x9333ea,
      arrivalBanner: 'A TIA DO ZAP CHEGOU! TODO MUNDO DISFARÇA!',
      behavior: 'scream',
      strategy: 'Quando avisar que vai gritar, prepare-se para perder os ataques do corredor dela por 2 segundos.',
    },
  },
  {
    waveNumber: 6,
    title: 'Saída da escola',
    subtitle: 'A Professora acelera o Tio da Van. Use o Copo para segurar a dupla.',
    openingPair: ['professora', 'van'],
    enemies: {
      esposa: 1, amante: 2, vizinha: 2, filho: 4,
      van: 2, professora: 1,
    },
    spawnInterval: 2.6,
  },
  {
    waveNumber: 7,
    title: 'Reunião de família',
    subtitle: 'A Tia da Rifa vem na frente. Derrube o Cunhado antes que ele encoste.',
    openingPair: ['tia', 'cunhado'],
    enemies: {
      esposa: 5, amante: 2, sogra: 2, vizinha: 2, filho: 2,
      tia: 1, cunhado: 2,
    },
    spawnInterval: 2.45,
  },
  {
    waveNumber: 8,
    title: 'O Kadett saiu da oficina',
    subtitle: 'O Mecânico recupera a vida de quem está perto. Concentre os ataques no Filho.',
    openingPair: ['filho', 'mecanico'],
    enemies: {
      esposa: 5, amante: 3, sogra: 3, vizinha: 2, filho: 2,
      van: 1, professora: 1, mecanico: 2,
    },
    spawnInterval: 2.35,
  },
  {
    waveNumber: 9,
    title: 'Carona pra família',
    subtitle: 'A Professora dá o pique e a família toda vem atrás.',
    openingPair: ['professora', 'cunhado'],
    enemies: {
      esposa: 7, amante: 3, sogra: 3, vizinha: 2, filho: 2,
      van: 1, professora: 1, tia: 1, cunhado: 1, mecanico: 1,
    },
    spawnInterval: 2.25,
    caravanaCount: 4,
  },
  {
    waveNumber: 10,
    title: 'CHEFE: A SÍNDICA DO PRÉDIO!',
    subtitle: 'Veio aplicar multa de barulho no boteco!',
    enemies: {
      chefe: 1, esposa: 4, amante: 2, sogra: 2, vizinha: 1,
      van: 1, tia: 1, cunhado: 1,
    },
    spawnInterval: 2.2,
    isBossWave: true,
    bossInfo: {
      name: 'A Síndica do Prédio',
      hp: 1650,
      speed: 0.2,
      tintHex: 0x0f766e,
      arrivalBanner: 'A SÍNDICA VEIO MULTAR O BOTECO!',
      behavior: 'fine',
      strategy: 'Ela avisa antes de paralisar a torre que mais disparou desde a chegada dela. Tenha uma segunda torre pronta para manter a defesa.',
    },
  },
  {
    waveNumber: 11,
    title: 'Aluguel atrasado',
    subtitle: 'O Dono do Imóvel resiste a empurrões. O Eletricista desliga a primeira torre que atingir.',
    openingPair: ['proprietario', 'eletricista'],
    enemies: {
      esposa: 7, amante: 4, sogra: 3, vizinha: 2, filho: 3,
      tia: 1, cunhado: 1, mecanico: 1, proprietario: 1, eletricista: 2,
    },
    spawnInterval: 2.1,
    caravanaCount: 4,
  },
  {
    waveNumber: 12,
    sograArmor: 16,
    title: 'Sogras em Dobro',
    subtitle: 'As Sogras chegam blindadas. Prefira golpes pesados para derrubá-las.',
    enemies: {
      esposa: 9, amante: 4, sogra: 5, vizinha: 4, filho: 3,
      van: 1, cunhado: 1, mecanico: 1, eletricista: 1,
    },
    spawnInterval: 2.0,
  },
  {
    waveNumber: 13,
    title: 'Juros sobre juros',
    subtitle: 'O Agiota dispara na metade do caminho. A Vizinha já contou onde você está.',
    openingPair: ['vizinha', 'agiota'],
    enemies: {
      esposa: 8, amante: 5, sogra: 5, vizinha: 3, filho: 3,
      van: 1, professora: 1, mecanico: 1, eletricista: 1, agiota: 3,
    },
    spawnInterval: 1.9,
    caravanaCount: 4,
  },
  {
    waveNumber: 14,
    sograArmor: 16,
    title: 'Pressão Máxima!',
    subtitle: 'Combine poças de cerveja com o dano da Pedrada.',
    enemies: {
      esposa: 10, amante: 5, sogra: 6, vizinha: 3, filho: 4,
      van: 1, tia: 1, cunhado: 1, mecanico: 1, eletricista: 1, agiota: 2,
    },
    spawnInterval: 1.8,
    caravanaCount: 5,
  },
  {
    waveNumber: 15,
    title: 'CHEFE: A SOGRA SUPREMA!',
    subtitle: 'Com a maior bolsa do bairro inteiro!',
    enemies: {
      chefe: 1, esposa: 4, amante: 3, sogra: 3, vizinha: 2, filho: 2,
      tia: 1, cunhado: 1, eletricista: 1, agiota: 1,
    },
    spawnInterval: 1.9,
    isBossWave: true,
    bossInfo: {
      name: 'A Sogra Suprema',
      row: 4,
      hp: 1835,
      speed: 0.17,
      tintHex: 0x0d9488,
      arrivalBanner: 'A SOGRA SUPREMA CHEGOU! SEGURA AS CADEIRAS!',
      behavior: 'shield',
      strategy: 'Quebre a bolsa blindada para começar a tirar vida da chefe. Concentre ataques no corredor dela.',
      shieldHp: 240,
    },
  },
  {
    waveNumber: 16,
    compactCaravana: true,
    title: 'Caravana abre caminho',
    subtitle: 'As esposas marcham juntas. Posicione uma Latinha no corredor da caravana.',
    enemies: {
      esposa: 9, amante: 5, sogra: 6, vizinha: 3, filho: 3,
      van: 1, professora: 1, tia: 1, cunhado: 2, mecanico: 1, eletricista: 2, agiota: 2,
    },
    spawnInterval: 1.75,
    caravanaCount: 5,
  },
  {
    waveNumber: 17,
    compactCaravana: true,
    title: 'Blitz do Bairro',
    subtitle: 'Um pelotão compacto de Esposas se junta ao ataque pelos corredores!',
    enemies: { esposa: 13, amante: 8, sogra: 6, vizinha: 6, filho: 6 },
    spawnInterval: 1.7,
    caravanaCount: 5,
  },
  {
    waveNumber: 18,
    title: 'Rateio do churrasco',
    subtitle: 'O Cunhado quer o Pix da carne. A Professora dá um gás na cobrança.',
    openingPair: ['professora', 'cunhado'],
    enemies: {
      esposa: 9, amante: 6, sogra: 6, vizinha: 4, filho: 4,
      van: 1, professora: 1, tia: 2, cunhado: 2, mecanico: 1, proprietario: 1, eletricista: 2, agiota: 2,
    },
    spawnInterval: 1.65,
  },
  {
    waveNumber: 19,
    compactCaravana: true,
    title: 'Véspera da pensão',
    subtitle: 'O Agiota trouxe o Mecânico. Acerte os dois com a Latinha.',
    openingPair: ['agiota', 'mecanico'],
    enemies: {
      esposa: 10, amante: 7, sogra: 6, vizinha: 4, filho: 5,
      van: 2, professora: 1, tia: 1, cunhado: 1, mecanico: 2, proprietario: 1, eletricista: 1, agiota: 3,
    },
    spawnInterval: 1.6,
    caravanaCount: 5,
  },
  {
    waveNumber: 20,
    title: 'CHEFE: A EX-MULHER FURIOSA!',
    subtitle: 'Veio cobrar a pensão atrasada no balcão!',
    enemies: {
      chefe: 1, esposa: 4, amante: 4, sogra: 3, vizinha: 3, filho: 2,
      van: 1, professora: 1, tia: 1, mecanico: 1, eletricista: 1, agiota: 1,
    },
    spawnInterval: 1.7,
    isBossWave: true,
    bossInfo: {
      name: 'A Ex-Mulher Furiosa',
      row: 1,
      hp: 2650,
      speed: 0.20,
      tintHex: 0xbe123c,
      arrivalBanner: 'A EX-MULHER APARECEU! CORRAM PRO BALCÃO!',
      behavior: 'half-caravan',
      strategy: 'À meia-vida, chama uma caravana no corredor 2. Uma Latinha pode acertar várias Esposas de uma vez.',
      reinforcements: [{ hpFraction: 0.5, row: 1, count: 3 }],
    },
  },
  {
    waveNumber: 21,
    lanes: [3, 4],
    title: 'Vistoria no imóvel',
    subtitle: 'O Dono do Imóvel chegou. Guarde fichas para cobrir o outro lado na próxima onda.',
    enemies: {
      esposa: 7, amante: 4, sogra: 4, vizinha: 3, filho: 3,
      van: 1, tia: 1, cunhado: 1, mecanico: 1, proprietario: 1, eletricista: 2, agiota: 2,
    },
    spawnInterval: 1.65,
  },
  {
    waveNumber: 22,
    lanes: [0, 1],
    compactCaravana: true,
    title: 'Fila na secretaria',
    subtitle: 'A Professora e o Tio da Van mudaram de lado. Cubra os dois corredores.',
    openingPair: ['professora', 'van'],
    enemies: {
      esposa: 8, amante: 4, sogra: 5, vizinha: 4, filho: 3,
      van: 2, professora: 2, tia: 1, cunhado: 1, eletricista: 2, agiota: 2,
    },
    spawnInterval: 1.65,
    caravanaCount: 6,
  },
  {
    waveNumber: 23,
    sograArmor: 8,
    lanes: [3, 4],
    title: 'Sogras Blindadas',
    subtitle: 'As Sogras blindadas voltam pelo outro lado. Reforce o dano por golpe.',
    enemies: { esposa: 13, amante: 8, sogra: 7, vizinha: 6, filho: 7 },
    spawnInterval: 1.65,
  },
  {
    waveNumber: 24,
    lanes: [0, 1],
    compactCaravana: true,
    title: 'O aluguel virou bola de neve',
    subtitle: 'O Dono do Imóvel abre caminho para o Agiota. Desacelere os dois.',
    openingPair: ['proprietario', 'agiota'],
    enemies: {
      esposa: 9, amante: 6, sogra: 5, vizinha: 4, filho: 4,
      van: 1, professora: 1, tia: 1, cunhado: 2, mecanico: 1, proprietario: 1, eletricista: 2, agiota: 2,
    },
    spawnInterval: 1.60,
    caravanaCount: 6,
  },
  {
    waveNumber: 25,
    title: 'CHEFE: A PRESIDENTE DO CLUBE!',
    subtitle: 'Líder do sindicato das esposas do bairro!',
    enemies: {
      chefe: 1, esposa: 5, amante: 5, sogra: 4, vizinha: 3, filho: 3,
      van: 1, professora: 1, tia: 1, mecanico: 1, eletricista: 1, agiota: 1,
    },
    spawnInterval: 1.5,
    isBossWave: true,
    bossInfo: {
      name: 'A Presidente do Clube',
      hp: 3300,
      speed: 0.19,
      tintHex: 0xb45309,
      arrivalBanner: 'A PRESIDENTE DO CLUBE DAS ESPOSAS INVADIU!',
      behavior: 'alternating-caravan',
      strategy: 'Aos 70% de vida, ela chama uma caravana pelo corredor 1. Aos 35%, manda outra pelo 5.',
      reinforcements: [
        { hpFraction: 0.7, row: 0, count: 2 },
        { hpFraction: 0.35, row: 4, count: 2 },
      ],
    },
  },
  {
    waveNumber: 26,
    title: 'Caiu a luz do boteco',
    subtitle: 'O Mecânico veio com o Eletricista. Use o Caramelo para evitar o apagão.',
    openingPair: ['eletricista', 'mecanico'],
    enemies: {
      esposa: 11, amante: 7, sogra: 8, vizinha: 5, filho: 5,
      van: 3, professora: 2, tia: 2, cunhado: 3, mecanico: 3, proprietario: 2, eletricista: 3, agiota: 3,
    },
    spawnInterval: 1.35,
  },
  {
    waveNumber: 27,
    title: 'A rifa do Kadett',
    subtitle: 'A Tia da Rifa trouxe o Mecânico pra garantir a revisão. Use a Latinha.',
    openingPair: ['tia', 'mecanico'],
    enemies: {
      esposa: 12, amante: 8, sogra: 8, vizinha: 5, filho: 5,
      van: 3, professora: 2, tia: 2, cunhado: 3, mecanico: 3, proprietario: 2, eletricista: 3, agiota: 3,
    },
    spawnInterval: 1.3,
    caravanaCount: 6,
  },
  {
    waveNumber: 28,
    title: 'A última viagem',
    subtitle: 'A Professora chamou o Tio da Van. Reforce os cinco corredores.',
    openingPair: ['professora', 'van'],
    enemies: {
      esposa: 13, amante: 8, sogra: 9, vizinha: 6, filho: 6,
      van: 3, professora: 2, tia: 2, cunhado: 3, mecanico: 3, proprietario: 2, eletricista: 3, agiota: 3,
    },
    spawnInterval: 1.28,
  },
  {
    waveNumber: 29,
    title: 'Todo mundo quer receber',
    subtitle: 'O Cunhado passou o endereço do boteco pro Agiota. Segure a dupla e a caravana.',
    openingPair: ['agiota', 'cunhado'],
    enemies: {
      esposa: 14, amante: 9, sogra: 9, vizinha: 6, filho: 6,
      van: 3, professora: 2, tia: 2, cunhado: 3, mecanico: 3, proprietario: 2, eletricista: 3, agiota: 3,
    },
    spawnInterval: 1.25,
    caravanaCount: 7,
  },
  {
    waveNumber: 30,
    title: 'CHEFE FINAL: A MULHER DO DONO!',
    subtitle: 'A dona do boteco veio fechar as portas de vez!',
    enemies: {
      chefe: 1, esposa: 6, amante: 5, sogra: 4, vizinha: 3, filho: 3,
      van: 1, professora: 1, tia: 1, cunhado: 2, mecanico: 1, proprietario: 1, eletricista: 2, agiota: 2,
    },
    spawnInterval: 1.35,
    isBossWave: true,
    bossInfo: {
      name: 'A Mulher do Dono',
      row: 3,
      hp: 4100,
      speed: 0.17,
      tintHex: 0xb91c1c,
      arrivalBanner: 'A MULHER DO DONO CHEGOU! TODO MUNDO PRA DENTRO!',
      behavior: 'final',
      strategy: 'Ela começa com gritos, passa a multar no segundo terço e volta a gritar no último terço, com reforços pelo corredor 1.',
      reinforcements: [{ hpFraction: 1 / 3, row: 0, count: 2 }],
      isFinalBoss: true,
    },
  },
];

export const TOTAL_WAVES = WAVES_CONFIG.length;
