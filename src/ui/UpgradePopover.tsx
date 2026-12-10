import React from 'react';
import { SELL_REFUND_RATIO } from '../config/gameConfig';
import {
  getHelperLevelStats,
  getNextUpgradeCost,
  HELPERS_CONFIG,
} from '../config/helpersConfig';
import type { HelperEntity } from '../game/types';
import { HelperPortrait } from './CharacterIcons';

interface UpgradePopoverProps {
  helper: HelperEntity;
  gorjetas: number;
  screenX: number;
  screenY: number;
  onUpgrade: (helperId: string) => void;
  onRemove: (helperId: string) => void;
  onClose: () => void;
}

export const UpgradePopover: React.FC<UpgradePopoverProps> = ({
  helper,
  gorjetas,
  screenX,
  screenY,
  onUpgrade,
  onRemove,
  onClose,
}) => {
  const cfg = HELPERS_CONFIG[helper.type];
  const currentStats = getHelperLevelStats(helper.type, helper.level);
  const nextLevel = helper.level < 3 ? ((helper.level + 1) as 2 | 3) : null;
  const nextStats = nextLevel ? getHelperLevelStats(helper.type, nextLevel) : null;
  const upgradeCost = getNextUpgradeCost(helper.type, helper.level);
  const canAfford = upgradeCost !== null && gorjetas >= upgradeCost;
  const refund = Math.max(
    15,
    Math.round((helper.totalInvested * SELL_REFUND_RATIO) / 5) * 5
  );

  const left = Math.min(Math.max(150, screenX), window.innerWidth - 150);
  const top = Math.min(Math.max(120, screenY - 24), window.innerHeight - 280);

  return (
    <div
      className="upgrade-popover"
      style={{ left: `${left}px`, top: `${top}px` }}
      role="dialog"
      aria-label={`Gerenciar ${cfg.name}`}
    >
      <div className="upgrade-header">
        <HelperPortrait type={helper.type} size={40} />
        <div className="upgrade-title-block">
          <div className="upgrade-name">{cfg.name}</div>
          <div className="upgrade-level">
            Nível {helper.level}/3 {'⭐'.repeat(helper.level)}
          </div>
        </div>
        <button type="button" className="icon-btn" onClick={onClose} aria-label="Fechar">
          ✕
        </button>
      </div>

      <div className="upgrade-hp-row">
        <span>Vida</span>
        <span>
          {Math.ceil(helper.hp)} / {helper.maxHp} PV
        </span>
      </div>
      <div className="upgrade-hp-bar">
        <div
          className="upgrade-hp-fill"
          style={{ width: `${Math.max(0, (helper.hp / helper.maxHp) * 100)}%` }}
        />
      </div>

      <div className="upgrade-stats">
        <div className="upgrade-stat-line">
          <span>Dano:</span>
          <span>
            <strong>{currentStats.damage}</strong>
            {nextStats && nextStats.damage > currentStats.damage && (
              <em className="stat-gain"> → {nextStats.damage}</em>
            )}
          </span>
        </div>
        {currentStats.attackInterval > 0 && (
          <div className="upgrade-stat-line">
            <span>Intervalo:</span>
            <span>
              <strong>{currentStats.attackInterval.toFixed(2)}s</strong>
              {nextStats && nextStats.attackInterval < currentStats.attackInterval && (
                <em className="stat-gain"> → {nextStats.attackInterval.toFixed(2)}s</em>
              )}
            </span>
          </div>
        )}
        {currentStats.slowPercent !== undefined && (
          <div className="upgrade-stat-line">
            <span>Lentidão:</span>
            <span>
              <strong>-{currentStats.slowPercent}%</strong>
              {nextStats?.slowPercent && (
                <em className="stat-gain"> → -{nextStats.slowPercent}%</em>
              )}
            </span>
          </div>
        )}
        {currentStats.burstCount !== undefined && (
          <div className="upgrade-stat-line">
            <span>Rajada:</span>
            <span>
              <strong>{currentStats.burstCount} latinhas</strong>
              {nextStats?.burstCount && nextStats.burstCount > currentStats.burstCount && (
                <em className="stat-gain"> → {nextStats.burstCount}</em>
              )}
            </span>
          </div>
        )}
        <div className="upgrade-stat-line">
          <span>Vida Máx.:</span>
          <span>
            <strong>{currentStats.maxHp}</strong>
            {nextStats && nextStats.maxHp > currentStats.maxHp && (
              <em className="stat-gain"> → {nextStats.maxHp}</em>
            )}
          </span>
        </div>
      </div>

      <div className="upgrade-actions">
        {upgradeCost !== null ? (
          <button
            type="button"
            className="btn btn-primary btn-sm"
            disabled={!canAfford}
            onClick={() => onUpgrade(helper.id)}
          >
            ⬆️ MELHORAR ({upgradeCost} 💰)
          </button>
        ) : (
          <div className="max-level-badge">✨ NÍVEL MÁXIMO</div>
        )}

        <button
          type="button"
          className="btn btn-danger btn-sm"
          onClick={() => onRemove(helper.id)}
        >
          🗑️ REMOVER (+{refund} 💰)
        </button>
      </div>
    </div>
  );
};
