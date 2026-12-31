import { describe, it, expect } from 'vitest';
import { calculateVideoJumpMetrics, computeJumpBiomechanics } from '../videoVbtEngine';
import { computeUnilateralAsymmetries } from '../sportsScienceEngine';
import { isSameExercise, getCanonicalExerciseKey, resolveAthlete1RM } from '../vbtAnalysis';
import { DEFAULT_EXERCISES_DATA } from '../../data/defaultExercises';

describe('Motor de Saltos por Video (calculateVideoJumpMetrics)', () => {
  it('calcula correctamente altura CMJ y potencia pico (Sayers) a 1x', () => {
    // Tiempo de vuelo 0.600 s => t_apex = 0.3 s => h = 0.5 * 9.81 * 0.09 = 0.44145 m => 44.1 cm
    const res = calculateVideoJumpMetrics({
      takeoffSec: 1.0,
      landingSec: 1.6,
      slowMoFactor: 1,
      bodyWeightKg: 80,
      jumpType: 'CMJ'
    });
    expect(res).not.toBeNull();
    expect(res.error).toBeUndefined();
    expect(res.flightTimeMs).toBe(600);
    expect(res.heightCm).toBeCloseTo(44.1, 1);
    expect(res.peakPowerWatts).toBeGreaterThan(4000);
    expect(res.rsi).toBeNull();
  });

  it('ajusta el tiempo de vuelo usando slowMoFactor (ej. cámara 4x slow-mo)', () => {
    // 2.4 s en video 4x slow-mo equivalen a 0.600 s reales
    const res = calculateVideoJumpMetrics({
      takeoffSec: 1.0,
      landingSec: 3.4,
      slowMoFactor: 4,
      bodyWeightKg: 75,
      jumpType: 'CMJ'
    });
    expect(res.flightTimeMs).toBe(600);
    expect(res.heightCm).toBeCloseTo(44.1, 1);
  });

  it('calcula Tiempo de Contacto y RSI en Drop Jump', () => {
    const res = calculateVideoJumpMetrics({
      contactStartSec: 1.0,
      takeoffSec: 1.2, // 200 ms contacto
      landingSec: 1.8, // 600 ms vuelo => 0.441 m
      slowMoFactor: 1,
      bodyWeightKg: 80,
      jumpType: 'DROP_JUMP'
    });
    expect(res.contactTimeMs).toBe(200);
    expect(res.rsi).toBeCloseTo(2.21, 1);
  });

  it('rechaza tiempos de vuelo fuera de rango fisiológico', () => {
    const tooShort = calculateVideoJumpMetrics({ takeoffSec: 1.0, landingSec: 1.03, slowMoFactor: 1 });
    expect(tooShort.error).toBeTruthy();

    const tooLong = calculateVideoJumpMetrics({ takeoffSec: 1.0, landingSec: 3.0, slowMoFactor: 1 });
    expect(tooLong.error).toBeTruthy();
  });

  it('calcula perfil biomecánico completo estilo My Jump 3 (Fuerza, Potencia, Velocidad, Impulso)', () => {
    // 584 ms con 100 kg => Altura 41.8 cm, Vel despegue 2.86 m/s, Vel media 1.43 m/s, Impulso 286.45 kg*m/s
    const bio = computeJumpBiomechanics({
      flightTimeMs: 584,
      bodyWeightKg: 100,
      pushOffCm: 29
    });
    expect(bio).not.toBeNull();
    expect(bio.heightCm).toBeCloseTo(41.8, 1);
    expect(bio.takeoffVelocity).toBeCloseTo(2.86, 2);
    expect(bio.meanVelocity).toBeCloseTo(1.43, 2);
    expect(bio.impulse).toBeCloseTo(286.45, 1);
    expect(bio.meanForceN).toBeCloseTo(2395.7, 0);
    expect(bio.relativeForceNkg).toBeCloseTo(23.96, 1);
    expect(bio.meanPowerWatts).toBeCloseTo(3431, -1);
    expect(bio.relativePowerWkg).toBeCloseTo(34.31, 1);

    // También funciona desde altura (cm) sin tiempo de vuelo guardado
    const fromHeight = computeJumpBiomechanics({ heightCm: 41.8, bodyWeightKg: 100, pushOffCm: 29 });
    expect(fromHeight.flightTimeMs).toBeGreaterThanOrEqual(583);
    expect(fromHeight.flightTimeMs).toBeLessThanOrEqual(585);
  });

  it('retorna null si landing <= takeoff', () => {
    expect(calculateVideoJumpMetrics({ takeoffSec: 2.0, landingSec: 2.0 })).toBeNull();
    expect(calculateVideoJumpMetrics({ takeoffSec: 2.5, landingSec: 2.0 })).toBeNull();
  });
});

