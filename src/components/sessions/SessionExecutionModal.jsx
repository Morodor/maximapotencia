import React, { useMemo, useState, useEffect } from 'react';
import { useApp } from '../../context/AppContext';
import { isSameExercise, resolveAthlete1RM } from '../../utils/vbtAnalysis';
import { roundToPlate } from '../../utils/sportsScienceEngine';
import { parseLocalDate, toLocalISODate } from '../../utils/dateUtils';
import {
  X,
  CheckCircle2,
  Circle,
  Dumbbell,
  Users,
  Calendar,
  Activity,
  AlertTriangle,
  ClipboardCheck,
  Clock,
  Gauge,
  CheckSquare,
  Square,
  TrendingUp,
  ShieldAlert,
  Trophy
} from 'lucide-react';

const JUSTIFY_REASONS = [
  'Partido / Competencia',
  'Molestia / Lesión',
  'Viaje / Estudio',
  'Descanso técnico'
];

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

const normalizeExerciseName = (ex) => {
  if (!ex) return '';
  if (typeof ex === 'string') return ex;
  if (typeof ex === 'object') {
    return ex.name || ex.exercise || ex.title || ex.label || '';
  }
  return String(ex);
};

const formatShortDate = (iso) => {
  if (!iso) return '';
  try {
    const d = parseLocalDate(iso);
    return d.toLocaleDateString('es-ES', { day: '2-digit', month: '2-digit', year: 'numeric' });
  } catch {
    return iso;
  }
};

