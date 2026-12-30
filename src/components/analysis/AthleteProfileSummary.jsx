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
  Compass,
  Brain,
  ArrowUpRight,
  ArrowDownRight,
  Clock
} from 'lucide-react';
import { parseLocalDate } from '../../utils/dateUtils';
import { computeAthletePerformance } from '../../utils/athleteMetrics';
import { computeUnilateralAsymmetries } from '../../utils/sportsScienceEngine';
import { saveImageUniversal } from '../../utils/nativeShare';

const norm = (s = '') =>
  String(s || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();

function clamp(v, min = 0, max = 100) {
  return Math.max(min, Math.min(max, v));
}

function computeIntegratedProfile(athlete, rmRecords, powerRecords, wellnessLogs, sessions) {
  if (!athlete) return null;
  const bw = Number(athlete.weight) > 0 ? Number(athlete.weight) : 75;
  const perf = computeAthletePerformance(athlete, rmRecords, powerRecords);
  const axes8D = perf?.radarData?.axes || [];

  // Saltos & VBT adicionales
  const athPwr = (powerRecords || []).filter(p => p.userId === athlete.id);
  const bestCmj = Math.max(
    Number(perf?.bestCMJ) || 0,
    athPwr.reduce((m, p) => {
      const ex = norm(p.exercise);
      const isUni = ex.includes('derecha') || ex.includes('izquierda') || ex.includes('right') || ex.includes('left');
      if (isUni) return m;
      const v = Number(p.cmjCm) || (ex.includes('cmj') ? Number(p.distance) || 0 : 0);
      return Math.max(m, v);
    }, 0)
  );
  const bestSj = athPwr.reduce((m, p) => {
    const ex = norm(p.exercise);
    const v = Number(p.sjCm) || (ex.includes('squat jump') || ex.includes('(sj)') ? Number(p.distance) || 0 : 0);
    return Math.max(m, v);
  }, 0);
  const bestRsi = athPwr.reduce((m, p) => Math.max(m, Number(p.rsi) || 0), 0);
  const bestContactMs = athPwr.reduce((min, p) => {
    const ct = Number(p.contactTimeMs) || 0;
    if (ct <= 0) return min;
    return min === 0 ? ct : Math.min(min, ct);
  }, 0);

  const iePct = bestCmj > 0 && bestSj > 0 ? Math.round(((bestCmj - bestSj) / bestSj) * 1000) / 10 : null;
  const sayersWatts = bestCmj > 0 ? Math.max(0, Math.round(60.7 * bestCmj + 45.3 * bw - 2055)) : 0;
  const sayersRel = sayersWatts > 0 ? Math.round((sayersWatts / bw) * 10) / 10 : 0;

  // Wellness & ACWR últimos 28 días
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

  // Adherencia sesiones últimos 30 días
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

  // Fortalezas y debilidades directamente desde los 8 ejes oficiales 8D
  const scoredAxes = axes8D
    .map((ax, idx) => ({ ...ax, idx, hasRealData: ax.raw && ax.raw !== 'N/R' && ax.raw !== '0 kg' && ax.raw !== '-' }))
    .filter(a => a.hasRealData);
  const sortedByScore = [...scoredAxes].sort((a, b) => b.score - a.score);
  const topStrengths = sortedByScore.slice(0, 2);
  const topOpportunities = [...scoredAxes].sort((a, b) => a.score - b.score).slice(0, 2);

  // Semáforo Fuerza <-> Velocidad usando los ejes reales 8D
  const strengthAvg = Math.round(((axes8D[0]?.score || 20) + (axes8D[1]?.score || 20) + (axes8D[6]?.score || 20)) / 3);
  const speedPowerAvg = Math.round(((axes8D[3]?.score || 20) + (axes8D[4]?.score || 20) + (axes8D[5]?.score || 20) + (axes8D[7]?.score || 20)) / 4);
  const fvBalance = clamp(Math.round((strengthAvg - speedPowerAvg) * 1.6), -100, 100);

  let fvProfile = {
    label: 'Perfil Equilibrado',
    tone: 'emerald',
    needlePct: 50,
    summary: `Balance óptimo entre tu bloque de Fuerza (${strengthAvg} pts) y tu bloque Explosivo/DLP (${speedPowerAvg} pts).`,
    actions: [
      'Mantener 1 estímulo semanal de fuerza máxima (85–90% 1RM) y 1–2 bloques de potencia DLP/VBT.',
      'Ventana ideal para conversión competitiva o búsqueda de nuevos PRs.'
    ]
  };
  if (fvBalance <= -14) {
    fvProfile = {
      label: 'Déficit de Fuerza Base',
      tone: 'amber',
      needlePct: clamp(50 + fvBalance * 0.45, 8, 42),
      summary: `Tu bloque Explosivo/Salto (${speedPowerAvg} pts) supera a tu Fuerza Base (${strengthAvg} pts). Tienes margen alto subiendo Sentadilla y Fuerza Relativa.`,
      actions: [
        'Priorizar Sentadilla Posterior y Anterior al 80–90% 1RM (3–5 series × 2–4 reps).',
        'Mantener saltos reactivos en volumen bajo para conservar tu elasticidad.'
      ]
    };
  } else if (fvBalance >= 14) {
    fvProfile = {
      label: 'Déficit de Velocidad / Transferencia',
      tone: 'sky',
      needlePct: clamp(50 + fvBalance * 0.45, 58, 92),
      summary: `Tu Fuerza Base (${strengthAvg} pts) supera a tu transferencia Explosiva/DLP (${speedPowerAvg} pts). Conviene convertir esa fuerza en velocidad.`,
      actions: [
        'Priorizar Derivados Olímpicos (Power Snatch / Hang Clean) al 65–75% buscando VP > 2.2 m/s.',
        'Sumar pliometría reactiva (Drop Jump con contacto < 200 ms) y saltos explosivos.'
      ]
    };
  }

  // Ratios de Equilibrio Estructural
  const backSquat = perf.bestBackSquat || 0;
  const frontSquat = perf.bestFrontSquat || 0;
  const upperPush = perf.bestUpperPush || 0;
  const clean = perf.bestClean || 0;
  const snatch = perf.bestSnatch || 0;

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
      detail: backSquat > 0 && frontSquat > 0 ? `${frontSquat} kg / ${backSquat} kg` : 'Falta Sent. Anterior o Posterior',
      lowHint: 'Reforzar cuádriceps, core anterior y verticalidad del torso en recepción.',
      highHint: 'Excelente fuerza anterior; oportunidad de subir Sentadilla Posterior.'
    },
    {
      id: 'snatch_cj',
      label: 'Arranque / Cargada (Clean)',
      value: clean > 0 && snatch > 0 ? Math.round((snatch / clean) * 100) : null,
      unit: '%',
      optMin: 78,
      optMax: 82,
      scaleMax: 105,
      detail: clean > 0 && snatch > 0 ? `${snatch} kg / ${clean} kg` : 'Falta Arranque o Cargada',
      lowHint: 'El Arranque está rezagado respecto a la Cargada: enfocar velocidad de 2do tirón y recepción overhead.',
      highHint: 'Gran eficiencia técnica en Arranque; margen para subir Cargada/Envión.'
    },
    {
      id: 'clean_squat',
      label: 'Cargada / Sentadilla Posterior',
      value: backSquat > 0 && clean > 0 ? Math.round((clean / backSquat) * 100) : null,
      unit: '%',
      optMin: 70,
      optMax: 78,
      scaleMax: 100,
      detail: backSquat > 0 && clean > 0 ? `${clean} kg / ${backSquat} kg` : 'Falta Cargada o Sent. Posterior',
      lowHint: 'Tienes fuerza de piernas sin transferir completamente a la barra: priorizar tirones rápidos y técnica.',
      highHint: 'Muy alta eficiencia técnica (>78%): subir fuerza máxima en Sentadilla destrabará nuevos PRs.'
    },
    {
      id: 'upper_squat',
      label: 'Empuje Superior / Sentadilla',
      value: backSquat > 0 && upperPush > 0 ? Math.round((upperPush / backSquat) * 100) : null,
      unit: '%',
      optMin: 60,
      optMax: 72,
      scaleMax: 100,
      detail: backSquat > 0 && upperPush > 0 ? `${upperPush} kg (${perf.upperPushSource || 'Empuje'}) / ${backSquat} kg` : 'Falta Empuje Superior o Sentadilla',
      lowHint: 'Tren superior rezagado: sumar Press Militar / Banca / Push Press para estabilidad aérea.',
      highHint: 'Tren superior muy fuerte en relación a piernas: priorizar fuerza de tren inferior.'
    },
    {
      id: 'cmj_sj_ie',
      label: 'Índice Elástico (CMJ vs SJ)',
      value: iePct,
      unit: '%',
      optMin: 10,
      optMax: 20,
      scaleMax: 35,
      detail: iePct != null ? `CMJ ${bestCmj} cm · SJ ${bestSj} cm` : 'Registra CMJ y Squat Jump (SJ)',
      lowHint: 'Bajo aprovechamiento elástico: sumar Drop Jumps y pliometría reactiva.',
      highHint: 'Muy elástico (>20%): sumar fuerza concéntrica pura (SJ / Sentadilla con pausa).'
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
      detail: cmjAsym ? `Der ${cmjAsym.bestRight} cm · Izq ${cmjAsym.bestLeft} cm` : 'Mide CMJ Pierna Der e Izq en Jump Tracker',
      lowHint: 'Excelente simetría bilateral (<10%).',
      highHint: cmjAsym ? `Desbalance ≥10% (lado débil: ${cmjAsym.weakSide}): priorizar trabajo unilateral.` : ''
    }
  ];

  // Conclusiones Cruzadas Inteligentes (entrelazando 8D + Ratios + VBT + Saltos + Wellness + Edad + Plateau)
  const crossConclusions = [];

  if (perf.autoCoachSuggestion) {
    crossConclusions.push({
      category: 'Perfil Integral 8D & Edad',
      tone: 'red',
      text: perf.autoCoachSuggestion
    });
  }

  if (backSquat > 0 && bestCmj > 0) {
    const relSq = backSquat / bw;
    if (relSq >= 1.6 && bestCmj < 42) {
      crossConclusions.push({
        category: 'Cruce Fuerza → Salto',
        tone: 'sky',
        text: `Fuerza de piernas sólida (${relSq.toFixed(2)}× BW en Sentadilla), pero CMJ en ${bestCmj} cm (${sayersRel} W/kg). La prioridad es transferir esa fuerza con saltos reactivos y DLP veloces.`
      });
    } else if (relSq < 1.35 && bestCmj >= 44) {
      crossConclusions.push({
        category: 'Cruce Fuerza → Salto',
        tone: 'amber',
        text: `Gran capacidad elástica natural (${bestCmj} cm CMJ) con Sentadilla relativa baja (${relSq.toFixed(2)}× BW). Subir fuerza máxima de piernas disparará directamente tu salto vertical.`
      });
    } else {
      crossConclusions.push({
        category: 'Cruce Fuerza → Salto',
        tone: 'emerald',
        text: `Transferencia armónica entre Sentadilla (${relSq.toFixed(2)}× BW) y Salto Vertical (${bestCmj} cm · ${sayersWatts} W / ${sayersRel} W/kg).`
      });
    }
  }

  if (perf.peakVelocity > 0 || perf.avgVelocity > 0) {
    crossConclusions.push({
      category: 'Velocidad de Barra (VBT)',
      tone: 'amber',
      text: `Velocidad registrada: Pico ${perf.peakVelocity || '--'} m/s · Media ${perf.avgVelocity || '--'} m/s (${perf.vbtCount} registros). ${
        perf.peakVelocity >= 2.35
          ? 'Excelente explosividad DLP en barra; puedes progresar carga manteniendo VP > 2.0 m/s.'
          : 'Enfocar intención máxima de empuje en cada repetición para elevar la curva carga-velocidad.'
      }`
    });
  }

  if (bestRsi > 0 || bestContactMs > 0) {
    crossConclusions.push({
      category: 'Reactividad (Drop Jump)',
      tone: bestContactMs > 0 && bestContactMs < 200 ? 'emerald' : 'sky',
      text: `Mejor RSI ${bestRsi || '--'} · Tiempo de contacto mínimo ${bestContactMs ? `${bestContactMs} ms` : '--'}. ${
        bestContactMs > 0 && bestContactMs < 200
          ? 'Excelente rigidez reactiva de tobillo (<200 ms).'
          : 'Trabajar saltos de contacto corto buscando despegar en menos de 200 ms.'
      }`
    });
  }

  if (cmjAsym) {
    crossConclusions.push({
      category: 'Prevención & Simetría',
      tone: cmjAsym.status === 'risk' ? 'red' : cmjAsym.status === 'caution' ? 'amber' : 'emerald',
      text: `Asimetría CMJ unilateral de ${cmjAsym.asymmetryPct}% (Der ${cmjAsym.bestRight} cm vs Izq ${cmjAsym.bestLeft} cm). ${cmjAsym.recommendation}`
    });
  }

  if (perf.plateauInfo?.isPlateaued) {
    crossConclusions.push({
      category: 'Alerta de Estancamiento',
      tone: 'amber',
      text: `Han pasado ${perf.plateauInfo.daysSinceHeavyAttempt ?? '+45'} días sin intentos ≥90% 1RM. Recomendado programar una sesión de Máximo Diario (MD) o evaluación VBT para actualizar cargas.`
    });
  }

  if (acwr != null || avgReadiness7d != null) {
    crossConclusions.push({
      category: 'Carga Interna & Recuperación',
      tone: (acwr != null && acwr >= 1.5) || (avgReadiness7d != null && avgReadiness7d < 60) ? 'red' : 'emerald',
      text: `Readiness 7d: ${avgReadiness7d != null ? `${avgReadiness7d}%` : '--'} · Ratio ACWR: ${acwr ?? '--'}${adherencePct != null ? ` · Adherencia 30d: ${adherencePct}%` : ''}. ${
        acwr != null && acwr >= 1.5
          ? 'Pico de sobrecarga aguda (>1.5): priorizar sueño, hidratación y descargar volumen.'
          : 'Relación carga-recuperación controlada para asimilar el entrenamiento.'
      }`
    });
  }

  // Banner superior de estado
  let statusBanner = {
    type: 'progress',
    title: 'Progresión Estable',
    badge: `Índice 8D: ${perf.overallScore}/100`,
    desc: 'Buen equilibrio entre carga y rendimiento. Revisa tus ratios y conclusiones cruzadas abajo para optimizar el próximo bloque.',
    tone: 'sky'
  };

  if ((acwr != null && acwr >= 1.5 && (avgReadiness7d == null || avgReadiness7d < 65)) || (avgReadiness7d != null && avgReadiness7d < 55)) {
    statusBanner = {
      type: 'overload',
      title: 'Alerta de Sobrecarga / Fatiga Acumulada',
      badge: `ACWR ${acwr ?? '--'} · Readiness ${avgReadiness7d ?? '--'}%`,
      desc: 'Carga aguda elevada o recuperación baja. Se recomienda reducir volumen 25–35% o priorizar trabajo técnico sin fallo.',
      tone: 'red'
    };
  } else if (!perf.plateauInfo?.isPlateaued && perf.overallScore >= 60 && (avgReadiness7d == null || avgReadiness7d >= 72)) {
    statusBanner = {
      type: 'peak',
      title: 'En Pico de Forma / Rendimiento Activo',
      badge: `Índice 8D: ${perf.overallScore}/100`,
      desc: `Actividad pesada reciente y Readiness sólido (${avgReadiness7d ?? 'OK'}%). Excelente ventana para consolidar PRs.`,
      tone: 'emerald'
    };
  } else if (perf.plateauInfo?.isPlateaued) {
    statusBanner = {
      type: 'plateau',
      title: 'Meseta / Sin Evaluaciones Pesadas (+45 días)',
      badge: `${perf.plateauInfo.daysSinceHeavyAttempt ?? '+45'}d sin ≥90%`,
      desc: 'Conviene evaluar un Máximo Diario (MD) o una serie VBT para recalibrar los porcentajes del mesociclo.',
      tone: 'amber'
    };
  }

  return {
    bw,
    perf,
    axes8D,
    overallScore: perf.overallScore || 0,
    topStrengths,
    topOpportunities,
    strengthAvg,
    speedPowerAvg,
    fvProfile,
    ratios,
    crossConclusions,
    statusBanner,
    bestCmj,
    bestSj,
    sayersWatts,
    sayersRel,
    acwr,
    avgReadiness7d,
    adherencePct
  };
}