describe('Detector de Asimetrías Unilaterales (computeUnilateralAsymmetries)', () => {
  it('clasifica simetría óptima (<10%) correctamente', () => {
    const records = [
      { userId: 'ath1', exercise: 'CMJ Pierna Derecha', distance: 26 },
      { userId: 'ath1', exercise: 'CMJ Pierna Izquierda', distance: 25 }
    ];
    const res = computeUnilateralAsymmetries('ath1', records);
    expect(res.hasData).toBe(true);
    expect(res.overallStatus).toBe('optimal');
    expect(res.items[0].asymmetryPct).toBeLessThan(10);
  });

  it('clasifica alerta de riesgo lesional (>=15%) e identifica pierna débil', () => {
    const records = [
      { userId: 'ath1', exercise: 'CMJ Pierna Derecha', distance: 30 },
      { userId: 'ath1', exercise: 'CMJ Pierna Izquierda', distance: 24 } // 20%
    ];
    const res = computeUnilateralAsymmetries('ath1', records);
    expect(res.overallStatus).toBe('risk');
    expect(res.items[0].asymmetryPct).toBe(20);
    expect(res.items[0].dominantSide).toBe('Derecha');
    expect(res.items[0].weakSide).toBe('Izquierda');
  });
});

describe('Normalización estricta de ejercicios (vbtAnalysis)', () => {
  it('reconoce alias canónicos en español e inglés', () => {
    expect(isSameExercise('Sentadilla Posterior', 'Back Squat')).toBe(true);
    expect(isSameExercise('Arranque (Snatch)', 'Snatch')).toBe(true);
    expect(isSameExercise('Press de Banca', 'Bench Press')).toBe(true);
  });

  it('NUNCA mezcla variantes distintas ni lateralidad', () => {
    expect(isSameExercise('Sentadilla Posterior', 'Sentadilla Anterior')).toBe(false);
    expect(isSameExercise('Back Squat', 'Front Squat')).toBe(false);
    expect(isSameExercise('CMJ (Derecha)', 'CMJ (Izquierda)')).toBe(false);
    expect(getCanonicalExerciseKey('CMJ (Derecha)')).not.toBe(getCanonicalExerciseKey('CMJ (Izquierda)'));
  });

  it('resolveAthlete1RM prioriza coincidencia exacta y usa levantamiento base para derivados', () => {
    const records = [
      { userId: 'u1', exercise: 'Sentadilla (Squat)', weight: 160 },
      { userId: 'u1', exercise: 'Cargada (Clean)', weight: 100 },
      { userId: 'u1', exercise: 'Arranque de Potencia (Power Snatch)', weight: 62 }
    ];

    // Exacto siempre gana
    const exact = resolveAthlete1RM('u1', 'Arranque de Potencia (Power Snatch)', records);
    expect(exact).toEqual({ weight: 62, sourceExercise: 'Arranque de Potencia (Power Snatch)', isFallback: false });

    // Derivado de Sentadilla usa Sentadilla base
    const pauseSq = resolveAthlete1RM('u1', 'Sentadilla con Pausa (Pause Squat)', records);
    expect(pauseSq.weight).toBe(160);
    expect(pauseSq.isFallback).toBe(true);

    // Derivado de Clean usa Cargada base
    const blockClean = resolveAthlete1RM('u1', 'Cargada de Potencia desde Bloques (Block Power Clean)', records);
    expect(blockClean.weight).toBe(100);
    expect(blockClean.isFallback).toBe(true);

    // Derivado de Snatch usa Power Snatch si no hay Snatch completo
    const blockSnatch = resolveAthlete1RM('u1', 'Arranque desde Bloques (Block Snatch)', records);
    expect(blockSnatch.weight).toBe(62);
    expect(blockSnatch.isFallback).toBe(true);

    // Unilateral / accesorio NO hereda 1RM de Sentadilla
    const bulgarian = resolveAthlete1RM('u1', 'Sentadillas Búlgaras (Bulgarian Split Squats)', records);
    expect(bulgarian.weight).toBe(0);
    expect(bulgarian.isFallback).toBe(false);
  });
});

describe('Integridad del Catálogo Oficial de Ejercicios', () => {
  it('no contiene nombres duplicados en todo el catálogo', () => {
    const seen = new Set();
    const duplicates = [];
    for (const items of Object.values(DEFAULT_EXERCISES_DATA)) {
      for (const ex of items) {
        const key = ex.name.toLowerCase().trim();
        if (seen.has(key)) duplicates.push(ex.name);
        seen.add(key);
      }
    }
    expect(duplicates).toEqual([]);
  });

  it('todos los ejercicios de todas las categorías tienen familia y todas las variantes DLP tienen ficha completa', () => {
    for (const [cat, items] of Object.entries(DEFAULT_EXERCISES_DATA)) {
      for (const ex of items) {
        expect(ex.family, `Falta family en [${cat}] ${ex.name}`).toBeTruthy();
      }
    }
    const dlp = DEFAULT_EXERCISES_DATA['DLP (Derivados del Levantamiento Olímpico)'] || [];
    expect(dlp.length).toBeGreaterThan(40);
    for (const ex of dlp) {
      expect(ex.startPos, `Falta startPos en ${ex.name}`).toBeTruthy();
      expect(ex.catchPos, `Falta catchPos en ${ex.name}`).toBeTruthy();
      expect(ex.keyDiff, `Falta keyDiff en ${ex.name}`).toBeTruthy();
    }
  });
});
