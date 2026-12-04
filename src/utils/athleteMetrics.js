// src/utils/athleteMetrics.js
import { VELOCITY_ZONES } from './vbtAnalysis';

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
 * Factor de ajuste por edad inspirado en coeficientes IWF / IPF Master & Juvenil.
 * A mayor edad (30+), un buen rendimiento otorga bonificación progresiva en puntaje (0-100).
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
    return { age, category: 'Juvenil (<18)', multiplier: 1.06, bonusPct: 6 };
  }
  if (age < 30) {
    return { age, category: 'Senior Élite (18-29)', multiplier: 1.0, bonusPct: 0 };
  }
  if (age < 35) {
    return { age, category: 'Sub-Master (30-34)', multiplier: 1.05, bonusPct: 5 };
  }
  if (age < 40) {
    return { age, category: 'Master M35 (35-39)', multiplier: 1.10, bonusPct: 10 };
  }
  if (age < 45) {
    return { age, category: 'Master M40 (40-44)', multiplier: 1.16, bonusPct: 16 };
  }
  if (age < 50) {
    return { age, category: 'Master M45 (45-49)', multiplier: 1.23, bonusPct: 23 };
  }
  if (age < 60) {
    return { age, category: 'Master M50 (50-59)', multiplier: 1.32, bonusPct: 32 };
  }
  return { age, category: 'Master M60+ (60+)', multiplier: 1.42, bonusPct: 42 };
};

/**
 * Clasificadores de ejercicios principales y familias DLP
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

// Incluye Cargada (Clean) + TODOS sus derivados DLP y Complexes de Cargada
export const isCleanDLPExercise = (name = '') => {
  const s = String(name).toLowerCase();
  if (s.includes('arranque') || s.includes('snatch')) return false;
  return (
    s.includes('cargada') ||
    s.includes('clean') ||
    s.includes('envión') ||
    s.includes('envion') ||
    s.includes('jerk')
  );
};

// Incluye Arranque (Snatch) + TODOS sus derivados DLP y Complexes de Arranque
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
  if (s.includes('horizontal')) return false;
  return s.includes('cmj') || s.includes('salto') || s.includes('abalakov') || s.includes('drop jump');
};

const parseRecordDate = (d) => {
  if (!d) return new Date(0);
  if (d?.toDate) return d.toDate();
  const parsed = new Date(d);
  return Number.isNaN(parsed.getTime()) ? new Date(0) : parsed;
};

/**
 * Calcula todos los indicadores avanzados, Radar 7D y diagnóstico con edad para un atleta.
 */
