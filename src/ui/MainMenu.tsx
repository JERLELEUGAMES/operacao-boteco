import React from 'react';
import { MenuLogo3D } from './MenuLogo3D';

interface MainMenuProps {
  resumeWave: number | null;
  onResume: () => void;
  onPlay: () => void;
  onArcade: () => void;
  onSurvival: () => void;
  onHowToPlay: () => void;
  onOpenSettings: () => void;
}

export const MainMenu: React.FC<MainMenuProps> = ({
  resumeWave,
  onResume,
  onPlay,
  onArcade,
  onSurvival,
  onHowToPlay,
  onOpenSettings,
}) => {
  return (
    <div className="menu-overlay">
      <div className="menu-card">
        <div className="menu-brand-col">
          <div className="menu-neon-tag">AQUELA BREJA • DIADEMA</div>
          <MenuLogo3D />
          <div className="menu-subtitle">OPERAÇÃO BOTECO — SEGURA A PATROA!</div>
        </div>

        <div className="menu-actions-col">
          <p className="menu-tagline">
            Defenda o boteco em seis turnos ou escolha uma partida no salão de jogos.
          </p>

          <div className="menu-actions">
            {resumeWave !== null && (
              <button type="button" className="btn btn-primary btn-lg" onClick={onResume}>
                Retomar onda {resumeWave}
              </button>
            )}
            <button type="button" className={`btn ${resumeWave === null ? 'btn-primary btn-lg' : 'btn-secondary'}`} onClick={onPlay}>
              Escolher turno
            </button>
            <button type="button" className="btn btn-wood-green" onClick={onArcade}>
              Salão de jogos
            </button>
            <button type="button" className="btn btn-secondary" onClick={onSurvival}>
              Sobrevivência em Diadema
            </button>
            <button type="button" className="btn btn-secondary" onClick={onHowToPlay}>
              📖 COMO JOGAR
            </button>
            <button type="button" className="btn btn-ghost" onClick={onOpenSettings}>
              ⚙️ CONFIGURAÇÕES
            </button>
          </div>

        </div>
      </div>
    </div>
  );
};
