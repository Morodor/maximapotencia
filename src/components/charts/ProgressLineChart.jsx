import React, { useEffect, useRef } from 'react';
import {
  Chart,
  LineController,
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  Filler,
  Tooltip,
  Legend
} from 'chart.js';
import { parseLocalDate, toLocalISODate } from '../../utils/dateUtils';

Chart.register(
  LineController,
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  Filler,
  Tooltip,
  Legend
);

export const PROGRESS_SERIES_COLORS = [
  '#ef4444', // Red
  '#38bdf8', // Sky
  '#10b981', // Emerald
  '#f59e0b', // Amber
  '#a855f7', // Purple
  '#ec4899', // Pink
  '#06b6d4', // Cyan
  '#84cc16'  // Lime
];

const formatShortDate = (rawDate, idx) => {
  const d = parseLocalDate(rawDate, null);
  if (!d || Number.isNaN(d.getTime()) || d.getTime() === 0) {
    return `Test #${idx + 1}`;
  }
  return d.toLocaleDateString('es-ES', { day: '2-digit', month: 'short' });
};

export const ProgressLineChart = ({
  records = [],
  exerciseName = 'Ejercicio',
  series = null
}) => {
  const canvasRef = useRef(null);
  const chartInstanceRef = useRef(null);

  const isMultiMode = Array.isArray(series) && series.length > 0;
  const hasAnyData = isMultiMode
    ? series.some(s => Array.isArray(s.records) && s.records.length > 0)
    : records.length > 0;

  useEffect(() => {
    if (!canvasRef.current || !hasAnyData) return;

    const ctx = canvasRef.current.getContext('2d');
    if (!ctx) return;

    if (chartInstanceRef.current) {
      chartInstanceRef.current.destroy();
    }

    let labels = [];
    let datasets = [];
    let allNumericValues = [];

    if (!isMultiMode) {
      // Modo Individual: mantiene cada evaluación cronológicamente (incluso si hay más de 1 en el mismo día)
      const sorted = [...records].sort((a, b) => parseLocalDate(a.date) - parseLocalDate(b.date));
      labels = sorted.map((r, i) => formatShortDate(r.date, i));
      const data = sorted.map(r => Number(r.weight) || 0);
      allNumericValues = data;

      const gradient = ctx.createLinearGradient(0, 0, 0, 300);
      gradient.addColorStop(0, 'rgba(239, 68, 68, 0.35)');
      gradient.addColorStop(1, 'rgba(239, 68, 68, 0.0)');

      datasets = [
        {
          label: `${exerciseName} (kg)`,
          data,
          borderColor: '#ef4444',
          backgroundColor: gradient,
          borderWidth: 3,
          fill: true,
          tension: 0.32,
          pointRadius: 5,
          pointHoverRadius: 8,
          pointBackgroundColor: '#ef4444',
          pointBorderColor: '#ffffff',
          pointBorderWidth: 2
        }
      ];
    } else {
      // Modo Comparación Multi-Serie (2+ ejercicios o 2+ atletas alineados por fecha local YYYY-MM-DD)
      const dateKeySet = new Set();
      const seriesDayMaps = series.map((s) => {
        const dayMap = new Map();
        (s.records || []).forEach((r) => {
          const d = parseLocalDate(r.date, null);
          if (!d || Number.isNaN(d.getTime()) || d.getTime() === 0) return;
          const iso = toLocalISODate(d);
          const w = Number(r.weight) || 0;
          if (w <= 0) return;
          dateKeySet.add(iso);
          // Si hay varias pruebas ese mismo día en modo comparativo, conservar la mejor marca del día
          const prev = dayMap.get(iso);
          if (prev === undefined || w > prev) {
            dayMap.set(iso, w);
          }
        });
        return dayMap;
      });

      const sortedIsoDates = Array.from(dateKeySet).sort((a, b) => a.localeCompare(b));
      labels = sortedIsoDates.map((iso, i) => formatShortDate(iso, i));

      datasets = series.map((s, idx) => {
        const color = s.color || PROGRESS_SERIES_COLORS[idx % PROGRESS_SERIES_COLORS.length];
        const dayMap = seriesDayMaps[idx];
        const data = sortedIsoDates.map((iso) => {
          const val = dayMap.has(iso) ? dayMap.get(iso) : null;
          if (val !== null) allNumericValues.push(val);
          return val;
        });

        return {
          label: s.label || `Serie ${idx + 1}`,
          data,
          borderColor: color,
          backgroundColor: `${color}22`,
          borderWidth: 2.8,
          fill: false,
          spanGaps: true,
          tension: 0.3,
          pointRadius: 4.5,
          pointHoverRadius: 7.5,
          pointBackgroundColor: color,
          pointBorderColor: '#ffffff',
          pointBorderWidth: 1.5
        };
      });
    }

    const minVal = allNumericValues.length > 0 ? Math.min(...allNumericValues) : 0;
    const maxVal = allNumericValues.length > 0 ? Math.max(...allNumericValues) : 100;

    chartInstanceRef.current = new Chart(ctx, {
      type: 'line',
      data: {
        labels,
        datasets
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        interaction: {
          mode: isMultiMode ? 'index' : 'nearest',
          intersect: false
        },
        animation: { duration: 450 },
        plugins: {
          legend: {
            display: isMultiMode && datasets.length > 1,
            position: 'top',
            labels: {
              color: '#cbd5e1',
              usePointStyle: true,
              pointStyle: 'circle',
              boxWidth: 8,
              boxHeight: 8,
              padding: 14,
              font: { family: 'Inter', size: 11, weight: 'bold' }
            }
          },
          tooltip: {
            backgroundColor: '#0f172a',
            titleColor: '#ffffff',
            bodyColor: '#e2e8f0',
            borderColor: '#334155',
            borderWidth: 1,
            padding: 10,
            cornerRadius: 8,
            callbacks: {
              label: (context) => {
                if (context.raw === null || context.raw === undefined) return null;
                return isMultiMode
                  ? ` ${context.dataset.label}: ${context.raw} kg`
                  : `Marca: ${context.raw} kg`;
              }
            }
          }
        },
        scales: {
          x: {
            grid: { color: '#1e293b' },
            ticks: { color: '#64748b', font: { family: 'Inter', size: 11 } }
          },
          y: {
            grid: { color: '#1e293b' },
            ticks: {
              color: '#64748b',
              font: { family: 'Inter', size: 11 },
              callback: (val) => `${val} kg`
            },
            suggestedMin: Math.max(0, minVal - 10),
            suggestedMax: maxVal + 10
          }
        }
      }
    });

    return () => {
      if (chartInstanceRef.current) {
        chartInstanceRef.current.destroy();
        chartInstanceRef.current = null;
      }
    };
  }, [records, exerciseName, series, isMultiMode, hasAnyData]);

  if (!hasAnyData) {
    return (
      <div className="h-64 flex flex-col items-center justify-center bg-slate-950/60 rounded-xl border border-dashed border-slate-800 p-6 text-center">
        <p className="text-sm font-semibold text-slate-400">Sin historial suficiente</p>
        <p className="text-xs text-slate-500 mt-1">
          {isMultiMode
            ? 'Selecciona al menos 2 ejercicios o atletas que tengan marcas de 1RM registradas.'
            : 'Registra al menos una marca de 1RM para este ejercicio.'}
        </p>
      </div>
    );
  }

  return (
    <div className="relative w-full h-80 bg-slate-950/80 rounded-xl border border-slate-800/80 p-3">
      <canvas ref={canvasRef} />
    </div>
  );
};
