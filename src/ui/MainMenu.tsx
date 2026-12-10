import React from 'react';
import { MenuLogo3D } from './MenuLogo3D';

interface MainMenuProps {
  onPlay: () => void;
  onHowToPlay: () => void;
  onOpenSettings: () => void;
}

export const MainMenu: React.FC<MainMenuProps> = ({
  onPlay,
  onHowToPlay,
  onOpenSettings,
}) => {
  return (
    <div className="menu-overlay">
      <div className="menu-card">
        <div className="menu-brand-col">
          <div className="menu-neon-tag">AQUELA BREJA • TOWER DEFENSE 3D</div>
          <MenuLogo3D />
          <div className="menu-subtitle">OPERAÇÃO BOTECO — SEGURA A PATROA!</div>
        </div>

        <div className="menu-actions-col">
          <p className="menu-tagline">
            Defenda o boteco e seu amigo no balcão por 30 ondas! Posicione os 6
            bêbados, enfrente chefões a cada 5 ondas e cumpra tarefas do bar sem
            deixar as patroas invadirem!
          </p>

          <div className="menu-actions">
            <button type="button" className="btn btn-primary btn-lg" onClick={onPlay}>
              🍺 JOGAR
            </button>
            <button type="button" className="btn btn-secondary" onClick={onHowToPlay}>
              📖 COMO JOGAR
            </button>
            <button type="button" className="btn btn-ghost" onClick={onOpenSettings}>
              ⚙️ CONFIGURAÇÕES
            </button>
          </div>

          <div className="menu-footer-hint">
            30 Ondas • Chefão a cada 5 Ondas • Tarefas • Climas & Câmera 360°
          </div>
        </div>
      </div>
    </div>
  );
};
