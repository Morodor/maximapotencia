import React, { useState, useEffect } from 'react';
import { useApp } from '../../context/AppContext';
import { Zap, Save, Trash2, Award, Camera, Edit3, History, ArrowRight, Sparkles, ArrowUpRight } from 'lucide-react';
import { getVelocityZone } from '../../utils/vbtAnalysis';
import { BarbellCameraTracker } from './BarbellCameraTracker';
import { SpeedTrackerModal } from './SpeedTrackerModal';
import { JumpAssessmentPanel } from './JumpAssessmentPanel';
import { ExerciseSearchSelect } from '../common/ExerciseSearchSelect';

export const PowerView = () => {
  const {
    athletes,
    exercises,
    powerRecords,
    addPowerRecord,
    deletePowerRecord,
    setCurrentPanel,
    isSuperAdmin,
    canInviteInActiveGym,
    isFreeSoloPlan,
    linkedAthlete
  } = useApp();

  const isStaffInActiveGym = Boolean(isSuperAdmin || canInviteInActiveGym || isFreeSoloPlan);
  const selectableAthletes = isStaffInActiveGym
    ? athletes
    : (linkedAthlete ? athletes.filter(a => a.id === linkedAthlete.id) : []);
  const canEditRecord = (athleteId) => isStaffInActiveGym || Boolean(linkedAthlete && linkedAthlete.id === athleteId);

  const [rightTab, setRightTab] = useState('history'); // 'history' | 'jumps' | 'camera'

  // Estados de Registro Manual
  const [selectedAthlete, setSelectedAthlete] = useState('');

  useEffect(() => {
    if (!isStaffInActiveGym && linkedAthlete?.id) {
      setSelectedAthlete(linkedAthlete.id);
    }
  }, [isStaffInActiveGym, linkedAthlete?.id]);
  const [selectedCategory, setSelectedCategory] = useState('Balístico Explosivo');
  const [selectedExercise, setSelectedExercise] = useState('');
  const [distance, setDistance] = useState('');
  const [load, setLoad] = useState('');
  const [velocity, setVelocity] = useState('');
  const [date, setDate] = useState(new Date().toISOString().split('T')[0]);

  // Modal Suite Speed Tracker
  const [isSpeedTrackerModalOpen, setIsSpeedTrackerModalOpen] = useState(false);

  const categoryExercises = (exercises[selectedCategory] || []).map(e => e.name);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!selectedAthlete || !selectedExercise) return;

    const payload = {
      userId: selectedAthlete,
      exercise: selectedExercise,
      category: selectedCategory,
      distance: distance ? parseFloat(distance) : null,
      load: load ? parseFloat(load) : null,
      velocity: velocity ? parseFloat(velocity) : null,
      date: date
    };

    const ok = await addPowerRecord(payload);
    if (ok) {
      setDistance('');
      setLoad('');
      setVelocity('');
    }
  };

  const sortedRecords = [...powerRecords].sort((a, b) => {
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
      {/* COLUMNA IZQUIERDA (Principal — igual que Registro de 1RM): Registro de Potencia / Velocidad */}
      <div className="lg:col-span-6 bg-slate-900 border border-slate-800 rounded-2xl p-6 lg:p-8 shadow-xl h-fit">
        <h3 className="text-xl font-bold text-white mb-6 flex items-center gap-2.5">
          <Zap className="w-5 h-5 text-amber-400" />
          <span>Registrar Potencia / Velocidad (VBT)</span>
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
                Tipo de Ejercicio (Categoría) *
              </label>
              <select
                value={selectedCategory}
                onChange={e => {
                  setSelectedCategory(e.target.value);
                  setSelectedExercise('');
                }}
                className="w-full bg-slate-800 border border-slate-700 rounded-xl px-3.5 py-2.5 text-white focus:outline-none focus:ring-2 focus:ring-red-500 text-sm"
              >
                {Object.keys(exercises).map(cat => (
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
                options={categoryExercises}
                exercisesMap={exercises}
                placeholder="Buscar ejercicio..."
              />
            </div>
          </div>

          {/* Métricas: Distancia, Carga, Velocidad */}
          <div className="grid grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1.5 uppercase">
                Distancia (cm)
              </label>
              <input
                type="number"
                step="0.1"
                placeholder="Ej. 52.5"
                value={distance}
                onChange={e => setDistance(e.target.value)}
                className="w-full bg-slate-800 border border-slate-700 rounded-xl px-3 py-2 text-white font-mono text-sm focus:outline-none focus:ring-2 focus:ring-red-500"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1.5 uppercase">
                Carga (kg)
              </label>
              <input
                type="number"
                step="0.5"
                placeholder="Ej. 20"
                value={load}
                onChange={e => setLoad(e.target.value)}
                className="w-full bg-slate-800 border border-slate-700 rounded-xl px-3 py-2 text-white font-mono text-sm focus:outline-none focus:ring-2 focus:ring-red-500"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1.5 uppercase">
                Velocidad (m/s)
              </label>
              <input
                type="number"
                step="0.01"
                placeholder="Ej. 1.25"
                value={velocity}
                onChange={e => setVelocity(e.target.value)}
                className="w-full bg-slate-800 border border-slate-700 rounded-xl px-3 py-2 text-white font-mono text-sm focus:outline-none focus:ring-2 focus:ring-red-500"
              />
            </div>
          </div>

          {parseFloat(velocity) > 0 && (() => {
            const z = getVelocityZone(velocity);
            if (!z) return null;
            return (
              <div
                className="p-3 rounded-xl border flex items-center justify-between text-xs animate-in fade-in"
                style={{ borderColor: `${z.color}50`, backgroundColor: `${z.color}15` }}
              >
                <div className="flex items-center gap-2">
                  <span className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: z.color }} />
                  <span className="font-bold text-white">{z.name}</span>
                  <span className="text-slate-400 text-[11px]">• {z.desc}</span>
                </div>
                <span className="font-mono font-bold" style={{ color: z.color }}>
                  {velocity} m/s
                </span>
              </div>
            );
          })()}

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

          <button
            type="submit"
            className="w-full flex items-center justify-center gap-2 bg-amber-600 hover:bg-amber-700 text-white font-semibold py-3 px-6 rounded-xl shadow-lg shadow-amber-950/40 transition-colors"
          >
            <Save className="w-4 h-4" />
            <span>Guardar Medición de Potencia</span>
          </button>
        </form>
      </div>

      {/* COLUMNA DERECHA: Todo lo demás (Historial, Saltos & Vóley, VBT Cam y Suite VBT Lab) */}
      <div className="lg:col-span-6 space-y-5 flex flex-col">
        {/* Selector de pestañas de la columna derecha */}
        <div className="bg-slate-900 border border-slate-800 p-2 rounded-2xl shadow-xl flex flex-wrap gap-1.5">
          <button
            type="button"
            onClick={() => setRightTab('history')}
            className={`flex-1 flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold transition-all ${
              rightTab === 'history'
                ? 'bg-amber-600 text-white shadow'
                : 'text-slate-400 hover:text-white hover:bg-slate-800/70'
            }`}
          >
            <History className="w-4 h-4 shrink-0" />
            <span>Registros ({powerRecords.length})</span>
          </button>

          <button
            type="button"
            onClick={() => setRightTab('jumps')}
            className={`flex-1 flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold transition-all ${
              rightTab === 'jumps'
                ? 'bg-emerald-600 text-white shadow'
                : 'text-emerald-300/85 hover:text-white hover:bg-slate-800/70'
            }`}
          >
            <ArrowUpRight className="w-4 h-4 shrink-0" />
            <span>Saltos & Vóley</span>
          </button>

          <button
            type="button"
            onClick={() => setRightTab('camera')}
            className={`flex-1 flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold transition-all ${
              rightTab === 'camera'
                ? 'bg-red-600 text-white shadow'
                : 'text-slate-400 hover:text-white hover:bg-slate-800/70'
            }`}
          >
            <Camera className="w-4 h-4 shrink-0" />
            <span>VBT Cam</span>
          </button>
        </div>

        {/* Pestaña Derecha 1: Últimos Registros Guardados */}
        {rightTab === 'history' && (
          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6 shadow-xl flex flex-col space-y-4">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-lg font-bold text-white flex items-center gap-2">
                <Award className="w-5 h-5 text-amber-400" />
                <span>Últimos Registros de Potencia</span>
              </h3>
              <button
                type="button"
                onClick={() => setIsSpeedTrackerModalOpen(true)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-red-600/20 hover:bg-red-600/30 border border-red-500/40 text-red-300 text-[11px] font-bold transition-colors"
              >
                <Sparkles className="w-3.5 h-3.5" />
                <span>VBT Lab</span>
              </button>
            </div>

            <div className="flex-1 overflow-y-auto custom-scrollbar max-h-[540px] pr-1.5 space-y-2.5">
              {sortedRecords.length === 0 ? (
                <div className="py-12 text-center text-xs text-slate-500">
                  No hay mediciones de potencia registradas todavía.
                </div>
              ) : (
                sortedRecords.map((p) => {
                  const metrics = [];
                  if (p.distance) metrics.push(`${p.distance} cm`);
                  if (p.load) metrics.push(`${p.load} kg`);
                  if (p.velocity) metrics.push(`${p.velocity} m/s`);

                  return (
                    <div
                      key={p.id}
                      className="bg-slate-800/60 border border-slate-700/50 p-3.5 rounded-xl flex items-center justify-between gap-3 hover:bg-slate-800 transition-colors"
                    >
                      <div className="min-w-0">
                        <p className="text-sm font-bold text-white truncate">{p.exercise}</p>
                        <p className="text-xs text-slate-400">{getAthleteName(p.userId)}</p>
                        <p className="text-[11px] text-slate-500 mt-0.5">
                          {p.date?.toDate ? p.date.toDate().toLocaleDateString('es-ES') : p.date}
                          {p.category ? ` · ${p.category}` : ''}
                        </p>
                      </div>
                      <div className="flex items-center gap-3 shrink-0">
                        <span className="text-xs sm:text-sm font-bold font-mono text-amber-400">
                          {metrics.join(' • ') || '--'}
                        </span>
                        {canEditRecord(p.userId) && (
                          <button
                            onClick={() => deletePowerRecord(p.id)}
                            className="p-1.5 text-slate-500 hover:text-red-400 hover:bg-slate-700/50 rounded-lg transition-colors"
                            title="Eliminar"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        )}

        {/* Pestaña Derecha 2: Saltos & Vóley */}
        {rightTab === 'jumps' && <JumpAssessmentPanel />}

        {/* Pestaña Derecha 3: VBT Cam + VBT Lab */}
        {rightTab === 'camera' && (
          <div className="space-y-4">
            <div className="bg-gradient-to-r from-red-950/40 via-slate-900 to-slate-900 border border-red-500/30 p-4 rounded-2xl flex flex-wrap items-center justify-between gap-3 shadow-xl">
              <div className="flex items-center gap-2.5 min-w-0">
                <Sparkles className="w-5 h-5 text-red-400 shrink-0" />
                <div className="min-w-0">
                  <span className="text-white font-bold text-xs block">Suite Máxima Potencia • VBT Lab</span>
                  <span className="text-[11px] text-slate-400">Vincula tu serie por cámara en 1 toque.</span>
                </div>
              </div>
              <button
                onClick={() => setIsSpeedTrackerModalOpen(true)}
                className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-red-600 hover:bg-red-700 text-white font-bold text-xs shrink-0"
              >
                <Zap className="w-3.5 h-3.5 fill-white" />
                <span>Abrir VBT Lab</span>
              </button>
            </div>

            <BarbellCameraTracker onRecordSaved={() => {}} />

            <div className="bg-slate-900 border border-slate-800 p-4 rounded-2xl flex flex-wrap items-center justify-between gap-3">
              <p className="text-xs text-slate-300 font-semibold">
                ¿Ver Curva Carga-Velocidad y 1RM Estimado?
              </p>
              <button
                onClick={() => setCurrentPanel('analysis')}
                className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-semibold border border-slate-700"
              >
                <span>Centro de Análisis</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Modal de Integración con Speed Tracker */}
      <SpeedTrackerModal
        isOpen={isSpeedTrackerModalOpen}
        onClose={() => setIsSpeedTrackerModalOpen(false)}
        athleteName={getAthleteName(selectedAthlete) || 'Atleta'}
        exercise={selectedExercise || 'Sentadilla (Squat)'}
        load={load || '100'}
      />
    </div>
  );
};
