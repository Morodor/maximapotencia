import React, { useState, useEffect } from 'react';
import { useApp } from '../../context/AppContext';
import { Dumbbell, Zap, SkipForward, Target } from 'lucide-react';
import { ExerciseSearchSelect } from '../common/ExerciseSearchSelect';
import { VideoVbtJumpAnalyzer } from './VideoVbtJumpAnalyzer';
import { playBeep } from '../../utils/feedback';

export const BarbellCameraTracker = ({ onRecordSaved }) => {
  const { athletes, groups, getAthleteGroups, exercises, addPowerRecord } = useApp();

  // Selector Principal de Modo: 'barbell' (Velocidad VBT) | 'jump' (Altura / Tiempo de Vuelo)
  const [trackerMode, setTrackerMode] = useState('barbell');
  const [selectedGroup, setSelectedGroup] = useState('all');

  const availableAthletes = selectedGroup === 'all'
    ? athletes
    : athletes.filter(a => {
        const gList = getAthleteGroups(a);
        return gList.some(g => g.id === selectedGroup);
      });

  const [selectedAthlete, setSelectedAthlete] = useState(athletes[0]?.id || '');
  const [selectedExercise, setSelectedExercise] = useState('Sentadilla (Squat)');
  const [load, setLoad] = useState('100');

  useEffect(() => {
    if (availableAthletes.length > 0 && !availableAthletes.some(a => a.id === selectedAthlete)) {
      setSelectedAthlete(availableAthletes[0].id);
    }
  }, [availableAthletes, selectedAthlete]);

  const handleNextAthlete = () => {
    if (availableAthletes.length <= 1) return;
    const currentIndex = availableAthletes.findIndex(a => a.id === selectedAthlete);
    const nextIndex = (currentIndex + 1) % availableAthletes.length;
    setSelectedAthlete(availableAthletes[nextIndex].id);
    playBeep(700, 0.08);
  };

  const barbellExercises = [
    ...(exercises['Ley de Hill (Fuerza)'] || []).map(e => e.name),
    ...(exercises['Ley de Hill — Máquinas y Poleas'] || []).map(e => e.name),
    ...(exercises['DLP (Derivados del Levantamiento Olímpico)'] || []).map(e => e.name)
  ].sort();

  const activeAthlete = athletes.find(a => a.id === selectedAthlete) || availableAthletes[0] || null;

  return (
    <div className="space-y-4">
      {/* Selector de Modo + Configuración de Atleta y Serie (compacto, sin botones de cámara duplicados) */}
      <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4 shadow-xl space-y-3.5">
        <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-slate-800">
          <div className="grid grid-cols-3 p-1 bg-slate-950 rounded-xl border border-slate-800 w-full sm:w-auto sm:min-w-[420px] gap-1">
            <button
              type="button"
              onClick={() => setTrackerMode('barbell')}
              className={`flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg text-xs font-bold transition-all ${
                trackerMode === 'barbell'
                  ? 'bg-sky-600 text-white shadow'
                  : 'text-slate-400 hover:text-white hover:bg-slate-800/60'
              }`}
            >
              <Dumbbell className="w-4 h-4 shrink-0" />
              <span className="truncate">Barra (VBT)</span>
            </button>

            <button
              type="button"
              onClick={() => setTrackerMode('jump')}
              className={`flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg text-xs font-bold transition-all ${
                trackerMode === 'jump'
                  ? 'bg-emerald-600 text-white shadow'
                  : 'text-slate-400 hover:text-white hover:bg-slate-800/60'
              }`}
            >
              <Zap className="w-4 h-4 shrink-0" />
              <span className="truncate">Saltos</span>
            </button>

            <button
              type="button"
              onClick={() => setTrackerMode('throw')}
              className={`flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg text-xs font-bold transition-all ${
                trackerMode === 'throw'
                  ? 'bg-amber-500 text-slate-950 shadow'
                  : 'text-slate-400 hover:text-white hover:bg-slate-800/60'
              }`}
            >
              <Target className="w-4 h-4 shrink-0" />
              <span className="truncate">Lanzamientos</span>
            </button>
          </div>

          {availableAthletes.length > 1 && (
            <button
              type="button"
              onClick={handleNextAthlete}
              className="text-[11px] font-bold text-amber-400 hover:text-amber-300 flex items-center gap-1 shrink-0 px-2.5 py-1.5 rounded-xl bg-amber-500/10 border border-amber-500/20 active:scale-95 transition-all"
              title="Rotar al siguiente atleta de la cuadrilla"
            >
              <span>Siguiente Atleta</span>
              <SkipForward className="w-3.5 h-3.5" />
            </button>
          )}
        </div>

        {/* Filtro rápido de Cuadrilla */}
        {groups.length > 0 && (
          <div className="flex items-center gap-1.5 overflow-x-auto custom-scrollbar">
            <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider shrink-0">
              Cuadrilla:
            </span>
            <button
              type="button"
              onClick={() => setSelectedGroup('all')}
              className={`px-2 py-0.5 rounded-lg text-[10px] font-bold border transition-colors ${
                selectedGroup === 'all'
                  ? 'bg-slate-700 border-slate-600 text-white'
                  : 'bg-slate-800/60 border-slate-700/60 text-slate-400 hover:text-white'
              }`}
            >
              Todas ({athletes.length})
            </button>
            {groups.map(g => (
              <button
                type="button"
                key={g.id}
                onClick={() => {
                  setSelectedGroup(g.id);
                  const members = athletes.filter(
                    a => (a.groupIds && a.groupIds.includes(g.id)) || (g.athleteIds && g.athleteIds.includes(a.id))
                  );
                  if (members.length > 0) setSelectedAthlete(members[0].id);
                }}
                className={`px-2 py-0.5 rounded-lg text-[10px] font-bold border transition-colors flex items-center gap-1 shrink-0 ${
                  selectedGroup === g.id ? 'text-white' : 'hover:border-slate-600 opacity-80 hover:opacity-100'
                }`}
                style={{
                  backgroundColor: selectedGroup === g.id ? g.color : 'rgba(30, 41, 59, 0.6)',
                  borderColor: selectedGroup === g.id ? g.color : 'rgba(51, 65, 85, 0.6)',
                  color: selectedGroup === g.id ? '#ffffff' : g.color
                }}
              >
                <span
                  className="w-1.5 h-1.5 rounded-full"
                  style={{ backgroundColor: selectedGroup === g.id ? '#fff' : g.color }}
                />
                <span>{g.name}</span>
              </button>
            ))}
          </div>
        )}

        {/* Atleta, Ejercicio y Carga */}
        <div className={`grid grid-cols-1 ${trackerMode === 'barbell' ? 'sm:grid-cols-3' : 'sm:grid-cols-2'} gap-3 text-xs`}>
          <div>
            <label className="block text-slate-400 font-semibold mb-1 uppercase tracking-wider text-[10px]">
              Atleta
            </label>
            <select
              value={selectedAthlete}
              onChange={e => setSelectedAthlete(e.target.value)}
              className="w-full bg-slate-800 border border-slate-700 rounded-xl px-3 py-2 text-white font-semibold focus:outline-none focus:ring-2 focus:ring-sky-500"
            >
              {availableAthletes.map(a => (
                <option key={a.id} value={a.id}>{a.name}</option>
              ))}
            </select>
          </div>

          {trackerMode === 'barbell' && (
            <div>
              <label className="block text-slate-400 font-semibold mb-1 uppercase tracking-wider text-[10px]">
                Ejercicio con Barra
              </label>
              <ExerciseSearchSelect
                size="sm"
                value={selectedExercise}
                onChange={setSelectedExercise}
                options={barbellExercises}
                exercisesMap={exercises}
                placeholder="Buscar ejercicio..."
              />
            </div>
          )}

          <div>
            <label className="block text-slate-400 font-semibold mb-1 uppercase tracking-wider text-[10px]">
              {trackerMode === 'barbell'
                ? 'Carga en Barra (kg)'
                : trackerMode === 'throw'
                  ? 'Peso Implemento (kg)'
                  : 'Lastre Adicional (opcional kg)'}
            </label>
            <input
              type="number"
              step="0.5"
              value={load}
              onChange={e => setLoad(e.target.value)}
              placeholder={trackerMode === 'barbell' ? '100' : trackerMode === 'throw' ? 'Ej: 5' : '0 (Peso corporal)'}
              className="w-full bg-slate-800 border border-slate-700 rounded-xl px-3 py-2 text-white font-mono font-bold focus:outline-none focus:ring-2 focus:ring-sky-500"
            />
          </div>
        </div>
      </div>

      {/* Analizador Único de Video (Grabar o Subir Video — Barra VBT & Salto Frame a Frame) */}
      <VideoVbtJumpAnalyzer
        mode={trackerMode}
        athlete={activeAthlete}
        exerciseName={selectedExercise}
        loadKg={load}
        addPowerRecord={addPowerRecord}
        onRecordSaved={onRecordSaved}
      />
    </div>
  );
};
