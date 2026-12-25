// src/utils/achievementsEngine.js
import { isSameExercise, calculateSayersPeakPower, calculateElasticityIndex } from './vbtAnalysis';
import { computeAthletePerformance } from './athleteMetrics';
import { parseLocalDate } from './dateUtils';

// Total máximo exacto: 7,050 XP (55 logros base) + 1,200 XP (5 logros de Maestría Total) = 8,250 XP.
// Retador (Challenger) requiere 8,250 XP => completar el 100% de todos los logros en todas las categorías.
export const RANK_TIERS = [
  {
    id: 'iron',
    name: 'Hierro',
    code: 'I',
    minXp: 0,
    color: '#94a3b8',
    border: '#64748b',
    gradient: 'linear-gradient(135deg, #475569, #1e293b)',
    tagline: 'Inicio en Plataforma'
  },
  {
    id: 'bronze',
    name: 'Bronce',
    code: 'II',
    minXp: 150,
    color: '#d97706',
    border: '#b45309',
    gradient: 'linear-gradient(135deg, #b45309, #78350f)',
    tagline: 'Primeros Pasos Sólidos'
  },
  {
    id: 'silver',
    name: 'Plata',
    code: 'III',
    minXp: 450,
    color: '#e2e8f0',
    border: '#94a3b8',
    gradient: 'linear-gradient(135deg, #94a3b8, #475569)',
    tagline: 'Atleta en Progreso'
  },
  {
    id: 'gold',
    name: 'Oro',
    code: 'IV',
    minXp: 900,
    color: '#fbbf24',
    border: '#f59e0b',
    gradient: 'linear-gradient(135deg, #f59e0b, #b45309)',
    tagline: 'Fuerza Competitiva'
  },
  {
    id: 'platinum',
    name: 'Platino',
    code: 'V',
    minXp: 1600,
    color: '#2dd4bf',
    border: '#14b8a6',
    gradient: 'linear-gradient(135deg, #0d9488, #115e59)',
    tagline: 'Rendimiento Avanzado'
  },
  {
    id: 'emerald',
    name: 'Esmeralda',
    code: 'VI',
    minXp: 2500,
    color: '#34d399',
    border: '#10b981',
    gradient: 'linear-gradient(135deg, #10b981, #047857)',
    tagline: 'Potencia Superior'
  },
  {
    id: 'diamond',
    name: 'Diamante',
    code: 'VII',
    minXp: 3600,
    color: '#38bdf8',
    border: '#0ea5e9',
    gradient: 'linear-gradient(135deg, #0284c7, #1d4ed8)',
    tagline: 'Élite Multipilar'
  },
  {
    id: 'master',
    name: 'Maestro',
    code: 'VIII',
    minXp: 4900,
    color: '#c084fc',
    border: '#a855f7',
    gradient: 'linear-gradient(135deg, #9333ea, #581c87)',
    tagline: 'Maestría Biomecánica'
  },
  {
    id: 'grandmaster',
    name: 'Gran Maestro',
    code: 'IX',
    minXp: 6500,
    color: '#f87171',
    border: '#ef4444',
    gradient: 'linear-gradient(135deg, #dc2626, #7f1d1d)',
    tagline: 'A un Paso de la Leyenda'
  },
  {
    id: 'challenger',
    name: 'Retador',
    code: 'X',
    minXp: 8250,
    color: '#fde047',
    border: '#38bdf8',
    gradient: 'linear-gradient(135deg, #f59e0b, #0ea5e9)',
    tagline: '100% Logros • Challenger Supremo'
  }
];

export const ACHIEVEMENT_CATEGORIES = [
  { id: 'all', label: 'Todos' },
  { id: 'fuerza', label: 'Fuerza' },
  { id: 'olimpicos', label: 'Olímpicos' },
  { id: 'potencia', label: 'Potencia & VBT' },
  { id: 'progresion', label: 'Progresión' },
  { id: 'constancia', label: 'Constancia' },
  { id: 'maestria', label: 'Maestría Total' }
];

const CORE_CATEGORY_IDS = ['fuerza', 'olimpicos', 'potencia', 'progresion', 'constancia'];

export const getRankForXp = (xp = 0) => {
  let currentIdx = 0;
  for (let i = 0; i < RANK_TIERS.length; i++) {
    if (xp >= RANK_TIERS[i].minXp) {
      currentIdx = i;
    }
  }
  const current = RANK_TIERS[currentIdx];
  const next = RANK_TIERS[currentIdx + 1] || null;
  const xpIntoTier = xp - current.minXp;
  const xpNeededForNext = next ? Math.max(1, next.minXp - current.minXp) : 1;
  const progressPct = next ? Math.min(100, Math.round((xpIntoTier / xpNeededForNext) * 100)) : 100;

  return {
    current,
    next,
    rankIndex: currentIdx,
    xp,
    xpToNext: next ? Math.max(0, next.minXp - xp) : 0,
    progressPct
  };
};

const normalizeExText = (name = '') =>
  String(name)
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();

const isReceivedCleanLift = (name = '') => {
  const s = normalizeExText(name);
  if (!s.includes('cargada') && !s.includes('clean')) return false;
  if (s.includes('tiron') || s.includes('pull')) return false;
  if (s.includes('arranque') || s.includes('snatch')) return false;
  return true;
};

