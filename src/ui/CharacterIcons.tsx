import React, { useEffect, useState } from 'react';
import { ENEMIES_CONFIG, type EnemyType, type NeighborType } from '../config/enemiesConfig';
import type { HelperType } from '../config/helpersConfig';
import { getHelperPortrait3D, subscribeHelperPortraits } from '../three/PortraitRenderer3D';

export const HelperPortrait: React.FC<{ type: HelperType; size?: number }> = ({
  type,
  size = 44,
}) => {
  const [src3d, setSrc3d] = useState<string | null>(() => getHelperPortrait3D(type));

  useEffect(() => {
    setSrc3d(getHelperPortrait3D(type));
    return subscribeHelperPortraits(() => {
      setSrc3d(getHelperPortrait3D(type));
    });
  }, [type]);

  if (src3d) {
    return (
      <img
        src={src3d}
        alt=""
        width={size}
        height={size}
        className="helper-portrait-3d"
        draggable={false}
      />
    );
  }

  switch (type) {
    case 'garrafa':
      return (
        <svg width={size} height={size} viewBox="0 0 64 64" aria-hidden="true">
          <defs>
            <linearGradient id="bgGarrafa" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#92400e" />
              <stop offset="100%" stopColor="#451a03" />
            </linearGradient>
          </defs>
          <rect x="2" y="2" width="60" height="60" rx="12" fill="url(#bgGarrafa)" stroke="#fbbf24" strokeWidth="3" />
          <path d="M12 58 C12 42, 50 42, 50 58" fill="#15803d" stroke="#052e16" strokeWidth="2" />
          <path d="M20 58 C20 46, 42 46, 42 58" fill="#0369a1" />
          <circle cx="31" cy="29" r="13" fill="#f1c27d" stroke="#78350f" strokeWidth="1.8" />
          <path d="M17 24 Q31 10 44 24 Z" fill="#1d4ed8" stroke="#1e3a8a" strokeWidth="1.5" />
          <rect x="18" y="22" width="27" height="4.5" rx="2" fill="#2563eb" />
          <ellipse cx="27" cy="34" rx="6" ry="2.6" fill="#292524" />
          <ellipse cx="35" cy="34" rx="6" ry="2.6" fill="#292524" />
          <circle cx="27" cy="28" r="2.1" fill="#111827" />
          <circle cx="35" cy="28" r="2.1" fill="#111827" />
          <circle cx="31" cy="31" r="2.8" fill="#e07a5f" />
          {/* Two green beer bottles */}
          <rect x="6" y="26" width="8" height="22" rx="3" fill="#22c55e" stroke="#052e16" strokeWidth="1.5" />
          <rect x="8" y="20" width="4" height="7" fill="#16a34a" />
          <rect x="49" y="24" width="8" height="22" rx="3" fill="#22c55e" stroke="#052e16" strokeWidth="1.5" />
          <rect x="51" y="18" width="4" height="7" fill="#16a34a" />
        </svg>
      );
    case 'pedrada':
      return (
        <svg width={size} height={size} viewBox="0 0 64 64" aria-hidden="true">
          <rect x="2" y="2" width="60" height="60" rx="12" fill="#5c280c" stroke="#f59e0b" strokeWidth="3" />
          <path d="M13 58 C13 42, 49 42, 49 58" fill="#57534e" stroke="#1c1917" strokeWidth="2" />
          <path d="M21 58 C21 46, 41 46, 41 58" fill="#d6d3d1" />
          <circle cx="31" cy="28" r="12.5" fill="#f1c27d" stroke="#78350f" strokeWidth="1.8" />
          <path d="M19 22 Q31 12 43 22 Z" fill="#9ca3af" stroke="#4b5563" strokeWidth="1.5" />
          <ellipse cx="27" cy="33" rx="6" ry="2.5" fill="#4b5563" />
          <ellipse cx="35" cy="33" rx="6" ry="2.5" fill="#4b5563" />
          <circle cx="27" cy="27" r="2" fill="#1f2937" />
          <circle cx="35" cy="27" r="2" fill="#1f2937" />
          {/* Stones */}
          <polygon points="46,24 58,28 56,42 44,40" fill="#94a3b8" stroke="#334155" strokeWidth="2" />
          <polygon points="8,26 17,24 19,34 10,36" fill="#64748b" stroke="#334155" strokeWidth="1.5" />
        </svg>
      );
    case 'trabuco':
      return (
        <svg width={size} height={size} viewBox="0 0 64 64" aria-hidden="true">
          <rect x="2" y="2" width="60" height="60" rx="12" fill="#7c2d12" stroke="#f97316" strokeWidth="3" />
          <path d="M12 58 C12 42, 48 42, 48 58" fill="#dc2626" stroke="#7f1d1d" strokeWidth="2" />
          <circle cx="29" cy="28" r="12" fill="#e0a96d" stroke="#78350f" strokeWidth="1.8" />
          <path d="M17 22 Q29 12 41 22 Z" fill="#78350f" />
          <rect x="18" y="25" width="9" height="5" rx="1.5" fill="#111827" />
          <rect x="30" y="25" width="9" height="5" rx="1.5" fill="#111827" />
          <ellipse cx="29" cy="34" rx="7" ry="2.5" fill="#1c1917" />
          {/* Shotgun & Cartoon Blaster */}
          <polygon points="32,39 58,31 58,44 32,43" fill="#475569" stroke="#0f172a" strokeWidth="2" />
          <polygon points="8,22 20,25 18,35 7,33" fill="#2563eb" stroke="#1e3a8a" strokeWidth="1.5" />
          <circle cx="58" cy="37" r="3.5" fill="#fef08a" />
        </svg>
      );
    case 'latinha':
      return (
        <svg width={size} height={size} viewBox="0 0 64 64" aria-hidden="true">
          <rect x="2" y="2" width="60" height="60" rx="12" fill="#78350f" stroke="#facc15" strokeWidth="3" />
          <path d="M14 58 C14 42, 50 42, 50 58" fill="#f1f5f9" stroke="#94a3b8" strokeWidth="2" />
          <circle cx="32" cy="29" r="12" fill="#f1c27d" stroke="#78350f" strokeWidth="1.8" />
          <path d="M20 23 Q32 11 44 23 Z" fill="#18181b" />
          <rect x="19" y="21" width="26" height="4" rx="2" fill="#3f3f46" />
          <line x1="23" y1="24" x2="29" y2="26" stroke="#18181b" strokeWidth="2.5" />
          <line x1="41" y1="24" x2="35" y2="26" stroke="#18181b" strokeWidth="2.5" />
          <circle cx="28" cy="29" r="2" fill="#1f2937" />
          <circle cx="36" cy="29" r="2" fill="#1f2937" />
          <rect x="44" y="30" width="11" height="18" rx="3" fill="#f59e0b" stroke="#78350f" strokeWidth="2" />
          <rect x="44" y="35" width="11" height="6" fill="#dc2626" />
        </svg>
      );
    case 'cadeira':
      return (
        <svg width={size} height={size} viewBox="0 0 64 64" aria-hidden="true">
          <rect x="2" y="2" width="60" height="60" rx="12" fill="#7f1d1d" stroke="#fbbf24" strokeWidth="3" />
          <path d="M10 58 C10 38, 48 38, 48 58" fill="#1d4ed8" stroke="#1e3a8a" strokeWidth="2" />
          <circle cx="28" cy="26" r="13" fill="#c68642" stroke="#451a03" strokeWidth="1.8" />
          <rect x="17" y="22" width="10" height="5" rx="1.5" fill="#111827" />
          <rect x="29" y="22" width="10" height="5" rx="1.5" fill="#111827" />
          <path d="M18 18 Q28 11 38 18" fill="#18181b" />
          {/* Red Plastic Chair Shield */}
          <rect x="38" y="23" width="18" height="20" rx="3" fill="#ef4444" stroke="#7f1d1d" strokeWidth="2" />
          <rect x="42" y="27" width="10" height="7" rx="1.5" fill="#b91c1c" />
          <rect x="39" y="42" width="4" height="13" fill="#dc2626" />
          <rect x="51" y="42" width="4" height="13" fill="#dc2626" />
        </svg>
      );
    case 'copo':
      return (
        <svg width={size} height={size} viewBox="0 0 64 64" aria-hidden="true">
          <rect x="2" y="2" width="60" height="60" rx="12" fill="#5c280c" stroke="#fbbf24" strokeWidth="3" />
          <path d="M14 58 C14 42, 46 42, 46 58" fill="#166534" stroke="#052e16" strokeWidth="2" />
          <circle cx="29" cy="29" r="12" fill="#f1c27d" stroke="#78350f" strokeWidth="1.8" />
          <path d="M15 22 Q29 10 43 22 Z" fill="#b45309" stroke="#78350f" strokeWidth="1.5" />
          <rect x="13" y="20" width="32" height="4" rx="2" fill="#d97706" />
          <ellipse cx="25" cy="34" rx="6" ry="2.8" fill="#e5e7eb" />
          <ellipse cx="33" cy="34" rx="6" ry="2.8" fill="#e5e7eb" />
          <circle cx="25" cy="28" r="2" fill="#1f2937" />
          <circle cx="33" cy="28" r="2" fill="#1f2937" />
          {/* Green Bottle + Frothy Mug */}
          <rect x="6" y="27" width="7" height="20" rx="2.5" fill="#16a34a" stroke="#052e16" strokeWidth="1.5" />
          <rect x="43" y="30" width="13" height="18" rx="3" fill="#f59e0b" stroke="#78350f" strokeWidth="2" />
          <circle cx="49" cy="28" r="7.5" fill="#ffffff" stroke="#e2e8f0" strokeWidth="1.2" />
        </svg>
      );
  }
};

