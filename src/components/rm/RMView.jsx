import React, { useState, useEffect, useMemo } from 'react';
import { useApp } from '../../context/AppContext';
import { Calculator, Save, TrendingUp, Award, Trash2, Share2, Activity, User, History, Dumbbell, Zap } from 'lucide-react';
import { PlateVisualizer } from '../common/PlateVisualizer';
import { PRShareCardModal } from '../common/PRShareCardModal';
import { ExerciseSearchSelect } from '../common/ExerciseSearchSelect';
import { toLocalISODate } from '../../utils/dateUtils';
import { isSameExercise } from '../../utils/vbtAnalysis';

const HILL_MAIN_LIFTS = [
  'Sentadilla (Squat)',
  'Sentadilla Anterior (Front Squat)',
  'Peso Muerto (Deadlift)',
  'Press Banca (Bench Press)',
  'Press Militar (Military Press)',
  'Hip Thrust'
];

const DLP_MAIN_LIFTS = [
  'Arranque (Snatch)',
  'Cargada (Clean)',
  'Envión (Jerk)',
  'Cargada de Potencia (Power Clean)',
  'Arranque de Potencia (Power Snatch)',
  'Empuje de Fuerza (Push Press)'
];

export const RMView = () => {
  const {
    athletes,
    exercises,
    rmRecords,
    addRMRecord,
    deleteRMRecord,
    addWellnessLog,
    isSuperAdmin,
    canInviteInActiveGym,
    isFreeSoloPlan,
    linkedAthlete
  } = useApp();
  const [sharePRData, setSharePRData] = useState(null);

  const isStaffInActiveGym = Boolean(isSuperAdmin || canInviteInActiveGym || isFreeSoloPlan);
  const selectableAthletes = isStaffInActiveGym
    ? athletes
    : (linkedAthlete ? athletes.filter(a => a.id === linkedAthlete.id) : []);
  const canEditRecord = (athleteId) => isStaffInActiveGym || Boolean(linkedAthlete && linkedAthlete.id === athleteId);

  const [selectedAthlete, setSelectedAthlete] = useState('');
  const [rightTab, setRightTab] = useState('profile'); // 'profile' | 'history'
  const [mobileTab, setMobileTab] = useState('register'); // 'register' | 'profile' | 'history'
  const [profileAthleteId, setProfileAthleteId] = useState(
    (!isStaffInActiveGym && linkedAthlete?.id) ? linkedAthlete.id : (athletes[0]?.id || '')
  );

  useEffect(() => {
    if (!isStaffInActiveGym && linkedAthlete?.id) {
      setSelectedAthlete(linkedAthlete.id);
      setProfileAthleteId(linkedAthlete.id);
    } else if (!profileAthleteId && athletes[0]?.id) {
      setProfileAthleteId(athletes[0].id);
    }
  }, [isStaffInActiveGym, linkedAthlete?.id, athletes, profileAthleteId]);

  const activeProfileAthlete = athletes.find(a => a.id === profileAthleteId) || null;
  const profileBw = Number(activeProfileAthlete?.weight) || 0;

  const athleteRmProfile = useMemo(() => {
    const athRms = (rmRecords || []).filter(r => r.userId === profileAthleteId);
    const getBestFor = (exName) => {
      let best = null;
      athRms.forEach(r => {
        if (!isSameExercise(r.exercise, exName)) return;
        const w = Number(r.weight) || 0;
        if (w > 0 && (!best || w > best.weight)) {
          best = { weight: w, date: r.date, exercise: r.exercise };
        }
      });
      return best;
    };

    const hillCards = HILL_MAIN_LIFTS.map(name => ({ name, best: getBestFor(name) }));
    const dlpCards = DLP_MAIN_LIFTS.map(name => ({ name, best: getBestFor(name) }));

    // Otros ejercicios registrados que no están en las 12 tarjetas principales
    const covered = [...HILL_MAIN_LIFTS, ...DLP_MAIN_LIFTS];
    const extraMap = new Map();
    athRms.forEach(r => {
      if (!r.exercise || covered.some(c => isSameExercise(c, r.exercise))) return;
      const key = r.exercise.toLowerCase();
      const w = Number(r.weight) || 0;
      if (!extraMap.has(key) || w > extraMap.get(key).best.weight) {
        extraMap.set(key, { name: r.exercise, best: { weight: w, date: r.date, exercise: r.exercise } });
      }
    });

    return {
      hillCards,
      dlpCards,
      extraCards: Array.from(extraMap.values()).sort((a, b) => b.best.weight - a.best.weight)
    };
  }, [rmRecords, profileAthleteId]);

  const handleQuickFillLift = (exerciseName) => {
    if (profileAthleteId) setSelectedAthlete(profileAthleteId);
    setSelectedExercise(exerciseName);
    setMobileTab('register');
  };
  const [selectedExercise, setSelectedExercise] = useState('');
  const [calcWeight, setCalcWeight] = useState('');
  const [calcReps, setCalcReps] = useState('');
  const [finalWeight, setFinalWeight] = useState('');
  const [date, setDate] = useState(() => toLocalISODate(new Date()));

  // Check-in opcional de Wellness / sRPE al registrar 1RM
  const [includeWellness, setIncludeWellness] = useState(false);
  const [wSrpe, setWSrpe] = useState(8);
  const [wDuration, setWDuration] = useState(60);
  const [wSleep, setWSleep] = useState(4);
  const [wFatigue, setWFatigue] = useState(4);
  const [wStress, setWStress] = useState(4);
  const [wDoms, setWDoms] = useState(4);
  const [wMood, setWMood] = useState(4);
  const [wHydration, setWHydration] = useState(4);
  const [wPatellar, setWPatellar] = useState(0);
  const [wShoulder, setWShoulder] = useState(0);

  // Lista completa de ejercicios (el modal permite filtrar por Tipo/Categoría y buscar arriba)
  const availableExercises = Object.values(exercises || {})
    .flatMap(list => (list || []).map(e => e.name))
    .filter(Boolean)
    .filter((v, idx, arr) => arr.indexOf(v) === idx)
    .sort((a, b) => a.localeCompare(b, 'es'));

  // Calcular con Brzycki
  const handleCalculateBrzycki = () => {
    const w = parseFloat(calcWeight);
    const r = parseInt(calcReps, 10);
    if (!w || !r) return;
    if (r === 1) {
      setFinalWeight(w.toString());
    } else {
      // Fórmula Brzycki: W * (36 / (37 - R))
      const estimated = w * (36 / (37 - Math.min(r, 12)));
      setFinalWeight(estimated.toFixed(1));
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!selectedAthlete || !selectedExercise || !finalWeight) return;

    const ok = await addRMRecord({
      userId: selectedAthlete,
      exercise: selectedExercise,
      weight: parseFloat(finalWeight),
      date: date
    });

    if (ok) {
      if (includeWellness) {
        const athObj = athletes.find(a => a.id === selectedAthlete);
        await addWellnessLog({
          athleteId: selectedAthlete,
          athleteName: athObj?.name || 'Atleta',
          date,
          sleep: Number(wSleep),
          fatigue: Number(wFatigue),
          stress: Number(wStress),
          doms: Number(wDoms),
          mood: Number(wMood),
          hydration: Number(wHydration),
          patellarPain: Number(wPatellar),
          shoulderPain: Number(wShoulder),
          sRpe: Number(wSrpe),
          durationMin: Number(wDuration),
          sessionLoad: Math.round((Number(wSrpe) || 0) * (Number(wDuration) || 0))
        });
      }
      setFinalWeight('');
      setCalcWeight('');
      setCalcReps('');
    }
  };

  // Mejores récords recientes
  const sortedRecords = [...rmRecords].sort((a, b) => {
    const da = a.date?.toDate ? a.date.toDate() : new Date(a.date || 0);
    const db = b.date?.toDate ? b.date.toDate() : new Date(b.date || 0);
    return db - da;
  });

  const getAthleteName = (id) => {
    const a = athletes.find(x => x.id === id);
    return a ? a.name : 'Atleta';
  };

  return (
    <div className="space-y-4 lg:space-y-0 animate-in fade-in duration-150">
      {/* Barra de pestañas unificada para móvil (en escritorio se muestran ambas columnas lado a lado) */}
      <div className="lg:hidden bg-slate-900 border border-slate-800 p-1.5 rounded-2xl shadow-xl grid grid-cols-3 gap-1.5">
        <button
          type="button"
          onClick={() => setMobileTab('register')}
          className={`flex items-center justify-center gap-1.5 px-2 py-2.5 rounded-xl text-xs font-bold transition-all truncate cursor-pointer ${
            mobileTab === 'register'
              ? 'bg-red-600 text-white shadow'
              : 'text-slate-400 hover:text-white hover:bg-slate-800/70'
          }`}
        >
          <TrendingUp className="w-3.5 h-3.5 shrink-0" />
          <span className="truncate">Registro 1RM</span>
        </button>
        <button
          type="button"
          onClick={() => {
            setRightTab('profile');
            setMobileTab('profile');
          }}
          className={`flex items-center justify-center gap-1.5 px-2 py-2.5 rounded-xl text-xs font-bold transition-all truncate cursor-pointer ${
            mobileTab === 'profile'
              ? 'bg-emerald-600 text-white shadow'
              : 'text-slate-400 hover:text-white hover:bg-slate-800/70'
          }`}
        >
          <User className="w-3.5 h-3.5 shrink-0" />
          <span className="truncate">Perfil Atleta</span>
        </button>
        <button
          type="button"
          onClick={() => {
            setRightTab('history');
            setMobileTab('history');
          }}
          className={`flex items-center justify-center gap-1.5 px-2 py-2.5 rounded-xl text-xs font-bold transition-all truncate cursor-pointer ${
            mobileTab === 'history'
              ? 'bg-amber-600 text-white shadow'
              : 'text-slate-400 hover:text-white hover:bg-slate-800/70'
          }`}
        >
          <History className="w-3.5 h-3.5 shrink-0" />
          <span className="truncate">Registros ({sortedRecords.length})</span>
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
      {/* Formulario de Registro */}
      <div className={`${mobileTab === 'register' ? 'block' : 'hidden lg:block'} lg:col-span-6 bg-slate-900 border border-slate-800 rounded-2xl p-6 lg:p-8 shadow-xl`}>
        <h3 className="text-xl font-bold text-white mb-6 flex items-center gap-2.5">
          <TrendingUp className="w-5 h-5 text-red-500" />
          <span>Registrar 1RM (Fuerza Máxima)</span>
        </h3>

        <form onSubmit={handleSubmit} className="space-y-5">
          <div>
            <label className="block text-xs font-semibold text-slate-300 mb-1.5 uppercase">
              Atleta *
            </label>
            <select
              required
              value={selectedAthlete}
              onChange={e => setSelectedAthlete(e.target.value)}
              disabled={!isStaffInActiveGym && selectableAthletes.length === 1}
              className="w-full bg-slate-800 border border-slate-700 rounded-xl px-3.5 py-2.5 text-white focus:outline-none focus:ring-2 focus:ring-red-500 text-sm disabled:opacity-80"
            >
              {isStaffInActiveGym && <option value="">-- Selecciona un atleta --</option>}
              {selectableAthletes.length === 0 && !isStaffInActiveGym && (
                <option value="">Sin ficha de atleta vinculada en esta sede</option>
              )}
              {selectableAthletes.map(a => (
                <option key={a.id} value={a.id}>{a.name}</option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-300 mb-1.5 uppercase">
              Ejercicio (abrir catálogo por tipo y buscador) *
            </label>
            <ExerciseSearchSelect
              required
              value={selectedExercise}
              onChange={setSelectedExercise}
              options={availableExercises}
              exercisesMap={exercises}
              placeholder="Toca para elegir ejercicio por categoría o buscar..."
            />
          </div>

          {/* Calculadora Estimada Brzycki */}
          <div className="bg-slate-800/60 border border-slate-700/60 rounded-xl p-4">
            <span className="text-xs font-bold text-slate-300 flex items-center gap-1.5 mb-3">
              <Calculator className="w-3.5 h-3.5 text-red-400" />
              Calculadora de 1RM Estimado (Brzycki)
            </span>
            <div className="grid grid-cols-3 gap-3 items-end">
              <div>
                <label className="block text-[11px] text-slate-400 mb-1">Peso (kg)</label>
                <input
                  type="number"
                  placeholder="Ej. 100"
                  value={calcWeight}
                  onChange={e => setCalcWeight(e.target.value)}
                  className="w-full bg-slate-700 border border-slate-600 rounded-lg px-2.5 py-1.5 text-white text-sm focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-[11px] text-slate-400 mb-1">Reps realizadas</label>
                <input
                  type="number"
                  placeholder="Ej. 5"
                  value={calcReps}
                  onChange={e => setCalcReps(e.target.value)}
                  className="w-full bg-slate-700 border border-slate-600 rounded-lg px-2.5 py-1.5 text-white text-sm focus:outline-none"
                />
              </div>
              <button
                type="button"
                onClick={handleCalculateBrzycki}
                className="bg-slate-700 hover:bg-slate-600 text-white font-semibold text-xs py-2 px-3 rounded-lg transition-colors"
              >
                Calcular
              </button>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1.5 uppercase">
                Peso 1RM Final (kg) *
              </label>
              <input
                type="number"
                step="0.5"
                required
                placeholder="140"
                value={finalWeight}
                onChange={e => setFinalWeight(e.target.value)}
                className="w-full bg-slate-800 border border-slate-700 rounded-xl px-3.5 py-2.5 text-white font-mono font-bold focus:outline-none focus:ring-2 focus:ring-red-500 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1.5 uppercase">
                Fecha *
              </label>
              <input
                type="date"
                required
                value={date}
                onChange={e => setDate(e.target.value)}
                className="w-full bg-slate-800 border border-slate-700 rounded-xl px-3.5 py-2.5 text-white focus:outline-none focus:ring-2 focus:ring-red-500 text-sm"
              />
            </div>
          </div>

          {(parseFloat(finalWeight) > 0 || parseFloat(calcWeight) > 0) && (
            <div className="pt-2">
              <PlateVisualizer targetWeight={parseFloat(finalWeight) || parseFloat(calcWeight) || 100} />
            </div>
          )}

          {/* Check-in opcional de Wellness y sRPE junto con este 1RM */}
          <div className="bg-slate-950/60 border border-slate-800 rounded-2xl p-4 space-y-3">
            <label className="flex items-center justify-between gap-3 cursor-pointer select-none">
              <span className="flex items-center gap-2 text-xs font-extrabold uppercase tracking-wider text-emerald-400">
                <Activity className="w-4 h-4 shrink-0" />
                <span>Registrar Wellness / sRPE con este 1RM</span>
              </span>
              <input
                type="checkbox"
                checked={includeWellness}
                onChange={e => setIncludeWellness(e.target.checked)}
                className="w-4 h-4 accent-emerald-500 rounded cursor-pointer"
              />
            </label>

            {includeWellness && (
              <div className="pt-2 border-t border-slate-800 space-y-3">
                <p className="text-[11px] text-slate-400">
                  Wellness 1–5 (<strong className="text-slate-200">1 = Bajo · 5 = Óptimo</strong>) · Dolor 0–10 (<strong className="text-emerald-400">0 = Sin dolor</strong> · <strong className="text-red-400">10 = Dolor máximo</strong>)
                </p>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[10px] font-bold text-slate-400 uppercase mb-1">
                      sRPE Toma de Marca (1–10)
                    </label>
                    <input
                      type="number"
                      min="1"
                      max="10"
                      value={wSrpe}
                      onChange={e => setWSrpe(Number(e.target.value))}
                      className="w-full bg-slate-900 border border-slate-700 rounded-xl px-3 py-2 text-xs font-mono font-bold text-white focus:outline-none focus:border-emerald-500"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] font-bold text-slate-400 uppercase mb-1">
                      Duración (min) — {Math.round((Number(wSrpe) || 0) * (Number(wDuration) || 0))} AU
                    </label>
                    <input
                      type="number"
                      min="5"
                      max="300"
                      value={wDuration}
                      onChange={e => setWDuration(Number(e.target.value))}
                      className="w-full bg-slate-900 border border-slate-700 rounded-xl px-3 py-2 text-xs font-mono font-bold text-white focus:outline-none focus:border-emerald-500"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5 text-[11px]">
                  {[
                    { label: 'Sueño', val: wSleep, set: setWSleep },
                    { label: 'Energía', val: wFatigue, set: setWFatigue },
                    { label: 'Calma / Estrés', val: wStress, set: setWStress },
                    { label: 'Frescura DOMS', val: wDoms, set: setWDoms },
                    { label: 'Ánimo / Ganas', val: wMood, set: setWMood },
                    { label: 'Hidratación', val: wHydration, set: setWHydration }
                  ].map(item => (
                    <div key={item.label} className="bg-slate-900/80 border border-slate-800 rounded-xl p-2.5">
                      <div className="flex items-start justify-between gap-2 text-slate-200 mb-1">
                        <span className="leading-tight font-semibold">{item.label}</span>
                        <strong className="text-emerald-400 font-mono shrink-0">{item.val}/5</strong>
                      </div>
                      <input
                        type="range"
                        min="1"
                        max="5"
                        value={item.val}
                        onChange={e => item.set(Number(e.target.value))}
                        className="w-full accent-emerald-500"
                      />
                    </div>
                  ))}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-[11px]">
                  <div className="bg-slate-900/80 border border-slate-800 rounded-xl p-2">
                    <div className="flex justify-between text-amber-300 mb-0.5">
                      <span>Dolor Rodilla (0 = Sin dolor)</span>
                      <strong className="font-mono">{wPatellar}/10</strong>
                    </div>
                    <input
                      type="range"
                      min="0"
                      max="10"
                      value={wPatellar}
                      onChange={e => setWPatellar(Number(e.target.value))}
                      className="w-full accent-amber-500"
                    />
                  </div>
                  <div className="bg-slate-900/80 border border-slate-800 rounded-xl p-2">
                    <div className="flex justify-between text-sky-300 mb-0.5">
                      <span>Dolor Hombro (0 = Sin dolor)</span>
                      <strong className="font-mono">{wShoulder}/10</strong>
                    </div>
                    <input
                      type="range"
                      min="0"
                      max="10"
                      value={wShoulder}
                      onChange={e => setWShoulder(Number(e.target.value))}
                      className="w-full accent-sky-500"
                    />
                  </div>
                </div>
              </div>
            )}
          </div>

          <button
            type="submit"
            className="w-full flex items-center justify-center gap-2 bg-emerald-600 hover:bg-emerald-700 text-white font-semibold py-3 px-6 rounded-xl shadow-lg shadow-emerald-950/40 transition-colors"
          >
            <Save className="w-4 h-4" />
            <span>Guardar Registro de 1RM</span>
          </button>
        </form>
      </div>

      {/* Columna Derecha: Perfil Atleta (Ley de Hill + DLP) & Últimos Registros 1RM */}
      <div className={`${mobileTab !== 'register' ? 'flex' : 'hidden lg:flex'} lg:col-span-6 space-y-4 flex-col`}>
        <div className="hidden lg:grid bg-slate-900 border border-slate-800 p-1.5 rounded-2xl shadow-xl grid-cols-2 gap-1.5">
          <button
            type="button"
            onClick={() => setRightTab('profile')}
            className={`flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold transition-all ${
              rightTab === 'profile'
                ? 'bg-emerald-600 text-white shadow'
                : 'text-slate-400 hover:text-white hover:bg-slate-800/70'
            }`}
          >
            <User className="w-4 h-4 shrink-0" />
            <span>Perfil Atleta</span>
          </button>
          <button
            type="button"
            onClick={() => setRightTab('history')}
            className={`flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold transition-all ${
              rightTab === 'history'
                ? 'bg-amber-600 text-white shadow'
                : 'text-slate-400 hover:text-white hover:bg-slate-800/70'
            }`}
          >
            <History className="w-4 h-4 shrink-0" />
            <span>Últimos Registros ({sortedRecords.length})</span>
          </button>
        </div>

        {rightTab === 'profile' ? (
          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 sm:p-6 shadow-xl space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-slate-800">
              <div>
                <h3 className="text-base font-black text-white flex items-center gap-2">
                  <User className="w-4 h-4 text-emerald-400" />
                  <span>Perfil 1RM — Ley de Hill & DLP</span>
                </h3>
                <p className="text-[11px] text-slate-400">
                  Toca cualquier ejercicio (con marca o vacío) para cargarlo directo en el formulario de la izquierda.
                </p>
              </div>
              <select
                value={profileAthleteId}
                onChange={e => {
                  setProfileAthleteId(e.target.value);
                  setSelectedAthlete(e.target.value);
                }}
                disabled={!isStaffInActiveGym && selectableAthletes.length === 1}
                className="bg-slate-950 border border-slate-700 rounded-xl px-3 py-1.5 text-xs font-bold text-white"
              >
                {selectableAthletes.map(a => (
                  <option key={a.id} value={a.id}>
                    {a.name}{a.weight ? ` (${a.weight} kg)` : ''}
                  </option>
                ))}
              </select>
            </div>

            {/* Bloque 1: Ley de Hill (Fuerza Base) */}
            <div className="space-y-2">
              <span className="text-[10px] font-black uppercase tracking-wider text-sky-400 flex items-center gap-1.5">
                <Dumbbell className="w-3.5 h-3.5" />
                <span>Ley de Hill (Fuerza Base)</span>
              </span>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                {athleteRmProfile.hillCards.map(c => (
                  <button
                    key={c.name}
                    type="button"
                    onClick={() => handleQuickFillLift(c.name)}
                    className={`p-3 rounded-xl border text-left transition-all ${
                      c.best
                        ? 'bg-slate-950 border-slate-800 hover:border-sky-500/60'
                        : 'bg-slate-950/50 border-dashed border-slate-800 hover:border-sky-500/50'
                    }`}
                  >
                    <span className="text-[10px] font-bold text-slate-400 uppercase block truncate" title={c.name}>
                      {c.name}
                    </span>
                    <span className={`text-lg font-mono font-black block mt-0.5 ${c.best ? 'text-white' : 'text-slate-600'}`}>
                      {c.best ? `${c.best.weight} kg` : '--'}
                    </span>
                    <span className="text-[10px] font-mono text-slate-500 block truncate">
                      {c.best
                        ? (profileBw > 0 ? `${(c.best.weight / profileBw).toFixed(2)}× BW` : 'Registrado')
                        : 'Tocar para registrar'}
                    </span>
                  </button>
                ))}
              </div>
            </div>

            {/* Bloque 2: DLP (Derivados Olímpicos) */}
            <div className="space-y-2 pt-2 border-t border-slate-800/80">
              <span className="text-[10px] font-black uppercase tracking-wider text-amber-400 flex items-center gap-1.5">
                <Zap className="w-3.5 h-3.5" />
                <span>DLP (Derivados Olímpicos)</span>
              </span>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                {athleteRmProfile.dlpCards.map(c => (
                  <button
                    key={c.name}
                    type="button"
                    onClick={() => handleQuickFillLift(c.name)}
                    className={`p-3 rounded-xl border text-left transition-all ${
                      c.best
                        ? 'bg-slate-950 border-slate-800 hover:border-amber-500/60'
                        : 'bg-slate-950/50 border-dashed border-slate-800 hover:border-amber-500/50'
                    }`}
                  >
                    <span className="text-[10px] font-bold text-slate-400 uppercase block truncate" title={c.name}>
                      {c.name}
                    </span>
                    <span className={`text-lg font-mono font-black block mt-0.5 ${c.best ? 'text-amber-400' : 'text-slate-600'}`}>
                      {c.best ? `${c.best.weight} kg` : '--'}
                    </span>
                    <span className="text-[10px] font-mono text-slate-500 block truncate">
                      {c.best
                        ? (profileBw > 0 ? `${(c.best.weight / profileBw).toFixed(2)}× BW` : 'Registrado')
                        : 'Tocar para registrar'}
                    </span>
                  </button>
                ))}
              </div>
            </div>

            {/* Otros ejercicios registrados */}
            {athleteRmProfile.extraCards.length > 0 && (
              <div className="space-y-2 pt-2 border-t border-slate-800/80">
                <span className="text-[10px] font-black uppercase tracking-wider text-emerald-400 block">
                  Otros Ejercicios Registrados ({athleteRmProfile.extraCards.length})
                </span>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                  {athleteRmProfile.extraCards.map(c => (
                    <button
                      key={c.name}
                      type="button"
                      onClick={() => handleQuickFillLift(c.name)}
                      className="p-2.5 rounded-xl bg-slate-950 border border-slate-800 hover:border-emerald-500/50 text-left transition-all"
                    >
                      <span className="text-[10px] font-bold text-slate-400 block truncate" title={c.name}>{c.name}</span>
                      <span className="text-sm font-mono font-black text-emerald-400">{c.best.weight} kg</span>
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>
        ) : (
          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6 lg:p-8 shadow-xl flex flex-col">
            <h3 className="text-xl font-bold text-white mb-6 flex items-center gap-2.5">
              <Award className="w-5 h-5 text-amber-400" />
              <span>Últimos Registros 1RM</span>
            </h3>

            <div className="flex-1 overflow-y-auto custom-scrollbar max-h-[500px] pr-2 space-y-3">
              {sortedRecords.length === 0 ? (
                <p className="text-sm text-slate-500 text-center py-12">No hay marcas de 1RM guardadas todavía.</p>
              ) : (
                sortedRecords.map((r) => (
                  <div
                    key={r.id}
                    className="bg-slate-800/60 border border-slate-700/50 p-4 rounded-xl flex items-center justify-between hover:bg-slate-800 transition-colors"
                  >
                    <div>
                      <p className="text-sm font-bold text-white">{r.exercise}</p>
                      <p className="text-xs text-slate-400">{getAthleteName(r.userId)}</p>
                      <p className="text-[11px] text-slate-500 mt-1">
                        {r.date?.toDate ? r.date.toDate().toLocaleDateString('es-ES') : r.date}
                      </p>
                    </div>
                    <div className="flex items-center gap-2 sm:gap-3">
                      <span className="text-lg font-black font-mono text-emerald-400">{r.weight} kg</span>
                      <button
                        type="button"
                        onClick={() => setSharePRData({
                          athlete: athletes.find(a => a.id === r.userId) || null,
                          athleteName: getAthleteName(r.userId),
                          exercise: r.exercise,
                          value: r.weight,
                          unit: 'kg',
                          date: r.date
                        })}
                        className="p-1.5 text-amber-400 hover:text-amber-300 hover:bg-amber-500/15 rounded-lg transition-colors"
                        title="Compartir Tarjeta de PR"
                      >
                        <Share2 className="w-4 h-4" />
                      </button>
                      {canEditRecord(r.userId) && (
                        <button
                          onClick={() => deleteRMRecord(r.id)}
                          className="p-1.5 text-slate-500 hover:text-red-400 hover:bg-slate-700/50 rounded-lg transition-colors"
                          title="Eliminar"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      )}
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        )}
      </div>

      <PRShareCardModal
        isOpen={!!sharePRData}
        onClose={() => setSharePRData(null)}
        prData={sharePRData}
      />
      </div>
    </div>
  );
};
