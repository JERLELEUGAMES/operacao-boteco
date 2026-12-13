import React from 'react';

export const CoinIcon: React.FC<{ size?: number }> = ({ size = 24 }) => (
  <svg width={size} height={size} viewBox="0 0 48 48" aria-hidden="true" className="ui-svg-icon">
    <defs>
      <radialGradient id="coinGold" cx="35%" cy="30%" r="70%">
        <stop offset="0%" stopColor="#fef9c3" />
        <stop offset="45%" stopColor="#facc15" />
        <stop offset="85%" stopColor="#d97706" />
        <stop offset="100%" stopColor="#78350f" />
      </radialGradient>
    </defs>
    <circle cx="24" cy="26" r="20" fill="#78350f" />
    <circle cx="24" cy="23" r="20" fill="url(#coinGold)" stroke="#fef08a" strokeWidth="2.5" />
    <circle cx="24" cy="23" r="14.5" fill="none" stroke="#b45309" strokeWidth="2" />
    <text x="24" y="29" textAnchor="middle" fill="#78350f" fontWeight="900" fontSize="18" fontFamily="system-ui, sans-serif">
      $
    </text>
  </svg>
);

export const BeerMugIcon: React.FC<{ size?: number; dimmed?: boolean }> = ({
  size = 24,
  dimmed = false,
}) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 48 48"
    aria-hidden="true"
    className={`ui-svg-icon ${dimmed ? 'dimmed' : ''}`}
  >
    <defs>
      <linearGradient id="beerLiquid" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stopColor="#fde047" />
        <stop offset="60%" stopColor="#f59e0b" />
        <stop offset="100%" stopColor="#b45309" />
      </linearGradient>
    </defs>
    {/* Handle */}
    <path
      d="M32 19 H39 C42 19 42 35 39 35 H32"
      fill="none"
      stroke="#fef3c7"
      strokeWidth="4.5"
      strokeLinecap="round"
    />
    {/* Mug body */}
    <rect
      x="10"
      y="14"
      width="23"
      height="28"
      rx="4"
      fill="url(#beerLiquid)"
      stroke="#78350f"
      strokeWidth="2.2"
    />
    <rect x="14" y="19" width="3" height="19" rx="1.5" fill="rgba(255,255,255,0.45)" />
    <rect x="21" y="19" width="3" height="19" rx="1.5" fill="rgba(255,255,255,0.28)" />
    {/* Frothy foam */}
    <path
      d="M8 14 C7 8 15 6 19 9 C22 5 30 6 33 10 C37 11 36 17 32 17 C29 20 24 19 22 17 C18 20 10 19 8 14 Z"
      fill="#ffffff"
      stroke="#cbd5e1"
      strokeWidth="1.5"
    />
  </svg>
);

export const SkullIcon: React.FC<{ size?: number }> = ({ size = 24 }) => (
  <svg width={size} height={size} viewBox="0 0 48 48" aria-hidden="true" className="ui-svg-icon">
    <path
      d="M11 22 C11 11 37 11 37 22 C37 28 33 31 32 34 L32 40 L16 40 L16 34 C15 31 11 28 11 22 Z"
      fill="#f8fafc"
      stroke="#334155"
      strokeWidth="2.5"
    />
    <ellipse cx="18" cy="23" rx="4.2" ry="4.8" fill="#1e293b" />
    <ellipse cx="30" cy="23" rx="4.2" ry="4.8" fill="#1e293b" />
    <polygon points="24,27 21.5,32 26.5,32" fill="#1e293b" />
    <line x1="20" y1="36" x2="20" y2="40" stroke="#334155" strokeWidth="2.2" />
    <line x1="24" y1="36" x2="24" y2="40" stroke="#334155" strokeWidth="2.2" />
    <line x1="28" y1="36" x2="28" y2="40" stroke="#334155" strokeWidth="2.2" />
  </svg>
);