export const computeAthletePerformance = (athlete, rmRecords = [], powerRecords = []) => {
  const athleteId = athlete?.id;
  const weight = parseFloat(athlete?.weight) || 0;
  const height = parseFloat(athlete?.height) || 0;
  const ageInfo = getAgeAdjustment(athlete?.dob);

  const athRMs = athleteId ? rmRecords.filter(r => r.userId === athleteId) : [];
  const athPowers = athleteId ? powerRecords.filter(p => p.userId === athleteId) : [];

  // Unificar cargas registradas tanto en 1RM como en Potencia/VBT (para no perder DLP registrados en VBT)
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

  const pickBestEntry = (predicate) => {
    const matches = allLoadEntries.filter(e => predicate(e.exercise)).sort((a, b) => b.weight - a.weight);
    return {
      best: matches[0]?.weight || 0,
      bestExercise: matches[0]?.exercise || '',
      count: matches.length,
      avg: matches.length > 0
        ? Math.round((matches.reduce((sum, x) => sum + x.weight, 0) / matches.length) * 10) / 10
        : 0
    };
  };

  const backSquatStats = pickBestEntry(isBackSquatExercise);
  const frontSquatStats = pickBestEntry(isFrontSquatExercise);
  const cleanStats = pickBestEntry(isCleanDLPExercise);
  const snatchStats = pickBestEntry(isSnatchDLPExercise);

  const bestBackSquat = backSquatStats.best;
  const bestFrontSquat = frontSquatStats.best;
  const bestClean = cleanStats.best;
  const bestSnatch = snatchStats.best;

  // Saltos CMJ (priorizar estrictamente CMJ si existen; si no, saltos verticales generales)
  const strictCMJ = athPowers
    .filter(p => String(p.exercise || '').toLowerCase().includes('cmj') && (parseFloat(p.distance) || 0) > 0)
    .map(p => parseFloat(p.distance));
  const fallbackJumps = athPowers
    .filter(p => isCMJExercise(p.exercise) && (parseFloat(p.distance) || 0) > 0)
    .map(p => parseFloat(p.distance));
  const cmjValues = strictCMJ.length > 0 ? strictCMJ : fallbackJumps;

  const avgCMJ = cmjValues.length > 0
    ? Math.round((cmjValues.reduce((s, v) => s + v, 0) / cmjValues.length) * 10) / 10
    : 0;
  const bestCMJ = cmjValues.length > 0
    ? Math.round(Math.max(...cmjValues) * 10) / 10
    : 0;

  // Velocidad VBT Pico y Media
  const velocities = athPowers
    .map(p => parseFloat(p.velocity) || 0)
    .filter(v => v > 0);
  const peakVelocity = velocities.length > 0
    ? Math.round(Math.max(...velocities) * 100) / 100
    : 0;
  const avgVelocity = velocities.length > 0
    ? Math.round((velocities.reduce((s, v) => s + v, 0) / velocities.length) * 100) / 100
    : 0;

  // Fuerza Relativa individual y Promedio de todos los ejercicios registrados del atleta
  const relBackSquat = weight > 0 && bestBackSquat > 0 ? Math.round((bestBackSquat / weight) * 100) / 100 : 0;
  const relFrontSquat = weight > 0 && bestFrontSquat > 0 ? Math.round((bestFrontSquat / weight) * 100) / 100 : 0;
  const relClean = weight > 0 && bestClean > 0 ? Math.round((bestClean / weight) * 100) / 100 : 0;
  const relSnatch = weight > 0 && bestSnatch > 0 ? Math.round((bestSnatch / weight) * 100) / 100 : 0;

  // Promedio de Fuerza Relativa considerando mejores marcas únicas por ejercicio (o los 4 pilares principales)
  const bestByExerciseMap = {};
  allLoadEntries.forEach((e) => {
    const key = e.exercise.trim().toLowerCase();
    if (!key) return;
    if (!bestByExerciseMap[key] || e.weight > bestByExerciseMap[key]) {
      bestByExerciseMap[key] = e.weight;
    }
  });

  const pillarRatios = [relBackSquat, relFrontSquat, relClean, relSnatch].filter(r => r > 0);
  const allExerciseRatios = weight > 0
    ? Object.values(bestByExerciseMap).map(w => w / weight).filter(r => r > 0)
    : [];

  const avgRelStrength = pillarRatios.length > 0
    ? Math.round((pillarRatios.reduce((s, r) => s + r, 0) / pillarRatios.length) * 100) / 100
    : allExerciseRatios.length > 0
      ? Math.round((allExerciseRatios.reduce((s, r) => s + r, 0) / allExerciseRatios.length) * 100) / 100
      : 0;

  // Puntajes Radar 7D (0 a 100) con bonificación por edad (ageInfo.multiplier)
  const refBw = weight > 0 ? weight : 78;
  const mult = ageInfo.multiplier;

  const scoreFromRatio = (val, targetMax) => {
    if (!val || val <= 0) return 15;
    const raw = (val / targetMax) * 100 * mult;
    return Math.max(18, Math.min(100, Math.round(raw)));
  };

  // Benchmarks atléticos:
  // Sentadilla Posterior: 2.0x BW = 100 pts
  // Sentadilla Anterior: 1.70x BW = 100 pts
  // Clean + DLP: 1.45x BW = 100 pts
  // Snatch + DLP: 1.15x BW = 100 pts
  // Salto CMJ Promedio: 48 cm = 100 pts
  // Fuerza Relativa Promedio: 1.55x BW = 100 pts
  // Velocidad VBT (combinación Pico 1.25 m/s y Media 0.85 m/s) = 100 pts
  const backSquatScore = scoreFromRatio(bestBackSquat / refBw, 2.0);
  const frontSquatScore = scoreFromRatio(bestFrontSquat / refBw, 1.7);
  const cleanScore = scoreFromRatio(bestClean / refBw, 1.45);
  const snatchScore = scoreFromRatio(bestSnatch / refBw, 1.15);
  const cmjScore = scoreFromRatio(avgCMJ, 48);
  const relStrengthScore = scoreFromRatio(avgRelStrength, 1.55);
  const vbtComposite = peakVelocity > 0 ? (peakVelocity * 0.6 + avgVelocity * 0.4) : 0;
  const vbtScore = scoreFromRatio(vbtComposite, 1.10);

  const radarAxes = [
    {
      key: 'backSquat',
      label: 'Sent. Posterior',
      shortLabel: 'Sent. Post.',
      raw: bestBackSquat > 0 ? `${bestBackSquat} kg` : 'N/R',
      score: backSquatScore
    },
    {
      key: 'frontSquat',
      label: 'Sent. Anterior',
      shortLabel: 'Sent. Ant.',
      raw: bestFrontSquat > 0 ? `${bestFrontSquat} kg` : 'N/R',
      score: frontSquatScore
    },
    {
      key: 'clean',
      label: 'Clean (DLP)',
      shortLabel: 'Clean DLP',
      raw: bestClean > 0 ? `${bestClean} kg` : 'N/R',
      score: cleanScore
    },
    {
      key: 'snatch',
      label: 'Snatch (DLP)',
      shortLabel: 'Snatch DLP',
      raw: bestSnatch > 0 ? `${bestSnatch} kg` : 'N/R',
      score: snatchScore
    },
    {
      key: 'cmj',
      label: 'CMJ Promedio',
      shortLabel: 'CMJ Prom.',
      raw: avgCMJ > 0 ? `${avgCMJ} cm` : 'N/R',
      score: cmjScore
    },
    {
      key: 'relStrength',
      label: 'Fuerza Relativa',
      shortLabel: 'F. Relativa',
      raw: avgRelStrength > 0 ? `${avgRelStrength}x BW` : 'N/R',
      score: relStrengthScore
    },
    {
      key: 'vbt',
      label: 'VBT Pico/Media',
      shortLabel: 'VBT P/M',
      raw: peakVelocity > 0 ? `${peakVelocity}/${avgVelocity} m/s` : 'N/R',
      score: vbtScore
    }
  ];

  const activeAxisScores = radarAxes.filter(a => a.raw !== 'N/R').map(a => a.score);
  const overallScore = activeAxisScores.length > 0
    ? Math.round(activeAxisScores.reduce((s, v) => s + v, 0) / activeAxisScores.length)
    : 0;

  // Última actividad del atleta
  const allDates = [
    ...athRMs.map(r => parseRecordDate(r.date)),
    ...athPowers.map(p => parseRecordDate(p.date))
  ].filter(d => d.getTime() > 0);
  const lastActivityDate = allDates.length > 0
    ? new Date(Math.max(...allDates.map(d => d.getTime())))
    : null;
  const daysSinceLastRecord = lastActivityDate
    ? Math.floor((Date.now() - lastActivityDate.getTime()) / (1000 * 60 * 60 * 24))
    : null;

  // Progresiones históricas por ejercicio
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

  // Generación inteligente de comentario y sugerencia considerando EDAD y relaciones biomecánicas
  const autoCoachSuggestion = buildAgeAwareRecommendation({
    athlete,
    ageInfo,
    overallScore,
    bestBackSquat,
    bestFrontSquat,
    bestClean,
    bestSnatch,
    avgCMJ,
    avgRelStrength,
    peakVelocity,
    avgVelocity
  });

  return {
    athleteId,
    weight,
    height,
    ageInfo,
    bestBackSquat,
    bestFrontSquat,
    bestClean,
    cleanSource: cleanStats.bestExercise,
    cleanCount: cleanStats.count,
    bestSnatch,
    snatchSource: snatchStats.bestExercise,
    snatchCount: snatchStats.count,
    avgCMJ,
    bestCMJ,
    cmjCount: cmjValues.length,
    peakVelocity,
    avgVelocity,
    vbtCount: velocities.length,
    relBackSquat: relBackSquat > 0 ? relBackSquat.toFixed(2) : '-',
    relFrontSquat: relFrontSquat > 0 ? relFrontSquat.toFixed(2) : '-',
    relClean: relClean > 0 ? relClean.toFixed(2) : '-',
    relSnatch: relSnatch > 0 ? relSnatch.toFixed(2) : '-',
    avgRelStrength,
    avgRelStrengthStr: avgRelStrength > 0 ? avgRelStrength.toFixed(2) : '-',
    overallScore,
    radarData: {
      axes: radarAxes,
      overallScore,
      ageBonusPct: ageInfo.bonusPct,
      ageCategory: ageInfo.category
    },
    progressions,
    autoCoachSuggestion,
    lastActivityDate,
    daysSinceLastRecord
  };
};

