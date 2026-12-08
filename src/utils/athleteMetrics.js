// src/utils/athleteMetrics.js
import { VELOCITY_ZONES } from './vbtAnalysis';

/**
 * Categorías Oficiales de Peso Corporal IWF (Vigentes desde Agosto 2026 + marca Olímpica LA28)
 */
export const IWF_CATEGORIES = {
  M: [
    { max: 60, code: '60 kg', isOlympic: false },
    { max: 65, code: '65 kg', isOlympic: true },
    { max: 70, code: '70 kg', isOlympic: false },
    { max: 75, code: '75 kg', isOlympic: true },
    { max: 85, code: '85 kg', isOlympic: true },
    { max: 95, code: '95 kg', isOlympic: true },
    { max: 110, code: '110 kg', isOlympic: true },
    { max: Infinity, code: '+110 kg', isOlympic: true }
  ],
  F: [
    { max: 49, code: '49 kg', isOlympic: false },
    { max: 53, code: '53 kg', isOlympic: true },
    { max: 57, code: '57 kg', isOlympic: false },
    { max: 61, code: '61 kg', isOlympic: true },
    { max: 69, code: '69 kg', isOlympic: true },
    { max: 77, code: '77 kg', isOlympic: true },
    { max: 86, code: '86 kg', isOlympic: true },
    { max: Infinity, code: '+86 kg', isOlympic: true }
  ]
};

/**
 * Determina la categoría oficial IWF según peso corporal y sexo ('M' | 'F')
 */
export const getIwfCategory = (weightKg, sex = 'M') => {
  const w = parseFloat(weightKg) || 0;
  const normalizedSex = String(sex || 'M').toUpperCase() === 'F' ? 'F' : 'M';
  const genderLabel = normalizedSex === 'F' ? 'Femenino' : 'Masculino';

  if (w <= 0) {
    return {
      code: 'Sin peso',
      fullLabel: 'Sin categoría IWF',
      sex: normalizedSex,
      genderLabel,
      isOlympic: false,
      limit: null,
      marginToLimit: null
    };
  }

  const list = IWF_CATEGORIES[normalizedSex];
  const found = list.find(c => w <= c.max) || list[list.length - 1];
  const marginToLimit = Number.isFinite(found.max)
    ? Math.round((found.max - w) * 10) / 10
    : null;

  return {
    code: found.code,
    fullLabel: `IWF ${found.code} (${genderLabel})`,
    sex: normalizedSex,
    genderLabel,
    isOlympic: found.isOlympic,
    limit: Number.isFinite(found.max) ? found.max : null,
    marginToLimit
  };
};

/**
 * Calcula la edad exacta en años a partir de fecha YYYY-MM-DD
 */
export const calculateAge = (dob) => {
  if (!dob || typeof dob !== 'string') return null;
  const birth = new Date(dob);
  if (Number.isNaN(birth.getTime())) return null;
  const today = new Date();
  let age = today.getFullYear() - birth.getFullYear();
  const m = today.getMonth() - birth.getMonth();
  if (m < 0 || (m === 0 && today.getDate() < birth.getDate())) {
    age--;
  }
  return age >= 5 && age <= 100 ? age : null;
};

/**
 * Puntos de anclaje oficiales del Coeficiente Meltzer-Faber (IWF Masters) por edad.
 * Edad 30 = 1.000 (base); a partir de los 31 años crece progresivamente año por año.
 */
const MELTZER_FABER_ANCHORS = [
  [30, 1.000],
  [35, 1.072],
  [40, 1.135],
  [45, 1.203],
  [50, 1.279],
  [55, 1.385],
  [60, 1.514],
  [65, 1.663],
  [70, 1.867],
  [75, 2.100],
  [80, 2.380]
];

export const getMeltzerFaberMultiplier = (age) => {
  if (age === null || age === undefined || age < 31) return 1.0;
  for (let i = 0; i < MELTZER_FABER_ANCHORS.length - 1; i++) {
    const [a0, m0] = MELTZER_FABER_ANCHORS[i];
    const [a1, m1] = MELTZER_FABER_ANCHORS[i + 1];
    if (age >= a0 && age <= a1) {
      const t = (age - a0) / (a1 - a0);
      return Math.round((m0 + t * (m1 - m0)) * 1000) / 1000;
    }
  }
  const [lastA, lastM] = MELTZER_FABER_ANCHORS[MELTZER_FABER_ANCHORS.length - 1];
  return Math.round((lastM + (age - lastA) * 0.056) * 1000) / 1000;
};

/**
 * Factor de ajuste por edad basado en la tabla oficial IWF Masters (Meltzer-Faber).
 */
export const getAgeAdjustment = (dob) => {
  const age = calculateAge(dob);
  if (age === null) {
    return {
      age: null,
      category: 'General',
      multiplier: 1.0,
      bonusPct: 0
    };
  }

  if (age < 18) {
    return { age, category: 'Juvenil (<18)', multiplier: 1.0, bonusPct: 0 };
  }
  if (age <= 30) {
    return { age, category: 'Senior Élite (18-30)', multiplier: 1.0, bonusPct: 0 };
  }

  const multiplier = getMeltzerFaberMultiplier(age);
  const bonusPct = Math.round((multiplier - 1.0) * 1000) / 10;

  let category = 'Master M35 (35-39)';
  if (age < 35) category = 'Pre-Master (31-34)';
  else if (age < 40) category = 'Master M35 (35-39)';
  else if (age < 45) category = 'Master M40 (40-44)';
  else if (age < 50) category = 'Master M45 (45-49)';
  else if (age < 55) category = 'Master M50 (50-54)';
  else if (age < 60) category = 'Master M55 (55-59)';
  else if (age < 65) category = 'Master M60 (60-64)';
  else if (age < 70) category = 'Master M65 (65-69)';
  else category = 'Master M70+ (70+)';

  return { age, category, multiplier, bonusPct };
};

/**
 * Clasificadores de los ejes de carga y familias DLP
 */
export const isBackSquatExercise = (name = '') => {
  const s = String(name).toLowerCase();
  if (!s.includes('sentadilla') && !s.includes('squat')) return false;
  if (
    s.includes('anterior') ||
    s.includes('frontal') ||
    s.includes('front') ||
    s.includes('arranque') ||
    s.includes('overhead') ||
    s.includes('búlgara') ||
    s.includes('bulgara') ||
    s.includes('split') ||
    s.includes('jump') ||
    s.includes('salto') ||
    s.startsWith('complex:')
  ) {
    return false;
  }
  return true;
};

