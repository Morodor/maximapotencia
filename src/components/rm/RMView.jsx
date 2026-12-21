import React, { useState, useEffect } from 'react';
import { useApp } from '../../context/AppContext';
import { Calculator, Save, TrendingUp, Award, Trash2, Share2, Activity } from 'lucide-react';
import { PlateVisualizer } from '../common/PlateVisualizer';
import { PRShareCardModal } from '../common/PRShareCardModal';
import { ExerciseSearchSelect } from '../common/ExerciseSearchSelect';
import { toLocalISODate } from '../../utils/dateUtils';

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

  useEffect(() => {
    if (!isStaffInActiveGym && linkedAthlete?.id) {
      setSelectedAthlete(linkedAthlete.id);
    }
  }, [isStaffInActiveGym, linkedAthlete?.id]);
  const [selectedCategory, setSelectedCategory] = useState('ALL');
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

  const exerciseCategories = Object.keys(exercises || {}).filter(
    cat => Array.isArray(exercises[cat]) && exercises[cat].length > 0
  );

  // Lista de ejercicios filtrada según la categoría seleccionada (o todas)
  const availableExercises = (
    selectedCategory === 'ALL'
      ? Object.values(exercises || {}).flatMap(list => (list || []).map(e => e.name))
      : (exercises?.[selectedCategory] || []).map(e => e.name)
  )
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
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 animate-in fade-in duration-150">
      {/* Formulario de Registro */}
      <div className="lg:col-span-6 bg-slate-900 border border-slate-800 rounded-2xl p-6 lg:p-8 shadow-xl">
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

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1.5 uppercase">
                Tipo de Ejercicio (Categoría)
              </label>
              <select
                value={selectedCategory}
                onChange={e => {
                  const nextCat = e.target.value;
                  setSelectedCategory(nextCat);
                  if (nextCat !== 'ALL') {
                    const catNames = (exercises?.[nextCat] || []).map(ex => ex.name);
                    if (selectedExercise && !catNames.includes(selectedExercise)) {
                      setSelectedExercise('');
                    }
                  }
                }}
                className="w-full bg-slate-800 border border-slate-700 rounded-xl px-3.5 py-2.5 text-white focus:outline-none focus:ring-2 focus:ring-red-500 text-sm"
              >
                <option value="ALL">Todas las categorías</option>
                {exerciseCategories.map(cat => (
                  <option key={cat} value={cat}>{cat}</option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1.5 uppercase">
                Ejercicio *
              </label>
              <ExerciseSearchSelect
                required
                value={selectedExercise}
                onChange={setSelectedExercise}
                options={availableExercises}
                exercisesMap={exercises}
                placeholder="Buscar ejercicio (ej. sentadilla, squat, clean)..."
              />
            </div>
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

      {/* Historial de Récords 1RM */}
      <div className="lg:col-span-6 bg-slate-900 border border-slate-800 rounded-2xl p-6 lg:p-8 shadow-xl flex flex-col">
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

      <PRShareCardModal
        isOpen={!!sharePRData}
        onClose={() => setSharePRData(null)}
        prData={sharePRData}
      />
    </div>
  );
};
