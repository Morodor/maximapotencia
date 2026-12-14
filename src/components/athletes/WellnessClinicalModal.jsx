import React, { useMemo, useState, useEffect } from 'react';
import { useApp } from '../../context/AppContext';
import { computeWellnessAndACWR } from '../../utils/sportsScienceEngine';
import {
  X,
  Activity,
  HeartPulse,
  AlertTriangle,
  CheckCircle2,
  Plus,
  Trash2,
  Save,
  ShieldAlert,
  HelpCircle,
  ChevronDown,
  ChevronUp
} from 'lucide-react';

const CUSTOM_ZONE_OPTION = '__custom__';

const INJURY_ZONES = [
  'Rodilla / Tendón Rotuliano',
  'Rodilla / Menisco o Ligamento',
  'Hombro de Ataque / Manguito Rotador',
  'Codo / Antebrazo / Epicondilitis',
  'Muñeca / Mano / Dedos',
  'Zona Lumbar / Espalda Baja',
  'Espalda Alta / Dorsal / Escápula',
  'Cervical / Cuello',
  'Cadera / Aductores / Pubalgia',
  'Isquiotibiales',
  'Cuádriceps',
  'Gemelo / Sóleo / Tendón de Aquiles',
  'Tobillo / Esguince',
  'Pie / Fascitis Plantar',
  'Abdominal / Oblicuos'
];

const RESTRICTION_PRESETS = [
  'Sin saltos pliométricos / impacto',
  'Sin ejercicios Overhead / Snatch',
  'Sin sentadilla profunda (>90°)',
  'Sin cargas axiales pesadas (>80%)',
  'Solo isométricos / fuerza controlada'
];

const WELLNESS_SCALE_TEXT = {
  1: 'Crítico',
  2: 'Bajo',
  3: 'Normal',
  4: 'Bueno',
  5: 'Óptimo'
};

const PAIN_LEVEL_BADGE = (val) => {
  if (val === 0) return { text: '0 = Sin dolor', cls: 'text-emerald-400 bg-emerald-500/10 border-emerald-500/30' };
  if (val <= 2) return { text: 'Molestia leve', cls: 'text-emerald-300 bg-emerald-500/10 border-emerald-500/30' };
  if (val <= 5) return { text: 'Dolor moderado', cls: 'text-amber-300 bg-amber-500/15 border-amber-500/40' };
  return { text: 'Alerta dolor alto', cls: 'text-red-300 bg-red-500/20 border-red-500/50' };
};

const QUICK_CONTEXT_TAGS = [
  'Partido / Competencia',
  'Carga estudio / trabajo',
  'Mal descanso',
  'Viaje',
  'Hidratación baja',
  'Día de descarga'
];