export const SessionExecutionModal = ({ session, isOpen, onClose }) => {
  const {
    athletes,
    rmRecords,
    sessions = [],
    wellnessLogs = [],
    linkedAthlete,
    isSuperAdmin,
    canInviteInActiveGym,
    isFreeSoloPlan,
    toggleSessionCompletion,
    addRMRecord,
    addWellnessLog
  } = useApp();

  const isStaffInActiveGym = Boolean(isSuperAdmin || canInviteInActiveGym || isFreeSoloPlan);
  const [activeTab, setActiveTab] = useState('execution'); // 'execution' | 'compliance'
  const [selectedAthleteId, setSelectedAthleteId] = useState('');
  const [sRpeInput, setSRpeInput] = useState('');
  const [notesInput, setNotesInput] = useState('');
  const [busyId, setBusyId] = useState(null);
  const [quickRmTarget, setQuickRmTarget] = useState(null); // { key, exercise }
  const [quickRmWeight, setQuickRmWeight] = useState('');
  const [quickRmReps, setQuickRmReps] = useState('1');
  const [dailyMaxInputs, setDailyMaxInputs] = useState({});
  const [mdBaseMode, setMdBaseMode] = useState({}); // { [exKey]: 'last_md' | 'hist_1rm' }
  const [teamMdInputs, setTeamMdInputs] = useState({});
  const [teamRepsInputs, setTeamRepsInputs] = useState({});
  const [teamActiveExKey, setTeamActiveExKey] = useState('');
  const [actualWeightInputs, setActualWeightInputs] = useState({});
  const [restSecondsLeft, setRestSecondsLeft] = useState(0);
  const [restTimerRunning, setRestTimerRunning] = useState(false);
  const [showJustifyPicker, setShowJustifyPicker] = useState(false);
  const [showQuickWellness, setShowQuickWellness] = useState(false);
  const [quickWellness, setQuickWellness] = useState({
    sleep: 4,
    energy: 4,
    stress: 4,
    soreness: 4,
    mood: 4,
    hydration: 4
  });

  const sessionAttendees = useMemo(() => {
    if (!session) return [];
    const ids = Array.isArray(session.attendees) && session.attendees.length > 0
      ? session.attendees
      : (athletes || []).map(a => a.id);
    return ids
      .map(id => (athletes || []).find(a => a.id === id))
      .filter(Boolean);
  }, [session, athletes]);

  useEffect(() => {
    if (!isOpen || !session) return;
    setActiveTab('execution');
    if (!isStaffInActiveGym && linkedAthlete) {
      setSelectedAthleteId(linkedAthlete.id);
    } else if (linkedAthlete && sessionAttendees.some(a => a.id === linkedAthlete.id)) {
      setSelectedAthleteId(linkedAthlete.id);
    } else if (sessionAttendees.length > 0) {
      setSelectedAthleteId(sessionAttendees[0].id);
    } else if ((athletes || []).length > 0) {
      setSelectedAthleteId(athletes[0].id);
    } else {
      setSelectedAthleteId('');
    }
  }, [isOpen, session?.id, isStaffInActiveGym, linkedAthlete?.id]);

  const currentAthlete = useMemo(() => {
    if (!isStaffInActiveGym && linkedAthlete) return linkedAthlete;
    return (
      sessionAttendees.find(a => a.id === selectedAthleteId) ||
      (athletes || []).find(a => a.id === selectedAthleteId) ||
      sessionAttendees[0] ||
      null
    );
  }, [isStaffInActiveGym, linkedAthlete, sessionAttendees, athletes, selectedAthleteId]);

  const completionsMap = (session && typeof session.completions === 'object' && session.completions) || {};
  const currentCompletion = currentAthlete ? completionsMap[currentAthlete.id] || null : null;
  const completedBlocksSet = useMemo(
    () => new Set(Array.isArray(currentCompletion?.completedBlocks) ? currentCompletion.completedBlocks : []),
    [currentCompletion]
  );

  useEffect(() => {
    setSRpeInput(currentCompletion?.sRpe ? String(currentCompletion.sRpe) : '');
    setNotesInput(currentCompletion?.notes || '');
    const savedMd = currentCompletion?.dailyMaxByExercise;
    setDailyMaxInputs(savedMd && typeof savedMd === 'object' ? { ...savedMd } : {});
    const savedActual = currentCompletion?.actualWeightsByExercise;
    setActualWeightInputs(savedActual && typeof savedActual === 'object' ? { ...savedActual } : {});
  }, [
    currentAthlete?.id,
    currentCompletion?.sRpe,
    currentCompletion?.notes,
    currentCompletion?.dailyMaxByExercise,
    currentCompletion?.actualWeightsByExercise
  ]);

  // Temporizador rápido de descanso integrado con aviso sonoro suave al llegar a 00:00
  useEffect(() => {
    if (!restTimerRunning || restSecondsLeft <= 0) return;
    const id = setInterval(() => {
      setRestSecondsLeft(prev => {
        if (prev <= 1) {
          setRestTimerRunning(false);
          try {
            const Ctx = window.AudioContext || window.webkitAudioContext;
            if (Ctx) {
              const ctx = new Ctx();
              const osc = ctx.createOscillator();
              const gain = ctx.createGain();
              osc.type = 'sine';
              osc.frequency.value = 880;
              gain.gain.value = 0.15;
              osc.connect(gain);
              gain.connect(ctx.destination);
              osc.start();
              osc.stop(ctx.currentTime + 0.25);
            }
          } catch {}
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(id);
  }, [restTimerRunning, restSecondsLeft]);

  const startRestTimer = (secs) => {
    setRestSecondsLeft(secs);
    setRestTimerRunning(true);
  };

  // Último peso real usado en accesorios/ejercicios en sesiones anteriores del mismo atleta
  const lastUsedWeightByExercise = useMemo(() => {
    const map = new Map();
    if (!currentAthlete?.id) return map;
    const prevSessions = (sessions || [])
      .filter(s => s.id !== session?.id && s.completions && s.completions[currentAthlete.id]?.actualWeightsByExercise)
      .sort((a, b) => parseLocalDate(b.date) - parseLocalDate(a.date));
    prevSessions.forEach(s => {
      const aw = s.completions[currentAthlete.id].actualWeightsByExercise || {};
      Object.entries(aw).forEach(([k, val]) => {
        const cleanVal = String(val || '').trim();
        if (!cleanVal) return;
        // La clave guarda el nombre normalizado del ejercicio
        const normKey = k.toLowerCase();
        if (!map.has(normKey)) map.set(normKey, cleanVal);
      });
    });
    return map;
  }, [sessions, session?.id, currentAthlete?.id]);

  const todayISO = toLocalISODate(new Date());
  const sessionDateISO = session?.date ? toLocalISODate(session.date) : todayISO;
  const sessionWellnessLog = useMemo(() => {
    if (!currentAthlete) return null;
    const matches = (wellnessLogs || [])
      .filter(w => {
        const wAthId = w.athleteId || w.userId;
        if (wAthId !== currentAthlete.id) return false;
        const wDate = toLocalISODate(w.date);
        return wDate === sessionDateISO || wDate === todayISO;
      })
      .sort((a, b) => {
        const ta = a.createdAt?.toMillis ? a.createdAt.toMillis() : new Date(a.createdAt || 0).getTime();
        const tb = b.createdAt?.toMillis ? b.createdAt.toMillis() : new Date(b.createdAt || 0).getTime();
        return tb - ta;
      });
    return matches[0] || null;
  }, [wellnessLogs, currentAthlete, sessionDateISO, todayISO]);
  const hasTodayWellness = Boolean(sessionWellnessLog);

  const getBest1RM = (athleteId, exerciseName) => {
    if (!athleteId || !exerciseName) return 0;
    const matches = (rmRecords || []).filter(
      r => r.userId === athleteId && isSameExercise(r.exercise, exerciseName)
    );
    return matches.reduce((max, r) => Math.max(max, Number(r.weight) || 0), 0);
  };

  // 1RM para cálculo de cargas de trabajo (usa coincidencia exacta y, si es derivado, referencia del levantamiento base)
  const getResolved1RM = (athleteId, exerciseName) => resolveAthlete1RM(athleteId, exerciseName, rmRecords);

  // Último Máximo Diario (MD) registrado para este atleta y ejercicio (referencia vigente para la siguiente sesión MD)
  const getLatestDailyMax = (athleteId, exerciseName) => {
    if (!athleteId || !exerciseName) return null;
    const matches = (rmRecords || [])
      .filter(
        r =>
          r.userId === athleteId &&
          isSameExercise(r.exercise, exerciseName) &&
          (r.isDailyMaxRecord || /m[aá]ximo\s+diario|\bMD\b/i.test(String(r.notes || '')))
      )
      .sort((a, b) => {
        const da = parseLocalDate(a.date).getTime();
        const db = parseLocalDate(b.date).getTime();
        if (db !== da) return db - da;
        const ta = a.createdAt?.toMillis ? a.createdAt.toMillis() : new Date(a.createdAt || 0).getTime();
        const tb = b.createdAt?.toMillis ? b.createdAt.toMillis() : new Date(b.createdAt || 0).getTime();
        return tb - ta;
      });
    const top = matches[0];
    if (!top || !(Number(top.weight) > 0)) return null;
    return { weight: Number(top.weight), date: top.date };
  };

  // Lista de TODOS los ejercicios de la sesión para registrar MD / Peso (kg) por atleta presente
  // (funciona aunque no tengan 1RM previo o se haya trabajado en kg libres sin progresión por defecto)
  const sessionAllExercises = useMemo(() => {
    if (!session) return [];
    const blks = Array.isArray(session.blocks) ? session.blocks : [];
    const sessionLooksBulgarian = /b[uú]lgaro|m[aá]ximo\s+diario|\bMD\b/i.test(
      `${session?.title || ''} ${session?.notes || ''}`
    );
    const mdList = [];
    const otherList = [];
    blks.forEach((block, idx) => {
      const blockKey = block.id || `blk_${idx}`;
      const pct = Number(block.percentage) || 0;
      const isMD = Boolean(
        block.isDailyMax ||
        (Array.isArray(block.setDetails) && block.setDetails.some(sd => sd.phase === 'md' || sd.phase === 'backoff')) ||
        /m[aá]ximo\s+diario|\bMD\b|b[uú]lgaro/i.test(block.notes || '') ||
        (sessionLooksBulgarian && pct >= 85)
      );
      const exList = (Array.isArray(block.exercises) ? block.exercises : (block.exercises ? [block.exercises] : []))
        .map(normalizeExerciseName)
        .filter(Boolean);
      exList.forEach((exName, eIdx) => {
        const item = { exKey: `${blockKey}_${eIdx}`, exName, isMD };
        if (isMD) mdList.push(item);
        else otherList.push(item);
      });
    });
    return [...mdList, ...otherList];
  }, [session]);

  useEffect(() => {
    if (!isOpen) return;
    if (sessionAllExercises.length > 0) {
      setTeamActiveExKey(prev =>
        sessionAllExercises.some(e => e.exKey === prev) ? prev : sessionAllExercises[0].exKey
      );
    } else {
      setTeamActiveExKey('');
    }
  }, [isOpen, session?.id, sessionAllExercises]);

  if (!isOpen || !session) return null;

  const blocks = Array.isArray(session.blocks) ? session.blocks : [];
  const totalAthletes = sessionAttendees.length;
  const completedAthletesCount = sessionAttendees.filter(a => completionsMap[a.id]?.completed).length;
  const compliancePct = totalAthletes > 0 ? Math.round((completedAthletesCount / totalAthletes) * 100) : 0;

  const handleToggleBlock = async (blockKey) => {
    if (!currentAthlete) return;
    const next = new Set(completedBlocksSet);
    if (next.has(blockKey)) next.delete(blockKey);
    else next.add(blockKey);
    const nextList = Array.from(next);
    const allBlocksDone = blocks.length > 0 && nextList.length >= blocks.length;

    setBusyId(blockKey);
    try {
      await toggleSessionCompletion(session.id, currentAthlete.id, {
        completed: allBlocksDone ? true : Boolean(currentCompletion?.completed),
        completedDate: currentCompletion?.completedDate || toLocalISODate(new Date()),
        completedBlocks: nextList,
        sRpe: sRpeInput ? Number(sRpeInput) : (currentCompletion?.sRpe || null),
        notes: notesInput.trim(),
        dailyMaxByExercise: dailyMaxInputs,
        actualWeightsByExercise: actualWeightInputs,
        silent: true
      });
    } finally {
      setBusyId(null);
    }
  };

  const handleToggleWholeSession = async (athleteId, forceState = null) => {
    if (!athleteId) return;
    const existing = completionsMap[athleteId];
    const nextCompleted = forceState !== null ? forceState : !existing?.completed;
    const allBlockKeys = blocks.map((b, idx) => b.id || `blk_${idx}`);

    setBusyId(athleteId);
    try {
      await toggleSessionCompletion(session.id, athleteId, {
        status: nextCompleted ? 'completed' : 'pending',
        completed: nextCompleted,
        justified: false,
        completedDate: toLocalISODate(new Date()),
        completedBlocks: nextCompleted ? allBlockKeys : [],
        sRpe: athleteId === currentAthlete?.id && sRpeInput ? Number(sRpeInput) : (existing?.sRpe || null),
        notes: athleteId === currentAthlete?.id ? notesInput.trim() : (existing?.notes || ''),
        dailyMaxByExercise: athleteId === currentAthlete?.id ? dailyMaxInputs : (existing?.dailyMaxByExercise || {}),
        actualWeightsByExercise: athleteId === currentAthlete?.id ? actualWeightInputs : (existing?.actualWeightsByExercise || {}),
        silent: false
      });
      setShowJustifyPicker(false);
    } finally {
      setBusyId(null);
    }
  };

  const handleJustifySession = async (reason) => {
    if (!currentAthlete) return;
    setBusyId('justify');
    try {
      await toggleSessionCompletion(session.id, currentAthlete.id, {
        status: 'justified',
        completed: false,
        justified: true,
        justifyReason: reason,
        completedDate: toLocalISODate(new Date()),
        completedBlocks: [],
        sRpe: null,
        notes: notesInput.trim(),
        silent: false
      });
      setShowJustifyPicker(false);
    } finally {
      setBusyId(null);
    }
  };

  const handleSaveQuickRM = async (exerciseName) => {
    if (!currentAthlete || !addRMRecord) return;
    const w = parseFloat(quickRmWeight);
    const r = Math.max(1, parseInt(quickRmReps, 10) || 1);
    if (!w || w <= 0) return;
    const estimated1RM = r === 1 ? w : Math.round((w * (1 + r / 30)) * 2) / 2;
    setBusyId('quick_rm');
    try {
      const ok = await addRMRecord({
        userId: currentAthlete.id,
        exercise: exerciseName,
        weight: estimated1RM,
        date: toLocalISODate(new Date()),
        notes: r > 1 ? `Calculado desde sesión (${w} kg × ${r} reps)` : `Actualizado desde sesión (${session.title || 'Sesión'})`
      });
      if (ok) {
        setQuickRmTarget(null);
        setQuickRmWeight('');
        setQuickRmReps('1');
      }
    } finally {
      setBusyId(null);
    }
  };

  const handleSaveDailyMaxRecord = async (exKey, exerciseName, weightKg, best1RM) => {
    if (!currentAthlete || !addRMRecord || !weightKg || weightKg <= 0) return;
    setBusyId(`md_pr_${exKey}`);
    try {
      const isPR = best1RM === 0 || weightKg > best1RM;
      const pctOf1RM = best1RM > 0 ? Math.round((weightKg / best1RM) * 1000) / 10 : 100;
      await addRMRecord({
        userId: currentAthlete.id,
        exercise: exerciseName,
        weight: weightKg,
        date: toLocalISODate(new Date()),
        isDailyMaxRecord: true,
        notes: isPR
          ? `Nuevo 1RM en Máximo Diario (${session.title || 'Sesión'})`
          : `Máximo Diario (MD: ${pctOf1RM}% del 1RM histórico — ${session.title || 'Sesión'})`
      });
      // Guardar también el MD dentro del cumplimiento de esta sesión para trazabilidad directa
      const nextMdMap = { ...dailyMaxInputs, [exKey]: String(weightKg) };
      setDailyMaxInputs(nextMdMap);
      await toggleSessionCompletion(session.id, currentAthlete.id, {
        completed: Boolean(currentCompletion?.completed),
        completedDate: currentCompletion?.completedDate || toLocalISODate(new Date()),
        completedBlocks: Array.from(completedBlocksSet),
        sRpe: sRpeInput ? Number(sRpeInput) : (currentCompletion?.sRpe || null),
        notes: notesInput.trim(),
        dailyMaxByExercise: nextMdMap,
        actualWeightsByExercise: actualWeightInputs,
        silent: true
      });
    } finally {
      setBusyId(null);
    }
  };

  const handleSaveQuickWellness = async () => {
    if (!currentAthlete || typeof addWellnessLog !== 'function') return;
    setBusyId('quick_wellness');
    try {
      await addWellnessLog({
        athleteId: currentAthlete.id,
        date: sessionDateISO,
        sleep: Number(quickWellness.sleep),
        fatigue: Number(quickWellness.energy),
        stress: Number(quickWellness.stress),
        doms: Number(quickWellness.soreness),
        mood: Number(quickWellness.mood),
        hydration: Number(quickWellness.hydration),
        patellarPain: 0,
        shoulderPain: 0,
        sRpe: sRpeInput ? Number(sRpeInput) : 0,
        durationMin: 60,
        sessionLoad: sRpeInput ? Math.round(Number(sRpeInput) * 60) : 0,
        notes: `Check-In desde sesión: ${session.title || 'Sesión'}`
      });
      setShowQuickWellness(false);
    } finally {
      setBusyId(null);
    }
  };

  const handleMarkAllPresent = async (markDone = true) => {
    if (sessionAttendees.length === 0) return;
    const allBlockKeys = blocks.map((b, idx) => b.id || `blk_${idx}`);
    setBusyId('mark_all');
    try {
      await Promise.all(
        sessionAttendees.map(ath => {
          const existing = completionsMap[ath.id];
          return toggleSessionCompletion(session.id, ath.id, {
            status: markDone ? 'completed' : 'pending',
            completed: markDone,
            justified: false,
            completedDate: markDone ? toLocalISODate(new Date()) : '',
            completedBlocks: markDone ? allBlockKeys : [],
            sRpe: existing?.sRpe || null,
            notes: existing?.notes || '',
            dailyMaxByExercise: existing?.dailyMaxByExercise || {},
            actualWeightsByExercise: existing?.actualWeightsByExercise || {},
            silent: true
          });
        })
      );
    } finally {
      setBusyId(null);
    }
  };

  const handleSaveAthleteTeamMD = async (ath, exKey, exName, weightKg, repsCount = 1) => {
    if (!ath?.id || !addRMRecord || !weightKg || weightKg <= 0) return;
    const busyKey = `team_md_${ath.id}_${exKey}`;
    setBusyId(busyKey);
    try {
      const reps = Math.max(1, parseInt(repsCount, 10) || 1);
      const effective1RM = reps > 1
        ? Math.round((weightKg * (1 + reps / 30)) * 2) / 2
        : weightKg;
      const best1RM = getBest1RM(ath.id, exName);
      const isPR = best1RM === 0 || effective1RM > best1RM;
      const pctOf1RM = best1RM > 0 ? Math.round((effective1RM / best1RM) * 1000) / 10 : 100;
      const recordDate = sessionDateISO || toLocalISODate(new Date());

      await addRMRecord({
        userId: ath.id,
        exercise: exName,
        weight: effective1RM,
        date: recordDate,
        isDailyMaxRecord: true,
        notes: reps > 1
          ? `Máximo Diario (${weightKg} kg × ${reps} reps ≈ ${effective1RM} kg · ${session.title || 'Sesión'})`
          : isPR
            ? `Nuevo 1RM en Máximo Diario (${session.title || 'Sesión'})`
            : `Máximo Diario (MD: ${pctOf1RM}% del 1RM histórico — ${session.title || 'Sesión'})`
      });
      const existing = completionsMap[ath.id];
      const allBlockKeys = blocks.map((b, idx) => b.id || `blk_${idx}`);
      const nextMdMap = { ...(existing?.dailyMaxByExercise || {}), [exKey]: String(weightKg) };
      const nextActualMap = {
        ...(existing?.actualWeightsByExercise || {}),
        [exName.toLowerCase()]: String(weightKg)
      };
      await toggleSessionCompletion(session.id, ath.id, {
        status: 'completed',
        completed: true,
        justified: false,
        completedDate: existing?.completedDate || recordDate,
        completedBlocks:
          Array.isArray(existing?.completedBlocks) && existing.completedBlocks.length > 0
            ? existing.completedBlocks
            : allBlockKeys,
        sRpe: existing?.sRpe || null,
        notes: existing?.notes || '',
        dailyMaxByExercise: nextMdMap,
        actualWeightsByExercise: nextActualMap,
        silent: true
      });
    } finally {
      setBusyId(null);
    }
  };

  const handleSaveAllTeamMDs = async (targetEx) => {
    if (!targetEx) return;
    const toSave = sessionAttendees
      .map(ath => {
        const mapKey = `${ath.id}__${targetEx.exKey}`;
        const rawVal = teamMdInputs[mapKey];
        const numVal = parseFloat(rawVal) || 0;
        const repsVal = parseInt(teamRepsInputs[mapKey], 10) || 1;
        return { ath, numVal, repsVal };
      })
      .filter(item => item.numVal > 0);
    if (toSave.length === 0) return;

    setBusyId('save_all_team_md');
    try {
      for (const item of toSave) {
        await handleSaveAthleteTeamMD(item.ath, targetEx.exKey, targetEx.exName, item.numVal, item.repsVal);
      }
    } finally {
      setBusyId(null);
    }
  };

  const sessionDateFormatted = formatShortDate(session.date);
  const isCurrentDone = Boolean(currentCompletion?.completed);
  const isCurrentJustified = Boolean(currentCompletion?.justified || currentCompletion?.status === 'justified');

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-sm flex items-center justify-center p-3 sm:p-4 animate-in fade-in duration-150">
      <div className="bg-slate-900 border border-slate-700/80 rounded-2xl shadow-2xl w-full max-w-2xl h-[84dvh] sm:h-[680px] max-h-[90dvh] flex flex-col overflow-hidden">
        {/* Cabecera fija */}
        <div className="shrink-0 px-5 py-4 border-b border-slate-800 bg-slate-950/60 flex items-start justify-between gap-3">
          <div className="min-w-0">
            <div className="flex items-center gap-2 text-[11px] font-bold text-amber-400 uppercase tracking-wider">
              <ClipboardCheck className="w-4 h-4 shrink-0" />
              <span>Plan de Ejecución & Kilos Exactos</span>
            </div>
            <h3 className="text-base sm:text-lg font-black text-white truncate mt-0.5">
              {session.title || 'Sesión de Entrenamiento'}
            </h3>
            <p className="text-xs text-slate-400 flex items-center gap-2 mt-0.5">
              <Calendar className="w-3.5 h-3.5 text-slate-500 shrink-0" />
              <span>Programada: {sessionDateFormatted}</span>
              <span>•</span>
              <span>{blocks.length} bloques</span>
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white transition-colors shrink-0"
            aria-label="Cerrar"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Barra de pestañas fija (solo visible con 2 pestañas para Staff) */}
        {isStaffInActiveGym && (
          <div className="shrink-0 px-5 py-2.5 border-b border-slate-800 bg-slate-900/90 flex items-center gap-2">
            <button
              type="button"
              onClick={() => setActiveTab('execution')}
              className={`flex-1 flex items-center justify-center gap-2 py-2 px-3 rounded-xl text-xs font-bold transition-all ${
                activeTab === 'execution'
                  ? 'bg-red-600 text-white shadow'
                  : 'bg-slate-800/70 text-slate-400 hover:text-white'
              }`}
            >
              <Dumbbell className="w-3.5 h-3.5 shrink-0" />
              <span>Kilos & Check</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('compliance')}
              className={`flex-1 flex items-center justify-center gap-2 py-2 px-3 rounded-xl text-xs font-bold transition-all ${
                activeTab === 'compliance'
                  ? 'bg-emerald-600 text-white shadow'
                  : 'bg-slate-800/70 text-slate-400 hover:text-white'
              }`}
            >
              <Users className="w-3.5 h-3.5 shrink-0" />
              <span>Cumplimiento Equipo ({completedAthletesCount}/{totalAthletes})</span>
            </button>
          </div>
        )}

        {/* Área de contenido con scroll interno */}
        <div className="flex-1 overflow-y-auto custom-scrollbar p-5 space-y-4">
          {activeTab === 'execution' ? (
            <>
              {/* Temporizador rápido de descanso entre series */}
              <div className="bg-slate-950/70 border border-slate-800 rounded-xl px-3.5 py-2 flex flex-wrap items-center justify-between gap-2 text-xs">
                <div className="flex items-center gap-2">
                  <Clock className={`w-4 h-4 shrink-0 ${restTimerRunning ? 'text-amber-400 animate-pulse' : 'text-slate-400'}`} />
                  <span className="text-[11px] font-bold text-slate-300">Descanso:</span>
                  {restSecondsLeft > 0 ? (
                    <span className="px-2.5 py-0.5 rounded-lg bg-amber-500/20 border border-amber-500/40 font-mono font-black text-amber-300 text-xs">
                      {String(Math.floor(restSecondsLeft / 60)).padStart(2, '0')}:{String(restSecondsLeft % 60).padStart(2, '0')}
                    </span>
                  ) : (
                    <span className="text-[11px] text-slate-500 font-mono">Listo</span>
                  )}
                </div>
                <div className="flex flex-wrap items-center gap-1">
                  {[
                    { label: '1:00', secs: 60 },
                    { label: '1:30', secs: 90 },
                    { label: '2:00', secs: 120 },
                    { label: '3:00', secs: 180 }
                  ].map(preset => (
                    <button
                      key={preset.secs}
                      type="button"
                      onClick={() => startRestTimer(preset.secs)}
                      className="px-2 py-1 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-700 text-[10px] font-mono font-bold text-slate-200 transition-colors"
                    >
                      {preset.label}
                    </button>
                  ))}
                  {restSecondsLeft > 0 && (
                    <>
                      <button
                        type="button"
                        onClick={() => setRestTimerRunning(prev => !prev)}
                        className="px-2 py-1 rounded-lg bg-amber-500/20 border border-amber-500/40 text-[10px] font-bold text-amber-300"
                      >
                        {restTimerRunning ? 'Pausa' : 'Seguir'}
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setRestTimerRunning(false);
                          setRestSecondsLeft(0);
                        }}
                        className="px-2 py-1 rounded-lg bg-slate-800 text-[10px] font-bold text-slate-400 hover:text-white"
                      >
                        0
                      </button>
                    </>
                  )}
                </div>
              </div>

              {/* Selector de atleta (para Staff) o ficha fija (para Atleta) */}
              <div className="bg-slate-950/70 border border-slate-800 rounded-xl p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                    {isStaffInActiveGym ? 'Calculando cargas según 1RM de:' : 'Tus cargas personalizadas (1RM vigente)'}
                  </p>
                  {isStaffInActiveGym ? (
                    <select
                      value={currentAthlete?.id || ''}
                      onChange={e => setSelectedAthleteId(e.target.value)}
                      className="mt-1.5 w-full sm:w-64 bg-slate-900 border border-slate-700 rounded-xl px-3 py-1.5 text-xs font-bold text-white focus:outline-none focus:border-red-500"
                    >
                      {sessionAttendees.length > 0 ? (
                        sessionAttendees.map(a => (
                          <option key={a.id} value={a.id}>
                            {a.name} {completionsMap[a.id]?.completed ? '(Cumplida)' : '(Pendiente)'}
                          </option>
                        ))
                      ) : (
                        (athletes || []).map(a => (
                          <option key={a.id} value={a.id}>{a.name}</option>
                        ))
                      )}
                    </select>
                  ) : (
                    <p className="text-sm font-black text-white mt-0.5 truncate">
                      {currentAthlete?.name || 'Atleta'}
                    </p>
                  )}
                </div>

                {/* Estado de cumplimiento del atleta actual */}
                <div className="flex items-center gap-2 shrink-0">
                  {isCurrentDone ? (
                    <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-500/15 border border-emerald-500/40 text-emerald-300 text-xs font-extrabold">
                      <CheckCircle2 className="w-4 h-4 shrink-0" />
                      <span>Cumplida {formatShortDate(currentCompletion.completedDate)}</span>
                    </span>
                  ) : isCurrentJustified ? (
                    <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-sky-500/15 border border-sky-500/40 text-sky-300 text-xs font-extrabold">
                      <ShieldAlert className="w-4 h-4 shrink-0" />
                      <span>Justificada: {currentCompletion.justifyReason || 'Justificada'}</span>
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-amber-500/15 border border-amber-500/35 text-amber-300 text-xs font-bold">
                      <Clock className="w-3.5 h-3.5 shrink-0" />
                      <span>Pendiente ({completedBlocksSet.size}/{blocks.length})</span>
                    </span>
                  )}
                </div>
              </div>

              {/* Alerta clínica si aplica */}
              {currentAthlete && (
                currentAthlete.clinicalStatus === 'limited' ||
                currentAthlete.clinicalStatus === 'rehab' ||
                (currentAthlete.restrictedExercises || []).length > 0
              ) && (
                <div className="p-3 rounded-xl bg-red-950/30 border border-red-500/40 flex items-start gap-2.5 text-xs">
                  <AlertTriangle className="w-4 h-4 text-red-400 shrink-0 mt-0.5" />
                  <div>
                    <p className="font-bold text-red-300">
                      Alerta Clínica ({currentAthlete.clinicalStatus === 'rehab' ? 'Rehab / Baja' : 'Limitado'})
                    </p>
                    {(currentAthlete.restrictedExercises || []).length > 0 && (
                      <p className="text-red-200 text-[11px] mt-0.5">
                        Ejercicios restringidos: {currentAthlete.restrictedExercises.join(' · ')}
                      </p>
                    )}
                  </div>
                </div>
              )}

              {/* Lista de Bloques con Kilos Auto-Calculados y Check */}
              {blocks.length === 0 ? (
                <div className="p-8 text-center bg-slate-950/40 border border-slate-800 rounded-xl text-xs text-slate-400">
                  Esta sesión no tiene bloques de ejercicios registrados.
                </div>
              ) : (
                <div className="space-y-3">
                  {blocks.map((block, idx) => {
                    const blockKey = block.id || `blk_${idx}`;
                    const isBlockDone = completedBlocksSet.has(blockKey);
                    const exList = (Array.isArray(block.exercises) ? block.exercises : (block.exercises ? [block.exercises] : []))
                      .map(normalizeExerciseName)
                      .filter(Boolean);
                    const pct = Number(block.percentage) || 0;
                    const fixedKg = Number(block.fixedWeightKg) || 0;
                    const sessionLooksBulgarian = /b[uú]lgaro|m[aá]ximo\s+diario|\bMD\b/i.test(
                      `${session?.title || ''} ${session?.notes || ''}`
                    );
                    const isDailyMaxBlock = Boolean(
                      block.isDailyMax ||
                      (Array.isArray(block.setDetails) && block.setDetails.some(sd => sd.phase === 'md' || sd.phase === 'backoff')) ||
                      /m[aá]ximo\s+diario|\bMD\b|b[uú]lgaro/i.test(block.notes || '') ||
                      (sessionLooksBulgarian && pct >= 85)
                    );
                    const athleteCustomSetDetails =
                      currentAthlete?.id &&
                      Array.isArray(block.setDetailsByAthlete?.[currentAthlete.id]) &&
                      block.setDetailsByAthlete[currentAthlete.id].length > 0
                        ? block.setDetailsByAthlete[currentAthlete.id]
                        : null;
                    const hasBlockSetDetails = Array.isArray(block.setDetails) && block.setDetails.length > 0;
                    const effectiveSetDetails =
                      athleteCustomSetDetails ||
                      ((block.setScheme === 'variable' || block.setScheme === 'progression' || block.setScheme === 'daily_max' || hasBlockSetDetails) && hasBlockSetDetails
                        ? block.setDetails
                        : (isDailyMaxBlock ? DEFAULT_MD_RAMP : []));
                    const isVariable = effectiveSetDetails.length > 0;

                    return (
                      <div
                        key={blockKey}
                        className={`rounded-xl border p-3.5 transition-all ${
                          isBlockDone
                            ? 'bg-emerald-950/20 border-emerald-500/45'
                            : 'bg-slate-950/70 border-slate-800'
                        }`}
                      >
                        <div className="flex items-start justify-between gap-3">
                          <div className="min-w-0 flex-1 space-y-2">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="text-[10px] font-black uppercase tracking-wider px-2 py-0.5 rounded-md bg-slate-800 text-slate-300">
                                Bloque {idx + 1}
                              </span>
                              {block.supersetTag && (
                                <span className="text-[10px] font-black uppercase tracking-wider px-2 py-0.5 rounded-md bg-amber-500/15 border border-amber-500/35 text-amber-300">
                                  {block.supersetTag}
                                </span>
                              )}
                              {block.velocityTarget && (
                                <span className="inline-flex items-center gap-1 text-[10px] font-mono font-bold px-2 py-0.5 rounded-md bg-sky-500/15 border border-sky-500/35 text-sky-300">
                                  <Gauge className="w-3 h-3" />
                                  <span>VBT &gt; {block.velocityTarget} m/s</span>
                                </span>
                              )}
                            </div>

                            {/* Ejercicios y sus kilos calculados */}
                            <div className="space-y-2">
                              {(exList.length > 0 ? exList : ['Ejercicio sin nombre']).map((exName, eIdx) => {
                                const exKey = `${blockKey}_${eIdx}`;
                                const rmInfo = currentAthlete ? getResolved1RM(currentAthlete.id, exName) : { weight: 0, sourceExercise: null, isFallback: false };
                                const best1RM = rmInfo.weight;
                                const shortRefName = rmInfo.sourceExercise ? rmInfo.sourceExercise.split('(')[0].trim() : '';
                                const latestMD = currentAthlete ? getLatestDailyMax(currentAthlete.id, exName) : null;
                                const activeBaseMode = mdBaseMode[exKey] || (latestMD ? 'last_md' : 'hist_1rm');
                                const workingRef1RM = isDailyMaxBlock
                                  ? (activeBaseMode === 'last_md' && latestMD ? latestMD.weight : (best1RM || latestMD?.weight || 0))
                                  : best1RM;
                                const uniformKg = pct > 0 && best1RM > 0 ? roundToPlate((best1RM * pct) / 100, 2.5) : 0;

                                // Resumen de pesos específicos por atleta presente (para entrenadores en bloques con %1RM)
                                const hasPctSets = isVariable && effectiveSetDetails.some(sd => sd.mode !== 'kg' && Number(sd.value) > 0);
                                const teamAthleteWeights = (isStaffInActiveGym && sessionAttendees.length > 1 && (pct > 0 || hasPctSets))
                                  ? sessionAttendees
                                      .map(ath => {
                                        const athRm = getResolved1RM(ath.id, exName);
                                        if (athRm.weight <= 0) return null;
                                        const shortAth = ath.name?.split(' ')[0] || ath.name;
                                        if (hasPctSets) {
                                          const athSets = (Array.isArray(block.setDetailsByAthlete?.[ath.id]) && block.setDetailsByAthlete[ath.id].length > 0)
                                            ? block.setDetailsByAthlete[ath.id]
                                            : effectiveSetDetails;
                                          const wList = athSets
                                            .map(sd => {
                                              const v = Number(sd.value) || 0;
                                              if (!v) return null;
                                              if (sd.mode === 'kg') return `${v}kg`;
                                              const c = roundToPlate((athRm.weight * v) / 100, 2.5);
                                              return c > 0 ? `${c}kg` : null;
                                            })
                                            .filter(Boolean);
                                          if (wList.length === 0) return null;
                                          const uniq = Array.from(new Set(wList));
                                          const label = uniq.length <= 3 ? uniq.join(' / ') : `${wList[0]} → ${wList[wList.length - 1]}`;
                                          return { id: ath.id, name: shortAth, fullName: ath.name, rm: athRm.weight, isFallback: athRm.isFallback, source: athRm.sourceExercise, label };
                                        }
                                        const kg = roundToPlate((athRm.weight * pct) / 100, 2.5);
                                        return { id: ath.id, name: shortAth, fullName: ath.name, rm: athRm.weight, isFallback: athRm.isFallback, source: athRm.sourceExercise, label: `${kg} kg` };
                                      })
                                      .filter(Boolean)
                                  : [];

                                return (
                                  <div key={eIdx} className="bg-slate-900/90 border border-slate-800/80 rounded-lg p-2.5 space-y-1.5">
                                    <div className="flex flex-wrap items-center justify-between gap-2">
                                      <div className="flex flex-wrap items-center gap-2 min-w-0">
                                        <p className={`text-xs sm:text-sm font-extrabold ${isBlockDone ? 'text-emerald-300 line-through decoration-emerald-500/60' : 'text-white'}`}>
                                          {exName}
                                        </p>
                                        {block.exerciseReps?.[exName] && (
                                          <span className="px-2 py-0.5 rounded-md bg-purple-500/20 border border-purple-500/40 text-purple-200 font-mono text-[10px] font-black shrink-0">
                                            {block.exerciseReps[exName]} reps / serie
                                          </span>
                                        )}
                                      </div>
                                      <div className="flex items-center gap-2">
                                        <span
                                          className={`text-[10px] font-mono ${rmInfo.isFallback ? 'text-sky-300' : 'text-slate-400'}`}
                                          title={rmInfo.isFallback ? `Calculado usando tu 1RM base de ${rmInfo.sourceExercise} (${best1RM} kg)` : undefined}
                                        >
                                          {best1RM > 0
                                            ? (rmInfo.isFallback ? `Ref. ${shortRefName}: ${best1RM} kg` : `1RM: ${best1RM} kg`)
                                            : 'Sin 1RM'}
                                        </span>
                                        {currentAthlete && (
                                          <button
                                            type="button"
                                            onClick={() => {
                                              const k = `${blockKey}_${eIdx}`;
                                              if (quickRmTarget?.key === k) {
                                                setQuickRmTarget(null);
                                              } else {
                                                setQuickRmTarget({ key: k, exercise: exName });
                                                setQuickRmWeight(best1RM > 0 ? String(best1RM) : '');
                                                setQuickRmReps('1');
                                              }
                                            }}
                                            className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-amber-500/15 hover:bg-amber-500/25 border border-amber-500/35 text-[10px] font-extrabold text-amber-300 transition-colors"
                                            title="Registrar peso real levantado o actualizar 1RM sin salir"
                                          >
                                            <TrendingUp className="w-3 h-3 shrink-0" />
                                            <span>Actualizar 1RM</span>
                                          </button>
                                        )}
                                      </div>
                                    </div>

                                    {quickRmTarget?.key === `${blockKey}_${eIdx}` && (
                                      <div className="p-2 rounded-lg bg-slate-950 border border-amber-500/40 flex flex-wrap items-center gap-2 text-xs">
                                        <span className="text-[10px] font-bold text-amber-300">Peso real (kg):</span>
                                        <input
                                          type="number"
                                          step="0.5"
                                          min="1"
                                          value={quickRmWeight}
                                          onChange={e => setQuickRmWeight(e.target.value)}
                                          placeholder="Ej. 105"
                                          className="w-20 bg-slate-900 border border-slate-700 rounded-md px-2 py-1 text-xs font-mono text-white text-center"
                                        />
                                        <span className="text-[10px] font-bold text-slate-400">Reps:</span>
                                        <input
                                          type="number"
                                          min="1"
                                          max="15"
                                          value={quickRmReps}
                                          onChange={e => setQuickRmReps(e.target.value)}
                                          className="w-14 bg-slate-900 border border-slate-700 rounded-md px-2 py-1 text-xs font-mono text-white text-center"
                                        />
                                        {parseFloat(quickRmWeight) > 0 && parseInt(quickRmReps, 10) > 1 && (
                                          <span className="text-[10px] font-mono text-emerald-300">
                                            ≈ {Math.round((parseFloat(quickRmWeight) * (1 + parseInt(quickRmReps, 10) / 30)) * 2) / 2} kg (1RM)
                                          </span>
                                        )}
                                        <button
                                          type="button"
                                          disabled={busyId === 'quick_rm' || !parseFloat(quickRmWeight)}
                                          onClick={() => handleSaveQuickRM(exName)}
                                          className="ml-auto px-2.5 py-1 rounded-md bg-amber-500 hover:bg-amber-400 disabled:opacity-40 text-slate-950 text-[11px] font-black"
                                        >
                                          Guardar 1RM
                                        </button>
                                      </div>
                                    )}

                                    {isDailyMaxBlock && (() => {
                                      const todayMdVal = parseFloat(dailyMaxInputs[exKey]) || 0;
                                      const isNewPR = todayMdVal > 0 && (best1RM === 0 || todayMdVal > best1RM);
                                      const deltaPR = best1RM > 0 && todayMdVal > best1RM
                                        ? Math.round((todayMdVal - best1RM) * 10) / 10
                                        : 0;
                                      const pctOf1RM = best1RM > 0 && todayMdVal > 0
                                        ? Math.round((todayMdVal / best1RM) * 1000) / 10
                                        : 0;
                                      return (
                                        <div className="p-2.5 rounded-xl bg-amber-950/25 border border-amber-500/35 space-y-2 text-[11px]">
                                          <p className="text-amber-200/90 leading-snug">
                                            <strong className="text-amber-300">Protocolo Máximo Diario (MD):</strong>{' '}
                                            Toca el botón <span className="px-1.5 py-0.5 rounded bg-amber-500 text-slate-950 font-black text-[10px]">MD</span> al costado de la última serie limpia que lograste hoy (aunque sea menor a tu 1RM) o anótalo abajo. Ese peso queda guardado como <strong>1RM del día</strong> y será tu referencia para la próxima sesión de MD.
                                          </p>
                                          {latestMD && (
                                            <div className="flex flex-wrap items-center gap-1.5 text-[10px]">
                                              <span className="text-slate-400 font-bold">Base de rampa hoy:</span>
                                              <button
                                                type="button"
                                                onClick={() => setMdBaseMode(prev => ({ ...prev, [exKey]: 'last_md' }))}
                                                className={`px-2 py-0.5 rounded-md border font-bold transition-colors ${
                                                  activeBaseMode === 'last_md'
                                                    ? 'bg-amber-500 border-amber-400 text-slate-950'
                                                    : 'bg-slate-900 border-slate-700 text-slate-300 hover:text-white'
                                                }`}
                                              >
                                                Último MD: {latestMD.weight} kg ({formatShortDate(latestMD.date)})
                                              </button>
                                              {best1RM > 0 && best1RM !== latestMD.weight && (
                                                <button
                                                  type="button"
                                                  onClick={() => setMdBaseMode(prev => ({ ...prev, [exKey]: 'hist_1rm' }))}
                                                  className={`px-2 py-0.5 rounded-md border font-bold transition-colors ${
                                                    activeBaseMode === 'hist_1rm'
                                                      ? 'bg-sky-500 border-sky-400 text-slate-950'
                                                      : 'bg-slate-900 border-slate-700 text-slate-300 hover:text-white'
                                                  }`}
                                                >
                                                  1RM Hist.: {best1RM} kg
                                                </button>
                                              )}
                                            </div>
                                          )}
                                          <div className="flex flex-wrap items-center gap-2">
                                            <span className="font-bold text-slate-300">MD logrado hoy (kg):</span>
                                            <input
                                              type="number"
                                              step="0.5"
                                              min="1"
                                              value={dailyMaxInputs[exKey] ?? ''}
                                              onChange={e =>
                                                setDailyMaxInputs(prev => ({ ...prev, [exKey]: e.target.value }))
                                              }
                                              placeholder={best1RM > 0 ? String(best1RM) : 'Ej. 90'}
                                              className="w-20 bg-slate-900 border border-amber-500/50 rounded-lg px-2 py-1 text-xs font-mono font-bold text-white text-center"
                                            />
                                            {todayMdVal > 0 && (
                                              <span className="px-2 py-1 rounded-lg bg-emerald-500/20 border border-emerald-500/40 text-emerald-300 font-mono font-black">
                                                Back-off 90% MD (2×2): {roundToPlate(todayMdVal * 0.9, 2.5)} kg
                                              </span>
                                            )}
                                            {todayMdVal > 0 && currentAthlete && (
                                              <button
                                                type="button"
                                                disabled={busyId === `md_pr_${exKey}`}
                                                onClick={() => handleSaveDailyMaxRecord(exKey, exName, todayMdVal, best1RM)}
                                                className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg disabled:opacity-50 text-[11px] font-black shadow transition-all active:scale-95 ${
                                                  isNewPR
                                                    ? 'bg-amber-500 hover:bg-amber-400 text-slate-950'
                                                    : 'bg-sky-600 hover:bg-sky-500 text-white'
                                                }`}
                                                title={
                                                  isNewPR
                                                    ? 'Registrar este peso como tu nuevo 1RM oficial en la app'
                                                    : 'Registrar este Máximo Diario en tu historial de evaluación (sin bajar tu 1RM histórico)'
                                                }
                                              >
                                                <Trophy className="w-3.5 h-3.5 shrink-0" />
                                                <span>
                                                  {busyId === `md_pr_${exKey}`
                                                    ? 'Guardando...'
                                                    : isNewPR
                                                      ? (deltaPR > 0 ? `¡Nuevo PR (+${deltaPR} kg)! Guardar 1RM` : 'Guardar como 1RM')
                                                      : `Registrar MD (${pctOf1RM}% 1RM)`}
                                                </span>
                                              </button>
                                            )}
                                          </div>
                                        </div>
                                      );
                                    })()}

                                    {isVariable ? (
                                      <div className="flex flex-wrap gap-1.5 pt-0.5">
                                        {effectiveSetDetails.map((sd, sIdx) => {
                                          const val = Number(sd.value) || 0;
                                          const todayMd = parseFloat(dailyMaxInputs[exKey]) || 0;
                                          const baseRefKg = sd.phase === 'backoff' && todayMd > 0 ? todayMd : workingRef1RM;
                                          const calcKg = sd.mode === 'kg'
                                            ? val
                                            : (baseRefKg > 0 && val > 0 ? roundToPlate((baseRefKg * val) / 100, 2.5) : 0);
                                          const isMarkedAsTodayMd = isDailyMaxBlock && sd.phase !== 'backoff' && todayMd > 0 && calcKg > 0 && Math.abs(todayMd - calcKg) < 0.01;
                                          const chipBorder = isMarkedAsTodayMd
                                            ? 'border-amber-400 bg-amber-500/25 ring-1 ring-amber-400/50'
                                            : sd.phase === 'pr'
                                              ? 'border-purple-500/60 bg-purple-950/35'
                                              : sd.phase === 'md'
                                                ? 'border-amber-500/60 bg-amber-950/30'
                                                : sd.phase === 'backoff'
                                                  ? 'border-emerald-500/50 bg-emerald-950/25'
                                                  : 'border-slate-800 bg-slate-950';
                                          return (
                                            <div
                                              key={sIdx}
                                              className={`px-2 py-1 rounded-lg border text-[11px] font-mono flex items-center gap-1.5 ${chipBorder}`}
                                            >
                                              <span className={sd.phase === 'pr' ? 'text-purple-300 font-black' : sd.phase === 'md' ? 'text-amber-300 font-black' : sd.phase === 'backoff' ? 'text-emerald-300 font-black' : 'text-slate-500'}>
                                                {sd.phase === 'pr' ? 'PR' : sd.phase === 'md' ? 'MD' : sd.phase === 'backoff' ? `BO${sIdx + 1}` : `S${sIdx + 1}`}:
                                              </span>
                                              <span className="text-slate-200 font-bold">{sd.reps}r</span>
                                              <span className={sd.phase === 'pr' ? 'text-purple-300' : sd.phase === 'md' ? 'text-amber-300' : sd.phase === 'backoff' ? 'text-emerald-300' : 'text-sky-400'}>
                                                @{val}{sd.mode === 'kg' ? 'kg' : (sd.phase === 'backoff' ? '% MD' : '%')}
                                              </span>
                                              {sd.mode !== 'kg' && calcKg > 0 && (
                                                <span className="px-1.5 py-0.5 rounded bg-emerald-500/20 text-emerald-300 font-black">
                                                  {calcKg} kg
                                                </span>
                                              )}
                                              {isDailyMaxBlock && sd.phase !== 'backoff' && currentAthlete && calcKg > 0 && (
                                                <button
                                                  type="button"
                                                  disabled={busyId === `md_pr_${exKey}`}
                                                  onClick={() => handleSaveDailyMaxRecord(exKey, exName, calcKg, best1RM)}
                                                  className={`ml-0.5 px-1.5 py-0.5 rounded text-[9px] font-black transition-all active:scale-95 ${
                                                    isMarkedAsTodayMd
                                                      ? 'bg-amber-400 text-slate-950'
                                                      : 'bg-amber-500/20 hover:bg-amber-500 text-amber-300 hover:text-slate-950 border border-amber-500/40'
                                                  }`}
                                                  title={`Marcar ${calcKg} kg como tu Máximo Diario (1RM del día) y recalcular 90% MD`}
                                                >
                                                  {isMarkedAsTodayMd ? 'MD ✓' : 'MD'}
                                                </button>
                                              )}
                                            </div>
                                          );
                                        })}
                                      </div>
                                    ) : (
                                      <div className="flex flex-wrap items-center gap-2 text-xs">
                                        <span className="px-2 py-0.5 rounded-md bg-slate-950 border border-slate-800 font-mono text-slate-200 font-bold">
                                          {block.sets || 3} × {block.reps || 5}
                                        </span>
                                        {fixedKg > 0 ? (
                                          <span className="px-2.5 py-0.5 rounded-md bg-emerald-500/15 border border-emerald-500/40 font-mono font-black text-emerald-300">
                                            Carga fija: {fixedKg} kg
                                          </span>
                                        ) : pct > 0 ? (
                                          <>
                                            <span className="font-mono font-bold text-sky-300">
                                              @ {pct}% 1RM
                                            </span>
                                            {uniformKg > 0 ? (
                                              <span className="px-2.5 py-0.5 rounded-md bg-emerald-500/20 border border-emerald-500/45 font-mono font-black text-emerald-300">
                                                {uniformKg} kg
                                              </span>
                                            ) : (
                                              <span className="text-[11px] text-amber-400 italic">
                                                Registra tu 1RM para auto-calcular kg
                                              </span>
                                            )}
                                          </>
                                        ) : block.intensity ? (
                                          <span className="text-slate-300 text-xs">{block.intensity}</span>
                                        ) : null}
                                      </div>
                                    )}

                                    {/* Resumen de pesos por atleta presente (para vista de entrenador en cualquier bloque con %1RM) */}
                                    {teamAthleteWeights.length > 0 && (
                                      <div className="flex flex-wrap items-center gap-1.5 pt-1 border-t border-slate-800/70">
                                        <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wide">
                                          Por atleta:
                                        </span>
                                        {teamAthleteWeights.map(tw => {
                                          const isSelectedAth = currentAthlete?.id === tw.id;
                                          return (
                                            <button
                                              key={tw.id}
                                              type="button"
                                              onClick={() => setSelectedAthleteId(tw.id)}
                                              title={`${tw.fullName} — ${tw.isFallback ? `Ref. 1RM ${tw.source}` : '1RM'}: ${tw.rm} kg`}
                                              className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md border text-[10px] font-mono font-bold transition-colors ${
                                                isSelectedAth
                                                  ? 'bg-emerald-500/25 border-emerald-400/70 text-emerald-200'
                                                  : 'bg-slate-950/80 border-slate-700/80 text-emerald-300 hover:border-emerald-500/50'
                                              }`}
                                            >
                                              <span className="font-sans text-slate-200">{tw.name}:</span>
                                              <span>{tw.label}</span>
                                            </button>
                                          );
                                        })}
                                      </div>
                                    )}

                                    {/* Peso real usado en accesorios / ejercicios sin 1RM (recordatorio automático) */}
                                    {!isDailyMaxBlock && pct === 0 && currentAthlete && (() => {
                                      const exNormKey = exName.trim().toLowerCase();
                                      const prevUsed = lastUsedWeightByExercise.get(exNormKey);
                                      return (
                                        <div className="flex flex-wrap items-center gap-2 pt-1 text-[11px]">
                                          <span className="text-slate-400 font-semibold">Peso usado hoy (kg):</span>
                                          <input
                                            type="text"
                                            value={actualWeightInputs[exNormKey] ?? ''}
                                            onChange={e =>
                                              setActualWeightInputs(prev => ({ ...prev, [exNormKey]: e.target.value }))
                                            }
                                            placeholder={prevUsed ? `${prevUsed}` : 'Ej. 20'}
                                            className="w-20 bg-slate-900 border border-slate-700 rounded-md px-2 py-0.5 text-xs font-mono font-bold text-white text-center focus:outline-none focus:border-emerald-500"
                                          />
                                          {prevUsed && (
                                            <span className="px-2 py-0.5 rounded-md bg-slate-900 border border-slate-700 text-sky-300 font-mono text-[10px] font-bold">
                                              Último: {prevUsed} kg
                                            </span>
                                          )}
                                        </div>
                                      );
                                    })()}
                                  </div>
                                );
                              })}
                            </div>

                            {block.notes && (
                              <p className="text-[11px] text-slate-400 italic">
                                Nota: {block.notes}
                              </p>
                            )}
                          </div>

                          {/* Botón Check del Bloque */}
                          <button
                            type="button"
                            disabled={!currentAthlete || busyId === blockKey}
                            onClick={() => handleToggleBlock(blockKey)}
                            className={`shrink-0 flex flex-col items-center justify-center gap-1 px-2.5 py-2 rounded-xl border text-[10px] font-black transition-all active:scale-95 ${
                              isBlockDone
                                ? 'bg-emerald-500/20 border-emerald-500/50 text-emerald-300'
                                : 'bg-slate-900 hover:bg-slate-800 border-slate-700 text-slate-300'
                            }`}
                            title={isBlockDone ? 'Desmarcar bloque' : 'Marcar bloque completado'}
                          >
                            {isBlockDone ? (
                              <CheckSquare className="w-4 h-4 text-emerald-400" />
                            ) : (
                              <Square className="w-4 h-4 text-slate-500" />
                            )}
                            <span>{isBlockDone ? 'Listo' : 'Check'}</span>
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}

              {/* Notas extra del atleta / entrenador para esta ejecución */}
              {currentAthlete && (
                <div className="bg-slate-950/70 border border-slate-800 rounded-xl p-3.5 space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <label className="text-[10px] font-black uppercase tracking-wider text-sky-400">
                      Notas o sensaciones de la sesión (opcional)
                    </label>
                    {notesInput.trim() !== (currentCompletion?.notes || '') && (
                      <button
                        type="button"
                        disabled={busyId === 'notes'}
                        onClick={async () => {
                          setBusyId('notes');
                          try {
                            await toggleSessionCompletion(session.id, currentAthlete.id, {
                              completed: Boolean(currentCompletion?.completed),
                              completedDate: currentCompletion?.completedDate || toLocalISODate(new Date()),
                              completedBlocks: Array.from(completedBlocksSet),
                              sRpe: sRpeInput ? Number(sRpeInput) : (currentCompletion?.sRpe || null),
                              notes: notesInput.trim(),
                              dailyMaxByExercise: dailyMaxInputs,
                              actualWeightsByExercise: actualWeightInputs,
                              silent: false
                            });
                          } finally {
                            setBusyId(null);
                          }
                        }}
                        className="px-2.5 py-1 rounded-lg bg-sky-600 hover:bg-sky-500 text-white text-[10px] font-bold"
                      >
                        Guardar nota
                      </button>
                    )}
                  </div>
                  <textarea
                    rows={2}
                    value={notesInput}
                    onChange={e => setNotesInput(e.target.value)}
                    placeholder="Ej. Subí 2.5 kg en sentadilla, barra muy rápida / molestia leve en rodilla..."
                    className="w-full bg-slate-900 border border-slate-700 rounded-lg px-2.5 py-1.5 text-xs text-slate-200 focus:outline-none focus:border-sky-500 resize-none"
                  />
                </div>
              )}

              {/* Estado / Check-In Wellness de la sesión (siempre visible para confirmar guardado tras recargar) */}
              {currentAthlete && typeof addWellnessLog === 'function' && (() => {
                const wLog = sessionWellnessLog;
                const wVals = wLog
                  ? [wLog.sleep, wLog.fatigue, wLog.stress, wLog.doms, wLog.mood, wLog.hydration]
                      .map(v => Number(v))
                      .filter(v => !Number.isNaN(v) && v > 0)
                  : [];
                const savedReadinessPct = wVals.length > 0
                  ? Math.round((wVals.reduce((a, b) => a + b, 0) / (wVals.length * 5)) * 100)
                  : null;

                return (
                  <div className={`rounded-xl p-3.5 space-y-2.5 border ${
                    wLog
                      ? 'bg-emerald-950/25 border-emerald-500/45'
                      : 'bg-emerald-950/15 border-emerald-500/30'
                  }`}>
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2 text-xs">
                        {wLog ? (
                          <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                        ) : (
                          <Activity className="w-4 h-4 text-emerald-400 shrink-0" />
                        )}
                        <span className="font-bold text-emerald-300">
                          {wLog
                            ? `Wellness registrado (${currentAthlete.name})${savedReadinessPct !== null ? ` · Readiness ${savedReadinessPct}%` : ''}`
                            : `Check-In Wellness pendiente (${currentAthlete.name})`}
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          if (!showQuickWellness && wLog) {
                            setQuickWellness({
                              sleep: Number(wLog.sleep) || 4,
                              energy: Number(wLog.fatigue) || 4,
                              stress: Number(wLog.stress) || 4,
                              soreness: Number(wLog.doms) || 4,
                              mood: Number(wLog.mood) || 4,
                              hydration: Number(wLog.hydration) || 4
                            });
                          }
                          setShowQuickWellness(prev => !prev);
                        }}
                        className={`px-2.5 py-1 rounded-lg text-[11px] font-black ${
                          wLog
                            ? 'bg-slate-800 hover:bg-slate-700 text-emerald-300 border border-emerald-500/35'
                            : 'bg-emerald-600 hover:bg-emerald-500 text-white'
                        }`}
                      >
                        {showQuickWellness ? 'Cerrar' : (wLog ? 'Editar / Actualizar' : 'Completar Wellness')}
                      </button>
                    </div>

                    {wLog && !showQuickWellness && (
                      <div className="flex flex-wrap gap-1.5 text-[10px] font-mono text-slate-300 pt-1 border-t border-emerald-500/20">
                        <span className="px-2 py-0.5 rounded bg-slate-950/80 border border-slate-800">Sueño: <strong className="text-emerald-300">{wLog.sleep ?? '-'}/5</strong></span>
                        <span className="px-2 py-0.5 rounded bg-slate-950/80 border border-slate-800">Energía: <strong className="text-emerald-300">{wLog.fatigue ?? '-'}/5</strong></span>
                        <span className="px-2 py-0.5 rounded bg-slate-950/80 border border-slate-800">Estrés: <strong className="text-emerald-300">{wLog.stress ?? '-'}/5</strong></span>
                        <span className="px-2 py-0.5 rounded bg-slate-950/80 border border-slate-800">DOMS: <strong className="text-emerald-300">{wLog.doms ?? '-'}/5</strong></span>
                        <span className="px-2 py-0.5 rounded bg-slate-950/80 border border-slate-800">Ánimo: <strong className="text-emerald-300">{wLog.mood ?? '-'}/5</strong></span>
                        <span className="px-2 py-0.5 rounded bg-slate-950/80 border border-slate-800">Hidrat.: <strong className="text-emerald-300">{wLog.hydration ?? '-'}/5</strong></span>
                      </div>
                    )}

                    {showQuickWellness && (
                      <div className="space-y-2.5 pt-2 border-t border-emerald-500/20">
                        <p className="text-[11px] text-slate-300 leading-snug">
                          <strong className="text-emerald-300">Escala 1 a 5:</strong>{' '}
                          <span className="text-red-300 font-bold">1 = Muy mal / Peor estado</span> ·{' '}
                          <span className="text-emerald-300 font-bold">5 = Óptimo / Mejor estado</span>
                        </p>
                        <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                          {[
                            { key: 'sleep', label: 'Sueño', low: '1: Mal', high: '5: Excelente' },
                            { key: 'energy', label: 'Energía', low: '1: Agotado', high: '5: A tope' },
                            { key: 'stress', label: 'Estrés', low: '1: Alto', high: '5: Relajado' },
                            { key: 'soreness', label: 'Músculos (DOMS)', low: '1: Adolorido', high: '5: Fresco' },
                            { key: 'mood', label: 'Ánimo', low: '1: Bajo', high: '5: Motivado' },
                            { key: 'hydration', label: 'Hidratación', low: '1: Baja', high: '5: Óptima' }
                          ].map(item => (
                            <div key={item.key} className="bg-slate-950/70 border border-slate-800 rounded-lg p-2 space-y-1.5">
                              <span className="text-[11px] font-bold text-slate-200 block">{item.label}</span>
                              <div className="grid grid-cols-5 gap-1">
                                {[1, 2, 3, 4, 5].map(val => (
                                  <button
                                    key={val}
                                    type="button"
                                    onClick={() => setQuickWellness(prev => ({ ...prev, [item.key]: val }))}
                                    className={`py-1 rounded text-[10px] font-black transition-colors ${
                                      quickWellness[item.key] === val
                                        ? 'bg-emerald-500 text-slate-950'
                                        : 'bg-slate-900 text-slate-400 hover:text-white'
                                    }`}
                                  >
                                    {val}
                                  </button>
                                ))}
                              </div>
                              <div className="flex items-center justify-between text-[9px] text-slate-400">
                                <span>{item.low}</span>
                                <span>{item.high}</span>
                              </div>
                            </div>
                          ))}
                        </div>
                        <div className="flex justify-end">
                          <button
                            type="button"
                            disabled={busyId === 'quick_wellness'}
                            onClick={handleSaveQuickWellness}
                            className="px-3.5 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white text-xs font-black"
                          >
                            {busyId === 'quick_wellness' ? 'Guardando...' : 'Guardar Wellness'}
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                );
              })()}

              {session.notes && (
                <div className="bg-slate-950/60 border border-slate-800 rounded-xl p-3 text-xs text-slate-300">
                  <span className="text-[10px] font-black uppercase tracking-wider text-slate-400 block mb-1">
                    Indicaciones generales del entrenador
                  </span>
                  {session.notes}
                </div>
              )}
            </>
          ) : (
            /* PESTAÑA 2: CUMPLIMIENTO DEL EQUIPO (Solo Staff) */
            <div className="space-y-4">
              <div className="bg-slate-950/70 border border-slate-800 rounded-xl p-4 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <p className="text-xs font-black text-white">Adherencia de esta sesión</p>
                    <p className="text-[11px] text-slate-400">
                      {completedAthletesCount} de {totalAthletes} atletas marcaron la sesión completada
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    {sessionAttendees.length > 0 && (
                      <button
                        type="button"
                        disabled={busyId === 'mark_all'}
                        onClick={() => handleMarkAllPresent(completedAthletesCount < totalAthletes)}
                        className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-[11px] font-black transition-all active:scale-95 disabled:opacity-50 ${
                          completedAthletesCount < totalAthletes
                            ? 'bg-emerald-600 hover:bg-emerald-500 text-white shadow'
                            : 'bg-slate-800 hover:bg-red-900/40 text-slate-300 hover:text-red-300 border border-slate-700'
                        }`}
                      >
                        <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                        <span>
                          {busyId === 'mark_all'
                            ? 'Guardando...'
                            : completedAthletesCount < totalAthletes
                              ? 'Marcar Todos Presentes'
                              : 'Desmarcar Todos'}
                        </span>
                      </button>
                    )}
                    <span className={`text-xl font-black font-mono ${
                      compliancePct >= 80 ? 'text-emerald-400' : compliancePct >= 40 ? 'text-amber-400' : 'text-slate-400'
                    }`}>
                      {compliancePct}%
                    </span>
                  </div>
                </div>
                <div className="w-full h-2.5 bg-slate-800 rounded-full overflow-hidden">
                  <div
                    className={`h-full transition-all duration-300 ${
                      compliancePct >= 80 ? 'bg-emerald-500' : compliancePct >= 40 ? 'bg-amber-500' : 'bg-red-500'
                    }`}
                    style={{ width: `${compliancePct}%` }}
                  />
                </div>
              </div>

              {/* Selector de Ejercicio + Guardado Masivo de MD / Peso (kg) por Atleta */}
              {sessionAllExercises.length > 0 && sessionAttendees.length > 0 && (() => {
                const activeEx =
                  sessionAllExercises.find(e => e.exKey === teamActiveExKey) || sessionAllExercises[0];
                const pendingCount = sessionAttendees.filter(ath => {
                  const raw = teamMdInputs[`${ath.id}__${activeEx.exKey}`];
                  return parseFloat(raw) > 0;
                }).length;

                return (
                  <div className="p-3.5 rounded-xl bg-amber-950/20 border border-amber-500/35 space-y-2">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2 min-w-0">
                        <Trophy className="w-4 h-4 text-amber-400 shrink-0" />
                        <span className="text-xs font-black text-amber-300">
                          Registrar MD / Peso logrado (kg) por atleta
                        </span>
                      </div>
                      {pendingCount > 0 && (
                        <button
                          type="button"
                          disabled={busyId === 'save_all_team_md'}
                          onClick={() => handleSaveAllTeamMDs(activeEx)}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 text-[11px] font-black shadow transition-all active:scale-95 disabled:opacity-50"
                        >
                          <Trophy className="w-3.5 h-3.5 shrink-0" />
                          <span>
                            {busyId === 'save_all_team_md'
                              ? 'Guardando todos...'
                              : `Guardar Todos (${pendingCount})`}
                          </span>
                        </button>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-[11px] font-bold text-slate-400">Ejercicio:</span>
                      <select
                        value={activeEx.exKey}
                        onChange={e => setTeamActiveExKey(e.target.value)}
                        className="flex-1 min-w-[180px] bg-slate-900 border border-slate-700 rounded-lg px-2.5 py-1.5 text-xs font-bold text-white"
                      >
                        {sessionAllExercises.map(ex => (
                          <option key={ex.exKey} value={ex.exKey}>
                            {ex.exName}{ex.isMD ? ' (MD)' : ''}
                          </option>
                        ))}
                      </select>
                    </div>
                    <p className="text-[10px] text-slate-400">
                      Funciona aunque el atleta no tenga 1RM previo o hayan trabajado en kg libres con distintos pesos.
                    </p>
                  </div>
                );
              })()}

              {sessionAttendees.length === 0 ? (
                <div className="p-8 text-center bg-slate-950/40 border border-slate-800 rounded-xl text-xs text-slate-400">
                  No hay atletas asignados en esta sede todavía.
                </div>
              ) : (
                <div className="space-y-2">
                  {sessionAttendees.map(ath => {
                    const comp = completionsMap[ath.id];
                    const done = Boolean(comp?.completed);
                    const justified = Boolean(comp?.justified || comp?.status === 'justified');
                    const blocksDoneCount = Array.isArray(comp?.completedBlocks) ? comp.completedBlocks.length : 0;

                    return (
                      <div
                        key={ath.id}
                        className={`p-3 rounded-xl border transition-all space-y-2.5 ${
                          done
                            ? 'bg-emerald-950/15 border-emerald-500/35'
                            : justified
                              ? 'bg-sky-950/15 border-sky-500/35'
                              : 'bg-slate-950/70 border-slate-800'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-3">
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center gap-2">
                              {done ? (
                                <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                              ) : justified ? (
                                <ShieldAlert className="w-4 h-4 text-sky-400 shrink-0" />
                              ) : (
                                <Circle className="w-4 h-4 text-slate-600 shrink-0" />
                              )}
                              <p className="text-xs sm:text-sm font-bold text-white truncate">{ath.name}</p>
                            </div>
                            <div className="flex flex-wrap items-center gap-2 mt-1 pl-6 text-[11px] text-slate-400">
                              {done ? (
                                <span className="text-emerald-300 font-semibold">
                                  Completada el {formatShortDate(comp.completedDate)}
                                </span>
                              ) : justified ? (
                                <span className="text-sky-300 font-semibold">
                                  Justificada ({comp.justifyReason || 'Justificada'}) · {formatShortDate(comp.completedDate)}
                                </span>
                              ) : (
                                <span className="text-amber-400/90">Pendiente</span>
                              )}
                              <span>•</span>
                              <span>Bloques: {blocksDoneCount}/{blocks.length}</span>
                              {comp?.sRpe && (
                                <>
                                  <span>•</span>
                                  <span className="text-sky-300 font-mono font-bold">sRPE {comp.sRpe}/10</span>
                                </>
                              )}
                            </div>
                            {comp?.notes && (
                              <p className="text-[11px] text-slate-300 italic mt-1 pl-6">
                                «{comp.notes}»
                              </p>
                            )}
                          </div>

                          <div className="flex items-center gap-1.5 shrink-0">
                            <button
                              type="button"
                              onClick={() => {
                                setSelectedAthleteId(ath.id);
                                setActiveTab('execution');
                              }}
                              className="px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 text-[11px] font-bold transition-colors"
                            >
                              Ver kilos
                            </button>
                            <button
                              type="button"
                              disabled={busyId === ath.id}
                              onClick={() => handleToggleWholeSession(ath.id, !done)}
                              className={`px-3 py-1.5 rounded-lg text-[11px] font-extrabold transition-all active:scale-95 ${
                                done
                                  ? 'bg-slate-800 hover:bg-red-900/50 text-slate-300 hover:text-red-300 border border-slate-700'
                                  : 'bg-emerald-600 hover:bg-emerald-500 text-white'
                              }`}
                            >
                              {done ? 'Desmarcar' : 'Marcar'}
                            </button>
                          </div>
                        </div>

                        {/* Carga rápida de Máximo Diario (MD) / Peso real (kg) del ejercicio elegido */}
                        {sessionAllExercises.length > 0 && (() => {
                          const targetEx =
                            sessionAllExercises.find(e => e.exKey === teamActiveExKey) || sessionAllExercises[0];
                          const { exKey, exName } = targetEx;
                          const mapKey = `${ath.id}__${exKey}`;
                          const savedVal = comp?.dailyMaxByExercise?.[exKey] ?? comp?.actualWeightsByExercise?.[exName.toLowerCase()] ?? '';
                          const rawVal = teamMdInputs[mapKey] !== undefined ? teamMdInputs[mapKey] : savedVal;
                          const rawReps = teamRepsInputs[mapKey] !== undefined ? teamRepsInputs[mapKey] : '1';
                          const numVal = parseFloat(rawVal) || 0;
                          const numReps = Math.max(1, parseInt(rawReps, 10) || 1);
                          const est1RM = numVal > 0 && numReps > 1 ? Math.round((numVal * (1 + numReps / 30)) * 2) / 2 : numVal;
                          const bestAthRM = getBest1RM(ath.id, exName);
                          const isFirstRM = bestAthRM === 0;
                          const isPR = est1RM > 0 && (isFirstRM || est1RM > bestAthRM);
                          const pctOf1RM = bestAthRM > 0 && est1RM > 0 ? Math.round((est1RM / bestAthRM) * 1000) / 10 : 0;
                          const rowBusy = busyId === `team_md_${ath.id}_${exKey}`;

                          return (
                            <div className="pl-2 sm:pl-6 pt-2 border-t border-slate-800/80 flex flex-wrap items-center gap-2 text-[11px]">
                              <span className="font-bold text-amber-300 truncate max-w-[150px]" title={exName}>
                                {exName}:
                              </span>
                              <div className="flex items-center gap-1">
                                <input
                                  type="number"
                                  step="0.5"
                                  min="1"
                                  value={rawVal}
                                  onChange={e =>
                                    setTeamMdInputs(prev => ({ ...prev, [mapKey]: e.target.value }))
                                  }
                                  placeholder={bestAthRM > 0 ? `1RM ${bestAthRM}` : 'kg hoy'}
                                  className="w-20 bg-slate-900 border border-amber-500/40 rounded-lg px-2 py-1 text-xs font-mono font-bold text-white text-center"
                                />
                                <span className="text-[10px] text-slate-400 font-bold">kg ×</span>
                                <input
                                  type="number"
                                  min="1"
                                  max="15"
                                  value={rawReps}
                                  onChange={e =>
                                    setTeamRepsInputs(prev => ({ ...prev, [mapKey]: e.target.value }))
                                  }
                                  className="w-12 bg-slate-900 border border-slate-700 rounded-lg px-1.5 py-1 text-xs font-mono font-bold text-white text-center"
                                  title="Repeticiones logradas con ese peso (1 = Máximo Diario / 1RM directo)"
                                />
                                <span className="text-[10px] text-slate-400">rep</span>
                              </div>

                              {numVal > 0 && (
                                <span className="text-[10px] font-mono text-emerald-300 font-bold">
                                  {numReps > 1 ? `≈${est1RM}kg` : `90%: ${roundToPlate(numVal * 0.9, 2.5)}kg`}
                                </span>
                              )}

                              {numVal > 0 && (
                                <button
                                  type="button"
                                  disabled={rowBusy}
                                  onClick={() => handleSaveAthleteTeamMD(ath, exKey, exName, numVal, numReps)}
                                  className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[10px] font-black transition-all active:scale-95 disabled:opacity-50 ${
                                    isPR
                                      ? 'bg-amber-500 hover:bg-amber-400 text-slate-950'
                                      : 'bg-sky-600 hover:bg-sky-500 text-white'
                                  }`}
                                >
                                  <Trophy className="w-3 h-3 shrink-0" />
                                  <span>
                                    {rowBusy
                                      ? 'Guardando...'
                                      : isFirstRM
                                        ? 'Guardar 1er RM/MD'
                                        : isPR
                                          ? 'Guardar PR'
                                          : `Guardar MD (${pctOf1RM}%)`}
                                  </span>
                                </button>
                              )}
                            </div>
                          );
                        })()}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}
        </div>

        {/* Pie fijo */}
        <div className="shrink-0 px-5 py-3.5 border-t border-slate-800 bg-slate-950/80 flex flex-wrap items-center justify-between gap-3">
          {activeTab === 'execution' && currentAthlete ? (
            <>
              {/* Selector rápido de motivo al justificar */}
              {showJustifyPicker && (
                <div className="w-full flex flex-wrap items-center gap-1.5 pb-2 border-b border-slate-800">
                  <span className="text-[10px] font-black uppercase text-sky-400 mr-1">Motivo:</span>
                  {JUSTIFY_REASONS.map(reason => (
                    <button
                      key={reason}
                      type="button"
                      disabled={busyId === 'justify'}
                      onClick={() => handleJustifySession(reason)}
                      className="px-2.5 py-1 rounded-lg bg-sky-500/15 hover:bg-sky-500/30 border border-sky-500/40 text-[11px] font-bold text-sky-200 transition-colors"
                    >
                      {reason}
                    </button>
                  ))}
                  <button
                    type="button"
                    onClick={() => setShowJustifyPicker(false)}
                    className="ml-auto text-[11px] text-slate-400 hover:text-white px-2 py-1"
                  >
                    Cancelar
                  </button>
                </div>
              )}

              <div className="flex items-center gap-2">
                <Activity className="w-4 h-4 text-sky-400 shrink-0" />
                <label className="text-[11px] font-bold text-slate-300 whitespace-nowrap">
                  sRPE (1–10):
                </label>
                <input
                  type="number"
                  min="1"
                  max="10"
                  placeholder="Ej. 7"
                  value={sRpeInput}
                  onChange={e => setSRpeInput(e.target.value)}
                  className="w-16 bg-slate-900 border border-slate-700 rounded-lg px-2 py-1 text-xs font-mono text-white text-center focus:outline-none focus:border-sky-500"
                />
              </div>

              <div className="flex items-center gap-2">
                {!isCurrentDone && (
                  <button
                    type="button"
                    onClick={() => setShowJustifyPicker(prev => !prev)}
                    className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold border transition-all ${
                      isCurrentJustified
                        ? 'bg-sky-500/20 border-sky-400 text-sky-200'
                        : 'bg-slate-800 hover:bg-slate-700 border-slate-700 text-slate-300'
                    }`}
                    title="Marcar sesión como justificada (partido, viaje o molestia) sin afectar adherencia"
                  >
                    <ShieldAlert className="w-3.5 h-3.5 shrink-0" />
                    <span>Justificar</span>
                  </button>
                )}

                <button
                  type="button"
                  disabled={busyId === currentAthlete.id}
                  onClick={() => handleToggleWholeSession(currentAthlete.id, !isCurrentDone)}
                  className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-black transition-all active:scale-95 ${
                    isCurrentDone
                      ? 'bg-slate-800 hover:bg-red-900/40 text-slate-200 hover:text-red-300 border border-slate-700'
                      : 'bg-emerald-600 hover:bg-emerald-500 text-white shadow-lg shadow-emerald-900/30'
                  }`}
                >
                  <CheckCircle2 className="w-4 h-4 shrink-0" />
                  <span>
                    {isCurrentDone
                      ? 'Desmarcar Cumplimiento'
                      : 'Marcar Sesión Completada (Hoy)'}
                  </span>
                </button>
              </div>
            </>
          ) : (
            <div className="w-full flex items-center justify-between">
              <span className="text-xs text-slate-400">
                Haz clic en Marcar para registrar asistencia sin teléfono.
              </span>
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-white text-xs font-bold"
              >
                Cerrar
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
