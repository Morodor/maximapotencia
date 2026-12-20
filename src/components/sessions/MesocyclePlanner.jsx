import React, { useMemo, useState, useEffect } from 'react';
import { useApp } from '../../context/AppContext';
import { isSameExercise } from '../../utils/vbtAnalysis';
import { roundToPlate } from '../../utils/sportsScienceEngine';
import { parseLocalDate, toLocalISODate } from '../../utils/dateUtils';
import { sendPlanNotificationEmail, extractAthleteEmails } from '../../utils/emailNotifier';
import { ExerciseSearchSelect } from '../common/ExerciseSearchSelect';
import { PlanImportModal } from './PlanImportModal';
import {
  Layers,
  Plus,
  Trash2,
  Users,
  UserCheck,
  Building2,
  Calendar,
  CalendarPlus,
  AlertTriangle,
  CheckCircle2,
  Circle,
  Sparkles,
  X,
  ClipboardCheck,
  FileUp,
  BatteryCharging,
  Copy,
  Mail
} from 'lucide-react';

const DEFAULT_MD_RAMP = [
  { reps: '3', mode: 'pct', value: '50', phase: 'warmup' },
  { reps: '2', mode: 'pct', value: '65', phase: 'warmup' },
  { reps: '1', mode: 'pct', value: '75', phase: 'warmup' },
  { reps: '1', mode: 'pct', value: '85', phase: 'warmup' },
  { reps: '1', mode: 'pct', value: '90', phase: 'warmup' },
  { reps: '1', mode: 'pct', value: '95', phase: 'warmup' },
  { reps: '1', mode: 'pct', value: '100', phase: 'md' },
  { reps: '2', mode: 'pct', value: '90', phase: 'backoff' },
  { reps: '2', mode: 'pct', value: '90', phase: 'backoff' }
];

const isDailyMaxMesoItem = (meso, it) => {
  const mesoIsBulgarian = /b[uú]lgaro|m[aá]ximo\s+diario/i.test(`${meso?.name || ''} ${meso?.notes || ''}`);
  const itemMentionsMD = /m[aá]ximo\s+diario|\bMD\b|b[uú]lgaro/i.test(`${it?.notes || ''} ${it?.reps || ''}`);
  return Boolean(itemMentionsMD || (mesoIsBulgarian && Number(it?.pct1rm) >= 85));
};

const WEEKDAY_PILLS = [
  { day: 1, label: 'Lun' },
  { day: 2, label: 'Mar' },
  { day: 3, label: 'Mié' },
  { day: 4, label: 'Jue' },
  { day: 5, label: 'Vie' },
  { day: 6, label: 'Sáb' },
  { day: 0, label: 'Dom' }
];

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

