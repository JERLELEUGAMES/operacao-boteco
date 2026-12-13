import React from 'react';
import { TASK_BONUSES } from '../config/supportConfig';
import { TASK_REWARD_FICHAS } from '../config/gameConfig';
import { ENEMIES_CONFIG, type EnemyType } from '../config/enemiesConfig';
import type { HudSnapshot, WeatherType } from '../game/types';
import { EnemyPortrait } from './CharacterIcons';
import { BossHealth } from './BossOverlay';
import { JUNCTION_WAVE, type JunctionMode } from '../game/Junction';
import {
  BeerMugIcon,
  CoinIcon,
  GearGlyph,
  PauseGlyph,
  RestartGlyph,
  SkullIcon,
  SoundGlyph,
} from './UiIcons';

interface HudTopProps {
  onJunction: (mode: JunctionMode | null) => void;
  hud: HudSnapshot;
  muted: boolean;
  autoOrbit: boolean;
  onTogglePause: () => void;
  onRestart?: () => void;
  onToggleWaveSpeed: () => void;
  onOpenSidewalk: () => void;
  onToggleMute: () => void;
  onOpenJukebox: () => void;
  onOpenSettings: () => void;
  onStartWave: () => void;
  onOpenCooler: () => void;
  onOpenTask: () => void;
  onToggleAutoOrbit: () => void;
  onResetCamera: () => void;
}

const WEATHER_LABELS: Record<WeatherType, string> = {
  sol: '☀️ Sol',
  noite: '🌙 Noite',
  chuva: '🌧️ Chuva',
  tempestade: '⛈️ Tempestade',
};