export const isFrontSquatExercise = (name = '') => {
  const s = String(name).toLowerCase();
  if (s.startsWith('complex:')) return false;
  return (
    s.includes('sentadilla anterior') ||
    s.includes('sentadilla frontal') ||
    s.includes('front squat')
  );
};

// Empuje Tren Superior: Press Banca, Push Press, Press Militar, Sots Press y Envión / Jerk
export const isUpperPushExercise = (name = '') => {
  const s = String(name).toLowerCase();
  return (
    s.includes('banca') ||
    s.includes('bench') ||
    s.includes('press militar') ||
    s.includes('military press') ||
    s.includes('overhead press') ||
    s.includes('push press') ||
    s.includes('sots press') ||
    s.includes('jerk') ||
    s.includes('envión') ||
    s.includes('envion')
  );
};

// Clean + TODOS sus derivados DLP y Complexes de Cargada
export const isCleanDLPExercise = (name = '') => {
  const s = String(name).toLowerCase();
  if (s.includes('arranque') || s.includes('snatch')) return false;
  return s.includes('cargada') || s.includes('clean');
};

// Snatch + TODOS sus derivados DLP y Complexes de Arranque
export const isSnatchDLPExercise = (name = '') => {
  const s = String(name).toLowerCase();
  return (
    s.includes('arranque') ||
    s.includes('snatch') ||
    s.includes('overhead squat')
  );
};

export const isCMJExercise = (name = '') => {
  const s = String(name).toLowerCase();
  if (s.includes('horizontal') || s.includes('cajón') || s.includes('cajon') || s.includes('box')) return false;
  return s.includes('cmj') || s.includes('salto') || s.includes('abalakov') || s.includes('drop jump');
};

export const parseRecordDate = (d) => {
  if (!d) return new Date(0);
  if (d?.toDate) return d.toDate();
  if (typeof d === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(d.trim())) {
    const [y, m, day] = d.trim().split('-').map(Number);
    return new Date(y, m - 1, day, 12, 0, 0);
  }
  const parsed = new Date(d);
  return Number.isNaN(parsed.getTime()) ? new Date(0) : parsed;
};

/**
 * Normaliza el historial de peso corporal de un atleta y evalúa si requiere pesaje mensual (>=30 días)
 */
export const normalizeAthleteWeightHistory = (athlete) => {
  const currentWeight = parseFloat(athlete?.weight) || 0;
  const rawList = Array.isArray(athlete?.weightHistory) ? athlete.weightHistory : [];

  const validEntries = rawList
    .map(item => ({
      date: item?.date || '',
      dateObj: parseRecordDate(item?.date),
      weight: parseFloat(item?.weight) || 0,
      note: item?.note || ''
    }))
    .filter(item => item.weight > 0 && item.dateObj.getTime() > 0)
    .sort((a, b) => a.dateObj - b.dateObj);

  // Si aún no existe arreglo weightHistory pero tiene peso actual, crear punto base
  if (validEntries.length === 0 && currentWeight > 0) {
    const fallbackDate = athlete?.lastWeighInDate
      ? parseRecordDate(athlete.lastWeighInDate)
      : athlete?.createdAt
        ? parseRecordDate(athlete.createdAt)
        : null;
    const isoStr = fallbackDate && fallbackDate.getTime() > 0
      ? fallbackDate.toISOString().split('T')[0]
      : '';
    return {
      entries: isoStr
        ? [{ date: isoStr, dateObj: fallbackDate, weight: currentWeight, synthetic: true }]
        : [{ date: 'Base', dateObj: new Date(0), weight: currentWeight, synthetic: true }],
      hasExplicitWeighDate: Boolean(athlete?.lastWeighInDate)
    };
  }

  return {
    entries: validEntries,
    hasExplicitWeighDate: validEntries.length > 0 || Boolean(athlete?.lastWeighInDate)
  };
};

/**
 * Obtiene el peso corporal vigente en o antes de una fecha dada
 */
const getWeightAtDate = (weightEntries = [], targetDate, fallbackWeight = 0) => {
  if (!weightEntries || weightEntries.length === 0) return fallbackWeight;
  const t = targetDate.getTime();
  const candidates = weightEntries.filter(e => e.dateObj.getTime() > 0 && e.dateObj.getTime() <= t);
  if (candidates.length > 0) {
    return candidates[candidates.length - 1].weight;
  }
  return weightEntries[0]?.weight || fallbackWeight;
};

/**
 * Motor interno reutilizable para evaluar un conjunto de registros (Actual o Snapshot Histórico)
 */