const getMesoCompletionKey = (athleteId, week, dayLabel) => {
  const cleanDay = String(dayLabel || '').trim().replace(/[./#[\]$]/g, '_');
  return `${athleteId}__w${Number(week) || 1}__${cleanDay}`;
};

const formatShortDate = (iso) => {
  if (!iso) return '';
  try {
    return parseLocalDate(iso).toLocaleDateString('es-ES', { day: '2-digit', month: '2-digit' });
  } catch {
    return iso;
  }
};

export const MesocyclePlanner = () => {
  const {
    athletes,
    groups,
    rmRecords,
    exercises,
    mesocycles,
    sessions,
    addMesocycle,
    updateMesocycle,
    deleteMesocycle,
    cloneMesocycleToGym,
    toggleMesocycleDayCompletion,
    toggleSessionCompletion,
    addSession,
    showNotification,
    allowedGyms = [],
    activeGymId,
    linkedAthlete,
    currentUser,
    isSuperAdmin,
    canInviteInActiveGym,
    isFreeSoloPlan
  } = useApp();

  const isStaffInActiveGym = Boolean(isSuperAdmin || canInviteInActiveGym || isFreeSoloPlan);

  const [showCreator, setShowCreator] = useState(false);
  const [showImportModal, setShowImportModal] = useState(false);
  const [selectedMesoId, setSelectedMesoId] = useState('');
  const [previewAthleteId, setPreviewAthleteId] = useState('');
  const [selectedWeek, setSelectedWeek] = useState(1);
  const [busyKey, setBusyKey] = useState(null);
  const [showCloneBar, setShowCloneBar] = useState(false);
  const [cloneTargetGymId, setCloneTargetGymId] = useState('');
  const [cloneStartDate, setCloneStartDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [cloneFreeDates, setCloneFreeDates] = useState(false);
  const [cloneNotifyEmail, setCloneNotifyEmail] = useState(true);
  const [cloning, setCloning] = useState(false);

  const [showPublishBar, setShowPublishBar] = useState(false);
  const [publishStartDate, setPublishStartDate] = useState(() => toLocalISODate(new Date()));
  const [publishWeekdays, setPublishWeekdays] = useState([1, 4]); // Lun y Jue por defecto
  const [publishForSelfOnly, setPublishForSelfOnly] = useState(false);
  const [publishingSessions, setPublishingSessions] = useState(false);
  const [sendingEmail, setSendingEmail] = useState(false);

  const activeGymName = useMemo(
    () => (allowedGyms || []).find(g => g.id === activeGymId)?.name || 'Máxima Potencia',
    [allowedGyms, activeGymId]
  );

  const otherGyms = useMemo(
    () => (allowedGyms || []).filter(g => g.id !== activeGymId),
    [allowedGyms, activeGymId]
  );

  // Formulario nuevo mesociclo
  const [name, setName] = useState('');
  const [phase, setPhase] = useState('potencia_vbt');
  const [weeks, setWeeks] = useState(4);
  const [includeDeloadWeek, setIncludeDeloadWeek] = useState(true);
  const [targetScope, setTargetScope] = useState('all'); // 'all' | 'group' | 'athletes'
  const [groupId, setGroupId] = useState('');
  const [selectedAthleteIds, setSelectedAthleteIds] = useState([]);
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

  // Determinar atletas asignados a un mesociclo dado
  const getAssignedAthletesForMeso = (meso) => {
    if (!meso) return athletes || [];
    const scope = meso.targetScope || (
      Array.isArray(meso.athleteIds) && meso.athleteIds.length > 0
        ? 'athletes'
        : meso.groupId
          ? 'group'
          : 'all'
    );
    if (scope === 'athletes' && Array.isArray(meso.athleteIds) && meso.athleteIds.length > 0) {
      return (athletes || []).filter(a => meso.athleteIds.includes(a.id));
    }
    if (scope === 'group' && meso.groupId) {
      const grp = (groups || []).find(g => g.id === meso.groupId);
      return (athletes || []).filter(a =>
        (a.groupIds || []).includes(meso.groupId) ||
        (grp?.athleteIds || []).includes(a.id)
      );
    }
    return athletes || [];
  };

  // Mesociclos visibles según rol, ordenados cronológicamente (startDate asc) y por número natural (Mesociclo 1, 2, 3...)
  const visibleMesocycles = useMemo(() => {
    const list = mesocycles || [];
    const filtered = (isStaffInActiveGym || !linkedAthlete)
      ? list
      : list.filter(m => {
          const assigned = getAssignedAthletesForMeso(m);
          return assigned.some(a => a.id === linkedAthlete.id);
        });

    const extractStartWeek = (nameStr = '') => {
      const m = String(nameStr || '').match(/semanas?\s*(\d+)/i);
      return m ? parseInt(m[1], 10) : null;
    };

    return [...filtered].sort((a, b) => {
      const dateA = String(a.startDate || '');
      const dateB = String(b.startDate || '');
      if (dateA && dateB && dateA !== dateB) {
        return dateA.localeCompare(dateB);
      }
      const ordA = typeof a.orderIndex === 'number' ? a.orderIndex : null;
      const ordB = typeof b.orderIndex === 'number' ? b.orderIndex : null;
      if (ordA !== null && ordB !== null && ordA !== ordB) {
        return ordA - ordB;
      }
      const wkA = extractStartWeek(a.name);
      const wkB = extractStartWeek(b.name);
      if (wkA !== null && wkB !== null && wkA !== wkB) {
        return wkA - wkB;
      }
      return String(a.name || '').localeCompare(String(b.name || ''), 'es', { numeric: true, sensitivity: 'base' });
    });
  }, [mesocycles, isStaffInActiveGym, linkedAthlete, athletes, groups]);

  const activeMeso = useMemo(
    () => visibleMesocycles.find(m => m.id === selectedMesoId) || visibleMesocycles[0] || null,
    [visibleMesocycles, selectedMesoId]
  );

  // Reiniciar semana a 1 si cambia de mesociclo o excede el número total de semanas (incluyendo descarga)
  useEffect(() => {
    if (!activeMeso) return;
    if (selectedWeek === 'all') return;
    const maxW = (Number(activeMeso.weeks) || 4) + (activeMeso.includeDeloadWeek ? 1 : 0);
    if (selectedWeek > maxW) {
      setSelectedWeek(1);
    }
  }, [activeMeso?.id, activeMeso?.weeks, activeMeso?.includeDeloadWeek]);

  const mesoAthletes = useMemo(
    () => getAssignedAthletesForMeso(activeMeso),
    [activeMeso, athletes, groups]
  );

  const mesoEmailCount = useMemo(
    () => extractAthleteEmails(mesoAthletes).length,
    [mesoAthletes]
  );

  const athleteHasScheduledActiveMeso = useMemo(() => {
    if (!activeMeso || !linkedAthlete) return true;
    return (sessions || []).some(
      s =>
        s.sourceMesocycleId === activeMeso.id &&
        Array.isArray(s.attendees) &&
        s.attendees.includes(linkedAthlete.id)
    );
  }, [activeMeso, linkedAthlete, sessions]);

  const handleNotifyMesoByEmail = async () => {
    if (!activeMeso || mesoEmailCount === 0) {
      showNotification?.('No hay atletas con correo registrado en este mesociclo.', true);
      return;
    }
    setSendingEmail(true);
    try {
      const res = await sendPlanNotificationEmail({
        athletes: mesoAthletes,
        planTitle: activeMeso.name,
        planDetails: `${activeMeso.weeks} semanas${activeMeso.includeDeloadWeek ? ' + semana de descarga' : ''} · ${allGroupedDays.length} sesiones/días`,
        gymName: activeGymName,
        coachName: currentUser?.displayName || currentUser?.email || '',
        selfScheduleByAthlete: Boolean(activeMeso.selfScheduleByAthlete || !activeMeso.startDate),
        startDate: activeMeso.startDate || ''
      });
      if (res.ok && res.count > 0) {
        showNotification?.(`Correo enviado a ${res.count} atleta(s) con el plan "${activeMeso.name}".`);
      } else {
        showNotification?.('No se pudo enviar el correo. Verifica la conexión.', true);
      }
    } finally {
      setSendingEmail(false);
    }
  };

  const activeAthlete = useMemo(() => {
    if (!isStaffInActiveGym && linkedAthlete) return linkedAthlete;
    return mesoAthletes.find(a => a.id === previewAthleteId) || mesoAthletes[0] || null;
  }, [isStaffInActiveGym, linkedAthlete, mesoAthletes, previewAthleteId]);

  // Agrupar ítems por día manteniendo orden de aparición y asignando su semana correspondiente
  const allGroupedDays = useMemo(() => {
    if (!activeMeso || !Array.isArray(activeMeso.items)) return [];
    const map = new Map();
    activeMeso.items.forEach((it, idx) => {
      const dayLabel = (it.day || 'Día 1').trim();
      if (!map.has(dayLabel)) map.set(dayLabel, []);
      map.get(dayLabel).push({ ...it, _idx: idx });
    });
    const list = Array.from(map.entries()).map(([day, rows]) => ({ day, rows }));
    const wCount = Math.max(1, Number(activeMeso.weeks) || 4);
    const hasExplicitWeeks = list.some(g => g.rows.some(r => Number(r.week) > 0));
    const isMultiWeekExpanded = !hasExplicitWeeks && wCount > 1 && list.length > wCount;
    const perWeek = isMultiWeekExpanded ? Math.ceil(list.length / wCount) : 0;

    return list.map((g, idx) => {
      const explicitW = Number(g.rows.find(r => Number(r.week) > 0)?.week) || 0;
      const assignedWeek = explicitW > 0
        ? explicitW
        : isMultiWeekExpanded
          ? Math.min(wCount, Math.floor(idx / perWeek) + 1)
          : null; // null = plantilla que se repite en cada semana
      return { ...g, assignedWeek };
    });
  }, [activeMeso]);

  const workWeeksCount = Math.max(1, Number(activeMeso?.weeks) || 4);
  const deloadWeekNum = workWeeksCount + 1;

  // Días visibles según la semana marcada (o todos si se elige "Todas las sesiones")
  const groupedDays = useMemo(() => {
    if (selectedWeek === 'all') return allGroupedDays;
    if (activeMeso?.includeDeloadWeek && selectedWeek === deloadWeekNum) {
      // Si el mesociclo trae ejercicios explícitos de semana de descarga (ej. Semana 5 del PDF), mostrarlos tal cual
      const explicitDeloadDays = allGroupedDays.filter(g => g.assignedWeek === deloadWeekNum);
      if (explicitDeloadDays.length > 0) return explicitDeloadDays;
      // Si no, mostrar la plantilla base o los últimos días del mesociclo con -50% de series
      const hasPerWeek = allGroupedDays.some(g => g.assignedWeek !== null);
      if (!hasPerWeek) return allGroupedDays;
      const lastWeekDays = allGroupedDays.filter(g => g.assignedWeek === workWeeksCount);
      return lastWeekDays.length > 0 ? lastWeekDays : allGroupedDays.slice(-2);
    }
    const matching = allGroupedDays.filter(g => g.assignedWeek === null || g.assignedWeek === selectedWeek);
    return matching.length > 0 ? matching : allGroupedDays;
  }, [allGroupedDays, selectedWeek, activeMeso?.includeDeloadWeek, workWeeksCount, deloadWeekNum]);

  const getAthleteBest1RM = (athleteId, exerciseName) => {
    if (!athleteId || !exerciseName) return 0;
    const matches = (rmRecords || []).filter(
      r => r.userId === athleteId && isSameExercise(r.exercise, exerciseName)
    );
    return matches.reduce((max, r) => Math.max(max, Number(r.weight) || 0), 0);
  };

  const toggleAthleteSelection = (id) => {
    setSelectedAthleteIds(prev =>
      prev.includes(id) ? prev.filter(x => x !== id) : [...prev, id]
    );
  };

  const handleAddRow = () => {
    if (!newRow.exercise) return;
    setItems(prev => [...prev, { ...newRow, sets: Number(newRow.sets) || 3, pct1rm: Number(newRow.pct1rm) || 0 }]);
  };

  const handleCreateMeso = async (e) => {
    e.preventDefault();
    if (!name.trim() || items.length === 0) return;

    let scopeLabel = 'Toda la sede';
    let finalGroupId = '';
    let finalAthleteIds = [];

    if (targetScope === 'group' && groupId) {
      finalGroupId = groupId;
      scopeLabel = groups.find(g => g.id === groupId)?.name || 'Cuadrilla';
    } else if (targetScope === 'athletes') {
      if (selectedAthleteIds.length === 0) return;
      finalAthleteIds = selectedAthleteIds;
      if (selectedAthleteIds.length === 1) {
        scopeLabel = athletes.find(a => a.id === selectedAthleteIds[0])?.name || '1 atleta';
      } else {
        scopeLabel = `${selectedAthleteIds.length} atletas`;
      }
    }

    const ok = await addMesocycle({
      name: name.trim(),
      phase,
      weeks: Number(weeks) || 4,
      includeDeloadWeek: Boolean(includeDeloadWeek),
      deloadVolumePct: 50,
      targetScope: finalAthleteIds.length > 0 ? 'athletes' : finalGroupId ? 'group' : 'all',
      groupId: finalGroupId,
      athleteIds: finalAthleteIds,
      groupName: scopeLabel,
      startDate,
      items
    });
    if (ok) {
      setName('');
      setSelectedAthleteIds([]);
      setGroupId('');
      setTargetScope('all');
      setShowCreator(false);
    }
  };

  const handleToggleDay = async (athleteId, dayLabel, nextState, weekOverride = null, rowsOverride = null) => {
    if (!activeMeso || !athleteId) return;
    const effWeek = weekOverride || (selectedWeek === 'all' ? 1 : selectedWeek);
    const key = getMesoCompletionKey(athleteId, effWeek, dayLabel);
    setBusyKey(key);
    try {
      await toggleMesocycleDayCompletion(activeMeso.id, athleteId, effWeek, dayLabel, nextState);

      const todayISO = toLocalISODate(new Date());
      const shortMeso = String(activeMeso.name || 'Mesociclo').split(':')[0].trim();

      // Buscar si ya existe esta sesión en el calendario para este atleta
      const existingSession = (sessions || []).find(s => {
        const hasAth = Array.isArray(s.attendees) && s.attendees.includes(athleteId);
        if (!hasAth) return false;
        if (s.sourceMesocycleId === activeMeso.id) {
          if (s.sourceMesoDay && s.sourceMesoDay === dayLabel) {
            if (!s.sourceMesoWeek || Number(s.sourceMesoWeek) === Number(effWeek)) return true;
          }
          if (String(s.title || '').includes(dayLabel)) return true;
        }
        return String(s.title || '') === `${shortMeso} — ${dayLabel}`;
      });

      if (existingSession && typeof toggleSessionCompletion === 'function') {
        const allBlkIds = (existingSession.blocks || []).map(b => b.id);
        await toggleSessionCompletion(existingSession.id, athleteId, {
          status: nextState ? 'completed' : 'pending',
          completed: nextState,
          completedDate: nextState ? todayISO : '',
          completedBlocks: nextState ? allBlkIds : []
        });
      } else if (nextState && typeof addSession === 'function') {
        // Si aún no existía en el calendario, crearla inmediatamente en la fecha de hoy ya marcada como cumplida
        const dayRows = Array.isArray(rowsOverride) && rowsOverride.length > 0
          ? rowsOverride
          : (allGroupedDays.find(g => g.day === dayLabel && (g.assignedWeek === null || g.assignedWeek === effWeek))?.rows ||
             allGroupedDays.find(g => g.day === dayLabel)?.rows || []);

        const isDeloadAuto = Boolean(activeMeso.includeDeloadWeek && effWeek === deloadWeekNum);
        const blocks = dayRows.map((it, idx) => {
          const baseSets = Number(it.sets) || 3;
          const applyHalf = isDeloadAuto && !it.isDeloadItem;
          const effSets = applyHalf ? Math.max(1, Math.round(baseSets * 0.5)) : baseSets;
          return {
            id: `blk_${Date.now()}_${idx}_${Math.random().toString(36).slice(2, 6)}`,
            supersetTag: it.supersetTag || '',
            exercises: [it.exercise],
            sets: effSets,
            reps: String(it.reps || '5'),
            percentage: Number(it.pct1rm) > 0 ? String(it.pct1rm) : '',
            fixedWeightKg: it.fixedWeightKg ? String(it.fixedWeightKg) : '',
            velocityTarget: it.vbtTarget ? String(it.vbtTarget).replace(/[^0-9.,–\-><]/g, '').trim() : '',
            notes: [
              applyHalf ? 'Descarga -50% series' : '',
              it.vbtTarget ? `VBT: ${it.vbtTarget}` : '',
              it.notes
            ].filter(Boolean).join(' · '),
            setScheme: 'uniform',
            setDetails: []
          };
        });

        await addSession({
          title: `${shortMeso} — ${dayLabel}`,
          date: todayISO,
          attendees: [athleteId],
          blocks,
          sourceMesocycleId: activeMeso.id,
          sourceMesoWeek: effWeek,
          sourceMesoDay: dayLabel,
          selfScheduledBy: athleteId,
          completions: {
            [athleteId]: {
              status: 'completed',
              completed: true,
              justified: false,
              justifyReason: '',
              completedDate: todayISO,
              completedAt: new Date().toISOString(),
              completedBlocks: blocks.map(b => b.id),
              sRpe: null,
              notes: '',
              updatedBy: currentUser?.email || 'athlete'
            }
          },
          notes: activeMeso.notes || `Registrado desde ${activeMeso.name}`
        });
      }
    } finally {
      setBusyKey(null);
    }
  };

  const completionsMap = (activeMeso?.completions && typeof activeMeso.completions === 'object')
    ? activeMeso.completions
    : {};

  const workWeeks = Math.max(1, Number(activeMeso?.weeks) || 4);
  const hasDeloadWeek = Boolean(activeMeso?.includeDeloadWeek);
  const deloadWeekNumber = workWeeks + 1;
  const totalWeeks = hasDeloadWeek ? workWeeks + 1 : workWeeks;
  const isDeloadWeek = hasDeloadWeek && selectedWeek === deloadWeekNumber;

  const handleToggleDeloadOnActive = async () => {
    if (!activeMeso || !updateMesocycle) return;
    const nextVal = !hasDeloadWeek;
    await updateMesocycle(activeMeso.id, {
      includeDeloadWeek: nextVal,
      deloadVolumePct: 50
    });
    if (!nextVal && selectedWeek > workWeeks) {
      setSelectedWeek(workWeeks);
    }
  };

  // Plan de sesiones listas para enviar/regenerar al calendario desde el mesociclo activo
  const sessionsToPublishPlan = useMemo(() => {
    if (!activeMeso || allGroupedDays.length === 0) return [];
    const hasPerWeek = allGroupedDays.some(g => g.assignedWeek !== null);
    const plan = [];
    if (hasPerWeek) {
      const hasExplicitDeload = allGroupedDays.some(g => g.assignedWeek === deloadWeekNumber);
      allGroupedDays.forEach(g => {
        const isExplicitDeloadDay = g.assignedWeek === deloadWeekNumber;
        plan.push({
          label: isExplicitDeloadDay ? `Sem ${deloadWeekNumber} (Descarga) — ${g.day}` : g.day,
          rows: g.rows,
          isDeload: false // si ya viene explícito del plan, conservar sus series exactas
        });
      });
      if (hasDeloadWeek && !hasExplicitDeload) {
        const lastWeekDays = allGroupedDays.filter(g => g.assignedWeek === workWeeks);
        const deloadBase = lastWeekDays.length > 0 ? lastWeekDays : allGroupedDays.slice(-2);
        deloadBase.forEach(g => {
          plan.push({ label: `Sem ${deloadWeekNumber} (Descarga) — ${g.day}`, rows: g.rows, isDeload: true });
        });
      }
    } else {
      for (let w = 1; w <= workWeeks; w++) {
        allGroupedDays.forEach(g => {
          plan.push({ label: `Sem ${w} — ${g.day}`, rows: g.rows, isDeload: false });
        });
      }
      if (hasDeloadWeek) {
        allGroupedDays.forEach(g => {
          plan.push({ label: `Sem ${deloadWeekNumber} (Descarga) — ${g.day}`, rows: g.rows, isDeload: true });
        });
      }
    }
    return plan;
  }, [activeMeso, allGroupedDays, hasDeloadWeek, workWeeks, deloadWeekNumber]);

  const togglePublishWeekday = (dayNum) => {
    setPublishWeekdays(prev => {
      if (prev.includes(dayNum)) {
        return prev.length > 1 ? prev.filter(d => d !== dayNum) : prev;
      }
      return [...prev, dayNum];
    });
  };

  const handlePublishMesoToSessions = async () => {
    if (!activeMeso || sessionsToPublishPlan.length === 0 || typeof addSession !== 'function') return;
    setPublishingSessions(true);
    try {
      const allowedDaysSet = new Set(publishWeekdays.length > 0 ? publishWeekdays : [1, 4]);
      const cursorDate = parseLocalDate(publishStartDate || activeMeso.startDate || toLocalISODate(new Date()));
      const getNextScheduledDateISO = () => {
        for (let guard = 0; guard < 14; guard++) {
          if (allowedDaysSet.has(cursorDate.getDay())) {
            const iso = toLocalISODate(cursorDate);
            cursorDate.setDate(cursorDate.getDate() + 1);
            return iso;
          }
          cursorDate.setDate(cursorDate.getDate() + 1);
        }
        const iso = toLocalISODate(cursorDate);
        cursorDate.setDate(cursorDate.getDate() + 1);
        return iso;
      };

      const isPersonalSchedule = (!isStaffInActiveGym && Boolean(linkedAthlete)) || (publishForSelfOnly && Boolean(linkedAthlete));
      const attendeeIds = isPersonalSchedule
        ? [linkedAthlete.id]
        : mesoAthletes.map(a => a.id);
      const shortMeso = String(activeMeso.name || 'Mesociclo').split(':')[0].trim();
      let created = 0;

      for (const entry of sessionsToPublishPlan) {
        const scheduledDate = getNextScheduledDateISO();
        const blocks = (entry.rows || []).map((it, idx) => {
          const baseSets = Number(it.sets) || 3;
          const effSets = entry.isDeload ? Math.max(1, Math.round(baseSets * 0.5)) : baseSets;
          const isMD = !entry.isDeload && isDailyMaxMesoItem(activeMeso, it);
          return {
            id: `blk_${Date.now()}_${idx}_${Math.random().toString(36).slice(2, 6)}`,
            supersetTag: it.supersetTag || '',
            exercises: [it.exercise],
            sets: isMD ? String(DEFAULT_MD_RAMP.length) : effSets,
            reps: isMD ? DEFAULT_MD_RAMP.map(s => s.reps).join('-') : String(it.reps || '5'),
            percentage: isMD ? '100' : (Number(it.pct1rm) > 0 ? String(it.pct1rm) : ''),
            fixedWeightKg: it.fixedWeightKg ? String(it.fixedWeightKg) : '',
            velocityTarget: it.vbtTarget ? String(it.vbtTarget).replace(/[^0-9.,–\-><]/g, '').trim() : '',
            notes: [
              isMD ? 'Protocolo Máximo Diario (MD): Aprox 50%/3 → 65%/2 → 75%/1 → 85%/1 → 90%/1 → 95%/1 → 100%/1 (o Nuevo PR). Luego 2×2 al 90% MD.' : '',
              entry.isDeload ? 'Descarga -50% series' : '',
              it.vbtTarget ? `VBT: ${it.vbtTarget}` : '',
              it.notes
            ].filter(Boolean).join(' · '),
            setScheme: isMD ? 'variable' : 'uniform',
            setDetails: isMD ? DEFAULT_MD_RAMP.map(s => ({ ...s })) : [],
            isDailyMax: isMD
          };
        });

        const ok = await addSession({
          title: `${shortMeso} — ${entry.label}`,
          date: scheduledDate,
          attendees: attendeeIds,
          blocks,
          sourceMesocycleId: activeMeso.id,
          sourceMesoDay: entry.dayKey || entry.label,
          ...(entry.weekNum ? { sourceMesoWeek: entry.weekNum } : {}),
          ...(isPersonalSchedule ? { selfScheduledBy: linkedAthlete.id } : {}),
          notes: activeMeso.notes || `Generado desde ${activeMeso.name}`
        });
        if (ok) created += 1;
      }

      showNotification?.(
        isPersonalSchedule
          ? `${created} sesión(es) agendadas en tu calendario personal.`
          : `${created} sesión(es) generadas y enviadas a Sesiones Diarias.`
      );
      setShowPublishBar(false);
    } catch (err) {
      console.error('Error generando sesiones desde mesociclo:', err);
      showNotification?.('Error al generar sesiones desde el mesociclo.', true);
    } finally {
      setPublishingSessions(false);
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
            {isStaffInActiveGym
              ? 'Asigna bloques de 4–8 semanas a toda la sede, una cuadrilla o atletas específicos. Cada jugador ve sus kilos exactos según su 1RM y marca sus días cumplidos.'
              : 'Consulta tus bloques asignados con kilos auto-calculados según tu 1RM vigente y marca cada día completado.'}
          </p>
        </div>
        {isStaffInActiveGym && (
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setShowImportModal(true)}
              className="inline-flex items-center justify-center gap-2 px-3.5 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-amber-300 font-bold text-xs shrink-0"
              title="Importar sesiones o mesociclos desde Excel, CSV, PDF o texto"
            >
              <FileUp className="w-4 h-4" />
              <span>Importar Sesiones</span>
            </button>
            <button
              type="button"
              onClick={() => setShowCreator(!showCreator)}
              className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-black text-xs shrink-0"
            >
              {showCreator ? <X className="w-4 h-4" /> : <Plus className="w-4 h-4" />}
              <span>{showCreator ? 'Cerrar Editor' : 'Nuevo Mesociclo'}</span>
            </button>
          </div>
        )}
      </div>

      {/* Editor de Nuevo Mesociclo (Solo Staff) */}
      {showCreator && isStaffInActiveGym && (
        <form onSubmit={handleCreateMeso} className="bg-slate-900 border border-amber-500/40 rounded-2xl p-5 space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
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
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block text-[10px] font-bold text-slate-400 uppercase mb-1">Semanas</label>
                <input
                  type="number"
                  min="1"
                  max="12"
                  value={weeks}
                  onChange={e => setWeeks(Number(e.target.value))}
                  className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-xs text-white"
                />
              </div>
              <div>
                <label className="block text-[10px] font-bold text-slate-400 uppercase mb-1">Inicio</label>
                <input
                  type="date"
                  value={startDate}
                  onChange={e => setStartDate(e.target.value)}
                  className="w-full bg-slate-950 border border-slate-700 rounded-xl px-2 py-2 text-xs text-white"
                />
              </div>
            </div>
          </div>

          <label className="flex items-center gap-2.5 p-3 rounded-xl bg-emerald-950/20 border border-emerald-500/30 cursor-pointer">
            <input
              type="checkbox"
              checked={includeDeloadWeek}
              onChange={e => setIncludeDeloadWeek(e.target.checked)}
              className="rounded border-emerald-500/60 bg-slate-900 text-emerald-500 focus:ring-emerald-500"
            />
            <BatteryCharging className="w-4 h-4 text-emerald-400 shrink-0" />
            <span className="text-xs font-bold text-emerald-200">
              Incluir Semana {(Number(weeks) || 4) + 1} de Descarga automática (-50% de series manteniendo intensidad)
            </span>
          </label>

          {/* Selector de Alcance de Asignación: Toda la sede | Cuadrilla | Atletas individuales */}
          <div className="bg-slate-950/70 border border-slate-800 rounded-xl p-3.5 space-y-3">
            <p className="text-[10px] font-black uppercase tracking-wider text-sky-400">
              ¿A quién se asigna este mesociclo?
            </p>
            <div className="grid grid-cols-3 gap-2">
              <button
                type="button"
                onClick={() => setTargetScope('all')}
                className={`flex items-center justify-center gap-1.5 py-2 px-2.5 rounded-xl border text-xs font-bold transition-all ${
                  targetScope === 'all'
                    ? 'bg-amber-500/20 border-amber-400 text-amber-300'
                    : 'bg-slate-900 border-slate-800 text-slate-400 hover:text-white'
                }`}
              >
                <Building2 className="w-3.5 h-3.5 shrink-0" />
                <span>Toda la sede</span>
              </button>
              <button
                type="button"
                onClick={() => setTargetScope('group')}
                className={`flex items-center justify-center gap-1.5 py-2 px-2.5 rounded-xl border text-xs font-bold transition-all ${
                  targetScope === 'group'
                    ? 'bg-amber-500/20 border-amber-400 text-amber-300'
                    : 'bg-slate-900 border-slate-800 text-slate-400 hover:text-white'
                }`}
              >
                <Users className="w-3.5 h-3.5 shrink-0" />
                <span>Cuadrilla</span>
              </button>
              <button
                type="button"
                onClick={() => setTargetScope('athletes')}
                className={`flex items-center justify-center gap-1.5 py-2 px-2.5 rounded-xl border text-xs font-bold transition-all ${
                  targetScope === 'athletes'
                    ? 'bg-amber-500/20 border-amber-400 text-amber-300'
                    : 'bg-slate-900 border-slate-800 text-slate-400 hover:text-white'
                }`}
              >
                <UserCheck className="w-3.5 h-3.5 shrink-0" />
                <span>Atletas ({selectedAthleteIds.length})</span>
              </button>
            </div>

            {targetScope === 'group' && (
              <select
                value={groupId}
                onChange={e => setGroupId(e.target.value)}
                required
                className="w-full bg-slate-900 border border-slate-700 rounded-xl px-3 py-2 text-xs text-white"
              >
                <option value="">Selecciona una cuadrilla...</option>
                {(groups || []).map(g => (
                  <option key={g.id} value={g.id}>{g.name}</option>
                ))}
              </select>
            )}

            {targetScope === 'athletes' && (
              <div className="space-y-2">
                {athletes.length === 0 ? (
                  <p className="text-xs text-slate-500">No hay atletas registrados en esta sede.</p>
                ) : (
                  <div className="flex flex-wrap gap-1.5 max-h-36 overflow-y-auto custom-scrollbar p-1">
                    {athletes.map(a => {
                      const active = selectedAthleteIds.includes(a.id);
                      return (
                        <button
                          key={a.id}
                          type="button"
                          onClick={() => toggleAthleteSelection(a.id)}
                          className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border text-xs font-bold transition-all ${
                            active
                              ? 'bg-emerald-500/20 border-emerald-400 text-emerald-300'
                              : 'bg-slate-900 border-slate-800 text-slate-400 hover:text-white'
                          }`}
                        >
                          {active ? <CheckCircle2 className="w-3.5 h-3.5 shrink-0" /> : <Circle className="w-3.5 h-3.5 shrink-0" />}
                          <span>{a.name}</span>
                        </button>
                      );
                    })}
                  </div>
                )}
                {selectedAthleteIds.length === 0 && (
                  <p className="text-[11px] text-amber-400">
                    Selecciona al menos un atleta para asignar este plan individual.
                  </p>
                )}
              </div>
            )}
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
            <button
              type="submit"
              disabled={targetScope === 'athletes' && selectedAthleteIds.length === 0}
              className="px-5 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 disabled:opacity-50 text-slate-950 text-xs font-black"
            >
              Guardar y Asignar Bloque
            </button>
          </div>
        </form>
      )}

      {/* Lista de Mesociclos + Vista Auto-Calculada por Atleta + Cumplimiento */}
      {visibleMesocycles.length === 0 ? (
        <div className="bg-slate-900 border border-slate-800 rounded-2xl p-10 text-center space-y-2">
          <Sparkles className="w-8 h-8 text-amber-400 mx-auto" />
          <p className="text-sm font-bold text-white">
            {isStaffInActiveGym ? 'Aún no hay mesociclos creados en esta sede' : 'Aún no tienes mesociclos asignados'}
          </p>
          <p className="text-xs text-slate-400">
            {isStaffInActiveGym
              ? 'Crea tu primer bloque de 4–8 semanas y asígnalo a toda la sede, una cuadrilla o atletas específicos.'
              : 'Cuando tu entrenador te asigne un bloque de entrenamiento, aparecerá aquí con tus kilos exactos.'}
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {/* Selector ordenado de Mesociclos en cuadrícula */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
            {visibleMesocycles.map((m, idx) => {
              const act = activeMeso?.id === m.id;
              return (
                <div
                  key={m.id}
                  onClick={() => setSelectedMesoId(m.id)}
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') setSelectedMesoId(m.id); }}
                  className={`group relative flex flex-col justify-between gap-2 p-3.5 rounded-2xl border text-left transition-all cursor-pointer ${
                    act
                      ? 'bg-amber-500/15 border-amber-400 ring-1 ring-amber-400/50 shadow-lg shadow-amber-950/20'
                      : 'bg-slate-900 hover:bg-slate-800/80 border-slate-800 hover:border-slate-700'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-start gap-2 min-w-0">
                      <span className={`shrink-0 w-6 h-6 rounded-lg flex items-center justify-center text-[11px] font-black font-mono ${
                        act ? 'bg-amber-500 text-slate-950' : 'bg-slate-800 text-slate-400'
                      }`}>
                        {idx + 1}
                      </span>
                      <span className={`text-xs font-extrabold leading-snug line-clamp-2 ${act ? 'text-amber-200' : 'text-white'}`}>
                        {m.name}
                      </span>
                    </div>
                    {isStaffInActiveGym && (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          if (window.confirm(`¿Eliminar mesociclo "${m.name}"?`)) deleteMesocycle(m.id);
                        }}
                        className="shrink-0 p-1 rounded-lg text-slate-500 hover:text-red-400 hover:bg-red-500/10 transition-colors"
                        title="Eliminar mesociclo"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5 pl-8">
                    <span className={`inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-md ${
                      act ? 'bg-amber-500/20 text-amber-300 border border-amber-400/30' : 'bg-slate-800 text-slate-400'
                    }`}>
                      <Calendar className="w-3 h-3 shrink-0" />
                      <span>{m.weeks} sem{m.includeDeloadWeek ? ` + S${(Number(m.weeks) || 4) + 1} Desc.` : ''}</span>
                    </span>
                    <span className="text-[10px] font-semibold px-2 py-0.5 rounded-md bg-slate-950/70 text-slate-300 border border-slate-800 truncate max-w-[140px]">
                      {m.groupName || 'Toda la sede'}
                    </span>
                    {m.startDate && (
                      <span className="text-[10px] font-mono text-slate-500 ml-auto">
                        {formatShortDate(m.startDate)}
                      </span>
                    )}
                  </div>
                </div>
              );
            })}
          </div>

          {activeMeso && (
            <div className="space-y-4">
              <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4 sm:p-5 space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-800">
                  <div>
                    <h4 className="text-sm font-black text-white">{activeMeso.name}</h4>
                    <p className="text-xs text-slate-400">
                      Destino: <strong className="text-amber-300">{activeMeso.groupName || 'Toda la sede'}</strong> ({mesoAthletes.length} atletas) · {activeMeso.weeks} semanas · {activeMeso.startDate ? `Inicio ${activeMeso.startDate}` : 'Fecha libre (cada atleta agenda)'}
                    </p>
                  </div>

                  {/* Selector de Atleta (Staff) o etiqueta fija (Atleta) */}
                  <div className="flex items-center gap-2">
                    <Users className="w-4 h-4 text-sky-400 shrink-0" />
                    {isStaffInActiveGym ? (
                      <select
                        value={activeAthlete?.id || ''}
                        onChange={e => setPreviewAthleteId(e.target.value)}
                        className="bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-xs font-bold text-white"
                      >
                        {mesoAthletes.map(a => (
                          <option key={a.id} value={a.id}>{a.name}</option>
                        ))}
                      </select>
                    ) : (
                      <span className="px-3 py-1.5 rounded-xl bg-slate-950 border border-slate-800 text-xs font-bold text-white">
                        {activeAthlete?.name || 'Mi Perfil'}
                      </span>
                    )}
                  </div>
                </div>

                {/* Selector de Semana (Todas las sesiones + Sem 1 .. Sem N + Semana de Descarga) */}
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => setSelectedWeek('all')}
                      className={`px-3 py-1.5 rounded-xl text-xs font-extrabold border transition-all ${
                        selectedWeek === 'all'
                          ? 'bg-amber-500 border-amber-400 text-slate-950 shadow'
                          : 'bg-slate-950 border-slate-800 text-slate-300 hover:text-white'
                      }`}
                    >
                      Todas las sesiones ({allGroupedDays.length})
                    </button>
                    {Array.from({ length: totalWeeks }, (_, i) => i + 1).map(w => {
                      const isDeloadBtn = hasDeloadWeek && w === deloadWeekNumber;
                      const isSel = selectedWeek === w;
                      return (
                        <button
                          key={w}
                          type="button"
                          onClick={() => setSelectedWeek(w)}
                          className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-extrabold border transition-all ${
                            isDeloadBtn
                              ? isSel
                                ? 'bg-emerald-600 border-emerald-400 text-white shadow'
                                : 'bg-emerald-950/30 border-emerald-500/40 text-emerald-300 hover:bg-emerald-900/40'
                              : isSel
                                ? 'bg-red-600 border-red-500 text-white shadow'
                                : 'bg-slate-950 border-slate-800 text-slate-400 hover:text-white'
                          }`}
                        >
                          {isDeloadBtn && <BatteryCharging className="w-3.5 h-3.5 shrink-0" />}
                          <span>
                            {isDeloadBtn
                              ? (activeMeso?.hasExplicitDeloadItems ? `Sem ${w} · Descarga` : `Sem ${w} · Descarga (-50%)`)
                              : `Semana ${w}`}
                          </span>
                        </button>
                      );
                    })}
                  </div>

                  {isStaffInActiveGym ? (
                    <div className="flex flex-wrap items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => {
                          setShowPublishBar(prev => {
                            const next = !prev;
                            if (next) {
                              setShowCloneBar(false);
                              setPublishStartDate(activeMeso.startDate || toLocalISODate(new Date()));
                            }
                            return next;
                          });
                        }}
                        className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl text-[11px] font-bold border transition-all ${
                          showPublishBar
                            ? 'bg-amber-500/20 border-amber-400 text-amber-200'
                            : 'bg-slate-950 border-slate-700 text-amber-300 hover:border-amber-400/60 hover:bg-amber-500/10'
                        }`}
                        title="Generar o volver a enviar las sesiones de este mesociclo al calendario diario"
                      >
                        <CalendarPlus className="w-3.5 h-3.5 shrink-0" />
                        <span>Enviar a Sesiones</span>
                      </button>
                      <button
                        type="button"
                        disabled={sendingEmail || mesoEmailCount === 0}
                        onClick={handleNotifyMesoByEmail}
                        className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl text-[11px] font-bold border transition-all bg-slate-950 border-slate-700 text-sky-300 hover:border-sky-400/60 hover:bg-sky-500/10 disabled:opacity-40"
                        title={
                          mesoEmailCount > 0
                            ? `Enviar correo a ${mesoEmailCount} atleta(s) asignados`
                            : 'Sin atletas con correo registrado en este mesociclo'
                        }
                      >
                        <Mail className="w-3.5 h-3.5 shrink-0" />
                        <span>{sendingEmail ? 'Enviando...' : `Avisar Correo (${mesoEmailCount})`}</span>
                      </button>
                      {otherGyms.length > 0 && (
                        <button
                          type="button"
                          onClick={() => {
                            setShowCloneBar(prev => {
                              const next = !prev;
                              if (next) {
                                setShowPublishBar(false);
                                setCloneFreeDates(Boolean(activeMeso?.selfScheduleByAthlete || !activeMeso?.startDate));
                                setCloneStartDate(activeMeso?.startDate || toLocalISODate(new Date()));
                              }
                              return next;
                            });
                            if (!cloneTargetGymId && otherGyms[0]) setCloneTargetGymId(otherGyms[0].id);
                          }}
                          className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl text-[11px] font-bold border transition-all ${
                            showCloneBar
                              ? 'bg-sky-500/20 border-sky-400 text-sky-200'
                              : 'bg-slate-950 border-slate-700 text-slate-300 hover:border-sky-500/50 hover:text-sky-300'
                          }`}
                          title="Clonar este mesociclo a otra sede cambiando solo la fecha de inicio"
                        >
                          <Copy className="w-3.5 h-3.5 shrink-0" />
                          <span>Clonar a otra sede</span>
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={handleToggleDeloadOnActive}
                        className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl text-[11px] font-bold border transition-all ${
                          hasDeloadWeek
                            ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-300 hover:bg-emerald-500/25'
                            : 'bg-slate-950 border-slate-700 text-slate-300 hover:border-emerald-500/50 hover:text-emerald-300'
                        }`}
                        title="Activar o desactivar semana extra de descarga al 50% de series"
                      >
                        <BatteryCharging className="w-3.5 h-3.5 shrink-0" />
                        <span>{hasDeloadWeek ? `Sem ${deloadWeekNumber} Descarga: ON` : `+ Añadir Sem ${deloadWeekNumber} Descarga`}</span>
                      </button>
                    </div>
                  ) : (
                    <div className="flex flex-wrap items-center gap-2">
                      {linkedAthlete && (
                        <button
                          type="button"
                          onClick={() => {
                            setShowPublishBar(prev => {
                              const next = !prev;
                              if (next) {
                                setPublishStartDate(toLocalISODate(new Date()));
                              }
                              return next;
                            });
                          }}
                          className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-[11px] font-extrabold border transition-all ${
                            showPublishBar
                              ? 'bg-amber-500 border-amber-400 text-slate-950 shadow'
                              : 'bg-amber-500/15 border-amber-500/40 text-amber-300 hover:bg-amber-500/25'
                          }`}
                          title="Agendar las sesiones de este mesociclo en tu calendario personal según tus propios días"
                        >
                          <CalendarPlus className="w-3.5 h-3.5 shrink-0" />
                          <span>Agendar en mi Calendario</span>
                        </button>
                      )}
                      <span className="text-[11px] text-slate-400">
                        Marca cada día al finalizar para registrar tu fecha real de cumplimiento.
                      </span>
                    </div>
                  )}
                </div>

                {/* Barra rápida para Enviar / Agendar Sesiones al Calendario Diario (Staff o Atleta Independiente) */}
                {showPublishBar && (isStaffInActiveGym || Boolean(linkedAthlete)) && (
                  <div className="p-3.5 rounded-xl bg-amber-950/25 border border-amber-500/40 space-y-2.5 text-xs">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-[11px] font-black text-amber-300 flex items-center gap-1.5">
                        <CalendarPlus className="w-4 h-4 shrink-0" />
                        <span>
                          {isStaffInActiveGym
                            ? 'Enviar sesiones de este mesociclo al calendario diario'
                            : 'Agendar este mesociclo en tu calendario personal'}
                        </span>
                      </span>
                      <button
                        type="button"
                        onClick={() => setShowPublishBar(false)}
                        className="p-1 text-slate-400 hover:text-white"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    </div>
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div className="flex flex-wrap items-center gap-2.5">
                        <div className="flex items-center gap-1.5">
                          <span className="text-[11px] text-slate-400 font-semibold">Inicio:</span>
                          <input
                            type="date"
                            value={publishStartDate}
                            onChange={e => setPublishStartDate(e.target.value)}
                            className="bg-slate-900 border border-slate-700 rounded-lg px-2 py-1 text-xs text-white"
                          />
                        </div>
                        <div className="flex flex-wrap items-center gap-1">
                          <span className="text-[11px] text-slate-400 font-semibold mr-1">Días:</span>
                          {WEEKDAY_PILLS.map(wp => {
                            const active = publishWeekdays.includes(wp.day);
                            return (
                              <button
                                key={wp.day}
                                type="button"
                                onClick={() => togglePublishWeekday(wp.day)}
                                className={`px-2 py-1 rounded-lg text-[11px] font-bold border transition-colors ${
                                  active
                                    ? 'bg-amber-500 border-amber-400 text-slate-950'
                                    : 'bg-slate-900 border-slate-700 text-slate-400 hover:text-white'
                                }`}
                              >
                                {wp.label}
                              </button>
                            );
                          })}
                        </div>
                        {isStaffInActiveGym && linkedAthlete && (
                          <label className="inline-flex items-center gap-1.5 text-[11px] text-slate-300 cursor-pointer bg-slate-900/80 border border-slate-700 rounded-lg px-2 py-1">
                            <input
                              type="checkbox"
                              checked={publishForSelfOnly}
                              onChange={e => setPublishForSelfOnly(e.target.checked)}
                              className="accent-amber-500"
                            />
                            <span>Solo para mí</span>
                          </label>
                        )}
                      </div>
                      <button
                        type="button"
                        disabled={publishingSessions || sessionsToPublishPlan.length === 0}
                        onClick={handlePublishMesoToSessions}
                        className="px-3.5 py-1.5 rounded-xl bg-amber-500 hover:bg-amber-400 disabled:opacity-50 text-slate-950 text-xs font-black shrink-0"
                      >
                        {publishingSessions
                          ? 'Agendando...'
                          : isStaffInActiveGym && !publishForSelfOnly
                            ? `Generar ${sessionsToPublishPlan.length} Sesión(es)`
                            : `Agendar ${sessionsToPublishPlan.length} Sesión(es) para mí`}
                      </button>
                    </div>
                    <p className="text-[11px] text-slate-400">
                      {(!isStaffInActiveGym || publishForSelfOnly) && linkedAthlete ? (
                        <>
                          Se agendarán <strong className="text-white">{sessionsToPublishPlan.length}</strong> sesiones en tu calendario personal (<strong className="text-amber-300">{linkedAthlete.name}</strong>) según tu fecha de inicio y tus días de entrenamiento, sin modificar los horarios de otros compañeros.
                        </>
                      ) : (
                        <>
                          Se crearán <strong className="text-white">{sessionsToPublishPlan.length}</strong> sesiones en <em>Sesiones Diarias</em> para <strong className="text-amber-300">{activeMeso.groupName || 'Toda la sede'}</strong> ({mesoAthletes.length} atletas) usando los días seleccionados.
                        </>
                      )}
                    </p>
                  </div>
                )}

                {/* Barra rápida para Clonar este Mesociclo a otra sede en 1 clic */}
                {showCloneBar && isStaffInActiveGym && otherGyms.length > 0 && (
                  <div className="p-3 rounded-xl bg-sky-950/25 border border-sky-500/40 flex flex-wrap items-center justify-between gap-2.5 text-xs">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-[11px] font-black text-sky-300 flex items-center gap-1.5">
                        <Building2 className="w-4 h-4 shrink-0" />
                        <span>Clonar a:</span>
                      </span>
                      <select
                        value={cloneTargetGymId}
                        onChange={e => setCloneTargetGymId(e.target.value)}
                        className="bg-slate-900 border border-slate-700 rounded-lg px-2.5 py-1.5 text-xs font-bold text-white"
                      >
                        {otherGyms.map(g => (
                          <option key={g.id} value={g.id}>{g.name}</option>
                        ))}
                      </select>

                      <label className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-slate-900 border border-slate-700 text-[11px] font-bold text-amber-300 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={cloneFreeDates}
                          onChange={e => setCloneFreeDates(e.target.checked)}
                          className="accent-amber-500"
                        />
                        <span>Fecha libre (cada atleta elige)</span>
                      </label>

                      <label className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-slate-900 border border-slate-700 text-[11px] font-bold text-sky-300 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={cloneNotifyEmail}
                          onChange={e => setCloneNotifyEmail(e.target.checked)}
                          className="accent-sky-500"
                        />
                        <span>Avisar por correo</span>
                      </label>

                      {!cloneFreeDates && (
                        <div className="flex items-center gap-1.5">
                          <span className="text-[11px] text-slate-400">Inicio:</span>
                          <input
                            type="date"
                            value={cloneStartDate}
                            onChange={e => setCloneStartDate(e.target.value)}
                            className="bg-slate-900 border border-slate-700 rounded-lg px-2 py-1 text-xs text-white"
                          />
                        </div>
                      )}
                    </div>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        disabled={cloning || !cloneTargetGymId}
                        onClick={async () => {
                          setCloning(true);
                          const ok = await cloneMesocycleToGym(
                            activeMeso,
                            cloneTargetGymId,
                            cloneFreeDates ? '' : cloneStartDate,
                            { selfScheduleByAthlete: cloneFreeDates, notifyByEmail: cloneNotifyEmail }
                          );
                          setCloning(false);
                          if (ok) setShowCloneBar(false);
                        }}
                        className="px-3.5 py-1.5 rounded-xl bg-sky-600 hover:bg-sky-500 disabled:opacity-50 text-white text-xs font-black"
                      >
                        {cloning ? 'Clonando...' : 'Clonar ahora'}
                      </button>
                      <button
                        type="button"
                        onClick={() => setShowCloneBar(false)}
                        className="p-1.5 text-slate-400 hover:text-white"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                )}

                {/* Aviso in-app para atletas con mesociclo de fecha libre aún sin agendar */}
                {!isStaffInActiveGym && linkedAthlete && (activeMeso.selfScheduleByAthlete || !activeMeso.startDate) && !athleteHasScheduledActiveMeso && !showPublishBar && (
                  <div className="p-3 rounded-xl bg-amber-950/30 border border-amber-500/40 flex flex-wrap items-center justify-between gap-2.5 text-xs">
                    <div className="flex items-start gap-2">
                      <CalendarPlus className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
                      <div>
                        <p className="font-black text-amber-300">
                          Nuevo plan listo para tu calendario personal
                        </p>
                        <p className="text-amber-100/80 text-[11px] mt-0.5">
                          Tu entrenador dejó las fechas libres para que elijas cuándo iniciar y qué días entrenas.
                        </p>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setPublishStartDate(toLocalISODate(new Date()));
                        setShowPublishBar(true);
                      }}
                      className="px-3 py-1.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-black shrink-0"
                    >
                      Elegir mis días
                    </button>
                  </div>
                )}

                {/* Guía de Máximo Diario (MD) automática si este mesociclo usa Sistema Búlgaro / MD */}
                {/b[uú]lgaro|m[aá]ximo\s+diario/i.test(`${activeMeso.name || ''} ${activeMeso.notes || ''}`) && (
                  <div className="p-3 rounded-xl bg-amber-950/25 border border-amber-500/40 text-[11px] text-amber-100/90 leading-snug">
                    <p className="font-black text-amber-300">
                      Protocolo Máximo Diario (MD — Sistema Búlgaro) activo en este mesociclo
                    </p>
                    <p className="text-slate-300 mt-0.5">
                      En los ejercicios marcados con <span className="px-1.5 py-0.5 rounded bg-amber-500/20 text-amber-300 font-black">MD</span>: aproximación progresiva <strong>50%/3 → 65%/2 → 75%/1 → 85%/1 → 90%/1 → 95%/1 → 100%/1</strong> (si sale sólido, intenta <strong>Nuevo PR 102.5–105%</strong>; detente al fallo o al perder técnica limpia). Luego realiza <strong>2×2 al 90% del MD logrado hoy</strong>.
                    </p>
                  </div>
                )}

                {/* Aviso de Semana de Descarga Activa */}
                {isDeloadWeek && (
                  <div className="p-3 rounded-xl bg-emerald-950/30 border border-emerald-500/40 flex items-start gap-2.5 text-xs">
                    <BatteryCharging className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                    <div>
                      <p className="font-black text-emerald-300">
                        {groupedDays.some(g => g.rows.some(r => r.isDeloadItem))
                          ? `Semana ${deloadWeekNumber} — Descarga y Técnica (prescrita en tu plan)`
                          : `Semana ${deloadWeekNumber} — Descarga Automática (-50% de series)`}
                      </p>
                      <p className="text-emerald-200/80 text-[11px] mt-0.5">
                        {groupedDays.some(g => g.rows.some(r => r.isDeloadItem))
                          ? 'Sesiones específicas de descarga y refinamiento técnico integradas al cierre de este mesociclo.'
                          : 'El volumen de series se redujo automáticamente a la mitad manteniendo tus kilos (% 1RM) y velocidad VBT para favorecer supercompensación y recuperación tendinosa.'}
                      </p>
                    </div>
                  </div>
                )}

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

                {/* Días agrupados con botón de Cumplimiento + Tabla Auto-Calculada */}
                <div className="space-y-4">
                  {groupedDays.map(({ day, rows, assignedWeek }) => {
                    const effWeek = selectedWeek === 'all' ? (assignedWeek || 1) : selectedWeek;
                    const compKey = activeAthlete ? getMesoCompletionKey(activeAthlete.id, effWeek, day) : '';
                    const compEntry = compKey ? completionsMap[compKey] : null;
                    const isDayDone = Boolean(compEntry?.completed);

                    return (
                      <div
                        key={`${day}_${effWeek}`}
                        className={`rounded-xl border overflow-hidden transition-all ${
                          isDayDone
                            ? 'border-emerald-500/40 bg-emerald-950/10'
                            : 'border-slate-800 bg-slate-950/40'
                        }`}
                      >
                        {/* Cabecera del Día con Check-off */}
                        <div className="px-3.5 py-2.5 bg-slate-950/80 border-b border-slate-800 flex flex-wrap items-center justify-between gap-2">
                          <div className="flex items-center gap-2">
                            <span className="text-xs font-black font-mono text-amber-400">{day}</span>
                            <span className="text-[11px] text-slate-500">· Semana {effWeek}</span>
                            {isDayDone && compEntry?.completedDate && (
                              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-500/15 border border-emerald-500/40 text-[10px] font-extrabold text-emerald-300">
                                <CheckCircle2 className="w-3 h-3 shrink-0" />
                                <span>Cumplido el {formatShortDate(compEntry.completedDate)}</span>
                              </span>
                            )}
                          </div>

                          {activeAthlete && (
                            <button
                              type="button"
                              disabled={busyKey === compKey}
                              onClick={() => handleToggleDay(activeAthlete.id, day, !isDayDone, effWeek, rows)}
                              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-[11px] font-extrabold transition-all active:scale-95 ${
                                isDayDone
                                  ? 'bg-slate-800 hover:bg-red-900/40 text-slate-300 hover:text-red-300 border border-slate-700'
                                  : 'bg-emerald-600 hover:bg-emerald-500 text-white'
                              }`}
                            >
                              <ClipboardCheck className="w-3.5 h-3.5 shrink-0" />
                              <span>{isDayDone ? 'Desmarcar Día' : 'Marcar Día Cumplido'}</span>
                            </button>
                          )}
                        </div>

                        {/* Tabla de ejercicios del día */}
                        <div className="overflow-x-auto px-3.5 py-2">
                          <table className="w-full text-left text-xs border-collapse">
                            <thead>
                              <tr className="border-b border-slate-800/80 text-[10px] uppercase tracking-wider text-slate-400">
                                <th className="py-2 pr-3">Ejercicio</th>
                                <th className="py-2 px-2 text-center">Series × Reps</th>
                                <th className="py-2 px-2 text-center">% 1RM</th>
                                <th className="py-2 px-2 text-center">1RM Base</th>
                                <th className="py-2 px-2 text-center text-emerald-400">Carga Exacta</th>
                                <th className="py-2 pl-2 text-right">Objetivo VBT</th>
                              </tr>
                            </thead>
                            <tbody>
                              {rows.map((it) => {
                                const best1RM = activeAthlete ? getAthleteBest1RM(activeAthlete.id, it.exercise) : 0;
                                const targetKg = best1RM > 0 && it.pct1rm > 0 ? roundToPlate((best1RM * it.pct1rm) / 100, 2.5) : 0;
                                const baseSets = Number(it.sets) || 3;
                                const applyAutoHalf = isDeloadWeek && !it.isDeloadItem;
                                const effectiveSets = applyAutoHalf ? Math.max(1, Math.round(baseSets * 0.5)) : baseSets;
                                const isMDForeign = !isDeloadWeek && isDailyMaxMesoItem(activeMeso, it);
                                return (
                                  <tr key={it._idx} className="border-b border-slate-800/40 last:border-b-0 hover:bg-slate-900/40">
                                    <td className="py-2.5 pr-3 font-bold text-white">
                                      <div className="flex items-center gap-1.5 flex-wrap">
                                        <span>{it.exercise}</span>
                                        {isMDForeign && (
                                          <span
                                            className="px-1.5 py-0.5 rounded bg-amber-500/20 border border-amber-500/40 text-amber-300 text-[10px] font-black font-mono"
                                            title="Aproximación 50%→100% MD (o Nuevo PR) + 2×2 al 90% MD"
                                          >
                                            MD + 90% 2×2
                                          </span>
                                        )}
                                      </div>
                                    </td>
                                    <td className="py-2.5 px-2 text-center font-mono whitespace-nowrap">
                                      {applyAutoHalf && effectiveSets !== baseSets ? (
                                        <span className="inline-flex items-center gap-1.5">
                                          <span className="text-slate-500 line-through text-[10px]">{baseSets}×</span>
                                          <span className="text-emerald-300 font-black">{effectiveSets}×{it.reps}</span>
                                        </span>
                                      ) : (
                                        <span className="text-slate-300">{effectiveSets}×{it.reps}</span>
                                      )}
                                    </td>
                                    <td className="py-2.5 px-2 text-center font-mono text-sky-300 font-bold whitespace-nowrap">
                                      {it.pct1rm > 0 ? `${it.pct1rm}%` : (it.fixedWeightKg ? `${it.fixedWeightKg} kg` : '—')}
                                    </td>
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
                    );
                  })}
                </div>
              </div>

              {/* Panel de Cumplimiento del Mesociclo por Equipo (Solo Staff) */}
              {isStaffInActiveGym && mesoAthletes.length > 0 && groupedDays.length > 0 && (
                <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4 sm:p-5 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <h5 className="text-sm font-black text-white flex items-center gap-2">
                        <ClipboardCheck className="w-4 h-4 text-emerald-400 shrink-0" />
                        <span>
                          Cumplimiento del Mesociclo — {selectedWeek === 'all' ? 'Todas las sesiones' : `Semana ${selectedWeek}`}
                        </span>
                      </h5>
                      <p className="text-[11px] text-slate-400">
                        Toca cualquier día para marcar o desmarcar cumplimiento en nombre del atleta.
                      </p>
                    </div>
                  </div>

                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs border-collapse">
                      <thead>
                        <tr className="border-b border-slate-800 text-[10px] uppercase tracking-wider text-slate-400">
                          <th className="py-2 pr-3">Atleta</th>
                          {groupedDays.map(({ day }) => (
                            <th key={day} className="py-2 px-2 text-center whitespace-nowrap">{day}</th>
                          ))}
                          <th className="py-2 pl-2 text-right">Avance</th>
                        </tr>
                      </thead>
                      <tbody>
                        {mesoAthletes.map(ath => {
                          let doneInWeek = 0;
                          return (
                            <tr key={ath.id} className="border-b border-slate-800/50 last:border-b-0">
                              <td className="py-2.5 pr-3 font-bold text-white whitespace-nowrap">{ath.name}</td>
                              {groupedDays.map(({ day, assignedWeek }) => {
                                const effW = selectedWeek === 'all' ? (assignedWeek || 1) : selectedWeek;
                                const k = getMesoCompletionKey(ath.id, effW, day);
                                const c = completionsMap[k];
                                const ok = Boolean(c?.completed);
                                if (ok) doneInWeek += 1;
                                return (
                                  <td key={`${day}_${effW}`} className="py-2 px-2 text-center">
                                    <button
                                      type="button"
                                      disabled={busyKey === k}
                                      onClick={() => handleToggleDay(ath.id, day, !ok, effW)}
                                      className={`inline-flex items-center gap-1 px-2 py-1 rounded-lg border text-[10px] font-bold transition-all ${
                                        ok
                                          ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-300'
                                          : 'bg-slate-950 border-slate-800 text-slate-500 hover:text-slate-200'
                                      }`}
                                      title={ok ? `Cumplido el ${formatShortDate(c.completedDate)} — clic para desmarcar` : 'Marcar cumplido'}
                                    >
                                      {ok ? <CheckCircle2 className="w-3 h-3 shrink-0" /> : <Circle className="w-3 h-3 shrink-0" />}
                                      <span>{ok ? formatShortDate(c.completedDate) : 'Pend.'}</span>
                                    </button>
                                  </td>
                                );
                              })}
                              <td className="py-2.5 pl-2 text-right font-mono font-bold whitespace-nowrap">
                                <span className={doneInWeek >= groupedDays.length ? 'text-emerald-400' : doneInWeek > 0 ? 'text-amber-400' : 'text-slate-500'}>
                                  {doneInWeek}/{groupedDays.length}
                                </span>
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
      )}

      <PlanImportModal
        isOpen={showImportModal}
        onClose={() => setShowImportModal(false)}
        defaultImportMode="mesocycles"
      />
    </div>
  );
};
