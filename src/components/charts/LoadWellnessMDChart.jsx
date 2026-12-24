// src/components/charts/LoadWellnessMDChart.jsx
import React, { useEffect, useMemo, useRef, useState } from 'react';
import Chart from 'chart.js/auto';
import { parseLocalDate, toLocalISODate } from '../../utils/dateUtils';
import { isSameExercise } from '../../utils/vbtAnalysis';
import { Activity, Flame, TrendingUp, AlertTriangle, CheckCircle2, Layers, Dumbbell, Clock } from 'lucide-react';

const EXERCISE_LINE_PALETTE = [
  '#f59e0b', // amber
  '#a855f7', // purple
  '#ec4899', // pink
  '#14b8a6', // teal
  '#f97316', // orange
  '#6366f1', // indigo
  '#eab308', // yellow
  '#fb7185'  // rose
];

const normalizeExName = (item) => {
  if (!item) return '';
  if (typeof item === 'string') return item.trim();
  return String(item.name || item.exercise || '').trim();
};

const parseRepsNumber = (val) => {
  if (typeof val === 'number' && !Number.isNaN(val)) return val;
  const m = String(val || '').match(/\d+/);
  return m ? parseInt(m[0], 10) : 0;
};

export const LoadWellnessMDChart = ({
  athlete,
  exerciseName,
  rmRecords = [],
  wellnessLogs = [],
  sessions = []
}) => {
  const canvasRef = useRef(null);
  const chartRef = useRef(null);

  // Modos interactivos:
  // mdMode: 'all_combined' | 'per_exercise' | 'selected'
  // loadMode: 'srpe' | 'tonnage'
  const [mdMode, setMdMode] = useState('all_combined');
  const [loadMode, setLoadMode] = useState('srpe');

  const metrics = useMemo(() => {
    if (!athlete?.id) return null;

    const today = new Date();
    const todayISO = toLocalISODate(today);

    // 1. Wellness & sRPE logs del atleta
    const athWellness = (wellnessLogs || [])
      .filter(w => w.athleteId === athlete.id)
      .map(w => {
        const iso = toLocalISODate(w.date);
        const vals = [w.sleep, w.fatigue, w.stress, w.doms, w.mood, w.hydration]
          .map(v => Number(v))
          .filter(v => !Number.isNaN(v) && v > 0);
        const readiness = vals.length > 0
          ? Math.round((vals.reduce((a, b) => a + b, 0) / (vals.length * 5)) * 100)
          : null;
        const load = Number(w.sessionLoad) || (Number(w.sRpe || 0) * Number(w.durationMin || 60));
        return { iso, readiness, load };
      })
      .filter(x => x.iso);

    // 2. Mapas de carga sRPE y readiness por fecha
    const srpeByDate = new Map();
    const readinessByDate = new Map();
    athWellness.forEach(w => {
      if (w.load > 0) srpeByDate.set(w.iso, (srpeByDate.get(w.iso) || 0) + w.load);
      if (w.readiness !== null) readinessByDate.set(w.iso, w.readiness);
    });

    (sessions || []).forEach(s => {
      const comp = s.completions && s.completions[athlete.id];
      if (!comp) return;
      const iso = toLocalISODate(comp.completedDate || s.date);
      if (iso && Number(comp.sRpe) > 0 && !srpeByDate.has(iso)) {
        srpeByDate.set(iso, Math.round(Number(comp.sRpe) * 60));
      }
    });

    // 3. ACWR (Carga aguda 7d vs Carga crónica semanal promedio 28d) con control de calibración (<14d)
    const msDay = 86400000;
    const todayMs = parseLocalDate(todayISO).getTime();
    let acuteLoad = 0;
    let chronicLoad28 = 0;
    let wellness7dSum = 0;
    let wellness7dCount = 0;

    athWellness.forEach(w => {
      const diffDays = (todayMs - parseLocalDate(w.iso).getTime()) / msDay;
      if (diffDays >= 0 && diffDays < 7 && w.readiness !== null) {
        wellness7dSum += w.readiness;
        wellness7dCount += 1;
      }
    });

    const loadDatesSorted = Array.from(srpeByDate.keys()).sort();
    loadDatesSorted.forEach(iso => {
      const val = srpeByDate.get(iso) || 0;
      const diffDays = (todayMs - parseLocalDate(iso).getTime()) / msDay;
      if (diffDays >= 0 && diffDays < 7) acuteLoad += val;
      if (diffDays >= 0 && diffDays < 28) chronicLoad28 += val;
    });

    const firstLoadMs = loadDatesSorted.length > 0 ? parseLocalDate(loadDatesSorted[0]).getTime() : null;
    const historySpanDays = firstLoadMs != null ? Math.max(0, Math.floor((todayMs - firstLoadMs) / msDay)) : 0;
    const isCalibratingAcwr = loadDatesSorted.length > 0 && historySpanDays < 14;

    const chronicWeeklyAvg = chronicLoad28 / 4;
    const acwr = !isCalibratingAcwr && chronicWeeklyAvg > 0
      ? Math.round((acuteLoad / chronicWeeklyAvg) * 100) / 100
      : null;
    const avgReadiness7d = wellness7dCount > 0 ? Math.round(wellness7dSum / wellness7dCount) : null;

    // 4. Mejor 1RM histórico por ejercicio para el atleta
    const athRmsAll = (rmRecords || []).filter(r => r.userId === athlete.id && Number(r.weight) > 0);
    const bestByExKey = new Map();
    const displayNameByExKey = new Map();
    athRmsAll.forEach(r => {
      const rawName = String(r.exercise || '').trim();
      if (!rawName) return;
      const key = rawName.toLowerCase();
      bestByExKey.set(key, Math.max(bestByExKey.get(key) || 0, Number(r.weight) || 0));
      if (!displayNameByExKey.has(key)) displayNameByExKey.set(key, rawName);
    });

    const getBest1RMForName = (name) => {
      if (!name) return 0;
      const direct = bestByExKey.get(name.trim().toLowerCase());
      if (direct) return direct;
      for (const [k, v] of bestByExKey.entries()) {
        if (isSameExercise(k, name)) return v;
      }
      return 0;
    };

    // 5. Tonelaje (Carga Externa en kg) por fecha desde sesiones completadas/asistidas
    const tonnageByDate = new Map();
    const filterTonnageByExercise = mdMode === 'selected' && Boolean(exerciseName);
    let tonnage7d = 0;

    (sessions || []).forEach(s => {
      const comp = s.completions && s.completions[athlete.id];
      const attended = Array.isArray(s.attendees) && s.attendees.includes(athlete.id);
      if (!comp && !attended) return;
      // Si tiene registro de ejecución pero está marcada como justificada/no hecha, no sumar tonelaje
      if (comp && comp.status === 'justified' && !comp.completed) return;
      // Para evitar contar sesiones futuras sin completar, requerir completada o fecha <= hoy
      const iso = toLocalISODate(comp?.completedDate || s.date);
      if (!iso) return;
      if (!comp?.completed && iso > todayISO) return;

      const blocks = Array.isArray(s.blocks) ? s.blocks : [];
      let sessionKg = 0;

      blocks.forEach((block, bIdx) => {
        const exList = (Array.isArray(block.exercises) ? block.exercises : (block.exercises ? [block.exercises] : []))
          .map(normalizeExName)
          .filter(Boolean);
        if (exList.length === 0) return;

        exList.forEach((exName, eIdx) => {
          if (filterTonnageByExercise && !isSameExercise(exName, exerciseName)) return;

          const exKey = `${block.id || bIdx}_${eIdx}`;
          const actualW = Number(comp?.actualWeightsByExercise?.[exKey] || 0);
          const mdTodayW = Number(comp?.dailyMaxByExercise?.[exKey] || 0);
          const best1RM = getBest1RMForName(exName);
          const refBase = mdTodayW > 0 ? mdTodayW : best1RM;

          if (block.setScheme === 'variable' && Array.isArray(block.setDetails) && block.setDetails.length > 0) {
            block.setDetails.forEach(sd => {
              const reps = parseRepsNumber(sd.reps) || 1;
              const val = parseFloat(sd.value) || 0;
              let setKg = 0;
              if (sd.mode === 'kg' && val > 0) {
                setKg = val;
              } else if (val > 0 && refBase > 0) {
                setKg = (refBase * val) / 100;
              } else if (actualW > 0) {
                setKg = actualW;
              }
              if (setKg > 0 && reps > 0) sessionKg += setKg * reps;
            });
          } else {
            const sets = parseRepsNumber(block.sets) || 1;
            const reps = parseRepsNumber(block.reps) || 1;
            const pct = Number(block.percentage) || 0;
            const fixedKg = Number(block.fixedWeightKg) || 0;
            const unitKg =
              actualW > 0
                ? actualW
                : fixedKg > 0
                  ? fixedKg
                  : (pct > 0 && refBase > 0 ? (refBase * pct) / 100 : 0);
            if (unitKg > 0 && sets > 0 && reps > 0) {
              sessionKg += unitKg * sets * reps;
            }
          }
        });
      });

      if (sessionKg > 0) {
        const rounded = Math.round(sessionKg);
        tonnageByDate.set(iso, (tonnageByDate.get(iso) || 0) + rounded);
        const diffDays = (todayMs - parseLocalDate(iso).getTime()) / msDay;
        if (diffDays >= 0 && diffDays < 7) tonnage7d += rounded;
      }
    });

    // 6. Curva(s) de Máximo Diario (% 1RM) según mdMode
    const rmPool = mdMode === 'selected' && exerciseName
      ? athRmsAll.filter(r => isSameExercise(r.exercise, exerciseName))
      : athRmsAll;

    const mdByDate = new Map();
    const mdDetailsByDate = new Map(); // iso -> [{ exercise, weight, maxEx, pct }]
    const perExerciseMap = new Map();  // exKey -> { label, byDate: Map<iso, { pct, weight, maxEx }> }

    rmPool.forEach(r => {
      const iso = toLocalISODate(r.date);
      const rawName = String(r.exercise || '').trim();
      const key = rawName.toLowerCase();
      const maxEx = bestByExKey.get(key) || 0;
      const w = Number(r.weight) || 0;
      if (!iso || maxEx <= 0 || w <= 0) return;

      const pct = Math.round((w / maxEx) * 1000) / 10;
      mdByDate.set(iso, Math.max(mdByDate.get(iso) || 0, pct));

      if (!mdDetailsByDate.has(iso)) mdDetailsByDate.set(iso, []);
      mdDetailsByDate.get(iso).push({ exercise: rawName, weight: w, maxEx, pct });

      if (!perExerciseMap.has(key)) {
        perExerciseMap.set(key, {
          key,
          label: displayNameByExKey.get(key) || rawName,
          byDate: new Map()
        });
      }
      const existing = perExerciseMap.get(key).byDate.get(iso);
      if (!existing || pct > existing.pct) {
        perExerciseMap.get(key).byDate.set(iso, { pct, weight: w, maxEx });
      }
    });

    // Ordenar ejercicios por cantidad de registros (los más frecuentes primero, máx 8 líneas legibles)
    const perExerciseList = Array.from(perExerciseMap.values())
      .sort((a, b) => b.byDate.size - a.byDate.size)
      .slice(0, 8);

    // 7. Unificar fechas ordenadas (últimos 30 puntos con datos)
    const activeLoadMap = loadMode === 'tonnage' ? tonnageByDate : srpeByDate;
    const allDates = Array.from(
      new Set([...activeLoadMap.keys(), ...readinessByDate.keys(), ...mdByDate.keys()])
    )
      .sort()
      .slice(-30);

    const lastMdEntry = allDates.length > 0
      ? [...allDates].reverse().map(d => ({ date: d, pct: mdByDate.get(d), details: mdDetailsByDate.get(d) })).find(v => v.pct != null) || null
      : null;

    const usedExerciseLabel =
      mdMode === 'selected' && exerciseName
        ? exerciseName
        : mdMode === 'per_exercise'
          ? `Por ejercicio (${perExerciseList.length} ${perExerciseList.length === 1 ? 'ejercicio' : 'ejercicios'})`
          : `Todos los ejercicios (${perExerciseMap.size})`;

    return {
      allDates,
      labels: allDates.map(d => parseLocalDate(d).toLocaleDateString('es-ES', { day: '2-digit', month: '2-digit' })),
      loadSeries: allDates.map(d => activeLoadMap.get(d) || 0),
      readinessSeries: allDates.map(d => (readinessByDate.has(d) ? readinessByDate.get(d) : null)),
      mdSeries: allDates.map(d => (mdByDate.has(d) ? mdByDate.get(d) : null)),
      mdDetailsByDate,
      perExerciseSeries: perExerciseList.map((ex, idx) => ({
        label: ex.label,
        color: EXERCISE_LINE_PALETTE[idx % EXERCISE_LINE_PALETTE.length],
        data: allDates.map(d => (ex.byDate.has(d) ? ex.byDate.get(d).pct : null)),
        metaByIdx: allDates.map(d => ex.byDate.get(d) || null)
      })),
      acuteLoad,
      tonnage7d,
      acwr,
      isCalibratingAcwr,
      historySpanDays,
      avgReadiness7d,
      lastMdPct: lastMdEntry?.pct ?? null,
      lastMdSub: lastMdEntry?.details?.[0]
        ? `${lastMdEntry.details[0].exercise}: ${lastMdEntry.details[0].weight} kg / ${lastMdEntry.details[0].maxEx} kg`
        : 'Relación respecto al 1RM histórico del ejercicio',
      usedExerciseLabel,
      totalExercisesWithRm: perExerciseMap.size
    };
  }, [athlete, exerciseName, rmRecords, wellnessLogs, sessions, mdMode, loadMode]);

  useEffect(() => {
    if (!canvasRef.current || !metrics || metrics.allDates.length === 0) return;
    if (chartRef.current) {
      chartRef.current.destroy();
      chartRef.current = null;
    }

    const loadUnit = loadMode === 'tonnage' ? 'kg' : 'AU';
    const loadLabel = loadMode === 'tonnage' ? 'Tonelaje Sesión (kg)' : 'Carga Sesión (AU)';

    const datasets = [
      {
        type: 'bar',
        label: loadLabel,
        data: metrics.loadSeries,
        backgroundColor: loadMode === 'tonnage' ? 'rgba(99, 102, 241, 0.30)' : 'rgba(56, 189, 248, 0.28)',
        borderColor: loadMode === 'tonnage' ? 'rgba(129, 140, 248, 0.8)' : 'rgba(56, 189, 248, 0.7)',
        borderWidth: 1,
        borderRadius: 6,
        yAxisID: 'yLoad'
      },
      {
        type: 'line',
        label: 'Wellness / Readiness (%)',
        data: metrics.readinessSeries,
        borderColor: '#10b981',
        backgroundColor: 'rgba(16, 185, 129, 0.12)',
        borderWidth: 2.5,
        pointRadius: 4,
        tension: 0.25,
        spanGaps: true,
        yAxisID: 'yPct'
      }
    ];

    if (mdMode === 'per_exercise' && metrics.perExerciseSeries.length > 0) {
      metrics.perExerciseSeries.forEach(s => {
        datasets.push({
          type: 'line',
          label: `${s.label} (% 1RM)`,
          data: s.data,
          borderColor: s.color,
          backgroundColor: `${s.color}25`,
          borderWidth: 2.2,
          pointRadius: 4.5,
          tension: 0.2,
          spanGaps: true,
          yAxisID: 'yPct',
          _metaByIdx: s.metaByIdx
        });
      });
    } else {
      datasets.push({
        type: 'line',
        label: mdMode === 'selected' && exerciseName ? `MD: ${exerciseName} (% 1RM)` : 'Máximo Diario (% 1RM)',
        data: metrics.mdSeries,
        borderColor: '#f59e0b',
        backgroundColor: 'rgba(245, 158, 11, 0.15)',
        borderWidth: 2.5,
        pointRadius: 5,
        tension: 0.2,
        spanGaps: true,
        yAxisID: 'yPct',
        _isCombinedMd: true
      });
    }

    chartRef.current = new Chart(canvasRef.current, {
      data: {
        labels: metrics.labels,
        datasets
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        interaction: { mode: 'index', intersect: false },
        plugins: {
          legend: {
            labels: { color: '#cbd5e1', font: { size: 11, weight: 'bold' }, boxWidth: 14 }
          },
          tooltip: {
            callbacks: {
              label: (ctx) => {
                const ds = ctx.dataset;
                const val = ctx.parsed.y;
                if (val == null) return null;
                if (ds.yAxisID === 'yLoad') {
                  return `${ds.label}: ${val.toLocaleString('es-ES')} ${loadUnit}`;
                }
                if (ds._metaByIdx) {
                  const meta = ds._metaByIdx[ctx.dataIndex];
                  if (meta) {
                    return `${ds.label}: ${val}% (${meta.weight} kg / 1RM ${meta.maxEx} kg)`;
                  }
                }
                if (ds._isCombinedMd) {
                  const iso = metrics.allDates[ctx.dataIndex];
                  const details = metrics.mdDetailsByDate.get(iso) || [];
                  if (details.length > 0) {
                    const summary = details
                      .slice(0, 3)
                      .map(d => `${d.exercise}: ${d.weight} kg (${d.pct}%)`)
                      .join(' · ');
                    return `MD: ${summary}`;
                  }
                }
                return `${ds.label}: ${val}%`;
              }
            }
          }
        },
        scales: {
          x: {
            ticks: { color: '#94a3b8', font: { size: 10 } },
            grid: { color: 'rgba(51, 65, 85, 0.3)' }
          },
          yPct: {
            type: 'linear',
            position: 'left',
            min: 40,
            max: 115,
            ticks: { color: '#cbd5e1', font: { size: 10 }, callback: v => `${v}%` },
            grid: { color: 'rgba(51, 65, 85, 0.35)' }
          },
          yLoad: {
            type: 'linear',
            position: 'right',
            min: 0,
            ticks: {
              color: loadMode === 'tonnage' ? '#a5b4fc' : '#38bdf8',
              font: { size: 10 },
              callback: v => `${v} ${loadUnit}`
            },
            grid: { drawOnChartArea: false }
          }
        }
      }
    });

    return () => {
      if (chartRef.current) {
        chartRef.current.destroy();
        chartRef.current = null;
      }
    };
  }, [metrics, mdMode, loadMode, exerciseName]);

  if (!athlete) {
    return (
      <div className="bg-slate-900 border border-slate-800 rounded-3xl p-8 text-center text-xs text-slate-400">
        Selecciona un atleta arriba para ver el cruce de Carga (ACWR), Wellness y Máximos Diarios.
      </div>
    );
  }

  const acwrStatus =
    metrics?.isCalibratingAcwr
      ? { label: `En calibración (${metrics.historySpanDays}d / 14d mín.)`, color: 'text-sky-400', bg: 'border-sky-500/40' }
      : metrics?.acwr == null
        ? { label: 'Sin base 28d', color: 'text-slate-400', bg: 'border-slate-800' }
        : metrics.acwr >= 0.8 && metrics.acwr <= 1.3
          ? { label: 'Zona Segura (0.8–1.3)', color: 'text-emerald-400', bg: 'border-emerald-500/40' }
          : metrics.acwr > 1.5
            ? { label: 'Pico de Sobrecarga (>1.5)', color: 'text-red-400', bg: 'border-red-500/50' }
            : { label: 'Precaución', color: 'text-amber-400', bg: 'border-amber-500/40' };

  return (
    <div className="bg-slate-900 border border-slate-800 rounded-3xl p-5 sm:p-6 shadow-xl space-y-5 animate-in fade-in duration-150">
      {/* Cabecera + Controles de visualización */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 pb-3 border-b border-slate-800">
        <div>
          <h4 className="text-base font-black text-white flex items-center gap-2">
            <Activity className="w-5 h-5 text-emerald-400 shrink-0" />
            <span>Monitor Integrado: Carga vs. Wellness vs. Máximo Diario (MD)</span>
          </h4>
          <p className="text-xs text-slate-400 mt-0.5">
            Atleta: <strong className="text-white">{athlete.name}</strong> · Curva MD:{' '}
            <strong className="text-amber-300">{metrics?.usedExerciseLabel}</strong>
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* Selector de Curva MD */}
          <div className="inline-flex items-center bg-slate-950 border border-slate-800 rounded-xl p-1 gap-1">
            <span className="px-1.5 text-[10px] font-bold uppercase text-slate-500 hidden sm:inline-flex items-center gap-1">
              <Layers className="w-3 h-3" />
              MD
            </span>
            <button
              type="button"
              onClick={() => setMdMode('all_combined')}
              className={`px-2.5 py-1 rounded-lg text-[11px] font-bold transition-colors ${
                mdMode === 'all_combined'
                  ? 'bg-amber-500/20 text-amber-300 border border-amber-500/40'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              Todos
            </button>
            <button
              type="button"
              onClick={() => setMdMode('per_exercise')}
              className={`px-2.5 py-1 rounded-lg text-[11px] font-bold transition-colors ${
                mdMode === 'per_exercise'
                  ? 'bg-purple-500/20 text-purple-300 border border-purple-500/40'
                  : 'text-slate-400 hover:text-white'
              }`}
              title="Dibuja una línea independiente por cada ejercicio con 1RM/MD"
            >
              Por ejercicio
            </button>
            {exerciseName && (
              <button
                type="button"
                onClick={() => setMdMode('selected')}
                className={`px-2.5 py-1 rounded-lg text-[11px] font-bold transition-colors max-w-[150px] truncate ${
                  mdMode === 'selected'
                    ? 'bg-sky-500/20 text-sky-300 border border-sky-500/40'
                    : 'text-slate-400 hover:text-white'
                }`}
                title={`Filtrar solo ${exerciseName}`}
              >
                Solo {exerciseName.split('(')[0].trim()}
              </button>
            )}
          </div>

          {/* Selector de tipo de barras (sRPE AU vs Tonelaje kg) */}
          <div className="inline-flex items-center bg-slate-950 border border-slate-800 rounded-xl p-1 gap-1">
            <button
              type="button"
              onClick={() => setLoadMode('srpe')}
              className={`px-2.5 py-1 rounded-lg text-[11px] font-bold transition-colors inline-flex items-center gap-1 ${
                loadMode === 'srpe'
                  ? 'bg-sky-500/20 text-sky-300 border border-sky-500/40'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              <Flame className="w-3 h-3" />
              <span>sRPE (AU)</span>
            </button>
            <button
              type="button"
              onClick={() => setLoadMode('tonnage')}
              className={`px-2.5 py-1 rounded-lg text-[11px] font-bold transition-colors inline-flex items-center gap-1 ${
                loadMode === 'tonnage'
                  ? 'bg-indigo-500/20 text-indigo-300 border border-indigo-500/40'
                  : 'text-slate-400 hover:text-white'
              }`}
              title="Volumen total levantado (series × reps × kg)"
            >
              <Dumbbell className="w-3 h-3" />
              <span>Tonelaje (kg)</span>
            </button>
          </div>
        </div>
      </div>

      {/* KPIs Científicos */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div className={`p-3.5 rounded-2xl bg-slate-950 border ${acwrStatus.bg}`}>
          <div className="flex items-center justify-between">
            <span className="text-[10px] font-bold uppercase text-slate-400">
              {loadMode === 'tonnage' ? 'Tonelaje Semanal (7d) & ACWR' : 'Ratio ACWR (7d / 28d)'}
            </span>
            {metrics?.isCalibratingAcwr
              ? <Clock className="w-4 h-4 text-sky-400" />
              : <Flame className="w-4 h-4 text-sky-400" />}
          </div>
          <p className={`text-xl font-mono font-black mt-1 ${acwrStatus.color}`}>
            {loadMode === 'tonnage'
              ? `${(metrics?.tonnage7d || 0).toLocaleString('es-ES')} kg`
              : metrics?.isCalibratingAcwr
                ? 'Calibrando'
                : metrics?.acwr != null
                  ? metrics.acwr.toFixed(2)
                  : '--'}
          </p>
          <p className="text-[10px] text-slate-400 mt-0.5">
            {acwrStatus.label} · 7d: {metrics?.acuteLoad || 0} AU
          </p>
        </div>

        <div className="p-3.5 rounded-2xl bg-slate-950 border border-slate-800">
          <div className="flex items-center justify-between">
            <span className="text-[10px] font-bold uppercase text-slate-400">Readiness Promedio (7d)</span>
            {metrics?.avgReadiness7d != null && metrics.avgReadiness7d < 65
              ? <AlertTriangle className="w-4 h-4 text-amber-400" />
              : <CheckCircle2 className="w-4 h-4 text-emerald-400" />}
          </div>
          <p className={`text-xl font-mono font-black mt-1 ${
            metrics?.avgReadiness7d == null
              ? 'text-slate-500'
              : metrics.avgReadiness7d >= 75
                ? 'text-emerald-400'
                : metrics.avgReadiness7d >= 60
                  ? 'text-amber-400'
                  : 'text-red-400'
          }`}>
            {metrics?.avgReadiness7d != null ? `${metrics.avgReadiness7d}%` : '--'}
          </p>
          <p className="text-[10px] text-slate-400 mt-0.5">Sueño, energía, estrés, DOMS, ánimo e hidratación</p>
        </div>

        <div className="p-3.5 rounded-2xl bg-slate-950 border border-slate-800">
          <div className="flex items-center justify-between">
            <span className="text-[10px] font-bold uppercase text-slate-400">Último MD / 1RM Registrado</span>
            <TrendingUp className="w-4 h-4 text-amber-400" />
          </div>
          <p className="text-xl font-mono font-black text-amber-400 mt-1">
            {metrics?.lastMdPct != null ? `${metrics.lastMdPct}%` : '--'}
          </p>
          <p className="text-[10px] text-slate-400 mt-0.5 truncate" title={metrics?.lastMdSub}>
            {metrics?.lastMdSub}
          </p>
        </div>
      </div>

      {/* Gráfico Combinado */}
      {!metrics || metrics.allDates.length === 0 ? (
        <div className="py-12 text-center text-xs text-slate-500 bg-slate-950/60 rounded-2xl border border-slate-800">
          Aún no hay registros de Wellness, {loadMode === 'tonnage' ? 'sesiones con kilos' : 'sRPE'} o 1RM/MD suficientes para este atleta.
        </div>
      ) : (
        <div className="h-72 sm:h-80 w-full bg-slate-950/50 rounded-2xl p-3 border border-slate-800">
          <canvas ref={canvasRef} />
        </div>
      )}
    </div>
  );
};