const evaluatePerformanceSubset = (loadEntries = [], powerEntries = [], bw = 0, ageMult = 1.0) => {
  const pickBest = (predicate) => {
    const matches = loadEntries.filter(e => predicate(e.exercise)).sort((a, b) => b.weight - a.weight);
    return {
      best: matches[0]?.weight || 0,
      bestExercise: matches[0]?.exercise || '',
      count: matches.length
    };
  };

  const backSquatStats = pickBest(isBackSquatExercise);
  const frontSquatStats = pickBest(isFrontSquatExercise);
  const upperPushStats = pickBest(isUpperPushExercise);
  const cleanStats = pickBest(isCleanDLPExercise);
  const snatchStats = pickBest(isSnatchDLPExercise);

  const bestBackSquat = backSquatStats.best;
  const bestFrontSquat = frontSquatStats.best;
  const bestUpperPush = upperPushStats.best;
  const bestClean = cleanStats.best;
  const bestSnatch = snatchStats.best;

  const strictCMJ = powerEntries
    .filter(p => String(p.exercise || '').toLowerCase().includes('cmj') && (parseFloat(p.distance) || 0) > 0)
    .map(p => parseFloat(p.distance));
  const fallbackJumps = powerEntries
    .filter(p => isCMJExercise(p.exercise) && (parseFloat(p.distance) || 0) > 0)
    .map(p => parseFloat(p.distance));
  const cmjValues = strictCMJ.length > 0 ? strictCMJ : fallbackJumps;

  const avgCMJ = cmjValues.length > 0
    ? Math.round((cmjValues.reduce((s, v) => s + v, 0) / cmjValues.length) * 10) / 10
    : 0;
  const bestCMJ = cmjValues.length > 0
    ? Math.round(Math.max(...cmjValues) * 10) / 10
    : 0;

  const velocities = powerEntries
    .map(p => parseFloat(p.velocity) || 0)
    .filter(v => v > 0);
  const peakVelocity = velocities.length > 0
    ? Math.round(Math.max(...velocities) * 100) / 100
    : 0;
  const avgVelocity = velocities.length > 0
    ? Math.round((velocities.reduce((s, v) => s + v, 0) / velocities.length) * 100) / 100
    : 0;

  const relBackSquat = bw > 0 && bestBackSquat > 0 ? Math.round((bestBackSquat / bw) * 100) / 100 : 0;
  const relFrontSquat = bw > 0 && bestFrontSquat > 0 ? Math.round((bestFrontSquat / bw) * 100) / 100 : 0;
  const relUpperPush = bw > 0 && bestUpperPush > 0 ? Math.round((bestUpperPush / bw) * 100) / 100 : 0;
  const relClean = bw > 0 && bestClean > 0 ? Math.round((bestClean / bw) * 100) / 100 : 0;
  const relSnatch = bw > 0 && bestSnatch > 0 ? Math.round((bestSnatch / bw) * 100) / 100 : 0;

  const bestByExerciseMap = {};
  loadEntries.forEach((e) => {
    const key = (e.exercise || '').trim().toLowerCase();
    if (!key) return;
    if (!bestByExerciseMap[key] || e.weight > bestByExerciseMap[key]) {
      bestByExerciseMap[key] = e.weight;
    }
  });

  const pillarRatios = [relBackSquat, relFrontSquat, relUpperPush, relClean, relSnatch].filter(r => r > 0);
  const allExerciseRatios = bw > 0
    ? Object.values(bestByExerciseMap).map(w => w / bw).filter(r => r > 0)
    : [];

  const avgRelStrength = pillarRatios.length > 0
    ? Math.round((pillarRatios.reduce((s, r) => s + r, 0) / pillarRatios.length) * 100) / 100
    : allExerciseRatios.length > 0
      ? Math.round((allExerciseRatios.reduce((s, r) => s + r, 0) / allExerciseRatios.length) * 100) / 100
      : 0;

  const refBw = bw > 0 ? bw : 78;
  const scoreFromRatio = (val, targetMax) => {
    if (!val || val <= 0) return 15;
    const raw = (val / targetMax) * 100 * ageMult;
    return Math.max(18, Math.min(100, Math.round(raw)));
  };

  const backSquatScore = scoreFromRatio(bestBackSquat / refBw, 2.0);
  const frontSquatScore = scoreFromRatio(bestFrontSquat / refBw, 1.7);
  const upperPushScore = scoreFromRatio(bestUpperPush / refBw, 1.4);
  const cleanScore = scoreFromRatio(bestClean / refBw, 1.45);
  const snatchScore = scoreFromRatio(bestSnatch / refBw, 1.15);
  const cmjScore = scoreFromRatio(avgCMJ, 48);
  const relStrengthScore = scoreFromRatio(avgRelStrength, 1.50);
  const vbtComposite = peakVelocity > 0 ? (peakVelocity * 0.6 + avgVelocity * 0.4) : 0;
  const vbtScore = scoreFromRatio(vbtComposite, 1.10);

  const axes = [
    { key: 'backSquat', label: 'Sent. Posterior', shortLabel: 'Sent. Post.', raw: bestBackSquat > 0 ? `${bestBackSquat} kg` : 'N/R', numVal: bestBackSquat, score: backSquatScore },
    { key: 'frontSquat', label: 'Sent. Anterior', shortLabel: 'Sent. Ant.', raw: bestFrontSquat > 0 ? `${bestFrontSquat} kg` : 'N/R', numVal: bestFrontSquat, score: frontSquatScore },
    { key: 'upperPush', label: 'Empuje Superior', shortLabel: 'Empuje Sup.', raw: bestUpperPush > 0 ? `${bestUpperPush} kg` : 'N/R', numVal: bestUpperPush, score: upperPushScore },
    { key: 'clean', label: 'Clean (DLP)', shortLabel: 'Clean DLP', raw: bestClean > 0 ? `${bestClean} kg` : 'N/R', numVal: bestClean, score: cleanScore },
    { key: 'snatch', label: 'Snatch (DLP)', shortLabel: 'Snatch DLP', raw: bestSnatch > 0 ? `${bestSnatch} kg` : 'N/R', numVal: bestSnatch, score: snatchScore },
    { key: 'cmj', label: 'CMJ Promedio', shortLabel: 'CMJ Prom.', raw: avgCMJ > 0 ? `${avgCMJ} cm` : 'N/R', numVal: avgCMJ, score: cmjScore },
    { key: 'relStrength', label: 'Fuerza Relativa', shortLabel: 'F. Relativa', raw: avgRelStrength > 0 ? `${avgRelStrength}x BW` : 'N/R', numVal: avgRelStrength, score: relStrengthScore },
    { key: 'vbt', label: 'VBT Pico/Media', shortLabel: 'VBT P/M', raw: peakVelocity > 0 ? `${peakVelocity}/${avgVelocity} m/s` : 'N/R', numVal: peakVelocity, score: vbtScore }
  ];

  const activeAxisScores = axes.filter(a => a.raw !== 'N/R').map(a => a.score);
  const overallScore = activeAxisScores.length > 0
    ? Math.round(activeAxisScores.reduce((s, v) => s + v, 0) / activeAxisScores.length)
    : 0;

  return {
    backSquatStats,
    frontSquatStats,
    upperPushStats,
    cleanStats,
    snatchStats,
    bestBackSquat,
    bestFrontSquat,
    bestUpperPush,
    bestClean,
    bestSnatch,
    avgCMJ,
    bestCMJ,
    cmjCount: cmjValues.length,
    peakVelocity,
    avgVelocity,
    vbtCount: velocities.length,
    relBackSquat,
    relFrontSquat,
    relUpperPush,
    relClean,
    relSnatch,
    avgRelStrength,
    bestByExerciseMap,
    axes,
    overallScore,
    hasAnyData: activeAxisScores.length > 0
  };
};

