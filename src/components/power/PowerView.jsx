import React, { useState, useEffect } from 'react';
import { useApp } from '../../context/AppContext';
import { Zap, Save, Trash2, Award, Camera, Edit3, History, ArrowRight, Sparkles, ArrowUpRight, User, Activity } from 'lucide-react';
import { getVelocityZone } from '../../utils/vbtAnalysis';
import { getExerciseVbtModel, computeJumpBiomechanics, isVerticalJumpRecord } from '../../utils/videoVbtEngine';
import { BarbellCameraTracker } from './BarbellCameraTracker';
import { SpeedTrackerModal } from './SpeedTrackerModal';
import { JumpAssessmentPanel } from './JumpAssessmentPanel';
import { VbtTrajectoryModal } from './VbtTrajectoryModal';
import { JumpDetailModal, resolveJumpRecordBiomechanics } from './JumpBiomechanicsCard';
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
  const [mobileTab, setMobileTab] = useState('register'); // 'register' | 'jumps' | 'history' | 'camera'

  // Leer acceso directo desde el menú móvil (Video VBT o Perfil Saltos)
  useEffect(() => {
    try {
      const target = sessionStorage.getItem('mp_power_initial_tab');
      if (target === 'camera' || target === 'jumps' || target === 'history') {
        setRightTab(target);
        setMobileTab(target);
        sessionStorage.removeItem('mp_power_initial_tab');
      }
    } catch {}
  }, []);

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

  // Modal Suite Speed Tracker, Trayectoria VBT y Ficha Biomecánica de Salto
  const [isSpeedTrackerModalOpen, setIsSpeedTrackerModalOpen] = useState(false);
  const [trajectoryModalRecord, setTrajectoryModalRecord] = useState(null);
  const [jumpDetailRecord, setJumpDetailRecord] = useState(null);

  // Todos los ejercicios disponibles (el modal permite filtrar por categoría y buscar)
  const allPowerExercises = Object.values(exercises || {})
    .flatMap(list => (list || []).map(e => e.name))
    .filter(Boolean)
    .filter((v, idx, arr) => arr.indexOf(v) === idx)
    .sort((a, b) => a.localeCompare(b, 'es'));

  const resolveCategoryForExercise = (exName) => {
    for (const [cat, arr] of Object.entries(exercises || {})) {
      if ((arr || []).some(e => e?.name === exName)) return cat;
    }
    return selectedCategory || 'Balístico Explosivo';
  };

  const selectedVbtModel = getExerciseVbtModel(selectedExercise);
  const isSelectedDlp = selectedVbtModel.usesPeak;

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!selectedAthlete || !selectedExercise) return;

    const parsedVel = velocity ? parseFloat(velocity) : null;
    const parsedDist = distance ? parseFloat(distance) : null;
    const athObj = (athletes || []).find(a => a.id === selectedAthlete) || null;
    const jumpBio = (parsedDist && parsedDist > 0 && isVerticalJumpRecord(selectedExercise))
      ? computeJumpBiomechanics({
          heightCm: parsedDist,
          bodyWeightKg: Number(athObj?.weight) || 75,
          heightBodyCm: Number(athObj?.height) || null
        })
      : null;

    const payload = {
      userId: selectedAthlete,
      exercise: selectedExercise,
      category: selectedCategory,
      distance: parsedDist,
      load: load ? parseFloat(load) : null,
      velocity: parsedVel,
      ...(jumpBio
        ? {
            recordType: 'jump',
            jumpHeightCm: jumpBio.heightCm,
            flightTimeMs: jumpBio.flightTimeMs,
            meanForceN: jumpBio.meanForceN,
            relativeForceNkg: jumpBio.relativeForceNkg,
            meanPowerWatts: jumpBio.meanPowerWatts,
            relativePowerWkg: jumpBio.relativePowerWkg,
            meanVelocity: jumpBio.meanVelocity,
            takeoffVelocity: jumpBio.takeoffVelocity,
            impulse: jumpBio.impulse,
            peakPowerWatts: jumpBio.peakPowerWatts,
            bodyWeightKg: jumpBio.bodyWeightKg
          }
        : {}),
      ...(parsedVel != null
        ? isSelectedDlp
          ? { peakVelocity: parsedVel, velocityMetric: 'VP' }
          : { meanVelocity: parsedVel, velocityMetric: 'VMP' }
        : {}),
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
    <div className="space-y-4 lg:space-y-0 animate-in fade-in duration-150">
      {/* Barra de pestañas unificada para móvil (en escritorio se muestran ambas columnas lado a lado) */}
      <div className="lg:hidden bg-slate-900 border border-slate-800 p-1.5 rounded-2xl shadow-xl grid grid-cols-2 sm:grid-cols-4 gap-1.5">
        <button
          type="button"
          onClick={() => setMobileTab('register')}
          className={`flex items-center justify-center gap-1.5 px-2.5 py-2.5 rounded-xl text-xs font-bold transition-all truncate cursor-pointer ${
            mobileTab === 'register'
              ? 'bg-red-600 text-white shadow'
              : 'text-slate-400 hover:text-white hover:bg-slate-800/70'
          }`}
        >
          <Zap className="w-3.5 h-3.5 shrink-0" />
          <span className="truncate">Registro VBT</span>
        </button>

        <button
          type="button"
          onClick={() => {
            setRightTab('jumps');
            setMobileTab('jumps');
          }}
          className={`flex items-center justify-center gap-1.5 px-2.5 py-2.5 rounded-xl text-xs font-bold transition-all truncate cursor-pointer ${
            mobileTab === 'jumps'
              ? 'bg-emerald-600 text-white shadow'
              : 'text-emerald-300/85 hover:text-white hover:bg-slate-800/70'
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
          className={`flex items-center justify-center gap-1.5 px-2.5 py-2.5 rounded-xl text-xs font-bold transition-all truncate cursor-pointer ${
            mobileTab === 'history'
              ? 'bg-amber-600 text-white shadow'
              : 'text-slate-400 hover:text-white hover:bg-slate-800/70'
          }`}
        >
          <History className="w-3.5 h-3.5 shrink-0" />
          <span className="truncate">Registros ({powerRecords.length})</span>
        </button>

        <button
          type="button"
          onClick={() => {
            setRightTab('camera');
            setMobileTab('camera');
          }}
          className={`flex items-center justify-center gap-1.5 px-2.5 py-2.5 rounded-xl text-xs font-bold transition-all truncate cursor-pointer ${
            mobileTab === 'camera'
              ? 'bg-red-600 text-white shadow'
              : 'text-slate-400 hover:text-white hover:bg-slate-800/70'
          }`}
        >
          <Camera className="w-3.5 h-3.5 shrink-0" />
          <span className="truncate">Video VBT</span>
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 xl:gap-8">
      {/* COLUMNA IZQUIERDA (Principal — igual que Registro de 1RM): Registro de Potencia / Velocidad */}
      <div className={`${mobileTab === 'register' ? 'block' : 'hidden lg:block'} lg:col-span-5 bg-slate-900 border border-slate-800 rounded-2xl p-6 shadow-xl h-fit`}>
        <h3 className="text-xl font-bold text-white mb-6 flex items-center gap-2.5">
          <Zap className="w-5 h-5 text-amber-400" />
          <span>Registro VBT / Potencia</span>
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
              onChange={(exName) => {
                setSelectedExercise(exName);
                if (exName) setSelectedCategory(resolveCategoryForExercise(exName));
              }}
              options={allPowerExercises}
              exercisesMap={exercises}
              placeholder="Toca para elegir ejercicio por categoría o buscar..."
            />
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
              <label className={`block text-xs font-semibold mb-1.5 uppercase ${isSelectedDlp ? 'text-amber-400' : 'text-slate-300'}`}>
                {isSelectedDlp ? 'Vel. Pico — VP (m/s)' : 'Vel. Media — VMP (m/s)'}
              </label>
              <input
                type="number"
                step="0.01"
                placeholder={isSelectedDlp ? 'Ej. 1.85' : 'Ej. 0.85'}
                value={velocity}
                onChange={e => setVelocity(e.target.value)}
                className="w-full bg-slate-800 border border-slate-700 rounded-xl px-3 py-2 text-white font-mono text-sm focus:outline-none focus:ring-2 focus:ring-red-500"
              />
            </div>
          </div>

          {selectedExercise && (
            <p className="text-[11px] text-slate-400 -mt-2">
              {isSelectedDlp ? (
                <span>
                  <strong className="text-amber-400">DLP / Olímpico:</strong> se prioriza la <strong className="text-white">Velocidad Pico (VP)</strong> como métrica principal por ser el instante de máxima potencia.
                </span>
              ) : (
                <span>
                  <strong className="text-sky-400">Fuerza (Ley de Hill):</strong> se prioriza la <strong className="text-white">Velocidad Media Propulsiva (VMP)</strong>.
                </span>
              )}
            </p>
          )}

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

      {/* COLUMNA DERECHA: Todo lo demás (Historial, Perfil Atleta, Video VBT) */}
      <div className={`${mobileTab !== 'register' ? 'flex' : 'hidden lg:flex'} lg:col-span-7 space-y-5 flex-col min-w-0`}>
        {/* Selector de pestañas de la columna derecha en escritorio */}
        <div className="hidden lg:grid bg-slate-900 border border-slate-800 p-1.5 rounded-2xl shadow-xl grid-cols-3 gap-1.5">
          <button
            type="button"
            onClick={() => setRightTab('history')}
            className={`flex items-center justify-center gap-1.5 px-2.5 py-2 rounded-xl text-xs font-bold transition-all truncate ${
              rightTab === 'history'
                ? 'bg-amber-600 text-white shadow'
                : 'text-slate-400 hover:text-white hover:bg-slate-800/70'
            }`}
          >
            <History className="w-4 h-4 shrink-0" />
            <span className="truncate">Registros ({powerRecords.length})</span>
          </button>

          <button
            type="button"
            onClick={() => setRightTab('jumps')}
            className={`flex items-center justify-center gap-1.5 px-2.5 py-2 rounded-xl text-xs font-bold transition-all truncate ${
              rightTab === 'jumps'
                ? 'bg-emerald-600 text-white shadow'
                : 'text-emerald-300/85 hover:text-white hover:bg-slate-800/70'
            }`}
          >
            <User className="w-4 h-4 shrink-0" />
            <span className="truncate">Perfil Atleta</span>
          </button>

          <button
            type="button"
            onClick={() => setRightTab('camera')}
            className={`flex items-center justify-center gap-1.5 px-2.5 py-2 rounded-xl text-xs font-bold transition-all truncate ${
              rightTab === 'camera'
                ? 'bg-red-600 text-white shadow'
                : 'text-slate-400 hover:text-white hover:bg-slate-800/70'
            }`}
          >
            <Camera className="w-4 h-4 shrink-0" />
            <span className="truncate">Video VBT</span>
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
                onClick={() => setRightTab('camera')}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-sky-600/20 hover:bg-sky-600/30 border border-sky-500/40 text-sky-300 text-[11px] font-bold transition-colors"
              >
                <Camera className="w-3.5 h-3.5" />
                <span>Medir por Video</span>
              </button>
            </div>

            <div className="flex-1 overflow-y-auto custom-scrollbar max-h-[540px] pr-1.5 space-y-2.5">
              {sortedRecords.length === 0 ? (
                <div className="py-12 text-center text-xs text-slate-500">
                  No hay mediciones de potencia registradas todavía.
                </div>
              ) : (
                sortedRecords.map((p) => {
                  const recModel = getExerciseVbtModel(p.exercise);
                  const isDlpRec = recModel.usesPeak;
                  const primaryVel = isDlpRec
                    ? (p.peakVelocity || p.velocity)
                    : (p.meanVelocity || p.velocity);
                  const secondaryVel = isDlpRec ? p.meanVelocity : p.peakVelocity;
                  const athObj = (athletes || []).find(a => a.id === p.userId) || null;
                  const jumpBio = isVerticalJumpRecord(p) ? resolveJumpRecordBiomechanics(p, athObj) : null;
                  const metrics = [];
                  if (p.distance) metrics.push(`${p.distance} cm`);
                  if (p.load) metrics.push(`${p.load} kg`);
                  if (primaryVel && !jumpBio) metrics.push(`${isDlpRec ? 'VP' : 'VMP'} ${primaryVel} m/s`);

                  return (
                    <div
                      key={p.id}
                      className="bg-slate-800/60 border border-slate-700/50 p-3.5 rounded-xl space-y-2 hover:bg-slate-800 transition-colors"
                    >
                      <div className="flex items-center justify-between gap-3">
                        <div className="min-w-0">
                          <p className="text-sm font-bold text-white truncate">{p.exercise}</p>
                          <p className="text-xs text-slate-400">{getAthleteName(p.userId)}</p>
                          <p className="text-[11px] text-slate-500 mt-0.5">
                            {p.date?.toDate ? p.date.toDate().toLocaleDateString('es-ES') : p.date}
                            {p.category ? ` · ${p.category}` : ''}
                            {!jumpBio && secondaryVel && Number(secondaryVel) !== Number(primaryVel)
                              ? ` · ${isDlpRec ? `VMP ${secondaryVel}` : `VP ${secondaryVel}`} m/s`
                              : ''}
                          </p>
                          {p.comment && (
                            <p className="text-[11px] text-sky-300/90 mt-1 line-clamp-1 italic">
                              “{p.comment}”
                            </p>
                          )}
                        </div>
                        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
                          <span className="text-xs sm:text-sm font-bold font-mono text-amber-400">
                            {metrics.join(' • ') || '--'}
                          </span>
                          {jumpBio && (
                            <button
                              type="button"
                              onClick={() => setJumpDetailRecord(p)}
                              className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-emerald-600/20 hover:bg-emerald-600/35 border border-emerald-500/40 text-emerald-300 text-[11px] font-bold transition-colors"
                              title="Ver ficha biomecánica completa (Fuerza, Potencia, Velocidad, Impulso, Vuelo)"
                            >
                              <Activity className="w-3.5 h-3.5" />
                              <span className="hidden sm:inline">Ficha</span>
                            </button>
                          )}
                          {Array.isArray(p.trajectorySnapshots) && p.trajectorySnapshots.length > 0 && (
                            <button
                              type="button"
                              onClick={() => setTrajectoryModalRecord(p)}
                              className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-sky-600/20 hover:bg-sky-600/35 border border-sky-500/40 text-sky-300 text-[11px] font-bold transition-colors"
                              title="Ver 3 fotos de trayectoria y comentario"
                            >
                              <Camera className="w-3.5 h-3.5" />
                              <span className="hidden sm:inline">Trayectoria</span>
                            </button>
                          )}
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

                      {jumpBio && (
                        <div className="flex flex-wrap gap-1.5 pt-1.5 border-t border-slate-700/50 text-[10px] font-mono">
                          <span className="px-2 py-0.5 rounded bg-rose-500/10 border border-rose-500/25 text-rose-300">
                            F: {jumpBio.meanForceN} N ({jumpBio.relativeForceNkg} N/kg)
                          </span>
                          <span className="px-2 py-0.5 rounded bg-amber-500/10 border border-amber-500/25 text-amber-300">
                            P: {jumpBio.meanPowerWatts} W ({jumpBio.relativePowerWkg} W/kg)
                          </span>
                          <span className="px-2 py-0.5 rounded bg-sky-500/10 border border-sky-500/25 text-sky-300">
                            V: {jumpBio.meanVelocity} / Vd: {jumpBio.takeoffVelocity} m/s
                          </span>
                          <span className="px-2 py-0.5 rounded bg-emerald-500/10 border border-emerald-500/25 text-emerald-300">
                            Imp: {jumpBio.impulse} kg·m/s
                          </span>
                          <span className="px-2 py-0.5 rounded bg-purple-500/10 border border-purple-500/25 text-purple-300">
                            Vuelo: {jumpBio.flightTimeMs} ms
                          </span>
                        </div>
                      )}
                    </div>
                  );
                })
              )}
            </div>
          </div>
        )}

        {/* Pestaña Derecha 2: Perfil Atleta (VBT, Saltos y Lanzamientos) */}
        {rightTab === 'jumps' && (
          <JumpAssessmentPanel
            onQuickSelect={(athId, exName) => {
              if (athId) setSelectedAthlete(athId);
              if (exName) {
                setSelectedExercise(exName);
                setSelectedCategory(resolveCategoryForExercise(exName));
              }
              setMobileTab('register');
            }}
          />
        )}

        {/* Pestaña Derecha 3: Analizador de Video VBT & Saltos */}
        {rightTab === 'camera' && (
          <div className="space-y-4">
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

      {/* Modal de 3 capturas de trayectoria + comentario */}
      {trajectoryModalRecord && (
        <VbtTrajectoryModal
          record={trajectoryModalRecord}
          athleteName={getAthleteName(trajectoryModalRecord.userId)}
          onClose={() => setTrajectoryModalRecord(null)}
        />
      )}

      {/* Modal de Ficha Biomecánica Completa de Salto */}
      {jumpDetailRecord && (
        <JumpDetailModal
          record={jumpDetailRecord}
          athlete={(athletes || []).find(a => a.id === jumpDetailRecord.userId) || null}
          onClose={() => setJumpDetailRecord(null)}
        />
      )}
      </div>
    </div>
  );
};
