export type HelperType =
  | 'garrafa'
  | 'pedrada'
  | 'trabuco'
  | 'latinha'
  | 'cadeira'
  | 'copo';

export interface HelperLevelStats {
  damage: number;
  attackInterval: number; // seconds
  maxHp: number;
  range: number; // logical tile units
  burstCount?: number; // Rei da Latinha burst size
  slowPercent?: number; // Véio do Copo slow %
  slowDuration?: number; // seconds
  puddleDuration?: number; // seconds
  upgradeCost?: number; // cost in fichas to reach this level
}

export interface HelperConfig {
  type: HelperType;
  name: string;
  shortName: string;
  role: string;
  description: string;
  cost: number;
  cardCooldown: number; // seconds
  accentColor: string;
  levels: [HelperLevelStats, HelperLevelStats, HelperLevelStats];
}

export const STARTER_HELPERS: readonly HelperType[] = ['garrafa', 'cadeira'];

export const HELPER_ORDER: readonly HelperType[] = [
  ...STARTER_HELPERS,
  'copo',
  'pedrada',
  'trabuco',
  'latinha',
];

export const LATINHA_TARGETS_PER_CAN = 3;

export const HELPERS_CONFIG: Record<HelperType, HelperConfig> = {
  garrafa: {
    type: 'garrafa',
    name: 'Bêbado da Garrafa',
    shortName: 'Garrafa',
    role: 'Atacante Básico',
    description: 'Arremessa garrafas de cerveja na mesma linha.',
    cost: 100,
    cardCooldown: 4.5,
    accentColor: '#10b981',
    levels: [
      { damage: 30, attackInterval: 1.5, maxHp: 100, range: 9.2 },
      { damage: 44, attackInterval: 1.3, maxHp: 130, range: 9.2, upgradeCost: 85 },
      { damage: 62, attackInterval: 1.1, maxHp: 165, range: 9.2, upgradeCost: 140 },
    ],
  },
  pedrada: {
    type: 'pedrada',
    name: 'Tio da Pedrada',
    shortName: 'Pedrada',
    role: 'Impacto Pesado',
    description: 'Arremessa pedras pesadas com dano altíssimo e cadência lenta.',
    cost: 150,
    cardCooldown: 6.5,
    accentColor: '#94a3b8',
    levels: [
      { damage: 70, attackInterval: 3.0, maxHp: 120, range: 9.2 },
      { damage: 105, attackInterval: 2.7, maxHp: 150, range: 9.2, upgradeCost: 115 },
      { damage: 150, attackInterval: 2.4, maxHp: 185, range: 9.2, upgradeCost: 180 },
    ],
  },
  trabuco: {
    type: 'trabuco',
    name: 'Bêbado do Trabuco',
    shortName: 'Trabuco',
    role: 'Rajada Cartunesca',
    description: 'Dispara projéteis cartunescos em alta velocidade e longo alcance.',
    cost: 200,
    cardCooldown: 7.5,
    accentColor: '#f97316',
    levels: [
      { damage: 15, attackInterval: 0.35, maxHp: 110, range: 9.2 },
      { damage: 21, attackInterval: 0.3, maxHp: 140, range: 9.2, upgradeCost: 150 },
      { damage: 29, attackInterval: 0.25, maxHp: 175, range: 9.2, upgradeCost: 220 },
    ],
  },
  latinha: {
    type: 'latinha',
    name: 'Rei da Latinha',
    shortName: 'Latinha',
    role: 'Rajada perfurante',
    description: `Dispara rajadas de latinhas que atravessam inimigos na mesma fileira. Cada latinha acerta até ${LATINHA_TARGETS_PER_CAN} alvos.`,
    cost: 175,
    cardCooldown: 6.5,
    accentColor: '#eab308',
    levels: [
      { damage: 12, attackInterval: 3.0, burstCount: 3, maxHp: 100, range: 9.2 },
      { damage: 18, attackInterval: 2.6, burstCount: 3, maxHp: 130, range: 9.2, upgradeCost: 130 },
      { damage: 26, attackInterval: 2.2, burstCount: 4, maxHp: 160, range: 9.2, upgradeCost: 195 },
    ],
  },
  cadeira: {
    type: 'cadeira',
    name: 'Grandão da Cadeira',
    shortName: 'Cadeira',
    role: 'Escudo & Porrada',
    description: 'Bloqueia a passagem e bate com a cadeira de plástico amarela.',
    cost: 125,
    cardCooldown: 7.5,
    accentColor: '#facc15',
    levels: [
      { damage: 40, attackInterval: 1.5, maxHp: 500, range: 1.35 },
      { damage: 60, attackInterval: 1.35, maxHp: 750, range: 1.45, upgradeCost: 100 },
      { damage: 85, attackInterval: 1.2, maxHp: 1050, range: 1.55, upgradeCost: 160 },
    ],
  },
  copo: {
    type: 'copo',
    name: 'Véio do Copo',
    shortName: 'Véio Copo',
    role: 'Controle por poças',
    description: 'Cria poças de cerveja que desaceleram as inimigas no corredor.',
    cost: 150,
    cardCooldown: 7.0,
    accentColor: '#06b6d4',
    levels: [
      {
        damage: 0,
        attackInterval: 5.0,
        maxHp: 100,
        range: 6.0,
        slowPercent: 40,
        slowDuration: 4.0,
        puddleDuration: 7.0,
      },
      {
        damage: 5,
        attackInterval: 4.2,
        maxHp: 130,
        range: 6.8,
        slowPercent: 48,
        slowDuration: 4.8,
        puddleDuration: 8.5,
        upgradeCost: 110,
      },
      {
        damage: 10,
        attackInterval: 3.5,
        maxHp: 165,
        range: 7.5,
        upgradeCost: 170,
      },
    ],
  },
};

export const COPO_SPECIALIZATIONS = {
  forte: { label: 'Poça forte', slowPercent: 72, slowDuration: 2.4, puddleDuration: 3 },
  duradoura: { label: 'Poça duradoura', slowPercent: 45, slowDuration: 4.8, puddleDuration: 12 },
} as const;

export type CopoSpecialization = keyof typeof COPO_SPECIALIZATIONS;

export function getHelperLevelStats(
  type: HelperType,
  level: 1 | 2 | 3,
  specialization?: CopoSpecialization,
): HelperLevelStats {
  if (type === 'copo' && level === 3 && specialization) {
    const { slowPercent, slowDuration, puddleDuration } = COPO_SPECIALIZATIONS[specialization];
    return { ...HELPERS_CONFIG.copo.levels[2], slowPercent, slowDuration, puddleDuration };
  }
  return HELPERS_CONFIG[type].levels[level - 1];
}

export function getNextUpgradeCost(type: HelperType, currentLevel: 1 | 2 | 3): number | null {
  if (currentLevel === 1) return HELPERS_CONFIG[type].levels[1].upgradeCost ?? null;
  if (currentLevel === 2) return HELPERS_CONFIG[type].levels[2].upgradeCost ?? null;
  return null;
}