/**
 * Calcula los 8 indicadores oficiales, Radar 8D Comparativo, Historial de Peso + IWF y Detector de Plateau (+45d <90% 1RM)
 */
export const computeAthletePerformance = (athlete, rmRecords = [], powerRecords = []) => {
  const athleteId = athlete?.id;
  const weight = parseFloat(athlete?.weight) || 0;
  const height = parseFloat(athlete?.height) || 0;
  const sex = athlete?.sex || 'M';
  const ageInfo = getAgeAdjustment(athlete?.dob);
  const iwfCategory = getIwfCategory(weight, sex);

  const athRMs = athleteId ? rmRecords.filter(r => r.userId === athleteId) : [];
  const athPowers = athleteId ? powerRecords.filter(p => p.userId === athleteId) : [];

  const allLoadEntries = [
    ...athRMs.map(r => ({
      exercise: r.exercise || '',
      weight: parseFloat(r.weight) || 0,
      date: parseRecordDate(r.date),
      source: '1RM'
    })),
    ...athPowers
      .filter(p => (parseFloat(p.load || p.weight) || 0) > 0)
      .map(p => ({
        exercise: p.exercise || '',
        weight: parseFloat(p.load || p.weight) || 0,
        date: parseRecordDate(p.date),
        source: 'VBT'
      }))
  ].filter(e => e.weight > 0);

  const parsedPowers = athPowers.map(p => ({
    ...p,
    dateObj: parseRecordDate(p.date)
  }));

  // 1. Evaluación Actual
  const curr = evaluatePerformanceSubset(allLoadEntries, parsedPowers, weight, ageInfo.multiplier);

  // 2. Normalización e Historial de Peso Corporal + Fuerza Relativa en el tiempo + Control Mensual (30d)
  const { entries: weightEntries, hasExplicitWeighDate } = normalizeAthleteWeightHistory(athlete);
  const lastWeighObj = athlete?.lastWeighInDate
    ? parseRecordDate(athlete.lastWeighInDate)
    : weightEntries.length > 0 && !weightEntries[weightEntries.length - 1].synthetic
      ? weightEntries[weightEntries.length - 1].dateObj
      : null;

  const daysSinceWeighIn = lastWeighObj && lastWeighObj.getTime() > 0
    ? Math.floor((Date.now() - lastWeighObj.getTime()) / (1000 * 60 * 60 * 24))
    : null;

  const weighInStatus = {
    lastDate: lastWeighObj && lastWeighObj.getTime() > 0
      ? lastWeighObj.toISOString().split('T')[0]
      : null,
    daysSinceWeighIn,
    hasExplicitWeighDate,
    needsMonthlyWeighIn: weight <= 0 || daysSinceWeighIn === null || daysSinceWeighIn >= 30
  };

  // Curva Peso Corporal (kg) vs Fuerza Relativa Media (x BW)
  const weightTimeline = weightEntries.map((we) => {
    const loadsUpTo = we.dateObj.getTime() > 0
      ? allLoadEntries.filter(l => l.date.getTime() <= we.dateObj.getTime() + 86400000)
      : allLoadEntries;
    const effectiveLoads = loadsUpTo.length > 0 ? loadsUpTo : allLoadEntries;
    const snap = evaluatePerformanceSubset(effectiveLoads, [], we.weight, ageInfo.multiplier);
    const cat = getIwfCategory(we.weight, sex);
    return {
      date: we.date,
      weight: we.weight,
      relStrength: snap.avgRelStrength,
      iwfCode: cat.code,
      synthetic: Boolean(we.synthetic)
    };
  });

  let weightEvolutionSummary = null;
  if (weightTimeline.length >= 2) {
    const firstPt = weightTimeline[0];
    const lastPt = weightTimeline[weightTimeline.length - 1];
    const deltaKg = Math.round((lastPt.weight - firstPt.weight) * 10) / 10;
    const deltaRel = Math.round((lastPt.relStrength - firstPt.relStrength) * 100) / 100;
    const improvedRel = deltaRel > 0.01;
    const droppedRel = deltaRel < -0.01;

    let insight = 'Mantiene peso corporal y fuerza relativa estables.';
    if (deltaKg > 0.2 && improvedRel) {
      insight = `Subió +${deltaKg} kg y MEJORÓ su Fuerza Relativa (+${deltaRel.toFixed(2)}x BW): hipertrofia funcional efectiva.`;
    } else if (deltaKg > 0.2 && droppedRel) {
      insight = `Subió +${deltaKg} kg pero redujo su Fuerza Relativa (${deltaRel.toFixed(2)}x BW): vigilar composición corporal.`;
    } else if (deltaKg < -0.2 && improvedRel) {
      insight = `Bajó ${deltaKg} kg y AUMENTÓ su Fuerza Relativa (+${deltaRel.toFixed(2)}x BW): corte de peso óptimo.`;
    } else if (deltaKg < -0.2 && droppedRel) {
      insight = `Bajó ${deltaKg} kg con caída en Fuerza Relativa (${deltaRel.toFixed(2)}x BW): cuidar recuperación energética.`;
    }

    weightEvolutionSummary = {
      initialWeight: firstPt.weight,
      currentWeight: lastPt.weight,
      deltaKg,
      initialRel: firstPt.relStrength,
      currentRel: lastPt.relStrength,
      deltaRel,
      improvedRel,
      insight
    };
  }

  // 3. Snapshots Históricos para Radar 8D Comparativo ("Antes vs Ahora")
  const nowMs = Date.now();
  const cutoff90d = new Date(nowMs - 90 * 24 * 60 * 60 * 1000);
  const cutoff180d = new Date(nowMs - 180 * 24 * 60 * 60 * 1000);

  const loads90d = allLoadEntries.filter(e => e.date.getTime() > 0 && e.date <= cutoff90d);
  const powers90d = parsedPowers.filter(p => p.dateObj.getTime() > 0 && p.dateObj <= cutoff90d);
  const snap90d = evaluatePerformanceSubset(
    loads90d,
    powers90d,
    getWeightAtDate(weightEntries, cutoff90d, weight),
    ageInfo.multiplier
  );

  const loads180d = allLoadEntries.filter(e => e.date.getTime() > 0 && e.date <= cutoff180d);
  const powers180d = parsedPowers.filter(p => p.dateObj.getTime() > 0 && p.dateObj <= cutoff180d);
  const snap180d = evaluatePerformanceSubset(
    loads180d,
    powers180d,
    getWeightAtDate(weightEntries, cutoff180d, weight),
    ageInfo.multiplier
  );

  // Snapshot "Inicio de Temporada / Base Inicial": primera marca cronológica de cada ejercicio
  const firstLoadsByExercise = (() => {
    const map = {};
    [...allLoadEntries]
      .sort((a, b) => a.date - b.date)
      .forEach((entry) => {
        const key = (entry.exercise || '').trim().toLowerCase();
        if (key && !map[key]) {
          map[key] = entry;
        }
      });
    return Object.values(map);
  })();

  const sortedPowersAsc = [...parsedPowers].sort((a, b) => a.dateObj - b.dateObj);
  const initialJumpSlice = sortedPowersAsc.filter(p => (parseFloat(p.distance) || 0) > 0).slice(0, 1);
  const initialVbtSlice = sortedPowersAsc.filter(p => (parseFloat(p.velocity) || 0) > 0).slice(0, 2);
  const initialWeight = weightEntries[0]?.weight || weight;
  const snapInitial = evaluatePerformanceSubset(
    firstLoadsByExercise,
    [...initialJumpSlice, ...initialVbtSlice],
    initialWeight,
    ageInfo.multiplier
  );

  const radarSnapshots = {
    d90: {
      id: 'd90',
      label: 'Hace 90 días',
      hasData: snap90d.hasAnyData,
      overallScore: snap90d.overallScore,
      scoreDelta: curr.overallScore - snap90d.overallScore,
      axes: snap90d.axes
    },
    d180: {
      id: 'd180',
      label: 'Hace 180 días',
      hasData: snap180d.hasAnyData,
      overallScore: snap180d.overallScore,
      scoreDelta: curr.overallScore - snap180d.overallScore,
      axes: snap180d.axes
    },
    initial: {
      id: 'initial',
      label: 'Base Inicial',
      hasData: snapInitial.hasAnyData && (allLoadEntries.length > firstLoadsByExercise.length || parsedPowers.length > 1 || weightTimeline.length > 1),
      overallScore: snapInitial.overallScore,
      scoreDelta: curr.overallScore - snapInitial.overallScore,
      axes: snapInitial.axes
    }
  };

  // 4. Detector de Estancamiento (Plateau: +45 días sin registrar test o intento >= 90% de su 1RM)
  const heavyAttempts = allLoadEntries.filter((entry) => {
    const key = (entry.exercise || '').trim().toLowerCase();
    const maxForEx = curr.bestByExerciseMap[key] || 0;
    if (maxForEx <= 0) return false;
    return entry.weight >= maxForEx * 0.90;
  });

  const sortedHeavyAttempts = [...heavyAttempts]
    .filter(e => e.date.getTime() > 0)
    .sort((a, b) => b.date - a.date);

  const lastHeavyAttempt = sortedHeavyAttempts[0] || null;
  const daysSinceHeavyAttempt = lastHeavyAttempt
    ? Math.floor((nowMs - lastHeavyAttempt.date.getTime()) / (1000 * 60 * 60 * 24))
    : null;

  const plateauInfo = {
    hasLoadHistory: allLoadEntries.length > 0,
    lastHeavyDate: lastHeavyAttempt ? lastHeavyAttempt.date : null,
    lastHeavyExercise: lastHeavyAttempt ? lastHeavyAttempt.exercise : '',
    lastHeavyWeight: lastHeavyAttempt ? lastHeavyAttempt.weight : 0,
    daysSinceHeavyAttempt,
    isPlateaued: allLoadEntries.length > 0 && (daysSinceHeavyAttempt === null || daysSinceHeavyAttempt >= 45)
  };

  // 5. Fechas generales y progresión
  const allDates = [
    ...athRMs.map(r => parseRecordDate(r.date)),
    ...athPowers.map(p => parseRecordDate(p.date))
  ].filter(d => d.getTime() > 0);
  const lastActivityDate = allDates.length > 0
    ? new Date(Math.max(...allDates.map(d => d.getTime())))
    : null;
  const daysSinceLastRecord = lastActivityDate
    ? Math.floor((nowMs - lastActivityDate.getTime()) / (1000 * 60 * 60 * 24))
    : null;

  const progressions = (() => {
    const map = {};
    athRMs.forEach(r => {
      const ex = r.exercise;
      if (!ex) return;
      if (!map[ex]) map[ex] = [];
      map[ex].push(r);
    });
    const res = [];
    Object.keys(map).forEach(ex => {
      const sorted = [...map[ex]].sort((a, b) => parseRecordDate(a.date) - parseRecordDate(b.date));
      if (sorted.length >= 1) {
        const first = sorted[0];
        const best = [...sorted].sort((a, b) => b.weight - a.weight)[0];
        const pct = first.weight > 0 ? (((best.weight - first.weight) / first.weight) * 100).toFixed(1) : '0.0';
        res.push({
          exercise: ex,
          initial: first.weight,
          current: best.weight,
          increasePct: parseFloat(pct)
        });
      }
    });
    return res.sort((a, b) => b.increasePct - a.increasePct).slice(0, 5);
  })();

  const autoCoachSuggestion = buildAgeAwareRecommendation({
    ageInfo,
    iwfCategory,
    overallScore: curr.overallScore,
    bestBackSquat: curr.bestBackSquat,
    bestFrontSquat: curr.bestFrontSquat,
    bestUpperPush: curr.bestUpperPush,
    bestClean: curr.bestClean,
    bestSnatch: curr.bestSnatch,
    avgCMJ: curr.avgCMJ,
    avgRelStrength: curr.avgRelStrength,
    peakVelocity: curr.peakVelocity,
    avgVelocity: curr.avgVelocity,
    plateauInfo,
    weighInStatus
  });

  return {
    athleteId,
    weight,
    height,
    sex,
    iwfCategory,
    weighInStatus,
    weightTimeline,
    weightEvolutionSummary,
    ageInfo,
    bestBackSquat: curr.bestBackSquat,
    bestFrontSquat: curr.bestFrontSquat,
    bestUpperPush: curr.bestUpperPush,
    upperPushSource: curr.upperPushStats.bestExercise,
    upperPushCount: curr.upperPushStats.count,
    bestClean: curr.bestClean,
    cleanSource: curr.cleanStats.bestExercise,
    cleanCount: curr.cleanStats.count,
    bestSnatch: curr.bestSnatch,
    snatchSource: curr.snatchStats.bestExercise,
    snatchCount: curr.snatchStats.count,
    avgCMJ: curr.avgCMJ,
    bestCMJ: curr.bestCMJ,
    cmjCount: curr.cmjCount,
    peakVelocity: curr.peakVelocity,
    avgVelocity: curr.avgVelocity,
    vbtCount: curr.vbtCount,
    relBackSquat: curr.relBackSquat > 0 ? curr.relBackSquat.toFixed(2) : '-',
    relFrontSquat: curr.relFrontSquat > 0 ? curr.relFrontSquat.toFixed(2) : '-',
    relUpperPush: curr.relUpperPush > 0 ? curr.relUpperPush.toFixed(2) : '-',
    relClean: curr.relClean > 0 ? curr.relClean.toFixed(2) : '-',
    relSnatch: curr.relSnatch > 0 ? curr.relSnatch.toFixed(2) : '-',
    avgRelStrength: curr.avgRelStrength,
    avgRelStrengthStr: curr.avgRelStrength > 0 ? curr.avgRelStrength.toFixed(2) : '-',
    overallScore: curr.overallScore,
    radarData: {
      axes: curr.axes,
      overallScore: curr.overallScore,
      ageBonusPct: ageInfo.bonusPct,
      ageCategory: ageInfo.category
    },
    radarSnapshots,
    plateauInfo,
    progressions,
    autoCoachSuggestion,
    lastActivityDate,
    daysSinceLastRecord
  };
};