export const WellnessClinicalModal = ({ athlete, isOpen, onClose }) => {
  const { wellnessLogs, addWellnessLog, deleteWellnessLog, updateAthleteClinical } = useApp();
  const [tab, setTab] = useState('wellness'); // 'wellness' | 'clinical'
  const [showMetricsGuide, setShowMetricsGuide] = useState(false);

  // Check-in rápido Wellness + sRPE + Rodilla/Hombro
  const [date, setDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [sleep, setSleep] = useState(4);
  const [fatigue, setFatigue] = useState(4);
  const [stress, setStress] = useState(4);
  const [doms, setDoms] = useState(4);
  const [mood, setMood] = useState(4);
  const [hydration, setHydration] = useState(4);
  const [contextTags, setContextTags] = useState([]);
  const [patellarPain, setPatellarPain] = useState(0);
  const [shoulderPain, setShoulderPain] = useState(0);
  const [sRpe, setSRpe] = useState(7);
  const [durationMin, setDurationMin] = useState(75);
  const [savingWellness, setSavingWellness] = useState(false);

  // Ficha Clínica / Lesiones (Return to Play)
  const [clinicalStatus, setClinicalStatus] = useState('active');
  const [injuries, setInjuries] = useState([]);
  const [restrictedExercises, setRestrictedExercises] = useState([]);
  const [newInjury, setNewInjury] = useState({ zone: INJURY_ZONES[0], customZone: '', painLevel: 4, status: 'limited', notes: '' });
  const [customRestriction, setCustomRestriction] = useState('');
  const [savingClinical, setSavingClinical] = useState(false);

  useEffect(() => {
    if (athlete && isOpen) {
      setClinicalStatus(athlete.clinicalStatus || 'active');
      setInjuries(Array.isArray(athlete.injuries) ? athlete.injuries : []);
      setRestrictedExercises(Array.isArray(athlete.restrictedExercises) ? athlete.restrictedExercises : []);
    }
  }, [athlete, isOpen]);

  const metrics = useMemo(
    () => (athlete ? computeWellnessAndACWR(athlete.id, wellnessLogs) : null),
    [athlete, wellnessLogs]
  );

  if (!isOpen || !athlete) return null;

  const toggleContextTag = (tag) => {
    setContextTags(prev => (prev.includes(tag) ? prev.filter(t => t !== tag) : [...prev, tag]));
  };

  const handleSaveWellness = async (e) => {
    e.preventDefault();
    setSavingWellness(true);
    await addWellnessLog({
      athleteId: athlete.id,
      athleteName: athlete.name,
      date,
      sleep: Number(sleep),
      fatigue: Number(fatigue),
      stress: Number(stress),
      doms: Number(doms),
      mood: Number(mood),
      hydration: Number(hydration),
      tags: contextTags,
      patellarPain: Number(patellarPain),
      shoulderPain: Number(shoulderPain),
      sRpe: Number(sRpe),
      durationMin: Number(durationMin),
      sessionLoad: Math.round((Number(sRpe) || 0) * (Number(durationMin) || 0))
    });
    setContextTags([]);
    setSavingWellness(false);
  };

  const handleAddInjury = () => {
    const resolvedZone =
      newInjury.zone === CUSTOM_ZONE_OPTION
        ? (newInjury.customZone || '').trim()
        : newInjury.zone;
    if (!resolvedZone) return;

    const entry = {
      id: `inj_${Date.now()}`,
      date: new Date().toISOString().slice(0, 10),
      zone: resolvedZone,
      painLevel: Number(newInjury.painLevel) || 0,
      pain: Number(newInjury.painLevel) || 0,
      status: newInjury.status,
      notes: (newInjury.notes || '').trim()
    };
    setInjuries(prev => [entry, ...prev]);
    if (clinicalStatus === 'active') {
      setClinicalStatus(newInjury.status === 'rehab' ? 'rehab' : 'limited');
    }
    setNewInjury({ zone: INJURY_ZONES[0], customZone: '', painLevel: 4, status: 'limited', notes: '' });
  };

  const handleAddCustomRestriction = () => {
    const clean = customRestriction.trim();
    if (!clean) return;
    if (!restrictedExercises.includes(clean)) {
      setRestrictedExercises(prev => [...prev, clean]);
    }
    setCustomRestriction('');
  };

  const toggleRestriction = (label) => {
    setRestrictedExercises(prev =>
      prev.includes(label) ? prev.filter(x => x !== label) : [...prev, label]
    );
  };

  const handleSaveClinical = async () => {
    setSavingClinical(true);
    const ok = await updateAthleteClinical(athlete.id, {
      clinicalStatus,
      injuries,
      restrictedExercises
    });
    setSavingClinical(false);
    if (ok) onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/80 backdrop-blur-sm">
      <div className="bg-slate-900 border border-slate-700 rounded-3xl w-full max-w-2xl h-[84dvh] sm:h-[680px] max-h-[90dvh] flex flex-col shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="px-5 py-4 border-b border-slate-800 bg-slate-950/70 flex items-center justify-between gap-3 shrink-0">
          <div className="min-w-0">
            <h3 className="text-base font-black text-white truncate">
              Wellness, ACWR & Salud Deportiva — {athlete.name}
            </h3>
            <p className="text-xs text-slate-400">
              Semáforo de carga interna, tendón rotuliano, hombro de ataque y Return to Play
            </p>
          </div>
          <button type="button" onClick={onClose} className="p-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300">
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Pestañas */}
        <div className="px-5 pt-3 pb-2.5 border-b border-slate-800 grid grid-cols-2 gap-2 shrink-0">
          <button
            type="button"
            onClick={() => setTab('wellness')}
            className={`flex items-center justify-center gap-2 py-2.5 px-3 rounded-xl text-xs font-bold transition-all ${
              tab === 'wellness' ? 'bg-emerald-500 text-slate-950' : 'bg-slate-950 text-slate-400 border border-slate-800'
            }`}
          >
            <Activity className="w-4 h-4 shrink-0" />
            <span>Wellness, Rodilla/Hombro & ACWR</span>
          </button>
          <button
            type="button"
            onClick={() => setTab('clinical')}
            className={`flex items-center justify-center gap-2 py-2.5 px-3 rounded-xl text-xs font-bold transition-all ${
              tab === 'clinical' ? 'bg-red-500 text-white' : 'bg-slate-950 text-slate-400 border border-slate-800'
            }`}
          >
            <HeartPulse className="w-4 h-4 shrink-0" />
            <span>Lesiones & Restricciones ({injuries.length})</span>
          </button>
        </div>

        {/* Contenido */}
        <div className="flex-1 overflow-y-auto p-5 space-y-5">
          {tab === 'wellness' && (
            <>
              {/* Semáforos en vivo */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                <div className="bg-slate-950 border border-slate-800 rounded-xl p-3 text-center">
                  <span className="text-[10px] font-bold text-slate-400 uppercase block">Readiness</span>
                  <span className={`text-xl font-black font-mono ${
                    metrics?.readinessStatus === 'green' ? 'text-emerald-400' :
                    metrics?.readinessStatus === 'yellow' ? 'text-amber-400' :
                    metrics?.readinessStatus === 'red' ? 'text-red-400' : 'text-slate-500'
                  }`}>
                    {metrics?.readinessPct !== null && metrics?.readinessPct !== undefined ? `${metrics.readinessPct}%` : '--'}
                  </span>
                </div>
                <div className="bg-slate-950 border border-slate-800 rounded-xl p-3 text-center">
                  <span className="text-[10px] font-bold text-slate-400 uppercase block">ACWR (7d/28d)</span>
                  <span className={`text-xl font-black font-mono ${
                    metrics?.acwrStatus === 'green' ? 'text-emerald-400' :
                    metrics?.acwrStatus === 'yellow' ? 'text-amber-400' :
                    metrics?.acwrStatus === 'red' ? 'text-red-400' : 'text-sky-400'
                  }`}>
                    {metrics?.acwr !== null && metrics?.acwr !== undefined ? metrics.acwr : '--'}
                  </span>
                  <span className="text-[9px] text-slate-500 block">{metrics?.acwrLabel || ''}</span>
                </div>
                <div className="bg-slate-950 border border-slate-800 rounded-xl p-3 text-center">
                  <span className="text-[10px] font-bold text-slate-400 uppercase block">Rodilla / Rotul.</span>
                  <span className={`text-xl font-black font-mono ${
                    metrics?.patellarStatus === 'red' ? 'text-red-400' :
                    metrics?.patellarStatus === 'yellow' ? 'text-amber-400' : 'text-emerald-400'
                  }`}>
                    {metrics?.hasData ? `${metrics.patellar}/10` : '--'}
                  </span>
                </div>
                <div className="bg-slate-950 border border-slate-800 rounded-xl p-3 text-center">
                  <span className="text-[10px] font-bold text-slate-400 uppercase block">Hombro Ataque</span>
                  <span className={`text-xl font-black font-mono ${
                    metrics?.shoulderStatus === 'red' ? 'text-red-400' :
                    metrics?.shoulderStatus === 'yellow' ? 'text-amber-400' : 'text-emerald-400'
                  }`}>
                    {metrics?.hasData ? `${metrics.shoulder}/10` : '--'}
                  </span>
                </div>
              </div>

              {/* Botón desplegable: Guía rápida para el atleta */}
              <div className="bg-slate-950/80 border border-slate-800 rounded-2xl overflow-hidden">
                <button
                  type="button"
                  onClick={() => setShowMetricsGuide(prev => !prev)}
                  className="w-full px-3.5 py-2.5 flex items-center justify-between text-left text-xs font-bold text-emerald-300 hover:bg-slate-900/70 transition-colors cursor-pointer"
                >
                  <span className="flex items-center gap-1.5">
                    <HelpCircle className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                    <span>¿Qué significan Readiness %, AU, sRPE y ACWR?</span>
                  </span>
                  {showMetricsGuide ? <ChevronUp className="w-4 h-4 text-slate-400" /> : <ChevronDown className="w-4 h-4 text-slate-400" />}
                </button>

                {showMetricsGuide && (
                  <div className="px-3.5 pb-3.5 pt-2 border-t border-slate-800/80 space-y-2 text-[11px] text-slate-300 leading-relaxed">
                    <p>
                      <strong className="text-emerald-400">Readiness (0–100%):</strong> nivel de recuperación diario según sueño, energía, calma, DOMS y ánimo (<strong>75–100% Óptimo</strong> · 55–74% Moderado · &lt;55% Fatiga alta).
                    </p>
                    <p>
                      <strong className="text-amber-400">sRPE (1–10) y Carga AU:</strong> el sRPE mide qué tan duro sentiste el entrenamiento (1 suave a 10 máximo). Al multiplicarlo por los minutos obtienes las <strong>AU (Unidades Arbitrarias de Carga)</strong>. Ejemplo: <code className="font-mono text-white">sRPE 5 × 180 min = 900 AU</code> (&lt;300 Ligera · 300–599 Moderada · 600–849 Alta · ≥850 Muy exigente).
                    </p>
                    <p>
                      <strong className="text-sky-400">ACWR (7d/28d):</strong> compara tu carga de los últimos 7 días frente a tu promedio de 4 semanas. La zona segura anti-lesiones es <strong>0.80 a 1.30</strong>; superar <strong>1.50</strong> indica pico brusco de carga.
                    </p>
                  </div>
                )}
              </div>

              {metrics?.alerts?.length > 0 && (
                <div className="p-3.5 rounded-2xl bg-red-950/25 border border-red-500/40 space-y-1">
                  <p className="text-[10px] font-black uppercase tracking-wider text-red-300 flex items-center gap-1.5">
                    <AlertTriangle className="w-3.5 h-3.5" />
                    Alertas Activas
                  </p>
                  {metrics.alerts.map((al, i) => (
                    <p key={i} className="text-xs text-red-200">• {al}</p>
                  ))}
                </div>
              )}

              {/* Formulario Check-in 15s */}
              <form onSubmit={handleSaveWellness} className="bg-slate-950/70 border border-slate-800 rounded-2xl p-4 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h4 className="text-xs font-black uppercase tracking-wider text-emerald-400">Nuevo Check-in Diario (15s)</h4>
                    <p className="text-[10px] text-slate-400">Escala Wellness 1–5: <strong className="text-slate-200">1 = Peor estado · 5 = Estado óptimo</strong></p>
                  </div>
                  <input
                    type="date"
                    value={date}
                    onChange={e => setDate(e.target.value)}
                    className="bg-slate-900 border border-slate-700 rounded-lg px-2.5 py-1 text-xs text-white"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5 text-xs">
                  {[
                    { label: 'Sueño', val: sleep, set: setSleep },
                    { label: 'Energía', val: fatigue, set: setFatigue },
                    { label: 'Calma / Estrés', val: stress, set: setStress },
                    { label: 'Frescura DOMS', val: doms, set: setDoms },
                    { label: 'Ánimo / Ganas', val: mood, set: setMood },
                    { label: 'Hidratación', val: hydration, set: setHydration }
                  ].map(f => (
                    <div key={f.label} className="bg-slate-900/70 border border-slate-800/80 rounded-xl p-2.5">
                      <div className="flex items-start justify-between gap-2 mb-0.5">
                        <span className="text-[11px] font-bold text-slate-200 leading-tight">{f.label}</span>
                        <strong className="text-emerald-400 font-mono text-xs shrink-0">{f.val}/5</strong>
                      </div>
                      <span className="block text-[10px] text-slate-400 mb-1.5">{WELLNESS_SCALE_TEXT[f.val] || ''}</span>
                      <input type="range" min="1" max="5" value={f.val} onChange={e => f.set(Number(e.target.value))} className="w-full accent-emerald-500" />
                    </div>
                  ))}
                </div>

                {/* Etiquetas de contexto rápido en 1 toque */}
                <div>
                  <span className="block text-[10px] font-bold text-slate-400 uppercase mb-1.5">
                    Contexto del día (opcional, 1 toque)
                  </span>
                  <div className="flex flex-wrap gap-1.5">
                    {QUICK_CONTEXT_TAGS.map(tag => {
                      const active = contextTags.includes(tag);
                      return (
                        <button
                          key={tag}
                          type="button"
                          onClick={() => toggleContextTag(tag)}
                          className={`px-2.5 py-1 rounded-lg text-[10px] font-bold border transition-all cursor-pointer ${
                            active
                              ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/50'
                              : 'bg-slate-900 text-slate-400 border-slate-800 hover:text-slate-200'
                          }`}
                        >
                          {tag}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="pt-2 border-t border-slate-800/80 space-y-2">
                  <p className="text-[10px] text-slate-400">
                    Escala de Dolor Articular (EVA 0–10): <strong className="text-emerald-400">0 = Sin dolor (100% funcional)</strong> · <strong className="text-red-400">10 = Dolor máximo / incapacitante</strong>
                  </p>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div className="bg-slate-900/60 border border-slate-800 rounded-xl p-2.5">
                      <div className="flex items-center justify-between gap-2 mb-1">
                        <label className="text-[10px] font-bold text-amber-300 uppercase">
                          Dolor Rodilla / Rotuliano: <strong>{patellarPain}/10</strong>
                        </label>
                        <span className={`text-[9px] font-bold px-1.5 py-0.5 rounded border ${PAIN_LEVEL_BADGE(patellarPain).cls}`}>
                          {PAIN_LEVEL_BADGE(patellarPain).text}
                        </span>
                      </div>
                      <input type="range" min="0" max="10" value={patellarPain} onChange={e => setPatellarPain(Number(e.target.value))} className="w-full accent-amber-500" />
                    </div>
                    <div className="bg-slate-900/60 border border-slate-800 rounded-xl p-2.5">
                      <div className="flex items-center justify-between gap-2 mb-1">
                        <label className="text-[10px] font-bold text-sky-300 uppercase">
                          Dolor Hombro de Ataque: <strong>{shoulderPain}/10</strong>
                        </label>
                        <span className={`text-[9px] font-bold px-1.5 py-0.5 rounded border ${PAIN_LEVEL_BADGE(shoulderPain).cls}`}>
                          {PAIN_LEVEL_BADGE(shoulderPain).text}
                        </span>
                      </div>
                      <input type="range" min="0" max="10" value={shoulderPain} onChange={e => setShoulderPain(Number(e.target.value))} className="w-full accent-sky-500" />
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3 pt-1 border-t border-slate-800/80">
                  <div>
                    <label className="block text-[10px] font-bold text-slate-400 uppercase mb-1">Esfuerzo sRPE (1 Suave – 10 Máx)</label>
                    <input type="number" min="1" max="10" value={sRpe} onChange={e => setSRpe(Number(e.target.value))} className="w-full bg-slate-900 border border-slate-700 rounded-xl px-3 py-2 text-xs text-white" />
                  </div>
                  <div>
                    <label className="block text-[10px] font-bold text-slate-400 uppercase mb-1">Duración (min) — {sRpe * durationMin} AU</label>
                    <input type="number" min="0" max="300" value={durationMin} onChange={e => setDurationMin(Number(e.target.value))} className="w-full bg-slate-900 border border-slate-700 rounded-xl px-3 py-2 text-xs text-white" />
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={savingWellness}
                  className="w-full py-2.5 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-black disabled:opacity-50"
                >
                  {savingWellness ? 'Guardando...' : 'Guardar Check-in Wellness & Carga'}
                </button>
              </form>

              {/* Historial Reciente */}
              {metrics?.recentLogs?.length > 0 && (
                <div className="space-y-2">
                  <p className="text-[10px] font-black uppercase tracking-wider text-slate-400">Últimos Registros</p>
                  {metrics.recentLogs.slice(0, 6).map(l => (
                    <div key={l.id} className="flex items-center justify-between gap-2 bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-mono text-[11px] text-slate-400">{l.date}</span>
                        <span className="text-emerald-400 font-bold">sRPE {l.sRpe} × {l.durationMin}m</span>
                        <span className="text-amber-300 text-[11px]">Rod: {l.patellarPain || 0}/10</span>
                        <span className="text-sky-300 text-[11px]">Homb: {l.shoulderPain || 0}/10</span>
                      </div>
                      <button type="button" onClick={() => deleteWellnessLog(l.id)} className="text-slate-500 hover:text-red-400 p-1">
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </>
          )}

          {tab === 'clinical' && (
            <div className="space-y-4">
              {/* Estado Deportivo Return to Play */}
              <div className="space-y-2">
                <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-300">
                  Estado Deportivo Actual (Return to Play)
                </label>
                <div className="grid grid-cols-3 gap-2">
                  {[
                    { id: 'active', label: 'Activo (100%)', cls: 'bg-emerald-500 text-slate-950 border-emerald-400' },
                    { id: 'limited', label: 'Limitado', cls: 'bg-amber-500 text-slate-950 border-amber-400' },
                    { id: 'rehab', label: 'Rehab / Baja', cls: 'bg-red-500 text-white border-red-400' }
                  ].map(st => (
                    <button
                      key={st.id}
                      type="button"
                      onClick={() => setClinicalStatus(st.id)}
                      className={`py-2.5 px-3 rounded-xl text-xs font-black border transition-all ${
                        clinicalStatus === st.id ? st.cls : 'bg-slate-950 text-slate-400 border-slate-800'
                      }`}
                    >
                      {st.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Restricciones de Entrenamiento */}
              <div className="space-y-2">
                <label className="block text-[11px] font-bold uppercase tracking-wider text-amber-400">
                  Restricciones Activas al Planificar Sesiones
                </label>
                <div className="flex flex-wrap gap-1.5">
                  {Array.from(new Set([...RESTRICTION_PRESETS, ...restrictedExercises])).map(r => {
                    const active = restrictedExercises.includes(r);
                    return (
                      <button
                        key={r}
                        type="button"
                        onClick={() => toggleRestriction(r)}
                        className={`px-3 py-1.5 rounded-xl text-xs font-bold border transition-all cursor-pointer ${
                          active
                            ? 'bg-red-500/20 text-red-200 border-red-500/50'
                            : 'bg-slate-950 text-slate-400 border-slate-800 hover:border-slate-600'
                        }`}
                      >
                        {active ? '✓ ' : '+ '}{r}
                      </button>
                    );
                  })}
                </div>
                <div className="flex gap-2 pt-1">
                  <input
                    type="text"
                    value={customRestriction}
                    onChange={e => setCustomRestriction(e.target.value)}
                    onKeyDown={e => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        handleAddCustomRestriction();
                      }
                    }}
                    placeholder="Agregar otra restricción personalizada (ej. Sin remate en salto)..."
                    className="flex-1 bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-amber-500"
                  />
                  <button
                    type="button"
                    onClick={handleAddCustomRestriction}
                    className="inline-flex items-center gap-1 px-3 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-amber-300 text-xs font-bold shrink-0 cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Añadir</span>
                  </button>
                </div>
              </div>

              {/* Agregar Molestia / Lesión */}
              <div className="bg-slate-950/70 border border-slate-800 rounded-2xl p-4 space-y-3">
                <h4 className="text-xs font-black uppercase tracking-wider text-red-400 flex items-center gap-1.5">
                  <ShieldAlert className="w-4 h-4" />
                  Registrar Lesión o Molestia
                </h4>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                  <select
                    value={newInjury.zone}
                    onChange={e => setNewInjury(p => ({ ...p, zone: e.target.value }))}
                    className="bg-slate-900 border border-slate-700 rounded-xl px-3 py-2 text-xs text-white"
                  >
                    {INJURY_ZONES.map(z => <option key={z} value={z}>{z}</option>)}
                    <option value={CUSTOM_ZONE_OPTION}>+ Otra lesión / zona personalizada...</option>
                  </select>
                  <input
                    type="number"
                    min="1"
                    max="10"
                    value={newInjury.painLevel}
                    onChange={e => setNewInjury(p => ({ ...p, painLevel: Number(e.target.value) }))}
                    placeholder="Dolor 1-10"
                    className="bg-slate-900 border border-slate-700 rounded-xl px-3 py-2 text-xs text-white"
                  />
                  <select
                    value={newInjury.status}
                    onChange={e => setNewInjury(p => ({ ...p, status: e.target.value }))}
                    className="bg-slate-900 border border-slate-700 rounded-xl px-3 py-2 text-xs text-white"
                  >
                    <option value="limited">Limitado</option>
                    <option value="rehab">Rehabilitación</option>
                    <option value="resolved">Recuperado</option>
                  </select>
                </div>
                {newInjury.zone === CUSTOM_ZONE_OPTION && (
                  <input
                    type="text"
                    value={newInjury.customZone}
                    onChange={e => setNewInjury(p => ({ ...p, customZone: e.target.value }))}
                    placeholder="Escribe el nombre de la lesión o zona afectada (ej. Esguince dedo pulgar izq.)..."
                    className="w-full bg-slate-900 border border-red-500/50 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-red-400"
                  />
                )}
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={newInjury.notes}
                    onChange={e => setNewInjury(p => ({ ...p, notes: e.target.value }))}
                    placeholder="Detalle médico / kinesiólogo / protocolo..."
                    className="flex-1 bg-slate-900 border border-slate-700 rounded-xl px-3 py-2 text-xs text-white"
                  />
                  <button
                    type="button"
                    onClick={handleAddInjury}
                    className="inline-flex items-center gap-1 px-3.5 py-2 rounded-xl bg-red-600 hover:bg-red-500 text-white text-xs font-bold shrink-0"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Agregar</span>
                  </button>
                </div>
              </div>

              {/* Lista de Lesiones */}
              <div className="space-y-2">
                {injuries.map(inj => (
                  <div key={inj.id} className="flex items-center justify-between gap-2 bg-slate-950 border border-slate-800 rounded-xl p-3 text-xs">
                    <div>
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="font-bold text-white">{inj.zone}</span>
                        <span className="px-2 py-0.5 rounded-full bg-red-500/20 text-red-300 text-[10px] font-bold">
                          Dolor {inj.painLevel}/10
                        </span>
                        <span className="text-[10px] font-mono text-slate-500">{inj.date}</span>
                      </div>
                      {inj.notes && <p className="text-[11px] text-slate-400 mt-0.5">{inj.notes}</p>}
                    </div>
                    <button
                      type="button"
                      onClick={() => setInjuries(prev => prev.filter(x => x.id !== inj.id))}
                      className="p-1.5 text-slate-500 hover:text-red-400"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>

              <div className="flex justify-end pt-2 border-t border-slate-800">
                <button
                  type="button"
                  disabled={savingClinical}
                  onClick={handleSaveClinical}
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-black disabled:opacity-50"
                >
                  <Save className="w-4 h-4" />
                  <span>{savingClinical ? 'Guardando...' : 'Guardar Ficha Clínica'}</span>
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
