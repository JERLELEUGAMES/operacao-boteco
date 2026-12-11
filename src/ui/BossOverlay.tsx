import React from 'react';
import type { BannerMessage, HudSnapshot } from '../game/types';
import './boss.css';

interface BossOverlayProps {
  hud: HudSnapshot;
  showWaveBanner: boolean;
}

export const WaveBanner: React.FC<{ banner: BannerMessage }> = ({ banner }) => (
  <div className={`wave-banner banner-${banner.variant}`}>
    <div className="banner-title">{banner.title}</div>
    {banner.subtitle && <div className="banner-subtitle">{banner.subtitle}</div>}
  </div>
);

export const BossOverlay: React.FC<BossOverlayProps> = ({ hud, showWaveBanner }) => {
  return (
    <>
      {hud.ownerAlertText && (
        <div className="owner-shout-box">
          <span className="owner-tag">SEU ZÉ (DONO):</span> “{hud.ownerAlertText}”
        </div>
      )}

      {showWaveBanner && hud.banner && <WaveBanner banner={hud.banner} />}
    </>
  );
};

export const BossHealth: React.FC<{ hud: HudSnapshot }> = ({ hud }) => {
  if (!hud.bossActive) return null;
  const combat = hud.bossCombat;
  return (
    <div className="boss-bar-wrap">
      <div className="boss-bar-label">
        <span>👑 CHEFE: {hud.bossName.toUpperCase()}</span>
        <span>
          {Math.ceil(hud.bossHp)} / {hud.bossMaxHp} PV
        </span>
      </div>
      <div className="boss-bar-track">
        <div
          className="boss-bar-fill"
          style={{
            width: `${Math.max(0, Math.min(100, (hud.bossHp / hud.bossMaxHp) * 100))}%`,
          }}
        />
      </div>
      {combat?.phaseLabel && <div className="boss-phase-label">{combat.phaseLabel}</div>}
      {combat && combat.shieldHp > 0 && (
        <div className="boss-shield">
          <div className="boss-shield-label">
            <span>Bolsa blindada</span>
            <span>{Math.ceil(combat.shieldHp)} / {combat.shieldMaxHp}</span>
          </div>
          <div className="boss-bar-track">
            <div
              className="boss-bar-fill boss-shield-fill"
              style={{ width: `${combat.shieldHp / combat.shieldMaxHp * 100}%` }}
            />
          </div>
        </div>
      )}
      <div className="boss-combat-updates" role="status">
        {combat?.warnings.map((warning) => <div className="boss-warning" key={warning}>{warning}</div>)}
        {combat?.status && <div className="boss-combat-status">{combat.status}</div>}
      </div>
    </div>
  );
};