export const buildAgeAwareRecommendation = ({
  ageInfo,
  iwfCategory,
  overallScore,
  bestBackSquat,
  bestFrontSquat,
  bestUpperPush,
  bestClean,
  bestSnatch,
  avgCMJ,
  avgRelStrength,
  peakVelocity,
  avgVelocity,
  plateauInfo,
  weighInStatus
}) => {
  const parts = [];

  const catPrefix = iwfCategory?.code && iwfCategory.code !== 'Sin peso'
    ? ` [${iwfCategory.fullLabel}]`
    : '';

  if (ageInfo?.age !== null) {
    if (ageInfo.age >= 35) {
      parts.push(
        `Perfil ${ageInfo.category} (${ageInfo.age} años)${catPrefix}: sus marcas reciben una bonificación competitiva de +${ageInfo.bonusPct}% en el índice 8D (${overallScore}/100 pts) por longevidad atlética. Se sugiere dosificar la densidad de cargas máximas (>85% 1RM), priorizando recuperación neural de 48-72h y velocidad de ejecución controlada.`
      );
    } else if (ageInfo.age >= 30) {
      parts.push(
        `Atleta en etapa ${ageInfo.category} (${ageInfo.age} años, ajuste +${ageInfo.bonusPct}%, índice 8D ${overallScore}/100 pts)${catPrefix}: excelente madurez neuromuscular; conviene alternar microciclos de intensidad con bloques DLP de potencia submáxima.`
      );
    } else if (ageInfo.age < 18) {
      parts.push(
        `Atleta ${ageInfo.category} (${ageInfo.age} años, proyección +${ageInfo.bonusPct}%)${catPrefix}: priorizar eficiencia técnica en derivados olímpicos (DLP), estabilidad axial y empuje superior progresivo sin llegar al fallo mecánico.`
      );
    } else {
      parts.push(
        `Atleta en etapa ${ageInfo.category} (${ageInfo.age} años, índice 8D ${overallScore}/100 pts)${catPrefix}: ventana óptima para tolerar bloques de alta intensidad estructural y transferencia explosiva.`
      );
    }
  } else {
    parts.push(
      `Índice 8D actual: ${overallScore}/100 pts${catPrefix} (registra la fecha de nacimiento en la ficha del atleta para activar la bonificación por edad).`
    );
  }

  if (bestBackSquat > 0 && bestFrontSquat > 0) {
    const fsRatio = Math.round((bestFrontSquat / bestBackSquat) * 100);
    if (fsRatio < 80) {
      parts.push(`La relación Sentadilla Anterior / Posterior es del ${fsRatio}% (óptimo ≥82-85%): reforzar core torácico y rack frontal potenciará directamente el Clean.`);
    } else {
      parts.push(`Sólido equilibrio Sentadilla Anterior / Posterior (${fsRatio}%).`);
    }
  }

  if (bestClean > 0 && bestUpperPush > 0) {
    const jerkVsClean = Math.round((bestUpperPush / bestClean) * 100);
    if (jerkVsClean < 92) {
      parts.push(`El Empuje Superior (${bestUpperPush} kg) está por debajo de su capacidad de Cargada (${bestClean} kg): trabajar Push Press y Split Jerk asegurará el dos tiempos.`);
    }
  } else if (bestFrontSquat > 0 && bestClean > 0) {
    const cleanEff = Math.round((bestClean / bestFrontSquat) * 100);
    if (cleanEff < 80) {
      parts.push(`Eficiencia técnica Clean/DLP sobre Sentadilla Anterior en ${cleanEff}%: reserva de fuerza explotable con Hang Power Clean.`);
    }
  }

  if (plateauInfo?.isPlateaued) {
    parts.push(`Alerta de estancamiento (Plateau): lleva ${plateauInfo.daysSinceHeavyAttempt ?? '+45'} días sin registrar intentos ≥90% 1RM; programar sesión de toma de marcas o single pesado controlado.`);
  }

  if (weighInStatus?.needsMonthlyWeighIn) {
    parts.push(`Nota: actualizar el pesaje mensual para mantener exactos los ratios de Fuerza Relativa (x BW).`);
  } else if (avgCMJ > 0 || peakVelocity > 0) {
    const metricsNote = [];
    if (avgCMJ > 0) metricsNote.push(`CMJ promedio de ${avgCMJ} cm`);
    if (peakVelocity > 0) metricsNote.push(`VBT pico/media de ${peakVelocity}/${avgVelocity} m/s`);
    if (avgRelStrength > 0) metricsNote.push(`fuerza relativa media de ${avgRelStrength.toFixed(2)}x BW`);
    parts.push(`Indicadores dinámicos: ${metricsNote.join(', ')}.`);
  }

  return parts.join(' ');
};