function computeTeamIntegratedProfile(athletes = [], rmRecords = [], powerRecords = [], wellnessLogs = [], sessions = []) {
  if (!athletes || athletes.length === 0) return null;
  const profiles = athletes
    .map(a => computeIntegratedProfile(a, rmRecords, powerRecords, wellnessLogs, sessions))
    .filter(p => p && p.axes8D?.length === 8);
  if (profiles.length === 0) return null;

  const avgNum = (arr) => {
    const valid = arr.filter(v => v != null && !Number.isNaN(v));
    if (valid.length === 0) return null;
    return Math.round((valid.reduce((s, v) => s + v, 0) / valid.length) * 10) / 10;
  };

  const axes8D = Array.from({ length: 8 }, (_, idx) => {
    const baseAxis = profiles[0].axes8D[idx];
    const scores = profiles.map(p => p.axes8D[idx]?.score || 0);
    const avgScore = Math.round(scores.reduce((s, v) => s + v, 0) / scores.length);
    const activeCount = profiles.filter(p => {
      const r = p.axes8D[idx]?.raw;
      return r && r !== 'N/R' && r !== '0 kg' && r !== '-';
    }).length;
    return {
      ...baseAxis,
      score: avgScore,
      raw: `${activeCount}/${profiles.length} atl.`
    };
  });

  const overallScore = Math.round(profiles.reduce((s, p) => s + (p.overallScore || 0), 0) / profiles.length);
  const sortedAxes = [...axes8D].sort((a, b) => b.score - a.score);
  const topStrengths = sortedAxes.slice(0, 2);
  const topOpportunities = [...axes8D].sort((a, b) => a.score - b.score).slice(0, 2);

  const strengthAvg = Math.round(((axes8D[0]?.score || 20) + (axes8D[1]?.score || 20) + (axes8D[6]?.score || 20)) / 3);
  const speedPowerAvg = Math.round(((axes8D[3]?.score || 20) + (axes8D[4]?.score || 20) + (axes8D[5]?.score || 20) + (axes8D[7]?.score || 20)) / 4);
  const fvBalance = clamp(Math.round((strengthAvg - speedPowerAvg) * 1.6), -100, 100);

  let fvProfile = {
    label: 'Equipo Equilibrado',
    tone: 'emerald',
    needlePct: 50,
    summary: `Promedio del equipo (${profiles.length} atletas): balance armónico entre Fuerza Base (${strengthAvg} pts) y bloque Explosivo/DLP (${speedPowerAvg} pts).`,
    actions: [
      'Mantener microciclos balanceados combinando fuerza base (80–90%) y bloques DLP/VBT.',
      'Individualizar prescripciones revisando la ficha de cada atleta por separado.'
    ]
  };
  if (fvBalance <= -14) {
    fvProfile = {
      label: 'Equipo con Déficit de Fuerza Base',
      tone: 'amber',
      needlePct: clamp(50 + fvBalance * 0.45, 8, 42),
      summary: `El grupo destaca en explosividad/salto (${speedPowerAvg} pts) por sobre su fuerza base (${strengthAvg} pts). Priorizar un bloque grupal de fuerza máxima.`,
      actions: [
        'Programar bloque de 4–6 semanas con foco en Sentadilla Posterior/Anterior (80–90% 1RM).',
        'Mantener dosis mínima efectiva de pliometría y DLP para preservar velocidad.'
      ]
    };
  } else if (fvBalance >= 14) {
    fvProfile = {
      label: 'Equipo con Déficit de Velocidad / DLP',
      tone: 'sky',
      needlePct: clamp(50 + fvBalance * 0.45, 58, 92),
      summary: `El grupo tiene buena base de fuerza (${strengthAvg} pts) pero margen alto para transferirla a velocidad DLP y salto (${speedPowerAvg} pts).`,
      actions: [
        'Priorizar derivados olímpicos al 65–75% midiendo Velocidad Pico (VP > 2.2 m/s).',
        'Integrar Drop Jumps de contacto corto (<200 ms) y saltos balísticos.'
      ]
    };
  }

  // Promedio de los 6 ratios estructurales across athletes
  const ratios = profiles[0].ratios.map((template, idx) => {
    const vals = profiles.map(p => p.ratios[idx]?.value).filter(v => v != null);
    const avgVal = vals.length > 0 ? Math.round((vals.reduce((s, v) => s + v, 0) / vals.length) * 10) / 10 : null;
    return {
      ...template,
      value: avgVal,
      detail: vals.length > 0 ? `Promedio de ${vals.length} atleta${vals.length > 1 ? 's' : ''} con datos` : template.detail
    };
  });

  const avgReadiness7d = avgNum(profiles.map(p => p.avgReadiness7d));
  const acwr = avgNum(profiles.map(p => p.acwr));
  const plateauCount = profiles.filter(p => p.perf.plateauInfo?.isPlateaued).length;
  const bestOverall = [...profiles].sort((a, b) => b.overallScore - a.overallScore)[0];
  const bestAthName = athletes.find(a => a.id === bestOverall?.perf?.athleteId)?.name || '';

  const crossConclusions = [
    {
      category: `Panorama 8D del Equipo (${profiles.length} atletas)`,
      tone: 'red',
      text: `Índice Integral 8D promedio del grupo: ${overallScore}/100 pts.${bestAthName ? ` Líder actual del equipo: ${bestAthName} (${bestOverall.overallScore} pts).` : ''}`
    },
    {
      category: 'Fortaleza vs. Brecha Grupal',
      tone: 'sky',
      text: `El equipo destaca en ${topStrengths.map(s => `${s.label} (${s.score} pts)`).join(' y ')}, mientras que el mayor margen colectivo está en ${topOpportunities.map(o => `${o.label} (${o.score} pts)`).join(' y ')}.`
    },
    {
      category: 'Estado de Evaluaciones & Meseta',
      tone: plateauCount > 0 ? 'amber' : 'emerald',
      text: plateauCount > 0
        ? `${plateauCount} de ${profiles.length} atletas llevan más de 45 días sin intentos ≥90% 1RM. Sugerido programar semana de Máximo Diario (MD) o test VBT.`
        : 'Todo el plantel mantiene evaluaciones pesadas recientes (<45 días).'
    },
    {
      category: 'Carga Interna & Readiness Grupal',
      tone: (acwr != null && acwr >= 1.5) || (avgReadiness7d != null && avgReadiness7d < 60) ? 'red' : 'emerald',
      text: `Readiness promedio 7d: ${avgReadiness7d != null ? `${Math.round(avgReadiness7d)}%` : '--'} · ACWR medio del grupo: ${acwr ?? '--'}.`
    }
  ];

  return {
    isTeamMode: true,
    bw: Math.round(avgNum(profiles.map(p => p.bw)) || 75),
    perf: { overallScore, iwfCategory: `${profiles.length} atletas`, ageInfo: null, radarSnapshots: {}, progressions: [] },
    axes8D,
    overallScore,
    topStrengths,
    topOpportunities,
    strengthAvg,
    speedPowerAvg,
    fvProfile,
    ratios,
    crossConclusions,
    statusBanner: {
      type: plateauCount > Math.ceil(profiles.length / 2) ? 'plateau' : 'peak',
      title: `Radiografía 8D del Equipo Completo (${profiles.length} atletas)`,
      badge: `Promedio 8D: ${overallScore}/100`,
      desc: 'Vista agregada de todos los atletas del gimnasio. Selecciona un atleta específico arriba para ver su diagnóstico individual y evolución histórica.',
      tone: 'sky'
    },
    avgReadiness7d: avgReadiness7d != null ? Math.round(avgReadiness7d) : null,
    acwr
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
  const [overlayMode, setOverlayMode] = useState('team'); // 'team' | 'd90' | 'initial' | 'none'
  const [exporting, setExporting] = useState(false);

  const isTeamMode = !athlete;
  const displayName = isTeamMode ? `Equipo Completo (${athletes.length} atletas)` : athlete.name;

  const profile = useMemo(
    () =>
      isTeamMode
        ? computeTeamIntegratedProfile(athletes, rmRecords, powerRecords, wellnessLogs, sessions)
        : computeIntegratedProfile(athlete, rmRecords, powerRecords, wellnessLogs, sessions),
    [isTeamMode, athlete, athletes, rmRecords, powerRecords, wellnessLogs, sessions]
  );

  // Promedio 8D del equipo para comparar en el Radar Octagonal (solo en modo individual)
  const teamAvg8D = useMemo(() => {
    if (isTeamMode || !athletes || athletes.length < 2) return null;
    const list = athletes
      .map(a => computeAthletePerformance(a, rmRecords, powerRecords))
      .filter(p => p?.radarData?.axes?.length === 8);
    if (list.length === 0) return null;
    return Array.from({ length: 8 }, (_, idx) =>
      Math.round(list.reduce((s, p) => s + (p.radarData.axes[idx]?.score || 0), 0) / list.length)
    );
  }, [isTeamMode, athletes, rmRecords, powerRecords]);

  if (!profile || profile.axes8D.length < 8) {
    return (
      <div className="bg-slate-900 border border-slate-800 rounded-2xl p-8 text-center text-xs text-slate-400">
        No hay suficientes registros todavía para generar la Radiografía 8D.
      </div>
    );
  }

  // Capa comparativa elegida para el Radar 8D
  const comparisonLayer = (() => {
    if (overlayMode === 'team' && teamAvg8D) {
      return { label: 'Promedio del Equipo', scores: teamAvg8D, color: '#38bdf8', delta: null };
    }
    if (overlayMode === 'd90' && profile.perf.radarSnapshots?.d90?.hasData) {
      const snap = profile.perf.radarSnapshots.d90;
      return { label: 'Hace 90 días', scores: snap.axes.map(a => a.score), color: '#f59e0b', delta: snap.scoreDelta };
    }
    if (overlayMode === 'initial' && profile.perf.radarSnapshots?.initial?.hasData) {
      const snap = profile.perf.radarSnapshots.initial;
      return { label: 'Base Inicial', scores: snap.axes.map(a => a.score), color: '#a855f7', delta: snap.scoreDelta };
    }
    return null;
  })();

  // Geometría SVG del Radar 8D Octagonal
  const cx = 175;
  const cy = 165;
  const maxR = 112;
  const angleFor8 = (i) => (-Math.PI / 2) + (i * 2 * Math.PI) / 8;
  const pointFor8 = (i, pct) => {
    const r = (Math.max(6, Math.min(100, pct)) / 100) * maxR;
    const a = angleFor8(i);
    return [cx + Math.cos(a) * r, cy + Math.sin(a) * r];
  };
  const polygonStr8 = (scores) => scores.map((sc, i) => pointFor8(i, sc).join(',')).join(' ');

  // Exportar Ficha Científica 8D PNG HD para compartir por WhatsApp
  const handleDownloadCard = async () => {
    setExporting(true);
    try {
      const canvas = document.createElement('canvas');
      canvas.width = 1080;
      canvas.height = 1420;
      const ctx = canvas.getContext('2d');

      const bg = ctx.createLinearGradient(0, 0, 1080, 1420);
      bg.addColorStop(0, '#020617');
      bg.addColorStop(0.5, '#0f172a');
      bg.addColorStop(1, '#020617');
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, 1080, 1420);

      ctx.fillStyle = '#dc2626';
      ctx.fillRect(0, 0, 1080, 10);

      ctx.fillStyle = '#f87171';
      ctx.font = 'bold 22px sans-serif';
      ctx.fillText('MÁXIMA POTENCIA · RADIOGRAFÍA 8D DEL ATLETA', 60, 72);

      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 50px sans-serif';
      ctx.fillText(displayName || 'Atleta', 60, 134);

      ctx.fillStyle = '#94a3b8';
      ctx.font = '22px sans-serif';
      const catTxt = profile.perf.iwfCategory ? ` · Cat. ${profile.perf.iwfCategory}` : '';
      const ageTxt = profile.perf.ageInfo?.age ? ` · ${profile.perf.ageInfo.age} años (${profile.perf.ageInfo.category})` : '';
      ctx.fillText(
        `Peso: ${profile.bw} kg${catTxt}${ageTxt} · Índice 8D: ${profile.overallScore}/100`,
        60,
        174
      );

      // Radar 8D Octagonal en Canvas
      const rCx = 320;
      const rCy = 460;
      const rMax = 175;
      [25, 50, 75, 100].forEach(lvl => {
        ctx.strokeStyle = 'rgba(148, 163, 184, 0.22)';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        for (let i = 0; i < 8; i++) {
          const a = angleFor8(i);
          const x = rCx + Math.cos(a) * (rMax * (lvl / 100));
          const y = rCy + Math.sin(a) * (rMax * (lvl / 100));
          if (i === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.closePath();
        ctx.stroke();
      });

      ctx.fillStyle = 'rgba(239, 68, 68, 0.30)';
      ctx.strokeStyle = '#ef4444';
      ctx.lineWidth = 4;
      ctx.beginPath();
      profile.axes8D.forEach((ax, i) => {
        const a = angleFor8(i);
        const x = rCx + Math.cos(a) * (rMax * (ax.score / 100));
        const y = rCy + Math.sin(a) * (rMax * (ax.score / 100));
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      });
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      ctx.textAlign = 'center';
      profile.axes8D.forEach((ax, i) => {
        const a = angleFor8(i);
        const lx = rCx + Math.cos(a) * (rMax + 42);
        const ly = rCy + Math.sin(a) * (rMax + 36);
        ctx.fillStyle = '#e2e8f0';
        ctx.font = 'bold 17px sans-serif';
        ctx.fillText(ax.shortLabel || ax.label, lx, ly);
        ctx.fillStyle = '#f87171';
        ctx.font = 'bold 16px monospace';
        ctx.fillText(`${ax.score} (${ax.raw})`, lx, ly + 20);
      });
      ctx.textAlign = 'left';

      // Panel derecho: Prioridad F-V y Top Fortalezas/Oportunidades
      ctx.fillStyle = '#0f172a';
      ctx.strokeStyle = '#334155';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.roundRect(600, 235, 420, 440, 20);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#38bdf8';
      ctx.font = 'bold 19px sans-serif';
      ctx.fillText('PRIORIDAD DEL MESOCICLO', 628, 278);
      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 28px sans-serif';
      ctx.fillText(profile.fvProfile.label, 628, 316);

      ctx.fillStyle = '#34d399';
      ctx.font = 'bold 18px sans-serif';
      ctx.fillText('MAYORES FORTALEZAS 8D:', 628, 372);
      ctx.fillStyle = '#e2e8f0';
      ctx.font = '19px sans-serif';
      profile.topStrengths.forEach((s, idx) => {
        ctx.fillText(`• ${s.label}: ${s.score} pts (${s.raw})`, 628, 405 + idx * 32);
      });

      ctx.fillStyle = '#fbbf24';
      ctx.font = 'bold 18px sans-serif';
      ctx.fillText('ÁREAS DE MEJORA PRIORITARIAS:', 628, 495);
      ctx.fillStyle = '#e2e8f0';
      ctx.font = '19px sans-serif';
      profile.topOpportunities.forEach((o, idx) => {
        ctx.fillText(`• ${o.label}: ${o.score} pts (${o.raw})`, 628, 528 + idx * 32);
      });

      ctx.fillStyle = '#94a3b8';
      ctx.font = '18px sans-serif';
      ctx.fillText(`Readiness 7d: ${profile.avgReadiness7d ?? '--'}% · ACWR: ${profile.acwr ?? '--'}`, 628, 635);

      // Ratios estructurales abajo
      ctx.fillStyle = '#f59e0b';
      ctx.font = 'bold 22px sans-serif';
      ctx.fillText('RATIOS DE EQUILIBRIO ESTRUCTURAL', 60, 750);

      profile.ratios.forEach((r, idx) => {
        const y = 790 + idx * 88;
        ctx.fillStyle = '#1e293b';
        ctx.beginPath();
        ctx.roundRect(60, y, 960, 72, 14);
        ctx.fill();

        ctx.fillStyle = '#ffffff';
        ctx.font = 'bold 22px sans-serif';
        ctx.fillText(r.label, 86, y + 34);

        ctx.fillStyle = '#94a3b8';
        ctx.font = '18px sans-serif';
        ctx.fillText(`Óptimo: ${r.invertOptimal ? `< ${r.optMax}%` : `${r.optMin}–${r.optMax}%`}  ·  ${r.detail}`, 86, y + 58);

        ctx.textAlign = 'right';
        ctx.fillStyle = r.value != null ? '#34d399' : '#64748b';
        ctx.font = 'bold 30px monospace';
        ctx.fillText(r.value != null ? `${r.value}${r.unit}` : '--', 990, y + 46);
        ctx.textAlign = 'left';
      });

      ctx.fillStyle = '#64748b';
      ctx.font = '18px sans-serif';
      ctx.fillText('Generado con Máxima Potencia · Radiografía 8D & Ciencia del Entrenamiento', 60, 1375);

      const url = canvas.toDataURL('image/png');
      await saveImageUniversal({
        dataUrl: url,
        filename: `Ficha_8D_${String(displayName || 'Equipo').replace(/\s+/g, '_')}.png`,
        title: `Ficha 8D · ${displayName}`
      });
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
      {/* 1. Banner de Estado Actual + Descarga Ficha 8D PNG */}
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
              {profile.perf.ageInfo?.bonusPct > 0 && (
                <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-500/20 border border-amber-500/40 text-amber-300">
                  {profile.perf.ageInfo.category} (+{profile.perf.ageInfo.bonusPct}% Factor Edad)
                </span>
              )}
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
          <span>{exporting ? 'Generando...' : 'Descargar Ficha 8D'}</span>
        </button>
      </div>

      {/* 2. Radar 8D Octagonal Interactivo + Semáforo Fuerza-Velocidad + Fortalezas/Debilidades */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Radar 8D Octagonal (6 columnas) */}
        <div className="lg:col-span-6 bg-slate-900 border border-slate-800 rounded-2xl p-5 flex flex-col justify-between space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h4 className="text-sm font-black text-white flex items-center gap-2">
                <Compass className="w-4 h-4 text-red-400" />
                <span>Radar Integral 8D (8 Dimensiones)</span>
              </h4>
              <p className="text-[11px] text-slate-400">
                Índice Global 8D: <strong className="text-white font-mono">{profile.overallScore}/100 pts</strong>
                {profile.perf.iwfCategory ? ` · Cat. ${profile.perf.iwfCategory}` : ''}
              </p>
            </div>

            {/* Selector de capa comparativa (Equipo / Hace 90d / Base Inicial / Solo atleta) */}
            <div className="flex flex-wrap items-center gap-1 bg-slate-950 p-1 rounded-xl border border-slate-800 text-[10px] font-bold">
              {[
                { id: 'team', label: 'vs. Equipo', available: Boolean(teamAvg8D) },
                { id: 'd90', label: 'vs. 90d', available: Boolean(profile.perf.radarSnapshots?.d90?.hasData) },
                { id: 'initial', label: 'vs. Inicio', available: Boolean(profile.perf.radarSnapshots?.initial?.hasData) },
                { id: 'none', label: 'Solo', available: true }
              ]
                .filter(opt => opt.available)
                .map(opt => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setOverlayMode(opt.id)}
                    className={`px-2 py-1 rounded-lg transition-colors ${
                      overlayMode === opt.id
                        ? 'bg-sky-600 text-white'
                        : 'text-slate-400 hover:text-white'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
            </div>
          </div>

          <div className="flex justify-center">
            <svg viewBox="0 0 350 330" className="w-full max-w-[360px] h-auto select-none">
              {/* Octágonos de referencia 25 / 50 / 75 / 100 */}
              {[25, 50, 75, 100].map(lvl => (
                <polygon
                  key={lvl}
                  points={polygonStr8(Array(8).fill(lvl))}
                  fill="none"
                  stroke="#334155"
                  strokeOpacity={lvl === 100 ? 0.75 : 0.4}
                  strokeWidth={lvl === 100 ? 1.2 : 0.8}
                />
              ))}

              {/* 8 Ejes radiales */}
              {profile.axes8D.map((ax, i) => {
                const [x, y] = pointFor8(i, 100);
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

              {/* Polígono comparativo */}
              {comparisonLayer && (
                <polygon
                  points={polygonStr8(comparisonLayer.scores)}
                  fill={`${comparisonLayer.color}22`}
                  stroke={comparisonLayer.color}
                  strokeWidth="1.7"
                  strokeDasharray="4 3"
                />
              )}

              {/* Polígono actual del atleta */}
              <polygon
                points={polygonStr8(profile.axes8D.map(a => a.score))}
                fill="rgba(239, 68, 68, 0.28)"
                stroke="#ef4444"
                strokeWidth="2.4"
              />

              {/* Puntos vértice */}
              {profile.axes8D.map((ax, i) => {
                const [x, y] = pointFor8(i, ax.score);
                return (
                  <circle key={ax.key} cx={x} cy={y} r="3.8" fill="#f87171" stroke="#020617" strokeWidth="1.4" />
                );
              })}

              {/* Etiquetas de los 8 ejes */}
              {profile.axes8D.map((ax, i) => {
                const a = angleFor8(i);
                const lx = cx + Math.cos(a) * (maxR + 30);
                const ly = cy + Math.sin(a) * (maxR + 24);
                return (
                  <g key={`lbl8_${ax.key}`}>
                    <text
                      x={lx}
                      y={ly}
                      textAnchor="middle"
                      fill="#e2e8f0"
                      fontSize="9.2"
                      fontWeight="700"
                    >
                      {ax.shortLabel || ax.label}
                    </text>
                    <text
                      x={lx}
                      y={ly + 11}
                      textAnchor="middle"
                      fill="#f87171"
                      fontSize="8.8"
                      fontWeight="800"
                      fontFamily="monospace"
                    >
                      {ax.score} · {ax.raw}
                    </text>
                  </g>
                );
              })}
            </svg>
          </div>

          <div className="flex flex-wrap items-center justify-center gap-4 text-[10px] text-slate-400">
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-red-500" />
              <span>{displayName} ({profile.overallScore} pts)</span>
            </span>
            {comparisonLayer && (
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: comparisonLayer.color }} />
                <span>
                  {comparisonLayer.label}
                  {comparisonLayer.delta != null && (
                    <strong className={comparisonLayer.delta >= 0 ? 'text-emerald-400 ml-1' : 'text-amber-400 ml-1'}>
                      ({comparisonLayer.delta >= 0 ? '+' : ''}{comparisonLayer.delta} pts)
                    </strong>
                  )}
                </span>
              </span>
            )}
          </div>
        </div>

        {/* Columna derecha: Semáforo F-V + Top Fortalezas y Áreas de Mejora 8D (6 columnas) */}
        <div className="lg:col-span-6 bg-slate-900 border border-slate-800 rounded-2xl p-5 flex flex-col justify-between space-y-4">
          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h4 className="text-sm font-black text-white flex items-center gap-2">
                <Target className="w-4 h-4 text-amber-400" />
                <span>Prioridad del Mesociclo (Fuerza ↔ Velocidad)</span>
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

            <div className="pt-1.5 pb-1">
              <div className="relative h-3.5 rounded-full bg-gradient-to-r from-amber-500 via-emerald-500 to-sky-500 overflow-visible">
                <div
                  className="absolute top-1/2 -translate-y-1/2 -translate-x-1/2 w-5 h-5 rounded-full bg-white border-4 border-slate-950 shadow-lg transition-all duration-300"
                  style={{ left: `${profile.fvProfile.needlePct}%` }}
                />
              </div>
              <div className="flex justify-between text-[10px] font-bold uppercase text-slate-400 mt-2">
                <span className="text-amber-400">Falta Fuerza Base ({profile.strengthAvg})</span>
                <span className="text-emerald-400">Equilibrado</span>
                <span className="text-sky-400">Falta DLP/Salto ({profile.speedPowerAvg})</span>
              </div>
            </div>

            <p className="text-xs text-slate-300 leading-relaxed bg-slate-950/70 border border-slate-800 rounded-xl p-3">
              {profile.fvProfile.summary}
            </p>
          </div>

          {/* Fortalezas vs Áreas de Mejora desde los 8 ejes */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="p-3 rounded-xl bg-emerald-950/20 border border-emerald-500/30 space-y-1.5">
              <span className="text-[10px] font-black uppercase text-emerald-400 flex items-center gap-1">
                <ArrowUpRight className="w-3.5 h-3.5" />
                <span>Mayores Fortalezas 8D</span>
              </span>
              {profile.topStrengths.length > 0 ? profile.topStrengths.map(s => (
                <div key={s.key} className="flex items-center justify-between text-xs">
                  <span className="text-slate-200 font-semibold truncate">{s.label}</span>
                  <span className="font-mono font-black text-emerald-400">{s.score} pts</span>
                </div>
              )) : <span className="text-[11px] text-slate-500">Registra marcas para calcular</span>}
            </div>

            <div className="p-3 rounded-xl bg-amber-950/20 border border-amber-500/30 space-y-1.5">
              <span className="text-[10px] font-black uppercase text-amber-400 flex items-center gap-1">
                <ArrowDownRight className="w-3.5 h-3.5" />
                <span>Prioridad de Mejora 8D</span>
              </span>
              {profile.topOpportunities.length > 0 ? profile.topOpportunities.map(o => (
                <div key={o.key} className="flex items-center justify-between text-xs">
                  <span className="text-slate-200 font-semibold truncate">{o.label}</span>
                  <span className="font-mono font-black text-amber-400">{o.score} pts</span>
                </div>
              )) : <span className="text-[11px] text-slate-500">Registra marcas para calcular</span>}
            </div>
          </div>

          <div className="space-y-1.5">
            {profile.fvProfile.actions.map((act, idx) => (
              <div key={idx} className="flex items-start gap-2 text-xs text-slate-200 bg-slate-950/50 border border-slate-800/80 rounded-xl px-3 py-2">
                <Zap className="w-3.5 h-3.5 text-amber-400 shrink-0 mt-0.5" />
                <span>{act}</span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* 3. Motor de Conclusiones Cruzadas (entrelaza 8D + Fuerza + DLP + VBT + Saltos + Wellness + Plateau) */}
      {profile.crossConclusions.length > 0 && (
        <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 space-y-3.5">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h4 className="text-sm font-black text-white flex items-center gap-2">
                <Brain className="w-4 h-4 text-sky-400" />
                <span>Conclusiones Científicas Cruzadas (Todos los Módulos)</span>
              </h4>
              <p className="text-[11px] text-slate-400 mt-0.5">
                Entrelaza automáticamente 1RM, 8D, Velocidad VBT, Saltos (CMJ/SJ/DJ), Asimetrías, Wellness y ACWR.
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {profile.crossConclusions.map((c, idx) => {
              const borderClass =
                c.tone === 'red'
                  ? 'border-red-500/35 bg-red-950/20'
                  : c.tone === 'amber'
                  ? 'border-amber-500/35 bg-amber-950/20'
                  : c.tone === 'emerald'
                  ? 'border-emerald-500/35 bg-emerald-950/20'
                  : 'border-sky-500/35 bg-sky-950/20';
              const badgeColor =
                c.tone === 'red'
                  ? 'text-red-300'
                  : c.tone === 'amber'
                  ? 'text-amber-300'
                  : c.tone === 'emerald'
                  ? 'text-emerald-300'
                  : 'text-sky-300';
              return (
                <div key={idx} className={`p-3.5 rounded-xl border space-y-1 ${borderClass}`}>
                  <span className={`text-[10px] font-black uppercase tracking-wider block ${badgeColor}`}>
                    {c.category}
                  </span>
                  <p className="text-xs text-slate-200 leading-relaxed">{c.text}</p>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* 4. Ratios de Equilibrio Estructural (6 ratios clave) */}
      <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 space-y-4">
        <div>
          <h4 className="text-sm font-black text-white flex items-center gap-2">
            <Scale className="w-4 h-4 text-emerald-400" />
            <span>Ratios de Equilibrio Estructural</span>
          </h4>
          <p className="text-[11px] text-slate-400 mt-0.5">
            La franja verde indica el rango científico óptimo. Detecta al instante fugas técnicas, de fuerza o asimetrías.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3.5">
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
                  <div className="min-w-0">
                    <span className="text-xs font-black text-white block truncate">{r.label}</span>
                    <span className="text-[10px] text-slate-400 block truncate">{r.detail}</span>
                  </div>
                  <div className="text-right shrink-0">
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

      {/* 5. Top Progresiones Históricas del Atleta */}
      {Array.isArray(profile.perf.progressions) && profile.perf.progressions.length > 0 && (
        <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 space-y-3">
          <h4 className="text-sm font-black text-white flex items-center gap-2">
            <TrendingUp className="w-4 h-4 text-emerald-400" />
            <span>Mayor Progresión Histórica Registrada</span>
          </h4>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2.5">
            {profile.perf.progressions.map(pr => (
              <div key={pr.exercise} className="p-3 rounded-xl bg-slate-950 border border-slate-800 space-y-1">
                <span className="text-[11px] font-bold text-white block truncate" title={pr.exercise}>
                  {pr.exercise}
                </span>
                <div className="flex items-baseline justify-between font-mono">
                  <span className="text-[11px] text-slate-400">{pr.initial} → <strong className="text-white">{pr.current} kg</strong></span>
                  <span className={`text-xs font-black ${pr.increasePct > 0 ? 'text-emerald-400' : 'text-slate-400'}`}>
                    {pr.increasePct > 0 ? `+${pr.increasePct}%` : `${pr.increasePct}%`}
                  </span>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
