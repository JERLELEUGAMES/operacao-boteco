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

export const STARTER_HELPERS = ['garrafa', 'cadeira'] as const;
export type UnlockableHelper = Exclude<HelperType, (typeof STARTER_HELPERS)[number]>;

export const HELPER_ORDER: readonly HelperType[] = [
  ...STARTER_HELPERS,
  'copo',
  'pedrada',
  'trabuco',
  'latinha',
];

export const LATINHA_TARGETS_PER_CAN = 3;
export const TRABUCO_FAN_STEP = 3;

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
    description: `Mira em triângulo. A cada ${TRABUCO_FAN_STEP} casas à frente, alcança mais um corredor de cada lado. Prioriza a própria fila.`,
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
    description: 'Joga uma poça de cada vez no quadrado ao redor dele, inclusive atrás. Prioriza a própria fila. A poça desacelera quem passa.',
    cost: 150,
    cardCooldown: 7.0,
    accentColor: '#06b6d4',
    levels: [
      {
        damage: 0,
        attackInterval: 5.0,
        maxHp: 100,
        range: 1,
        slowPercent: 40,
        slowDuration: 4.0,
        puddleDuration: 7.0,
      },
      {
        damage: 5,
        attackInterval: 4.2,
        maxHp: 130,
        range: 2,
        slowPercent: 48,
        slowDuration: 4.8,
        puddleDuration: 8.5,
        upgradeCost: 110,
      },
      {
        damage: 10,
        attackInterval: 3.5,
        maxHp: 165,
        range: 3,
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

const SPECIALIZATIONS_BY_HELPER = {
  garrafa: ['mira_teimosa', 'garrafa_gelada'],
  cadeira: ['cadeira_firme', 'cadeirada'],
  pedrada: ['quebra_armadura', 'pedrada_lateral'],
  latinha: ['lata_vazada', 'lata_pesada'],
  trabuco: ['rajada_concentrada', 'tiro_lateral'],
  copo: ['forte', 'duradoura'],
} as const satisfies Record<HelperType, readonly [string, string]>;

export type HelperSpecialization = (typeof SPECIALIZATIONS_BY_HELPER)[HelperType][number];

export const HELPER_SPECIALIZATIONS = {
  mira_teimosa: {
    label: 'Mira teimosa',
    description: 'Acertos seguidos no mesmo alvo somam 12% de dano, até 36%.',
    bonusPerHit: 12,
    maxBonus: 36,
  },
  garrafa_gelada: {
    label: 'Garrafa gelada',
    description: 'Causa 35% a mais de dano a adversários sob efeito de lentidão.',
    slowBonus: 35,
  },
  cadeira_firme: {
    label: 'Cadeira firme',
    description: 'Cada golpe recebido reduz o dano dos próximos em 10%, até 40%, enquanto bloqueia a passagem.',
    reductionPerHit: 10,
    maxReduction: 40,
  },
  cadeirada: {
    label: 'Cadeirada',
    description: 'Empurra o alvo em até 1 ladrilho. Pode empurrar a cada 4 s.',
    knockback: 1,
    cooldown: 4,
  },
  quebra_armadura: {
    label: 'Quebra-armadura',
    description: 'Cada acerto quebra 8 pontos da armadura da Sogra pelo resto da onda. As outras torres também se beneficiam.',
    armorBreak: 8,
  },
  pedrada_lateral: {
    label: 'Pedrada lateral',
    description: 'Mira também nos corredores vizinhos. Arremessa a cada 3,1 s.',
    attackInterval: 3.1,
  },
  lata_vazada: {
    label: 'Lata vazada',
    description: 'Cada lata atravessa até 5 adversários.',
    targets: 5,
  },
  lata_pesada: {
    label: 'Lata pesada',
    description: 'Cada lata atravessa até 3 adversários. O segundo recebe 25% a mais de dano e o terceiro, 50%.',
    bonusPerHit: 25,
  },
  rajada_concentrada: {
    label: 'Rajada concentrada',
    description: 'Dispara 3 tiros rápidos no mesmo corredor a cada 0,65 s.',
    burstCount: 3,
    burstInterval: 0.09,
    attackInterval: 0.65,
  },
  tiro_lateral: {
    label: 'Tiro lateral',
    description: 'O triângulo se abre a cada casa. A cada 0,36 s, mira em quem estiver mais perto do balcão.',
    attackInterval: 0.36,
  },
  forte: {
    ...COPO_SPECIALIZATIONS.forte,
    description: 'Poça por 3 s. Reduz a velocidade em 72% por 2,4 s após o contato.',
  },
  duradoura: {
    ...COPO_SPECIALIZATIONS.duradoura,
    description: 'Poça por 12 s. Reduz a velocidade em 45% por 4,8 s após o contato.',
  },
} as const satisfies Record<HelperSpecialization, { label: string; description: string; [key: string]: unknown }>;

export function getHelperSpecializations(type: HelperType): readonly [HelperSpecialization, HelperSpecialization] {
  return SPECIALIZATIONS_BY_HELPER[type];
}

export function isHelperSpecialization(type: HelperType, value: unknown): value is HelperSpecialization {
  return getHelperSpecializations(type).some((specialization) => value === specialization);
}

export function getHelperLevelStats(
  type: HelperType,
  level: 1 | 2 | 3,
  specialization?: HelperSpecialization,
): HelperLevelStats {
  const stats = HELPERS_CONFIG[type].levels[level - 1];
  if (level !== 3 || !isHelperSpecialization(type, specialization)) return stats;

  switch (specialization) {
    case 'forte':
    case 'duradoura': {
      const { slowPercent, slowDuration, puddleDuration } = COPO_SPECIALIZATIONS[specialization];
      return { ...stats, slowPercent, slowDuration, puddleDuration };
    }
    case 'pedrada_lateral':
    case 'tiro_lateral':
      return { ...stats, attackInterval: HELPER_SPECIALIZATIONS[specialization].attackInterval };
    case 'rajada_concentrada': {
      const { attackInterval, burstCount } = HELPER_SPECIALIZATIONS.rajada_concentrada;
      return { ...stats, attackInterval, burstCount };
    }
    default:
      return stats;
  }
}

export function getNextUpgradeCost(type: HelperType, currentLevel: 1 | 2 | 3): number | null {
  if (currentLevel === 1) return HELPERS_CONFIG[type].levels[1].upgradeCost ?? null;
  if (currentLevel === 2) return HELPERS_CONFIG[type].levels[2].upgradeCost ?? null;
  return null;
}
