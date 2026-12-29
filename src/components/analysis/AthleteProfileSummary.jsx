// src/components/analysis/AthleteProfileSummary.jsx
import React, { useMemo, useState } from 'react';
import {
  Activity,
  Zap,
  ShieldAlert,
  TrendingUp,
  CheckCircle2,
  AlertTriangle,
  Flame,
  Download,
  Users,
  Target,
  Scale,
  Award,
  Compass
} from 'lucide-react';
import { parseLocalDate } from '../../utils/dateUtils';
import { computeAthletePerformance } from '../../utils/athleteMetrics';
import { computeUnilateralAsymmetries } from '../../utils/sportsScienceEngine';

const norm = (s = '') =>
  String(s || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();

function clamp(v, min = 0, max = 100) {
  return Math.max(min, Math.min(max, v));
}

function getBestLift(rmRecords, athleteId, matcher) {
  let best = 0;
  (rmRecords || []).forEach(r => {
    if (athleteId && r.userId !== athleteId) return;
    const ex = norm(r.exercise);
    if (!matcher(ex)) return;
    const w = Number(r.weight) || 0;
    if (w > best) best = w;
  });
  return best;
}

function computeAthleteRadarMetrics(athlete, rmRecords, powerRecords, wellnessLogs, sessions) {
  if (!athlete) return null;
  const bw = Number(athlete.weight) > 0 ? Number(athlete.weight) : 75;
  const perf = computeAthletePerformance(athlete, rmRecords, powerRecords);

  // 1. Mejores levantamientos clave
  const backSquat = getBestLift(
    rmRecords,
    athlete.id,
    ex =>
      (ex.includes('sentadilla') || ex.includes('squat')) &&
      !ex.includes('anterior') &&
      !ex.includes('front') &&
      !ex.includes('bulgara') &&
      !ex.includes('split') &&
      !ex.includes('overhead') &&
      !ex.includes('arranque') &&
      !ex.includes('salto') &&
      !ex.includes('jump')
  );
  const frontSquat = getBestLift(
    rmRecords,
    athlete.id,
    ex => (ex.includes('sentadilla') || ex.includes('squat')) && (ex.includes('anterior') || ex.includes('front'))
  );
  const deadlift = getBestLift(
    rmRecords,
    athlete.id,
    ex => ex.includes('peso muerto') || ex.includes('deadlift')
  );
  const snatch = getBestLift(
    rmRecords,
    athlete.id,
    ex => (ex.includes('arranque') || ex.includes('snatch')) && !ex.includes('tiron') && !ex.includes('pull') && !ex.includes('balance')
  );
  const clean = getBestLift(
    rmRecords,
    athlete.id,
    ex => (ex.includes('cargada') || ex.includes('clean')) && !ex.includes('tiron') && !ex.includes('pull')
  );
  const cleanJerk = getBestLift(
    rmRecords,
    athlete.id,
    ex => ex.includes('envion') || ex.includes('clean & jerk') || ex.includes('clean and jerk') || ex.includes('jerk')
  );
  const bestEnvion = Math.max(cleanJerk, clean);

  // 2. Saltos & VBT
  const athPwr = (powerRecords || []).filter(p => p.userId === athlete.id);
  const bestCmj = athPwr.reduce((m, p) => {
    const ex = norm(p.exercise);
    const isUni = ex.includes('derecha') || ex.includes('izquierda') || ex.includes('right') || ex.includes('left');
    if (isUni) return m;
    const v = Number(p.cmjCm) || (ex.includes('cmj') ? Number(p.distance) || 0 : 0);
    return Math.max(m, v);
  }, 0);
  const bestSj = athPwr.reduce((m, p) => {
    const ex = norm(p.exercise);
    const v = Number(p.sjCm) || (ex.includes('squat jump') || ex.includes('(sj)') ? Number(p.distance) || 0 : 0);
    return Math.max(m, v);
  }, 0);
  const bestRsi = athPwr.reduce((m, p) => Math.max(m, Number(p.rsi) || 0), 0);
  const bestDlpVp = athPwr.reduce((m, p) => {
    const ex = norm(p.exercise);
    if (/arranque|snatch|cargada|clean|envion|jerk/.test(ex)) {
      return Math.max(m, Number(p.peakVelocity) || Number(p.velocity) || 0);
    }
    return m;
  }, 0);

  const iePct = bestCmj > 0 && bestSj > 0 ? Math.round(((bestCmj - bestSj) / bestSj) * 1000) / 10 : null;
  const sayersWatts = bestCmj > 0 ? Math.max(0, Math.round(60.7 * bestCmj + 45.3 * bw - 2055)) : 0;
  const sayersRel = sayersWatts > 0 ? Math.round((sayersWatts / bw) * 10) / 10 : 0;

  // 3. Wellness & ACWR últimos 28 días
  const now = Date.now();
  const dayMs = 86400000;
  const athWellness = (wellnessLogs || [])
    .filter(w => w.athleteId === athlete.id || w.userId === athlete.id)
    .map(w => ({ ...w, _ts: parseLocalDate(w.date).getTime() }))
    .filter(w => w._ts > 0);

  const recent7dW = athWellness.filter(w => now - w._ts <= 7 * dayMs);
  const recent28dW = athWellness.filter(w => now - w._ts <= 28 * dayMs);

  const avgReadiness7d = recent7dW.length > 0
    ? Math.round(recent7dW.reduce((s, w) => s + (Number(w.readinessScore ?? w.readiness) || 0), 0) / recent7dW.length)
    : (recent28dW.length > 0
        ? Math.round(recent28dW.reduce((s, w) => s + (Number(w.readinessScore ?? w.readiness) || 0), 0) / recent28dW.length)
        : null);

  const load7d = recent7dW.reduce((s, w) => s + (Number(w.sessionLoadAU ?? w.loadAU) || ((Number(w.rpe) || 0) * (Number(w.durationMin) || 0))), 0);
  const load28d = recent28dW.reduce((s, w) => s + (Number(w.sessionLoadAU ?? w.loadAU) || ((Number(w.rpe) || 0) * (Number(w.durationMin) || 0))), 0);
  const acwr = load28d > 0 ? Math.round((load7d / (load28d / 4)) * 100) / 100 : null;

  // 4. Sesiones completadas últimos 30 días y PRs recientes (60 días)
  const athSessions30d = (sessions || []).filter(s => {
    const ts = parseLocalDate(s.date).getTime();
    if (!ts || now - ts > 30 * dayMs) return false;
    const assigned = Array.isArray(s.attendees) && s.attendees.includes(athlete.id);
    const doneByAth = s.completedBy && s.completedBy[athlete.id];
    return assigned || s.athleteId === athlete.id || Boolean(doneByAth);
  });
  const doneSessions30d = athSessions30d.filter(s =>
    s.completed || (s.completedBy && s.completedBy[athlete.id])
  ).length;
  const adherencePct = athSessions30d.length > 0
    ? Math.round((doneSessions30d / athSessions30d.length) * 100)
    : null;

  const athRms = (rmRecords || []).filter(r => r.userId === athlete.id);
  const recentRms60d = athRms.filter(r => {
    const ts = parseLocalDate(r.date).getTime();
    return ts > 0 && now - ts <= 60 * dayMs;
  });
  const lastRmTs = athRms.reduce((max, r) => Math.max(max, parseLocalDate(r.date).getTime() || 0), 0);
  const daysSinceLastRm = lastRmTs > 0 ? Math.floor((now - lastRmTs) / dayMs) : null;

  // 5. Puntuaciones Radar (0–100)
  const relSquat = backSquat > 0 ? backSquat / bw : 0;
  const relDeadlift = deadlift > 0 ? deadlift / bw : 0;
  const strengthScore = relSquat > 0 || relDeadlift > 0
    ? clamp(Math.round(Math.max(relSquat / 2.2, relDeadlift / 2.5) * 100), 15, 100)
    : 20;

  const relSnatch = snatch > 0 ? snatch / bw : 0;
  const relClean = bestEnvion > 0 ? bestEnvion / bw : 0;
  const dlpFromLoad = relSnatch > 0 || relClean > 0
    ? clamp(Math.round(Math.max(relSnatch / 1.35, relClean / 1.65) * 100), 15, 100)
    : 0;
  const dlpFromVel = bestDlpVp > 0 ? clamp(Math.round((bestDlpVp / 2.6) * 100), 20, 100) : 0;
  const dlpScore = Math.max(dlpFromLoad, dlpFromVel) || 20;

  const jumpScore = bestCmj > 0
    ? clamp(Math.round((bestCmj / 58) * 100), 20, 100)
    : 20;

  const reactFromIe = iePct != null
    ? clamp(Math.round(100 - Math.abs(iePct - 15) * 4), 25, 100)
    : 0;
  const reactFromRsi = bestRsi > 0 ? clamp(Math.round((bestRsi / 2.4) * 100), 25, 100) : 0;
  const reactivityScore = Math.max(reactFromIe, reactFromRsi) || (bestCmj > 0 ? Math.min(85, jumpScore - 5) : 20);

  const readinessPart = avgReadiness7d != null ? avgReadiness7d : 70;
  const adherencePart = adherencePct != null ? adherencePct : 70;
  const stateScore = clamp(Math.round(readinessPart * 0.6 + adherencePart * 0.4), 20, 100);

  const overallScore = Math.round(
    (strengthScore + dlpScore + jumpScore + reactivityScore + stateScore) / 5
  );

  // 6. Semáforo Fuerza <-> Velocidad (-100 = déficit fuerza, 0 = equilibrado, +100 = déficit velocidad)
  const fvBalance = clamp(Math.round((strengthScore - Math.max(jumpScore, dlpScore)) * 1.4), -100, 100);
  let fvProfile = {
    label: 'Perfil Equilibrado',
    tone: 'emerald',
    needlePct: 50,
    summary: 'Balance óptimo entre fuerza máxima base y capacidad explosiva/balística.',
    actions: [
      'Mantener 1 estímulo semanal de fuerza máxima (85–90% 1RM) y 1–2 de potencia DLP.',
      'Ideal para fase de conversión o pico competitivo.'
    ]
  };
  if (fvBalance <= -18) {
    fvProfile = {
      label: 'Déficit de Fuerza Base',
      tone: 'amber',
      needlePct: clamp(50 + fvBalance * 0.45, 8, 42),
      summary: 'Alta explosividad/elasticidad relativa, pero techo limitado por falta de fuerza máxima de tren inferior.',
      actions: [
        'Priorizar Sentadilla Posterior/Anterior en rango 80–90% 1RM (3–5 series × 2–4 reps).',
        'Mantener saltos reactivos en volumen bajo para no perder elasticidad.'
      ]
    };
  } else if (fvBalance >= 18) {
    fvProfile = {
      label: 'Déficit de Velocidad / Transferencia',
      tone: 'sky',
      needlePct: clamp(50 + fvBalance * 0.45, 58, 92),
      summary: 'Buena base de fuerza máxima, pero falta velocidad de contracción y transferencia al salto o levantamiento olímpico.',
      actions: [
        'Priorizar Derivados Olímpicos (Power Snatch / Hang Clean) al 65–75% buscando VP > 2.2 m/s.',
        'Sumar pliometría de contacto corto (Drop Jump < 200 ms) y saltos con carga ligera.'
      ]
    };
  }

  // 7. Ratios de Equilibrio Estructural
  const asym = computeUnilateralAsymmetries(athlete.id, powerRecords);
  const cmjAsym = asym.items.find(i => i.id === 'cmj_unilateral') || null;

  const ratios = [
    {
      id: 'front_back',
      label: 'Sentadilla Anterior / Posterior',
      value: backSquat > 0 && frontSquat > 0 ? Math.round((frontSquat / backSquat) * 100) : null,
      unit: '%',
      optMin: 80,
      optMax: 85,
      scaleMax: 110,
      detail: backSquat > 0 && frontSquat > 0 ? `${frontSquat} kg / ${backSquat} kg` : 'Registra Sent. Anterior y Posterior',
      lowHint: 'Reforzar cuádriceps, core anterior y postura vertical en recepción.',
      highHint: 'Excelente fuerza anterior; evaluar margen de mejora en cadena posterior.'
    },
    {
      id: 'snatch_cj',
      label: 'Arranque / Envión',
      value: bestEnvion > 0 && snatch > 0 ? Math.round((snatch / bestEnvion) * 100) : null,
      unit: '%',
      optMin: 78,
      optMax: 82,
      scaleMax: 105,
      detail: bestEnvion > 0 && snatch > 0 ? `${snatch} kg / ${bestEnvion} kg` : 'Registra Arranque y Envión/Cargada',
      lowHint: 'El Arranque está retrasado: trabajar técnica, movilidad overhead y velocidad de 2do tirón.',
      highHint: 'Gran eficiencia en Arranque; oportunidad de subir fuerza en Cargada y Jerk.'
    },
    {
      id: 'clean_squat',
      label: 'Cargada / Sentadilla Posterior',
      value: backSquat > 0 && bestEnvion > 0 ? Math.round((bestEnvion / backSquat) * 100) : null,
      unit: '%',
      optMin: 70,
      optMax: 78,
      scaleMax: 100,
      detail: backSquat > 0 && bestEnvion > 0 ? `${bestEnvion} kg / ${backSquat} kg` : 'Registra Cargada y Sent. Posterior',
      lowHint: 'Tienes fuerza sobrante en piernas: enfocar técnica de tirón y velocidad de entrada.',
      highHint: 'Alta eficiencia técnica (>78%): subir fuerza máxima de Sentadilla destrabará nuevos PRs.'
    },
    {
      id: 'cmj_sj_ie',
      label: 'Índice Elástico (CMJ vs SJ)',
      value: iePct,
      unit: '%',
      optMin: 10,
      optMax: 20,
      scaleMax: 35,
      detail: iePct != null ? `CMJ ${bestCmj} cm · SJ ${bestSj} cm` : 'Registra un CMJ y un Squat Jump (SJ)',
      lowHint: 'Bajo aprovechamiento elástico: incorporar Drop Jumps y saltos reactivos.',
      highHint: 'Muy elástico (>20%): sumar fuerza concéntrica pura (Squat Jump / Sentadilla con pausa).'
    },
    {
      id: 'asym_uni',
      label: 'Asimetría Unilateral (Der vs Izq)',
      value: cmjAsym ? cmjAsym.asymmetryPct : null,
      unit: '%',
      optMin: 0,
      optMax: 10,
      scaleMax: 25,
      invertOptimal: true,
      detail: cmjAsym ? `Der ${cmjAsym.bestRight} cm · Izq ${cmjAsym.bestLeft} cm` : 'Mide CMJ Pierna Derecha e Izquierda en Jump Tracker',
      lowHint: 'Excelente simetría bilateral (<10%).',
      highHint: cmjAsym ? `Desbalance ≥10% (lado débil: ${cmjAsym.weakSide}): priorizar trabajo unilateral.` : ''
    }
  ];

  // 8. Detector de Estado Actual (Pico de Forma / En Progreso / Meseta / Alerta Sobrecarga)
  let statusBanner = {
    type: 'progress',
    title: 'Progresión Estable',
    badge: 'Zona Verde',
    desc: 'Buen ritmo de entrenamiento y datos consistentes. Sigue registrando tus sesiones y VBT.',
    tone: 'sky'
  };

  if ((acwr != null && acwr >= 1.5 && (avgReadiness7d == null || avgReadiness7d < 65)) || (avgReadiness7d != null && avgReadiness7d < 55)) {
    statusBanner = {
      type: 'overload',
      title: 'Alerta de Sobrecarga / Fatiga Acumulada',
      badge: 'Revisar Carga',
      desc: `ACWR ${acwr ?? '--'} y Readiness ${avgReadiness7d ?? '--'}%. Recomendado reducir volumen 25–35% o programar descarga técnica.`,
      tone: 'red'
    };
  } else if (recentRms60d.length >= 2 && (avgReadiness7d == null || avgReadiness7d >= 75) && (acwr == null || (acwr >= 0.8 && acwr <= 1.35))) {
    statusBanner = {
      type: 'peak',
      title: 'En Pico de Forma / Racha Positiva',
      badge: 'Óptimo',
      desc: `${recentRms60d.length} marcas registradas en los últimos 60 días con Readiness alto (${avgReadiness7d ?? 'OK'}%). Ventana ideal para buscar PRs.`,
      tone: 'emerald'
    };
  } else if (daysSinceLastRm != null && daysSinceLastRm > 60) {
    statusBanner = {
      type: 'plateau',
      title: 'Meseta o Sin Evaluaciones Recientes',
      badge: `${daysSinceLastRm}d sin 1RM`,
      desc: 'Han pasado más de 60 días desde el último registro de 1RM/MD. Conviene evaluar velocidad (VBT) o un Máximo Diario para recalibrar cargas.',
      tone: 'amber'
    };
  }

  return {
    bw,
    perf,
    overallScore,
    axes: [
      { key: 'strength', label: 'Fuerza Máx.', score: strengthScore, sub: relSquat > 0 ? `${relSquat.toFixed(2)}×BW` : '--' },
      { key: 'dlp', label: 'Potencia DLP', score: dlpScore, sub: bestDlpVp > 0 ? `VP ${bestDlpVp} m/s` : (snatch > 0 ? `${snatch} kg` : '--') },
      { key: 'jump', label: 'Salto Vertical', score: jumpScore, sub: bestCmj > 0 ? `${bestCmj} cm` : '--' },
      { key: 'reactivity', label: 'Reactividad', score: reactivityScore, sub: bestRsi > 0 ? `RSI ${bestRsi}` : (iePct != null ? `IE ${iePct}%` : '--') },
      { key: 'state', label: 'Readiness', score: stateScore, sub: avgReadiness7d != null ? `${avgReadiness7d}%` : '--' }
    ],
    lifts: { backSquat, frontSquat, deadlift, snatch, clean, bestEnvion, bestCmj, bestSj, sayersWatts, sayersRel, bestRsi, iePct },
    acwr,
    avgReadiness7d,
    adherencePct,
    fvProfile,
    ratios,
    statusBanner
  };
}

export const AthleteProfileSummary = ({
  athlete,
  athletes = [],
  rmRecords = [],
  powerRecords = [],
  wellnessLogs = [],
  sessions = []
}) => {
  const [compareWithTeam, setCompareWithTeam] = useState(true);
  const [exporting, setExporting] = useState(false);

  const profile = useMemo(
    () => computeAthleteRadarMetrics(athlete, rmRecords, powerRecords, wellnessLogs, sessions),
    [athlete, rmRecords, powerRecords, wellnessLogs, sessions]
  );

  // Promedio del equipo para superponer en el Radar
  const teamAvgAxes = useMemo(() => {
    if (!athletes || athletes.length < 2) return null;
    const all = athletes
      .map(a => computeAthleteRadarMetrics(a, rmRecords, powerRecords, wellnessLogs, sessions))
      .filter(Boolean);
    if (all.length === 0) return null;
    return [0, 1, 2, 3, 4].map(idx =>
      Math.round(all.reduce((s, p) => s + (p.axes[idx]?.score || 0), 0) / all.length)
    );
  }, [athletes, rmRecords, powerRecords, wellnessLogs, sessions]);

  if (!athlete || !profile) {
    return (
      <div className="bg-slate-900 border border-slate-800 rounded-2xl p-8 text-center text-xs text-slate-400">
        Selecciona un atleta arriba para ver su Radiografía Biométrica completa.
      </div>
    );
  }

  // Coordenadas SVG del Radar (5 ejes)
  const cx = 150;
  const cy = 148;
  const maxR = 102;
  const angleFor = (i) => (-Math.PI / 2) + (i * 2 * Math.PI) / 5;
  const pointFor = (i, pct) => {
    const r = (Math.max(5, Math.min(100, pct)) / 100) * maxR;
    const a = angleFor(i);
    return [cx + Math.cos(a) * r, cy + Math.sin(a) * r];
  };
  const polygonStr = (scores) => scores.map((sc, i) => pointFor(i, sc).join(',')).join(' ');

  // Exportar Ficha Científica PNG HD para WhatsApp
  const handleDownloadCard = () => {
    setExporting(true);
    try {
      const canvas = document.createElement('canvas');
      canvas.width = 1080;
      canvas.height = 1350;
      const ctx = canvas.getContext('2d');

      // Fondo degradado oscuro
      const bg = ctx.createLinearGradient(0, 0, 1080, 1350);
      bg.addColorStop(0, '#020617');
      bg.addColorStop(0.5, '#0f172a');
      bg.addColorStop(1, '#020617');
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, 1080, 1350);

      // Borde superior rojo
      ctx.fillStyle = '#dc2626';
      ctx.fillRect(0, 0, 1080, 10);

      // Cabecera
      ctx.fillStyle = '#f87171';
      ctx.font = 'bold 22px sans-serif';
      ctx.fillText('MÁXIMA POTENCIA · FICHA CIENTÍFICA DEL ATLETA', 60, 74);

      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 52px sans-serif';
      ctx.fillText(athlete.name || 'Atleta', 60, 138);

      ctx.fillStyle = '#94a3b8';
      ctx.font = '24px sans-serif';
      ctx.fillText(
        `Peso: ${profile.bw} kg  ·  Índice Global: ${profile.overallScore}/100  ·  ${new Date().toLocaleDateString('es-ES')}`,
        60,
        180
      );

      // Estado actual pill
      ctx.fillStyle = profile.statusBanner.tone === 'emerald' ? '#064e3b' : profile.statusBanner.tone === 'red' ? '#7f1d1d' : '#1e293b';
      ctx.beginPath();
      ctx.roundRect(60, 210, 960, 92, 18);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 26px sans-serif';
      ctx.fillText(`${profile.statusBanner.title} (${profile.statusBanner.badge})`, 88, 250);
      ctx.fillStyle = '#cbd5e1';
      ctx.font = '20px sans-serif';
      ctx.fillText(profile.statusBanner.desc.slice(0, 95), 88, 284);

      // Radar en el centro-izquierda
      const rCx = 310;
      const rCy = 540;
      const rMax = 160;
      [25, 50, 75, 100].forEach(lvl => {
        ctx.strokeStyle = 'rgba(148, 163, 184, 0.22)';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        for (let i = 0; i < 5; i++) {
          const a = angleFor(i);
          const x = rCx + Math.cos(a) * (rMax * (lvl / 100));
          const y = rCy + Math.sin(a) * (rMax * (lvl / 100));
          if (i === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.closePath();
        ctx.stroke();
      });

      // Polígono del atleta
      ctx.fillStyle = 'rgba(239, 68, 68, 0.30)';
      ctx.strokeStyle = '#ef4444';
      ctx.lineWidth = 4;
      ctx.beginPath();
      profile.axes.forEach((ax, i) => {
        const a = angleFor(i);
        const x = rCx + Math.cos(a) * (rMax * (ax.score / 100));
        const y = rCy + Math.sin(a) * (rMax * (ax.score / 100));
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      });
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Etiquetas Radar
      ctx.textAlign = 'center';
      profile.axes.forEach((ax, i) => {
        const a = angleFor(i);
        const lx = rCx + Math.cos(a) * (rMax + 34);
        const ly = rCy + Math.sin(a) * (rMax + 34);
        ctx.fillStyle = '#e2e8f0';
        ctx.font = 'bold 19px sans-serif';
        ctx.fillText(`${ax.label} (${ax.score})`, lx, ly);
      });
      ctx.textAlign = 'left';

      // Columna derecha: Prioridad F-V y Marcas Clave
      ctx.fillStyle = '#0f172a';
      ctx.strokeStyle = '#334155';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.roundRect(560, 345, 460, 385, 20);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#38bdf8';
      ctx.font = 'bold 20px sans-serif';
      ctx.fillText('PRIORIDAD DEL MESOCICLO', 590, 390);
      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 30px sans-serif';
      ctx.fillText(profile.fvProfile.label, 590, 430);

      ctx.fillStyle = '#cbd5e1';
      ctx.font = '20px sans-serif';
      const marks = [
        `Sentadilla: ${profile.lifts.backSquat ? `${profile.lifts.backSquat} kg` : '--'}`,
        `Arranque: ${profile.lifts.snatch ? `${profile.lifts.snatch} kg` : '--'}`,
        `Envión / Clean: ${profile.lifts.bestEnvion ? `${profile.lifts.bestEnvion} kg` : '--'}`,
        `Salto CMJ: ${profile.lifts.bestCmj ? `${profile.lifts.bestCmj} cm (${profile.lifts.sayersWatts} W)` : '--'}`,
        `Readiness 7d: ${profile.avgReadiness7d != null ? `${profile.avgReadiness7d}%` : '--'}`
      ];
      marks.forEach((m, idx) => {
        ctx.fillText(`• ${m}`, 590, 485 + idx * 42);
      });

      // Ratios estructurales abajo
      ctx.fillStyle = '#f59e0b';
      ctx.font = 'bold 22px sans-serif';
      ctx.fillText('RATIOS DE EQUILIBRIO ESTRUCTURAL', 60, 800);

      profile.ratios.forEach((r, idx) => {
        const y = 845 + idx * 82;
        ctx.fillStyle = '#1e293b';
        ctx.beginPath();
        ctx.roundRect(60, y, 960, 66, 14);
        ctx.fill();

        ctx.fillStyle = '#ffffff';
        ctx.font = 'bold 22px sans-serif';
        ctx.fillText(r.label, 86, y + 32);

        ctx.fillStyle = '#94a3b8';
        ctx.font = '18px sans-serif';
        ctx.fillText(`Óptimo: ${r.invertOptimal ? `< ${r.optMax}%` : `${r.optMin}–${r.optMax}%`}  ·  ${r.detail}`, 86, y + 54);

        ctx.textAlign = 'right';
        ctx.fillStyle = r.value != null ? '#34d399' : '#64748b';
        ctx.font = 'bold 30px monospace';
        ctx.fillText(r.value != null ? `${r.value}${r.unit}` : '--', 990, y + 43);
        ctx.textAlign = 'left';
      });

      // Pie
      ctx.fillStyle = '#64748b';
      ctx.font = '18px sans-serif';
      ctx.fillText('Generado con Máxima Potencia · Ciencia del Entrenamiento y VBT', 60, 1305);

      const url = canvas.toDataURL('image/png');
      const a = document.createElement('a');
      a.href = url;
      a.download = `Ficha_${String(athlete.name || 'Atleta').replace(/\s+/g, '_')}.png`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
    } finally {
      setExporting(false);
    }
  };

  const bannerToneClasses =
    profile.statusBanner.tone === 'emerald'
      ? 'bg-emerald-950/35 border-emerald-500/45 text-emerald-200'
      : profile.statusBanner.tone === 'red'
      ? 'bg-red-950/35 border-red-500/45 text-red-200'
      : profile.statusBanner.tone === 'amber'
      ? 'bg-amber-950/35 border-amber-500/45 text-amber-200'
      : 'bg-sky-950/35 border-sky-500/45 text-sky-200';

  return (
    <div className="space-y-6">
      {/* 1. Banner de Estado Actual + Botón Descargar Ficha PNG */}
      <div className={`p-4 sm:p-5 rounded-2xl border flex flex-col sm:flex-row sm:items-center justify-between gap-4 ${bannerToneClasses}`}>
        <div className="flex items-start gap-3">
          <div className="p-2.5 rounded-xl bg-slate-950/60 border border-white/10 shrink-0">
            {profile.statusBanner.type === 'overload' ? (
              <ShieldAlert className="w-5 h-5 text-red-400" />
            ) : profile.statusBanner.type === 'peak' ? (
              <Flame className="w-5 h-5 text-emerald-400" />
            ) : profile.statusBanner.type === 'plateau' ? (
              <AlertTriangle className="w-5 h-5 text-amber-400" />
            ) : (
              <CheckCircle2 className="w-5 h-5 text-sky-400" />
            )}
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h4 className="text-sm sm:text-base font-black text-white">{profile.statusBanner.title}</h4>
              <span className="px-2 py-0.5 rounded-full text-[10px] font-black uppercase bg-slate-950/70 border border-white/15">
                {profile.statusBanner.badge}
              </span>
            </div>
            <p className="text-xs opacity-90 mt-1 leading-relaxed">{profile.statusBanner.desc}</p>
          </div>
        </div>

        <button
          type="button"
          disabled={exporting}
          onClick={handleDownloadCard}
          className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-white hover:bg-slate-100 text-slate-950 text-xs font-black shadow-lg shrink-0 transition-all"
        >
          <Download className="w-4 h-4" />
          <span>{exporting ? 'Generando...' : 'Descargar Ficha PNG'}</span>
        </button>
      </div>

      {/* 2. Radar Biométrico + Semáforo Fuerza-Velocidad */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Radar Biométrico (5 columnas) */}
        <div className="lg:col-span-5 bg-slate-900 border border-slate-800 rounded-2xl p-5 flex flex-col justify-between space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h4 className="text-sm font-black text-white flex items-center gap-2">
                <Compass className="w-4 h-4 text-red-400" />
                <span>Radar Biométrico</span>
              </h4>
              <p className="text-[11px] text-slate-400">
                Índice Global: <strong className="text-white font-mono">{profile.overallScore}/100</strong>
              </p>
            </div>
            {teamAvgAxes && (
              <button
                type="button"
                onClick={() => setCompareWithTeam(prev => !prev)}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[10px] font-bold border transition-colors ${
                  compareWithTeam
                    ? 'bg-sky-600/20 border-sky-500/40 text-sky-300'
                    : 'bg-slate-950 border-slate-800 text-slate-400 hover:text-white'
                }`}
              >
                <Users className="w-3 h-3" />
                <span>{compareWithTeam ? 'vs. Equipo ON' : 'vs. Equipo'}</span>
              </button>
            )}
          </div>

          <div className="flex justify-center">
            <svg viewBox="0 0 300 296" className="w-full max-w-[300px] h-auto select-none">
              {/* Anillos de referencia 25 / 50 / 75 / 100 */}
              {[25, 50, 75, 100].map(lvl => (
                <polygon
                  key={lvl}
                  points={polygonStr([lvl, lvl, lvl, lvl, lvl])}
                  fill="none"
                  stroke="#334155"
                  strokeOpacity={lvl === 100 ? 0.7 : 0.4}
                  strokeWidth={lvl === 100 ? 1.2 : 0.8}
                />
              ))}
              {/* Ejes radiales */}
              {profile.axes.map((ax, i) => {
                const [x, y] = pointFor(i, 100);
                return (
                  <line
                    key={ax.key}
                    x1={cx}
                    y1={cy}
                    x2={x}
                    y2={y}
                    stroke="#334155"
                    strokeOpacity="0.45"
                    strokeWidth="1"
                  />
                );
              })}

              {/* Polígono promedio del equipo */}
              {compareWithTeam && teamAvgAxes && (
                <polygon
                  points={polygonStr(teamAvgAxes)}
                  fill="rgba(56, 189, 248, 0.14)"
                  stroke="#38bdf8"
                  strokeWidth="1.6"
                  strokeDasharray="4 3"
                />
              )}

              {/* Polígono del atleta */}
              <polygon
                points={polygonStr(profile.axes.map(a => a.score))}
                fill="rgba(239, 68, 68, 0.28)"
                stroke="#ef4444"
                strokeWidth="2.4"
              />

              {/* Puntos vértice del atleta */}
              {profile.axes.map((ax, i) => {
                const [x, y] = pointFor(i, ax.score);
                return (
                  <circle key={ax.key} cx={x} cy={y} r="4" fill="#f87171" stroke="#020617" strokeWidth="1.5" />
                );
              })}

              {/* Etiquetas exteriores */}
              {profile.axes.map((ax, i) => {
                const a = angleFor(i);
                const lx = cx + Math.cos(a) * (maxR + 26);
                const ly = cy + Math.sin(a) * (maxR + 24);
                return (
                  <g key={`lbl_${ax.key}`}>
                    <text
                      x={lx}
                      y={ly}
                      textAnchor="middle"
                      fill="#e2e8f0"
                      fontSize="10"
                      fontWeight="700"
                    >
                      {ax.label}
                    </text>
                    <text
                      x={lx}
                      y={ly + 12}
                      textAnchor="middle"
                      fill="#f87171"
                      fontSize="9.5"
                      fontWeight="800"
                      fontFamily="monospace"
                    >
                      {ax.score} · {ax.sub}
                    </text>
                  </g>
                );
              })}
            </svg>
          </div>

          <div className="flex items-center justify-center gap-4 text-[10px] text-slate-400">
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-red-500" />
              <span>{athlete.name}</span>
            </span>
            {compareWithTeam && teamAvgAxes && (
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-full bg-sky-400" />
                <span>Promedio del Equipo</span>
              </span>
            )}
          </div>
        </div>

        {/* Semáforo de Prioridad del Mesociclo (7 columnas) */}
        <div className="lg:col-span-7 bg-slate-900 border border-slate-800 rounded-2xl p-5 flex flex-col justify-between space-y-4">
          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h4 className="text-sm font-black text-white flex items-center gap-2">
                <Target className="w-4 h-4 text-amber-400" />
                <span>Prioridad del Mesociclo (Espectro Fuerza ↔ Velocidad)</span>
              </h4>
              <span className={`px-2.5 py-1 rounded-full text-[11px] font-black border ${
                profile.fvProfile.tone === 'emerald'
                  ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-300'
                  : profile.fvProfile.tone === 'amber'
                  ? 'bg-amber-500/15 border-amber-500/40 text-amber-300'
                  : 'bg-sky-500/15 border-sky-500/40 text-sky-300'
              }`}>
                {profile.fvProfile.label}
              </span>
            </div>

            {/* Barra visual de espectro con aguja */}
            <div className="pt-2 pb-1">
              <div className="relative h-3.5 rounded-full bg-gradient-to-r from-amber-500 via-emerald-500 to-sky-500 overflow-visible">
                <div
                  className="absolute top-1/2 -translate-y-1/2 -translate-x-1/2 w-5 h-5 rounded-full bg-white border-4 border-slate-950 shadow-lg transition-all duration-300"
                  style={{ left: `${profile.fvProfile.needlePct}%` }}
                />
              </div>
              <div className="flex justify-between text-[10px] font-bold uppercase text-slate-400 mt-2">
                <span className="text-amber-400">Falta Fuerza Base</span>
                <span className="text-emerald-400">Equilibrado</span>
                <span className="text-sky-400">Falta Velocidad / DLP</span>
              </div>
            </div>

            <p className="text-xs text-slate-300 leading-relaxed bg-slate-950/70 border border-slate-800 rounded-xl p-3">
              {profile.fvProfile.summary}
            </p>

            <div className="space-y-1.5">
              <span className="text-[10px] font-black uppercase tracking-wider text-slate-400 block">
                Recomendaciones Clave para Este Ciclo:
              </span>
              {profile.fvProfile.actions.map((act, idx) => (
                <div key={idx} className="flex items-start gap-2 text-xs text-slate-200 bg-slate-950/50 border border-slate-800/80 rounded-xl px-3 py-2">
                  <Zap className="w-3.5 h-3.5 text-amber-400 shrink-0 mt-0.5" />
                  <span>{act}</span>
                </div>
              ))}
            </div>
          </div>

          {/* KPIs rápidos del atleta */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 pt-2 border-t border-slate-800">
            <div className="p-2.5 rounded-xl bg-slate-950 border border-slate-800">
              <span className="text-[10px] uppercase font-bold text-slate-400 block">Sentadilla</span>
              <span className="text-sm font-mono font-black text-white">
                {profile.lifts.backSquat ? `${profile.lifts.backSquat} kg` : '--'}
              </span>
            </div>
            <div className="p-2.5 rounded-xl bg-slate-950 border border-slate-800">
              <span className="text-[10px] uppercase font-bold text-slate-400 block">Arranque / Envión</span>
              <span className="text-sm font-mono font-black text-amber-400">
                {profile.lifts.snatch || '--'} / {profile.lifts.bestEnvion || '--'} kg
              </span>
            </div>
            <div className="p-2.5 rounded-xl bg-slate-950 border border-slate-800">
              <span className="text-[10px] uppercase font-bold text-slate-400 block">Mejor CMJ</span>
              <span className="text-sm font-mono font-black text-emerald-400">
                {profile.lifts.bestCmj ? `${profile.lifts.bestCmj} cm` : '--'}
              </span>
            </div>
            <div className="p-2.5 rounded-xl bg-slate-950 border border-slate-800">
              <span className="text-[10px] uppercase font-bold text-slate-400 block">Readiness · ACWR</span>
              <span className="text-sm font-mono font-black text-sky-400">
                {profile.avgReadiness7d != null ? `${profile.avgReadiness7d}%` : '--'} · {profile.acwr ?? '--'}
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* 3. Ratios de Equilibrio Estructural (Fugas Técnicas y de Fuerza) */}
      <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h4 className="text-sm font-black text-white flex items-center gap-2">
              <Scale className="w-4 h-4 text-emerald-400" />
              <span>Ratios de Equilibrio Estructural</span>
            </h4>
            <p className="text-[11px] text-slate-400 mt-0.5">
              La franja verde indica el rango científico óptimo. Permite detectar al instante fugas técnicas, de fuerza o asimetrías.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
          {profile.ratios.map(r => {
            const hasVal = r.value != null;
            const inOptimal = hasVal && (
              r.invertOptimal ? r.value < r.optMax : (r.value >= r.optMin && r.value <= r.optMax)
            );
            const isLow = hasVal && !r.invertOptimal && r.value < r.optMin;
            const valPct = hasVal ? clamp((r.value / r.scaleMax) * 100, 2, 98) : 0;
            const optLeft = clamp((r.optMin / r.scaleMax) * 100, 0, 100);
            const optWidth = clamp(((r.optMax - r.optMin) / r.scaleMax) * 100, 4, 100);

            return (
              <div key={r.id} className="p-3.5 rounded-xl bg-slate-950/80 border border-slate-800 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <span className="text-xs font-black text-white block">{r.label}</span>
                    <span className="text-[10px] text-slate-400">{r.detail}</span>
                  </div>
                  <div className="text-right">
                    <span className={`text-base font-mono font-black ${
                      !hasVal ? 'text-slate-600' : inOptimal ? 'text-emerald-400' : 'text-amber-400'
                    }`}>
                      {hasVal ? `${r.value}${r.unit}` : '--'}
                    </span>
                    <span className="text-[10px] text-slate-500 block font-mono">
                      Ópt: {r.invertOptimal ? `<${r.optMax}%` : `${r.optMin}–${r.optMax}%`}
                    </span>
                  </div>
                </div>

                {/* Barra con zona verde óptima */}
                <div className="relative h-2.5 rounded-full bg-slate-800 overflow-hidden">
                  <div
                    className="absolute top-0 bottom-0 bg-emerald-500/35 border-x border-emerald-400/70"
                    style={{ left: `${optLeft}%`, width: `${optWidth}%` }}
                  />
                  {hasVal && (
                    <div
                      className={`absolute top-1/2 -translate-y-1/2 -translate-x-1/2 w-3 h-3 rounded-full border-2 border-slate-950 ${
                        inOptimal ? 'bg-emerald-400' : 'bg-amber-400'
                      }`}
                      style={{ left: `${valPct}%` }}
                    />
                  )}
                </div>

                {hasVal && (
                  <p className="text-[11px] text-slate-400 leading-snug">
                    {inOptimal
                      ? 'Dentro del rango óptimo científico.'
                      : isLow
                      ? r.lowHint
                      : r.highHint}
                  </p>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};
