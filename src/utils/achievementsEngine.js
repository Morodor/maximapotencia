// src/utils/achievementsEngine.js
import { isSameExercise, calculateSayersPeakPower, calculateElasticityIndex } from './vbtAnalysis';
import { computeAthletePerformance } from './athleteMetrics';
import { parseLocalDate } from './dateUtils';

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
    tagline: 'Base Técnica Sólida'
  },
  {
    id: 'silver',
    name: 'Plata',
    code: 'III',
    minXp: 350,
    color: '#e2e8f0',
    border: '#94a3b8',
    gradient: 'linear-gradient(135deg, #94a3b8, #475569)',
    tagline: 'Atleta Constante'
  },
  {
    id: 'gold',
    name: 'Oro',
    code: 'IV',
    minXp: 600,
    color: '#fbbf24',
    border: '#f59e0b',
    gradient: 'linear-gradient(135deg, #f59e0b, #b45309)',
    tagline: 'Fuerza Competitiva'
  },
  {
    id: 'platinum',
    name: 'Platino',
    code: 'V',
    minXp: 900,
    color: '#2dd4bf',
    border: '#14b8a6',
    gradient: 'linear-gradient(135deg, #0d9488, #115e59)',
    tagline: 'Rendimiento Avanzado'
  },
  {
    id: 'emerald',
    name: 'Esmeralda',
    code: 'VI',
    minXp: 1250,
    color: '#34d399',
    border: '#10b981',
    gradient: 'linear-gradient(135deg, #10b981, #047857)',
    tagline: 'Potencia Superior'
  },
  {
    id: 'diamond',
    name: 'Diamante',
    code: 'VII',
    minXp: 1650,
    color: '#38bdf8',
    border: '#0ea5e9',
    gradient: 'linear-gradient(135deg, #0284c7, #1d4ed8)',
    tagline: 'Élite Regional'
  },
  {
    id: 'master',
    name: 'Maestro',
    code: 'VIII',
    minXp: 2100,
    color: '#c084fc',
    border: '#a855f7',
    gradient: 'linear-gradient(135deg, #9333ea, #581c87)',
    tagline: 'Maestría Biomecánica'
  },
  {
    id: 'grandmaster',
    name: 'Gran Maestro',
    code: 'IX',
    minXp: 2600,
    color: '#f87171',
    border: '#ef4444',
    gradient: 'linear-gradient(135deg, #dc2626, #7f1d1d)',
    tagline: 'Alto Rendimiento Pro'
  },
  {
    id: 'challenger',
    name: 'Retador',
    code: 'X',
    minXp: 3100,
    color: '#fde047',
    border: '#38bdf8',
    gradient: 'linear-gradient(135deg, #f59e0b, #0ea5e9)',
    tagline: 'Challenger • Máxima Potencia'
  }
];

export const ACHIEVEMENT_CATEGORIES = [
  { id: 'all', label: 'Todos' },
  { id: 'fuerza', label: 'Fuerza' },
  { id: 'olimpicos', label: 'Olímpicos' },
  { id: 'potencia', label: 'Potencia & VBT' },
  { id: 'progresion', label: 'Progresión' },
  { id: 'constancia', label: 'Constancia' }
];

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
 * Evalúa los 26 logros, XP total y Rango LoL de un atleta ajustado por Rama IWF (M/F) y edad.
 */
