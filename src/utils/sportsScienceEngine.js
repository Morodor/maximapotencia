/**
 * Motor de Ciencia del Deporte Aplicada (Vóleibol, Potencia y S&C)
 * - Detector Automático de Asimetrías Unilaterales (Bishop et al., 2018 / Impellizzeri)
 * - Diagnóstico de Transferencia Fuerza → Salto (Perfil F-V Aplicado)
 * - Semáforo Wellness, Tendón Rotuliano / Hombro de Ataque y ACWR (Gabbett, 2016)
 */

const normalizeStr = (s = '') =>
  String(s)
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();

const parseDateSafe = (d) => {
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
 * 1. DETECTOR AUTOMÁTICO DE ASIMETRÍAS UNILATERALES (IZQ vs DER)
 * Fórmula estándar: |Der - Izq| / max(Der, Izq) * 100
 * Umbrales científicos: < 10% Óptimo | 10-14.9% Precaución | >= 15% Alerta Riesgo Lesional / RTP
 */
const ASYMMETRY_PAIRS = [
  {
    id: 'cmj_unilateral',
    label: 'Salto CMJ Unilateral',
    unit: 'cm',
    metric: 'distance',
    matchRight: (ex) => ex.includes('cmj') && (ex.includes('derecha') || ex.includes('right')),
    matchLeft: (ex) => ex.includes('cmj') && (ex.includes('izquierda') || ex.includes('left'))
  },
  {
    id: 'horizontal_unilateral',
    label: 'Salto Horizontal Unilateral',
    unit: 'cm',
    metric: 'distance',
    matchRight: (ex) => ex.includes('horizontal') && (ex.includes('derecha') || ex.includes('right')),
    matchLeft: (ex) => ex.includes('horizontal') && (ex.includes('izquierda') || ex.includes('left'))
  },
  {
    id: 'rotational_medball',
    label: 'Lanzamiento Rotacional',
    unit: 'm/s',
    metric: 'velocity',
    matchRight: (ex) => ex.includes('rotacional') && (ex.includes('derecha') || ex.includes('right')),
    matchLeft: (ex) => ex.includes('rotacional') && (ex.includes('izquierda') || ex.includes('left'))
  }
];

export const computeUnilateralAsymmetries = (athleteId, powerRecords = []) => {
  const athPowers = (powerRecords || []).filter(p => p.userId === athleteId);
  const items = [];

  for (const pair of ASYMMETRY_PAIRS) {
    const getVal = (rec) => {
      if (pair.metric === 'velocity') return Number(rec.velocity) || Number(rec.distance) || 0;
      return Number(rec.distance) || 0;
    };

    const rightVals = athPowers
      .filter(p => pair.matchRight(normalizeStr(p.exercise)))
      .map(getVal)
      .filter(v => v > 0);
    const leftVals = athPowers
      .filter(p => pair.matchLeft(normalizeStr(p.exercise)))
      .map(getVal)
      .filter(v => v > 0);

    const bestRight = rightVals.length > 0 ? Math.max(...rightVals) : 0;
    const bestLeft = leftVals.length > 0 ? Math.max(...leftVals) : 0;

    if (bestRight > 0 && bestLeft > 0) {
      const maxVal = Math.max(bestRight, bestLeft);
      const diff = Math.abs(bestRight - bestLeft);
      const asymmetryPct = Math.round((diff / maxVal) * 1000) / 10;
      const dominantSide = bestRight > bestLeft ? 'Derecha' : bestLeft > bestRight ? 'Izquierda' : 'Simétrico';
      const weakSide = bestRight > bestLeft ? 'Izquierda' : bestLeft > bestRight ? 'Derecha' : 'Ninguno';

      let status = 'optimal'; // 'optimal' | 'caution' | 'risk'
      let statusLabel = 'Simétrico (<10%)';
      let recommendation = 'Balance bilateral óptimo para saltos y cambios de dirección.';
      if (asymmetryPct >= 15) {
        status = 'risk';
        statusLabel = 'Riesgo Lesional (≥15%)';
        recommendation = `Priorizar trabajo unilateral (Step Up, Búlgaras, saltos a 1 pierna) comenzando por pierna/lado ${weakSide}.`;
      } else if (asymmetryPct >= 10) {
        status = 'caution';
        statusLabel = 'Precaución (10–14.9%)';
        recommendation = `Monitorear y agregar +1 serie unilateral enfocada en lado ${weakSide}.`;
      }

      items.push({
        id: pair.id,
        label: pair.label,
        unit: pair.unit,
        bestRight: Math.round(bestRight * 10) / 10,
        bestLeft: Math.round(bestLeft * 10) / 10,
        asymmetryPct,
        dominantSide,
        weakSide,
        status,
        statusLabel,
        recommendation
      });
    }
  }

  const maxAsymmetryPct = items.length > 0 ? Math.max(...items.map(i => i.asymmetryPct)) : 0;
  const overallStatus = maxAsymmetryPct >= 15 ? 'risk' : maxAsymmetryPct >= 10 ? 'caution' : 'optimal';

  return {
    items,
    hasData: items.length > 0,
    maxAsymmetryPct,
    overallStatus
  };
};

/**
 * 2. DIAGNÓSTICO DE TRANSFERENCIA FUERZA → SALTO (PERFIL F-V APLICADO)
 * Cruza Sentadilla Relativa (x BW) + DLP Clean Relativo (x BW) + CMJ (cm)
 * Clasifica en: 'force_deficit' | 'velocity_deficit' | 'balanced' | 'insufficient_data'
 */
export const computeForceJumpTransferProfile = (perf, athlete = {}) => {
  if (!perf) return { status: 'insufficient_data', label: 'Sin datos suficientes' };
  const isFemale = String(athlete?.sex || 'M').toUpperCase() === 'F';
  const ageMult = perf.ageInfo?.multiplier || 1.0;

  const relSquat = (perf.relBackSquat || 0) * ageMult;
  const relClean = (perf.relClean || 0) * ageMult;
  const cmj = (perf.bestCMJ || perf.avgCMJ || 0) * ageMult;

  if (relSquat <= 0 || cmj <= 0) {
    return {
      status: 'insufficient_data',
      label: 'Faltan registros base',
      summary: 'Registra al menos un 1RM de Sentadilla Posterior y un Salto CMJ para calcular el perfil de transferencia Fuerza → Salto.',
      forceScore: 0,
      jumpScore: 0,
      dlpScore: 0,
      gapPct: 0,
      recommendations: []
    };
  }

  // Referencias atléticas de vóleibol / rendimiento deportivo (ajustadas por sexo)
  const targetSquat = isFemale ? 1.55 : 1.90;
  const targetCMJ = isFemale ? 42 : 52;
  const targetClean = isFemale ? 1.00 : 1.25;

  const forceScore = Math.min(120, Math.round((relSquat / targetSquat) * 100));
  const jumpScore = Math.min(120, Math.round((cmj / targetCMJ) * 100));
  const dlpScore = relClean > 0 ? Math.min(120, Math.round((relClean / targetClean) * 100)) : null;

  // Diferencia entre Fuerza Máxima y Capacidad de Salto
  const gap = forceScore - jumpScore;

  let status = 'balanced';
  let label = 'Perfil Equilibrado';
  let badgeColor = 'emerald';
  let summary = 'Excelente transferencia entre tu base de fuerza en sentadilla y tu altura de salto vertical.';
  let recommendations = [
    'Mantener bloque combinado: 1–2 estímulos de fuerza pesada (80–87%) + DLP rápido y pliometría reactiva.',
    'Ideal para fase competitiva / microciclo semanal de vóleibol.'
  ];

  if (gap <= -12) {
    status = 'force_deficit';
    label = 'Déficit de Fuerza Base';
    badgeColor = 'amber';
    summary = `Saltas muy bien para tu fuerza relativa actual (Salto ${jumpScore}% vs Fuerza ${forceScore}%). Subir tu base de Sentadilla disparará tu techo de salto.`;
    recommendations = [
      'Priorizar Ley de Hill (Fuerza Máxima): Sentadilla Posterior/Anterior y Step Up pesado (80–90% 1RM, 3–5 reps).',
      'Reducir volumen excesivo de saltos repetitivos mientras construyes fuerza estructural y tolerancia tendinosa.'
    ];
  } else if (gap >= 12) {
    status = 'velocity_deficit';
    label = 'Déficit de Velocidad / Transferencia';
    badgeColor = 'sky';
    summary = `Tienes sólida fuerza máxima (${forceScore}%), pero aún no la conviertes toda en altura de salto (${jumpScore}%).`;
    recommendations = [
      'Priorizar Derivados Olímpicos rápidos (Hang Power Clean, Jump Shrug) y balísticos (Jump Squat, Trap Bar Jump > 0.90 m/s).',
      'Incorporar Pliometría reactiva (Drop Jump, Pogo Jumps, Hurdle Hops) y contrastes PAP (Sentadilla + CMJ).'
    ];
  }

  return {
    status,
    label,
    badgeColor,
    summary,
    forceScore,
    jumpScore,
    dlpScore,
    gapPct: gap,
    relSquat: Math.round(relSquat * 100) / 100,
    relClean: Math.round(relClean * 100) / 100,
    adjCMJ: Math.round(cmj * 10) / 10,
    recommendations
  };
};

/**
 * 3. SEMÁFORO DE CARGA INTERNA (ACWR), WELLNESS DIARIO Y RODILLA/HOMBRO
 * ACWR = Carga Aguda (promedio diario últimos 7 días) / Carga Crónica (promedio diario últimos 28 días)
 */
export const computeWellnessAndACWR = (athleteId, wellnessLogs = []) => {
  const logs = (wellnessLogs || [])
    .filter(l => l.athleteId === athleteId)
    .map(l => ({ ...l, dateObj: parseDateSafe(l.date) }))
    .filter(l => l.dateObj.getTime() > 0)
    .sort((a, b) => b.dateObj - a.dateObj);

  if (logs.length === 0) {
    return {
      hasData: false,
      latest: null,
      readinessPct: null,
      readinessStatus: 'none',
      acwr: null,
      acwrStatus: 'none',
      acwrLabel: 'Sin datos ACWR',
      acuteLoad7d: 0,
      chronicWeeklyAvg: 0,
      patellarStatus: 'none',
      shoulderStatus: 'none',
      alerts: []
    };
  }

  const latest = logs[0];
  // Wellness score 1-5 por variable: sleep, fatigue, stress, doms, y opcionales mood e hydration
  const sleep = Number(latest.sleep) || 3;
  const fatigue = Number(latest.fatigue ?? latest.energy) || 3;
  const stress = Number(latest.stress) || 3;
  const doms = Number(latest.doms ?? latest.soreness) || 3;
  const hasMood = latest.mood !== undefined && latest.mood !== null && Number(latest.mood) > 0;
  const hasHydration = latest.hydration !== undefined && latest.hydration !== null && Number(latest.hydration) > 0;
  const mood = hasMood ? Number(latest.mood) : 0;
  const hydration = hasHydration ? Number(latest.hydration) : 0;
  const denom = (4 + (hasMood ? 1 : 0) + (hasHydration ? 1 : 0)) * 5;
  const readinessPct = Math.round(((sleep + fatigue + stress + doms + mood + hydration) / denom) * 100);
  const readinessStatus = readinessPct >= 75 ? 'green' : readinessPct >= 55 ? 'yellow' : 'red';

  // Molestias específicas de vóleibol (0-10: 0 sin dolor, 10 dolor severo)
  const patellar = Number(latest.patellarPain) || 0;
  const shoulder = Number(latest.shoulderPain) || 0;
  const patellarStatus = patellar >= 6 ? 'red' : patellar >= 3 ? 'yellow' : 'green';
  const shoulderStatus = shoulder >= 6 ? 'red' : shoulder >= 3 ? 'yellow' : 'green';

  // ACWR basado en sRPE * durationMin (Unidades Arbitrarias - AU)
  const now = new Date();
  const msDay = 1000 * 60 * 60 * 24;
  const acuteLogs = logs.filter(l => (now - l.dateObj) <= 7 * msDay && (now - l.dateObj) >= -msDay);
  const chronicLogs = logs.filter(l => (now - l.dateObj) <= 28 * msDay && (now - l.dateObj) >= -msDay);

  const calcAU = (l) => (Number(l.sRpe) || 0) * (Number(l.durationMin) || 0);
  const acuteLoad7d = acuteLogs.reduce((s, l) => s + calcAU(l), 0);
  const chronicLoad28d = chronicLogs.reduce((s, l) => s + calcAU(l), 0);

  // Historial real disponible (días entre la primera carga sRPE y hoy, tope 28).
  // Con menos de 28 días NO se divide por 4 semanas fijas (inflaría el ACWR hasta x4 en atletas nuevos).
  const loadLogs = chronicLogs.filter(l => calcAU(l) > 0);
  const oldestLoad = loadLogs.length > 0 ? Math.min(...loadLogs.map(l => l.dateObj.getTime())) : now.getTime();
  const historyDays = Math.min(28, Math.max(1, Math.ceil((now.getTime() - oldestLoad) / msDay) + 1));
  const chronicWeeks = Math.max(1, historyDays / 7);
  const chronicWeeklyAvg = Math.round(chronicLoad28d / chronicWeeks);
  const MIN_HISTORY_DAYS = 21;

  let acwr = null;
  let acwrStatus = 'none';
  let acwrLabel = 'Sin carga sRPE';
  if (chronicWeeklyAvg > 0 && acuteLoad7d > 0 && historyDays < MIN_HISTORY_DAYS) {
    acwrLabel = `Acumulando historial (${historyDays}/${MIN_HISTORY_DAYS} días)`;
  } else if (chronicWeeklyAvg > 0 && acuteLoad7d > 0) {
    acwr = Math.round((acuteLoad7d / chronicWeeklyAvg) * 100) / 100;
    if (acwr > 1.5) {
      acwrStatus = 'red';
      acwrLabel = 'Riesgo Alto (>1.50)';
    } else if (acwr > 1.3) {
      acwrStatus = 'yellow';
      acwrLabel = 'Precaución (1.31–1.50)';
    } else if (acwr >= 0.8) {
      acwrStatus = 'green';
      acwrLabel = 'Zona Óptima (0.80–1.30)';
    } else {
      acwrStatus = 'blue';
      acwrLabel = 'Subcarga (<0.80)';
    }
  }

  const alerts = [];
  if (patellar >= 6) alerts.push(`Tendón rotuliano en alerta (${patellar}/10): reducir saltos pliométricos y usar isométricos.`);
  else if (patellar >= 3) alerts.push(`Molestia rotuliana moderada (${patellar}/10): controlar volumen de impacto.`);

  if (shoulder >= 6) alerts.push(`Hombro de ataque en alerta (${shoulder}/10): restringir Press Overhead / Snatch pesado.`);
  else if (shoulder >= 3) alerts.push(`Molestia en hombro (${shoulder}/10): reforzar manguito rotador y monitorear golpeo.`);

  if (acwrStatus === 'red') alerts.push(`ACWR elevado (${acwr}): pico de carga semanal con riesgo de sobreentrenamiento.`);
  if (readinessStatus === 'red') alerts.push(`Wellness bajo (${readinessPct}%): priorizar recuperación y bajar intensidad.`);

  return {
    hasData: true,
    latest,
    totalLogs: logs.length,
    readinessPct,
    readinessStatus,
    acwr,
    acwrStatus,
    acwrLabel,
    acuteLoad7d,
    chronicWeeklyAvg,
    historyDays,
    patellar,
    shoulder,
    patellarStatus,
    shoulderStatus,
    alerts,
    recentLogs: logs.slice(0, 14)
  };
};

/**
 * Redondea un peso calculado al múltiplo de 2.5 kg más cercano (estándar barra olímpica)
 */
export const roundToPlate = (kg, step = 2.5) => {
  const n = Number(kg) || 0;
  if (n <= 0) return 0;
  return Math.max(step, Math.round(n / step) * step);
};
