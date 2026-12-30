import React, { useMemo, useState } from 'react';
import {
  Activity,
  ArrowRight,
  Award,
  BarChart3,
  Calculator,
  Calendar,
  CheckCircle2,
  ClipboardList,
  Clock,
  Dumbbell,
  Flame,
  History,
  LayoutGrid,
  Play,
  Trophy,
  Zap
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { UserAvatar } from '../common/UserAvatar';
import { WellnessClinicalModal } from '../athletes/WellnessClinicalModal';
import { computeTeamPerformance } from '../../utils/athleteMetrics';
import { parseLocalDate, toLocalISODate } from '../../utils/dateUtils';

const normalizeExerciseTitle = (ex) => {
  if (!ex) return '';
  if (typeof ex === 'string') return ex;
  return ex.name || ex.exercise || ex.title || ex.label || '';
};

export const AthleteHomeView = ({ onSwitchToFullDashboard }) => {
  const {
    linkedAthlete,
    getAthleteGroups,
    sessions = [],
    rmRecords = [],
    powerRecords = [],
    wellnessLogs = [],
    setCurrentPanel
  } = useApp();

  const [isWellnessOpen, setIsWellnessOpen] = useState(false);

  const todayISO = useMemo(() => toLocalISODate(new Date()), []);

  const athleteGroups = useMemo(
    () => (linkedAthlete ? getAthleteGroups(linkedAthlete) : []),
    [linkedAthlete, getAthleteGroups]
  );

  // Sesión de hoy o la más cercana/reciente para este atleta
  const { activeSession, isTodaySession, isCompletedToday } = useMemo(() => {
    if (!linkedAthlete) return { activeSession: null, isTodaySession: false, isCompletedToday: false };

    const myGroupIds = new Set(athleteGroups.map(g => g.id));
    const relevant = (sessions || []).filter((s) => {
      const attendees = Array.isArray(s.attendees) ? s.attendees : [];
      if (attendees.length > 0 && attendees.includes(linkedAthlete.id)) return true;
      if (s.groupId && myGroupIds.has(s.groupId)) return true;
      if (attendees.length === 0 && !s.groupId) return true;
      return false;
    });

    if (relevant.length === 0) {
      return { activeSession: null, isTodaySession: false, isCompletedToday: false };
    }

    const exactToday = relevant.find(s => toLocalISODate(s.date) === todayISO);
    if (exactToday) {
      const comp = exactToday.completions?.[linkedAthlete.id];
      return {
        activeSession: exactToday,
        isTodaySession: true,
        isCompletedToday: Boolean(comp?.completed || comp?.status === 'completed')
      };
    }

    // Próxima sesión futura más cercana, o si no hay, la última registrada
    const upcoming = relevant
      .filter(s => {
        const d = toLocalISODate(s.date);
        return d && d > todayISO;
      })
      .sort((a, b) => parseLocalDate(a.date) - parseLocalDate(b.date));

    if (upcoming.length > 0) {
      const next = upcoming[0];
      const comp = next.completions?.[linkedAthlete.id];
      return {
        activeSession: next,
        isTodaySession: false,
        isCompletedToday: Boolean(comp?.completed || comp?.status === 'completed')
      };
    }

    const latest = [...relevant].sort((a, b) => parseLocalDate(b.date) - parseLocalDate(a.date))[0];
    const comp = latest?.completions?.[linkedAthlete.id];
    return {
      activeSession: latest,
      isTodaySession: false,
      isCompletedToday: Boolean(comp?.completed || comp?.status === 'completed')
    };
  }, [linkedAthlete, athleteGroups, sessions, todayISO]);

  // Wellness de hoy
  const todayWellness = useMemo(() => {
    if (!linkedAthlete) return null;
    return (wellnessLogs || []).find((w) => {
      const uid = w.athleteId || w.userId;
      return uid === linkedAthlete.id && toLocalISODate(w.date) === todayISO;
    }) || null;
  }, [linkedAthlete, wellnessLogs, todayISO]);

  // Resumen rápido de marcas del atleta
  const personalStats = useMemo(() => {
    if (!linkedAthlete) return null;
    const myRMs = (rmRecords || []).filter(r => r.userId === linkedAthlete.id);
    const myPowers = (powerRecords || []).filter(p => p.userId === linkedAthlete.id);

    const latestRM = [...myRMs].sort((a, b) => parseLocalDate(b.date) - parseLocalDate(a.date))[0] || null;
    const bestCMJ = myPowers
      .filter(p => String(p.exercise || '').toLowerCase().includes('cmj') && Number(p.distance) > 0)
      .reduce((max, p) => Math.max(max, Number(p.distance) || 0), 0);
    const bestVBT = myPowers
      .filter(p => Number(p.peakVelocity || p.velocity) > 0)
      .reduce((max, p) => Math.max(max, Number(p.peakVelocity || p.velocity) || 0), 0);

    const perf = computeTeamPerformance([linkedAthlete], myRMs, myPowers)?.athleteMetricsList?.[0] || null;

    return {
      rmCount: myRMs.length,
      powerCount: myPowers.length,
      latestRM,
      bestCMJ,
      bestVBT,
      score8D: perf?.overallScore || 0,
      relStrength: perf?.avgRelStrength || 0
    };
  }, [linkedAthlete, rmRecords, powerRecords]);

  if (!linkedAthlete) return null;

  const sessionExercises = Array.isArray(activeSession?.exercises) ? activeSession.exercises : [];
  const wellnessScore = todayWellness
    ? (Number(todayWellness.totalScore) ||
       (Number(todayWellness.sleep || 0) +
        Number(todayWellness.fatigue || 0) +
        Number(todayWellness.stress || 0) +
        Number(todayWellness.soreness || 0) +
        Number(todayWellness.mood || 0)))
    : null;

  return (
    <div className="space-y-5 animate-in fade-in duration-200 max-w-4xl mx-auto">
      {/* Cabecera Limpia del Atleta */}
      <section className="bg-slate-900 border border-slate-800 rounded-2xl p-4 sm:p-5 shadow-xl flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3.5 min-w-0">
          <UserAvatar
            src={linkedAthlete.photoUrl}
            name={linkedAthlete.name}
            size="lg"
            className="ring-2 ring-red-500/40 shrink-0"
          />
          <div className="min-w-0">
            <span className="inline-flex items-center gap-1.5 text-[10px] font-black uppercase tracking-wider px-2 py-0.5 rounded-full bg-red-600/15 text-red-400 border border-red-500/30">
              <Flame className="w-3 h-3" />
              <span>Modo Entreno</span>
            </span>
            <h2 className="text-xl sm:text-2xl font-black text-white tracking-tight truncate mt-1">
              Hola, {linkedAthlete.name?.split(' ')[0] || linkedAthlete.name}
            </h2>
            <p className="text-xs text-slate-400 flex items-center gap-2 flex-wrap">
              <span>{linkedAthlete.weight ? `${linkedAthlete.weight} kg` : 'Sin peso registrado'}</span>
              {athleteGroups.length > 0 && (
                <>
                  <span>•</span>
                  <span className="text-slate-300 font-semibold">{athleteGroups[0].name}</span>
                </>
              )}
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={onSwitchToFullDashboard}
          className="px-3.5 py-2 rounded-xl bg-slate-950 hover:bg-slate-800 border border-slate-700 text-xs font-bold text-slate-300 hover:text-white flex items-center justify-center gap-1.5 transition-colors shrink-0 cursor-pointer"
        >
          <LayoutGrid className="w-3.5 h-3.5 text-slate-400" />
          <span>Ver Rankings y Panel Completo</span>
        </button>
      </section>

      {/* Grid Principal: Sesión de Hoy + Wellness en 10 seg */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        {/* 1. TU SESIÓN DE HOY (7 cols) */}
        <section className="lg:col-span-7 bg-slate-900 border border-slate-800 rounded-2xl p-5 shadow-xl flex flex-col justify-between gap-4 relative overflow-hidden">
          <div className="absolute -top-16 -right-16 w-40 h-40 bg-red-600/10 rounded-full blur-2xl pointer-events-none" />

          <div className="space-y-3 relative z-10">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] font-black uppercase tracking-wider text-red-400 flex items-center gap-1.5">
                <Calendar className="w-3.5 h-3.5" />
                <span>{isTodaySession ? 'Tu Sesión de Hoy' : 'Próxima / Última Sesión'}</span>
              </span>
              {activeSession && (
                <span className={`text-[10px] font-black uppercase px-2.5 py-0.5 rounded-full border ${
                  isCompletedToday
                    ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/35'
                    : 'bg-amber-500/15 text-amber-300 border-amber-500/35'
                }`}>
                  {isCompletedToday ? 'Completada' : 'Pendiente'}
                </span>
              )}
            </div>

            {activeSession ? (
              <>
                <div>
                  <h3 className="text-lg sm:text-xl font-black text-white leading-tight">
                    {activeSession.title || activeSession.name || 'Sesión de Entrenamiento'}
                  </h3>
                  <p className="text-xs text-slate-400 mt-1 flex items-center gap-2">
                    <Clock className="w-3.5 h-3.5 text-slate-500" />
                    <span>
                      {parseLocalDate(activeSession.date).toLocaleDateString('es-CL', {
                        weekday: 'long',
                        day: 'numeric',
                        month: 'short'
                      })}
                    </span>
                    <span>•</span>
                    <span>{sessionExercises.length} {sessionExercises.length === 1 ? 'ejercicio' : 'ejercicios'}</span>
                  </p>
                </div>

                {sessionExercises.length > 0 && (
                  <div className="flex flex-wrap gap-1.5 pt-1">
                    {sessionExercises.slice(0, 5).map((ex, idx) => (
                      <span
                        key={idx}
                        className="text-[11px] font-semibold px-2.5 py-1 rounded-lg bg-slate-950 border border-slate-800 text-slate-300"
                      >
                        {normalizeExerciseTitle(ex)}
                      </span>
                    ))}
                    {sessionExercises.length > 5 && (
                      <span className="text-[11px] font-bold px-2.5 py-1 rounded-lg bg-slate-950 border border-slate-800 text-slate-400">
                        +{sessionExercises.length - 5} más
                      </span>
                    )}
                  </div>
                )}
              </>
            ) : (
              <div className="py-4 text-center space-y-1.5">
                <ClipboardList className="w-8 h-8 text-slate-600 mx-auto" />
                <p className="text-sm font-bold text-slate-300">No hay sesión programada para hoy</p>
                <p className="text-xs text-slate-500">
                  Puedes revisar tus sesiones anteriores o registrar marcas de 1RM y Potencia.
                </p>
              </div>
            )}
          </div>

          <div className="relative z-10 pt-1">
            <button
              type="button"
              onClick={() => setCurrentPanel('sessions')}
              className="w-full py-3 px-4 rounded-xl bg-red-600 hover:bg-red-500 text-white font-black text-xs sm:text-sm flex items-center justify-center gap-2 shadow-lg shadow-red-950/40 transition-all active:scale-98 cursor-pointer"
            >
              <Play className="w-4 h-4 fill-current" />
              <span>{activeSession ? 'Abrir Sesión y Entrenar' : 'Ver Mis Sesiones'}</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </section>

        {/* 2. WELLNESS PRE-ENTRENO EN 10 SEGUNDOS (5 cols) */}
        <section className={`lg:col-span-5 rounded-2xl p-5 shadow-xl border flex flex-col justify-between gap-4 ${
          todayWellness
            ? 'bg-emerald-950/20 border-emerald-500/35'
            : 'bg-slate-900 border-amber-500/40'
        }`}>
          <div className="space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <span className={`text-[11px] font-black uppercase tracking-wider flex items-center gap-1.5 ${
                todayWellness ? 'text-emerald-400' : 'text-amber-400'
              }`}>
                <Activity className="w-3.5 h-3.5" />
                <span>Wellness de Hoy</span>
              </span>
              {todayWellness && (
                <span className="inline-flex items-center gap-1 text-[10px] font-black uppercase px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 border border-emerald-500/35">
                  <CheckCircle2 className="w-3 h-3" />
                  <span>Listo</span>
                </span>
              )}
            </div>

            {todayWellness ? (
              <div className="space-y-1.5">
                <p className="text-2xl font-black text-white font-mono tabular-nums">
                  {wellnessScore ? `${wellnessScore}/25` : 'Registrado'}
                </p>
                <p className="text-xs text-slate-300 leading-relaxed">
                  Tu chequeo de sueño, fatiga y dolor de hoy ya está guardado para tu entrenador.
                </p>
              </div>
            ) : (
              <div className="space-y-1.5">
                <h3 className="text-base sm:text-lg font-black text-white leading-tight">
                  ¿Cómo llegas hoy a entrenar?
                </h3>
                <p className="text-xs text-slate-400 leading-relaxed">
                  Toma 10 segundos marcar tu sueño, fatiga, estrés y molestias antes de empezar.
                </p>
              </div>
            )}
          </div>

          <button
            type="button"
            onClick={() => setIsWellnessOpen(true)}
            className={`w-full py-3 px-4 rounded-xl font-black text-xs sm:text-sm flex items-center justify-center gap-2 transition-all active:scale-98 cursor-pointer ${
              todayWellness
                ? 'bg-slate-900 hover:bg-slate-800 border border-emerald-500/40 text-emerald-300'
                : 'bg-amber-500 hover:bg-amber-400 text-slate-950 shadow-lg shadow-amber-950/30'
            }`}
          >
            <Activity className="w-4 h-4" />
            <span>{todayWellness ? 'Ver / Actualizar Wellness' : 'Registrar Wellness (10 seg)'}</span>
          </button>
        </section>
      </div>

      {/* 3. MIS MARCAS & RENDIMIENTO (3 Tarjetas Limpias) */}
      <section className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
        <button
          type="button"
          onClick={() => setCurrentPanel('1rm')}
          className="text-left bg-slate-900 hover:bg-slate-800/80 border border-slate-800 hover:border-red-500/40 rounded-2xl p-4 transition-all group cursor-pointer"
        >
          <div className="flex items-center justify-between mb-2">
            <span className="text-[10px] font-black uppercase tracking-wider text-slate-400">Último 1RM / MD</span>
            <Dumbbell className="w-4 h-4 text-red-500 group-hover:scale-110 transition-transform" />
          </div>
          {personalStats?.latestRM ? (
            <>
              <p className="text-xl font-black text-white font-mono tabular-nums">
                {personalStats.latestRM.weight} kg
              </p>
              <p className="text-xs text-slate-400 truncate mt-0.5">
                {personalStats.latestRM.exercise}
              </p>
            </>
          ) : (
            <>
              <p className="text-xl font-black text-slate-500 font-mono">--</p>
              <p className="text-xs text-slate-500 mt-0.5">Toca para registrar tu primer 1RM</p>
            </>
          )}
        </button>

        <button
          type="button"
          onClick={() => setCurrentPanel('power')}
          className="text-left bg-slate-900 hover:bg-slate-800/80 border border-slate-800 hover:border-sky-500/40 rounded-2xl p-4 transition-all group cursor-pointer"
        >
          <div className="flex items-center justify-between mb-2">
            <span className="text-[10px] font-black uppercase tracking-wider text-slate-400">Potencia & Saltos</span>
            <Zap className="w-4 h-4 text-sky-400 group-hover:scale-110 transition-transform" />
          </div>
          <p className="text-xl font-black text-white font-mono tabular-nums">
            {personalStats?.bestCMJ > 0
              ? `${personalStats.bestCMJ.toFixed(1)} cm`
              : personalStats?.bestVBT > 0
                ? `${personalStats.bestVBT.toFixed(2)} m/s`
                : '--'}
          </p>
          <p className="text-xs text-slate-400 truncate mt-0.5">
            {personalStats?.bestCMJ > 0
              ? 'Mejor CMJ · Ver perfil potencia'
              : personalStats?.bestVBT > 0
                ? 'Vel. Pico Barra · Ver VBT'
                : 'Medir saltos o velocidad'}
          </p>
        </button>

        <button
          type="button"
          onClick={() => setCurrentPanel('analysis')}
          className="text-left bg-slate-900 hover:bg-slate-800/80 border border-slate-800 hover:border-amber-500/40 rounded-2xl p-4 transition-all group cursor-pointer"
        >
          <div className="flex items-center justify-between mb-2">
            <span className="text-[10px] font-black uppercase tracking-wider text-slate-400">Mi Índice 8D</span>
            <Trophy className="w-4 h-4 text-amber-400 group-hover:scale-110 transition-transform" />
          </div>
          <p className="text-xl font-black text-white font-mono tabular-nums">
            {personalStats?.score8D > 0 ? `${Math.round(personalStats.score8D)} pts` : '--'}
          </p>
          <p className="text-xs text-slate-400 truncate mt-0.5">
            {personalStats?.relStrength > 0
              ? `Fuerza rel. ${personalStats.relStrength.toFixed(2)}× BW`
              : 'Ver mi radiografía 8D'}
          </p>
        </button>
      </section>

      {/* 4. ACCESOS RÁPIDOS DE GIMNASIO */}
      <section className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
        <button
          type="button"
          onClick={() => setCurrentPanel('1rm')}
          className="p-3 rounded-xl bg-slate-900/80 hover:bg-slate-800 border border-slate-800 text-xs font-bold text-slate-200 flex items-center gap-2 transition-colors cursor-pointer"
        >
          <Dumbbell className="w-4 h-4 text-red-500 shrink-0" />
          <span className="truncate">Perfil 1RM</span>
        </button>
        <button
          type="button"
          onClick={() => setCurrentPanel('utilities')}
          className="p-3 rounded-xl bg-slate-900/80 hover:bg-slate-800 border border-slate-800 text-xs font-bold text-slate-200 flex items-center gap-2 transition-colors cursor-pointer"
        >
          <Calculator className="w-4 h-4 text-sky-400 shrink-0" />
          <span className="truncate">Discos y %</span>
        </button>
        <button
          type="button"
          onClick={() => setCurrentPanel('achievements')}
          className="p-3 rounded-xl bg-slate-900/80 hover:bg-slate-800 border border-slate-800 text-xs font-bold text-slate-200 flex items-center gap-2 transition-colors cursor-pointer"
        >
          <Award className="w-4 h-4 text-amber-400 shrink-0" />
          <span className="truncate">Mis Logros</span>
        </button>
        <button
          type="button"
          onClick={() => setCurrentPanel('history')}
          className="p-3 rounded-xl bg-slate-900/80 hover:bg-slate-800 border border-slate-800 text-xs font-bold text-slate-200 flex items-center gap-2 transition-colors cursor-pointer"
        >
          <History className="w-4 h-4 text-emerald-400 shrink-0" />
          <span className="truncate">Mi Historial</span>
        </button>
      </section>

      {/* Modal directo de Wellness */}
      {isWellnessOpen && (
        <WellnessClinicalModal
          athlete={linkedAthlete}
          onClose={() => setIsWellnessOpen(false)}
        />
      )}
    </div>
  );
};