export const computeAthleteAchievements = (athlete, rmRecords = [], powerRecords = [], sessions = []) => {
  if (!athlete) {
    return {
      badges: [],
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
  const streakWeeks = computeWeeklyStreak(athlete.id, sessions);

  const maxBackSquat = getStrict1RM(rmRecords, athlete.id, 'Sentadilla (Squat)');
  const maxFrontSquat = getStrict1RM(rmRecords, athlete.id, 'Sentadilla Anterior (Front Squat)');
  const maxBench = getStrict1RM(rmRecords, athlete.id, 'Press Banca (Bench Press)');
  const maxDeadlift = getStrict1RM(rmRecords, athlete.id, 'Peso Muerto (Deadlift)');
  const maxSnatch = Math.max(getStrict1RM(rmRecords, athlete.id, 'Arranque (Snatch)'), perf.bestSnatch || 0);
  const maxClean = Math.max(getStrict1RM(rmRecords, athlete.id, 'Cargada (Clean)'), perf.bestClean || 0);
  const maxJerk = getStrict1RM(rmRecords, athlete.id, 'Envión (Jerk)');
  const olympicTotal = (maxSnatch > 0 && (maxClean > 0 || maxJerk > 0)) ? (maxSnatch + Math.max(maxClean, maxJerk)) : 0;

  const relSquat = bw > 0 ? maxBackSquat / bw : 0;
  const relBench = bw > 0 ? maxBench / bw : 0;
  const relDeadlift = bw > 0 ? maxDeadlift / bw : 0;
  const relClean = bw > 0 ? maxClean / bw : 0;
  const relSnatch = bw > 0 ? maxSnatch / bw : 0;
  const relOlympic = bw > 0 ? olympicTotal / bw : 0;
  const frontBackRatio = maxBackSquat > 0 && maxFrontSquat > 0 ? (maxFrontSquat / maxBackSquat) * 100 : 0;

  const bestCMJ = getStrictCMJ(powerRecords, athlete.id);
  const bestSJ = getStrictSJ(powerRecords, athlete.id);
  const elasticity = calculateElasticityIndex(bestCMJ, bestSJ) || 0;
  const sayersWkg = bw > 0 && bestCMJ > 0 ? calculateSayersPeakPower(bestCMJ, bw) / bw : 0;
  const peakVel = perf.peakVelocity || 0;

  const athRMs = (rmRecords || []).filter(r => r.userId === athlete.id);
  const athPowers = (powerRecords || []).filter(p => p.userId === athlete.id);
  const totalRecordsCount = athRMs.length + athPowers.length;
  const maxGainPct = (perf.progressions || []).reduce((m, p) => Math.max(m, Number(p.increasePct) || 0), 0);
  const overall8D = perf.overallScore || 0;

  const totalSessions = (sessions || []).filter(s => Array.isArray(s.attendees) && s.attendees.includes(athlete.id)).length;
  const weighInOk = !perf.weighInStatus?.needsMonthlyWeighIn && bw > 0 ? 1 : 0;

  // Umbrales calibrados por Rama IWF (Masculino / Femenino)
  const t = isFemale
    ? {
        sq1: 1.25, sq2: 1.65,
        bp1: 0.75, dl1: 1.6, dl2: 2.0,
        cl1: 0.85, cl2: 1.1, sn1: 0.65, sn2: 0.85, oly: 1.85,
        cmj1: 35, cmj2: 45, cmj3: 52, wkg: 52
      }
    : {
        sq1: 1.5, sq2: 2.0,
        bp1: 1.0, dl1: 2.0, dl2: 2.5,
        cl1: 1.0, cl2: 1.3, sn1: 0.75, sn2: 1.0, oly: 2.2,
        cmj1: 42, cmj2: 52, cmj3: 60, wkg: 60
      };

  const badges = [
    // --- 1. FUERZA RELATIVA ---
    makeBadge({
      id: 'sq_rel_1', category: 'fuerza', tier: 'Plata', xp: 120,
      title: `Sentadilla ${t.sq1}x BW`,
      desc: `Sentadilla Posterior ≥ ${t.sq1}x tu peso corporal`,
      current: relSquat, target: t.sq1, unit: 'x BW', decimals: 2
    }),
    makeBadge({
      id: 'sq_rel_2', category: 'fuerza', tier: 'Élite', xp: 240,
      title: `Sentadilla ${t.sq2}x BW`,
      desc: `Sentadilla Posterior ≥ ${t.sq2}x tu peso corporal`,
      current: relSquat, target: t.sq2, unit: 'x BW', decimals: 2
    }),
    makeBadge({
      id: 'bp_rel_1', category: 'fuerza', tier: 'Oro', xp: 150,
      title: `Press Banca ${t.bp1}x BW`,
      desc: `Press Banca ≥ ${t.bp1}x tu peso corporal`,
      current: relBench, target: t.bp1, unit: 'x BW', decimals: 2
    }),
    makeBadge({
      id: 'dl_rel_1', category: 'fuerza', tier: 'Plata', xp: 140,
      title: `Peso Muerto ${t.dl1}x BW`,
      desc: `Peso Muerto ≥ ${t.dl1}x tu peso corporal`,
      current: relDeadlift, target: t.dl1, unit: 'x BW', decimals: 2
    }),
    makeBadge({
      id: 'dl_rel_2', category: 'fuerza', tier: 'Élite', xp: 240,
      title: `Peso Muerto ${t.dl2}x BW`,
      desc: `Peso Muerto ≥ ${t.dl2}x tu peso corporal`,
      current: relDeadlift, target: t.dl2, unit: 'x BW', decimals: 2
    }),

    // --- 2. HALTEROFILIA & DLP ---
    makeBadge({
      id: 'clean_1', category: 'olimpicos', tier: 'Plata', xp: 140,
      title: `Cargada ${t.cl1}x BW`,
      desc: `Cargada (Clean) ≥ ${t.cl1}x tu peso corporal`,
      current: relClean, target: t.cl1, unit: 'x BW', decimals: 2
    }),
    makeBadge({
      id: 'clean_2', category: 'olimpicos', tier: 'Élite', xp: 250,
      title: `Cargada ${t.cl2}x BW`,
      desc: `Cargada (Clean) ≥ ${t.cl2}x tu peso corporal`,
      current: relClean, target: t.cl2, unit: 'x BW', decimals: 2
    }),
    makeBadge({
      id: 'snatch_1', category: 'olimpicos', tier: 'Oro', xp: 160,
      title: `Arranque ${t.sn1}x BW`,
      desc: `Arranque (Snatch) ≥ ${t.sn1}x tu peso corporal`,
      current: relSnatch, target: t.sn1, unit: 'x BW', decimals: 2
    }),
    makeBadge({
      id: 'snatch_2', category: 'olimpicos', tier: 'Élite', xp: 260,
      title: `Arranque ${t.sn2}x BW`,
      desc: `Arranque (Snatch) ≥ ${t.sn2}x tu peso corporal`,
      current: relSnatch, target: t.sn2, unit: 'x BW', decimals: 2
    }),
    makeBadge({
      id: 'ratio_fs_bs', category: 'olimpicos', tier: 'Oro', xp: 150,
      title: 'Simetría Olímpica (85%)',
      desc: 'Sentadilla Anterior ≥ 85% de tu Sentadilla Posterior',
      current: frontBackRatio, target: 85, unit: '%', decimals: 0
    }),
    makeBadge({
      id: 'olympic_total', category: 'olimpicos', tier: 'Élite', xp: 240,
      title: `Total Olímpico ${t.oly}x BW`,
      desc: `Suma Arranque + Cargada/Envión ≥ ${t.oly}x BW`,
      current: relOlympic, target: t.oly, unit: 'x BW', decimals: 2
    }),

    // --- 3. POTENCIA, BOSCO & VBT ---
    makeBadge({
      id: 'cmj_1', category: 'potencia', tier: 'Bronce', xp: 90,
      title: `Salto CMJ (${t.cmj1} cm)`,
      desc: `Alcanzar ${t.cmj1} cm en salto vertical CMJ`,
      current: bestCMJ, target: t.cmj1, unit: 'cm', decimals: 1
    }),
    makeBadge({
      id: 'cmj_2', category: 'potencia', tier: 'Oro', xp: 160,
      title: `Salto Élite (${t.cmj2} cm)`,
      desc: `Alcanzar ${t.cmj2} cm en salto vertical CMJ`,
      current: bestCMJ, target: t.cmj2, unit: 'cm', decimals: 1
    }),
    makeBadge({
      id: 'cmj_3', category: 'potencia', tier: 'Élite', xp: 240,
      title: `Vuelo Pro (${t.cmj3} cm)`,
      desc: `Alcanzar ${t.cmj3} cm en salto vertical CMJ`,
      current: bestCMJ, target: t.cmj3, unit: 'cm', decimals: 1
    }),
    makeBadge({
      id: 'bosco_elastic', category: 'potencia', tier: 'Oro', xp: 150,
      title: 'Resorte Elástico (Bosco)',
      desc: 'Índice de Elasticidad CMJ vs SJ ≥ 15%',
      current: elasticity, target: 15, unit: '%', decimals: 1
    }),
    makeBadge({
      id: 'vbt_power', category: 'potencia', tier: 'Plata', xp: 120,
      title: 'Zona Potencia VBT',
      desc: 'Registrar ejecución medida ≥ 1.00 m/s',
      current: peakVel, target: 1.0, unit: 'm/s', decimals: 2
    }),
    makeBadge({
      id: 'vbt_ballistic', category: 'potencia', tier: 'Oro', xp: 180,
      title: 'Rayo Balístico VBT',
      desc: 'Registrar velocidad pico ≥ 1.30 m/s',
      current: peakVel, target: 1.3, unit: 'm/s', decimals: 2
    }),
    makeBadge({
      id: 'sayers_wkg', category: 'potencia', tier: 'Oro', xp: 160,
      title: `Turbina ${t.wkg} W/kg`,
      desc: `Potencia pico Sayers ≥ ${t.wkg} W/kg en CMJ`,
      current: sayersWkg, target: t.wkg, unit: 'W/kg', decimals: 1
    }),

    // --- 4. PROGRESIÓN & PRs ---
    makeBadge({
      id: 'first_test', category: 'progresion', tier: 'Bronce', xp: 80,
      title: 'Primera Marca Oficial',
      desc: 'Registrar tu primer test de 1RM o Potencia',
      current: totalRecordsCount, target: 1, unit: 'test'
    }),
    makeBadge({
      id: 'gain_10', category: 'progresion', tier: 'Plata', xp: 140,
      title: 'Evolución +10%',
      desc: 'Superar tu marca inicial en +10% en cualquier ejercicio',
      current: maxGainPct, target: 10, unit: '%', decimals: 1
    }),
    makeBadge({
      id: 'gain_20', category: 'progresion', tier: 'Oro', xp: 200,
      title: 'Salto de Nivel +20%',
      desc: 'Superar tu marca inicial en +20% en cualquier ejercicio',
      current: maxGainPct, target: 20, unit: '%', decimals: 1
    }),
    makeBadge({
      id: 'score_8d_75', category: 'progresion', tier: 'Élite', xp: 220,
      title: 'Atleta Completo 8D',
      desc: 'Alcanzar Índice Integral 8D ≥ 75 pts (con Factor Etario)',
      current: overall8D, target: 75, unit: 'pts'
    }),

    // --- 5. CONSTANCIA & DISCIPLINA ---
    makeBadge({
      id: 'sessions_10', category: 'constancia', tier: 'Bronce', xp: 100,
      title: 'Hábito de Plataforma',
      desc: 'Completar 10 sesiones registradas',
      current: totalSessions, target: 10, unit: 'ses.'
    }),
    makeBadge({
      id: 'sessions_30', category: 'constancia', tier: 'Oro', xp: 180,
      title: 'Veterano del Club',
      desc: 'Completar 30 sesiones registradas',
      current: totalSessions, target: 30, unit: 'ses.'
    }),
    makeBadge({
      id: 'streak_4', category: 'constancia', tier: 'Plata', xp: 130,
      title: 'Racha Imparable (4 sem)',
      desc: 'Entrenar 4 semanas consecutivas sin cortar',
      current: streakWeeks, target: 4, unit: 'sem.'
    }),
    makeBadge({
      id: 'weighin_month', category: 'constancia', tier: 'Bronce', xp: 60,
      title: 'Control Biométrico IWF',
      desc: 'Mantener pesaje corporal actualizado (<30 días)',
      current: weighInOk, target: 1, unit: '',
      customProgressText: weighInOk ? 'Al día' : 'Pendiente'
    })
  ];

  const unlockedBadges = badges.filter(b => b.unlocked);
  const xp = unlockedBadges.reduce((sum, b) => sum + b.xp, 0);
  const rank = getRankForXp(xp);

  return {
    badges,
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
        ? [523.25, 659.25, 783.99, 1046.5, 1318.51] // C5 E5 G5 C6 E6 (Ascenso épico)
        : [523.25, 659.25, 783.99, 1046.5]; // C5 E5 G5 C6 (Fanfarria PR)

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