/**
 * Calcula semanas consecutivas con al menos 1 sesión o registro de entrenamiento (Racha Activa)
 */
const computeConsecutiveWeekStreak = (dates = []) => {
  const validMs = dates.map(d => d.getTime()).filter(t => t > 0);
  if (validMs.length === 0) return 0;

  const getIsoWeekKey = (ms) => {
    const d = new Date(ms);
    d.setHours(0, 0, 0, 0);
    const dayNum = d.getDay() || 7;
    d.setDate(d.getDate() + 4 - dayNum);
    const yearStart = new Date(d.getFullYear(), 0, 1);
    const weekNo = Math.ceil((((d - yearStart) / 86400000) + 1) / 7);
    return `${d.getFullYear()}-W${String(weekNo).padStart(2, '0')}`;
  };

  const activeWeeks = new Set(validMs.map(getIsoWeekKey));
  let streak = 0;
  const cursor = new Date();

  // Si esta semana aún no tiene sesión pero la anterior sí, empezamos a contar desde la anterior sin romper racha
  if (!activeWeeks.has(getIsoWeekKey(cursor.getTime()))) {
    cursor.setDate(cursor.getDate() - 7);
  }

  while (activeWeeks.has(getIsoWeekKey(cursor.getTime())) && streak < 104) {
    streak++;
    cursor.setDate(cursor.getDate() - 7);
  }

  return streak;
};

