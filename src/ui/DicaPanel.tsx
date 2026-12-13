import React, { useState } from 'react';
import type { HudSnapshot } from '../game/types';
import type { OwnerTipMood } from '../three/Animations';
import { OwnerTips3D } from './OwnerTips3D';

interface DicaPanelProps {
  hud: HudSnapshot;
}

interface TipContent {
  before: string;
  highlight: string;
  after: string;
  mood: OwnerTipMood;
}

const ROTATING_TIPS: TipContent[] = [
  {
    before: 'COLETE ',
    highlight: 'FICHAS NO CHÃO',
    after: ' PARA CONTRATAR MAIS BEBUNS!',
    mood: 'coins',
  },
  {
    before: 'USE O ',
    highlight: 'GRANDÃO DA CADEIRA',
    after: ' NA FRENTE PARA SEGURAR AS PATROAS!',
    mood: 'point',
  },
  {
    before: 'CLIQUE NOS BEBUNS PARA ',
    highlight: 'SUBIR DE NÍVEL E ESPECIALIZAR!',
    after: '',
    mood: 'talk',
  },
  {
    before: 'ARRASTE A CÂMERA PARA DAR ',
    highlight: 'UM GIRO 360°',
    after: ' PELO BOTECO!',
    mood: 'talk',
  },
];

function pickDynamicTip(hud: HudSnapshot, cycleIndex: number): TipContent {
  if (hud.bossActive) {
    return {
      before: 'ATENÇÃO! ',
      highlight: 'REFORCE O CORREDOR DO CHEFÃO',
      after: ' COM TORRES DE ALTO DANO!',
      mood: 'urgent',
    };
  }
  if (hud.ownerAlertText) {
    return {
      before: 'FECHA ESSA PORTA! ',
      highlight: hud.ownerAlertText,
      after: '',
      mood: 'urgent',
    };
  }
  if (hud.selectedCard === 'copo') {
    return {
      before: 'O VÉIO MIRA NUM ',
      highlight: 'QUADRADO DE 3 × 3',
      after: ' QUE CRESCE A CADA NÍVEL!',
      mood: 'point',
    };
  }
  if (hud.selectedCard === 'trabuco') {
    return {
      before: 'LÁ DO FUNDO, O ',
      highlight: 'TRIÂNGULO DO TRABUCO',
      after: ' PEGA MAIS CORREDORES!',
      mood: 'point',
    };
  }
  if (hud.selectedCard) {
    return {
      before: 'CLIQUE EM UM ESPAÇO VAZIO PARA ',
      highlight: 'POSICIONAR SEU BEBUM!',
      after: '',
      mood: 'point',
    };
  }
  if (hud.gorjetas < 100) {
    return {
      before: 'COLETE ',
      highlight: 'FICHAS NO CHÃO',
      after: ' PARA CONTRATAR MAIS BEBUNS!',
      mood: 'coins',
    };
  }
  if (hud.waveState === 'prep' && cycleIndex % 2 === 0) {
    return {
      before: 'MONTE A DEFESA NOS ',
      highlight: 'CORREDORES INDICADOS',
      after: ' ANTES DE INICIAR!',
      mood: 'point',
    };
  }
  if (hud.helpersPlacedCount >= 2 && hud.gorjetas >= 150 && cycleIndex % 2 === 0) {
    return {
      before: 'CLIQUE EM UM BEBUM NO CAMPO PARA ',
      highlight: 'MELHORAR O NÍVEL!',
      after: '',
      mood: 'talk',
    };
  }
  return ROTATING_TIPS[cycleIndex % ROTATING_TIPS.length];
}

export const DicaPanel: React.FC<DicaPanelProps> = ({ hud }) => {
  const [cycleIndex, setCycleIndex] = useState(0);
  const tip = pickDynamicTip(hud, cycleIndex);

  return (
    <aside
      className={`dica-panel wood-plaque-rivets ${tip.mood === 'urgent' ? 'dica-urgent' : ''}`}
      aria-label="Dica da partida"
    >
      <button
        type="button"
        className="dica-owner-stage"
        onClick={() => setCycleIndex((n) => n + 1)}
        title="Seu Zé · Clique para ver outra dica do dono do boteco"
        aria-label="Seu Zé dando dica, clique para trocar"
      >
        <OwnerTips3D mood={tip.mood} pulseKey={cycleIndex} />
        <span className="dica-owner-tag">SEU ZÉ</span>
      </button>
      <div className="dica-bubble">
        <div className="dica-title">DICA DO DONO:</div>
        <p className="dica-text">
          {tip.before}
          <span className="dica-highlight">{tip.highlight}</span>
          {tip.after}
        </p>
      </div>
    </aside>
  );
};