export const buildAgeAwareRecommendation = ({
  ageInfo,
  overallScore,
  bestBackSquat,
  bestFrontSquat,
  bestClean,
  bestSnatch,
  avgCMJ,
  avgRelStrength,
  peakVelocity,
  avgVelocity
}) => {
  const parts = [];

  // 1. Contexto etario y puntaje ajustado
  if (ageInfo?.age !== null) {
    if (ageInfo.age >= 35) {
      parts.push(
        `Perfil ${ageInfo.category} (${ageInfo.age} años): sus marcas reciben una bonificación competitiva de +${ageInfo.bonusPct}% en el índice global (${overallScore}/100 pts) por longevidad atlética. Se sugiere dosificar la densidad de cargas máximas (>85% 1RM), priorizando recuperación neural de 48-72h y velocidad de ejecución controlada.`
      );
    } else if (ageInfo.age >= 30) {
      parts.push(
        `Atleta en etapa ${ageInfo.category} (${ageInfo.age} años, ajuste +${ageInfo.bonusPct}%, índice ${overallScore}/100 pts): excelente madurez neuromuscular; conviene alternar microciclos de intensidad con bloques DLP de potencia submáxima.`
      );
    } else if (ageInfo.age < 18) {
      parts.push(
        `Atleta ${ageInfo.category} (${ageInfo.age} años, proyección +${ageInfo.bonusPct}%): priorizar eficiencia técnica en derivados olímpicos (DLP), estabilidad axial en sentadilla anterior y desarrollo progresivo sin llegar al fallo mecánico.`
      );
    } else {
      parts.push(
        `Atleta en etapa ${ageInfo.category} (${ageInfo.age} años, índice global ${overallScore}/100 pts): ventana óptima para tolerar bloques de alta intensidad estructural y transferencia explosiva.`
      );
    }
  } else {
    parts.push(
      `Índice de rendimiento actual: ${overallScore}/100 pts (registra la fecha de nacimiento en la ficha del atleta para activar el ajuste de puntaje y prescripción por edad).`
    );
  }

  // 2. Diagnóstico técnico de ratios entre Sentadillas y DLP
  if (bestBackSquat > 0 && bestFrontSquat > 0) {
    const fsRatio = Math.round((bestFrontSquat / bestBackSquat) * 100);
    if (fsRatio < 80) {
      parts.push(`La relación Sentadilla Anterior / Posterior es del ${fsRatio}% (óptimo ≥82-85%): reforzar fuerza de core torácico y cuádriceps en rack frontal mejorará directamente el Clean.`);
    } else {
      parts.push(`Sólido equilibrio Sentadilla Anterior / Posterior (${fsRatio}%), ideal para soportar recepciones profundas en Clean.`);
    }
  }

  if (bestFrontSquat > 0 && bestClean > 0) {
    const cleanEff = Math.round((bestClean / bestFrontSquat) * 100);
    if (cleanEff < 80) {
      parts.push(`Eficiencia técnica de Clean/DLP sobre Sentadilla Anterior en ${cleanEff}%: existe reserva de fuerza; enfatizar segundo tirón y velocidad de entrada con Hang Power Clean.`);
    } else if (cleanEff >= 90) {
      parts.push(`Alta eficiencia técnica en Clean (${cleanEff}% de su Sentadilla Anterior): para seguir subiendo marcas olímpicas es prioritario incrementar la fuerza base de piernas.`);
    }
  } else if (bestClean > 0 && bestSnatch > 0) {
    const snRatio = Math.round((bestSnatch / bestClean) * 100);
    parts.push(`Relación técnica Snatch / Clean en ${snRatio}% (referencia olímpica 78-82%).`);
  }

  // 3. Potencia elástica CMJ y VBT
  if (avgCMJ > 0 || peakVelocity > 0) {
    const metricsNote = [];
    if (avgCMJ > 0) metricsNote.push(`CMJ promedio de ${avgCMJ} cm`);
    if (peakVelocity > 0) metricsNote.push(`VBT pico/media de ${peakVelocity}/${avgVelocity} m/s`);
    if (avgRelStrength > 0) metricsNote.push(`fuerza relativa media de ${avgRelStrength.toFixed(2)}x BW`);
    parts.push(`Indicadores dinámicos actuales: ${metricsNote.join(', ')}.`);
  }

  return parts.join(' ');
};

