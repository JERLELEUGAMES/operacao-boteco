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
      {hud.bossActive && (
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
            <div className="boss-scream-alert">
              ⚠️ ELA VAI GRITAR NA LINHA {(hud.bossRow ?? 0) + 1}! GARÇONS SERÃO PARALISADOS!
            </div>
          )}
        </div>
      )}

      {hud.ownerAlertText && (
        <div className="owner-shout-box">
          <span className="owner-tag">SEU ZÉ (DONO):</span> “{hud.ownerAlertText}”
        </div>
      )}

      {showWaveBanner && hud.banner && <WaveBanner banner={hud.banner} />}
    </>
  );
};
