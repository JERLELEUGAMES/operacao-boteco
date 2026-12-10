import { INITIAL_GORJETAS } from './gameConfig';
import { HELPER_ORDER, STARTER_HELPERS, type HelperType } from './helpersConfig';
import { WAVES_PER_TURN } from './wavesConfig';

interface CampaignTurn {
  name: string;
  tactic: string;
  budget: number;
  waveIncome: readonly [number, number, number, number];
  reward: string;
  unlocks?: HelperType;
}

export const CAMPAIGN: readonly CampaignTurn[] = [
  {
    name: 'Abertura',
    tactic: 'Cubra os corredores sinalizados e aprenda a segurar a chefe com Garrafa e Cadeira.',
    budget: INITIAL_GORJETAS,
    waveIncome: [50, 100, 145, 155],
    reward: 'Copo',
    unlocks: 'copo',
  },
  {
    name: 'Hora do pique',
    tactic: 'As inimigas mais rápidas encurtam o tempo para reagir. Desacelere a passagem com o Copo.',
    budget: 925,
    waveIncome: [150, 150, 150, 150],
    reward: 'Pedrada',
    unlocks: 'pedrada',
  },
  {
    name: 'Bolsa pesada',
    tactic: 'Mais Sogras ocupam os corredores. Combine bloqueio com dano pesado.',
    budget: 1350,
    waveIncome: [175, 175, 175, 175],
    reward: 'Latinha',
    unlocks: 'latinha',
  },
  {
    name: 'Caravana',
    tactic: 'Grupos compactos avançam em fila. A rajada da Latinha atravessa vários alvos.',
    budget: 1850,
    waveIncome: [200, 200, 200, 200],
    reward: 'Trabuco',
    unlocks: 'trabuco',
  },
  {
    name: 'Ataque pelos lados',
    tactic: 'A pressão muda de um par de corredores para outro. Divida o fogo e adapte a defesa.',
    budget: 2150,
    waveIncome: [210, 210, 280, 700],
    reward: 'Previsão detalhada de inimigas',
  },
  {
    name: 'Última rodada',
    tactic: 'As cinco entradas sofrem ataques longos. Combine as ferramentas dos turnos anteriores.',
    budget: 2550,
    waveIncome: [230, 230, 230, 230],
    reward: 'Arsenal livre nos turnos concluídos',
  },
];

export function getTurnHelpers(turnIndex: number, freeLoadout = false): readonly HelperType[] {
  if (freeLoadout) return HELPER_ORDER;
  return [
    ...STARTER_HELPERS,
    ...CAMPAIGN.slice(0, turnIndex).flatMap((turn) => turn.unlocks ? [turn.unlocks] : []),
  ];
}

export function getTurnStart(turnIndex: number): number {
  return turnIndex * WAVES_PER_TURN;
}