const NEIGHBOR_PORTRAITS: Record<NeighborType, { skin: string; details: React.ReactNode }> = {
  van: {
    skin: '#b87548',
    details: <>
      <path d="M18 24Q20 5 37 12Q45 14 46 23" fill="#fff" />
      <path d="M18 23H49" stroke="#fde047" strokeWidth="4" strokeLinecap="round" />
      <path d="M20 50H44" stroke="#172033" strokeWidth="5" />
      <circle cx="46" cy="46" r="9" fill="none" stroke="#020617" strokeWidth="4" />
      <path d="M37 44H55M46 44V55" stroke="#020617" strokeWidth="3" />
    </>,
  },
  professora: {
    skin: '#975938',
    details: <>
      <circle cx="37" cy="13" r="7" fill="#291a18" />
      <path d="M29 16L48 8" stroke="#facc15" strokeWidth="3" />
      <path d="M18 29Q16 13 31 13Q47 12 46 28L31 20Z" fill="#291a18" />
      <g fill="none" stroke="#3b2318" strokeWidth="2">
        <circle cx="26" cy="29" r="5" /><circle cx="38" cy="29" r="5" /><path d="M31 29H33" />
      </g>
      <path d="M38 38L51 35L55 51L42 54Z" fill="#dc2626" stroke="#fef3c7" strokeWidth="2" />
    </>,
  },
  tia: {
    skin: '#f2ac81',
    details: <>
      <path d="M13 40Q13 11 31 11Q49 11 50 37L44 36L39 20Q28 27 19 24L20 39Z" fill="#9a3412" />
      <path d="M16 24Q29 6 46 21" fill="none" stroke="#fff7ed" strokeWidth="3" />
      <path d="M43 53L34 38L42 34L45 39L46 33L56 36L50 53Z" fill="#facc15" stroke="#78350f" strokeWidth="1.5" />
      <path d="M39 44L53 45" stroke="#78350f" strokeDasharray="2 2" strokeWidth="2" />
    </>,
  },
  cunhado: {
    skin: '#c68642',
    details: <>
      <path d="M17 24Q20 5 40 13L46 24Z" fill="#422006" />
      <path d="M17 22H46" stroke="#fde047" strokeWidth="5" />
      <path d="M24 44L32 50L40 44" fill="none" stroke="#166534" strokeWidth="4" />
      <rect x="39" y="42" width="17" height="12" rx="2" fill="#dc2626" />
      <rect x="38" y="40" width="19" height="5" rx="2" fill="#fff" />
    </>,
  },
  mecanico: {
    skin: '#d79665',
    details: <>
      <path d="M17 24Q16 10 32 10Q46 10 46 22L51 25H30Z" fill="#172554" stroke="#38bdf8" strokeWidth="2" />
      <path d="M39 52L46 41Q42 37 48 31L49 36L53 38L57 34Q58 44 51 44L44 55Z" fill="#e2e8f0" stroke="#334155" strokeWidth="1.5" />
    </>,
  },
  proprietario: {
    skin: '#f5c29c',
    details: <>
      <path d="M19 19Q12 26 19 33M44 18Q52 23 45 32" fill="none" stroke="#cbd5e1" strokeWidth="5" />
      <path d="M23 38Q32 27 41 38Z" fill="#64748b" />
      <path d="M25 44V55M38 44V55" stroke="#422006" strokeWidth="4" />
      <g fill="none" stroke="#facc15" strokeWidth="4">
        <circle cx="50" cy="35" r="5" /><path d="M48 40L43 53L49 55" />
      </g>
    </>,
  },
  eletricista: {
    skin: '#905432',
    details: <>
      <path d="M16 24Q16 10 31 10Q47 10 47 24" fill="#facc15" />
      <path d="M30 10V19" stroke="#fff59a" strokeWidth="4" />
      <path d="M14 23H49" stroke="#eab308" strokeWidth="5" strokeLinecap="round" />
      <path d="M20 50H44" stroke="#e2ff88" strokeWidth="4" />
      <path d="M48 31L38 45H45L42 56L56 39H49L53 31Z" fill="#facc15" stroke="#713f12" strokeWidth="1.5" />
    </>,
  },
  agiota: {
    skin: '#cf865c',
    details: <>
      <path d="M12 23L19 20L23 10H40L44 20L52 23Z" fill="#fffbeb" />
      <path d="M20 18H43" stroke="#111827" strokeWidth="4" />
      <path d="M17 26H46L43 33H35L32 29L29 33H21Z" fill="#020617" />
      <path d="M31 44L35 53L31 56L27 53Z" fill="#facc15" />
      <path d="M36 45L52 38L57 48L41 55Z" fill="#4ade80" stroke="#064e3b" strokeWidth="2" />
      <path d="M44 42L49 52" stroke="#fffbeb" strokeWidth="4" />
    </>,
  },
};

