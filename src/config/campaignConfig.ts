import { INITIAL_GORJETAS } from './gameConfig';
import { HELPER_ORDER, STARTER_HELPERS, type HelperType, type UnlockableHelper } from './helpersConfig';
import { WAVES_PER_TURN } from './wavesConfig';

export const TRINCA = { title: 'Trinca do Boteco', maxPlacements: 3 } as const;

interface CampaignTurn {
  name: string;
  tactic: string;
  budget: number;
  waveIncome: readonly [number, number, number, number];
  reward: string;
  unlocks?: UnlockableHelper;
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
    tactic: 'A Professora dá o sinal e o Tio da Van dispara. Ponha o Copo perto das duplas. Ele alcança as oito casas ao redor e a própria casa.',
    budget: 800,
    waveIncome: [150, 150, 150, 150],
    reward: 'Pedrada',
    unlocks: 'pedrada',
  },
  {
    name: 'Bolsa pesada',
    tactic: 'Use a Pedrada contra Sogras blindadas. A Cadeira segura o avanço enquanto as outras torres atacam.',
    budget: 1200,
    waveIncome: [175, 175, 175, 175],
    reward: 'Latinha',
    unlocks: 'latinha',
  },
  {
    name: 'Caravana',
    tactic: 'Grupos compactos avançam em fila. A rajada da Latinha atravessa vários alvos.',
    budget: 1650,
    waveIncome: [200, 200, 200, 200],
    reward: 'Trabuco',
    unlocks: 'trabuco',
  },
  {
    name: 'Ataque pelos lados',
    tactic: 'A pressão alterna entre os flancos. Reserve fichas e prepare golpes pesados para as Sogras blindadas.',
    budget: 2000,
    waveIncome: [210, 210, 280, 650],
    reward: 'Previsão detalhada de adversários',
  },
  {
    name: 'Última rodada',
    tactic: 'As cinco entradas sofrem ataques longos. Combine as ferramentas dos turnos anteriores.',
    budget: 2300,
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