const isReceivedSnatchLift = (name = '') => {
  const s = normalizeExText(name);
  if (!s.includes('arranque') && !s.includes('snatch')) return false;
  if (s.includes('tiron') || s.includes('pull')) return false;
  if (s.includes('sentadilla de arranque') || s.includes('overhead squat')) return false;
  return true;
};

const isReceivedJerkLift = (name = '') => {
  const s = normalizeExText(name);
  if (!s.includes('envion') && !s.includes('jerk')) return false;
  if (s.includes('tiron') || s.includes('pull')) return false;
  return true;
};

const getBestMatchingLoad = (rmRecords, powerRecords, athleteId, predicate) => {
  const fromRM = (rmRecords || [])
    .filter(r => r.userId === athleteId && predicate(r.exercise))
    .reduce((max, r) => Math.max(max, Number(r.weight) || 0), 0);
  const fromPwr = (powerRecords || [])
    .filter(p => p.userId === athleteId && predicate(p.exercise))
    .reduce((max, p) => Math.max(max, Number(p.load || p.weight) || 0), 0);
  return Math.max(fromRM, fromPwr);
};

const getStrict1RM = (rmRecords, athleteId, targetExercise) => {
  return (rmRecords || [])
    .filter(r => r.userId === athleteId && isSameExercise(r.exercise, targetExercise))
    .reduce((max, r) => Math.max(max, Number(r.weight) || 0), 0);
};

const getStrictCMJ = (powerRecords, athleteId) => {
  return (powerRecords || [])
    .filter(p => {
      if (p.userId !== athleteId) return false;
      const ex = (p.exercise || '').toLowerCase();
      if (ex.includes('horizontal') || ex.includes('cajón') || ex.includes('cajon') || ex.includes('box') || ex.includes('drop') || ex.includes('abalakov') || /\bsj\b/.test(ex) || ex.includes('squat jump')) {
        return false;
      }
      return ex.includes('cmj') || ex.includes('contramovimiento');
    })
    .reduce((max, p) => Math.max(max, Number(p.distance) || 0), 0);
};

const getStrictSJ = (powerRecords, athleteId) => {
  return (powerRecords || [])
    .filter(p => {
      if (p.userId !== athleteId) return false;
      const ex = (p.exercise || '').toLowerCase();
      if (ex.includes('cmj') || ex.includes('horizontal') || ex.includes('box') || ex.includes('cajon') || ex.includes('cajón')) {
        return false;
      }
      return /\bsj\b/.test(ex) || ex.includes('squat jump');
    })
    .reduce((max, p) => Math.max(max, Number(p.distance) || 0), 0);
};

const makeBadge = ({
  id,
  category,
  title,
  desc,
  tier = 'Bronce',
  xp = 100,
  current = 0,
  target = 1,
  unit = '',
  decimals = 0,
  customProgressText = null
}) => {
  const safeCurrent = Number.isFinite(current) ? current : 0;
  const safeTarget = target > 0 ? target : 1;
  const unlocked = safeCurrent >= safeTarget;
  const progressPct = Math.min(100, Math.max(0, Math.round((safeCurrent / safeTarget) * 100)));
  const fmt = (v) => (decimals > 0 ? Number(v).toFixed(decimals) : Math.round(v));
  const remaining = Math.max(0, safeTarget - safeCurrent);

  return {
    id,
    category,
    title,
    desc,
    tier,
    xp,
    unlocked,
    current: safeCurrent,
    target: safeTarget,
    unit,
    progressPct,
    progressText: customProgressText || `${fmt(safeCurrent)} / ${fmt(safeTarget)}${unit ? ` ${unit}` : ''}`,
    remainingText: unlocked
      ? 'Completado'
      : `Faltan ${fmt(remaining)}${unit ? ` ${unit}` : ''}`
  };
};

const computeWeeklyStreak = (athleteId, sessions = []) => {
  const weekSet = new Set();
  (sessions || []).forEach(s => {
    if (!Array.isArray(s.attendees) || !s.attendees.includes(athleteId)) return;
    const d = parseLocalDate(s.date, null);
    if (!d || d.getTime() === 0) return;
    const monday = new Date(d);
    const diff = (d.getDay() + 6) % 7;
    monday.setDate(d.getDate() - diff);
    monday.setHours(0, 0, 0, 0);
    weekSet.add(monday.getTime());
  });
  if (weekSet.size === 0) return 0;

  const today = new Date();
  const curMonday = new Date(today);
  curMonday.setDate(today.getDate() - ((today.getDay() + 6) % 7));
  curMonday.setHours(0, 0, 0, 0);

  const WEEK_MS = 7 * 24 * 60 * 60 * 1000;
  let probe = weekSet.has(curMonday.getTime()) ? curMonday.getTime() : curMonday.getTime() - WEEK_MS;
  let streak = 0;
  while (weekSet.has(probe)) {
    streak++;
    probe -= WEEK_MS;
  }
  return streak;
};

/**
 * Evalúa los 43 logros (8 por cada una de las 5 categorías + 3 de Maestría Total),
 * XP total y Rango LoL de un atleta ajustado por Rama IWF (M/F) y edad.
 */
