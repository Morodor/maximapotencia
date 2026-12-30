import { describe, it, expect } from 'vitest';
import { parseLocalDate, toLocalISODate } from '../dateUtils';
import { compareVersions, isNewerVersion } from '../updateManager';

describe('Utilidades de Fechas Locales (dateUtils)', () => {
  it('evita el desfase de día UTC en strings YYYY-MM-DD', () => {
    const parsed = parseLocalDate('2026-12-30');
    expect(parsed.getFullYear()).toBe(2026);
    expect(parsed.getMonth()).toBe(11); // Diciembre = 11
    expect(parsed.getDate()).toBe(30);
    expect(toLocalISODate(parsed)).toBe('2026-12-30');
  });

  it('soporta objetos Timestamp estilo Firestore con .toDate()', () => {
    const fakeTimestamp = { toDate: () => new Date(2026, 5, 15, 12, 0, 0) };
    expect(toLocalISODate(fakeTimestamp)).toBe('2026-06-15');
  });

  it('retorna el fallback ante fechas inválidas o nulas', () => {
    const fb = new Date(2020, 0, 1, 12, 0, 0);
    expect(parseLocalDate(null, fb)).toBe(fb);
    expect(parseLocalDate('fecha-invalida', fb)).toBe(fb);
  });
});

describe('Comparador de Versiones Semánticas (updateManager)', () => {
  it('compara correctamente versiones mayores, menores y patches', () => {
    expect(compareVersions('3.1.0', '3.0.0')).toBe(1);
    expect(compareVersions('3.1.0', '3.0.9')).toBe(1);
    expect(compareVersions('3.10.0', '3.2.0')).toBe(1);
    expect(compareVersions('v3.1.0', '3.1.0')).toBe(0);
    expect(compareVersions('3.0.1', '3.1.0')).toBe(-1);
  });

  it('detecta si existe una versión remota superior', () => {
    expect(isNewerVersion('3.1.1', '3.1.0')).toBe(true);
    expect(isNewerVersion('3.1.0', '3.1.0')).toBe(false);
    expect(isNewerVersion('3.0.0', '3.1.0')).toBe(false);
  });
});
