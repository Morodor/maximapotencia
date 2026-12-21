// src/components/charts/LoadWellnessMDChart.jsx
import React, { useEffect, useMemo, useRef } from 'react';
import Chart from 'chart.js/auto';
import { parseLocalDate, toLocalISODate } from '../../utils/dateUtils';
import { isSameExercise } from '../../utils/vbtAnalysis';
import { Activity, Flame, TrendingUp, AlertTriangle, CheckCircle2 } from 'lucide-react';

export const LoadWellnessMDChart = ({
  athlete,
  exerciseName,
  rmRecords = [],
  wellnessLogs = [],
  sessions = []
}) => {
  const canvasRef = useRef(null);
  const chartRef = useRef(null);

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

    // 2. ACWR (Carga aguda 7d vs Carga crónica semanal promedio 28d)
    const msDay = 86400000;
    const todayMs = parseLocalDate(todayISO).getTime();
    let acuteLoad = 0;
    let chronicLoad28 = 0;
    let wellness7dSum = 0;
    let wellness7dCount = 0;

    athWellness.forEach(w => {
      const diffDays = (todayMs - parseLocalDate(w.iso).getTime()) / msDay;
      if (diffDays >= 0 && diffDays < 7) {
        acuteLoad += w.load;
        if (w.readiness !== null) {
          wellness7dSum += w.readiness;
          wellness7dCount += 1;
        }
      }
      if (diffDays >= 0 && diffDays < 28) {
        chronicLoad28 += w.load;
      }
    });

    const chronicWeeklyAvg = chronicLoad28 / 4;
    const acwr = chronicWeeklyAvg > 0 ? Math.round((acuteLoad / chronicWeeklyAvg) * 100) / 100 : null;
    const avgReadiness7d = wellness7dCount > 0 ? Math.round(wellness7dSum / wellness7dCount) : null;

    // 3. Curva de Máximo Diario (% del 1RM histórico del ejercicio o de todos los ejercicios si no hay match)
    const athRmsAll = (rmRecords || []).filter(r => r.userId === athlete.id);
    const athRmsEx = exerciseName
      ? athRmsAll.filter(r => isSameExercise(r.exercise, exerciseName))
      : athRmsAll;
    const rmPool = athRmsEx.length > 0 ? athRmsEx : athRmsAll;

    // Calcular mejor 1RM histórico por ejercicio para normalizar cada punto a % 1RM
    const bestByEx = new Map();
    rmPool.forEach(r => {
      const key = String(r.exercise || '').trim().toLowerCase();
      bestByEx.set(key, Math.max(bestByEx.get(key) || 0, Number(r.weight) || 0));
    });

    const mdByDate = new Map();
    rmPool.forEach(r => {
      const iso = toLocalISODate(r.date);
      const key = String(r.exercise || '').trim().toLowerCase();
      const maxEx = bestByEx.get(key) || 0;
      const w = Number(r.weight) || 0;
      if (iso && maxEx > 0 && w > 0) {
        const pct = Math.round((w / maxEx) * 1000) / 10;
        mdByDate.set(iso, Math.max(mdByDate.get(iso) || 0, pct));
      }
    });

    // Complementar con sesiones donde el atleta anotó sRPE sin wellness log
    const loadByDate = new Map();
    const readinessByDate = new Map();
    athWellness.forEach(w => {
      if (w.load > 0) loadByDate.set(w.iso, (loadByDate.get(w.iso) || 0) + w.load);
      if (w.readiness !== null) readinessByDate.set(w.iso, w.readiness);
    });

    (sessions || []).forEach(s => {
      const comp = s.completions && s.completions[athlete.id];
      if (!comp) return;
      const iso = toLocalISODate(comp.completedDate || s.date);
      if (iso && Number(comp.sRpe) > 0 && !loadByDate.has(iso)) {
        loadByDate.set(iso, Math.round(Number(comp.sRpe) * 60));
      }
    });

    // Unificar fechas ordenadas (últimos 30 puntos con datos)
    const allDates = Array.from(
      new Set([...loadByDate.keys(), ...readinessByDate.keys(), ...mdByDate.keys()])
    )
      .sort()
      .slice(-30);

    const lastMdPct = allDates.length > 0
      ? [...allDates].reverse().map(d => mdByDate.get(d)).find(v => v != null) ?? null
      : null;

    return {
      allDates,
      labels: allDates.map(d => parseLocalDate(d).toLocaleDateString('es-ES', { day: '2-digit', month: '2-digit' })),
      loadSeries: allDates.map(d => loadByDate.get(d) || 0),
      readinessSeries: allDates.map(d => (readinessByDate.has(d) ? readinessByDate.get(d) : null)),
      mdSeries: allDates.map(d => (mdByDate.has(d) ? mdByDate.get(d) : null)),
      acuteLoad,
      acwr,
      avgReadiness7d,
      lastMdPct,
      usedExerciseLabel: athRmsEx.length > 0 && exerciseName ? exerciseName : 'Todos los ejercicios'
    };
  }, [athlete, exerciseName, rmRecords, wellnessLogs, sessions]);

  useEffect(() => {
    if (!canvasRef.current || !metrics || metrics.allDates.length === 0) return;
    if (chartRef.current) {
      chartRef.current.destroy();
      chartRef.current = null;
    }

    chartRef.current = new Chart(canvasRef.current, {
      data: {
        labels: metrics.labels,
        datasets: [
          {
            type: 'bar',
            label: 'Carga Sesión (AU)',
            data: metrics.loadSeries,
            backgroundColor: 'rgba(56, 189, 248, 0.28)',
            borderColor: 'rgba(56, 189, 248, 0.7)',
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
          },
          {
            type: 'line',
            label: 'Máximo Diario (% 1RM)',
            data: metrics.mdSeries,
            borderColor: '#f59e0b',
            backgroundColor: 'rgba(245, 158, 11, 0.15)',
            borderWidth: 2.5,
            pointRadius: 5,
            tension: 0.2,
            spanGaps: true,
            yAxisID: 'yPct'
          }
        ]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        interaction: { mode: 'index', intersect: false },
        plugins: {
          legend: {
            labels: { color: '#cbd5e1', font: { size: 11, weight: 'bold' } }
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
            ticks: { color: '#38bdf8', font: { size: 10 }, callback: v => `${v} AU` },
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
  }, [metrics]);

  if (!athlete) {
    return (
      <div className="bg-slate-900 border border-slate-800 rounded-3xl p-8 text-center text-xs text-slate-400">
        Selecciona un atleta arriba para ver el cruce de Carga (ACWR), Wellness y Máximos Diarios.
      </div>
    );
  }

  const acwrStatus =
    metrics?.acwr == null
      ? { label: 'Sin base 28d', color: 'text-slate-400', bg: 'border-slate-800' }
      : metrics.acwr >= 0.8 && metrics.acwr <= 1.3
        ? { label: 'Zona Segura (0.8–1.3)', color: 'text-emerald-400', bg: 'border-emerald-500/40' }
        : metrics.acwr > 1.5
          ? { label: 'Pico de Sobrecarga (>1.5)', color: 'text-red-400', bg: 'border-red-500/50' }
          : { label: 'Precaución', color: 'text-amber-400', bg: 'border-amber-500/40' };

  return (
    <div className="bg-slate-900 border border-slate-800 rounded-3xl p-5 sm:p-6 shadow-xl space-y-5 animate-in fade-in duration-150">
      <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-slate-800">
        <div>
          <h4 className="text-base font-black text-white flex items-center gap-2">
            <Activity className="w-5 h-5 text-emerald-400" />
            <span>Monitor Integrado: Carga (AU) vs. Wellness vs. Máximo Diario (MD)</span>
          </h4>
          <p className="text-xs text-slate-400">
            Atleta: <strong className="text-white">{athlete.name}</strong> · Curva MD: <strong className="text-amber-300">{metrics?.usedExerciseLabel}</strong>
          </p>
        </div>
      </div>

      {/* KPIs Científicos */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div className={`p-3.5 rounded-2xl bg-slate-950 border ${acwrStatus.bg}`}>
          <div className="flex items-center justify-between">
            <span className="text-[10px] font-bold uppercase text-slate-400">Ratio ACWR (7d / 28d)</span>
            <Flame className="w-4 h-4 text-sky-400" />
          </div>
          <p className={`text-xl font-mono font-black mt-1 ${acwrStatus.color}`}>
            {metrics?.acwr != null ? metrics.acwr.toFixed(2) : '--'}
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
          <p className="text-[10px] text-slate-400 mt-0.5">Relación respecto al 1RM histórico del ejercicio</p>
        </div>
      </div>

      {/* Gráfico Combinado */}
      {!metrics || metrics.allDates.length === 0 ? (
        <div className="py-12 text-center text-xs text-slate-500 bg-slate-950/60 rounded-2xl border border-slate-800">
          Aún no hay registros de Wellness, sRPE o 1RM/MD suficientes para este atleta.
        </div>
      ) : (
        <div className="h-72 sm:h-80 w-full bg-slate-950/50 rounded-2xl p-3 border border-slate-800">
          <canvas ref={canvasRef} />
        </div>
      )}
    </div>
  );
};
