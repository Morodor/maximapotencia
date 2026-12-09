// src/components/achievements/RankMedalSvg.jsx
import React, { useId } from 'react';

const RANK_PALETTES = {
  iron: {
    main1: '#94a3b8', main2: '#475569', main3: '#1e293b',
    rim1: '#cbd5e1', rim2: '#475569',
    gem1: '#94a3b8', gem2: '#334155',
    wing1: '#64748b', wing2: '#334155',
    tierLevel: 1
  },
  bronze: {
    main1: '#f59e0b', main2: '#b45309', main3: '#451a03',
    rim1: '#fcd34d', rim2: '#92400e',
    gem1: '#fb923c', gem2: '#9a3412',
    wing1: '#d97706', wing2: '#78350f',
    tierLevel: 2
  },
  silver: {
    main1: '#f8fafc', main2: '#94a3b8', main3: '#334155',
    rim1: '#ffffff', rim2: '#64748b',
    gem1: '#e0f2fe', gem2: '#64748b',
    wing1: '#cbd5e1', wing2: '#475569',
    tierLevel: 3
  },
  gold: {
    main1: '#fef08a', main2: '#f59e0b', main3: '#92400e',
    rim1: '#fef9c3', rim2: '#b45309',
    gem1: '#fde047', gem2: '#d97706',
    wing1: '#fbbf24', wing2: '#b45309',
    tierLevel: 4
  },
  platinum: {
    main1: '#99f6e4', main2: '#14b8a6', main3: '#115e59',
    rim1: '#ccfbf1', rim2: '#0f766e',
    gem1: '#5eead4', gem2: '#0d9488',
    wing1: '#2dd4bf', wing2: '#0f766e',
    tierLevel: 5
  },
  emerald: {
    main1: '#6ee7b7', main2: '#10b981', main3: '#064e3b',
    rim1: '#fde68a', rim2: '#059669',
    gem1: '#34d399', gem2: '#047857',
    wing1: '#10b981', wing2: '#065f46',
    tierLevel: 6
  },
  diamond: {
    main1: '#bae6fd', main2: '#0ea5e9', main3: '#1e3a8a',
    rim1: '#e0f2fe', rim2: '#2563eb',
    gem1: '#7dd3fc', gem2: '#1d4ed8',
    wing1: '#38bdf8', wing2: '#1d4ed8',
    tierLevel: 7
  },
  master: {
    main1: '#e9d5ff', main2: '#a855f7', main3: '#4c1d95',
    rim1: '#f5d0fe', rim2: '#7e22ce',
    gem1: '#f0abfc', gem2: '#9333ea',
    wing1: '#c084fc', wing2: '#6b21a8',
    tierLevel: 8
  },
  grandmaster: {
    main1: '#fca5a5', main2: '#ef4444', main3: '#450a0a',
    rim1: '#fde047', rim2: '#b91c1c',
    gem1: '#f87171', gem2: '#991b1b',
    wing1: '#ef4444', wing2: '#7f1d1d',
    tierLevel: 9
  },
  challenger: {
    main1: '#fef08a', main2: '#f59e0b', main3: '#0284c7',
    rim1: '#ffffff', rim2: '#f59e0b',
    gem1: '#38bdf8', gem2: '#0284c7',
    wing1: '#fde047', wing2: '#0ea5e9',
    tierLevel: 10
  }
};

/**
 * Emblema vectorial estilo LoL para cada uno de los 10 rangos (Hierro → Retador).
 * Progresa visualmente: escudo base → chevrones → alas → laureles → gema facetada → corona imperial → alas celestiales.
 */
