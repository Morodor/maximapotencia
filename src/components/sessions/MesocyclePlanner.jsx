import React, { useMemo, useState } from 'react';
import { useApp } from '../../context/AppContext';
import { isSameExercise } from '../../utils/vbtAnalysis';
import { roundToPlate } from '../../utils/sportsScienceEngine';
import { ExerciseSearchSelect } from '../common/ExerciseSearchSelect';
import {
  Layers,
  Plus,
  Trash2,
  Users,
  Dumbbell,
  Calendar,
  AlertTriangle,
  CheckCircle2,
  Sparkles,
  X
} from 'lucide-react';

const PHASE_PRESETS = [
  { id: 'fuerza_base', label: 'Fuerza Base (Ley de Hill)', weeks: 4, defaultPct: 82, defaultVbt: '0.45–0.60 m/s' },
  { id: 'potencia_vbt', label: 'Potencia & Transferencia VBT / DLP', weeks: 4, defaultPct: 72, defaultVbt: '0.80–1.05 m/s' },
  { id: 'peaking', label: 'Peaking / Pre-Competencia', weeks: 3, defaultPct: 88, defaultVbt: '0.75–0.95 m/s' },
  { id: 'mantenimiento', label: 'Mantenimiento Temporada Vóleibol', weeks: 6, defaultPct: 78, defaultVbt: '0.70–0.90 m/s' }
];

const DEFAULT_TEMPLATE_ITEMS = [
  { exercise: 'Cargada de Potencia Colgante (Hang Power Clean)', sets: 4, reps: '3', pct1rm: 75, vbtTarget: '0.95–1.10 m/s', day: 'Día 1 (MD-4)' },
  { exercise: 'Sentadilla (Squat)', sets: 4, reps: '5', pct1rm: 82, vbtTarget: '0.50–0.65 m/s', day: 'Día 1 (MD-4)' },
  { exercise: 'Subida al Cajón (Step Up)', sets: 3, reps: '6 c/u', pct1rm: 65, vbtTarget: '0.65–0.80 m/s', day: 'Día 2 (MD-2)' },
  { exercise: 'Press Banca (Bench Press)', sets: 4, reps: '5', pct1rm: 80, vbtTarget: '0.45–0.60 m/s', day: 'Día 2 (MD-2)' }
];