export const TrophyLaurelIcon: React.FC<{ size?: number }> = ({ size = 56 }) => (
  <svg width={size} height={size} viewBox="0 0 80 64" aria-hidden="true" className="ui-svg-icon">
    <path d="M16 44 C8 34 8 22 16 14 C13 24 14 34 20 42 Z" fill="#facc15" stroke="#92400e" strokeWidth="1.5" />
    <path d="M64 44 C72 34 72 22 64 14 C67 24 66 34 60 42 Z" fill="#facc15" stroke="#92400e" strokeWidth="1.5" />
    <path d="M26 14 H54 V27 C54 37 46 42 40 42 C34 42 26 37 26 27 Z" fill="#fbbf24" stroke="#78350f" strokeWidth="2.5" />
    <path d="M26 17 H18 C16 25 20 31 26 30" fill="none" stroke="#fbbf24" strokeWidth="3.5" />
    <path d="M54 17 H62 C64 25 60 31 54 30" fill="none" stroke="#fbbf24" strokeWidth="3.5" />
    <rect x="36" y="42" width="8" height="9" fill="#d97706" />
    <rect x="28" y="50" width="24" height="7" rx="2" fill="#92400e" stroke="#facc15" strokeWidth="2" />
  </svg>
);

export const DefeatSkullLaurelIcon: React.FC<{ size?: number }> = ({ size = 56 }) => (
  <svg width={size} height={size} viewBox="0 0 80 64" aria-hidden="true" className="ui-svg-icon">
    <path d="M18 46 C9 36 10 22 19 14 C15 24 16 35 22 44 Z" fill="#dc2626" stroke="#7f1d1d" strokeWidth="1.5" />
    <path d="M62 46 C71 36 70 22 61 14 C65 24 64 35 58 44 Z" fill="#dc2626" stroke="#7f1d1d" strokeWidth="1.5" />
    <g transform="translate(16,8)">
      <SkullIcon size={48} />
    </g>
  </svg>
);

export const PauseGlyph: React.FC<{ size?: number; paused?: boolean }> = ({
  size = 18,
  paused = false,
}) => (
  <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true" className="ui-svg-icon">
    {paused ? (
      <polygon points="6,4 20,12 6,20" fill="#currentColor" style={{ fill: 'currentColor' }} />
    ) : (
      <>
        <rect x="5" y="4" width="5" height="16" rx="1.5" fill="currentColor" />
        <rect x="14" y="4" width="5" height="16" rx="1.5" fill="currentColor" />
      </>
    )}
  </svg>
);

export const RestartGlyph: React.FC<{ size?: number }> = ({ size = 18 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true" className="ui-svg-icon">
    <path
      d="M19 8 A8 8 0 1 0 20 14"
      fill="none"
      stroke="currentColor"
      strokeWidth="3"
      strokeLinecap="round"
    />
    <polygon points="21,3 21,10 14,10" fill="currentColor" />
  </svg>
);

export const SoundGlyph: React.FC<{ size?: number; muted?: boolean }> = ({
  size = 18,
  muted = false,
}) => (
  <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true" className="ui-svg-icon">
    <polygon points="3,9 8,9 14,4 14,20 8,15 3,15" fill="currentColor" />
    {muted ? (
      <path d="M17 9 L22 15 M22 9 L17 15" stroke="#fca5a5" strokeWidth="2.6" strokeLinecap="round" />
    ) : (
      <>
        <path d="M17 8.5 Q20 12 17 15.5" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" />
        <path d="M19.5 6 Q23.5 12 19.5 18" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" />
      </>
    )}
  </svg>
);

export const GearGlyph: React.FC<{ size?: number }> = ({ size = 18 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true" className="ui-svg-icon">
    <path
      d="M12 2 L14 4.5 L17.2 4 L18 7.2 L21 8.8 L19.8 12 L21 15.2 L18 16.8 L17.2 20 L14 19.5 L12 22 L10 19.5 L6.8 20 L6 16.8 L3 15.2 L4.2 12 L3 8.8 L6 7.2 L6.8 4 L10 4.5 Z"
      fill="currentColor"
    />
    <circle cx="12" cy="12" r="4" fill="#3d1806" />
  </svg>
);
