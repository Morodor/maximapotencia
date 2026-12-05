// src/utils/dateUtils.js

/**
 * Parsea fechas (Timestamp de Firestore, Date o string YYYY-MM-DD) en hora local al mediodía
 * para evitar que "2026-12-04" se interprete como UTC 00:00 y retroceda al día anterior.
 */
export const parseLocalDate = (d, fallback = new Date(0)) => {
  if (!d) return fallback;
  if (d instanceof Date) return Number.isNaN(d.getTime()) ? fallback : d;
  if (typeof d?.toDate === 'function') return d.toDate();
  if (typeof d === 'string') {
    const trimmed = d.trim();
    const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(trimmed);
    if (match) {
      const y = Number(match[1]);
      const m = Number(match[2]);
      const day = Number(match[3]);
      if (trimmed.length === 10 || trimmed.includes('T00:00:00')) {
        return new Date(y, m - 1, day, 12, 0, 0);
      }
    }
    const parsed = new Date(trimmed);
    return Number.isNaN(parsed.getTime()) ? fallback : parsed;
  }
  const parsed = new Date(d);
  return Number.isNaN(parsed.getTime()) ? fallback : parsed;
};

/**
 * Formatea una fecha a YYYY-MM-DD usando el reloj local (evita saltos de día después de las 21:00 UTC-3).
 */
export const toLocalISODate = (d = new Date()) => {
  const dateObj = parseLocalDate(d, new Date());
  const y = dateObj.getFullYear();
  const m = String(dateObj.getMonth() + 1).padStart(2, '0');
  const day = String(dateObj.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
};
