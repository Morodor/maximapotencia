// src/utils/customThemeEngine.js

export const CUSTOM_THEME_STORAGE_KEY = 'mp_custom_theme_v1';

export const DEFAULT_CUSTOM_THEME = {
  name: 'Mi Tema Pro',
  accentHex: '#e11d48',
  bgHex: '#0b1120',
  surfaceHex: '#131c31',
  textMode: 'auto' // 'auto' | 'dark' | 'light'
};

export const CUSTOM_THEME_PRESETS = [
  {
    name: 'Obsidiana & Oro',
    accentHex: '#f59e0b',
    bgHex: '#09090b',
    surfaceHex: '#141418',
    textMode: 'auto'
  },
  {
    name: 'Turquesa Pro',
    accentHex: '#14b8a6',
    bgHex: '#071318',
    surfaceHex: '#0f222a',
    textMode: 'auto'
  },
  {
    name: 'Coral & Noche',
    accentHex: '#fb7185',
    bgHex: '#0f1021',
    surfaceHex: '#191b34',
    textMode: 'auto'
  },
  {
    name: 'Voltio & Pizarra',
    accentHex: '#84cc16',
    bgHex: '#111827',
    surfaceHex: '#1f2937',
    textMode: 'auto'
  },
  {
    name: 'Blanco & Rubí',
    accentHex: '#dc2626',
    bgHex: '#f1f5f9',
    surfaceHex: '#ffffff',
    textMode: 'auto'
  },
  {
    name: 'Marfil & Esmeralda',
    accentHex: '#059669',
    bgHex: '#f4f6f0',
    surfaceHex: '#ffffff',
    textMode: 'auto'
  }
];

const ALL_CUSTOM_CSS_VARS = [
  '--color-red-50',
  '--color-red-100',
  '--color-red-200',
  '--color-red-300',
  '--color-red-400',
  '--color-red-500',
  '--color-red-600',
  '--color-red-700',
  '--color-red-800',
  '--color-red-900',
  '--color-red-950',
  '--color-slate-950',
  '--color-slate-900',
  '--color-slate-800',
  '--color-slate-700',
  '--color-slate-600',
  '--color-slate-500',
  '--color-slate-400',
  '--color-slate-300',
  '--color-slate-200',
  '--color-slate-100',
  '--color-slate-50',
  '--color-white'
];