/**
 * Calcula métricas agregadas de Equipo / Cuadrilla para el Dashboard Pro y GroupReportModal
 */
export const computeTeamPerformance = (athletes = [], rmRecords = [], powerRecords = [], sessions = []) => {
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
  const avgClean = avgOf(athleteMetricsList.map(x => x.metrics.bestClean), 1);
  const avgSnatch = avgOf(athleteMetricsList.map(x => x.metrics.bestSnatch), 1);
  const avgCMJ = avgOf(athleteMetricsList.map(x => x.metrics.avgCMJ), 1);
  const peakCMJ = Math.max(0, ...athleteMetricsList.map(x => x.metrics.bestCMJ || 0));
  const avgRelStrength = avgOf(athleteMetricsList.map(x => x.metrics.avgRelStrength), 2);

  const allVelocities = powerRecords.map(p => parseFloat(p.velocity) || 0).filter(v => v > 0);
  const peakVelocity = allVelocities.length > 0 ? Math.round(Math.max(...allVelocities) * 100) / 100 : 0;
  const avgVelocity = avgOf(allVelocities, 2);

  // Ventanas de actividad reciente (7d y 30d)
  const now = Date.now();
  const ms7d = 7 * 24 * 60 * 60 * 1000;
  const ms30d = 30 * 24 * 60 * 60 * 1000;

  const sessionsLast7d = sessions.filter(s => (now - parseRecordDate(s.date).getTime()) <= ms7d).length;
  const sessionsLast30d = sessions.filter(s => (now - parseRecordDate(s.date).getTime()) <= ms30d).length;
  const recordsLast30d =
    rmRecords.filter(r => (now - parseRecordDate(r.date).getTime()) <= ms30d).length +
    powerRecords.filter(p => (now - parseRecordDate(p.date).getTime()) <= ms30d).length;

  // Distribución por Zonas VBT (González-Badillo)
  const vbtZoneDistribution = VELOCITY_ZONES.map(zone => {
    const count = allVelocities.filter(v => v >= zone.min && v < zone.max).length;
    const pct = allVelocities.length > 0 ? Math.round((count / allVelocities.length) * 100) : 0;
    return {
      ...zone,
      count,
      pct
    };
  });

  // Radar 7D Promedio del Equipo
  const teamRadarAxes = [
    { key: 'backSquat', label: 'Sent. Posterior', raw: avgBackSquat > 0 ? `${avgBackSquat} kg` : 'N/R', score: avgOf(athleteMetricsList.map(x => x.metrics.bestBackSquat > 0 ? x.metrics.radarData.axes[0].score : 0), 0) || 20 },
    { key: 'frontSquat', label: 'Sent. Anterior', raw: avgFrontSquat > 0 ? `${avgFrontSquat} kg` : 'N/R', score: avgOf(athleteMetricsList.map(x => x.metrics.bestFrontSquat > 0 ? x.metrics.radarData.axes[1].score : 0), 0) || 20 },
    { key: 'clean', label: 'Clean (DLP)', raw: avgClean > 0 ? `${avgClean} kg` : 'N/R', score: avgOf(athleteMetricsList.map(x => x.metrics.bestClean > 0 ? x.metrics.radarData.axes[2].score : 0), 0) || 20 },
    { key: 'snatch', label: 'Snatch (DLP)', raw: avgSnatch > 0 ? `${avgSnatch} kg` : 'N/R', score: avgOf(athleteMetricsList.map(x => x.metrics.bestSnatch > 0 ? x.metrics.radarData.axes[3].score : 0), 0) || 20 },
    { key: 'cmj', label: 'CMJ Promedio', raw: avgCMJ > 0 ? `${avgCMJ} cm` : 'N/R', score: avgOf(athleteMetricsList.map(x => x.metrics.avgCMJ > 0 ? x.metrics.radarData.axes[4].score : 0), 0) || 20 },
    { key: 'relStrength', label: 'Fuerza Relativa', raw: avgRelStrength > 0 ? `${avgRelStrength}x BW` : 'N/R', score: avgOf(athleteMetricsList.map(x => x.metrics.avgRelStrength > 0 ? x.metrics.radarData.axes[5].score : 0), 0) || 20 },
    { key: 'vbt', label: 'VBT Pico/Media', raw: peakVelocity > 0 ? `${peakVelocity}/${avgVelocity} m/s` : 'N/R', score: avgOf(athleteMetricsList.map(x => x.metrics.peakVelocity > 0 ? x.metrics.radarData.axes[6].score : 0), 0) || 20 }
  ];

  // Atletas que requieren evaluación (+14 días sin registros o nunca evaluados)
  const inactiveAthletes = athleteMetricsList
    .filter(x => x.metrics.daysSinceLastRecord === null || x.metrics.daysSinceLastRecord >= 14)
    .sort((a, b) => (b.metrics.daysSinceLastRecord ?? 999) - (a.metrics.daysSinceLastRecord ?? 999));

  return {
    athleteMetricsList,
    avgWeight,
    avgAge,
    avgBackSquat,
    avgFrontSquat,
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
    vbtZoneDistribution,
    teamRadarData: { axes: teamRadarAxes },
    inactiveAthletes
  };
};
