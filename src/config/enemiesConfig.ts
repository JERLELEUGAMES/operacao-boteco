export type EnemyType = 'esposa' | 'amante' | 'sogra' | 'vizinha' | 'filho' | 'chefe';

export interface EnemyConfig {
  type: EnemyType;
  name: string;
  role: string;
  maxHp: number;
  speed: number; // logical tiles per second
  damage: number;
  attackInterval: number; // seconds
  knockbackResist: number; // 0..1
  phrase: string;
  scale: number;
  accentColor: string;
  screamCooldown?: number;
  screamTelegraph?: number;
  screamStunDuration?: number;
}

export const ENEMIES_CONFIG: Record<EnemyType, EnemyConfig> = {
  esposa: {
    type: 'esposa',
    name: 'A Esposa',
    role: 'Invasora Padrão',
    maxHp: 100,
    speed: 0.42,
    damage: 25,
    attackInterval: 1.1,
    knockbackResist: 0,
    phrase: 'CADÊ MEU MARIDO?',
    scale: 1.0,
    accentColor: '#f43f5e',
  },
  amante: {
    type: 'amante',
    name: 'A Amante',
    role: 'Rápida e Furtiva',
    maxHp: 75,
    speed: 0.74,
    damage: 20,
    attackInterval: 0.9,
    knockbackResist: 0,
    phrase: 'ELE DISSE QUE ESTAVA EM CASA!',
    scale: 0.96,
    accentColor: '#d946ef',
  },
  sogra: {
    type: 'sogra',
    name: 'A Sogra',
    role: 'Tanque Pesado',
    maxHp: 320,
    speed: 0.26,
    damage: 48,
    attackInterval: 1.35,
    knockbackResist: 0.25,
    phrase: 'EU AVISEI QUE ISSO NÃO IA DAR CERTO!',
    scale: 1.12,
    accentColor: '#14b8a6',
  },
  vizinha: {
    type: 'vizinha',
    name: 'A Vizinha',
    role: 'Fofoqueira Veloz',
    maxHp: 135,
    speed: 0.56,
    damage: 28,
    attackInterval: 1.0,
    knockbackResist: 0,
    phrase: 'EU VI ELE ENTRANDO AQUI!',
    scale: 1.0,
    accentColor: '#eab308',
  },
  filho: {
    type: 'filho',
    name: 'O Filho (18 Anos)',
    role: 'Recém-Habilitado',
    maxHp: 115,
    speed: 0.64,
    damage: 24,
    attackInterval: 0.95,
    knockbackResist: 0.1,
    phrase: 'PAI, A MÃE MANDOU VOCÊ IR PRA CASA!',
    scale: 1.02,
    accentColor: '#3b82f6',
  },
  chefe: {
    type: 'chefe',
    name: 'A Mulher do Dono',
    role: 'Chefe Final',
    maxHp: 2500,
    speed: 0.18,
    damage: 85,
    attackInterval: 1.4,
    knockbackResist: 0.5,
    phrase: 'ACABOU A FARRA!',
    scale: 1.55,
    accentColor: '#dc2626',
    screamCooldown: 10.0,
    screamTelegraph: 1.5,
    screamStunDuration: 2.0,
  },
};