export const RankCrestSvg = ({ rankId = 'iron', size = 64, className = '' }) => {
  const uid = useId().replace(/:/g, '');
  const p = RANK_PALETTES[rankId] || RANK_PALETTES.iron;
  const lvl = p.tierLevel;

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 100 100"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={`shrink-0 select-none ${className}`}
      aria-label={`Emblema ${rankId}`}
    >
      <defs>
        <linearGradient id={`bg_${uid}`} x1="15" y1="10" x2="85" y2="92" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor={p.main1} />
          <stop offset="52%" stopColor={p.main2} />
          <stop offset="100%" stopColor={p.main3} />
        </linearGradient>
        <linearGradient id={`rim_${uid}`} x1="50" y1="6" x2="50" y2="94" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor={p.rim1} />
          <stop offset="100%" stopColor={p.rim2} />
        </linearGradient>
        <linearGradient id={`wing_${uid}`} x1="5" y1="20" x2="95" y2="75" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor={p.wing1} />
          <stop offset="100%" stopColor={p.wing2} />
        </linearGradient>
        <linearGradient id={`gem_${uid}`} x1="35" y1="30" x2="65" y2="70" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#ffffff" stopOpacity="0.95" />
          <stop offset="35%" stopColor={p.gem1} />
          <stop offset="100%" stopColor={p.gem2} />
        </linearGradient>
      </defs>

      {/* Halo sutil en rangos altos (Diamante+) */}
      {lvl >= 7 && (
        <circle cx="50" cy="52" r="44" fill={`url(#wing_${uid})`} opacity={lvl === 10 ? 0.22 : 0.14} />
      )}

      {/* Alas laterales (desde Plata en adelante, más grandes y elaboradas por rango) */}
      {lvl >= 3 && (
        <g>
          {/* Alas superiores */}
          <path
            d={
              lvl >= 8
                ? 'M24 38 L5 22 L12 36 L4 44 L18 48 L10 58 L26 58 Z'
                : 'M25 40 L9 28 L15 41 L8 50 L25 54 Z'
            }
            fill={`url(#wing_${uid})`}
            stroke={p.rim1}
            strokeWidth="1.2"
            strokeLinejoin="round"
          />
          <path
            d={
              lvl >= 8
                ? 'M76 38 L95 22 L88 36 L96 44 L82 48 L90 58 L74 58 Z'
                : 'M75 40 L91 28 L85 41 L92 50 L75 54 Z'
            }
            fill={`url(#wing_${uid})`}
            stroke={p.rim1}
            strokeWidth="1.2"
            strokeLinejoin="round"
          />
        </g>
      )}

      {/* Plumas inferiores extra para Platino+ */}
      {lvl >= 5 && (
        <g opacity="0.92">
          <path d="M27 57 L13 65 L23 70 L32 65 Z" fill={`url(#wing_${uid})`} stroke={p.rim1} strokeWidth="0.9" />
          <path d="M73 57 L87 65 L77 70 L68 65 Z" fill={`url(#wing_${uid})`} stroke={p.rim1} strokeWidth="0.9" />
        </g>
      )}

      {/* Corona superior (Oro: gema superior; Diamante+: corona de 3 puntas; Challenger: corona imperial) */}
      {lvl >= 4 && lvl < 7 && (
        <path
          d="M42 20 L50 9 L58 20 L50 24 Z"
          fill={`url(#rim_${uid})`}
          stroke="#ffffff"
          strokeWidth="0.9"
          strokeOpacity="0.6"
        />
      )}
      {lvl >= 7 && (
        <path
          d={
            lvl === 10
              ? 'M30 24 L26 10 L39 18 L50 5 L61 18 L74 10 L70 24 Z'
              : 'M34 24 L32 13 L43 19 L50 8 L57 19 L68 13 L66 24 Z'
          }
          fill={`url(#rim_${uid})`}
          stroke="#ffffff"
          strokeWidth="1.1"
          strokeLinejoin="round"
        />
      )}

      {/* Escudo / Blason Principal */}
      <path
        d={
          lvl >= 5
            ? 'M50 18 L76 28 L72 64 L50 88 L28 64 L24 28 Z'
            : 'M50 20 L74 29 L70 63 L50 85 L30 63 L26 29 Z'
        }
        fill={`url(#bg_${uid})`}
        stroke={`url(#rim_${uid})`}
        strokeWidth="3.2"
        strokeLinejoin="round"
      />

      {/* Marco interno biselado */}
      <path
        d="M50 25 L69 33 L66 61 L50 80 L34 61 L31 33 Z"
        fill="#0f172a"
        fillOpacity="0.35"
        stroke={p.rim1}
        strokeWidth="1.2"
        strokeOpacity="0.7"
      />

      {/* Brillo diagonal metálico */}
      <path
        d="M50 25 L69 33 L34 61 L31 33 Z"
        fill="#ffffff"
        fillOpacity="0.14"
      />

      {/* Remaches / Chevrones para Hierro y Bronce */}
      {lvl <= 2 && (
        <g>
          <path d="M39 46 L50 56 L61 46" stroke={p.rim1} strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round" />
          {lvl === 2 && (
            <path d="M41 56 L50 64 L59 56" stroke={p.rim1} strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round" />
          )}
        </g>
      )}

      {/* Gema o Estrella Central para Plata en adelante */}
      {lvl >= 3 && lvl <= 4 && (
        <path
          d="M50 36 L54.5 46.5 L66 47.5 L57 55 L60 66 L50 60 L40 66 L43 55 L34 47.5 L45.5 46.5 Z"
          fill={`url(#gem_${uid})`}
          stroke="#ffffff"
          strokeWidth="1"
          strokeLinejoin="round"
        />
      )}

      {lvl >= 5 && (
        <g>
          {/* Gema facetada */}
          <path
            d="M50 34 L63 49 L50 69 L37 49 Z"
            fill={`url(#gem_${uid})`}
            stroke="#ffffff"
            strokeWidth="1.3"
            strokeLinejoin="round"
          />
          {/* Facetas internas */}
          <path d="M50 34 L50 69 M37 49 L63 49" stroke="#ffffff" strokeOpacity="0.45" strokeWidth="1" />
          <path d="M50 40 L57 49 L50 60 L43 49 Z" fill="#ffffff" fillOpacity="0.28" />
        </g>
      )}

      {/* Destello estrella en Retador (Challenger) */}
      {lvl === 10 && (
        <path
          d="M50 28 L51.8 33 L57 34.5 L51.8 36 L50 41 L48.2 36 L43 34.5 L48.2 33 Z"
          fill="#ffffff"
        />
      )}
    </svg>
  );
};

