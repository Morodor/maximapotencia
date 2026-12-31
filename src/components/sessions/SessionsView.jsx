import React, { useState, useMemo, lazy, Suspense } from 'react';
import { useApp } from '../../context/AppContext';
import { ProFeatureGate } from '../common/ProFeatureGate';
import { PRShareCardModal } from '../common/PRShareCardModal';
import { parseLocalDate, toLocalISODate } from '../../utils/dateUtils';
import { isSameExercise, resolveAthlete1RM } from '../../utils/vbtAnalysis';

const SessionEditor = lazy(() => import('./SessionEditor').then(m => ({ default: m.SessionEditor })));
const MesocyclePlanner = lazy(() => import('./MesocyclePlanner').then(m => ({ default: m.MesocyclePlanner })));
const SessionExecutionModal = lazy(() => import('./SessionExecutionModal').then(m => ({ default: m.SessionExecutionModal })));
const PlanImportModal = lazy(() => import('./PlanImportModal').then(m => ({ default: m.PlanImportModal })));

const SessionsSubFallback = () => (
  <div className="flex items-center justify-center py-12 text-xs font-bold text-slate-400 uppercase tracking-wider">
    Cargando herramienta de sesiones...
  </div>
);
import {
  CalendarPlus,
  Users,
  ClipboardList,
  Trash2,
  Calendar,
  Edit3,
  MessageCircle,
  Copy,
  Layers,
  ChevronLeft,
  ChevronRight,
  TrendingUp,
  Share2,
  X,
  ExternalLink,
  CheckCircle2,
  Clock,
  ClipboardCheck,
  FileUp,
  ArrowUpDown,
  LayoutGrid,
  ListChecks,
  PlayCircle,
  Circle,
  GripVertical,
  CalendarClock,
  ShieldAlert
} from 'lucide-react';

const WEEKDAYS_ES = ['Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb', 'Dom'];
const MONTHS_ES = [
  'Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio',
  'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre'
];

const normalizeExerciseName = (ex) => {
  if (!ex) return '';
  if (typeof ex === 'string') return ex;
  if (typeof ex === 'object') {
    return ex.name || ex.exercise || ex.title || ex.label || '';
  }
  return String(ex);
};

