import React from 'react';
import { PICKUP_VALUE } from '../config/gameConfig';
import type { HudSnapshot } from '../game/types';

interface TutorialOverlayProps {
  hud: HudSnapshot;
  onDismiss: () => void;
}

export const TutorialOverlay: React.FC<TutorialOverlayProps> = ({ hud, onDismiss }) => {
  if (hud.turnIndex !== 0 || hud.turnWave > 4 || hud.waveState !== 'prep' || hud.activeTask?.isOpen) return null;

  let tip: string;
  if (hud.turnWave === 1) {
    tip = hud.helpersPlacedCount > 0
      ? 'A Garrafa ataca no próprio corredor. Quando sua defesa estiver pronta, inicie a onda.'
      : 'Escolha Garrafa na barra e toque ou clique em um ladrilho do corredor 3.';
  } else if (hud.turnWave === 2) {
    tip = `Use fichas para colocar ou melhorar torres. A próxima vitória rende mais ${hud.waveIncome}. Cada ficha no chão vale +${PICKUP_VALUE}.`;
  } else if (hud.turnWave === 3) {
    tip = 'Selecione uma torre para comparar alcance, dano e custo do upgrade.';
  } else {
    tip = 'Use a Cadeira para bloquear uma inimiga resistente e deixe a Garrafa atirar de trás.';
  }

  return (
    <div className="tutorial-pill" role="region" aria-label="Dica do turno">
      <div className="tutorial-text">{tip}</div>
      <div className="tutorial-actions">
        <button type="button" className="tut-btn tut-skip" aria-label="Dispensar dicas" onClick={onDismiss}><span aria-hidden="true">✕</span></button>
      </div>
    </div>
  );
};