export const MesocyclePlanner = () => {
  const {
    athletes,
    groups,
    rmRecords,
    exercises,
    mesocycles,
    addMesocycle,
    deleteMesocycle,
    canRegister
  } = useApp();

  const [showCreator, setShowCreator] = useState(false);
  const [selectedMesoId, setSelectedMesoId] = useState('');
  const [previewAthleteId, setPreviewAthleteId] = useState('');

  // Formulario nuevo mesociclo
  const [name, setName] = useState('');
  const [phase, setPhase] = useState('potencia_vbt');
  const [weeks, setWeeks] = useState(4);
  const [groupId, setGroupId] = useState('');
  const [startDate, setStartDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [items, setItems] = useState(DEFAULT_TEMPLATE_ITEMS);
  const [newRow, setNewRow] = useState({
    day: 'Día 1 (MD-4)',
    exercise: 'Sentadilla (Squat)',
    sets: 4,
    reps: '5',
    pct1rm: 80,
    vbtTarget: '0.60–0.75 m/s'
  });

  const allExerciseNames = useMemo(() => {
    const list = [];
    Object.values(exercises || {}).forEach(arr => {
      (arr || []).forEach(e => {
        if (e?.name && !list.includes(e.name)) list.push(e.name);
      });
    });
    return list.sort((a, b) => a.localeCompare(b));
  }, [exercises]);

  const activeMeso = useMemo(
    () => mesocycles.find(m => m.id === selectedMesoId) || mesocycles[0] || null,
    [mesocycles, selectedMesoId]
  );

  // Atletas pertenecientes a la cuadrilla del mesociclo (o todos si no tiene cuadrilla)
  const mesoAthletes = useMemo(() => {
    if (!activeMeso) return athletes;
    if (!activeMeso.groupId) return athletes;
    const grp = groups.find(g => g.id === activeMeso.groupId);
    return athletes.filter(a =>
      (a.groupIds || []).includes(activeMeso.groupId) ||
      (grp?.athleteIds || []).includes(a.id)
    );
  }, [activeMeso, athletes, groups]);

  const activeAthlete = useMemo(
    () => mesoAthletes.find(a => a.id === previewAthleteId) || mesoAthletes[0] || null,
    [mesoAthletes, previewAthleteId]
  );

  const getAthleteBest1RM = (athleteId, exerciseName) => {
    if (!athleteId || !exerciseName) return 0;
    const matches = (rmRecords || []).filter(
      r => r.userId === athleteId && isSameExercise(r.exercise, exerciseName)
    );
    return matches.reduce((max, r) => Math.max(max, Number(r.weight) || 0), 0);
  };

  const handleAddRow = () => {
    if (!newRow.exercise) return;
    setItems(prev => [...prev, { ...newRow, sets: Number(newRow.sets) || 3, pct1rm: Number(newRow.pct1rm) || 0 }]);
  };

  const handleCreateMeso = async (e) => {
    e.preventDefault();
    if (!name.trim() || items.length === 0) return;
    const ok = await addMesocycle({
      name: name.trim(),
      phase,
      weeks: Number(weeks) || 4,
      groupId,
      groupName: groups.find(g => g.id === groupId)?.name || 'Todos los atletas',
      startDate,
      items
    });
    if (ok) {
      setName('');
      setShowCreator(false);
    }
  };

  return (
    <div className="space-y-5 animate-in fade-in">
      {/* Cabecera */}
      <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h3 className="text-base font-black text-white flex items-center gap-2">
            <Layers className="w-5 h-5 text-amber-400 shrink-0" />
            <span>Planificación por Mesociclos & Auto-Cálculo de Kilos</span>
          </h3>
          <p className="text-xs text-slate-400 mt-0.5">
            Crea bloques de 4–8 semanas para tus cuadrillas (ej. UOH Hombres / Mujeres) y calcula automáticamente los kilos exactos de cada atleta según su 1RM vigente.
          </p>
        </div>
        {canRegister && (
          <button
            type="button"
            onClick={() => setShowCreator(!showCreator)}
            className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-black text-xs shrink-0"
          >
            {showCreator ? <X className="w-4 h-4" /> : <Plus className="w-4 h-4" />}
            <span>{showCreator ? 'Cerrar Editor' : 'Nuevo Mesociclo'}</span>
          </button>
        )}
      </div>

      {/* Editor de Nuevo Mesociclo */}
      {showCreator && (
        <form onSubmit={handleCreateMeso} className="bg-slate-900 border border-amber-500/40 rounded-2xl p-5 space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <div>
              <label className="block text-[10px] font-bold text-slate-400 uppercase mb-1">Nombre del Bloque</label>
              <input
                type="text"
                required
                value={name}
                onChange={e => setName(e.target.value)}
                placeholder="Ej. Bloque Potencia Pre-Nacional"
                className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-xs text-white"
              />
            </div>
            <div>
              <label className="block text-[10px] font-bold text-slate-400 uppercase mb-1">Fase / Objetivo</label>
              <select
                value={phase}
                onChange={e => setPhase(e.target.value)}
                className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-xs text-white"
              >
                {PHASE_PRESETS.map(p => <option key={p.id} value={p.id}>{p.label}</option>)}
              </select>
            </div>
            <div>
              <label className="block text-[10px] font-bold text-slate-400 uppercase mb-1">Cuadrilla Destino (1 clic)</label>
              <select
                value={groupId}
                onChange={e => setGroupId(e.target.value)}
                className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-xs text-white"
              >
                <option value="">Todos los atletas de la sede</option>
                {groups.map(g => <option key={g.id} value={g.id}>{g.name}</option>)}
              </select>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block text-[10px] font-bold text-slate-400 uppercase mb-1">Semanas</label>
                <input type="number" min="1" max="12" value={weeks} onChange={e => setWeeks(Number(e.target.value))} className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-xs text-white" />
              </div>
              <div>
                <label className="block text-[10px] font-bold text-slate-400 uppercase mb-1">Inicio</label>
                <input type="date" value={startDate} onChange={e => setStartDate(e.target.value)} className="w-full bg-slate-950 border border-slate-700 rounded-xl px-2 py-2 text-xs text-white" />
              </div>
            </div>
          </div>

          {/* Agregar ejercicio al bloque */}
          <div className="bg-slate-950/70 border border-slate-800 rounded-xl p-3.5 space-y-2.5">
            <p className="text-[10px] font-black uppercase tracking-wider text-amber-400">Agregar Ejercicio a la Plantilla</p>
            <div className="grid grid-cols-2 sm:grid-cols-6 gap-2">
              <input
                type="text"
                value={newRow.day}
                onChange={e => setNewRow(p => ({ ...p, day: e.target.value }))}
                placeholder="Día 1 (MD-4)"
                className="bg-slate-900 border border-slate-700 rounded-lg px-2.5 py-2 text-xs text-white"
              />
              <ExerciseSearchSelect
                size="sm"
                value={newRow.exercise}
                onChange={val => setNewRow(p => ({ ...p, exercise: val }))}
                options={allExerciseNames}
                exercisesMap={exercises}
                placeholder="Buscar ejercicio..."
                className="col-span-2"
              />
              <input
                type="text"
                value={`${newRow.sets}x${newRow.reps}`}
                onChange={e => {
                  const [s, r] = e.target.value.split('x');
                  setNewRow(p => ({ ...p, sets: Number(s) || 3, reps: r ?? '5' }));
                }}
                placeholder="4x5"
                className="bg-slate-900 border border-slate-700 rounded-lg px-2.5 py-2 text-xs text-white"
              />
              <input
                type="number"
                min="30"
                max="105"
                value={newRow.pct1rm}
                onChange={e => setNewRow(p => ({ ...p, pct1rm: Number(e.target.value) }))}
                placeholder="% 1RM"
                className="bg-slate-900 border border-slate-700 rounded-lg px-2.5 py-2 text-xs text-white"
              />
              <button
                type="button"
                onClick={handleAddRow}
                className="inline-flex items-center justify-center gap-1 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold py-2"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Añadir</span>
              </button>
            </div>

            <div className="space-y-1.5 pt-1">
              {items.map((it, idx) => (
                <div key={idx} className="flex items-center justify-between gap-2 bg-slate-900 border border-slate-800 rounded-lg px-3 py-2 text-xs">
                  <div className="min-w-0">
                    <span className="text-[10px] font-mono text-amber-400 mr-2">{it.day}</span>
                    <span className="font-bold text-white">{it.exercise}</span>
                    <span className="text-slate-400 ml-2">{it.sets}×{it.reps} @ {it.pct1rm}% ({it.vbtTarget})</span>
                  </div>
                  <button type="button" onClick={() => setItems(prev => prev.filter((_, i) => i !== idx))} className="text-slate-500 hover:text-red-400">
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
            </div>
          </div>

          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setShowCreator(false)} className="px-4 py-2 rounded-xl bg-slate-800 text-slate-300 text-xs font-bold">
              Cancelar
            </button>
            <button type="submit" className="px-5 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-black">
              Guardar y Asignar Bloque
            </button>
          </div>
        </form>
      )}

      {/* Lista de Mesociclos + Vista Auto-Calculada por Atleta */}
      {mesocycles.length === 0 ? (
        <div className="bg-slate-900 border border-slate-800 rounded-2xl p-10 text-center space-y-2">
          <Sparkles className="w-8 h-8 text-amber-400 mx-auto" />
          <p className="text-sm font-bold text-white">Aún no hay mesociclos creados en esta sede</p>
          <p className="text-xs text-slate-400">Crea tu primer bloque de 4–8 semanas para calcular kilos exactos por atleta en 1 clic.</p>
        </div>
      ) : (
        <div className="space-y-4">
          <div className="flex flex-wrap gap-2">
            {mesocycles.map(m => {
              const act = activeMeso?.id === m.id;
              return (
                <div
                  key={m.id}
                  className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-xl border text-xs font-bold transition-all ${
                    act ? 'bg-amber-500 text-slate-950 border-amber-400' : 'bg-slate-900 text-slate-300 border-slate-800'
                  }`}
                >
                  <button type="button" onClick={() => setSelectedMesoId(m.id)} className="flex items-center gap-2">
                    <Calendar className="w-3.5 h-3.5 shrink-0" />
                    <span>{m.name}</span>
                    <span className={`text-[10px] px-1.5 py-0.5 rounded ${act ? 'bg-slate-950 text-amber-300' : 'bg-slate-800 text-slate-400'}`}>
                      {m.weeks} sem · {m.groupName || 'Todos'}
                    </span>
                  </button>
                  {canRegister && (
                    <button
                      type="button"
                      onClick={() => { if (window.confirm(`¿Eliminar mesociclo "${m.name}"?`)) deleteMesocycle(m.id); }}
                      className={act ? 'text-slate-900 hover:text-red-800' : 'text-slate-500 hover:text-red-400'}
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              );
            })}
          </div>

          {activeMeso && (
            <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4 sm:p-5 space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-800">
                <div>
                  <h4 className="text-sm font-black text-white">{activeMeso.name}</h4>
                  <p className="text-xs text-slate-400">
                    Cuadrilla: <strong className="text-amber-300">{activeMeso.groupName || 'Todos'}</strong> · {activeMeso.weeks} semanas · Inicio {activeMeso.startDate}
                  </p>
                </div>

                <div className="flex items-center gap-2">
                  <Users className="w-4 h-4 text-sky-400 shrink-0" />
                  <select
                    value={activeAthlete?.id || ''}
                    onChange={e => setPreviewAthleteId(e.target.value)}
                    className="bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-xs font-bold text-white"
                  >
                    {mesoAthletes.map(a => (
                      <option key={a.id} value={a.id}>{a.name}</option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Alerta Clínica si el atleta seleccionado tiene lesión o restricción */}
              {activeAthlete && (activeAthlete.clinicalStatus === 'limited' || activeAthlete.clinicalStatus === 'rehab' || (activeAthlete.restrictedExercises || []).length > 0) && (
                <div className="p-3 rounded-xl bg-red-950/25 border border-red-500/40 flex items-start gap-2.5 text-xs">
                  <AlertTriangle className="w-4 h-4 text-red-400 shrink-0 mt-0.5" />
                  <div>
                    <p className="font-bold text-red-300">
                      Alerta Clínica ({activeAthlete.clinicalStatus === 'rehab' ? 'Rehab / Baja' : 'Limitado'}): {activeAthlete.name}
                    </p>
                    {(activeAthlete.restrictedExercises || []).length > 0 && (
                      <p className="text-red-200 text-[11px] mt-0.5">
                        Restricciones: {activeAthlete.restrictedExercises.join(' · ')}
                      </p>
                    )}
                  </div>
                </div>
              )}

              {/* Tabla Auto-Calculada de Kilos Exactos */}
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs border-collapse">
                  <thead>
                    <tr className="border-b border-slate-800 text-[10px] uppercase tracking-wider text-slate-400">
                      <th className="py-2 pr-3">Día</th>
                      <th className="py-2 pr-3">Ejercicio</th>
                      <th className="py-2 px-2 text-center">Series × Reps</th>
                      <th className="py-2 px-2 text-center">% 1RM</th>
                      <th className="py-2 px-2 text-center">1RM Base</th>
                      <th className="py-2 px-2 text-center text-emerald-400">Carga Exacta</th>
                      <th className="py-2 pl-2 text-right">Objetivo VBT</th>
                    </tr>
                  </thead>
                  <tbody>
                    {(activeMeso.items || []).map((it, idx) => {
                      const best1RM = activeAthlete ? getAthleteBest1RM(activeAthlete.id, it.exercise) : 0;
                      const targetKg = best1RM > 0 && it.pct1rm > 0 ? roundToPlate((best1RM * it.pct1rm) / 100, 2.5) : 0;
                      return (
                        <tr key={idx} className="border-b border-slate-800/60 hover:bg-slate-950/50">
                          <td className="py-2.5 pr-3 font-mono text-[11px] text-amber-400 whitespace-nowrap">{it.day}</td>
                          <td className="py-2.5 pr-3 font-bold text-white">{it.exercise}</td>
                          <td className="py-2.5 px-2 text-center font-mono text-slate-300 whitespace-nowrap">{it.sets}×{it.reps}</td>
                          <td className="py-2.5 px-2 text-center font-mono text-sky-300 font-bold">{it.pct1rm}%</td>
                          <td className="py-2.5 px-2 text-center font-mono text-slate-400 whitespace-nowrap">
                            {best1RM > 0 ? `${best1RM} kg` : 'Sin 1RM'}
                          </td>
                          <td className="py-2.5 px-2 text-center whitespace-nowrap">
                            {targetKg > 0 ? (
                              <span className="inline-flex items-center px-2.5 py-1 rounded-lg bg-emerald-500/15 border border-emerald-500/35 text-emerald-300 font-mono font-black">
                                {targetKg} kg
                              </span>
                            ) : (
                              <span className="text-slate-500 italic">--</span>
                            )}
                          </td>
                          <td className="py-2.5 pl-2 text-right font-mono text-[11px] text-slate-400 whitespace-nowrap">
                            {it.vbtTarget || '--'}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