export const SessionsView = () => {
  const {
    sessions,
    deleteSession,
    toggleSessionCompletion,
    rescheduleSession,
    athletes,
    rmRecords,
    linkedAthlete,
    isSuperAdmin,
    canInviteInActiveGym,
    isFreeSoloPlan,
    setCurrentPanel
  } = useApp();

  const isStaffInActiveGym = Boolean(isSuperAdmin || canInviteInActiveGym || isFreeSoloPlan);

  const [isCreating, setIsCreating] = useState(false);
  const [createInitialDate, setCreateInitialDate] = useState(null);
  const [editingSession, setEditingSession] = useState(null);
  const [duplicatingSession, setDuplicatingSession] = useState(null);
  const [executionSessionId, setExecutionSessionId] = useState(null);
  const [showImportModal, setShowImportModal] = useState(false);
  const [viewMode, setViewMode] = useState('sessions'); // 'sessions' | 'mesocycles'
  const [sharePRData, setSharePRData] = useState(null);

  const liveExecutionSession = useMemo(
    () => (executionSessionId ? (sessions || []).find(s => s.id === executionSessionId) || null : null),
    [sessions, executionSessionId]
  );

  const getResolvedRMForAthlete = (athleteId, exerciseName) =>
    resolveAthlete1RM(athleteId, exerciseName, rmRecords);

  // Sesiones visibles según rol: atletas ven las sesiones asignadas a ellos (o abiertas a toda la sede)
  const roleScopedSessions = useMemo(() => {
    const list = sessions || [];
    if (isStaffInActiveGym || !linkedAthlete) return list;
    return list.filter(s => {
      if (!Array.isArray(s.attendees) || s.attendees.length === 0) return true;
      return s.attendees.includes(linkedAthlete.id);
    });
  }, [sessions, isStaffInActiveGym, linkedAthlete]);

  // Estado del Calendario de Actividad (Sesiones + 1RM)
  const todayISO = useMemo(() => toLocalISODate(new Date()), []);
  const [calendarMonth, setCalendarMonth] = useState(() => {
    const now = new Date();
    return { year: now.getFullYear(), month: now.getMonth() };
  });
  const [selectedDateISO, setSelectedDateISO] = useState(null);
  const [calendarAthleteFilter, setCalendarAthleteFilter] = useState('');
  const [sessionSortOrder, setSessionSortOrder] = useState('desc'); // 'desc' (más nuevas) | 'asc' (más antiguas)
  const [listLayout, setListLayout] = useState('cards'); // 'cards' | 'checklist'
  const [checklistBusyId, setChecklistBusyId] = useState(null);
  const [draggedSessionId, setDraggedSessionId] = useState(null);
  const [dragOverDateISO, setDragOverDateISO] = useState(null);
  const [movingSessionId, setMovingSessionId] = useState(null);

  // Atleta dueño de la vista para reprogramación individual (null = cambio global para el equipo)
  const rescheduleTargetAthleteId = useMemo(() => {
    if (!isStaffInActiveGym && linkedAthlete) return linkedAthlete.id;
    if (calendarAthleteFilter) return calendarAthleteFilter;
    return null;
  }, [isStaffInActiveGym, linkedAthlete, calendarAthleteFilter]);

  const getEffectiveSessionDate = (s) => {
    if (!s) return todayISO;
    if (rescheduleTargetAthleteId && s.athleteDates && s.athleteDates[rescheduleTargetAthleteId]) {
      return s.athleteDates[rescheduleTargetAthleteId];
    }
    return s.date;
  };

  const handleDropOnCalendarDay = async (targetIso) => {
    const sId = draggedSessionId;
    setDraggedSessionId(null);
    setDragOverDateISO(null);
    if (!sId || !targetIso) return;
    const targetSession = (sessions || []).find(x => x.id === sId);
    if (!targetSession) return;
    const currentIso = toLocalISODate(parseLocalDate(getEffectiveSessionDate(targetSession)));
    if (currentIso === targetIso) return;
    await rescheduleSession(sId, targetIso, rescheduleTargetAthleteId);
  };

  // Mapa diario YYYY-MM-DD -> { sessions: [], rms: [] }
  const activityByDate = useMemo(() => {
    const map = {};
    const ensure = (iso) => {
      if (!map[iso]) map[iso] = { sessions: [], rms: [] };
      return map[iso];
    };

    for (const s of roleScopedSessions) {
      if (calendarAthleteFilter && !(Array.isArray(s.attendees) && s.attendees.includes(calendarAthleteFilter))) {
        continue;
      }
      const iso = toLocalISODate(parseLocalDate(getEffectiveSessionDate(s)));
      ensure(iso).sessions.push(s);
    }

    for (const r of (rmRecords || [])) {
      if (calendarAthleteFilter && r.userId !== calendarAthleteFilter) {
        continue;
      }
      const iso = toLocalISODate(parseLocalDate(r.date));
      ensure(iso).rms.push(r);
    }

    return map;
  }, [roleScopedSessions, rmRecords, calendarAthleteFilter, rescheduleTargetAthleteId]);

  // Celdas del mes visible (Lunes a Domingo)
  const calendarCells = useMemo(() => {
    const { year, month } = calendarMonth;
    const firstDay = new Date(year, month, 1);
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    // getDay(): 0 Dom..6 Sáb -> convertir a 0 Lun..6 Dom
    const startOffset = (firstDay.getDay() + 6) % 7;

    const cells = [];
    for (let i = 0; i < startOffset; i++) {
      cells.push({ empty: true, key: `empty_start_${i}` });
    }
    for (let d = 1; d <= daysInMonth; d++) {
      const iso = `${year}-${String(month + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
      const act = activityByDate[iso] || { sessions: [], rms: [] };
      cells.push({
        empty: false,
        key: iso,
        day: d,
        iso,
        sessionsCount: act.sessions.length,
        daySessions: act.sessions,
        rmsCount: act.rms.length,
        hasActivity: act.sessions.length > 0 || act.rms.length > 0
      });
    }
    return cells;
  }, [calendarMonth, activityByDate]);

  const shiftMonth = (delta) => {
    setCalendarMonth(prev => {
      const next = new Date(prev.year, prev.month + delta, 1);
      return { year: next.getFullYear(), month: next.getMonth() };
    });
  };

  const goToToday = () => {
    const now = new Date();
    setCalendarMonth({ year: now.getFullYear(), month: now.getMonth() });
    setSelectedDateISO(todayISO);
  };

  const getAthleteName = (id) => {
    const a = athletes.find(x => x.id === id);
    return a ? a.name : 'Atleta';
  };

  const handleShareWhatsApp = (s) => {
    const sessionDate = parseLocalDate(s.date);
    const dateStr = sessionDate.toLocaleDateString('es-ES', {
      weekday: 'long',
      year: 'numeric',
      month: 'long',
      day: 'numeric'
    });

    let text = `*MÁXIMA POTENCIA* • ${s.title || 'Sesión de Entrenamiento'}\n`;
    text += `*Fecha:* ${dateStr}\n`;

    if (s.attendees && s.attendees.length > 0) {
      const names = s.attendees.map(id => athletes.find(a => a.id === id)?.name || 'Atleta').join(', ');
      text += `*Atletas convocados:* ${names}\n`;
    }

    if (s.blocks && s.blocks.length > 0) {
      text += `\n*PLAN DE TRABAJO:*\n`;
      s.blocks.forEach((b, idx) => {
        const exList = (Array.isArray(b?.exercises) ? b.exercises : (b?.exercises ? [b.exercises] : []))
          .map(normalizeExerciseName)
          .filter(Boolean);
        const exName = exList.length > 0
          ? exList.map(ex => (b?.exerciseReps?.[ex] ? `${b.exerciseReps[ex]}× ${ex}` : ex)).join(' + ')
          : 'Ejercicio';
        text += `\n*Bloque ${idx + 1}${b.supersetTag ? ` (${b.supersetTag})` : ''}:* ${exName}\n`;
        if (Array.isArray(b.setDetails) && b.setDetails.length > 0) {
          text += `• Progresión por serie:\n`;
          b.setDetails.forEach((sd, sIdx) => {
            text += `  - Serie ${sIdx + 1}: ${sd.reps} reps @ ${sd.value}${sd.mode === 'kg' ? ' kg' : '% 1RM'}\n`;
          });
        } else {
          if (b.percentage) text += `• Intensidad: @ ${b.percentage}% 1RM\n`;
          if (b.fixedWeightKg) text += `• Carga fija: ${b.fixedWeightKg} kg\n`;
          if (b.sets || b.reps) text += `• Series y Reps: ${b.sets || 3}x${b.reps || 5}\n`;
        }
        if (b.intensity) text += `• Carga / Intensidad: ${b.intensity}\n`;
        if (b.velocityTarget) text += `• Objetivo VBT: > ${b.velocityTarget} m/s\n`;
        if (b.notes) text += `• Notas: ${b.notes}\n`;
      });
    }

    if (s.notes) {
      text += `\n*Indicaciones:* ${s.notes}\n`;
    }

    text += `\n_Generado con Máxima Potencia Suite_`;

    const url = `https://wa.me/?text=${encodeURIComponent(text)}`;
    window.open(url, '_blank');
  };

  const sortSessionsList = (list) => {
    return [...list].sort((a, b) => {
      const diff = parseLocalDate(getEffectiveSessionDate(a)) - parseLocalDate(getEffectiveSessionDate(b));
      if (diff !== 0) return sessionSortOrder === 'asc' ? diff : -diff;
      return String(a.title || '').localeCompare(String(b.title || ''), 'es', { numeric: true });
    });
  };

  const sortedSessions = sortSessionsList(
    roleScopedSessions.filter(
      s => !calendarAthleteFilter || (Array.isArray(s.attendees) && s.attendees.includes(calendarAthleteFilter))
    )
  );

  const selectedDayActivity = selectedDateISO
    ? (activityByDate[selectedDateISO] || { sessions: [], rms: [] })
    : null;

  const visibleSessions = selectedDateISO
    ? sortSessionsList(selectedDayActivity?.sessions || [])
    : sortedSessions;

  // Atleta de referencia para la vista Checklist (propio atleta, el filtrado por el entrenador, o el único atleta de la sede)
  const checklistAthlete = useMemo(() => {
    if (!isStaffInActiveGym && linkedAthlete) return linkedAthlete;
    if (calendarAthleteFilter) {
      return (athletes || []).find(a => a.id === calendarAthleteFilter) || null;
    }
    if (linkedAthlete) return linkedAthlete;
    if ((athletes || []).length === 1) return athletes[0];
    return null;
  }, [isStaffInActiveGym, linkedAthlete, calendarAthleteFilter, athletes]);

  // Orden cronológico (más antigua -> más nueva) para numerar #1, #2, #3 y detectar la próxima sesión pendiente
  const chronologicalSessions = useMemo(() => {
    return [...roleScopedSessions]
      .filter(s => !calendarAthleteFilter || (Array.isArray(s.attendees) && s.attendees.includes(calendarAthleteFilter)))
      .sort((a, b) => {
        const diff = parseLocalDate(getEffectiveSessionDate(a)) - parseLocalDate(getEffectiveSessionDate(b));
        if (diff !== 0) return diff;
        return String(a.title || '').localeCompare(String(b.title || ''), 'es', { numeric: true });
      });
  }, [roleScopedSessions, calendarAthleteFilter, rescheduleTargetAthleteId]);

  const sessionOrderNumberMap = useMemo(() => {
    const map = {};
    chronologicalSessions.forEach((s, idx) => {
      map[s.id] = idx + 1;
    });
    return map;
  }, [chronologicalSessions]);

  const checklistStats = useMemo(() => {
    const total = chronologicalSessions.length;
    if (!checklistAthlete) {
      const doneSessions = chronologicalSessions.filter(s => {
        const ids = Array.isArray(s.attendees) && s.attendees.length > 0 ? s.attendees : (athletes || []).map(a => a.id);
        if (ids.length === 0) return false;
        const comps = (s.completions && typeof s.completions === 'object') ? s.completions : {};
        return ids.every(id => comps[id]?.completed);
      }).length;
      return {
        total,
        completed: doneSessions,
        pct: total > 0 ? Math.round((doneSessions / total) * 100) : 0,
        nextPending: chronologicalSessions.find(s => {
          const ids = Array.isArray(s.attendees) && s.attendees.length > 0 ? s.attendees : (athletes || []).map(a => a.id);
          const comps = (s.completions && typeof s.completions === 'object') ? s.completions : {};
          return ids.length === 0 || !ids.every(id => comps[id]?.completed);
        }) || null
      };
    }

    let completed = 0;
    let justified = 0;
    let nextPending = null;
    for (const s of chronologicalSessions) {
      const comps = (s.completions && typeof s.completions === 'object') ? s.completions : {};
      const entry = comps[checklistAthlete.id];
      const isDone = Boolean(entry?.completed);
      const isJust = Boolean(entry?.justified || entry?.status === 'justified');
      if (isDone) {
        completed += 1;
      } else if (isJust) {
        justified += 1;
      } else if (!nextPending) {
        nextPending = s;
      }
    }
    const effectiveTotal = Math.max(0, total - justified);
    return {
      total,
      completed,
      justified,
      pct: effectiveTotal > 0 ? Math.round((completed / effectiveTotal) * 100) : (completed > 0 ? 100 : 0),
      nextPending
    };
  }, [chronologicalSessions, checklistAthlete, athletes]);

  const handleQuickChecklistToggle = async (session) => {
    if (!checklistAthlete) {
      setExecutionSessionId(session.id);
      return;
    }
    const comps = (session.completions && typeof session.completions === 'object') ? session.completions : {};
    const curDone = Boolean(comps[checklistAthlete.id]?.completed);
    const allBlockKeys = (session.blocks || []).map((b, idx) => b.id || `blk_${idx}`);
    setChecklistBusyId(session.id);
    try {
      await toggleSessionCompletion(session.id, checklistAthlete.id, {
        completed: !curDone,
        completedDate: toLocalISODate(new Date()),
        completedBlocks: !curDone ? allBlockKeys : [],
        silent: false
      });
    } finally {
      setChecklistBusyId(null);
    }
  };

  if (isCreating || editingSession || duplicatingSession) {
    return (
      <Suspense fallback={<SessionsSubFallback />}>
        <SessionEditor
          sessionToEdit={editingSession}
          sessionToDuplicate={duplicatingSession}
          initialDate={createInitialDate}
          onBack={() => {
            setIsCreating(false);
            setCreateInitialDate(null);
            setEditingSession(null);
            setDuplicatingSession(null);
          }}
        />
      </Suspense>
    );
  }

  const renderSessionCard = (s) => {
    const effDateRaw = getEffectiveSessionDate(s);
    const effDateISO = toLocalISODate(parseLocalDate(effDateRaw));
    const isPersonalMoved = Boolean(rescheduleTargetAthleteId && s.athleteDates?.[rescheduleTargetAthleteId] && s.athleteDates[rescheduleTargetAthleteId] !== s.date);
    const sessionDate = parseLocalDate(effDateRaw);
    const dateStr = sessionDate.toLocaleDateString('es-ES', {
      weekday: 'short',
      year: 'numeric',
      month: 'long',
      day: 'numeric'
    });

    const completionsMap = (s.completions && typeof s.completions === 'object') ? s.completions : {};
    const attendeeIds = Array.isArray(s.attendees) && s.attendees.length > 0
      ? s.attendees
      : (athletes || []).map(a => a.id);
    const totalAssigned = attendeeIds.length;
    const completedCount = attendeeIds.filter(id => completionsMap[id]?.completed).length;
    const myComp = linkedAthlete ? completionsMap[linkedAthlete.id] : null;
    const myDone = Boolean(myComp?.completed);
    const myDoneDateShort = myComp?.completedDate
      ? parseLocalDate(myComp.completedDate).toLocaleDateString('es-ES', { day: '2-digit', month: '2-digit' })
      : '';

    return (
      <div
        key={s.id}
        draggable
        onDragStart={(e) => {
          setDraggedSessionId(s.id);
          e.dataTransfer.setData('text/plain', s.id);
          e.dataTransfer.effectAllowed = 'move';
        }}
        onDragEnd={() => {
          setDraggedSessionId(null);
          setDragOverDateISO(null);
        }}
        className={`bg-slate-900 border rounded-2xl p-5 shadow-lg flex flex-col justify-between transition-all ${
          draggedSessionId === s.id
            ? 'border-amber-400 opacity-60 scale-[0.98]'
            : 'border-slate-800 hover:border-slate-700/80'
        }`}
      >
        <div>
          <div className="flex items-center justify-between text-xs text-red-400 font-semibold mb-2">
            <span className="flex items-center gap-1.5 flex-wrap">
              <GripVertical className="w-3.5 h-3.5 text-slate-600 cursor-grab shrink-0" title="Arrastra al calendario para cambiar de día" />
              <Calendar className="w-3.5 h-3.5" />
              {dateStr}
              {isPersonalMoved && (
                <span className="px-1.5 py-0.5 rounded bg-sky-500/15 border border-sky-500/35 text-[9px] font-bold text-sky-300">
                  Reprogramada
                </span>
              )}
            </span>
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => setMovingSessionId(prev => (prev === s.id ? null : s.id))}
                className="text-slate-400 hover:text-sky-400 p-1.5 rounded-lg hover:bg-slate-800 transition-colors"
                title={rescheduleTargetAthleteId ? 'Mover fecha solo en tu calendario' : 'Mover fecha para todo el equipo'}
              >
                <CalendarClock className="w-4 h-4" />
              </button>
              {isStaffInActiveGym && (
                <>
                  <button
                    onClick={() => setEditingSession(s)}
                    className="text-slate-400 hover:text-amber-400 p-1.5 rounded-lg hover:bg-slate-800 transition-colors"
                    title="Abrir / Modificar sesión"
                  >
                    <Edit3 className="w-4 h-4 text-amber-400" />
                  </button>
                  <button
                    onClick={() => {
                      if (window.confirm('¿Seguro que deseas eliminar esta sesión?')) {
                        deleteSession(s.id);
                      }
                    }}
                    className="text-slate-400 hover:text-red-400 p-1.5 rounded-lg hover:bg-slate-800 transition-colors"
                    title="Eliminar sesión"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </>
              )}
            </div>
          </div>

          {movingSessionId === s.id && (
            <div className="mb-3 p-2.5 rounded-xl bg-slate-950 border border-sky-500/40 flex flex-wrap items-center justify-between gap-2 text-xs">
              <span className="text-[11px] font-bold text-sky-300">
                {rescheduleTargetAthleteId ? 'Nueva fecha (personal):' : 'Nueva fecha (equipo):'}
              </span>
              <div className="flex items-center gap-1.5">
                <input
                  type="date"
                  defaultValue={effDateISO}
                  onChange={async (e) => {
                    if (e.target.value) {
                      await rescheduleSession(s.id, e.target.value, rescheduleTargetAthleteId);
                      setMovingSessionId(null);
                    }
                  }}
                  className="bg-slate-900 border border-slate-700 rounded-lg px-2 py-1 text-xs text-white"
                />
                <button
                  type="button"
                  onClick={() => setMovingSessionId(null)}
                  className="p-1 text-slate-400 hover:text-white"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          )}

          <button
            type="button"
            onClick={() => isStaffInActiveGym ? setEditingSession(s) : setExecutionSessionId(s.id)}
            className="text-left text-lg font-bold text-white hover:text-amber-300 transition-colors mb-2 block w-full"
          >
            {s.title || 'Sesión de Equipo'}
          </button>

          <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 text-xs text-slate-400 font-medium mb-4">
            <span className="flex items-center gap-1">
              <Users className="w-3.5 h-3.5 text-blue-400" />
              {s.attendees?.length || 0} Atletas
            </span>
            <span className="flex items-center gap-1">
              <ClipboardList className="w-3.5 h-3.5 text-emerald-400" />
              {s.blocks?.length || s.exercises?.length || 0} Bloques
            </span>

            {/* Badge de Cumplimiento */}
            {isStaffInActiveGym ? (
              <span
                className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-extrabold border ${
                  totalAssigned > 0 && completedCount >= totalAssigned
                    ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-300'
                    : completedCount > 0
                      ? 'bg-amber-500/15 border-amber-500/40 text-amber-300'
                      : 'bg-slate-800/80 border-slate-700 text-slate-400'
                }`}
              >
                <CheckCircle2 className="w-3 h-3 shrink-0" />
                <span>Cumplimiento: {completedCount}/{totalAssigned}</span>
              </span>
            ) : (
              <span
                className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-extrabold border ${
                  myDone
                    ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-300'
                    : 'bg-amber-500/15 border-amber-500/35 text-amber-300'
                }`}
              >
                {myDone ? <CheckCircle2 className="w-3 h-3 shrink-0" /> : <Clock className="w-3 h-3 shrink-0" />}
                <span>{myDone ? `Cumplida ${myDoneDateShort}` : 'Pendiente'}</span>
              </span>
            )}
          </div>

          {s.blocks && s.blocks.length > 0 && (
            <div className="space-y-1.5 bg-slate-800/50 p-2.5 rounded-xl border border-slate-700/40">
              {s.blocks.slice(0, 3).map((b, idx) => {
                const exNames = (Array.isArray(b?.exercises) ? b.exercises : (b?.exercises ? [b.exercises] : []))
                  .map(ex => typeof ex === 'string' ? ex : (ex?.name || ex?.exercise || ex?.title || ''))
                  .filter(Boolean);
                const primaryEx = exNames[0] || '';
                const pctNum = parseFloat(b.percentage);
                const hasVarSets = Array.isArray(b.setDetails) && b.setDetails.length > 0;
                const hasVarPct = hasVarSets && b.setDetails.some(sd => sd.mode !== 'kg' && parseFloat(sd.value) > 0);

                // Determinar atletas relevantes para mostrar peso específico (kg) junto al %1RM (uniforme, progresión o MD)
                const targetIds = (!isStaffInActiveGym && linkedAthlete?.id)
                  ? [linkedAthlete.id]
                  : (Array.isArray(s.attendees) && s.attendees.length > 0
                      ? s.attendees
                      : (linkedAthlete?.id ? [linkedAthlete.id] : []));

                const athleteKgList = (primaryEx && (pctNum > 0 || hasVarPct))
                  ? targetIds
                      .map(athId => {
                        const ath = (athletes || []).find(a => a.id === athId);
                        if (!ath) return null;
                        const rmInfo = getResolvedRMForAthlete(athId, primaryEx);
                        if (rmInfo.weight <= 0) return null;
                        const shortName = ath.name?.split(' ')[0] || ath.name;
                        if (hasVarPct) {
                          const athSets = (Array.isArray(b.setDetailsByAthlete?.[athId]) && b.setDetailsByAthlete[athId].length > 0)
                            ? b.setDetailsByAthlete[athId]
                            : b.setDetails;
                          const wList = athSets
                            .map(sd => {
                              const v = parseFloat(sd.value);
                              if (!v) return null;
                              if (sd.mode === 'kg') return `${v}kg`;
                              const kg = Math.round((rmInfo.weight * v / 100) * 2) / 2;
                              return `${kg}kg`;
                            })
                            .filter(Boolean);
                          if (wList.length === 0) return null;
                          const uniq = Array.from(new Set(wList));
                          const label = uniq.length <= 3 ? uniq.join(' / ') : `${wList[0]} → ${wList[wList.length - 1]}`;
                          return { id: athId, shortName, label, rm: rmInfo.weight, isFallback: rmInfo.isFallback, source: rmInfo.sourceExercise };
                        }
                        const kg = Math.round((rmInfo.weight * pctNum / 100) * 2) / 2;
                        return { id: athId, shortName, label: `${kg} kg`, rm: rmInfo.weight, isFallback: rmInfo.isFallback, source: rmInfo.sourceExercise };
                      })
                      .filter(Boolean)
                  : [];

                const singleInlineKg = (targetIds.length === 1 && athleteKgList.length === 1)
                  ? ` · ${athleteKgList[0].label}`
                  : '';

                const schemeTxt = hasVarSets
                  ? ` (${b.setDetails.map(sd => `${sd.reps}@${sd.value}${sd.mode === 'kg' ? 'kg' : '%'}`).join(' / ')}${singleInlineKg})`
                  : `${b.sets || b.reps ? ` ${b.sets || 3}×${b.reps || 5}` : ''}${b.fixedWeightKg ? ` (${b.fixedWeightKg} kg)` : b.percentage ? ` (@ ${b.percentage}%${singleInlineKg})` : ''}`;

                return (
                  <div key={idx} className="space-y-0.5">
                    <p className="text-xs text-slate-300 font-medium truncate">
                      • {b.supersetTag ? `[${b.supersetTag}] ` : ''}
                      {exNames.length > 0
                        ? exNames.map(ex => (b?.exerciseReps?.[ex] ? `${b.exerciseReps[ex]}× ${ex}` : ex)).join(' + ')
                        : 'Bloque vacío'}
                      <span className={singleInlineKg ? 'text-emerald-300 font-mono font-bold' : ''}>
                        {schemeTxt}
                      </span>
                    </p>
                    {targetIds.length > 1 && athleteKgList.length > 0 && (
                      <div className="flex flex-wrap gap-1 pl-3">
                        {athleteKgList.slice(0, 4).map(item => (
                          <span
                            key={item.id}
                            title={`${item.isFallback ? `Ref. 1RM ${item.source}` : '1RM registrado'}: ${item.rm} kg`}
                            className="text-[10px] font-mono font-bold px-1.5 py-0.2 rounded bg-emerald-500/15 text-emerald-300 border border-emerald-500/30"
                          >
                            {item.shortName}: {item.label}
                          </span>
                        ))}
                        {athleteKgList.length > 4 && (
                          <span className="text-[10px] text-slate-400">+{athleteKgList.length - 4}</span>
                        )}
                      </div>
                    )}
                  </div>
                );
              })}
              {s.blocks.length > 3 && (
                <p className="text-[11px] text-slate-500 italic">
                  +{s.blocks.length - 3} bloques más...
                </p>
              )}
            </div>
          )}
        </div>

        {/* Pie de tarjeta con Check rápido 1-clic, Kilos & Check, WhatsApp, Duplicar y Abrir */}
        <div className="mt-4 pt-3 border-t border-slate-800/80 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-1.5">
            {checklistAthlete && (
              <button
                type="button"
                disabled={checklistBusyId === s.id}
                onClick={() => handleQuickChecklistToggle(s)}
                className={`flex items-center gap-1.5 text-xs font-extrabold px-2.5 py-1.5 rounded-xl border transition-all active:scale-95 ${
                  Boolean(completionsMap[checklistAthlete.id]?.completed)
                    ? 'bg-emerald-500/20 border-emerald-500/50 text-emerald-300 hover:bg-red-950/40 hover:border-red-500/40 hover:text-red-300'
                    : 'bg-slate-800 hover:bg-emerald-600 border-slate-700 hover:border-emerald-500 text-slate-200 hover:text-white'
                }`}
                title={
                  Boolean(completionsMap[checklistAthlete.id]?.completed)
                    ? `Desmarcar cumplimiento (${checklistAthlete.name})`
                    : `Marcar toda la sesión como cumplida hoy (${checklistAthlete.name})`
                }
              >
                {Boolean(completionsMap[checklistAthlete.id]?.completed) ? (
                  <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                ) : (
                  <Circle className="w-3.5 h-3.5 shrink-0" />
                )}
                <span>{Boolean(completionsMap[checklistAthlete.id]?.completed) ? 'Hecha' : 'Check'}</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => setExecutionSessionId(s.id)}
              className="flex items-center gap-1.5 text-xs font-extrabold text-white bg-emerald-600 hover:bg-emerald-500 px-3 py-1.5 rounded-xl shadow-sm transition-all active:scale-95"
              title="Ver kilos exactos según 1RM, ajustar checks por ejercicio o agregar notas"
            >
              <ClipboardCheck className="w-3.5 h-3.5 shrink-0" />
              <span>{isStaffInActiveGym ? 'Kilos & Detalle' : 'Mis Kilos'}</span>
            </button>
          </div>

          <div className="flex items-center gap-1.5">
            <button
              onClick={() => handleShareWhatsApp(s)}
              className="flex items-center gap-1 text-xs font-bold text-emerald-400 hover:text-emerald-300 bg-emerald-500/10 hover:bg-emerald-500/20 border border-emerald-500/30 px-2.5 py-1.5 rounded-xl transition-all active:scale-95"
              title="Compartir resumen por WhatsApp"
            >
              <MessageCircle className="w-3.5 h-3.5 text-emerald-400" />
              <span className="hidden sm:inline">WhatsApp</span>
            </button>

            {isStaffInActiveGym && (
              <>
                <button
                  onClick={() => setDuplicatingSession(s)}
                  className="flex items-center gap-1 text-xs font-bold text-sky-400 hover:text-sky-300 bg-sky-500/10 hover:bg-sky-500/20 border border-sky-500/30 px-2.5 py-1.5 rounded-xl transition-all active:scale-95"
                  title="Clonar esta sesión con fecha de hoy"
                >
                  <Copy className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">Duplicar</span>
                </button>

                <button
                  onClick={() => setEditingSession(s)}
                  className="flex items-center gap-1 text-xs font-bold text-amber-400 hover:text-amber-300 bg-amber-500/10 hover:bg-amber-500/20 border border-amber-500/30 px-2.5 py-1.5 rounded-xl transition-all active:scale-95"
                >
                  <Edit3 className="w-3.5 h-3.5" />
                  <span>Editar</span>
                </button>
              </>
            )}
          </div>
        </div>
      </div>
    );
  };

  return (
    <div className="space-y-6 animate-in fade-in duration-150">
      {/* Selector de Vista: Sesiones Diarias vs Mesociclos & Bloques */}
      <div className="grid grid-cols-2 gap-2 bg-slate-900 border border-slate-800 p-1.5 rounded-2xl max-w-md">
        <button
          type="button"
          onClick={() => setViewMode('sessions')}
          className={`flex items-center justify-center gap-2 py-2 px-3 rounded-xl text-xs font-bold transition-all ${
            viewMode === 'sessions'
              ? 'bg-red-600 text-white shadow-md'
              : 'text-slate-400 hover:text-white'
          }`}
        >
          <ClipboardList className="w-4 h-4 shrink-0" />
          <span>Sesiones Diarias</span>
        </button>
        <button
          type="button"
          onClick={() => setViewMode('mesocycles')}
          className={`flex items-center justify-center gap-2 py-2 px-3 rounded-xl text-xs font-bold transition-all ${
            viewMode === 'mesocycles'
              ? 'bg-amber-500 text-slate-950 shadow-md'
              : 'text-slate-400 hover:text-white'
          }`}
        >
          <Layers className="w-4 h-4 shrink-0" />
          <span>Mesociclos & Auto-Kilos</span>
        </button>
      </div>

      {viewMode === 'mesocycles' ? (
        isFreeSoloPlan ? (
          <ProFeatureGate
            title="Planificador de Mesociclos & Auto-Cálculo de Kilos"
            description="La programación por bloques de 4 a 8 semanas con cálculo automático de kilos según tu 1RM y rangos de velocidad VBT es exclusiva para atletas de clubes registrados."
            features={[
              'Bloques de Fuerza Base, Potencia VBT y Peaking',
              'Cálculo automático de carga redondeado a discos',
              'Asignación directa por entrenador a tu equipo',
              'Seguimiento de progresión semanal por mesociclo'
            ]}
          />
        ) : (
          <Suspense fallback={<SessionsSubFallback />}>
            <MesocyclePlanner />
          </Suspense>
        )
      ) : (
        <>
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h3 className="text-xl font-bold text-white tracking-tight">Sesiones de Entrenamiento</h3>
              <p className="text-xs text-slate-400 mt-0.5">
                Calendario interactivo de sesiones y marcas de 1RM registradas
              </p>
            </div>
            {isStaffInActiveGym && (
              <div className="flex flex-wrap items-center gap-2 self-start sm:self-auto shrink-0">
                <button
                  type="button"
                  onClick={() => setShowImportModal(true)}
                  className="flex items-center gap-2 bg-slate-800 hover:bg-slate-700 border border-slate-700 text-amber-300 font-bold text-xs sm:text-sm px-3.5 py-2.5 rounded-xl transition-colors active:scale-95"
                  title="Importar sesiones o mesociclos desde Excel, CSV, PDF o texto"
                >
                  <FileUp className="w-4 h-4 shrink-0" />
                  <span>Importar Sesiones</span>
                </button>
                <button
                  onClick={() => {
                    setEditingSession(null);
                    setCreateInitialDate(selectedDateISO || null);
                    setIsCreating(true);
                  }}
                  className="flex items-center gap-2 bg-red-600 hover:bg-red-700 text-white font-semibold text-xs sm:text-sm px-4 sm:px-5 py-2.5 rounded-xl shadow-lg shadow-red-900/30 transition-colors active:scale-95"
                >
                  <CalendarPlus className="w-4 h-4" />
                  <span>Nueva Sesión</span>
                </button>
              </div>
            )}
          </div>

          {/* Calendario Mensual Interactivo de Actividad (Sesiones + 1RM) */}
          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4 sm:p-5 shadow-xl space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => shiftMonth(-1)}
                  className="p-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 transition-colors"
                  title="Mes anterior"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>
                <div className="min-w-[155px] text-center">
                  <span className="text-sm sm:text-base font-extrabold text-white">
                    {MONTHS_ES[calendarMonth.month]} {calendarMonth.year}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => shiftMonth(1)}
                  className="p-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 transition-colors"
                  title="Mes siguiente"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={goToToday}
                  className="px-2.5 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-[11px] font-bold text-slate-200 transition-colors"
                >
                  Hoy
                </button>
                {selectedDateISO && (
                  <button
                    type="button"
                    onClick={() => setSelectedDateISO(null)}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-amber-500/15 hover:bg-amber-500/25 border border-amber-500/40 text-[11px] font-extrabold text-amber-300 transition-colors"
                  >
                    <X className="w-3.5 h-3.5" />
                    <span>Ver todas</span>
                  </button>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-3">
                {athletes.length > 1 && (
                  <select
                    value={calendarAthleteFilter}
                    onChange={e => setCalendarAthleteFilter(e.target.value)}
                    className="bg-slate-800 border border-slate-700 rounded-xl px-3 py-1.5 text-xs text-white focus:outline-none focus:border-red-500"
                  >
                    <option value="">Actividad de toda la sede</option>
                    {athletes.map(a => (
                      <option key={a.id} value={a.id}>{a.name}</option>
                    ))}
                  </select>
                )}

                <div className="flex items-center gap-3 text-[11px] text-slate-400">
                  <span className="inline-flex items-center gap-1.5">
                    <span className="w-2.5 h-2.5 rounded-full bg-red-500 inline-block" />
                    <span>Sesión</span>
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <span className="w-2.5 h-2.5 rounded-full bg-emerald-400 inline-block" />
                    <span>Marca 1RM</span>
                  </span>
                </div>
              </div>
            </div>

            {/* Encabezados Lun-Dom */}
            <div className="grid grid-cols-7 gap-1 sm:gap-1.5 text-center">
              {WEEKDAYS_ES.map(d => (
                <div key={d} className="text-[10px] sm:text-xs font-bold uppercase tracking-wider text-slate-500 py-1">
                  {d}
                </div>
              ))}

              {calendarCells.map(cell => {
                if (cell.empty) {
                  return <div key={cell.key} className="min-h-[3.25rem] sm:min-h-[4.25rem] rounded-xl bg-slate-950/30" />;
                }
                const isSelected = selectedDateISO === cell.iso;
                const isToday = todayISO === cell.iso;
                const isDropTarget = dragOverDateISO === cell.iso;

                return (
                  <div
                    key={cell.key}
                    role="button"
                    tabIndex={0}
                    onClick={() => setSelectedDateISO(prev => (prev === cell.iso ? null : cell.iso))}
                    onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') setSelectedDateISO(prev => (prev === cell.iso ? null : cell.iso)); }}
                    onDragOver={(e) => {
                      e.preventDefault();
                      e.dataTransfer.dropEffect = 'move';
                      if (dragOverDateISO !== cell.iso) setDragOverDateISO(cell.iso);
                    }}
                    onDragLeave={() => {
                      if (dragOverDateISO === cell.iso) setDragOverDateISO(null);
                    }}
                    onDrop={(e) => {
                      e.preventDefault();
                      const droppedId = e.dataTransfer.getData('text/plain') || draggedSessionId;
                      if (droppedId) {
                        setDraggedSessionId(droppedId);
                        const targetSession = (sessions || []).find(x => x.id === droppedId);
                        setDragOverDateISO(null);
                        setDraggedSessionId(null);
                        if (targetSession) {
                          const currentIso = toLocalISODate(parseLocalDate(getEffectiveSessionDate(targetSession)));
                          if (currentIso !== cell.iso) {
                            rescheduleSession(droppedId, cell.iso, rescheduleTargetAthleteId);
                          }
                        }
                      } else {
                        handleDropOnCalendarDay(cell.iso);
                      }
                    }}
                    className={`min-h-[3.25rem] sm:min-h-[4.25rem] rounded-xl border p-1 sm:p-1.5 flex flex-col items-center justify-between gap-1 transition-all cursor-pointer select-none ${
                      isDropTarget
                        ? 'bg-emerald-500/20 border-emerald-400 ring-2 ring-emerald-400/70 scale-[1.03] text-white shadow-lg'
                        : isSelected
                          ? 'bg-red-600/20 border-red-500 ring-1 ring-red-500/60 text-white shadow'
                          : cell.hasActivity
                            ? 'bg-slate-800/80 hover:bg-slate-800 border-slate-700 text-white'
                            : 'bg-slate-950/50 hover:bg-slate-900 border-slate-800/70 text-slate-400'
                    } ${isToday && !isSelected && !isDropTarget ? 'ring-1 ring-amber-400/60' : ''}`}
                  >
                    <span className={`text-xs font-bold leading-none ${
                      isSelected ? 'text-red-300' : isToday ? 'text-amber-400' : ''
                    }`}>
                      {cell.day}
                    </span>

                    <div className="w-full flex flex-col items-center gap-0.5">
                      {(cell.daySessions || []).slice(0, 2).map(ds => {
                        const shortLabel = (ds.title || 'Sesión').split('—').pop().trim();
                        return (
                          <div
                            key={ds.id}
                            draggable
                            onClick={(e) => {
                              e.stopPropagation();
                              setSelectedDateISO(cell.iso);
                            }}
                            onDragStart={(e) => {
                              e.stopPropagation();
                              setDraggedSessionId(ds.id);
                              e.dataTransfer.setData('text/plain', ds.id);
                              e.dataTransfer.effectAllowed = 'move';
                            }}
                            onDragEnd={() => {
                              setDraggedSessionId(null);
                              setDragOverDateISO(null);
                            }}
                            title={`Arrastra "${ds.title}" a otro día para moverla`}
                            className="w-full max-w-full inline-flex items-center justify-center gap-0.5 px-1 py-0.5 rounded-md bg-red-500/25 hover:bg-red-500/40 border border-red-500/40 text-[9px] font-extrabold text-red-200 leading-none cursor-grab active:cursor-grabbing truncate"
                          >
                            <span className="w-1.5 h-1.5 rounded-full bg-red-400 shrink-0" />
                            <span className="hidden sm:inline truncate">{shortLabel}</span>
                          </div>
                        );
                      })}
                      {cell.sessionsCount > 2 && (
                        <span className="text-[8px] font-bold text-slate-400 leading-none">
                          +{cell.sessionsCount - 2} más
                        </span>
                      )}
                      {cell.rmsCount > 0 && (
                        <span
                          className="inline-flex items-center gap-0.5 px-1 sm:px-1.5 py-0.5 rounded-full bg-emerald-500/20 border border-emerald-500/40 text-[9px] font-extrabold text-emerald-300 leading-none"
                          title={`${cell.rmsCount} registro(s) de 1RM`}
                        >
                          <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
                          <span className="hidden sm:inline">{cell.rmsCount}</span>
                        </span>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
            <p className="text-[11px] text-slate-500 flex items-center gap-1.5">
              <GripVertical className="w-3.5 h-3.5 text-slate-600 shrink-0" />
              <span>
                {rescheduleTargetAthleteId
                  ? 'Arrastra cualquier sesión a otro día del calendario (o toca el ícono de reloj) para moverla solo en tu calendario personal.'
                  : 'Arrastra cualquier sesión a otro día del calendario para reprogramarla (selecciona un atleta arriba si solo quieres moverla para él).'}
              </span>
            </p>

            {selectedDateISO && (
              <div className="pt-3 border-t border-slate-800 flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-xs text-slate-200 font-bold">
                  <Calendar className="w-4 h-4 text-red-400" />
                  <span>
                    Actividad del{' '}
                    {parseLocalDate(selectedDateISO).toLocaleDateString('es-ES', {
                      weekday: 'long',
                      day: 'numeric',
                      month: 'long',
                      year: 'numeric'
                    })}
                  </span>
                  <span className="text-[11px] font-normal text-slate-400">
                    ({selectedDayActivity.sessions.length} sesiones · {selectedDayActivity.rms.length} registros 1RM)
                  </span>
                </div>

                <button
                  type="button"
                  onClick={() => setSelectedDateISO(null)}
                  className="inline-flex items-center gap-1 text-xs font-bold text-slate-300 hover:text-white bg-slate-800 hover:bg-slate-700 px-3 py-1.5 rounded-xl transition-colors"
                >
                  <X className="w-3.5 h-3.5" />
                  <span>Ver todas las sesiones</span>
                </button>
              </div>
            )}
          </div>

          {/* Panel de Marcas 1RM del día seleccionado */}
          {selectedDateISO && selectedDayActivity?.rms?.length > 0 && (
            <div className="bg-slate-900 border border-emerald-500/30 rounded-2xl p-5 shadow-lg space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h4 className="text-sm font-extrabold text-emerald-400 uppercase tracking-wider flex items-center gap-2">
                  <TrendingUp className="w-4 h-4" />
                  <span>Marcas de 1RM registradas este día ({selectedDayActivity.rms.length})</span>
                </h4>
                <button
                  type="button"
                  onClick={() => setCurrentPanel('1rm')}
                  className="inline-flex items-center gap-1.5 text-xs font-bold text-emerald-300 hover:text-white bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/30 px-3 py-1.5 rounded-xl transition-colors"
                >
                  <span>Abrir módulo 1RM</span>
                  <ExternalLink className="w-3.5 h-3.5" />
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                {selectedDayActivity.rms.map(r => (
                  <div
                    key={r.id}
                    className="bg-slate-950/80 border border-slate-800 hover:border-emerald-500/40 rounded-xl p-3.5 flex items-center justify-between gap-3 transition-colors"
                  >
                    <div className="min-w-0">
                      <p className="text-xs font-extrabold text-white truncate">{r.exercise}</p>
                      <p className="text-[11px] text-slate-400 truncate">{getAthleteName(r.userId)}</p>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <span className="text-base font-black font-mono text-emerald-400">{r.weight} kg</span>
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
                        title="Ver y compartir tarjeta de PR"
                      >
                        <Share2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Barra de control sobre la lista de sesiones: filtro activo + Ver todas + Orden */}
          <div className="flex flex-wrap items-center justify-between gap-2.5 bg-slate-900/70 border border-slate-800 rounded-2xl px-4 py-2.5">
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <span className="font-extrabold text-white">
                {selectedDateISO
                  ? `Sesiones del ${parseLocalDate(selectedDateISO).toLocaleDateString('es-ES', { day: '2-digit', month: 'short', year: 'numeric' })}`
                  : 'Todas las sesiones'}
              </span>
              <span className="px-2 py-0.5 rounded-full bg-slate-800 text-slate-300 font-mono text-[11px] font-bold">
                {visibleSessions.length}
              </span>
              {selectedDateISO && (
                <button
                  type="button"
                  onClick={() => setSelectedDateISO(null)}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-xl bg-amber-500/15 hover:bg-amber-500/25 border border-amber-500/40 text-amber-300 font-extrabold text-[11px] transition-colors"
                >
                  <X className="w-3.5 h-3.5" />
                  <span>Ver todas ({sortedSessions.length})</span>
                </button>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {/* Toggle Tarjetas vs Checklist */}
              <div className="inline-flex items-center bg-slate-950 border border-slate-800 rounded-xl p-0.5">
                <button
                  type="button"
                  onClick={() => setListLayout('cards')}
                  className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[11px] font-bold transition-all ${
                    listLayout === 'cards'
                      ? 'bg-slate-800 text-white shadow'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  <LayoutGrid className="w-3.5 h-3.5 shrink-0" />
                  <span>Tarjetas</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setListLayout('checklist');
                    setSessionSortOrder('asc');
                  }}
                  className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[11px] font-bold transition-all ${
                    listLayout === 'checklist'
                      ? 'bg-emerald-600 text-white shadow'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  <ListChecks className="w-3.5 h-3.5 shrink-0" />
                  <span>Checklist</span>
                </button>
              </div>

              <div className="flex items-center gap-1.5">
                <ArrowUpDown className="w-3.5 h-3.5 text-slate-500 hidden sm:inline" />
                <button
                  type="button"
                  onClick={() => setSessionSortOrder('desc')}
                  className={`px-2.5 py-1.5 rounded-xl text-[11px] font-bold border transition-all ${
                    sessionSortOrder === 'desc'
                      ? 'bg-red-600/20 border-red-500/60 text-red-300'
                      : 'bg-slate-950/70 border-slate-800 text-slate-400 hover:text-white'
                  }`}
                >
                  Más nuevas
                </button>
                <button
                  type="button"
                  onClick={() => setSessionSortOrder('asc')}
                  className={`px-2.5 py-1.5 rounded-xl text-[11px] font-bold border transition-all ${
                    sessionSortOrder === 'asc'
                      ? 'bg-amber-500/20 border-amber-400/60 text-amber-300'
                      : 'bg-slate-950/70 border-slate-800 text-slate-400 hover:text-white'
                  }`}
                >
                  Más antiguas
                </button>
              </div>
            </div>
          </div>

          {/* Listado de Sesiones (filtradas por día si se pinchó una fecha en el calendario, o todas) */}
          {visibleSessions.length === 0 ? (
            <div className="bg-slate-900 border border-slate-800 rounded-2xl p-10 text-center space-y-3">
              <p className="text-sm text-slate-400">
                {selectedDateISO
                  ? 'No hay sesiones de entrenamiento registradas en esta fecha.'
                  : 'No hay sesiones guardadas todavía. Haz clic en "Nueva Sesión" para registrar una.'}
              </p>
              {selectedDateISO && isStaffInActiveGym && (
                <button
                  type="button"
                  onClick={() => {
                    setEditingSession(null);
                    setCreateInitialDate(selectedDateISO);
                    setIsCreating(true);
                  }}
                  className="inline-flex items-center gap-2 bg-red-600 hover:bg-red-700 text-white text-xs font-bold px-4 py-2 rounded-xl transition-colors"
                >
                  <CalendarPlus className="w-4 h-4" />
                  <span>Registrar sesión en este día</span>
                </button>
              )}
            </div>
          ) : listLayout === 'checklist' ? (
            <div className="space-y-4">
              {/* Progreso global + Banner "Tu Próxima Sesión Pendiente" */}
              <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4 sm:p-5 space-y-3.5 shadow-lg">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <p className="text-xs font-black uppercase tracking-wider text-emerald-400 flex items-center gap-1.5">
                      <ListChecks className="w-4 h-4 shrink-0" />
                      <span>
                        Ruta de Progreso {checklistAthlete ? `· ${checklistAthlete.name}` : '· Vista Equipo'}
                      </span>
                    </p>
                    <p className="text-xs text-slate-400 mt-0.5">
                      {checklistStats.completed} de {checklistStats.total} sesiones completadas ({checklistStats.pct}%)
                      {checklistStats.justified > 0 && (
                        <span className="text-sky-300 font-semibold"> · {checklistStats.justified} justificada(s)</span>
                      )}
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2.5">
                    {isStaffInActiveGym && (athletes || []).length > 0 && (
                      <select
                        value={checklistAthlete?.id || ''}
                        onChange={e => setCalendarAthleteFilter(e.target.value)}
                        className="bg-slate-950 border border-slate-700 rounded-xl px-2.5 py-1.5 text-xs font-bold text-white focus:outline-none focus:border-emerald-500"
                        title="Selecciona el atleta para marcar checks en 1 clic"
                      >
                        <option value="">Vista Equipo (todos)</option>
                        {(athletes || []).map(a => (
                          <option key={a.id} value={a.id}>Check 1-clic: {a.name}</option>
                        ))}
                      </select>
                    )}
                    <span className="text-lg font-black font-mono text-emerald-400">
                      {checklistStats.pct}%
                    </span>
                  </div>
                </div>
                <div className="w-full h-2 bg-slate-800 rounded-full overflow-hidden">
                  <div
                    className="h-full bg-emerald-500 transition-all duration-300"
                    style={{ width: `${checklistStats.pct}%` }}
                  />
                </div>

                {checklistStats.nextPending && (
                  <div className="p-3.5 rounded-xl bg-amber-500/10 border border-amber-400/40 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 text-[10px] font-black uppercase tracking-wider text-amber-300">
                        <PlayCircle className="w-4 h-4 shrink-0" />
                        <span>
                          Tu Próxima Sesión Pendiente (#{sessionOrderNumberMap[checklistStats.nextPending.id] || 1})
                        </span>
                      </div>
                      <p className="text-sm font-black text-white truncate mt-0.5">
                        {checklistStats.nextPending.title || 'Sesión de Entrenamiento'}
                      </p>
                      <p className="text-[11px] text-slate-300 mt-0.5">
                        Programada: {parseLocalDate(checklistStats.nextPending.date).toLocaleDateString('es-ES', { weekday: 'short', day: '2-digit', month: 'short', year: 'numeric' })} · {checklistStats.nextPending.blocks?.length || 0} bloques
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setExecutionSessionId(checklistStats.nextPending.id)}
                      className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-black shrink-0 transition-all active:scale-95"
                    >
                      <ClipboardCheck className="w-4 h-4 shrink-0" />
                      <span>Abrir Kilos & Check</span>
                    </button>
                  </div>
                )}
              </div>

              {/* Lista Checklist ordenada */}
              <div className="bg-slate-900 border border-slate-800 rounded-2xl divide-y divide-slate-800/80 overflow-hidden shadow-lg">
                {visibleSessions.map(s => {
                  const seqNum = sessionOrderNumberMap[s.id] || 0;
                  const comps = (s.completions && typeof s.completions === 'object') ? s.completions : {};
                  const compEntry = checklistAthlete ? comps[checklistAthlete.id] : null;
                  const isDone = Boolean(compEntry?.completed);
                  const isJustified = Boolean(compEntry?.justified || compEntry?.status === 'justified');
                  const isNext = checklistStats.nextPending?.id === s.id;
                  const schedIso = toLocalISODate(parseLocalDate(getEffectiveSessionDate(s)));
                  const isOverdue = !isDone && !isJustified && schedIso < todayISO;

                  const attendeeIds = Array.isArray(s.attendees) && s.attendees.length > 0
                    ? s.attendees
                    : (athletes || []).map(a => a.id);
                  const teamDoneCount = attendeeIds.filter(id => comps[id]?.completed).length;

                  const schedStr = parseLocalDate(getEffectiveSessionDate(s)).toLocaleDateString('es-ES', {
                    day: '2-digit',
                    month: 'short',
                    year: 'numeric'
                  });
                  const doneStr = compEntry?.completedDate
                    ? parseLocalDate(compEntry.completedDate).toLocaleDateString('es-ES', {
                        day: '2-digit',
                        month: 'short'
                      })
                    : '';

                  return (
                    <div
                      key={s.id}
                      className={`px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3 transition-colors ${
                        isNext
                          ? 'bg-amber-500/5'
                          : isDone
                            ? 'bg-emerald-950/10'
                            : isJustified
                              ? 'bg-sky-950/15'
                              : 'hover:bg-slate-800/40'
                      }`}
                    >
                      <div className="flex items-start sm:items-center gap-3 min-w-0 flex-1">
                        <button
                          type="button"
                          disabled={checklistBusyId === s.id}
                          onClick={() => handleQuickChecklistToggle(s)}
                          className={`mt-0.5 sm:mt-0 shrink-0 transition-transform active:scale-90 ${
                            isDone ? 'text-emerald-400' : isJustified ? 'text-sky-400' : isNext ? 'text-amber-400' : 'text-slate-600 hover:text-slate-300'
                          }`}
                          title={checklistAthlete ? (isDone ? 'Desmarcar sesión' : 'Marcar sesión cumplida hoy') : 'Ver cumplimiento del equipo'}
                        >
                          {isDone ? <CheckCircle2 className="w-5 h-5" /> : isJustified ? <ShieldAlert className="w-5 h-5" /> : <Circle className="w-5 h-5" />}
                        </button>

                        <span className={`shrink-0 px-2 py-0.5 rounded-md font-mono text-[11px] font-black ${
                          isDone
                            ? 'bg-emerald-500/15 text-emerald-300'
                            : isNext
                              ? 'bg-amber-500 text-slate-950'
                              : 'bg-slate-800 text-slate-400'
                        }`}>
                          #{seqNum}
                        </span>

                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <button
                              type="button"
                              onClick={() => setExecutionSessionId(s.id)}
                              className={`text-left text-xs sm:text-sm font-extrabold truncate hover:text-amber-300 transition-colors ${
                                isDone ? 'text-slate-300 line-through decoration-emerald-500/60' : 'text-white'
                              }`}
                            >
                              {s.title || 'Sesión de Equipo'}
                            </button>

                            {isNext && (
                              <span className="px-2 py-0.5 rounded-full bg-amber-500/20 border border-amber-400/50 text-[10px] font-black text-amber-300">
                                Siguiente
                              </span>
                            )}
                            {isJustified && (
                              <span className="px-2 py-0.5 rounded-full bg-sky-500/15 border border-sky-400/40 text-[10px] font-bold text-sky-300">
                                Justificada{compEntry?.justifyReason ? `: ${compEntry.justifyReason}` : ''}
                              </span>
                            )}
                            {isOverdue && !isNext && (
                              <span className="px-2 py-0.5 rounded-full bg-red-500/15 border border-red-500/40 text-[10px] font-bold text-red-300">
                                Atrasada
                              </span>
                            )}
                          </div>

                          <div className="flex flex-wrap items-center gap-2 text-[11px] text-slate-400 mt-0.5">
                            <span>Programada: {schedStr}</span>
                            <span>•</span>
                            <span>{s.blocks?.length || 0} bloques</span>
                            {checklistAthlete ? (
                              isDone && doneStr ? (
                                <>
                                  <span>•</span>
                                  <span className="text-emerald-300 font-semibold">Hecha el {doneStr}</span>
                                </>
                              ) : null
                            ) : (
                              <>
                                <span>•</span>
                                <span className="text-sky-300 font-semibold">
                                  Equipo: {teamDoneCount}/{attendeeIds.length}
                                </span>
                              </>
                            )}
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center gap-1.5 shrink-0 pl-8 sm:pl-0">
                        <button
                          type="button"
                          onClick={() => setExecutionSessionId(s.id)}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-[11px] font-extrabold transition-all active:scale-95"
                        >
                          <ClipboardCheck className="w-3.5 h-3.5 shrink-0" />
                          <span>Kilos</span>
                        </button>
                        {isStaffInActiveGym && (
                          <button
                            type="button"
                            onClick={() => setEditingSession(s)}
                            className="p-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-amber-400 transition-colors"
                            title="Editar sesión"
                          >
                            <Edit3 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
              {visibleSessions.map(renderSessionCard)}
            </div>
          )}
        </>
      )}

      <PRShareCardModal
        isOpen={!!sharePRData}
        onClose={() => setSharePRData(null)}
        prData={sharePRData}
      />

      {liveExecutionSession && (
        <Suspense fallback={null}>
          <SessionExecutionModal
            session={liveExecutionSession}
            isOpen={!!liveExecutionSession}
            onClose={() => setExecutionSessionId(null)}
          />
        </Suspense>
      )}

      {showImportModal && (
        <Suspense fallback={null}>
          <PlanImportModal
            isOpen={showImportModal}
            onClose={() => setShowImportModal(false)}
            defaultImportMode="sessions"
            onImported={({ startDate }) => {
              if (startDate) {
                const d = parseLocalDate(startDate);
                setCalendarMonth({ year: d.getFullYear(), month: d.getMonth() });
              }
              setSelectedDateISO(null);
              setSessionSortOrder('asc');
            }}
          />
        </Suspense>
      )}
    </div>
  );
};