const MEDAL_TIER_PALETTES = {
  Bronce: {
    ring1: '#fcd34d', ring2: '#b45309',
    core1: '#d97706', core2: '#78350f',
    ribbon1: '#dc2626', ribbon2: '#7f1d1d',
    icon: '#fef3c7'
  },
  Plata: {
    ring1: '#ffffff', ring2: '#64748b',
    core1: '#cbd5e1', core2: '#475569',
    ribbon1: '#2563eb', ribbon2: '#1e3a8a',
    icon: '#ffffff'
  },
  Oro: {
    ring1: '#fef9c3', ring2: '#d97706',
    core1: '#fbbf24', core2: '#92400e',
    ribbon1: '#ef4444', ribbon2: '#991b1b',
    icon: '#fffbeb'
  },
  'Élite': {
    ring1: '#e0f2fe', ring2: '#0284c7',
    core1: '#38bdf8', core2: '#1d4ed8',
    ribbon1: '#a855f7', ribbon2: '#581c87',
    icon: '#ffffff'
  }
};

/**
 * Medalla deportiva con cinta superior, borde metálico y símbolo vectorial según categoría.
 */
export const AchievementMedalSvg = ({
  category = 'fuerza',
  tier = 'Bronce',
  unlocked = false,
  size = 52,
  className = ''
}) => {
  const uid = useId().replace(/:/g, '');
  const pal = unlocked
    ? (MEDAL_TIER_PALETTES[tier] || MEDAL_TIER_PALETTES.Bronce)
    : {
        ring1: '#475569', ring2: '#1e293b',
        core1: '#334155', core2: '#0f172a',
        ribbon1: '#334155', ribbon2: '#1e293b',
        icon: '#64748b'
      };

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 80 88"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={`shrink-0 select-none ${className}`}
      aria-hidden="true"
    >
      <defs>
        <linearGradient id={`mrib_${uid}`} x1="20" y1="2" x2="60" y2="28" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor={pal.ribbon1} />
          <stop offset="100%" stopColor={pal.ribbon2} />
        </linearGradient>
        <linearGradient id={`mring_${uid}`} x1="14" y1="22" x2="66" y2="82" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor={pal.ring1} />
          <stop offset="100%" stopColor={pal.ring2} />
        </linearGradient>
        <radialGradient id={`mcore_${uid}`} cx="38%" cy="34%" r="65%">
          <stop offset="0%" stopColor={pal.core1} />
          <stop offset="100%" stopColor={pal.core2} />
        </radialGradient>
      </defs>

      {/* Cinta en V de medalla */}
      <path d="M22 4 H36 L44 26 H31 Z" fill={`url(#mrib_${uid})`} />
      <path d="M58 4 H44 L36 26 H49 Z" fill={`url(#mrib_${uid})`} opacity="0.82" />
      <rect x="32" y="22" width="16" height="5" rx="2" fill={`url(#mring_${uid})`} />

      {/* Aro metálico exterior con bisel */}
      <circle cx="40" cy="54" r="28" fill={`url(#mring_${uid})`} />
      <circle cx="40" cy="54" r="23.5" fill={`url(#mcore_${uid})`} stroke="#0f172a" strokeOpacity="0.35" strokeWidth="1.2" />

      {/* Aro interior punteado / laurel */}
      <circle
        cx="40"
        cy="54"
        r="19.5"
        stroke={pal.ring1}
        strokeOpacity={unlocked ? 0.6 : 0.25}
        strokeWidth="1.2"
        strokeDasharray="3 3"
      />

      {/* Reflejo glossy cuando está desbloqueada */}
      {unlocked && (
        <path
          d="M21 44 A22 22 0 0 1 56 40 A26 26 0 0 0 21 44 Z"
          fill="#ffffff"
          fillOpacity="0.28"
        />
      )}

      {/* Emblema central según categoría */}
      {category === 'fuerza' && (
        /* Barra Olímpica cargada */
        <g stroke={pal.icon} strokeLinecap="round" strokeLinejoin="round">
          <line x1="25" y1="54" x2="55" y2="54" strokeWidth="3" />
          <rect x="26" y="45" width="4.5" height="18" rx="1.5" fill={pal.icon} stroke="none" />
          <rect x="21" y="48" width="3.5" height="12" rx="1.2" fill={pal.icon} stroke="none" />
          <rect x="49.5" y="45" width="4.5" height="18" rx="1.5" fill={pal.icon} stroke="none" />
          <rect x="55.5" y="48" width="3.5" height="12" rx="1.2" fill={pal.icon} stroke="none" />
        </g>
      )}

      {category === 'olimpicos' && (
        /* Corona / Levantamiento sobre cabeza */
        <g fill={pal.icon}>
          <circle cx="40" cy="48" r="3.2" />
          <path d="M26 42 H54" stroke={pal.icon} strokeWidth="2.6" strokeLinecap="round" />
          <rect x="24" y="38" width="3.5" height="8" rx="1" />
          <rect x="52.5" y="38" width="3.5" height="8" rx="1" />
          <path d="M31 42 L36 53 L40 53 L44 53 L49 42" stroke={pal.icon} strokeWidth="2.4" fill="none" strokeLinecap="round" strokeLinejoin="round" />
          <path d="M36 53 L33 65 M44 53 L47 65" stroke={pal.icon} strokeWidth="2.6" strokeLinecap="round" />
        </g>
      )}

      {category === 'potencia' && (
        /* Rayo VBT / Salto explosivo */
        <path
          d="M43 38 L29 56 H39 L37 70 L51 52 H41 Z"
          fill={pal.icon}
          stroke={pal.icon}
          strokeWidth="1.2"
          strokeLinejoin="round"
        />
      )}

      {category === 'progresion' && (
        /* Flecha ascendente + estrella de PR */
        <g stroke={pal.icon} strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round">
          <path d="M26 63 L36 53 L42 58 L54 44" fill="none" />
          <path d="M46 44 H54 V52" fill="none" />
        </g>
      )}

      {category === 'constancia' && (
        /* Estrella de constancia / racha */
        <path
          d="M40 39 L44.3 48.2 L54.5 49.4 L47 56.4 L49 66.5 L40 61.5 L31 66.5 L33 56.4 L25.5 49.4 L35.7 48.2 Z"
          fill={pal.icon}
        />
      )}

      {category === 'maestria' && (
        /* Corona imperial de Maestría Total / Challenger */
        <g fill={pal.icon}>
          <path d="M25 61 L23 45 L32 52 L40 40 L48 52 L57 45 L55 61 Z" />
          <rect x="25" y="63" width="30" height="3.5" rx="1.5" />
        </g>
      )}
    </svg>
  );
};
