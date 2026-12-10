import React from 'react';
import type { BannerMessage, HudSnapshot } from '../game/types';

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
      {hud.bossScreamWarning && (
        <div className="boss-scream-alert" role="status">
          ⚠️ GRITO NO CORREDOR {(hud.bossRow ?? 0) + 1}! AS TORRES VÃO PARALISAR.
        </div>
      )}
    </div>
  );
};
