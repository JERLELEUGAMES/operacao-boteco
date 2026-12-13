import React from 'react';
import { HELPERS_CONFIG, type HelperType } from '../config/helpersConfig';
import type { HudSnapshot } from '../game/types';
import { HelperPortrait } from './CharacterIcons';
import { CoinIcon } from './UiIcons';

interface HelperBarProps {
  hud: HudSnapshot;
  onSelectCard: (type: HelperType) => void;
  children?: React.ReactNode;
}

export const HelperBar: React.FC<HelperBarProps> = ({ hud, onSelectCard, children }) => {
  return (
    <div className="helper-bar-wrap">
      {children}
      <div className="helper-bar" role="toolbar" aria-label="Bêbados disponíveis">
        {hud.availableHelpers.map((type, idx) => {
          const cfg = HELPERS_CONFIG[type];
          const cooldown = hud.cardCooldowns[type] ?? 0;
          const canAfford = hud.gorjetas >= cfg.cost;
          const isReady = cooldown <= 0;
          const isAvailable = canAfford && isReady && hud.phase === 'playing';
          const isSelected = hud.selectedCard === type;
          const cooldownRatio = isReady ? 0 : Math.min(1, cooldown / cfg.cardCooldown);

          return (
            <button
              key={type}
              type="button"
              className={`helper-card ${isSelected ? 'selected' : ''} ${
                !canAfford ? 'unaffordable' : ''
              } ${!isReady ? 'on-cooldown' : ''}`}
              onClick={() => onSelectCard(type)}
              aria-pressed={isSelected}
              disabled={!isReady && !isSelected}
              title={`${cfg.name} (${cfg.cost} fichas) — ${cfg.description} [Tecla ${
                idx + 1
              }]`}
            >
              <span className="card-hotkey">{idx + 1}</span>
              <div className="card-portrait">
                <HelperPortrait type={type} size={40} />
              </div>
              <div className="card-info">
                <div className="card-name">{cfg.shortName}</div>
                <div className="card-role">{cfg.role}</div>
                <div className={`card-cost ${canAfford ? 'ok' : 'low'}`}>
                  <CoinIcon size={15} />
                  <span>{cfg.cost}</span>
                </div>
              </div>

              <div className="card-ready-track" aria-hidden="true">
                <div
                  className={`card-ready-fill ${isReady ? 'ready' : 'charging'}`}
                  style={{ width: `${isReady ? 100 : Math.round((1 - cooldownRatio) * 100)}%` }}
                />
              </div>

              {!isReady && (
                <div className="card-cooldown-overlay">
                  <div
                    className="card-cooldown-fill"
                    style={{ height: `${Math.round(cooldownRatio * 100)}%` }}
                  />
                  <span className="card-cooldown-text">{cooldown.toFixed(1)}s</span>
                </div>
              )}

              {!isAvailable && isReady && !canAfford && (
                <div className="card-insufficient-tag">Sem ficha</div>
              )}
            </button>
          );
        })}
      </div>

      {hud.selectedCard ? (
        <div className="placement-hint">
          Toque ou clique para posicionar · Arraste para girar
        </div>
      ) : (
        <div className="camera-hint">
          Arraste para girar · Pinça ou roda do mouse para zoom
        </div>
      )}
    </div>
  );
};