export const HudTop: React.FC<HudTopProps> = ({
  onJunction,
  hud,
  muted,
  autoOrbit,
  onTogglePause,
  onRestart,
  onToggleWaveSpeed,
  onOpenSidewalk,
  onToggleMute,
  onOpenJukebox,
  onOpenSettings,
  onStartWave,
  onOpenCooler,
  onOpenTask,
  onToggleAutoOrbit,
  onResetCamera,
}) => {
  const caravanaRows = hud.laneForecast.filter((lane) => lane.caravana > 0).map((lane) => lane.row + 1);
  const armoredRows = hud.laneForecast.filter((lane) => lane.armored > 0).map((lane) => lane.row + 1);
  const bonus = hud.support.bonus && TASK_BONUSES[hud.support.bonus];
  const isPaused = hud.phase === 'paused';
  const panel = React.useRef<HTMLElement>(null);
  React.useLayoutEffect(() => {
    panel.current?.scrollTo(0, 0);
  }, [hud.currentWave, hud.bossActive, hud.waveState]);

  return (
    <header
      ref={panel}
      className="hud-top"
      data-cooler-prep={Boolean(hud.cooler) || undefined}
      data-task-offer={Boolean(hud.activeTask) || undefined}
      data-boss-active={hud.bossActive || undefined}
    >
      <div className="hud-brand wood-plaque-rivets">
        <div className="hud-logo-top">
          <span className="hud-logo">OPERAÇÃO</span>
          <BeerMugIcon size={18} />
        </div>
        <div className="hud-logo-main">BOTECO</div>
        <div className="hud-logo-ribbon">
          <span aria-hidden="true">🇧🇷</span> SEGURA A PATROA!
        </div>
        <span className="hud-sub">{WEATHER_LABELS[hud.weather]}</span>
      </div>

      <div className="hud-stats">
        <div className="stat-pill stat-gorjetas" title="Fichas disponíveis">
          <span className="stat-icon">
            <CoinIcon size={26} />
          </span>
          <div>
            <div className="stat-label">FICHAS</div>
            <div className="stat-value" data-testid="gorjetas-value">
              {hud.gorjetas}
            </div>
          </div>
        </div>

        <div className="stat-pill stat-lives" title="Vidas do Boteco">
          <div className="stat-label">VIDAS</div>
          <div className="lives-row" data-testid="lives-value">
            {Array.from({ length: hud.maxLives }).map((_, i) => (
              <span
                key={i}
                className={i < hud.lives ? 'life-heart active' : 'life-heart lost'}
              >
                <BeerMugIcon size={22} dimmed={i >= hud.lives} />
              </span>
            ))}
          </div>
        </div>

        <div className="stat-pill stat-wave">
          <div className="wave-head">
            <span className="stat-label">
              TURNO {hud.turnIndex + 1} · ONDA {hud.turnWave}/5
            </span>
            <span className="wave-state-label">
              {hud.waveState === 'prep'
                ? 'Preparação'
                : `${hud.enemiesRemainingInWave} ${hud.enemiesRemainingInWave === 1 ? 'restante' : 'restantes'}`}
            </span>
          </div>
          <div className="wave-progress-row">
            <SkullIcon size={17} />
            <div className="wave-progress-track">
              <div
                className="wave-progress-fill"
                style={{ width: `${Math.round(hud.waveProgress * 100)}%` }}
              />
            </div>
          </div>
          {(hud.waveState === 'spawning' || hud.waveState === 'clearing') && (
            <span className="wave-tips">Moedas +{hud.waveTips.coins} · Petiscos +{hud.waveTips.snacks}</span>
          )}
          {hud.waveState === 'prep' && hud.phase === 'playing' && (
            <>
              <span className="wave-forecast">
                {hud.laneForecast.length === 1 ? 'Corredor' : 'Corredores'} (pessoas) ·{' '}
                {hud.laneForecast.map(({ row, enemies }) => `${row + 1} (${enemies})`).join(', ')}
                {hud.incomingBossRow !== null && ` · Chefe no ${hud.incomingBossRow + 1}`}
                {caravanaRows.length > 0 && ` · Caravana em ${caravanaRows.join(', ')}`}
                {armoredRows.length > 0 && ` · Blindadas em ${armoredRows.join(', ')}`}
                {hud.armor > 0 && ` (−${hud.armor} por acerto)`}
              </span>
              {hud.openingPair && (
                <span className="wave-pair wave-brief">
                  <span className="pair-portraits">
                    {hud.openingPair.types.map(type => (
                      <EnemyPortrait key={type} type={type} size={32} />
                    ))}
                  </span>
                  <span>
                    <strong>{hud.waveTitle} no corredor {hud.openingPair.row + 1}</strong>
                    {hud.waveSubtitle}
                  </span>
                </span>
              )}
              {hud.incomingBossStrategy && <span className="wave-brief">{hud.incomingBossStrategy}</span>}
              {hud.currentWave === JUNCTION_WAVE && (
                <label className="junction-picker">Rota
                  <select value={hud.junction ?? ''} onChange={event => onJunction((event.target.value || null) as JunctionMode | null)}>
                    <option value="">Fileiras retas</option>
                    <option value="livre">Junção 2 → 3</option>
                    <option value="esquina">Esquina 2 → 3</option>
                  </select>
                  {hud.junction && <span>{hud.junction === 'esquina' ? 'Visão limitada na casa 4 do corredor 3.' : 'Duas filas juntas a partir da casa 4.'}</span>}
                </label>
              )}
              {bonus ? (
                <span className="wave-clear-note" title={bonus.description}>Bônus desta onda · {bonus.name}</span>
              ) : hud.banner ? (
                <span className="wave-clear-note" role="status">{hud.banner.subtitle}</span>
              ) : (
                <span className="wave-reward">
                  {hud.waveIncome !== null ? `Ao concluir · +${hud.waveIncome} fichas` : `Recompensa · ${hud.turnReward}`}
                </span>
              )}
              {hud.incomingTypes && (
                <details className="wave-intel">
                  <summary>Quem vem pela rua</summary>
                  <ul>
                    {Object.entries(hud.incomingTypes).map(([type, count]) => (
                      <li key={type}>{count} × {ENEMIES_CONFIG[type as EnemyType].name}</li>
                    ))}
                  </ul>
                </details>
              )}
              {hud.cooler && (
                <button type="button" className="cooler-open-btn" aria-haspopup="dialog" onClick={onOpenCooler}>
                  Caixa térmica{hud.cooler.delivery ? ` · corredor ${hud.cooler.delivery.row + 1}` : ''}
                </button>
              )}
              <button
                type="button"
                className={hud.cooler ? 'btn-skip-prep cooler-start-btn' : 'btn-skip-prep'}
                onClick={onStartWave}
              >
                Iniciar onda
              </button>
              {hud.activeTask && (
                <button
                  type="button"
                  className="task-offer"
                  aria-haspopup="dialog"
                  onClick={onOpenTask}
                  title={TASK_BONUSES[hud.activeTask.type].description}
                >
                  {hud.activeTask.title} opcional <span>+{TASK_REWARD_FICHAS} fichas ou {TASK_BONUSES[hud.activeTask.type].name}</span>
                </button>
              )}
            </>
          )}
        </div>
      </div>

      <div className="hud-controls">
        {hud.canUseSidewalk && (hud.phase === 'playing' || isPaused) && (
          <button type="button" className="hud-btn" onClick={onOpenSidewalk} aria-haspopup="dialog">
            Calçada
          </button>
        )}
        {hud.phase === 'playing' && (
          <button
            type="button"
            className={`hud-btn ${hud.waveSpeed === 2 ? 'hud-btn-accent' : ''}`}
            onClick={onToggleWaveSpeed}
            title="Alternar velocidade da onda entre 1× e 2×"
            aria-label="Velocidade 2×"
            aria-pressed={hud.waveSpeed === 2}
          >
            {hud.waveSpeed}×
          </button>
        )}
        <button
          type="button"
          className={`hud-btn ${autoOrbit ? 'hud-btn-accent' : ''}`}
          onClick={onToggleAutoOrbit}
          title="Girar câmera 360° pelo boteco (ou arraste com botão direito / Q e E)"
        >
          <RestartGlyph size={14} />
          <span>360°</span>
        </button>
        <button
          type="button"
          className="hud-btn"
          onClick={onResetCamera}
          title="Voltar câmera para visão isométrica padrão"
        >
          <span>CAM RESET</span>
        </button>
        <button
          type="button"
          className={`hud-btn ${isPaused ? 'hud-btn-accent' : ''}`}
          onClick={onTogglePause}
        >
          <PauseGlyph size={15} paused={isPaused} />
          <span>{isPaused ? 'RETOMAR' : 'PAUSAR'}</span>
        </button>
        {onRestart && (
          <button
            type="button"
            className="hud-btn"
            onClick={onRestart}
            title="Reiniciar turno atual"
          >
            <RestartGlyph size={15} />
            <span>REINICIAR</span>
          </button>
        )}
        {(hud.phase === 'playing' || isPaused) && (
          <button
            type="button"
            className="hud-btn icon-only hud-jukebox"
            onClick={onOpenJukebox}
            title="Jukebox"
            aria-label="Abrir jukebox"
            aria-haspopup="dialog"
          >
            ♫
          </button>
        )}
        <button
          type="button"
          className="hud-btn icon-only"
          onClick={onToggleMute}
          title={muted ? 'Ativar som' : 'Silenciar som'}
          aria-label={muted ? 'Ativar som' : 'Silenciar som'}
        >
          <SoundGlyph size={17} muted={muted} />
        </button>
        <button
          type="button"
          className="hud-btn icon-only"
          onClick={onOpenSettings}
          title="Configurações"
          aria-label="Configurações"
        >
          <GearGlyph size={17} />
        </button>
      </div>
      <BossHealth hud={hud} />
      {hud.waveState === 'prep' && hud.phase === 'playing' && !hud.bossActive && (
        <button
          type="button"
          className="hud-prep-banner wood-plaque-rivets"
          onClick={onStartWave}
          title="Clique para chamar a onda agora"
        >
          <span className="prep-mug" aria-hidden="true">
            <BeerMugIcon size={22} />
          </span>
          <span className="prep-label">
            A PRÓXIMA ONDA ESTÁ PRONTA · <strong>ONDA {hud.turnWave}/5</strong>
          </span>
          <span className="prep-cta">INICIAR ▶</span>
          <span className="prep-mug" aria-hidden="true">
            <BeerMugIcon size={22} />
          </span>
        </button>
      )}
    </header>
  );
};
