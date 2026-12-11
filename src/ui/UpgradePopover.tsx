import React, { useState } from 'react';
import { SELL_REFUND_RATIO } from '../config/gameConfig';
import {
  getHelperLevelStats,
  getHelperSpecializations,
  getNextUpgradeCost,
  HELPER_SPECIALIZATIONS,
  HELPERS_CONFIG,
  type HelperSpecialization,
} from '../config/helpersConfig';
import type { HelperEntity } from '../game/types';
import { HelperPortrait } from './CharacterIcons';

interface UpgradePopoverProps {
  helper: HelperEntity;
  gorjetas: number;
  screenX: number;
  screenY: number;
  onUpgrade: (helperId: string, specialization?: HelperSpecialization) => void;
  onRemove: (helperId: string) => void;
  onClose: () => void;
}

const decimal = new Intl.NumberFormat('pt-BR', { maximumFractionDigits: 2 });

export const UpgradePopover: React.FC<UpgradePopoverProps> = ({
  helper,
  gorjetas,
  screenX,
  screenY,
  onUpgrade,
  onRemove,
  onClose,
}) => {
  const [selected, setSelected] = useState<HelperSpecialization | undefined>(undefined);
  const cfg = HELPERS_CONFIG[helper.type];
  const specialization = helper.specialization ? HELPER_SPECIALIZATIONS[helper.specialization] : undefined;
  const current = getHelperLevelStats(helper.type, helper.level, helper.specialization);
  const nextLevel = helper.level < 3 ? ((helper.level + 1) as 2 | 3) : null;
  const next = nextLevel ? getHelperLevelStats(helper.type, nextLevel, selected) : null;
  const cost = getNextUpgradeCost(helper.type, helper.level);
  const options = nextLevel === 3 ? getHelperSpecializations(helper.type) : null;
  const refund = Math.max(15, Math.round((helper.totalInvested * SELL_REFUND_RATIO) / 5) * 5);
  const stats = [
    { label: 'Alcance', current: current.range, next: next?.range, unit: ' ladrilhos' },
    { label: 'Dano por acerto', current: current.damage, next: next?.damage, unit: '' },
    { label: 'Intervalo', current: current.attackInterval, next: next?.attackInterval, unit: ' s' },
    { label: 'Vida máxima', current: current.maxHp, next: next?.maxHp, unit: ' PV' },
    { label: helper.type === 'latinha' ? 'Latas por rajada' : 'Tiros por rajada', current: current.burstCount, next: next?.burstCount, unit: '' },
    { label: 'Redução de velocidade', current: current.slowPercent, next: next?.slowPercent, unit: '%' },
    { label: 'Lentidão por contato', current: current.slowDuration, next: next?.slowDuration, unit: ' s' },
    { label: 'Duração da poça', current: current.puddleDuration, next: next?.puddleDuration, unit: ' s' },
  ];

  return (
    <div
      className="upgrade-popover"
      style={{
        left: `clamp(min(172px, 50%), ${screenX}px, max(50%, calc(100% - 172px)))`,
        top: `clamp(8px, ${screenY - 150}px, calc(100% - min(540px, 75dvh) - 8px))`,
      }}
      role="dialog"
      aria-label={`Gerenciar ${cfg.name}`}
    >
      <div className="upgrade-header">
        <HelperPortrait type={helper.type} size={40} />
        <div className="upgrade-title-block">
          <div className="upgrade-name">{cfg.name}</div>
          <div className="upgrade-level">
            Nível {helper.level}/3 · {specialization?.label ?? cfg.role}
          </div>
        </div>
        <button type="button" className="icon-btn" onClick={onClose} aria-label="Fechar">✕</button>
      </div>
      <p className="upgrade-description">{specialization?.description ?? cfg.description}</p>
      <div className="upgrade-hp-row">
        <span>Vida atual</span>
        <span>{Math.ceil(helper.hp)} / {helper.maxHp} PV</span>
      </div>
      <div className="upgrade-hp-bar">
        <div className="upgrade-hp-fill" style={{ width: `${(helper.hp / helper.maxHp) * 100}%` }} />
      </div>

      <dl className="upgrade-stats">
        {stats.map(({ label, current, next, unit }) => current === undefined ? null : (
          <div key={label} className="upgrade-stat-line">
            <dt>{label}</dt>
            <dd>
              {decimal.format(current)}{unit}
              {next !== undefined && next !== current && (
                <strong className="stat-gain"> → {decimal.format(next)}{unit}</strong>
              )}
            </dd>
          </div>
        ))}
      </dl>

      <div className="upgrade-actions">
        {options && cost !== null ? (
          <>
            <fieldset className="upgrade-options">
              <legend>Escolha a especialização do nível 3</legend>
              {options.map((type) => {
                const option = HELPER_SPECIALIZATIONS[type];
                return (
                  <label key={type} className="upgrade-option">
                    <input type="radio" name={`specialization-${helper.id}`} value={type}
                      checked={selected === type} onChange={() => setSelected(type)} />
                    <span>
                      <strong>{option.label}</strong>
                      <small>{option.description}</small>
                    </span>
                  </label>
                );
              })}
            </fieldset>
            <button type="button" className="btn btn-primary btn-sm"
              disabled={!selected || gorjetas < cost} onClick={() => onUpgrade(helper.id, selected)}
            >
              Confirmar melhoria · {cost} fichas
            </button>
          </>
        ) : cost !== null ? (
          <button type="button" className="btn btn-primary btn-sm" disabled={gorjetas < cost} onClick={() => onUpgrade(helper.id)}>
            Melhorar para nível {nextLevel} · {cost} fichas
          </button>
        ) : (
          <div className="max-level-badge">Nível máximo</div>
        )}
        <button type="button" className="btn btn-danger btn-sm" onClick={() => onRemove(helper.id)}>
          Remover · +{refund} fichas
        </button>
      </div>
    </div>
  );
};