export const computeAthleteAchievements = (athlete, rmRecords = [], powerRecords = [], sessions = []) => {
  if (!athlete) {
    return {
      badges: [],
      categoryStats: {},
      unlockedCount: 0,
      totalCount: 0,
      xp: 0,
      rank: getRankForXp(0),
      sex: 'M'
    };
  }

  const isFemale = String(athlete.sex || 'M').toUpperCase() === 'F';
  const bw = parseFloat(athlete.weight) || 0;
  const perf = computeAthletePerformance(athlete, rmRecords, powerRecords);
  const ageMult = perf?.ageInfo?.multiplier || 1.0;
  const streakWeeks = computeWeeklyStreak(athlete.id, sessions);

  const maxBackSquat = getStrict1RM(rmRecords, athlete.id, 'Sentadilla (Squat)');
  const maxFrontSquat = getStrict1RM(rmRecords, athlete.id, 'Sentadilla Anterior (Front Squat)');
  const maxBench = getStrict1RM(rmRecords, athlete.id, 'Press Banca (Bench Press)');
  const maxDeadlift = getStrict1RM(rmRecords, athlete.id, 'Peso Muerto (Deadlift)');
  const maxOHP = getStrict1RM(rmRecords, athlete.id, 'Press Militar (Overhead Press)');
  const maxHipThrust = getStrict1RM(rmRecords, athlete.id, 'Hip Thrust');
  // Derivados recibidos iguales o más exigentes (Power/Hang/Block/Muscle Clean, Snatch y Jerks); excluye Tirones (Pulls)
  const maxSnatch = getBestMatchingLoad(rmRecords, powerRecords, athlete.id, isReceivedSnatchLift);
  const maxClean = getBestMatchingLoad(rmRecords, powerRecords, athlete.id, isReceivedCleanLift);
  const maxJerk = getBestMatchingLoad(rmRecords, powerRecords, athlete.id, isReceivedJerkLift);
  const hasAnyOlympic = (maxSnatch > 0 || maxClean > 0 || maxJerk > 0) ? 1 : 0;
  const olympicTotal = (maxSnatch > 0 && (maxClean > 0 || maxJerk > 0)) ? (maxSnatch + Math.max(maxClean, maxJerk)) : 0;
  const big3Total = (maxBackSquat > 0 && maxBench > 0 && maxDeadlift > 0)
    ? (maxBackSquat + maxBench + maxDeadlift)
    : 0;

  // Fuerza relativa ajustada por Factor Etario oficial Meltzer-Faber (IWF Masters)
  const relSquat = bw > 0 ? (maxBackSquat / bw) * ageMult : 0;
  const relFrontSquat = bw > 0 ? (maxFrontSquat / bw) * ageMult : 0;
  const relBench = bw > 0 ? (maxBench / bw) * ageMult : 0;
  const relDeadlift = bw > 0 ? (maxDeadlift / bw) * ageMult : 0;
  const relOHP = bw > 0 ? (maxOHP / bw) * ageMult : 0;
  const relHipThrust = bw > 0 ? (maxHipThrust / bw) * ageMult : 0;
  const relBig3 = bw > 0 ? (big3Total / bw) * ageMult : 0;
  const relClean = bw > 0 ? (maxClean / bw) * ageMult : 0;
  const relSnatch = bw > 0 ? (maxSnatch / bw) * ageMult : 0;
  const relJerk = bw > 0 ? (maxJerk / bw) * ageMult : 0;
  const relOlympic = bw > 0 ? (olympicTotal / bw) * ageMult : 0;
  const frontBackRatio = maxBackSquat > 0 && maxFrontSquat > 0 ? (maxFrontSquat / maxBackSquat) * 100 : 0;

  const bestCMJ = Math.max(
    getStrictCMJ(powerRecords, athlete.id),
    (powerRecords || []).filter(p => p.userId === athlete.id).reduce((m, p) => Math.max(m, Number(p.cmjCm) || 0), 0)
  );
  const bestSJ = Math.max(
    getStrictSJ(powerRecords, athlete.id),
    (powerRecords || []).filter(p => p.userId === athlete.id).reduce((m, p) => Math.max(m, Number(p.sjCm) || 0), 0)
  );
  const bestAbalakov = (powerRecords || [])
    .filter(p => p.userId === athlete.id)
    .reduce((m, p) => {
      const ex = (p.exercise || '').toLowerCase();
      const val = Number(p.abalakovCm) || (ex.includes('abalakov') ? Number(p.distance) || 0 : 0);
      return Math.max(m, val);
    }, 0);
  const bestRSI = (powerRecords || [])
    .filter(p => p.userId === athlete.id)
    .reduce((m, p) => Math.max(m, Number(p.rsi) || 0), 0);
  const elasticity = calculateElasticityIndex(bestCMJ, bestSJ) || 0;
  const sayersWkg = bw > 0 && bestCMJ > 0 ? calculateSayersPeakPower(bestCMJ, bw) / bw : 0;
  const peakVel = perf.peakVelocity || 0;

  // Ajuste por Factor Etario (Meltzer-Faber / WMA-Runge) aplicado a saltos CMJ, Abalakov, potencia Sayers y VBT
  const adjCMJ = bestCMJ > 0 ? bestCMJ * ageMult : 0;
  const adjAbalakov = bestAbalakov > 0 ? bestAbalakov * ageMult : 0;
  const adjSayersWkg = sayersWkg > 0 ? sayersWkg * ageMult : 0;
  const adjPeakVel = peakVel > 0 ? peakVel * ageMult : 0;

  const athRMs = (rmRecords || []).filter(r => r.userId === athlete.id);
  const athPowers = (powerRecords || []).filter(p => p.userId === athlete.id);
  const totalRecordsCount = athRMs.length + athPowers.length;
  const uniqueExercisesCount = new Set(athRMs.map(r => normalizeExText(r.exercise)).filter(Boolean)).size;
  const uniqueOlympicCount = new Set(
    [...athRMs, ...athPowers]
      .map(r => normalizeExText(r.exercise))
      .filter(ex => ex && (ex.includes('arranque') || ex.includes('snatch') || ex.includes('cargada') || ex.includes('clean') || ex.includes('envion') || ex.includes('jerk') || ex.includes('tiron') || ex.includes('pull')))
  ).size;
  const dailyMaxCount = athRMs.filter(
    r => r.isDailyMaxRecord || /m[aá]ximo\s+diario|\bMD\b/i.test(String(r.notes || ''))
  ).length;
  const maxGainPct = (perf.progressions || []).reduce((m, p) => Math.max(m, Number(p.increasePct) || 0), 0);
  const overall8D = perf.overallScore || 0;

  const totalSessions = (sessions || []).filter(s => Array.isArray(s.attendees) && s.attendees.includes(athlete.id)).length;
  const weighInOk = !perf.weighInStatus?.needsMonthlyWeighIn && bw > 0 ? 1 : 0;

  // Umbrales calibrados por Rama IWF (Masculino / Femenino)
  const t = isFemale
    ? {
        sq0: 0.85, sq1: 1.25, sq2: 1.65,
        fs1: 1.0, fs2: 1.2,
        bp0: 0.5, bp1: 0.75,
        ohp1: 0.45, ht1: 1.4, big3: 3.0,
        dl1: 1.5, dl2: 2.0,
        cl1: 0.85, cl2: 1.1,
        sn1: 0.65, sn2: 0.85,
        jk1: 0.8,
        oly: 1.85,
        cmj0: 28, cmj1: 36, cmj2: 45, cmj3: 52, abk1: 40, rsi1: 1.5, wkg: 52
      }
    : {
        sq0: 1.0, sq1: 1.5, sq2: 2.0,
        fs1: 1.25, fs2: 1.5,
        bp0: 0.75, bp1: 1.0,
        ohp1: 0.65, ht1: 1.75, big3: 4.0,
        dl1: 1.85, dl2: 2.5,
        cl1: 1.0, cl2: 1.3,
        sn1: 0.75, sn2: 1.0,
        jk1: 1.0,
        oly: 2.2,
        cmj0: 35, cmj1: 44, cmj2: 52, cmj3: 60, abk1: 50, rsi1: 1.8, wkg: 60
      };

  const coreBadges = [
    // ==================== 1. FUERZA (8 logros = 1,030 XP) ====================
    makeBadge({
      id: 'sq_first', category: 'fuerza', tier: 'Bronce', xp: 50,
      title: 'Primera Sentadilla',
      desc: 'Registrar tu primer 1RM de Sentadilla Posterior',
      current: maxBackSquat > 0 ? 1 : 0, target: 1,
      customProgressText: maxBackSquat > 0 ? `${maxBackSquat} kg` : '0 / 1 test'
    }),
    makeBadge({
      id: 'sq_rel_0', category: 'fuerza', tier: 'Bronce', xp: 70,
      title: `Sentadilla ${t.sq0}x BW`,
      desc: `Sentadilla Posterior ≥ ${t.sq0}x tu peso corporal`,
      current: relSquat, target: t.sq0, unit: 'x BW', decimals: 2
    }),
    makeBadge({
      id: 'sq_rel_1', category: 'fuerza', tier: 'Plata', xp: 110,
      title: `Sentadilla ${t.sq1}x BW`,
      desc: `Sentadilla Posterior ≥ ${t.sq1}x tu peso corporal`,
      current: relSquat, target: t.sq1, unit: 'x BW', decimals: 2
    }),
    makeBadge({
      id: 'sq_rel_2', category: 'fuerza', tier: 'Élite', xp: 200,
      title: `Sentadilla Élite ${t.sq2}x BW`,
      desc: `Sentadilla Posterior ≥ ${t.sq2}x tu peso corporal`,
      current: relSquat, target: t.sq2, unit: 'x BW', decimals: 2
    }),
    makeBadge({
      id: 'bp_rel_0', category: 'fuerza', tier: 'Bronce', xp: 70,
      title: `Empuje Base ${t.bp0}x BW`,
      desc: `Press Banca ≥ ${t.bp0}x tu peso corporal`,
      current: relBench, target: t.bp0, unit: 'x BW', decimals: 2
    }),
    makeBadge({
      id: 'bp_rel_1', category: 'fuerza', tier: 'Oro', xp: 140,
      title: `Press Banca ${t.bp1}x BW`,
      desc: `Press Banca ≥ ${t.bp1}x tu peso corporal`,
      current: relBench, target: t.bp1, unit: 'x BW', decimals: 2
    }),
    makeBadge({
      id: 'dl_rel_1', category: 'fuerza', tier: 'Plata', xp: 130,
      title: `Peso Muerto ${t.dl1}x BW`,
      desc: `Peso Muerto ≥ ${t.dl1}x tu peso corporal`,
      current: relDeadlift, target: t.dl1, unit: 'x BW', decimals: 2
    }),
    makeBadge({
      id: 'dl_rel_2', category: 'fuerza', tier: 'Élite', xp: 260,
      title: `Peso Muerto Élite ${t.dl2}x BW`,
      desc: `Peso Muerto ≥ ${t.dl2}x tu peso corporal`,
      current: relDeadlift, target: t.dl2, unit: 'x BW', decimals: 2
    }),
    makeBadge({
      id: 'ohp_rel_1', category: 'fuerza', tier: 'Plata', xp: 110,
      title: `Press Militar ${t.ohp1}x BW`,
      desc: `Press Militar estricto ≥ ${t.ohp1}x tu peso corporal`,
      current: relOHP, target: t.ohp1, unit: 'x BW', decimals: 2
    }),
    makeBadge({
      id: 'ht_rel_1', category: 'fuerza', tier: 'Plata', xp: 100,
      title: `Motor de Cadera ${t.ht1}x BW`,
      desc: `Hip Thrust ≥ ${t.ht1}x tu peso corporal`,
      current: relHipThrust, target: t.ht1, unit: 'x BW', decimals: 2
    }),
    makeBadge({
      id: 'big3_total', category: 'fuerza', tier: 'Oro', xp: 150,
      title: `Club 3 Grandes (${t.big3}x BW)`,
      desc: `Suma Sentadilla + Press Banca + Peso Muerto ≥ ${t.big3}x BW`,
      current: relBig3, target: t.big3, unit: 'x BW', decimals: 2
    }),

    // ==================== 2. OLÍMPICOS & DLP (11 logros) ====================
    makeBadge({
      id: 'oly_first', category: 'olimpicos', tier: 'Bronce', xp: 50,
      title: 'Bautismo Olímpico',
      desc: 'Registrar tu primera marca en Arranque, Cargada o Envión',
      current: hasAnyOlympic, target: 1,
      customProgressText: hasAnyOlympic ? 'Registrado' : '0 / 1 marca'
    }),
    makeBadge({
      id: 'fs_rel_1', category: 'olimpicos', tier: 'Bronce', xp: 80,
      title: `Sentadilla Anterior ${t.fs1}x BW`,
      desc: `Sentadilla Anterior (Front Squat) ≥ ${t.fs1}x BW`,
      current: relFrontSquat, target: t.fs1, unit: 'x BW', decimals: 2
    }),
    makeBadge({
      id: 'clean_1', category: 'olimpicos', tier: 'Plata', xp: 120,
      title: `Cargada ${t.cl1}x BW`,
      desc: `Cargada (incluye Power/Hang/Muscle Clean) ≥ ${t.cl1}x BW (con factor etario)`,
      current: relClean, target: t.cl1, unit: 'x BW', decimals: 2
    }),
    makeBadge({
      id: 'clean_2', category: 'olimpicos', tier: 'Élite', xp: 210,
      title: `Cargada Élite ${t.cl2}x BW`,
      desc: `Cargada o derivados recibidos ≥ ${t.cl2}x BW (con factor etario)`,
      current: relClean, target: t.cl2, unit: 'x BW', decimals: 2
    }),
    makeBadge({
      id: 'snatch_1', category: 'olimpicos', tier: 'Oro', xp: 140,
      title: `Arranque ${t.sn1}x BW`,
      desc: `Arranque (incluye Power/Hang/Muscle Snatch) ≥ ${t.sn1}x BW (con factor etario)`,
      current: relSnatch, target: t.sn1, unit: 'x BW', decimals: 2
    }),
    makeBadge({
      id: 'snatch_2', category: 'olimpicos', tier: 'Élite', xp: 220,
      title: `Arranque Élite ${t.sn2}x BW`,
      desc: `Arranque o derivados recibidos ≥ ${t.sn2}x BW (con factor etario)`,
      current: relSnatch, target: t.sn2, unit: 'x BW', decimals: 2
    }),
    makeBadge({
      id: 'ratio_fs_bs', category: 'olimpicos', tier: 'Oro', xp: 110,
      title: 'Simetría Olímpica (85%)',
      desc: 'Sentadilla Anterior ≥ 85% de tu Sentadilla Posterior',
      current: frontBackRatio, target: 85, unit: '%', decimals: 0
    }),
    makeBadge({
      id: 'olympic_total', category: 'olimpicos', tier: 'Élite', xp: 180,
      title: `Total Olímpico ${t.oly}x BW`,
      desc: `Suma Arranque + Cargada/Envión ≥ ${t.oly}x BW`,
      current: relOlympic, target: t.oly, unit: 'x BW', decimals: 2
    }),
    makeBadge({
      id: 'jerk_1', category: 'olimpicos', tier: 'Plata', xp: 110,
      title: `Envión Seguro ${t.jk1}x BW`,
      desc: `Envión (Jerk / Push Jerk / Split Jerk) ≥ ${t.jk1}x BW`,
      current: relJerk, target: t.jk1, unit: 'x BW', decimals: 2
    }),
    makeBadge({
      id: 'fs_rel_2', category: 'olimpicos', tier: 'Oro', xp: 140,
      title: `Front Squat Avanzado ${t.fs2}x BW`,
      desc: `Sentadilla Anterior ≥ ${t.fs2}x tu peso corporal`,
      current: relFrontSquat, target: t.fs2, unit: 'x BW', decimals: 2
    }),
    makeBadge({
      id: 'oly_variety', category: 'olimpicos', tier: 'Plata', xp: 130,
      title: 'Especialista DLP (4)',
      desc: 'Registrar marcas en al menos 4 variantes distintas de levantamiento olímpico',
      current: uniqueOlympicCount, target: 4, unit: 'var.'
    }),

    // ==================== 3. POTENCIA, BOSCO & VBT (11 logros) ====================
    makeBadge({
      id: 'pwr_first', category: 'potencia', tier: 'Bronce', xp: 50,
      title: 'Primer Test de Potencia',
      desc: 'Registrar tu primer salto vertical o medición de velocidad VBT',
      current: athPowers.length > 0 ? 1 : 0, target: 1,
      customProgressText: athPowers.length > 0 ? `${athPowers.length} reg.` : '0 / 1 test'
    }),
    makeBadge({
      id: 'cmj_0', category: 'potencia', tier: 'Bronce', xp: 70,
      title: `Despegue CMJ (${t.cmj0} cm)`,
      desc: `Alcanzar ${t.cmj0} cm en salto vertical CMJ (con ajuste etario)`,
      current: adjCMJ, target: t.cmj0, unit: 'cm', decimals: 1
    }),
    makeBadge({
      id: 'cmj_1', category: 'potencia', tier: 'Plata', xp: 100,
      title: `Salto Atlético (${t.cmj1} cm)`,
      desc: `Alcanzar ${t.cmj1} cm en salto vertical CMJ (con ajuste etario)`,
      current: adjCMJ, target: t.cmj1, unit: 'cm', decimals: 1
    }),
    makeBadge({
      id: 'cmj_2', category: 'potencia', tier: 'Oro', xp: 150,
      title: `Salto Élite (${t.cmj2} cm)`,
      desc: `Alcanzar ${t.cmj2} cm en salto vertical CMJ (con ajuste etario)`,
      current: adjCMJ, target: t.cmj2, unit: 'cm', decimals: 1
    }),
    makeBadge({
      id: 'cmj_3', category: 'potencia', tier: 'Élite', xp: 220,
      title: `Vuelo Pro (${t.cmj3} cm)`,
      desc: `Alcanzar ${t.cmj3} cm en salto vertical CMJ (con ajuste etario)`,
      current: adjCMJ, target: t.cmj3, unit: 'cm', decimals: 1
    }),
    makeBadge({
      id: 'bosco_elastic', category: 'potencia', tier: 'Oro', xp: 130,
      title: 'Resorte Elástico (Bosco)',
      desc: 'Índice de Elasticidad CMJ vs SJ ≥ 15%',
      current: elasticity, target: 15, unit: '%', decimals: 1
    }),
    makeBadge({
      id: 'vbt_power', category: 'potencia', tier: 'Plata', xp: 110,
      title: 'Zona Potencia VBT',
      desc: 'Registrar ejecución medida ≥ 1.00 m/s (con ajuste etario)',
      current: adjPeakVel, target: 1.0, unit: 'm/s', decimals: 2
    }),
    makeBadge({
      id: 'vbt_ballistic', category: 'potencia', tier: 'Élite', xp: 180,
      title: `Turbina Balística (${t.wkg} W/kg)`,
      desc: `Velocidad pico ≥ 1.30 m/s o Potencia Sayers ≥ ${t.wkg} W/kg (con ajuste etario)`,
      current: adjPeakVel >= 1.3 ? t.wkg : adjSayersWkg,
      target: t.wkg,
      unit: 'W/kg',
      decimals: 1,
      customProgressText: adjPeakVel >= 1.3 ? `${adjPeakVel.toFixed(2)} m/s` : `${adjSayersWkg.toFixed(1)} / ${t.wkg} W/kg`
    }),
    makeBadge({
      id: 'abk_1', category: 'potencia', tier: 'Plata', xp: 110,
      title: `Despegue Abalakov (${t.abk1} cm)`,
      desc: `Alcanzar ${t.abk1} cm en salto Abalakov con impulso de brazos`,
      current: adjAbalakov, target: t.abk1, unit: 'cm', decimals: 1
    }),
    makeBadge({
      id: 'rsi_1', category: 'potencia', tier: 'Oro', xp: 150,
      title: `Reactividad Tobillo (RSI ${t.rsi1})`,
      desc: `Alcanzar índice RSI ≥ ${t.rsi1} en Drop Jump`,
      current: bestRSI, target: t.rsi1, unit: 'RSI', decimals: 2
    }),
    makeBadge({
      id: 'vbt_records_10', category: 'potencia', tier: 'Plata', xp: 110,
      title: 'Analista VBT (10)',
      desc: 'Acumular 10 mediciones de velocidad o saltos registradas',
      current: athPowers.length, target: 10, unit: 'med.'
    }),

    // ==================== 4. PROGRESIÓN & PRs (11 logros) ====================
    makeBadge({
      id: 'first_test', category: 'progresion', tier: 'Bronce', xp: 50,
      title: 'Primera Marca Oficial',
      desc: 'Registrar tu primer test de 1RM o Potencia',
      current: totalRecordsCount, target: 1, unit: 'test'
    }),
    makeBadge({
      id: 'tests_5', category: 'progresion', tier: 'Bronce', xp: 70,
      title: 'Evaluación Activa (5)',
      desc: 'Acumular 5 evaluaciones de 1RM o Potencia',
      current: totalRecordsCount, target: 5, unit: 'tests'
    }),
    makeBadge({
      id: 'tests_20', category: 'progresion', tier: 'Plata', xp: 110,
      title: 'Laboratorio de Datos (20)',
      desc: 'Acumular 20 evaluaciones registradas en tu historial',
      current: totalRecordsCount, target: 20, unit: 'tests'
    }),
    makeBadge({
      id: 'gain_5', category: 'progresion', tier: 'Bronce', xp: 80,
      title: 'Primer Impulso (+5%)',
      desc: 'Superar tu marca inicial en +5% en cualquier ejercicio',
      current: maxGainPct, target: 5, unit: '%', decimals: 1
    }),
    makeBadge({
      id: 'gain_10', category: 'progresion', tier: 'Plata', xp: 130,
      title: 'Evolución Real (+10%)',
      desc: 'Superar tu marca inicial en +10% en cualquier ejercicio',
      current: maxGainPct, target: 10, unit: '%', decimals: 1
    }),
    makeBadge({
      id: 'gain_20', category: 'progresion', tier: 'Oro', xp: 190,
      title: 'Salto de Nivel (+20%)',
      desc: 'Superar tu marca inicial en +20% en cualquier ejercicio',
      current: maxGainPct, target: 20, unit: '%', decimals: 1
    }),
    makeBadge({
      id: 'score_8d_55', category: 'progresion', tier: 'Plata', xp: 140,
      title: 'Atleta Balanceado 8D',
      desc: 'Alcanzar Índice Integral 8D ≥ 55 pts',
      current: overall8D, target: 55, unit: 'pts'
    }),
    makeBadge({
      id: 'score_8d_80', category: 'progresion', tier: 'Élite', xp: 260,
      title: 'Atleta Completo 8D Élite',
      desc: 'Alcanzar Índice Integral 8D ≥ 80 pts (con Factor Etario)',
      current: overall8D, target: 80, unit: 'pts'
    }),
    makeBadge({
      id: 'md_records_5', category: 'progresion', tier: 'Plata', xp: 100,
      title: 'Guerrero del MD (5)',
      desc: 'Registrar 5 Máximos Diarios (MD) en sesiones de entrenamiento',
      current: dailyMaxCount, target: 5, unit: 'MDs'
    }),
    makeBadge({
      id: 'ex_variety_8', category: 'progresion', tier: 'Plata', xp: 120,
      title: 'Atleta Versátil (8)',
      desc: 'Registrar 1RM en al menos 8 ejercicios diferentes',
      current: uniqueExercisesCount, target: 8, unit: 'ejerc.'
    }),
    makeBadge({
      id: 'gain_35', category: 'progresion', tier: 'Élite', xp: 160,
      title: 'Transformación Total (+35%)',
      desc: 'Superar tu marca inicial en +35% en cualquier ejercicio',
      current: maxGainPct, target: 35, unit: '%', decimals: 1
    }),

    // ==================== 5. CONSTANCIA & DISCIPLINA (11 logros) ====================
    makeBadge({
      id: 'sessions_1', category: 'constancia', tier: 'Bronce', xp: 50,
      title: 'Primera Sesión',
      desc: 'Asistir a tu primera sesión registrada en el club',
      current: totalSessions, target: 1, unit: 'ses.'
    }),
    makeBadge({
      id: 'weighin_month', category: 'constancia', tier: 'Bronce', xp: 60,
      title: 'Control Biométrico IWF',
      desc: 'Mantener tu pesaje corporal actualizado (<30 días)',
      current: weighInOk, target: 1, unit: '',
      customProgressText: weighInOk ? 'Al día' : 'Pendiente'
    }),
    makeBadge({
      id: 'sessions_10', category: 'constancia', tier: 'Plata', xp: 100,
      title: 'Hábito de Plataforma (10)',
      desc: 'Completar 10 sesiones registradas',
      current: totalSessions, target: 10, unit: 'ses.'
    }),
    makeBadge({
      id: 'sessions_25', category: 'constancia', tier: 'Oro', xp: 150,
      title: 'Veterano del Club (25)',
      desc: 'Completar 25 sesiones registradas',
      current: totalSessions, target: 25, unit: 'ses.'
    }),
    makeBadge({
      id: 'sessions_50', category: 'constancia', tier: 'Élite', xp: 220,
      title: 'Inquebrantable (50)',
      desc: 'Completar 50 sesiones registradas',
      current: totalSessions, target: 50, unit: 'ses.'
    }),
    makeBadge({
      id: 'streak_2', category: 'constancia', tier: 'Bronce', xp: 70,
      title: 'Encendido (2 Semanas)',
      desc: 'Entrenar 2 semanas consecutivas sin cortar',
      current: streakWeeks, target: 2, unit: 'sem.'
    }),
    makeBadge({
      id: 'streak_4', category: 'constancia', tier: 'Plata', xp: 120,
      title: 'Racha Imparable (4 Sem)',
      desc: 'Entrenar 4 semanas consecutivas sin cortar',
      current: streakWeeks, target: 4, unit: 'sem.'
    }),
    makeBadge({
      id: 'streak_12', category: 'constancia', tier: 'Élite', xp: 200,
      title: 'Disciplina de Acero (12 Sem)',
      desc: 'Entrenar 12 semanas consecutivas sin fallar',
      current: streakWeeks, target: 12, unit: 'sem.'
    }),
    makeBadge({
      id: 'sessions_5', category: 'constancia', tier: 'Bronce', xp: 70,
      title: 'Arranque Constante (5)',
      desc: 'Completar 5 sesiones registradas en el club',
      current: totalSessions, target: 5, unit: 'ses.'
    }),
    makeBadge({
      id: 'streak_8', category: 'constancia', tier: 'Oro', xp: 140,
      title: 'Máquina Constante (8 Sem)',
      desc: 'Entrenar 8 semanas consecutivas sin cortar',
      current: streakWeeks, target: 8, unit: 'sem.'
    }),
    makeBadge({
      id: 'sessions_100', category: 'constancia', tier: 'Élite', xp: 200,
      title: 'Centurión de Plataforma (100)',
      desc: 'Completar 100 sesiones registradas en tu historial',
      current: totalSessions, target: 100, unit: 'ses.'
    })
  ];

  // Estadísticas por categoría base para evaluar los logros de Maestría Total
  const categoryStats = {};
  CORE_CATEGORY_IDS.forEach(catId => {
    const list = coreBadges.filter(b => b.category === catId);
    const done = list.filter(b => b.unlocked).length;
    categoryStats[catId] = { unlocked: done, total: list.length };
  });

  const categoriesTouched = CORE_CATEGORY_IDS.filter(c => categoryStats[c].unlocked >= 1).length;
  const categoriesThree = CORE_CATEGORY_IDS.filter(c => categoryStats[c].unlocked >= 3).length;
  const categoriesMasteredHalf = CORE_CATEGORY_IDS.filter(c => categoryStats[c].unlocked >= 6).length;
  const categoriesEight = CORE_CATEGORY_IDS.filter(c => categoryStats[c].unlocked >= 8).length;
  const coreUnlockedCount = coreBadges.filter(b => b.unlocked).length;
  const coreTotalCount = coreBadges.length; // 55

  // ==================== 6. MAESTRÍA TOTAL (5 logros = 1,200 XP) ====================
  const masteryBadges = [
    makeBadge({
      id: 'meta_all_cats_1', category: 'maestria', tier: 'Plata', xp: 150,
      title: 'Atleta 5D (Todas las Categorías)',
      desc: 'Desbloquear al menos 1 logro en las 5 categorías (Fuerza, Olímpicos, Potencia, Progresión y Constancia)',
      current: categoriesTouched, target: CORE_CATEGORY_IDS.length, unit: 'cat.'
    }),
    makeBadge({
      id: 'meta_all_cats_3', category: 'maestria', tier: 'Plata', xp: 120,
      title: 'Equilibrio Atlético (3 en Todas)',
      desc: 'Completar al menos 3 logros en cada una de las 5 categorías',
      current: categoriesThree, target: CORE_CATEGORY_IDS.length, unit: 'cat.'
    }),
    makeBadge({
      id: 'meta_all_cats_half', category: 'maestria', tier: 'Oro', xp: 250,
      title: 'Dominio Integral (6 en Todas)',
      desc: 'Completar al menos 6 de 11 logros en cada una de las 5 categorías',
      current: categoriesMasteredHalf, target: CORE_CATEGORY_IDS.length, unit: 'cat.'
    }),
    makeBadge({
      id: 'meta_all_cats_8', category: 'maestria', tier: 'Oro', xp: 180,
      title: 'Élite en Todas (8 en Todas)',
      desc: 'Completar al menos 8 de 11 logros en cada una de las 5 categorías',
      current: categoriesEight, target: CORE_CATEGORY_IDS.length, unit: 'cat.'
    }),
    makeBadge({
      id: 'meta_all_100', category: 'maestria', tier: 'Élite', xp: 500,
      title: 'Corona Retador (100% Logros)',
      desc: 'Completar absolutamente todos los logros de todas las categorías para coronarte Challenger',
      current: coreUnlockedCount, target: coreTotalCount, unit: 'logros'
    })
  ];

  categoryStats.maestria = {
    unlocked: masteryBadges.filter(b => b.unlocked).length,
    total: masteryBadges.length
  };

  const badges = [...coreBadges, ...masteryBadges];
  const unlockedBadges = badges.filter(b => b.unlocked);
  const xp = unlockedBadges.reduce((sum, b) => sum + b.xp, 0);
  const rank = getRankForXp(xp);

  return {
    badges,
    categoryStats,
    unlockedCount: unlockedBadges.length,
    totalCount: badges.length,
    xp,
    rank,
    sex: isFemale ? 'F' : 'M',
    perf
  };
};

/**
 * Fanfarria sintética ultra-ligera con Web Audio API (100% offline, 0 KB en APK).
 * type: 'pr' | 'rankup' | 'achievement'
 */
export const playCelebrationSound = (type = 'pr') => {
  try {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const now = ctx.currentTime;

    const notes =
      type === 'rankup'
        ? [523.25, 659.25, 783.99, 1046.5, 1318.51]
        : [523.25, 659.25, 783.99, 1046.5];

    notes.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = idx === notes.length - 1 ? 'triangle' : 'sine';
      osc.frequency.setValueAtTime(freq, now + idx * 0.09);

      const start = now + idx * 0.09;
      const duration = idx === notes.length - 1 ? 0.55 : 0.2;

      gain.gain.setValueAtTime(0.001, start);
      gain.gain.exponentialRampToValueAtTime(0.18, start + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, start + duration);

      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(start);
      osc.stop(start + duration + 0.02);
    });

    setTimeout(() => {
      ctx.close().catch(() => {});
    }, 1500);
  } catch {
    // Silencioso si el navegador bloquea autoplay
  }
};
