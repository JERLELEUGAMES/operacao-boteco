import React from 'react';
import type { HudSnapshot } from '../game/types';

interface EndScreenProps {
  hud: HudSnapshot;
  onPlayAgain: () => void;
  onBackToMenu: () => void;
}

export const EndScreen: React.FC<EndScreenProps> = ({
  hud,
  onPlayAgain,
  onBackToMenu,
}) => {
  const isVictory = hud.phase === 'victory';

  return (
    <div className="end-backdrop" role="dialog" aria-modal="true">
      <div className={`end-card ${isVictory ? 'end-victory' : 'end-defeat'}`}>
        <div className="end-emoji">{isVictory ? '🏆🍻🎉' : '🚪🔒👜'}</div>
        <h2 className="end-title">
          {isVictory
            ? 'O BOTECO ESTÁ SALVO!'
            : 'A PATROA TOMOU CONTA DO BOTECO!'}
        </h2>
        <p className="end-desc">
          {isVictory
            ? 'Operação Boteco concluída! Seu amigo continuou bebendo tranquilo no balcão e os bebuns estão comemorando!'
            : 'Seu Zé baixou as portas do boteco às pressas e seu amigo teve que pular o muro dos fundos!'}
        </p>

        <div className="end-stats-grid">
          <div className="end-stat">
            <div className="end-stat-val">
              {isVictory ? `${hud.totalWaves}/${hud.totalWaves}` : `${hud.currentWave}/${hud.totalWaves}`}
            </div>
            <div className="end-stat-label">
              {isVictory ? 'Ondas Sobrevividas' : 'Onda Alcançada'}
            </div>
          </div>
          <div className="end-stat">
            <div className="end-stat-val">{hud.totalDefeated}</div>
            <div className="end-stat-label">Inimigas Derrotadas</div>
          </div>
          <div className="end-stat">
            <div className="end-stat-val">{hud.totalGorjetasCollected}</div>
            <div className="end-stat-label">Fichas Coletadas</div>
          </div>
        </div>

        <div className="end-actions">
          <button type="button" className="btn btn-primary btn-lg" onClick={onPlayAgain}>
            {isVictory ? '🍺 JOGAR NOVAMENTE' : '🔄 TENTAR NOVAMENTE'}
          </button>
          <button type="button" className="btn btn-secondary" onClick={onBackToMenu}>
            🏠 VOLTAR AO MENU
          </button>
        </div>
      </div>
    </div>
  );
};
