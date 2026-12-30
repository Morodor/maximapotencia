// src/components/power/JumpAssessmentPanel.jsx
import React, { useMemo, useState, useEffect, useRef } from 'react';
import Chart from 'chart.js/auto';
import { useApp } from '../../context/AppContext';
import { calculateSayersPeakPower, calculateElasticityIndex, isSameExercise } from '../../utils/vbtAnalysis';
import { parseLocalDate, toLocalISODate } from '../../utils/dateUtils';
import {
  Activity,
  TrendingUp,
  Save,
  Trash2,
  Zap,
  Target,
  Award,
  ArrowUpRight,
  Plus,
  ChevronUp,
  Dumbbell,
  User
} from 'lucide-react';
import { getExerciseVbtModel } from '../../utils/videoVbtEngine';

export const JumpAssessmentPanel = () => {
  const {
    athletes,
    rmRecords,
    powerRecords,
    addPowerRecord,
    deletePowerRecord,
    isSuperAdmin,
    canInviteInActiveGym,
    isFreeSoloPlan,
    linkedAthlete
  } = useApp();

  const isStaffInActiveGym = Boolean(isSuperAdmin || canInviteInActiveGym || isFreeSoloPlan);
  const selectableAthletes = isStaffInActiveGym
    ? athletes
    : (linkedAthlete ? athletes.filter(a => a.id === linkedAthlete.id) : []);

  const [selectedAthleteId, setSelectedAthleteId] = useState(
    (!isStaffInActiveGym && linkedAthlete?.id) ? linkedAthlete.id : (athletes[0]?.id || '')
  );
  const [date, setDate] = useState(() => toLocalISODate(new Date()));
  const [cmjCm, setCmjCm] = useState('');
  const [sjCm, setSjCm] = useState('');
  const [abalakovCm, setAbalakovCm] = useState('');
  const [dropJumpHeightCm, setDropJumpHeightCm] = useState('');
  const [contactTimeMs, setContactTimeMs] = useState('');
  const [attackJumpHeightCm, setAttackJumpHeightCm] = useState('');
  const [blockJumpHeightCm, setBlockJumpHeightCm] = useState('');
  const [attackReachCm, setAttackReachCm] = useState('');
  const [blockReachCm, setBlockReachCm] = useState('');
  const [horizontalDistanceCm, setHorizontalDistanceCm] = useState('');
  const [notes, setNotes] = useState('');
  const [saving, setSaving] = useState(false);
  const [showManualForm, setShowManualForm] = useState(false);

  const chartCanvasRef = useRef(null);
  const chartInstanceRef = useRef(null);

  useEffect(() => {
    if (!isStaffInActiveGym && linkedAthlete?.id) {
      setSelectedAthleteId(linkedAthlete.id);
    } else if (!selectedAthleteId && athletes[0]?.id) {
      setSelectedAthleteId(athletes[0].id);
    }
  }, [isStaffInActiveGym, linkedAthlete?.id, athletes, selectedAthleteId]);

  const activeAthlete = useMemo(
    () => athletes.find(a => a.id === selectedAthleteId) || null,
    [athletes, selectedAthleteId]
  );

  const bodyWeightKg = Number(activeAthlete?.weight) || 75;

  // Filtrar solo registros de evaluación de saltos del atleta seleccionado
  const athleteJumpRecords = useMemo(() => {
    return (powerRecords || [])
      .filter(r => r.recordType === 'jump' && (!selectedAthleteId || r.userId === selectedAthleteId))
      .sort((a, b) => parseLocalDate(b.date) - parseLocalDate(a.date));
  }, [powerRecords, selectedAthleteId]);

  // Consolidado rápido del Atleta: Velocidad Barra (DLP/Hill), Saltos y Lanzamientos
  const athleteConsolidatedPower = useMemo(() => {
    const athPwr = (powerRecords || []).filter(r => !selectedAthleteId || r.userId === selectedAthleteId);
    const normStr = (s = '') => String(s).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

    const bestVbtFor = (matcher, metric = 'vp') => {
      let best = null;
      athPwr.forEach(p => {
        const ex = normStr(p.exercise);
        if (!matcher(ex)) return;
        const val = metric === 'vp'
          ? (Number(p.peakVelocity) || Number(p.velocity) || 0)
          : (Number(p.meanVelocity) || Number(p.velocity) || 0);
        if (val > 0 && (!best || val > best.val)) {
          best = { val, load: Number(p.load) || 0, rom: Number(p.romCm) || 0, metric: metric === 'vp' ? 'VP' : 'VMP' };
        }
      });
      return best;
    };

    const bestDistFor = (matcher, fieldKey = null) => {
      let best = null;
      athPwr.forEach(p => {
        const ex = normStr(p.exercise);
        const fieldVal = fieldKey ? Number(p[fieldKey]) || 0 : 0;
        const matchVal = matcher && matcher(ex) ? (Number(p.distance) || 0) : 0;
        const val = Math.max(fieldVal, matchVal);
        if (val > 0 && (!best || val > best.val)) {
          best = { val, load: Number(p.load) || 0, contactTimeMs: Number(p.contactTimeMs) || 0, rsi: Number(p.rsi) || 0 };
        }
      });
      return best;
    };

    return {
      vbtCards: [
        { label: 'Arranque (Snatch)', data: bestVbtFor(ex => ex.includes('arranque') || ex.includes('snatch'), 'vp'), accent: 'text-amber-400' },
        { label: 'Cargada (Clean)', data: bestVbtFor(ex => ex.includes('cargada') || ex.includes('clean'), 'vp'), accent: 'text-amber-400' },
        { label: 'Envión (Jerk)', data: bestVbtFor(ex => ex.includes('envion') || ex.includes('jerk'), 'vp'), accent: 'text-amber-400' },
        { label: 'Sentadilla (Squat)', data: bestVbtFor(ex => ex.includes('sentadilla') || ex.includes('squat'), 'vmp'), accent: 'text-sky-400' },
        { label: 'Press Banca', data: bestVbtFor(ex => ex.includes('banca') || ex.includes('bench'), 'vmp'), accent: 'text-sky-400' },
        { label: 'Peso Muerto', data: bestVbtFor(ex => ex.includes('peso muerto') || ex.includes('deadlift'), 'vmp'), accent: 'text-sky-400' }
      ],
      jumpCards: [
        { label: 'CMJ Bilateral', data: bestDistFor(ex => ex.includes('cmj') && !ex.includes('derecha') && !ex.includes('izquierda'), 'cmjCm'), unit: 'cm', accent: 'text-amber-400' },
        { label: 'Squat Jump (SJ)', data: bestDistFor(ex => ex.includes('squat jump') || ex.includes('(sj)'), 'sjCm'), unit: 'cm', accent: 'text-sky-400' },
        { label: 'Abalakov', data: bestDistFor(ex => ex.includes('abalakov'), 'abalakovCm'), unit: 'cm', accent: 'text-emerald-400' },
        { label: 'Drop Jump (RSI)', data: bestDistFor(ex => ex.includes('drop jump'), 'dropJumpHeightCm'), unit: 'cm', accent: 'text-purple-400' },
        { label: 'CMJ Pierna Der.', data: bestDistFor(ex => ex.includes('cmj') && ex.includes('derecha')), unit: 'cm', accent: 'text-emerald-300' },
        { label: 'CMJ Pierna Izq.', data: bestDistFor(ex => ex.includes('cmj') && ex.includes('izquierda')), unit: 'cm', accent: 'text-emerald-300' },
        { label: 'Salto Remache', data: bestDistFor(ex => ex.includes('remache'), 'attackJumpHeightCm'), unit: 'cm', accent: 'text-amber-300' },
        { label: 'Salto Bloqueo', data: bestDistFor(ex => ex.includes('bloqueo') && !ex.includes('alcance'), 'blockJumpHeightCm'), unit: 'cm', accent: 'text-sky-300' },
        { label: 'Salto Longitudinal', data: bestDistFor(ex => ex.includes('longitudinal') || ex.includes('horizontal'), 'horizontalDistanceCm'), unit: 'cm', accent: 'text-emerald-400' }
      ],
      throwCards: [
        { label: 'Balón Vertical (Altura)', data: bestDistFor(ex => ex.includes('balon') && (ex.includes('vertical') || ex.includes('arriba'))), unit: 'cm', accent: 'text-amber-400' },
        { label: 'Balón Horizontal', data: bestDistFor(ex => ex.includes('balon') && (ex.includes('horizontal') || ex.includes('frente'))), unit: 'cm', accent: 'text-amber-400' },
        { label: 'Balón Hacia Atrás', data: bestDistFor(ex => ex.includes('balon') && (ex.includes('atras') || ex.includes('back'))), unit: 'cm', accent: 'text-amber-400' },
        { label: 'Kettlebell Vertical', data: bestDistFor(ex => ex.includes('kettlebell')), unit: 'cm', accent: 'text-sky-400' }
      ]
    };
  }, [powerRecords, selectedAthleteId]);

  // Mejor Sentadilla (1RM) del atleta para correlación Fuerza → Salto
  const bestSquat1RM = useMemo(() => {
    if (!selectedAthleteId) return 0;
    return (rmRecords || [])
      .filter(r => r.userId === selectedAthleteId && isSameExercise(r.exercise, 'Sentadilla (Squat)'))
      .reduce((max, r) => Math.max(max, Number(r.weight) || 0), 0);
  }, [rmRecords, selectedAthleteId]);

  const relativeSquat = bestSquat1RM > 0 && bodyWeightKg > 0
    ? Math.round((bestSquat1RM / bodyWeightKg) * 100) / 100
    : 0;

  // Métricas en vivo (de lo que está escribiendo o del último test guardado)
  const latestRec = athleteJumpRecords[0] || null;
  const previewCmj = parseFloat(cmjCm) || Number(latestRec?.cmjCm) || 0;
  const previewSj = parseFloat(sjCm) || Number(latestRec?.sjCm) || 0;
  const previewAbk = parseFloat(abalakovCm) || Number(latestRec?.abalakovCm) || 0;
  const previewDjH = parseFloat(dropJumpHeightCm) || Number(latestRec?.dropJumpHeightCm) || 0;
  const previewDjCt = parseFloat(contactTimeMs) || Number(latestRec?.contactTimeMs) || 0;

  const elasticityIdx = previewCmj > 0 && previewSj > 0
    ? calculateElasticityIndex(previewCmj, previewSj)
    : null;
  const armContributionCm = previewAbk > 0 && previewCmj > 0
    ? Math.round((previewAbk - previewCmj) * 10) / 10
    : null;
  const rsiValue = previewDjH > 0 && previewDjCt > 0
    ? Math.round(((previewDjH / 100) / (previewDjCt / 1000)) * 100) / 100
    : null;
  const sayersWatts = previewCmj > 0
    ? Math.round(calculateSayersPeakPower(previewCmj, bodyWeightKg))
    : null;

  const transferRecommendation = useMemo(() => {
    if (!previewCmj && !relativeSquat) return null;
    if (relativeSquat > 0 && relativeSquat < 1.5) {
      return {
        tone: 'amber',
        title: `Fuerza Relativa Baja (${relativeSquat}× BW)`,
        text: 'Priorizar bloques de Fuerza Máxima (Ley de Hill: Sentadilla 80–90% 1RM) para construir base estructural antes de sobrecargar pliometría.'
      };
    }
    if (elasticityIdx !== null && elasticityIdx < 10) {
      return {
        tone: 'sky',
        title: `Índice de Elasticidad Bajo (${elasticityIdx.toFixed(1)}%)`,
        text: 'Buena capacidad concéntrica, pero baja utilización del ciclo estiramiento-acortamiento (CEA). Priorizar saltos reactivos, Drop Jumps y DLP.'
      };
    }
    if (elasticityIdx !== null && elasticityIdx > 20) {
      return {
        tone: 'amber',
        title: `Déficit Concéntrico (IE ${elasticityIdx.toFixed(1)}%)`,
        text: 'Alta dependencia elástica respecto a fuerza pura (SJ). Reforzar Sentadilla con Pausa y bloques de aceleración concéntrica.'
      };
    }
    return {
      tone: 'emerald',
      title: `Perfil Equilibrado${relativeSquat ? ` (${relativeSquat}× BW)` : ''}`,
      text: 'Excelente transferencia entre fuerza máxima y potencia elástica (IE óptimo 10–20% para vóleibol).'
    };
  }, [previewCmj, relativeSquat, elasticityIdx]);

  // Gráfico Chart.js de evolución de Saltos (CMJ, SJ, Abalakov)
  useEffect(() => {
    if (!chartCanvasRef.current) return;
    if (chartInstanceRef.current) {
      chartInstanceRef.current.destroy();
      chartInstanceRef.current = null;
    }

    const chronological = [...athleteJumpRecords].reverse();
    if (chronological.length === 0) return;

    const labels = chronological.map(r =>
      parseLocalDate(r.date).toLocaleDateString('es-ES', { day: '2-digit', month: '2-digit' })
    );

    chartInstanceRef.current = new Chart(chartCanvasRef.current, {
      type: 'line',
      data: {
        labels,
        datasets: [
          {
            label: 'CMJ (cm)',
            data: chronological.map(r => (Number(r.cmjCm) > 0 ? Number(r.cmjCm) : null)),
            borderColor: '#f59e0b',
            backgroundColor: 'rgba(245, 158, 11, 0.15)',
            tension: 0.25,
            borderWidth: 2.5,
            pointRadius: 4,
            spanGaps: true
          },
          {
            label: 'SJ (cm)',
            data: chronological.map(r => (Number(r.sjCm) > 0 ? Number(r.sjCm) : null)),
            borderColor: '#38bdf8',
            backgroundColor: 'rgba(56, 189, 248, 0.12)',
            tension: 0.25,
            borderWidth: 2,
            pointRadius: 3.5,
            spanGaps: true
          },
          {
            label: 'Abalakov (cm)',
            data: chronological.map(r => (Number(r.abalakovCm) > 0 ? Number(r.abalakovCm) : null)),
            borderColor: '#10b981',
            backgroundColor: 'rgba(16, 185, 129, 0.12)',
            tension: 0.25,
            borderWidth: 2,
            pointRadius: 3.5,
            spanGaps: true
          }
        ]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
          legend: {
            labels: { color: '#cbd5e1', font: { size: 11, weight: 'bold' } }
          }
        },
        scales: {
          x: {
            ticks: { color: '#94a3b8', font: { size: 10 } },
            grid: { color: 'rgba(51, 65, 85, 0.35)' }
          },
          y: {
            ticks: { color: '#94a3b8', font: { size: 10 }, callback: v => `${v} cm` },
            grid: { color: 'rgba(51, 65, 85, 0.35)' }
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
  }, [athleteJumpRecords]);

  const handleSaveJump = async (e) => {
    e.preventDefault();
    if (!selectedAthleteId) return;
    if (!cmjCm && !sjCm && !abalakovCm && !dropJumpHeightCm && !attackJumpHeightCm && !blockJumpHeightCm && !attackReachCm && !blockReachCm && !horizontalDistanceCm) return;

    setSaving(true);
    try {
      const parsedCmj = cmjCm ? parseFloat(cmjCm) : null;
      const parsedSj = sjCm ? parseFloat(sjCm) : null;
      const parsedAbk = abalakovCm ? parseFloat(abalakovCm) : null;
      const parsedDjH = dropJumpHeightCm ? parseFloat(dropJumpHeightCm) : null;
      const parsedDjCt = contactTimeMs ? parseFloat(contactTimeMs) : null;
      const parsedAtkJumpH = attackJumpHeightCm ? parseFloat(attackJumpHeightCm) : null;
      const parsedBlkJumpH = blockJumpHeightCm ? parseFloat(blockJumpHeightCm) : null;
      const parsedAtk = attackReachCm ? parseFloat(attackReachCm) : null;
      const parsedBlk = blockReachCm ? parseFloat(blockReachCm) : null;
      const parsedHoriz = horizontalDistanceCm ? parseFloat(horizontalDistanceCm) : null;

      const ie = parsedCmj && parsedSj ? Math.round(calculateElasticityIndex(parsedCmj, parsedSj) * 10) / 10 : null;
      const rsi = parsedDjH && parsedDjCt ? Math.round(((parsedDjH / 100) / (parsedDjCt / 1000)) * 100) / 100 : null;
      const watts = parsedCmj ? Math.round(calculateSayersPeakPower(parsedCmj, bodyWeightKg)) : null;

      const ok = await addPowerRecord({
        recordType: 'jump',
        userId: selectedAthleteId,
        exercise: 'Salto Vertical (CMJ / SJ / Abalakov)',
        category: 'Saltos & Vóleibol',
        date,
        distance: parsedCmj || parsedAbk || parsedSj || parsedAtkJumpH || parsedBlkJumpH || parsedHoriz || null,
        cmjCm: parsedCmj,
        sjCm: parsedSj,
        abalakovCm: parsedAbk,
        dropJumpHeightCm: parsedDjH,
        contactTimeMs: parsedDjCt,
        attackJumpHeightCm: parsedAtkJumpH,
        blockJumpHeightCm: parsedBlkJumpH,
        attackReachCm: parsedAtk,
        blockReachCm: parsedBlk,
        horizontalDistanceCm: parsedHoriz,
        elasticityIndex: ie,
        rsi,
        peakPowerWatts: watts,
        bodyWeightKg,
        notes: notes.trim()
      });

      if (ok) {
        setCmjCm('');
        setSjCm('');
        setAbalakovCm('');
        setDropJumpHeightCm('');
        setContactTimeMs('');
        setAttackJumpHeightCm('');
        setBlockJumpHeightCm('');
        setAttackReachCm('');
        setBlockReachCm('');
        setHorizontalDistanceCm('');
        setNotes('');
        setShowManualForm(false);
      }
    } finally {
      setSaving(false);
    }
  };

  const canEditSelected = isStaffInActiveGym || Boolean(linkedAthlete && linkedAthlete.id === selectedAthleteId);

  return (
    <div className="space-y-5 animate-in fade-in duration-150">
      {/* Cabecera Resumen de Saltos del Atleta + KPIs Científicos + Transferencia Fuerza → Salto */}
      <div className="bg-slate-900 border border-slate-800 rounded-3xl p-5 sm:p-6 shadow-xl space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-slate-800">
          <div>
            <h4 className="text-base font-black text-white flex items-center gap-2">
              <User className="w-5 h-5 text-emerald-400" />
              <span>Perfil Atleta — Potencia, VBT, Saltos y Lanzamientos</span>
            </h4>
            <p className="text-xs text-slate-400">
              Vista rápida de las mejores marcas de velocidad de barra, saltos y lanzamientos del atleta.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <select
              value={selectedAthleteId}
              onChange={e => setSelectedAthleteId(e.target.value)}
              disabled={!isStaffInActiveGym}
              className="bg-slate-950 border border-slate-700 rounded-xl px-3 py-1.5 text-xs font-bold text-white"
            >
              {selectableAthletes.map(a => (
                <option key={a.id} value={a.id}>
                  {a.name} ({a.weight ? `${a.weight} kg` : '75 kg est.'})
                </option>
              ))}
            </select>

            {canEditSelected && (
              <button
                type="button"
                onClick={() => setShowManualForm(prev => !prev)}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold border transition-colors ${
                  showManualForm
                    ? 'bg-slate-800 border-slate-700 text-slate-200'
                    : 'bg-emerald-600/20 hover:bg-emerald-600/30 border-emerald-500/40 text-emerald-300'
                }`}
              >
                {showManualForm ? <ChevronUp className="w-3.5 h-3.5" /> : <Plus className="w-3.5 h-3.5" />}
                <span>{showManualForm ? 'Ocultar ingreso' : 'Ingreso Manual'}</span>
              </button>
            )}
          </div>
        </div>

        {/* Formulario Manual Plegable (opcional para alfombra de contacto / Vertec) */}
        {showManualForm && (
          <form
            onSubmit={handleSaveJump}
            className="bg-slate-950/70 border border-slate-800 rounded-2xl p-4 space-y-3.5"
          >
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-black text-emerald-400 flex items-center gap-1.5">
                <ArrowUpRight className="w-4 h-4" />
                <span>Ingreso Manual de Test de Saltos (Alfombra / Vertec)</span>
              </span>
              <input
                type="date"
                value={date}
                onChange={e => setDate(e.target.value)}
                className="bg-slate-900 border border-slate-700 rounded-lg px-2.5 py-1 text-xs text-white font-mono"
              />
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
              <div>
                <label className="block text-[10px] font-bold text-amber-400 uppercase mb-1">CMJ (cm)</label>
                <input
                  type="number"
                  step="0.1"
                  min="0"
                  value={cmjCm}
                  onChange={e => setCmjCm(e.target.value)}
                  placeholder="Ej. 46.5"
                  className="w-full bg-slate-900 border border-slate-700 rounded-xl px-3 py-2 text-xs font-mono font-bold text-white"
                />
              </div>
              <div>
                <label className="block text-[10px] font-bold text-sky-400 uppercase mb-1">Squat Jump — SJ (cm)</label>
                <input
                  type="number"
                  step="0.1"
                  min="0"
                  value={sjCm}
                  onChange={e => setSjCm(e.target.value)}
                  placeholder="Ej. 40.0"
                  className="w-full bg-slate-900 border border-slate-700 rounded-xl px-3 py-2 text-xs font-mono font-bold text-white"
                />
              </div>
              <div>
                <label className="block text-[10px] font-bold text-emerald-400 uppercase mb-1">Abalakov (cm)</label>
                <input
                  type="number"
                  step="0.1"
                  min="0"
                  value={abalakovCm}
                  onChange={e => setAbalakovCm(e.target.value)}
                  placeholder="Ej. 54.0"
                  className="w-full bg-slate-900 border border-slate-700 rounded-xl px-3 py-2 text-xs font-mono font-bold text-white"
                />
              </div>
              <div>
                <label className="block text-[10px] font-bold text-purple-400 uppercase mb-1">Drop Jump Altura (cm)</label>
                <input
                  type="number"
                  step="0.1"
                  min="0"
                  value={dropJumpHeightCm}
                  onChange={e => setDropJumpHeightCm(e.target.value)}
                  placeholder="Ej. 42.0"
                  className="w-full bg-slate-900 border border-slate-700 rounded-xl px-3 py-2 text-xs font-mono font-bold text-white"
                />
              </div>
              <div>
                <label className="block text-[10px] font-bold text-purple-400 uppercase mb-1">Tiempo Contacto (ms)</label>
                <input
                  type="number"
                  step="1"
                  min="50"
                  value={contactTimeMs}
                  onChange={e => setContactTimeMs(e.target.value)}
                  placeholder="Ej. 210"
                  className="w-full bg-slate-900 border border-slate-700 rounded-xl px-3 py-2 text-xs font-mono font-bold text-white"
                />
              </div>
              <div>
                <label className="block text-[10px] font-bold text-amber-300 uppercase mb-1">Altura Salto Remache (cm)</label>
                <input
                  type="number"
                  step="0.1"
                  min="0"
                  value={attackJumpHeightCm}
                  onChange={e => setAttackJumpHeightCm(e.target.value)}
                  placeholder="Ej. 62.0"
                  className="w-full bg-slate-900 border border-slate-700 rounded-xl px-3 py-2 text-xs font-mono font-bold text-white"
                />
              </div>
              <div>
                <label className="block text-[10px] font-bold text-sky-300 uppercase mb-1">Altura Salto Bloqueo (cm)</label>
                <input
                  type="number"
                  step="0.1"
                  min="0"
                  value={blockJumpHeightCm}
                  onChange={e => setBlockJumpHeightCm(e.target.value)}
                  placeholder="Ej. 52.0"
                  className="w-full bg-slate-900 border border-slate-700 rounded-xl px-3 py-2 text-xs font-mono font-bold text-white"
                />
              </div>
              <div>
                <label className="block text-[10px] font-bold text-slate-400 uppercase mb-1">Alcance Ataque (cm)</label>
                <input
                  type="number"
                  step="1"
                  min="150"
                  value={attackReachCm}
                  onChange={e => setAttackReachCm(e.target.value)}
                  placeholder="Ej. 325"
                  className="w-full bg-slate-900 border border-slate-700 rounded-xl px-3 py-2 text-xs font-mono font-bold text-white"
                />
              </div>
              <div>
                <label className="block text-[10px] font-bold text-slate-400 uppercase mb-1">Alcance Bloqueo (cm)</label>
                <input
                  type="number"
                  step="1"
                  min="150"
                  value={blockReachCm}
                  onChange={e => setBlockReachCm(e.target.value)}
                  placeholder="Ej. 310"
                  className="w-full bg-slate-900 border border-slate-700 rounded-xl px-3 py-2 text-xs font-mono font-bold text-white"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="block text-[10px] font-bold text-emerald-300 uppercase mb-1">Salto Longitudinal (cm)</label>
                <input
                  type="number"
                  step="0.5"
                  min="0"
                  value={horizontalDistanceCm}
                  onChange={e => setHorizontalDistanceCm(e.target.value)}
                  placeholder="Ej. 245"
                  className="w-full bg-slate-900 border border-slate-700 rounded-xl px-3 py-2 text-xs font-mono font-bold text-white"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="block text-[10px] font-bold text-slate-400 uppercase mb-1">Notas (superficie, zapatillas, fatiga)</label>
                <input
                  type="text"
                  value={notes}
                  onChange={e => setNotes(e.target.value)}
                  placeholder="Ej. Alfombra de contacto, pre-sesión..."
                  className="w-full bg-slate-900 border border-slate-700 rounded-xl px-3 py-2 text-xs text-white"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={saving}
              className="w-full py-2.5 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white text-xs font-black flex items-center justify-center gap-2 shadow-lg shadow-emerald-950/30 transition-all active:scale-[0.99]"
            >
              <Save className="w-4 h-4" />
              <span>{saving ? 'Guardando evaluación...' : 'Guardar Evaluación de Saltos'}</span>
            </button>
          </form>
        )}

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <div className="p-3 rounded-2xl bg-slate-950 border border-slate-800">
            <span className="text-[10px] font-bold text-slate-400 uppercase block">Índice Elasticidad (IE)</span>
            <span className="text-lg font-mono font-black text-amber-400">
              {elasticityIdx !== null ? `${elasticityIdx.toFixed(1)}%` : '--'}
            </span>
            <span className="text-[10px] text-slate-500 block">Óptimo vóley: 10–20%</span>
          </div>

          <div className="p-3 rounded-2xl bg-slate-950 border border-slate-800">
            <span className="text-[10px] font-bold text-slate-400 uppercase block">Aporte de Brazos</span>
            <span className="text-lg font-mono font-black text-emerald-400">
              {armContributionCm !== null ? `+${armContributionCm} cm` : '--'}
            </span>
            <span className="text-[10px] text-slate-500 block">Abalakov − CMJ</span>
          </div>

          <div className="p-3 rounded-2xl bg-slate-950 border border-slate-800">
            <span className="text-[10px] font-bold text-slate-400 uppercase block">RSI (Reactividad)</span>
            <span className="text-lg font-mono font-black text-purple-400">
              {rsiValue !== null ? `${rsiValue} m/s` : '--'}
            </span>
            <span className="text-[10px] text-slate-500 block">Objetivo élite: &gt;2.0</span>
          </div>

          <div className="p-3 rounded-2xl bg-slate-950 border border-slate-800">
            <span className="text-[10px] font-bold text-slate-400 uppercase block">Potencia Pico (Sayers)</span>
            <span className="text-lg font-mono font-black text-sky-400">
              {sayersWatts !== null ? `${sayersWatts} W` : '--'}
            </span>
            <span className="text-[10px] text-slate-500 block">Sentadilla: {relativeSquat ? `${relativeSquat}× BW` : 'Sin 1RM'}</span>
          </div>
        </div>

        {transferRecommendation && (
          <div className={`p-3 rounded-2xl border text-xs space-y-1 ${
            transferRecommendation.tone === 'emerald'
              ? 'bg-emerald-950/25 border-emerald-500/40 text-emerald-200'
              : transferRecommendation.tone === 'sky'
                ? 'bg-sky-950/25 border-sky-500/40 text-sky-200'
                : 'bg-amber-950/25 border-amber-500/40 text-amber-200'
          }`}>
            <p className="font-black flex items-center gap-1.5">
              <Target className="w-3.5 h-3.5 shrink-0" />
              <span>{transferRecommendation.title}</span>
            </p>
            <p className="text-[11px] opacity-90 leading-snug">{transferRecommendation.text}</p>
          </div>
        )}

        {/* 1. Cuadros de Velocidad de Barra (DLP & Hill) */}
        <div className="space-y-2 pt-2 border-t border-slate-800/80">
          <span className="text-[10px] font-black uppercase tracking-wider text-amber-400 flex items-center gap-1.5">
            <Dumbbell className="w-3.5 h-3.5" />
            <span>Velocidad de Barra (DLP · VP / Hill · VMP)</span>
          </span>
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
            {athleteConsolidatedPower.vbtCards.map(c => (
              <div key={c.label} className="p-2.5 rounded-xl bg-slate-950 border border-slate-800">
                <span className="text-[10px] font-bold text-slate-400 uppercase block truncate">{c.label}</span>
                <span className={`text-base font-mono font-black ${c.data ? c.accent : 'text-slate-600'}`}>
                  {c.data ? `${c.data.val} m/s` : '--'}
                </span>
                <span className="text-[10px] text-slate-500 font-mono block truncate">
                  {c.data ? `${c.data.metric}${c.data.load ? ` · ${c.data.load} kg` : ''}` : 'Sin registro'}
                </span>
              </div>
            ))}
          </div>
        </div>

        {/* 2. Cuadros de Saltos & Pliometría */}
        <div className="space-y-2 pt-2 border-t border-slate-800/80">
          <span className="text-[10px] font-black uppercase tracking-wider text-emerald-400 flex items-center gap-1.5">
            <ArrowUpRight className="w-3.5 h-3.5" />
            <span>Saltos (Verticales, Unilaterales, Técnicos y Longitudinal)</span>
          </span>
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
            {athleteConsolidatedPower.jumpCards.map(c => (
              <div key={c.label} className="p-2.5 rounded-xl bg-slate-950 border border-slate-800">
                <span className="text-[10px] font-bold text-slate-400 uppercase block truncate">{c.label}</span>
                <span className={`text-base font-mono font-black ${c.data ? c.accent : 'text-slate-600'}`}>
                  {c.data ? `${c.data.val} ${c.unit}` : '--'}
                </span>
                <span className="text-[10px] text-slate-500 font-mono block truncate">
                  {c.data
                    ? (c.data.rsi ? `RSI ${c.data.rsi} · ${c.data.contactTimeMs}ms` : 'Mejor marca')
                    : 'Sin registro'}
                </span>
              </div>
            ))}
          </div>
        </div>

        {/* 3. Cuadros de Lanzamientos (Balón Medicinal & Kettlebell) */}
        <div className="space-y-2 pt-2 border-t border-slate-800/80">
          <span className="text-[10px] font-black uppercase tracking-wider text-sky-400 flex items-center gap-1.5">
            <Target className="w-3.5 h-3.5" />
            <span>Lanzamientos (Balón Medicinal & Kettlebell)</span>
          </span>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
            {athleteConsolidatedPower.throwCards.map(c => (
              <div key={c.label} className="p-2.5 rounded-xl bg-slate-950 border border-slate-800">
                <span className="text-[10px] font-bold text-slate-400 uppercase block truncate">{c.label}</span>
                <span className={`text-base font-mono font-black ${c.data ? c.accent : 'text-slate-600'}`}>
                  {c.data ? `${c.data.val} cm` : '--'}
                </span>
                <span className="text-[10px] text-slate-500 font-mono block truncate">
                  {c.data ? `${(c.data.val / 100).toFixed(2)} m${c.data.load ? ` · ${c.data.load} kg` : ''}` : 'Sin registro'}
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Gráfico de Evolución de Saltos */}
      <div className="bg-slate-900 border border-slate-800 rounded-3xl p-5 sm:p-6 shadow-xl space-y-3">
        <div className="flex items-center justify-between">
          <h4 className="text-sm font-black text-white flex items-center gap-2">
            <TrendingUp className="w-4 h-4 text-amber-400" />
            <span>Evolución de Salto Vertical — {activeAthlete?.name || 'Atleta'}</span>
          </h4>
          <span className="text-xs text-slate-400 font-mono">{athleteJumpRecords.length} evaluaciones</span>
        </div>
        {athleteJumpRecords.length === 0 ? (
          <div className="py-10 text-center text-xs text-slate-500">
            Registra la primera evaluación de saltos arriba para ver la curva de CMJ, SJ y Abalakov.
          </div>
        ) : (
          <div className="h-64 w-full">
            <canvas ref={chartCanvasRef} />
          </div>
        )}
      </div>

      {/* Historial de Evaluaciones de Saltos */}
      {athleteJumpRecords.length > 0 && (
        <div className="bg-slate-900 border border-slate-800 rounded-3xl p-5 sm:p-6 shadow-xl space-y-3">
          <h4 className="text-sm font-black text-white flex items-center gap-2">
            <Award className="w-4 h-4 text-emerald-400" />
            <span>Historial de Evaluaciones de Saltos</span>
          </h4>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="border-b border-slate-800 text-[10px] uppercase text-slate-400">
                  <th className="py-2 pr-3">Fecha</th>
                  <th className="py-2 px-2 text-center">CMJ</th>
                  <th className="py-2 px-2 text-center">SJ</th>
                  <th className="py-2 px-2 text-center">Abalakov</th>
                  <th className="py-2 px-2 text-center">IE %</th>
                  <th className="py-2 px-2 text-center">RSI</th>
                  <th className="py-2 px-2 text-center">Ataque / Bloq.</th>
                  <th className="py-2 pl-2 text-right">Acción</th>
                </tr>
              </thead>
              <tbody>
                {athleteJumpRecords.map(rec => (
                  <tr key={rec.id} className="border-b border-slate-800/50 last:border-b-0 hover:bg-slate-800/30">
                    <td className="py-2.5 pr-3 font-mono text-slate-300 whitespace-nowrap">
                      {parseLocalDate(rec.date).toLocaleDateString('es-ES', { day: '2-digit', month: '2-digit', year: 'numeric' })}
                    </td>
                    <td className="py-2.5 px-2 text-center font-mono font-black text-amber-400">
                      {rec.cmjCm ? `${rec.cmjCm} cm` : '--'}
                    </td>
                    <td className="py-2.5 px-2 text-center font-mono font-bold text-sky-300">
                      {rec.sjCm ? `${rec.sjCm} cm` : '--'}
                    </td>
                    <td className="py-2.5 px-2 text-center font-mono font-bold text-emerald-300">
                      {rec.abalakovCm ? `${rec.abalakovCm} cm` : '--'}
                    </td>
                    <td className="py-2.5 px-2 text-center font-mono text-slate-200">
                      {rec.elasticityIndex != null ? `${rec.elasticityIndex}%` : '--'}
                    </td>
                    <td className="py-2.5 px-2 text-center font-mono text-purple-300">
                      {rec.rsi != null ? rec.rsi : '--'}
                    </td>
                    <td className="py-2.5 px-2 text-center font-mono text-slate-300 whitespace-nowrap">
                      {rec.attackReachCm || rec.blockReachCm
                        ? `${rec.attackReachCm || '--'} / ${rec.blockReachCm || '--'}`
                        : '--'}
                    </td>
                    <td className="py-2.5 pl-2 text-right">
                      {canEditSelected && (
                        <button
                          type="button"
                          onClick={() => {
                            if (window.confirm('¿Eliminar esta evaluación de saltos?')) deletePowerRecord(rec.id);
                          }}
                          className="p-1.5 rounded-lg text-slate-500 hover:text-red-400 hover:bg-red-500/10"
                          title="Eliminar"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
};