export const normalizeHex = (hex, fallback = '#ef4444') => {
  if (!hex || typeof hex !== 'string') return fallback;
  let clean = hex.trim().replace(/^#/, '');
  if (/^[0-9a-fA-F]{3}$/.test(clean)) {
    clean = clean[0] + clean[0] + clean[1] + clean[1] + clean[2] + clean[2];
  }
  if (!/^[0-9a-fA-F]{6}$/.test(clean)) return fallback;
  return `#${clean.toLowerCase()}`;
};

export const hexToRgbObj = (hex) => {
  const clean = normalizeHex(hex, '#000000').slice(1);
  return {
    r: parseInt(clean.slice(0, 2), 16),
    g: parseInt(clean.slice(2, 4), 16),
    b: parseInt(clean.slice(4, 6), 16)
  };
};

export const rgbObjToHex = ({ r, g, b }) => {
  const clamp = (n) => Math.max(0, Math.min(255, Math.round(n)));
  const toHex = (n) => clamp(n).toString(16).padStart(2, '0');
  return `#${toHex(r)}${toHex(g)}${toHex(b)}`;
};

export const mixHex = (hexA, hexB, weightB = 0.5) => {
  const a = hexToRgbObj(hexA);
  const b = hexToRgbObj(hexB);
  const w = Math.max(0, Math.min(1, weightB));
  return rgbObjToHex({
    r: a.r * (1 - w) + b.r * w,
    g: a.g * (1 - w) + b.g * w,
    b: a.b * (1 - w) + b.b * w
  });
};

export const getRelativeLuminance = (hex) => {
  const { r, g, b } = hexToRgbObj(hex);
  const srgb = [r, g, b].map((v) => {
    const c = v / 255;
    return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
  });
  return 0.2126 * srgb[0] + 0.7152 * srgb[1] + 0.0722 * srgb[2];
};

export const isCustomConfigLight = (config = DEFAULT_CUSTOM_THEME) => {
  if (config?.textMode === 'light') return true;  // Fondo claro (texto oscuro)
  if (config?.textMode === 'dark') return false;  // Fondo oscuro (texto claro)
  const bgLum = getRelativeLuminance(config?.bgHex || DEFAULT_CUSTOM_THEME.bgHex);
  return bgLum > 0.45;
};

/**
 * Sugiere automáticamente un color de tarjeta armonizado a partir del fondo elegido
 */
export const suggestHarmonizedSurface = (bgHex) => {
  const cleanBg = normalizeHex(bgHex, '#0b1120');
  const lum = getRelativeLuminance(cleanBg);
  if (lum > 0.45) {
    return mixHex(cleanBg, '#ffffff', 0.72);
  }
  return mixHex(cleanBg, '#ffffff', 0.06);
};

export const loadCustomThemeConfig = () => {
  try {
    const raw = localStorage.getItem(CUSTOM_THEME_STORAGE_KEY);
    if (!raw) return { ...DEFAULT_CUSTOM_THEME };
    const parsed = JSON.parse(raw);
    return {
      name: (parsed.name || DEFAULT_CUSTOM_THEME.name).slice(0, 28),
      accentHex: normalizeHex(parsed.accentHex, DEFAULT_CUSTOM_THEME.accentHex),
      bgHex: normalizeHex(parsed.bgHex, DEFAULT_CUSTOM_THEME.bgHex),
      surfaceHex: normalizeHex(parsed.surfaceHex, DEFAULT_CUSTOM_THEME.surfaceHex),
      textMode: ['auto', 'light', 'dark'].includes(parsed.textMode) ? parsed.textMode : 'auto'
    };
  } catch {
    return { ...DEFAULT_CUSTOM_THEME };
  }
};

export const saveCustomThemeConfig = (config) => {
  const normalized = {
    name: (config?.name || DEFAULT_CUSTOM_THEME.name).slice(0, 28),
    accentHex: normalizeHex(config?.accentHex, DEFAULT_CUSTOM_THEME.accentHex),
    bgHex: normalizeHex(config?.bgHex, DEFAULT_CUSTOM_THEME.bgHex),
    surfaceHex: normalizeHex(config?.surfaceHex, DEFAULT_CUSTOM_THEME.surfaceHex),
    textMode: ['auto', 'light', 'dark'].includes(config?.textMode) ? config.textMode : 'auto'
  };
  try {
    localStorage.setItem(CUSTOM_THEME_STORAGE_KEY, JSON.stringify(normalized));
  } catch {}
  return normalized;
};

/**
 * Construye todas las variables CSS de Tailwind v4 a partir de los 3 colores del usuario
 */
export const buildCustomThemeCssVars = (config = DEFAULT_CUSTOM_THEME) => {
  const accent = normalizeHex(config.accentHex, DEFAULT_CUSTOM_THEME.accentHex);
  const bg = normalizeHex(config.bgHex, DEFAULT_CUSTOM_THEME.bgHex);
  const surface = normalizeHex(config.surfaceHex, DEFAULT_CUSTOM_THEME.surfaceHex);
  const isLight = isCustomConfigLight(config);

  const accentVars = {
    '--color-red-50': mixHex(accent, '#ffffff', 0.92),
    '--color-red-100': mixHex(accent, '#ffffff', 0.84),
    '--color-red-200': mixHex(accent, '#ffffff', 0.68),
    '--color-red-300': mixHex(accent, '#ffffff', 0.46),
    '--color-red-400': mixHex(accent, '#ffffff', 0.20),
    '--color-red-500': accent,
    '--color-red-600': mixHex(accent, '#000000', 0.14),
    '--color-red-700': mixHex(accent, '#000000', 0.28),
    '--color-red-800': mixHex(accent, '#000000', 0.42),
    '--color-red-900': mixHex(accent, '#000000', 0.58),
    '--color-red-950': isLight ? mixHex(accent, '#ffffff', 0.86) : mixHex(accent, '#000000', 0.74)
  };

  const surfaceVars = isLight
    ? {
        '--color-slate-950': bg,
        '--color-slate-900': surface,
        '--color-slate-800': mixHex(surface, '#0f172a', 0.08),
        '--color-slate-700': mixHex(surface, '#0f172a', 0.16),
        '--color-slate-600': mixHex(surface, '#0f172a', 0.34),
        '--color-slate-500': '#64748b',
        '--color-slate-400': '#475569',
        '--color-slate-300': '#334155',
        '--color-slate-200': '#1e293b',
        '--color-slate-100': '#0f172a',
        '--color-slate-50': '#020617',
        '--color-white': '#0f172a'
      }
    : {
        '--color-slate-950': bg,
        '--color-slate-900': surface,
        '--color-slate-800': mixHex(surface, '#ffffff', 0.08),
        '--color-slate-700': mixHex(surface, '#ffffff', 0.16),
        '--color-slate-600': mixHex(surface, '#ffffff', 0.28),
        '--color-slate-500': '#94a3b8',
        '--color-slate-400': '#cbd5e1',
        '--color-slate-300': '#e2e8f0',
        '--color-slate-200': '#f1f5f9',
        '--color-slate-100': '#f8fafc',
        '--color-slate-50': '#ffffff',
        '--color-white': '#ffffff'
      };

  return {
    isLight,
    borderHex: surfaceVars['--color-slate-700'],
    vars: { ...accentVars, ...surfaceVars }
  };
};

export const applyCustomThemeToDom = (config) => {
  if (typeof document === 'undefined') return;
  const root = document.documentElement;
  const { isLight, vars } = buildCustomThemeCssVars(config);
  root.setAttribute('data-theme', 'custom');
  root.setAttribute('data-color-mode', isLight ? 'light' : 'dark');
  Object.entries(vars).forEach(([key, val]) => {
    root.style.setProperty(key, val);
  });
};

export const clearCustomThemeFromDom = () => {
  if (typeof document === 'undefined') return;
  const root = document.documentElement;
  root.removeAttribute('data-color-mode');
  ALL_CUSTOM_CSS_VARS.forEach((key) => {
    root.style.removeProperty(key);
  });
};