export const EnemyPortrait: React.FC<{ type: EnemyType; size?: number }> = ({
  type,
  size = 44,
}) => {
  switch (type) {
    case 'esposa':
      return (
        <svg width={size} height={size} viewBox="0 0 64 64" aria-hidden="true">
          <circle cx="32" cy="32" r="29" fill="#4c0519" stroke="#f43f5e" strokeWidth="3" />
          <circle cx="42" cy="18" r="6" fill="#451a03" />
          <circle cx="32" cy="29" r="12" fill="#f1c27d" />
          <path d="M20 26 Q32 14 44 26" fill="#451a03" />
          <line x1="24" y1="24" x2="30" y2="27" stroke="#1f2937" strokeWidth="2.2" />
          <line x1="40" y1="24" x2="34" y2="27" stroke="#1f2937" strokeWidth="2.2" />
          <path d="M27 36 Q32 32 37 36" stroke="#9f1239" strokeWidth="2" fill="none" />
          <path d="M20 56 C20 43, 44 43, 44 56" fill="#f43f5e" />
        </svg>
      );
    case 'amante':
      return (
        <svg width={size} height={size} viewBox="0 0 64 64" aria-hidden="true">
          <circle cx="32" cy="32" r="29" fill="#4a044e" stroke="#d946ef" strokeWidth="3" />
          <path d="M18 32 Q32 10 46 32 L48 48 L16 48 Z" fill="#18181b" />
          <circle cx="32" cy="29" r="11" fill="#f1c27d" />
          <rect x="21" y="24" width="10" height="6" rx="2" fill="#09090b" />
          <rect x="33" y="24" width="10" height="6" rx="2" fill="#09090b" />
          <ellipse cx="32" cy="35" rx="4" ry="2" fill="#be185d" />
          <path d="M20 56 C20 43, 44 43, 44 56" fill="#c026d3" />
        </svg>
      );
    case 'sogra':
      return (
        <svg width={size} height={size} viewBox="0 0 64 64" aria-hidden="true">
          <circle cx="32" cy="32" r="29" fill="#134e4a" stroke="#14b8a6" strokeWidth="3" />
          <circle cx="32" cy="14" r="7" fill="#d1d5db" />
          <circle cx="32" cy="29" r="12" fill="#f5d0b5" />
          <circle cx="27" cy="28" r="4" fill="none" stroke="#d97706" strokeWidth="2" />
          <circle cx="37" cy="28" r="4" fill="none" stroke="#d97706" strokeWidth="2" />
          <path d="M27 36 Q32 32 37 36" stroke="#7c2d12" strokeWidth="2.2" fill="none" />
          <path d="M18 56 C18 42, 46 42, 46 56" fill="#0d9488" />
        </svg>
      );
    case 'vizinha':
      return (
        <svg width={size} height={size} viewBox="0 0 64 64" aria-hidden="true">
          <circle cx="32" cy="32" r="29" fill="#713f12" stroke="#eab308" strokeWidth="3" />
          <circle cx="32" cy="29" r="12" fill="#f1c27d" />
          <circle cx="23" cy="17" r="4" fill="#f472b6" />
          <circle cx="32" cy="15" r="4" fill="#f472b6" />
          <circle cx="41" cy="17" r="4" fill="#f472b6" />
          <circle cx="27" cy="28" r="2" fill="#1f2937" />
          <circle cx="37" cy="28" r="2" fill="#1f2937" />
          <ellipse cx="32" cy="35" rx="4" ry="2.2" fill="#ea580c" />
          <path d="M20 56 C20 43, 44 43, 44 56" fill="#f59e0b" />
        </svg>
      );
    case 'filho':
      return (
        <svg width={size} height={size} viewBox="0 0 64 64" aria-hidden="true">
          <circle cx="32" cy="32" r="29" fill="#1e3a8a" stroke="#3b82f6" strokeWidth="3" />
          <path d="M18 56 C18 42, 46 42, 46 56" fill="#2563eb" />
          <circle cx="32" cy="30" r="11" fill="#f1c27d" />
          <path d="M20 26 Q32 14 44 26 Z" fill="#dc2626" />
          <rect x="38" y="22" width="12" height="4" rx="2" fill="#991b1b" />
          <circle cx="28" cy="30" r="2" fill="#1f2937" />
          <circle cx="36" cy="30" r="2" fill="#1f2937" />
          <line x1="27" y1="36" x2="37" y2="35" stroke="#7c2d12" strokeWidth="2.2" />
        </svg>
      );
    case 'chefe':
      return (
        <svg width={size} height={size} viewBox="0 0 64 64" aria-hidden="true">
          <circle cx="32" cy="32" r="29" fill="#450a0a" stroke="#facc15" strokeWidth="3" />
          <ellipse cx="32" cy="20" rx="15" ry="11" fill="#27272a" />
          <circle cx="32" cy="30" r="12" fill="#f1c27d" />
          <line x1="23" y1="24" x2="30" y2="27" stroke="#18181b" strokeWidth="2.5" />
          <line x1="41" y1="24" x2="34" y2="27" stroke="#18181b" strokeWidth="2.5" />
          <ellipse cx="32" cy="36" rx="5" ry="3" fill="#b91c1c" />
          <circle cx="19" cy="33" r="3" fill="none" stroke="#facc15" strokeWidth="2" />
          <circle cx="45" cy="33" r="3" fill="none" stroke="#facc15" strokeWidth="2" />
          <path d="M18 56 C18 42, 46 42, 46 56" fill="#991b1b" />
        </svg>
      );
    default: {
      const { skin, details } = NEIGHBOR_PORTRAITS[type];
      const color = ENEMIES_CONFIG[type].accentColor;
      return (
        <svg width={size} height={size} viewBox="0 0 64 64" aria-hidden="true">
          <circle cx="32" cy="32" r="29" fill="#0b1020" stroke={color} strokeWidth="3" />
          <circle cx="32" cy="32" r="27" fill={color} opacity="0.18" />
          <path d="M16 54Q19 41 31 41Q45 41 48 54Q32 63 16 54" fill={color} />
          <circle cx="31.5" cy="29" r="13.5" fill={skin} />
          <circle cx="26" cy="29" r="2" fill="#171717" />
          <circle cx="38" cy="29" r="2" fill="#171717" />
          <path d="M27 37Q32 34 37 37" fill="none" stroke="#451a03" strokeWidth="2" />
          {details}
        </svg>
      );
    }
  }
};
