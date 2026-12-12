import React from 'react';
import type { HudSnapshot } from '../game/types';

interface DicaPanelProps {
  hud: HudSnapshot;
}

interface TipContent {
  before: string;
  highlight: string;
  after: string;
}

function pickDynamicTip(hud: HudSnapshot): TipContent {
  if (hud.bossActive) {
    return {
      before: 'ATENÇÃO! ',
      highlight: 'REFORCE O CORREDOR DO CHEFÃO',
      after: ' COM TORRES DE ALTO DANO!',
    };
  }
  if (hud.selectedCard) {
    return {
      before: 'CLIQUE EM UM ESPAÇO VAZIO PARA ',
      highlight: 'POSICIONAR SEU BEBUM!',
      after: '',
    };
  }
  if (hud.gorjetas < 100) {
    return {
      before: 'COLETE ',
      highlight: 'FICHAS NO CHÃO',
      after: ' PARA CONTRATAR MAIS BEBUNS!',
    };
  }
  if (hud.waveState === 'prep') {
    return {
      before: 'MONTE A DEFESA NOS ',
      highlight: 'CORREDORES INDICADOS',
      after: ' ANTES DE INICIAR!',
    };
  }
  if (hud.helpersPlacedCount >= 2 && hud.gorjetas >= 150) {
    return {
      before: 'CLIQUE EM UM BEBUM NO CAMPO PARA ',
      highlight: 'MELHORAR O NÍVEL!',
      after: '',
    };
  }
  return {
    before: 'COLETE ',
    highlight: 'FICHAS',
    after: ' PARA CONTRATAR MAIS BEBUNS!',
  };
}

export const DicaPanel: React.FC<DicaPanelProps> = ({ hud }) => {
  const tip = pickDynamicTip(hud);
  return (
    <aside className="dica-panel wood-plaque-rivets" aria-label="Dica da partida">
      <div className="dica-title">DICA:</div>
      <p className="dica-text">
        {tip.before}
        <span className="dica-highlight">{tip.highlight}</span>
        {tip.after}
      </p>
    </aside>
  );
};
