import React, { useEffect, useRef, useMemo } from 'react';
import {
  Chart,
  BarController,
  CategoryScale,
  LinearScale,
  BarElement,
  Tooltip,
  Legend
} from 'chart.js';

Chart.register(
  BarController,
  CategoryScale,
  LinearScale,
  BarElement,
  Tooltip,
  Legend
);

const extractSetsRepsMultiplier = (notes = '') => {
  if (!notes || typeof notes !== 'string') return 12; // 3x4 estimado base por bloque
  const match = notes.match(/(\d{1,2})\s*[xX×]\s*(\d{1,2})/);
  if (match) {
    const sets = parseInt(match[1], 10) || 3;
    const reps = parseInt(match[2], 10) || 4;
    return Math.min(sets * reps, 60);
  }
  return 12;
};

export const VolumeBarChart = ({ sessions = [], rmRecords = [], powerRecords = [] }) => {
  const canvasRef = useRef(null);
  const chartInstanceRef = useRef(null);

  // Mapa rápido de mejor 1RM por atleta+ejercicio para estimar tonelaje real de bloques con %1RM
  const bestRMByUserEx = useMemo(() => {
    const map = {};
    rmRecords.forEach(r => {
      const key = `${r.userId}:::${String(r.exercise || '').trim().toLowerCase()}`;
      const w = parseFloat(r.weight) || 0;
      if (!map[key] || w > map[key]) map[key] = w;
    });
    return map;
  }, [rmRecords]);

  // Calcular las últimas 6 semanas (Lunes a Domingo)
  const weeklyData = useMemo(() => {
    const weeks = [];
    const now = new Date();

    for (let i = 5; i >= 0; i--) {
      const d = new Date(now);
      d.setDate(d.getDate() - i * 7);
      const dayOfWeek = d.getDay() === 0 ? 7 : d.getDay();
      const startOfWeek = new Date(d);
      startOfWeek.setDate(d.getDate() - dayOfWeek + 1);
      startOfWeek.setHours(0, 0, 0, 0);

      const endOfWeek = new Date(startOfWeek);
      endOfWeek.setDate(startOfWeek.getDate() + 6);
      endOfWeek.setHours(23, 59, 59, 999);

      const label = `Sem ${startOfWeek.getDate()}/${startOfWeek.getMonth() + 1}`;
      let volumeKg = 0;
      let sessionCount = 0;
      let testsCount = 0;

      sessions.forEach(s => {
        const sDate = s.date?.toDate ? s.date.toDate() : new Date(s.date || 0);
        if (sDate >= startOfWeek && sDate <= endOfWeek) {
          sessionCount++;
          const attendees = Array.isArray(s.attendees) && s.attendees.length > 0 ? s.attendees : ['default'];
          const blocks = Array.isArray(s.blocks) ? s.blocks : [];

          if (blocks.length > 0) {
            blocks.forEach(b => {
              const totalReps = extractSetsRepsMultiplier(b.notes);
              const pct = (parseFloat(b.percentage) || 75) / 100;
              const exList = Array.isArray(b.exercises) ? b.exercises : [];

              exList.forEach(rawEx => {
                const exName = typeof rawEx === 'string' ? rawEx : (rawEx?.name || '');
                const cleanEx = exName.trim().toLowerCase();
                attendees.forEach(uid => {
                  const athleteRM = bestRMByUserEx[`${uid}:::${cleanEx}`] || 80;
                  volumeKg += athleteRM * pct * totalReps;
                });
              });
            });
          } else if (Array.isArray(s.exercises)) {
            volumeKg += s.exercises.length * attendees.length * 60 * 10;
          }
        }
      });

      rmRecords.forEach(r => {
        const rDate = r.date?.toDate ? r.date.toDate() : new Date(r.date || 0);
        if (rDate >= startOfWeek && rDate <= endOfWeek) {
          testsCount++;
          volumeKg += (parseFloat(r.weight) || 0) * 3;
        }
      });

      powerRecords.forEach(p => {
        const pDate = p.date?.toDate ? p.date.toDate() : new Date(p.date || 0);
        if (pDate >= startOfWeek && pDate <= endOfWeek) {
          testsCount++;
          const load = parseFloat(p.load || p.weight) || 0;
          if (load > 0) volumeKg += load * 3;
        }
      });

      weeks.push({
        label,
        volumeTons: Math.round((volumeKg / 1000) * 100) / 100,
        volumeKg: Math.round(volumeKg),
        sessionCount,
        testsCount
      });
    }

    return weeks;
  }, [sessions, rmRecords, powerRecords, bestRMByUserEx]);

  useEffect(() => {
    if (!canvasRef.current) return;
    const ctx = canvasRef.current.getContext('2d');
    if (!ctx) return;

    if (chartInstanceRef.current) {
      chartInstanceRef.current.destroy();
    }

    const labels = weeklyData.map(w => w.label);
    const data = weeklyData.map(w => w.volumeTons);

    const gradient = ctx.createLinearGradient(0, 0, 0, 240);
    gradient.addColorStop(0, 'rgba(239, 68, 68, 0.92)');
    gradient.addColorStop(1, 'rgba(220, 38, 38, 0.28)');

    chartInstanceRef.current = new Chart(ctx, {
      type: 'bar',
      data: {
        labels,
        datasets: [
          {
            label: 'Volumen Estimado (Toneladas)',
            data,
            backgroundColor: gradient,
            borderColor: '#ef4444',
            borderWidth: 1.5,
            borderRadius: 8,
            maxBarThickness: 44,
            hoverBackgroundColor: '#ef4444'
          }
        ]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        animation: { duration: 500 },
        plugins: {
          legend: { display: false },
          tooltip: {
            backgroundColor: '#0f172a',
            titleColor: '#ffffff',
            bodyColor: '#e2e8f0',
            borderColor: '#334155',
            borderWidth: 1,
            padding: 10,
            cornerRadius: 10,
            callbacks: {
              label: (context) => {
                const item = weeklyData[context.dataIndex];
                return [
                  `Tonelaje est.: ${item?.volumeTons || 0} t (${(item?.volumeKg || 0).toLocaleString('es-ES')} kg)`,
                  `Sesiones: ${item?.sessionCount || 0}  |  Tests/PRs: ${item?.testsCount || 0}`
                ];
              }
            }
          }
        },
        scales: {
          x: {
            grid: { display: false },
            ticks: { color: '#94a3b8', font: { family: 'Inter', size: 11, weight: '600' } }
          },
          y: {
            grid: { color: 'rgba(148, 163, 184, 0.12)' },
            ticks: {
              color: '#64748b',
              font: { family: 'Inter', size: 11 },
              callback: (val) => `${val} t`
            },
            suggestedMax: Math.max(0.5, ...data) * 1.2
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
  }, [weeklyData]);

  return (
    <div className="w-full h-60 relative">
      <canvas ref={canvasRef} />
    </div>
  );
};
