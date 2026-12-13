import React, { useEffect, useState } from 'react';
import { GRID_COLS, GRID_ROWS, SELL_REFUND_RATIO } from '../config/gameConfig';
import {
  getHelperLevelStats,
  getHelperSpecializations,
  getNextUpgradeCost,
  HELPER_SPECIALIZATIONS,
  HELPERS_CONFIG,
  type HelperSpecialization,
} from '../config/helpersConfig';
import { getRangeTiles, previewAim } from '../game/HelperRange';
import type { JunctionMode } from '../game/Junction';
import type { HelperEntity } from '../game/types';
import { HelperPortrait } from './CharacterIcons';
import { CoinIcon } from './UiIcons';

interface UpgradePopoverProps {
  helper: HelperEntity;
  junction: JunctionMode | null;
  onPreview: (option?: HelperSpecialization) => void;
  gorjetas: number;
  screenX: number;
  screenY: number;
  onUpgrade: (helperId: string, specialization?: HelperSpecialization) => void;
  onRemove: (helperId: string) => void;
  onClose: () => void;
}

const decimal = new Intl.NumberFormat('pt-BR', { maximumFractionDigits: 2 });
const corridors = new Intl.ListFormat('pt-BR');

export const UpgradePopover: React.FC<UpgradePopoverProps> = ({
  helper,
  junction,
  onPreview,
  gorjetas,
  screenX,
  screenY,
  onUpgrade,
  onRemove,
  onClose,
}) => {
  const [selected, setSelected] = useState<HelperSpecialization | undefined>(undefined);
  useEffect(() => {
    onPreview(selected);
    return () => onPreview(undefined);
  }, [onPreview, selected]);
  const aim = previewAim(helper, selected);
  const tiles = getRangeTiles(aim, junction);
  const rows = new Set(tiles.map(tile => String(tile.row + 1)));
  const cfg = HELPERS_CONFIG[helper.type];
  const specialization = helper.specialization ? HELPER_SPECIALIZATIONS[helper.specialization] : undefined;
  const current = getHelperLevelStats(helper.type, helper.level, helper.specialization);
  const nextLevel = helper.level < 3 ? ((helper.level + 1) as 2 | 3) : null;
  const next = nextLevel ? getHelperLevelStats(helper.type, nextLevel, selected) : null;
  const cost = getNextUpgradeCost(helper.type, helper.level);
  const options = nextLevel === 3 ? getHelperSpecializations(helper.type) : null;
  const refund = Math.max(15, Math.round((helper.totalInvested * SELL_REFUND_RATIO) / 5) * 5);
  const stats = [
    helper.type === 'copo'
      ? { label: 'Raio em casas', current: current.range, next: next?.range, unit: '' }
      : { label: 'Alcance', current: current.range, next: next?.range, unit: ' ladrilhos' },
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
        left: screenX >= 360 ? '176px' : 'calc(100% - 176px)',
        top: `clamp(12px, ${screenY - 120}px, calc(100% - var(--panel-height) - 12px))`,
      }}
      role="dialog"
      aria-label={`Gerenciar ${cfg.name}`}
      onKeyDown={event => {
        if (event.key === 'Escape') {
          event.stopPropagation();
          onClose();
        }
      }}
    >
      <div className="upgrade-header">
        <div className="upgrade-portrait-frame">
          <HelperPortrait type={helper.type} size={44} />
        </div>
        <div className="upgrade-title-block">
          <div className="upgrade-level-badge">TORRE NÍVEL {helper.level}</div>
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
        <div className="upgrade-stat-line upgrade-aim">
          <dt>
            {aim.level === helper.level ? 'Mira atual' : 'Mira no nível 3'}
            <strong>{rows.size === 1 ? 'Corredor' : 'Corredores'} {corridors.format(rows)}</strong>
          </dt>
          <dd>
            <svg viewBox={`0 0 ${GRID_COLS * 12} ${GRID_ROWS * 10}`} role="img"
              aria-label={`Posição no corredor ${helper.row + 1}, casa ${helper.col + 1}. Alcance em azul.`}>
              <defs>
                <pattern id="aim-grid" width="12" height="10" patternUnits="userSpaceOnUse">
                  <rect x="1" y="1" width="10" height="8" rx="1.5" fill="#694530" />
                </pattern>
              </defs>
              <rect width="100%" height="100%" fill="url(#aim-grid)" />
              {tiles.map(({ row, col }) => (
                <rect key={row * GRID_COLS + col} x={col * 12 + 1} y={row * 10 + 1} width="10" height="8" rx="1.5"
                  fill={row === helper.row && col === helper.col ? '#ffcb44' : '#53dbff'} />
              ))}
            </svg>
          </dd>
        </div>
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
            <button type="button" className="btn btn-upgrade-green btn-sm"
              disabled={!selected || gorjetas < cost} onClick={() => onUpgrade(helper.id, selected)}
            >
              <span>⬆ MELHORAR ·</span>
              <CoinIcon size={15} />
              <span>{cost} fichas</span>
            </button>
          </>
        ) : cost !== null ? (
          <button type="button" className="btn btn-upgrade-green btn-sm" disabled={gorjetas < cost} onClick={() => onUpgrade(helper.id)}>
            <span>⬆ MELHORAR (Nv {nextLevel}) ·</span>
            <CoinIcon size={15} />
            <span>{cost} fichas</span>
          </button>
        ) : (
          <div className="max-level-badge">Nível máximo</div>
        )}
        <button type="button" className="btn btn-remove-red btn-sm" onClick={() => onRemove(helper.id)}>
          <span>🗑 REMOVER · +</span>
          <CoinIcon size={15} />
          <span>{refund} fichas</span>
        </button>
      </div>
    </div>
  );
};