/**
 * Calcula métricas agregadas 8D de Equipo, % de Asistencia Real por Cuadrilla, Racha y Detector de Plateau (+45d)
 */
export const computeTeamPerformance = (
  athletes = [],
  rmRecords = [],
  powerRecords = [],
  sessions = [],
  groups = []
) => {
  const athleteMetricsList = athletes.map(a => ({
    athlete: a,
    metrics: computeAthletePerformance(a, rmRecords, powerRecords)
  }));

  const avgOf = (arr, decimals = 1) => {
    const valid = arr.filter(v => typeof v === 'number' && !Number.isNaN(v) && v > 0);
    if (valid.length === 0) return 0;
    const factor = 10 ** decimals;
    return Math.round((valid.reduce((s, v) => s + v, 0) / valid.length) * factor) / factor;
  };

  const avgWeight = avgOf(athleteMetricsList.map(x => x.metrics.weight), 1);
  const avgAge = avgOf(athleteMetricsList.map(x => x.metrics.ageInfo.age), 0);
  const avgBackSquat = avgOf(athleteMetricsList.map(x => x.metrics.bestBackSquat), 1);
  const avgFrontSquat = avgOf(athleteMetricsList.map(x => x.metrics.bestFrontSquat), 1);
  const avgUpperPush = avgOf(athleteMetricsList.map(x => x.metrics.bestUpperPush), 1);
  const avgClean = avgOf(athleteMetricsList.map(x => x.metrics.bestClean), 1);
  const avgSnatch = avgOf(athleteMetricsList.map(x => x.metrics.bestSnatch), 1);
  const avgCMJ = avgOf(athleteMetricsList.map(x => x.metrics.avgCMJ), 1);
  const peakCMJ = Math.max(0, ...athleteMetricsList.map(x => x.metrics.bestCMJ || 0));
  const avgRelStrength = avgOf(athleteMetricsList.map(x => x.metrics.avgRelStrength), 2);

  const allVelocities = powerRecords.map(p => parseFloat(p.velocity) || 0).filter(v => v > 0);
  const peakVelocity = allVelocities.length > 0 ? Math.round(Math.max(...allVelocities) * 100) / 100 : 0;
  const avgVelocity = avgOf(allVelocities, 2);

  const now = Date.now();
  const ms7d = 7 * 24 * 60 * 60 * 1000;
  const ms30d = 30 * 24 * 60 * 60 * 1000;

  const sessions30dList = sessions.filter(s => {
    const t = parseRecordDate(s.date).getTime();
    return t > 0 && (now - t) <= ms30d;
  });

  const sessionsLast7d = sessions.filter(s => {
    const t = parseRecordDate(s.date).getTime();
    return t > 0 && (now - t) <= ms7d;
  }).length;
  const sessionsLast30d = sessions30dList.length;

  const recordsLast30d =
    rmRecords.filter(r => (now - parseRecordDate(r.date).getTime()) <= ms30d).length +
    powerRecords.filter(p => (now - parseRecordDate(p.date).getTime()) <= ms30d).length;

  // Racha semanal del plantel / grupo filtrado
  const allTeamDates = [
    ...sessions.map(s => parseRecordDate(s.date)),
    ...rmRecords.map(r => parseRecordDate(r.date)),
    ...powerRecords.map(p => parseRecordDate(p.date))
  ];
  const weeklyStreak = computeConsecutiveWeekStreak(allTeamDates);

  // % de Asistencia Real por Cuadrilla en los últimos 30 días
  const squadAttendance = (groups || []).map((grp) => {
    const members = athletes.filter(a =>
      (Array.isArray(a.groupIds) && a.groupIds.includes(grp.id)) ||
      (Array.isArray(grp.athleteIds) && grp.athleteIds.includes(a.id))
    );
    const memberSet = new Set(members.map(m => m.id));

    if (members.length === 0) {
      return {
        groupId: grp.id,
        name: grp.name,
        color: grp.color || '#ef4444',
        memberCount: 0,
        sessionsCount: 0,
        attendancePct: 0,
        streakWeeks: 0
      };
    }

    const grpSessions30d = sessions30dList.filter(s =>
      s.groupId === grp.id ||
      (Array.isArray(s.attendees) && s.attendees.some(id => memberSet.has(id)))
    );

    const grpAllSessionDates = sessions
      .filter(s => s.groupId === grp.id || (Array.isArray(s.attendees) && s.attendees.some(id => memberSet.has(id))))
      .map(s => parseRecordDate(s.date));

    const totalPossible = grpSessions30d.length * members.length;
    const totalPresent = grpSessions30d.reduce((sum, s) => {
      const presentInGrp = (Array.isArray(s.attendees) ? s.attendees : []).filter(id => memberSet.has(id)).length;
      return sum + presentInGrp;
    }, 0);

    const attendancePct = totalPossible > 0 ? Math.round((totalPresent / totalPossible) * 100) : 0;

    return {
      groupId: grp.id,
      name: grp.name,
      color: grp.color || '#ef4444',
      memberCount: members.length,
      sessionsCount: grpSessions30d.length,
      attendancePct,
      streakWeeks: computeConsecutiveWeekStreak(grpAllSessionDates)
    };
  });

  // Asistencia global media de las sesiones de los últimos 30 días para los atletas filtrados
  const filteredSet = new Set(athletes.map(a => a.id));
  const globalAttendancePct = (() => {
    if (athletes.length === 0 || sessions30dList.length === 0) return 0;
    const activeSquadPcts = squadAttendance.filter(sq => sq.sessionsCount > 0).map(sq => sq.attendancePct);
    if (activeSquadPcts.length > 0) {
      return Math.round(activeSquadPcts.reduce((s, p) => s + p, 0) / activeSquadPcts.length);
    }
    const presentSum = sessions30dList.reduce((sum, s) => {
      return sum + (Array.isArray(s.attendees) ? s.attendees.filter(id => filteredSet.has(id)).length : 0);
    }, 0);
    return Math.round((presentSum / (sessions30dList.length * athletes.length)) * 100);
  })();

  const vbtZoneDistribution = VELOCITY_ZONES.map(zone => {
    const count = allVelocities.filter(v => v >= zone.min && v < zone.max).length;
    const pct = allVelocities.length > 0 ? Math.round((count / allVelocities.length) * 100) : 0;
    return { ...zone, count, pct };
  });

  // Radar 8D Promedio del Equipo
  const teamRadarAxes = [
    { key: 'backSquat', label: 'Sent. Posterior', shortLabel: 'Sent. Post.', raw: avgBackSquat > 0 ? `${avgBackSquat} kg` : 'N/R', score: avgOf(athleteMetricsList.map(x => x.metrics.bestBackSquat > 0 ? x.metrics.radarData.axes[0].score : 0), 0) || 20 },
    { key: 'frontSquat', label: 'Sent. Anterior', shortLabel: 'Sent. Ant.', raw: avgFrontSquat > 0 ? `${avgFrontSquat} kg` : 'N/R', score: avgOf(athleteMetricsList.map(x => x.metrics.bestFrontSquat > 0 ? x.metrics.radarData.axes[1].score : 0), 0) || 20 },
    { key: 'upperPush', label: 'Empuje Superior', shortLabel: 'Empuje Sup.', raw: avgUpperPush > 0 ? `${avgUpperPush} kg` : 'N/R', score: avgOf(athleteMetricsList.map(x => x.metrics.bestUpperPush > 0 ? x.metrics.radarData.axes[2].score : 0), 0) || 20 },
    { key: 'clean', label: 'Clean (DLP)', shortLabel: 'Clean DLP', raw: avgClean > 0 ? `${avgClean} kg` : 'N/R', score: avgOf(athleteMetricsList.map(x => x.metrics.bestClean > 0 ? x.metrics.radarData.axes[3].score : 0), 0) || 20 },
    { key: 'snatch', label: 'Snatch (DLP)', shortLabel: 'Snatch DLP', raw: avgSnatch > 0 ? `${avgSnatch} kg` : 'N/R', score: avgOf(athleteMetricsList.map(x => x.metrics.bestSnatch > 0 ? x.metrics.radarData.axes[4].score : 0), 0) || 20 },
    { key: 'cmj', label: 'CMJ Promedio', shortLabel: 'CMJ Prom.', raw: avgCMJ > 0 ? `${avgCMJ} cm` : 'N/R', score: avgOf(athleteMetricsList.map(x => x.metrics.avgCMJ > 0 ? x.metrics.radarData.axes[5].score : 0), 0) || 20 },
    { key: 'relStrength', label: 'Fuerza Relativa', shortLabel: 'F. Relativa', raw: avgRelStrength > 0 ? `${avgRelStrength}x BW` : 'N/R', score: avgOf(athleteMetricsList.map(x => x.metrics.avgRelStrength > 0 ? x.metrics.radarData.axes[6].score : 0), 0) || 20 },
    { key: 'vbt', label: 'VBT Pico/Media', shortLabel: 'VBT P/M', raw: peakVelocity > 0 ? `${peakVelocity}/${avgVelocity} m/s` : 'N/R', score: avgOf(athleteMetricsList.map(x => x.metrics.peakVelocity > 0 ? x.metrics.radarData.axes[7].score : 0), 0) || 20 }
  ];

  const plateauAthletes = athleteMetricsList
    .filter(x => x.metrics.plateauInfo.isPlateaued)
    .sort((a, b) => (b.metrics.plateauInfo.daysSinceHeavyAttempt ?? 999) - (a.metrics.plateauInfo.daysSinceHeavyAttempt ?? 999));

  const weighInDueAthletes = athleteMetricsList
    .filter(x => x.metrics.weighInStatus.needsMonthlyWeighIn)
    .sort((a, b) => (b.metrics.weighInStatus.daysSinceWeighIn ?? 999) - (a.metrics.weighInStatus.daysSinceWeighIn ?? 999));

  const inactiveAthletes = athleteMetricsList
    .filter(x => x.metrics.daysSinceLastRecord === null || x.metrics.daysSinceLastRecord >= 14)
    .sort((a, b) => (b.metrics.daysSinceLastRecord ?? 999) - (a.metrics.daysSinceLastRecord ?? 999));

  return {
    athleteMetricsList,
    avgWeight,
    avgAge,
    avgBackSquat,
    avgFrontSquat,
    avgUpperPush,
    avgClean,
    avgSnatch,
    avgCMJ,
    peakCMJ,
    avgRelStrength,
    peakVelocity,
    avgVelocity,
    vbtTotalCount: allVelocities.length,
    sessionsLast7d,
    sessionsLast30d,
    recordsLast30d,
    weeklyStreak,
    globalAttendancePct,
    squadAttendance,
    vbtZoneDistribution,
    teamRadarData: { axes: teamRadarAxes },
    plateauAthletes,
    weighInDueAthletes,
    inactiveAthletes
  };
};
