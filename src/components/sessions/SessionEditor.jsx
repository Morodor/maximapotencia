import React, { useState, useMemo, useEffect } from 'react';
import { useApp } from '../../context/AppContext';
import { PlateVisualizer } from '../common/PlateVisualizer';
import { ExerciseSearchSelect } from '../common/ExerciseSearchSelect';
import { toLocalISODate } from '../../utils/dateUtils';
import { isSameExercise, resolveAthlete1RM } from '../../utils/vbtAnalysis';
import { 
  ArrowLeft, 
  Save, 
  Plus, 
  Trash2, 
  CheckSquare, 
  Square, 
  Edit3, 
  X, 
  Check, 
  Calendar, 
  Layers,
  Copy,
  BookmarkPlus,
  FolderOpen,
  Calculator,
  Dumbbell,
  Activity,
  AlertTriangle,
  HeartPulse
} from 'lucide-react';

const TEMPLATES_STORAGE_KEY = 'mp_session_templates';
const PERCENTAGE_PRESETS = [70, 75, 80, 85, 90, 95];
const FIXED_KG_PRESETS = [20, 40, 60, 80, 100, 120];

const normalizeExerciseName = (ex) => {
  if (!ex) return '';
  if (typeof ex === 'string') return ex;
  if (typeof ex === 'object') {
    return ex.name || ex.exercise || ex.title || ex.label || '';
  }
  return String(ex);
};

const normalizeBlockExercises = (rawExercises) => {
  const arr = Array.isArray(rawExercises) ? rawExercises : (rawExercises ? [rawExercises] : []);
  return arr.map(normalizeExerciseName).filter(Boolean);
};

// Alerta clínica activa: Limitado/Rehab, restricciones vigentes o alguna lesión NO recuperada
const hasActiveClinicalAlert = (a) =>
  a?.clinicalStatus === 'rehab' ||
  a?.clinicalStatus === 'limited' ||
  (Array.isArray(a?.restrictedExercises) && a.restrictedExercises.length > 0) ||
  (Array.isArray(a?.injuries) && a.injuries.some(i => i && i.status !== 'resolved'));

export const SessionEditor = ({ sessionToEdit = null, sessionToDuplicate = null, initialDate = null, onBack }) => {
  const { athletes, groups, exercises, rmRecords, wellnessLogs = [], addSession, updateSession, addWellnessLog, addRMRecord, showNotification } = useApp();
  const isEditing = Boolean(sessionToEdit);
  const isDuplicating = Boolean(sessionToDuplicate && !sessionToEdit);
  const sourceSession = sessionToEdit || sessionToDuplicate;

  const [sessionTitle, setSessionTitle] = useState(() => {
    if (isEditing) return sessionToEdit.title || '';
    if (isDuplicating && sessionToDuplicate?.title) {
      return `${sessionToDuplicate.title} (Copia)`;
    }
    return '';
  });

  const [date, setDate] = useState(() => {
    if (isEditing && sessionToEdit?.date) {
      return toLocalISODate(sessionToEdit.date);
    }
    if (initialDate) {
      return toLocalISODate(initialDate);
    }
    return toLocalISODate(new Date());
  });

  const [selectedAttendees, setSelectedAttendees] = useState(() => {
    if (sourceSession?.attendees && Array.isArray(sourceSession.attendees)) {
      return sourceSession.attendees;
    }
    return athletes.map(a => a.id);
  });

  const [sessionBlocks, setSessionBlocks] = useState(() => {
    if (sourceSession?.blocks && Array.isArray(sourceSession.blocks)) {
      return sourceSession.blocks.map((b, i) => ({
        id: isDuplicating ? (Date.now() + i) : (b?.id || (Date.now() + i)),
        exercises: normalizeBlockExercises(b?.exercises),
        notes: typeof b?.notes === 'string' ? b.notes : '',
        sets: b?.sets || '',
        reps: b?.reps || '',
        setScheme: b?.setScheme || (Array.isArray(b?.setDetails) && b.setDetails.length > 0 ? 'variable' : 'uniform'),
        setDetails: Array.isArray(b?.setDetails) ? b.setDetails : [],
        setDetailsByAthlete: b?.setDetailsByAthlete && typeof b.setDetailsByAthlete === 'object' ? b.setDetailsByAthlete : {},
        isDailyMax: Boolean(b?.isDailyMax),
        percentage: b?.percentage || '',
        fixedWeightKg: b?.fixedWeightKg || '',
        supersetTag: b?.supersetTag || '',
        exerciseReps: b?.exerciseReps && typeof b.exerciseReps === 'object' ? { ...b.exerciseReps } : {}
      }));
    }
    if (sourceSession?.exercises && Array.isArray(sourceSession.exercises)) {
      return [{
        id: Date.now(),
        exercises: normalizeBlockExercises(sourceSession.exercises),
        notes: '',
        sets: '',
        reps: '',
        setScheme: 'uniform',
        setDetails: [],
        percentage: ''
      }];
    }
    return [];
  });

  // Estado para creación o edición de un bloque individual
  const [editingBlockId, setEditingBlockId] = useState(null);
  const [currentBlockExercises, setCurrentBlockExercises] = useState([]);
  const [exerciseRepsByName, setExerciseRepsByName] = useState({});
  const [selectedExercise, setSelectedExercise] = useState('');
  const [sessionNotes, setSessionNotes] = useState('');
  const [setScheme, setSetScheme] = useState('uniform'); // 'uniform' | 'variable'
  const [isDailyMaxBlock, setIsDailyMaxBlock] = useState(false);
  const [blockSets, setBlockSets] = useState('4');
  const [blockReps, setBlockReps] = useState('5');
  const [setDetails, setSetDetails] = useState([
    { reps: '5', mode: 'pct', value: '70' },
    { reps: '4', mode: 'pct', value: '75' },
    { reps: '3', mode: 'pct', value: '80' },
    { reps: '2', mode: 'pct', value: '85' }
  ]);
  const [setDetailsByAthlete, setSetDetailsByAthlete] = useState({});
  // '' = Todos (plantilla grupal) por defecto; si se elige un atleta, edita solo sus series individuales
  const [seriesTargetAthleteId, setSeriesTargetAthleteId] = useState('');
  const [savingAthleteSeries, setSavingAthleteSeries] = useState(false);
  const [savedSeriesFlash, setSavedSeriesFlash] = useState('');
  const [loadMode, setLoadMode] = useState('pct'); // 'pct' | 'kg'
  const [blockPercentage, setBlockPercentage] = useState('');
  const [blockFixedWeight, setBlockFixedWeight] = useState('');
  const [supersetTag, setSupersetTag] = useState('');

  // Registro opcional e individual de Carga Interna (sRPE) & Wellness por Atleta
  const DEFAULT_ATH_WELLNESS = {
    enabled: false,
    srpe: 7,
    durationMin: Number(sourceSession?.durationMin) || 75,
    sleep: 4,
    energy: 4,
    stress: 4,
    soreness: 4,
    mood: 4,
    hydration: 4,
    kneePain: 0,
    shoulderPain: 0
  };
  const [includeWellness, setIncludeWellness] = useState(Boolean(sourceSession?.srpe));
  const [activeWellnessAthleteId, setActiveWellnessAthleteId] = useState(() => {
    if (sourceSession?.attendees?.length > 0) return sourceSession.attendees[0];
    return athletes[0]?.id || '';
  });
  const [wellnessByAthlete, setWellnessByAthlete] = useState({});

  // Al editar una sesión existente, precargar automáticamente cualquier Wellness ya guardado para esa fecha
  useEffect(() => {
    if (!isEditing || !date || !Array.isArray(wellnessLogs) || wellnessLogs.length === 0) return;
    const matchingLogs = wellnessLogs.filter(w => toLocalISODate(w.date) === date);
    if (matchingLogs.length === 0) return;

    setWellnessByAthlete(prev => {
      const next = { ...prev };
      let addedAny = false;
      matchingLogs.forEach(w => {
        const athId = w.athleteId || w.userId;
        if (!athId || next[athId]) return;
        next[athId] = {
          enabled: true,
          srpe: Number(w.sRpe) || 7,
          durationMin: Number(w.durationMin) || 75,
          sleep: Number(w.sleep) || 4,
          energy: Number(w.fatigue) || 4,
          stress: Number(w.stress) || 4,
          soreness: Number(w.doms) || 4,
          mood: Number(w.mood) || 4,
          hydration: Number(w.hydration) || 4,
          kneePain: Number(w.patellarPain) || 0,
          shoulderPain: Number(w.shoulderPain) || 0
        };
        addedAny = true;
      });
      if (addedAny) setIncludeWellness(true);
      return addedAny ? next : prev;
    });
  }, [isEditing, date, wellnessLogs]);

  // Mantener un atleta válido seleccionado en el panel de Wellness cuando cambia la asistencia
  useEffect(() => {
    if (selectedAttendees.length === 0) {
      setActiveWellnessAthleteId('');
    } else if (!selectedAttendees.includes(activeWellnessAthleteId)) {
      setActiveWellnessAthleteId(selectedAttendees[0]);
    }
  }, [selectedAttendees, activeWellnessAthleteId]);

  const getAthleteWellness = (athId) => ({
    ...DEFAULT_ATH_WELLNESS,
    ...(wellnessByAthlete[athId] || {})
  });

  const updateAthleteWellnessField = (athId, field, value) => {
    if (!athId) return;
    setWellnessByAthlete(prev => ({
      ...prev,
      [athId]: {
        ...DEFAULT_ATH_WELLNESS,
        ...(prev[athId] || {}),
        enabled: true,
        [field]: value
      }
    }));
  };

  const toggleAthleteWellnessEnabled = (athId, nextVal) => {
    if (!athId) return;
    setWellnessByAthlete(prev => ({
      ...prev,
      [athId]: {
        ...DEFAULT_ATH_WELLNESS,
        ...(prev[athId] || {}),
        enabled: nextVal
      }
    }));
  };

  // Calculadora %1RM + Barra Olímpica
  const [calcAthleteId, setCalcAthleteId] = useState(() => {
    if (sourceSession?.attendees?.length > 0) return sourceSession.attendees[0];
    return athletes[0]?.id || '';
  });
  const [calcBarWeight, setCalcBarWeight] = useState(20);
  const [activePlatePreview, setActivePlatePreview] = useState(null);

  // Plantillas de Sesión en localStorage
  const [templates, setTemplates] = useState(() => {
    try {
      const raw = localStorage.getItem(TEMPLATES_STORAGE_KEY);
      return raw ? JSON.parse(raw) : [];
    } catch {
      return [];
    }
  });
  const [isSavingTemplate, setIsSavingTemplate] = useState(false);
  const [templateName, setTemplateName] = useState('');

  const savedInventory = useMemo(() => {
    try {
      const saved = localStorage.getItem('mp_plate_inventory');
      return saved ? JSON.parse(saved) : null;
    } catch {
      return null;
    }
  }, []);

  useEffect(() => {
    if (!calcAthleteId && (selectedAttendees.length > 0 || athletes.length > 0)) {
      setCalcAthleteId(selectedAttendees[0] || athletes[0]?.id || '');
    }
  }, [calcAthleteId, selectedAttendees, athletes]);

  const persistTemplates = (nextList) => {
    setTemplates(nextList);
    try {
      localStorage.setItem(TEMPLATES_STORAGE_KEY, JSON.stringify(nextList));
    } catch (err) {
      console.error('Error al guardar plantillas:', err);
    }
  };

  const handleSaveTemplate = () => {
    const cleanName = templateName.trim();
    if (!cleanName || sessionBlocks.length === 0) return;

    const newTpl = {
      id: `tpl_${Date.now()}`,
      name: cleanName,
      blocks: sessionBlocks.map(b => ({
        exercises: normalizeBlockExercises(b.exercises),
        notes: b.notes || '',
        sets: b.sets || '',
        reps: b.reps || '',
        setScheme: b.setScheme || 'uniform',
        setDetails: Array.isArray(b.setDetails) ? b.setDetails : [],
        percentage: b.percentage || '',
        fixedWeightKg: b.fixedWeightKg || '',
        supersetTag: b.supersetTag || ''
      })),
      createdAt: new Date().toISOString()
    };

    persistTemplates([newTpl, ...templates]);
    setTemplateName('');
    setIsSavingTemplate(false);
    showNotification?.(`Plantilla "${cleanName}" guardada.`);
  };

  const handleApplyTemplate = (tpl) => {
    if (!tpl?.blocks?.length) return;
    const baseTime = Date.now();
    const mapped = tpl.blocks.map((b, i) => ({
      id: baseTime + i,
      exercises: normalizeBlockExercises(b.exercises),
      notes: b.notes || '',
      sets: b.sets || '',
      reps: b.reps || '',
      setScheme: b.setScheme || (Array.isArray(b.setDetails) && b.setDetails.length > 0 ? 'variable' : 'uniform'),
      setDetails: Array.isArray(b.setDetails) ? b.setDetails : [],
      percentage: b.percentage || '',
      fixedWeightKg: b.fixedWeightKg || '',
      supersetTag: b.supersetTag || ''
    }));

    setSessionBlocks(prev => (prev.length === 0 ? mapped : [...prev, ...mapped]));
    if (!sessionTitle.trim()) {
      setSessionTitle(tpl.name);
    }
    showNotification?.(`Plantilla "${tpl.name}" aplicada (${mapped.length} bloques).`);
  };

  const handleDeleteTemplate = (tplId) => {
    persistTemplates(templates.filter(t => t.id !== tplId));
    showNotification?.('Plantilla eliminada.');
  };

  // Lista de todos los ejercicios disponibles ordenados alfabéticamente
  const allExercises = Object.values(exercises).flat().map(e => e.name).sort();

  // Detectar porcentaje explícito o desde notas (@ 80%)
  const effectivePct = useMemo(() => {
    const explicit = parseFloat(blockPercentage);
    if (!Number.isNaN(explicit) && explicit >= 10 && explicit <= 120) {
      return explicit;
    }
    const match = sessionNotes.match(/(\d{2,3})\s*%/);
    if (match) {
      const detected = parseInt(match[1], 10);
      if (detected >= 10 && detected <= 120) return detected;
    }
    return null;
  }, [blockPercentage, sessionNotes]);

  const getResolvedRMForAthlete = (athleteId, exerciseName) =>
    resolveAthlete1RM(athleteId, exerciseName, rmRecords);

  const getBestRMForAthlete = (athleteId, exerciseName) =>
    getResolvedRMForAthlete(athleteId, exerciseName).weight;

  // Calcular pesos específicos por atleta para un bloque con %1RM (uniforme, progresión, variable o MD)
  const getBlockAthleteLoads = (block) => {
    const exList = normalizeBlockExercises(block?.exercises);
    const primaryEx = exList[0];
    if (!primaryEx) return [];

    const pctVal = parseFloat(block?.percentage);
    const hasVarDetails = Array.isArray(block?.setDetails) && block.setDetails.length > 0;
    const hasVarPct = (block?.setScheme === 'variable' || block?.setScheme === 'progression' || block?.setScheme === 'daily_max' || hasVarDetails) &&
      hasVarDetails && block.setDetails.some(sd => sd.mode !== 'kg' && parseFloat(sd.value) > 0);
    if ((!pctVal || Number.isNaN(pctVal)) && !hasVarPct) return [];

    const targetIds = selectedAttendees.length > 0
      ? selectedAttendees
      : (calcAthleteId ? [calcAthleteId] : (athletes[0]?.id ? [athletes[0].id] : []));

    const results = [];
    targetIds.forEach(athId => {
      const ath = athletes.find(a => a.id === athId);
      if (!ath) return;
      const rmInfo = getResolvedRMForAthlete(athId, primaryEx);
      const bestRM = rmInfo.weight;
      if (bestRM <= 0) return;

      const shortName = ath.name?.split(' ')[0] || ath.name;
      if (hasVarPct) {
        const athSets = block?.setDetailsByAthlete?.[athId] || block.setDetails;
        const weights = athSets
          .map(sd => {
            const v = parseFloat(sd.value);
            if (!v) return null;
            if (sd.mode === 'kg') return `${v}kg`;
            const calc = Math.round((bestRM * v / 100) * 2) / 2;
            return `${calc}kg`;
          })
          .filter(Boolean);
        if (weights.length > 0) {
          const uniqueW = Array.from(new Set(weights));
          const summary = uniqueW.length <= 4 ? weights.join(' / ') : `${weights[0]} → ${weights[weights.length - 1]}`;
          results.push({ id: athId, name: shortName, fullName: ath.name, rm: bestRM, isFallback: rmInfo.isFallback, sourceExercise: rmInfo.sourceExercise, label: summary });
        }
      } else {
        const targetKg = Math.round((bestRM * pctVal / 100) * 2) / 2;
        results.push({ id: athId, name: shortName, fullName: ath.name, rm: bestRM, isFallback: rmInfo.isFallback, sourceExercise: rmInfo.sourceExercise, label: `${targetKg} kg` });
      }
    });
    return results;
  };

  // Calcular 1RM y carga objetivo para los ejercicios del bloque actual (atleta seleccionado + todos los asistentes)
  const exerciseTargets = useMemo(() => {
    if (!effectivePct || currentBlockExercises.length === 0) return [];
    const targetAthleteId = calcAthleteId || selectedAttendees[0] || athletes[0]?.id;
    const attendeeIds = selectedAttendees.length > 0 ? selectedAttendees : [];
    return currentBlockExercises.map(exName => {
      const rmInfo = getResolvedRMForAthlete(targetAthleteId, exName);
      const bestRM = rmInfo.weight;
      const targetWeight = bestRM > 0 ? Math.round((bestRM * effectivePct / 100) * 2) / 2 : 0;
      const attendeeWeights = attendeeIds
        .map(athId => {
          const ath = athletes.find(a => a.id === athId);
          if (!ath) return null;
          const aRm = getResolvedRMForAthlete(athId, exName);
          if (aRm.weight <= 0) return null;
          const kg = Math.round((aRm.weight * effectivePct / 100) * 2) / 2;
          return {
            id: athId,
            name: ath.name?.split(' ')[0] || ath.name,
            fullName: ath.name,
            rm: aRm.weight,
            isFallback: aRm.isFallback,
            sourceExercise: aRm.sourceExercise,
            kg
          };
        })
        .filter(Boolean);
      return {
        exercise: exName,
        bestRM,
        isFallback: rmInfo.isFallback,
        sourceExercise: rmInfo.sourceExercise,
        targetWeight,
        attendeeWeights
      };
    });
  }, [effectivePct, currentBlockExercises, calcAthleteId, selectedAttendees, athletes, rmRecords]);

  const toggleAttendee = (id) => {
    if (selectedAttendees.includes(id)) {
      setSelectedAttendees(selectedAttendees.filter(x => x !== id));
    } else {
      setSelectedAttendees([...selectedAttendees, id]);
    }
  };

  const addExerciseToCurrentBlock = () => {
    if (!selectedExercise) return;
    if (!currentBlockExercises.includes(selectedExercise)) {
      const nextList = [...currentBlockExercises, selectedExercise];
      setCurrentBlockExercises(nextList);
      setExerciseRepsByName(prev => ({
        ...prev,
        [selectedExercise]: prev[selectedExercise] ?? (blockReps || '3')
      }));
    }
    setSelectedExercise('');
  };

  const removeExerciseFromCurrentBlock = (name) => {
    setCurrentBlockExercises(currentBlockExercises.filter(x => x !== name));
    setExerciseRepsByName(prev => {
      const next = { ...prev };
      delete next[name];
      return next;
    });
  };

  // Carga un bloque existente en el formulario para editarlo
  const startEditingBlock = (block) => {
    if (!block) return;
    setEditingBlockId(block.id);
    const normExs = normalizeBlockExercises(block.exercises);
    setCurrentBlockExercises(normExs);
    const savedExReps = block.exerciseReps && typeof block.exerciseReps === 'object' ? block.exerciseReps : {};
    const initialRepsMap = {};
    normExs.forEach(ex => {
      if (savedExReps[ex] !== undefined && String(savedExReps[ex]).trim() !== '') {
        initialRepsMap[ex] = String(savedExReps[ex]);
      }
    });
    setExerciseRepsByName(initialRepsMap);
    setSessionNotes(typeof block.notes === 'string' ? block.notes : '');
    const isVar = block.setScheme === 'variable' || (Array.isArray(block.setDetails) && block.setDetails.length > 0);
    setSetScheme(isVar ? 'variable' : 'uniform');
    setIsDailyMaxBlock(Boolean(block.isDailyMax));
    setBlockSets(block.sets ? String(block.sets) : '4');
    setBlockReps(block.reps ? String(block.reps) : '5');
    setSupersetTag(block.supersetTag || '');
    if (Array.isArray(block.setDetails) && block.setDetails.length > 0) {
      setSetDetails(block.setDetails.map(sd => ({
        reps: String(sd.reps ?? '3'),
        mode: sd.mode === 'kg' ? 'kg' : 'pct',
        value: String(sd.value ?? ''),
        ...(sd.phase ? { phase: sd.phase } : {})
      })));
    }
    if (block.setDetailsByAthlete && typeof block.setDetailsByAthlete === 'object') {
      const clonedMap = {};
      Object.entries(block.setDetailsByAthlete).forEach(([athId, rows]) => {
        if (Array.isArray(rows) && rows.length > 0) {
          clonedMap[athId] = rows.map(sd => ({
            reps: String(sd.reps ?? '3'),
            mode: sd.mode === 'kg' ? 'kg' : 'pct',
            value: String(sd.value ?? ''),
            ...(sd.phase ? { phase: sd.phase } : {})
          }));
        }
      });
      setSetDetailsByAthlete(clonedMap);
    } else {
      setSetDetailsByAthlete({});
    }
    setSeriesTargetAthleteId('');
    if (block.fixedWeightKg) {
      setLoadMode('kg');
      setBlockFixedWeight(String(block.fixedWeightKg));
      setBlockPercentage('');
    } else {
      setLoadMode('pct');
      setBlockPercentage(block.percentage ? String(block.percentage) : '');
      setBlockFixedWeight('');
    }
    setActivePlatePreview(null);
  };

  const cancelEditingBlock = () => {
    setEditingBlockId(null);
    setCurrentBlockExercises([]);
    setExerciseRepsByName({});
    setSessionNotes('');
    setSelectedExercise('');
    setSetScheme('uniform');
    setIsDailyMaxBlock(false);
    setBlockSets('4');
    setBlockReps('5');
    setLoadMode('pct');
    setBlockPercentage('');
    setBlockFixedWeight('');
    setSupersetTag('');
    setSetDetailsByAthlete({});
    setSeriesTargetAthleteId('');
    setActivePlatePreview(null);
  };

  // Clona exactamente el bloque justo debajo (ideal para repetir series de superserie)
  const duplicateBlockInSession = (block, index) => {
    if (!block) return;
    const cloned = {
      ...block,
      id: Date.now() + Math.floor(Math.random() * 1000),
      exercises: [...normalizeBlockExercises(block.exercises)],
      setDetails: Array.isArray(block.setDetails) ? block.setDetails.map(sd => ({ ...sd })) : [],
      setDetailsByAthlete: block.setDetailsByAthlete && typeof block.setDetailsByAthlete === 'object'
        ? Object.fromEntries(
            Object.entries(block.setDetailsByAthlete).map(([k, v]) => [k, Array.isArray(v) ? v.map(r => ({ ...r })) : []])
          )
        : {}
    };
    setSessionBlocks(prev => {
      const next = [...prev];
      next.splice(index + 1, 0, cloned);
      return next;
    });
    showNotification?.('Bloque repetido en la sesión.');
  };

  // Carga la estructura del bloque al editor como NUEVO bloque para cambiar solo ejercicio o peso/%
  const cloneBlockToEditor = (block) => {
    if (!block) return;
    setEditingBlockId(null);
    const normExs = normalizeBlockExercises(block.exercises);
    setCurrentBlockExercises(normExs);
    setExerciseRepsByName(block.exerciseReps && typeof block.exerciseReps === 'object' ? { ...block.exerciseReps } : {});
    setSessionNotes(typeof block.notes === 'string' ? block.notes : '');
    const isVar = block.setScheme === 'variable' || (Array.isArray(block.setDetails) && block.setDetails.length > 0);
    setSetScheme(isVar ? 'variable' : 'uniform');
    setIsDailyMaxBlock(Boolean(block.isDailyMax));
    setBlockSets(block.sets ? String(block.sets) : '4');
    setBlockReps(block.reps ? String(block.reps) : '5');
    setSupersetTag(block.supersetTag || '');
    if (Array.isArray(block.setDetails) && block.setDetails.length > 0) {
      setSetDetails(block.setDetails.map(sd => ({
        reps: String(sd.reps ?? '3'),
        mode: sd.mode === 'kg' ? 'kg' : 'pct',
        value: String(sd.value ?? ''),
        ...(sd.phase ? { phase: sd.phase } : {})
      })));
    }
    if (block.setDetailsByAthlete && typeof block.setDetailsByAthlete === 'object') {
      const clonedMap = {};
      Object.entries(block.setDetailsByAthlete).forEach(([athId, rows]) => {
        if (Array.isArray(rows) && rows.length > 0) {
          clonedMap[athId] = rows.map(sd => ({
            reps: String(sd.reps ?? '3'),
            mode: sd.mode === 'kg' ? 'kg' : 'pct',
            value: String(sd.value ?? ''),
            ...(sd.phase ? { phase: sd.phase } : {})
          }));
        }
      });
      setSetDetailsByAthlete(clonedMap);
    } else {
      setSetDetailsByAthlete({});
    }
    setSeriesTargetAthleteId('');
    if (block.fixedWeightKg) {
      setLoadMode('kg');
      setBlockFixedWeight(String(block.fixedWeightKg));
      setBlockPercentage('');
    } else {
      setLoadMode('pct');
      setBlockPercentage(block.percentage ? String(block.percentage) : '');
      setBlockFixedWeight('');
    }
    setActivePlatePreview(null);
    showNotification?.('Estructura copiada al editor como nuevo bloque. Ajusta el ejercicio o carga y pulsa Guardar.');
  };

  // Series activas según selector 'Series de:':
  // '' (Todos) edita la plantilla grupal compartida; un atleta específico edita solo sus series individuales
  const activeSetDetails = (seriesTargetAthleteId && Array.isArray(setDetailsByAthlete[seriesTargetAthleteId]))
    ? setDetailsByAthlete[seriesTargetAthleteId]
    : setDetails;

  const isCurrentAthleteCustomized = Boolean(
    seriesTargetAthleteId && Array.isArray(setDetailsByAthlete[seriesTargetAthleteId])
  );

  const updateActiveSetDetails = (updater) => {
    if (seriesTargetAthleteId) {
      setSetDetailsByAthlete(prev => {
        const base = Array.isArray(prev[seriesTargetAthleteId])
          ? prev[seriesTargetAthleteId]
          : setDetails.map(r => ({ ...r }));
        const nextRows = typeof updater === 'function' ? updater(base) : updater;
        return { ...prev, [seriesTargetAthleteId]: nextRows };
      });
    } else {
      setSetDetails(prev => (typeof updater === 'function' ? updater(prev) : updater));
    }
  };

  // Helpers para series progresivas/variables
  const handleAddVariableSet = () => {
    updateActiveSetDetails(prev => {
      const last = prev[prev.length - 1] || { reps: '3', mode: loadMode, value: loadMode === 'pct' ? '80' : '60' };
      return [...prev, { ...last }];
    });
  };

  const handleUpdateVariableSet = (idx, field, val) => {
    updateActiveSetDetails(prev => prev.map((row, i) => (i === idx ? { ...row, [field]: val } : row)));
  };

  const handleRemoveVariableSet = (idx) => {
    updateActiveSetDetails(prev => (prev.length > 1 ? prev.filter((_, i) => i !== idx) : prev));
  };

  const DAILY_MAX_PROTOCOL_NOTE =
    'Máximo Diario (MD): Aproximación 50%/3, 65%/2, 75%/1, 85%/1, 90%/1, 95%/1, 100%/1 (si sale sólido, intentar nuevo PR 102.5–105%; detener al fallo o al perder técnica limpia). Luego series de respaldo: 2×2 al 90% del MD logrado hoy.';

  const applyVariablePreset = (presetType) => {
    if (presetType === 'daily_max') {
      setSetScheme('variable');
      setIsDailyMaxBlock(true);
      updateActiveSetDetails([
        { reps: '3', mode: 'pct', value: '50', phase: 'warmup' },
        { reps: '2', mode: 'pct', value: '65', phase: 'warmup' },
        { reps: '1', mode: 'pct', value: '75', phase: 'warmup' },
        { reps: '1', mode: 'pct', value: '85', phase: 'warmup' },
        { reps: '1', mode: 'pct', value: '90', phase: 'warmup' },
        { reps: '1', mode: 'pct', value: '95', phase: 'warmup' },
        { reps: '1', mode: 'pct', value: '100', phase: 'md' },
        { reps: '2', mode: 'pct', value: '90', phase: 'backoff' },
        { reps: '2', mode: 'pct', value: '90', phase: 'backoff' }
      ]);
      if (!sessionNotes.trim()) {
        setSessionNotes(DAILY_MAX_PROTOCOL_NOTE);
      }
      return;
    }
    setIsDailyMaxBlock(false);
    if (presetType === 'pyramid') {
      updateActiveSetDetails([
        { reps: '5', mode: 'pct', value: '65' },
        { reps: '4', mode: 'pct', value: '72' },
        { reps: '3', mode: 'pct', value: '78' },
        { reps: '2', mode: 'pct', value: '84' },
        { reps: '1', mode: 'pct', value: '90' }
      ]);
    } else if (presetType === 'ramp') {
      updateActiveSetDetails([
        { reps: '5', mode: 'pct', value: '60' },
        { reps: '3', mode: 'pct', value: '70' },
        { reps: '3', mode: 'pct', value: '80' },
        { reps: '3', mode: 'pct', value: '80' },
        { reps: '3', mode: 'pct', value: '80' }
      ]);
    } else if (presetType === 'drop') {
      updateActiveSetDetails([
        { reps: '3', mode: 'pct', value: '85' },
        { reps: '3', mode: 'pct', value: '85' },
        { reps: '5', mode: 'pct', value: '75' },
        { reps: '5', mode: 'pct', value: '75' }
      ]);
    }
  };

  // Guarda o actualiza un bloque en la sesión
  const saveBlockToSession = () => {
    if (currentBlockExercises.length === 0) return;

    let resolvedSets = blockSets ? String(blockSets).trim() : '';
    let resolvedReps = blockReps ? String(blockReps).trim() : '';
    let resolvedFixedKg = null;
    let resolvedPct = null;
    let resolvedSetDetails = [];

    const sanitizeRows = (rows) =>
      (Array.isArray(rows) ? rows : [])
        .filter(sd => String(sd.reps || '').trim() !== '' || String(sd.value || '').trim() !== '')
        .map(sd => ({
          reps: String(sd.reps || '1').trim(),
          mode: sd.mode === 'kg' ? 'kg' : 'pct',
          value: String(sd.value || '').trim(),
          ...(sd.phase ? { phase: sd.phase } : {})
        }));

    let resolvedSetDetailsByAthlete = {};

    if (setScheme === 'variable') {
      resolvedSetDetails = sanitizeRows(setDetails);
      Object.entries(setDetailsByAthlete || {}).forEach(([athId, rows]) => {
        const clean = sanitizeRows(rows);
        if (clean.length > 0) resolvedSetDetailsByAthlete[athId] = clean;
      });
      resolvedSets = String(resolvedSetDetails.length || 1);
      resolvedReps = resolvedSetDetails.map(sd => sd.reps).join('-');
      const maxPct = Math.max(0, ...resolvedSetDetails.filter(s => s.mode === 'pct').map(s => parseFloat(s.value) || 0));
      const maxKg = Math.max(0, ...resolvedSetDetails.filter(s => s.mode === 'kg').map(s => parseFloat(s.value) || 0));
      resolvedPct = maxPct > 0 ? maxPct : null;
      resolvedFixedKg = maxKg > 0 ? maxKg : null;
    } else {
      const parsedFixedKg = loadMode === 'kg' ? parseFloat(blockFixedWeight) : NaN;
      resolvedFixedKg = !Number.isNaN(parsedFixedKg) && parsedFixedKg > 0 ? parsedFixedKg : null;
      resolvedPct = loadMode === 'pct' ? (effectivePct || null) : null;
    }

    const cleanExerciseReps = {};
    if (currentBlockExercises.length >= 2) {
      currentBlockExercises.forEach(ex => {
        const val = String(exerciseRepsByName[ex] ?? '').trim();
        if (val) cleanExerciseReps[ex] = val;
      });
    }
    const hasPerExerciseReps = Object.keys(cleanExerciseReps).length > 0;
    if (setScheme !== 'variable' && hasPerExerciseReps) {
      resolvedReps = currentBlockExercises.map(ex => cleanExerciseReps[ex] || resolvedReps || '1').join('+');
    }

    const blockPayload = {
      exercises: [...currentBlockExercises],
      exerciseReps: cleanExerciseReps,
      notes: sessionNotes,
      sets: resolvedSets,
      reps: resolvedReps,
      setScheme,
      setDetails: resolvedSetDetails,
      setDetailsByAthlete: resolvedSetDetailsByAthlete,
      isDailyMax: setScheme === 'variable' && Boolean(isDailyMaxBlock),
      percentage: resolvedPct,
      fixedWeightKg: resolvedFixedKg,
      supersetTag: supersetTag || ''
    };

    if (editingBlockId !== null) {
      setSessionBlocks(sessionBlocks.map(b => (b.id === editingBlockId ? { ...b, ...blockPayload } : b)));
      setEditingBlockId(null);
    } else {
      setSessionBlocks([...sessionBlocks, { id: Date.now(), ...blockPayload }]);
    }

    setCurrentBlockExercises([]);
    setExerciseRepsByName({});
    setSessionNotes('');
    setSelectedExercise('');
    setSetScheme('uniform');
    setIsDailyMaxBlock(false);
    setBlockSets('4');
    setBlockReps('5');
    setBlockPercentage('');
    setBlockFixedWeight('');
    setSupersetTag('');
    setSetDetailsByAthlete({});
    setSeriesTargetAthleteId('');
    setActivePlatePreview(null);
  };

  const removeBlock = (id) => {
    if (editingBlockId === id) {
      cancelEditingBlock();
    }
    setSessionBlocks(sessionBlocks.filter(b => b.id !== id));
  };

  // Guarda inmediatamente las series del atleta actual (o plantilla grupal) sin salir ni cerrar el editor
  const handleSaveAthleteSeriesInPlace = async () => {
    const sanitizeRows = (rows) =>
      (Array.isArray(rows) ? rows : [])
        .filter(sd => String(sd.reps || '').trim() !== '' || String(sd.value || '').trim() !== '')
        .map(sd => ({
          reps: String(sd.reps || '1').trim(),
          mode: sd.mode === 'kg' ? 'kg' : 'pct',
          value: String(sd.value || '').trim(),
          ...(sd.phase ? { phase: sd.phase } : {})
        }));

    const cleanBase = sanitizeRows(setDetails);
    const nextMap = { ...setDetailsByAthlete };
    if (seriesTargetAthleteId) {
      nextMap[seriesTargetAthleteId] = sanitizeRows(activeSetDetails);
      setSetDetailsByAthlete(nextMap);
    }

    const cleanByAth = {};
    Object.entries(nextMap).forEach(([athId, rows]) => {
      const c = sanitizeRows(rows);
      if (c.length > 0) cleanByAth[athId] = c;
    });

    const targetLabel = seriesTargetAthleteId
      ? (athletes.find(a => a.id === seriesTargetAthleteId)?.name || 'Atleta')
      : 'Todos (plantilla grupal)';

    setSavingAthleteSeries(true);
    try {
      let nextBlocks = sessionBlocks;
      if (editingBlockId !== null) {
        nextBlocks = sessionBlocks.map(b =>
          b.id === editingBlockId
            ? {
                ...b,
                setScheme: 'variable',
                setDetails: cleanBase,
                setDetailsByAthlete: cleanByAth,
                isDailyMax: Boolean(isDailyMaxBlock)
              }
            : b
        );
        setSessionBlocks(nextBlocks);
      }

      if (isEditing && sessionToEdit?.id && editingBlockId !== null && typeof updateSession === 'function') {
        await updateSession(sessionToEdit.id, { blocks: nextBlocks });
        showNotification?.(`Series de ${targetLabel} guardadas en la sesión.`);
      } else {
        showNotification?.(`Series de ${targetLabel} fijadas. Recuerda pulsar Guardar Sesión al finalizar.`);
      }

      setSavedSeriesFlash(seriesTargetAthleteId || 'all');
      setTimeout(() => setSavedSeriesFlash(''), 2500);
    } finally {
      setSavingAthleteSeries(false);
    }
  };

  const handleSaveFullSession = async () => {
    if (selectedAttendees.length === 0) {
      alert('Debes seleccionar al menos un atleta en la asistencia.');
      return;
    }
    if (sessionBlocks.length === 0) {
      alert('Debes agregar al menos un bloque de ejercicios a la sesión.');
      return;
    }

    const enabledWellnessEntries = includeWellness
      ? selectedAttendees
          .map(athId => ({ athId, data: getAthleteWellness(athId) }))
          .filter(item => item.data.enabled)
      : [];

    // Auto-marcar como cumplida para todos los atletas presentes seleccionados (preservando estados previos si ya existían)
    const existingCompletedBy =
      isEditing && sessionToEdit?.completedBy && typeof sessionToEdit.completedBy === 'object'
        ? { ...sessionToEdit.completedBy }
        : {};
    const nowIso = new Date().toISOString();
    const allBlockIds = sessionBlocks.map(b => b.id).filter(Boolean);
    selectedAttendees.forEach(athId => {
      const prev = existingCompletedBy[athId];
      if (!prev || (!prev.completed && !prev.justified)) {
        existingCompletedBy[athId] = {
          ...(prev || {}),
          status: 'completed',
          completed: true,
          justified: false,
          completedDate: date,
          completedAt: nowIso,
          completedBlocks: prev?.completedBlocks?.length ? prev.completedBlocks : allBlockIds
        };
      }
    });

    const payload = {
      title: sessionTitle.trim() || 'Sesión de Entrenamiento',
      date: date,
      attendees: selectedAttendees,
      completedBy: existingCompletedBy,
      completed: selectedAttendees.length > 0,
      blocks: sessionBlocks,
      exercises: sessionBlocks.flatMap(b => b.exercises)
    };

    let ok = false;
    if (isEditing) {
      ok = await updateSession(sessionToEdit.id, payload);
    } else {
      ok = await addSession(payload);
    }

    if (ok && enabledWellnessEntries.length > 0 && typeof addWellnessLog === 'function') {
      await Promise.all(
        enabledWellnessEntries.map(({ athId, data }) =>
          addWellnessLog({
            athleteId: athId,
            date,
            sleep: Number(data.sleep),
            fatigue: Number(data.energy),
            stress: Number(data.stress),
            doms: Number(data.soreness),
            mood: Number(data.mood ?? 4),
            hydration: Number(data.hydration ?? 4),
            patellarPain: Number(data.kneePain),
            shoulderPain: Number(data.shoulderPain),
            sRpe: Number(data.srpe),
            durationMin: Number(data.durationMin),
            sessionLoad: Math.round((Number(data.srpe) || 0) * (Number(data.durationMin) || 0)),
            notes: `Sesión: ${payload.title}`
          })
        )
      );
      showNotification(`Wellness / sRPE individual guardado para ${enabledWellnessEntries.length} ${enabledWellnessEntries.length === 1 ? 'atleta' : 'atletas'}.`);
    }

    if (ok) {
      onBack();
    }
  };

  return (
    <div className="space-y-6 pb-24 lg:pb-8 animate-in fade-in duration-150">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <button
          onClick={onBack}
          className="inline-flex items-center gap-2 text-slate-400 hover:text-white text-sm font-semibold transition-colors w-fit"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Volver a la lista de sesiones</span>
        </button>

        {isEditing && (
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-500/15 border border-amber-500/30 text-amber-300 text-xs font-bold w-fit">
            <Edit3 className="w-3.5 h-3.5" />
            <span>Modo Edición Activado</span>
          </span>
        )}
        {isDuplicating && (
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-sky-500/15 border border-sky-500/30 text-sky-300 text-xs font-bold w-fit">
            <Copy className="w-3.5 h-3.5" />
            <span>Duplicando Sesión (se guardará como nueva)</span>
          </span>
        )}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 min-w-0 max-w-full">
        {/* Configuración de Sesión */}
        <div className="lg:col-span-5 bg-slate-900 border border-slate-800 rounded-2xl p-4 sm:p-6 lg:p-8 space-y-6 min-w-0 max-w-full overflow-hidden shadow-xl">
          <div className="flex items-center justify-between">
            <h3 className="text-xl font-bold text-white">
              {isEditing ? 'Modificar Sesión' : isDuplicating ? 'Clonar Sesión' : 'Configurar Sesión'}
            </h3>
            {isEditing && (
              <span className="text-xs text-slate-400 font-mono">ID: {sessionToEdit.id.slice(0, 6)}...</span>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1.5 uppercase flex items-center gap-1.5">
                <Calendar className="w-3.5 h-3.5 text-red-400" />
                <span>Fecha *</span>
              </label>
              <input
                type="date"
                required
                value={date}
                onChange={e => setDate(e.target.value)}
                className="w-full bg-slate-800 border border-slate-700 rounded-xl px-3.5 py-2.5 text-white focus:outline-none focus:ring-2 focus:ring-red-500 text-sm font-medium"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1.5 uppercase">
                Título (opcional)
              </label>
              <input
                type="text"
                value={sessionTitle}
                onChange={e => setSessionTitle(e.target.value)}
                placeholder="Ej. Fuerza & Arranque"
                className="w-full bg-slate-800 border border-slate-700 rounded-xl px-3.5 py-2.5 text-white focus:outline-none focus:ring-2 focus:ring-red-500 text-sm"
              />
            </div>
          </div>

          <div>
            <div className="flex items-center justify-between mb-2">
              <label className="block text-xs font-semibold text-slate-300 uppercase">
                Asistencia de Atletas ({selectedAttendees.length}/{athletes.length})
              </label>
              <div className="flex gap-2 text-[11px] font-bold">
                <button
                  type="button"
                  onClick={() => setSelectedAttendees(athletes.map(a => a.id))}
                  className="text-red-400 hover:text-red-300"
                >
                  Todos
                </button>
                <span className="text-slate-600">|</span>
                <button
                  type="button"
                  onClick={() => setSelectedAttendees([])}
                  className="text-slate-400 hover:text-slate-300"
                >
                  Ninguno
                </button>
              </div>
            </div>

            {/* Carga Rápida por Cuadrilla / Grupo */}
            {groups.length > 0 && (
              <div className="mb-2.5 space-y-1">
                <span className="text-[10px] uppercase font-bold text-slate-400 tracking-wider block">
                  Marcar por Cuadrilla:
                </span>
                <div className="flex flex-wrap gap-1.5">
                  {groups.map(grp => {
                    const grpMembers = athletes
                      .filter(a => (a.groupIds && a.groupIds.includes(grp.id)) || (grp.athleteIds && grp.athleteIds.includes(a.id)))
                      .map(a => a.id);
                    const allSelected = grpMembers.length > 0 && grpMembers.every(id => selectedAttendees.includes(id));

                    return (
                      <button
                        type="button"
                        key={grp.id}
                        onClick={() => {
                          if (allSelected) {
                            setSelectedAttendees(selectedAttendees.filter(id => !grpMembers.includes(id)));
                          } else {
                            setSelectedAttendees(Array.from(new Set([...selectedAttendees, ...grpMembers])));
                          }
                        }}
                        className={`px-2.5 py-1 rounded-lg text-xs font-bold transition-all border flex items-center gap-1.5 ${
                          allSelected
                            ? 'text-white shadow-xs'
                            : 'bg-slate-800/80 border-slate-700 text-slate-400 hover:text-white'
                        }`}
                        style={{
                          backgroundColor: allSelected ? grp.color : undefined,
                          borderColor: allSelected ? grp.color : undefined
                        }}
                      >
                        <span
                          className="w-1.5 h-1.5 rounded-full"
                          style={{ backgroundColor: allSelected ? '#ffffff' : grp.color }}
                        />
                        <span>{grp.name}</span>
                        <span className="text-[10px] opacity-80 font-mono">({grpMembers.length})</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            <div className="max-h-52 overflow-y-auto custom-scrollbar space-y-2 p-3 bg-slate-800/60 rounded-xl border border-slate-700/60">
              {athletes.map(a => {
                const isSelected = selectedAttendees.includes(a.id);
                const hasClinicalAlert = hasActiveClinicalAlert(a);
                return (
                  <div
                    key={a.id}
                    onClick={() => toggleAttendee(a.id)}
                    className="flex items-center justify-between gap-2 cursor-pointer text-sm text-slate-300 hover:text-white p-1 rounded-lg"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      {isSelected ? (
                        <CheckSquare className="w-4 h-4 text-red-500 flex-shrink-0" />
                      ) : (
                        <Square className="w-4 h-4 text-slate-500 flex-shrink-0" />
                      )}
                      <span className="truncate">{a.name}</span>
                    </div>
                    {hasClinicalAlert && (
                      <span
                        className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md text-[10px] font-bold shrink-0 ${
                          a.clinicalStatus === 'rehab'
                            ? 'bg-red-500/20 text-red-300 border border-red-500/40'
                            : 'bg-amber-500/15 text-amber-300 border border-amber-500/35'
                        }`}
                        title="Atleta con lesión o restricción activa"
                      >
                        <AlertTriangle className="w-3 h-3" />
                        <span>{a.clinicalStatus === 'rehab' ? 'Rehab' : 'Limitado'}</span>
                      </span>
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          {/* Alerta Clínica Visible: Lesiones y Restricciones Activas de los Atletas Seleccionados */}
          {(() => {
            const alerted = athletes.filter(a =>
              selectedAttendees.includes(a.id) && hasActiveClinicalAlert(a)
            );
            if (alerted.length === 0) return null;
            return (
              <div className="rounded-2xl bg-red-950/35 border border-red-500/40 p-3.5 space-y-2.5 animate-in fade-in duration-150">
                <div className="flex items-center gap-2 text-xs font-black uppercase tracking-wider text-red-300">
                  <HeartPulse className="w-4 h-4 text-red-400 shrink-0" />
                  <span>Alertas Clínicas Activas ({alerted.length})</span>
                </div>
                <div className="space-y-2">
                  {alerted.map(a => {
                    const latestInj = Array.isArray(a.injuries)
                      ? a.injuries.find(i => i && i.status !== 'resolved') || null
                      : null;
                    const rests = Array.isArray(a.restrictedExercises) ? a.restrictedExercises : [];
                    return (
                      <div key={a.id} className="p-2.5 rounded-xl bg-slate-950/75 border border-red-500/25 space-y-1.5">
                        <div className="flex items-center justify-between gap-2 flex-wrap">
                          <span className="text-xs font-extrabold text-white">{a.name}</span>
                          <span className={`text-[10px] font-black uppercase px-2 py-0.5 rounded-full border ${
                            a.clinicalStatus === 'rehab'
                              ? 'bg-red-500/20 text-red-300 border-red-500/40'
                              : a.clinicalStatus === 'limited'
                                ? 'bg-amber-500/20 text-amber-300 border-amber-500/40'
                                : 'bg-sky-500/15 text-sky-300 border-sky-500/35'
                          }`}>
                            {a.clinicalStatus === 'rehab' ? 'Rehab / Baja' : a.clinicalStatus === 'limited' ? 'Limitado' : 'Con antecedente'}
                          </span>
                        </div>
                        {latestInj && (
                          <p className="text-[11px] text-slate-300">
                            <strong className="text-red-300">{latestInj.zone || 'Lesión'}</strong>
                            {(latestInj.pain ?? latestInj.painLevel) ? ` · Dolor ${latestInj.pain ?? latestInj.painLevel}/10` : ''}
                            {latestInj.notes ? ` — ${latestInj.notes}` : ''}
                          </p>
                        )}
                        {rests.length > 0 && (
                          <div className="flex flex-wrap gap-1 pt-0.5">
                            {rests.map((r, i) => (
                              <span key={i} className="text-[10px] font-semibold px-2 py-0.5 rounded-md bg-amber-500/15 border border-amber-500/30 text-amber-200">
                                {r}
                              </span>
                            ))}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            );
          })()}

          {/* Bloque Opcional: Registro Individual de sRPE / Wellness por Atleta (ACWR) */}
          <div className="rounded-2xl bg-slate-950/70 border border-slate-800 p-3.5 space-y-3">
            <label className="flex items-center justify-between gap-2 cursor-pointer">
              <span className="flex items-center gap-2 text-xs font-black text-emerald-400 uppercase tracking-wider">
                <Activity className="w-4 h-4 shrink-0" />
                <span>Registrar sRPE / Wellness por Atleta</span>
              </span>
              <input
                type="checkbox"
                checked={includeWellness}
                onChange={e => {
                  const checked = e.target.checked;
                  setIncludeWellness(checked);
                  if (checked && activeWellnessAthleteId && !wellnessByAthlete[activeWellnessAthleteId]) {
                    toggleAthleteWellnessEnabled(activeWellnessAthleteId, true);
                  }
                }}
                className="w-4 h-4 accent-emerald-500 rounded cursor-pointer"
              />
            </label>

            {includeWellness && (() => {
              const attendeeObjs = selectedAttendees
                .map(id => athletes.find(a => a.id === id))
                .filter(Boolean);
              const activeAth = attendeeObjs.find(a => a.id === activeWellnessAthleteId) || attendeeObjs[0] || null;
              const currentW = activeAth ? getAthleteWellness(activeAth.id) : DEFAULT_ATH_WELLNESS;
              const readyCount = attendeeObjs.filter(a => getAthleteWellness(a.id).enabled).length;

              if (attendeeObjs.length === 0) {
                return (
                  <p className="text-xs text-slate-500 pt-2 border-t border-slate-800/80">
                    Selecciona al menos un atleta en la asistencia para registrar su Wellness individual.
                  </p>
                );
              }

              return (
                <div className="space-y-3 pt-2 border-t border-slate-800/80 animate-in fade-in duration-150">
                  {/* Selector individual de atleta */}
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between text-[10px] font-bold uppercase tracking-wider text-slate-400">
                      <span>Selecciona un atleta para cargar su ficha:</span>
                      <span className="text-emerald-400 font-mono">
                        {readyCount}/{attendeeObjs.length} listos
                      </span>
                    </div>
                    <div className="flex flex-wrap gap-1.5 max-h-24 overflow-y-auto custom-scrollbar">
                      {attendeeObjs.map(ath => {
                        const isCur = activeAth?.id === ath.id;
                        const isDone = getAthleteWellness(ath.id).enabled;
                        return (
                          <button
                            key={ath.id}
                            type="button"
                            onClick={() => setActiveWellnessAthleteId(ath.id)}
                            className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[11px] font-bold border transition-all cursor-pointer ${
                              isCur
                                ? 'bg-emerald-500 text-slate-950 border-emerald-400 shadow'
                                : isDone
                                  ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/40 hover:bg-emerald-500/25'
                                  : 'bg-slate-900 text-slate-400 border-slate-700 hover:text-white'
                            }`}
                          >
                            <span className="truncate max-w-[120px]">{ath.name}</span>
                            {isDone && <Check className="w-3 h-3 shrink-0" />}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {activeAth && (
                    <div className="p-3 rounded-xl bg-slate-900/80 border border-slate-800 space-y-3">
                      <div className="flex items-center justify-between gap-2 pb-2 border-b border-slate-800">
                        <span className="text-xs font-extrabold text-white truncate">
                          Wellness de {activeAth.name}
                        </span>
                        <label className="inline-flex items-center gap-1.5 text-[11px] font-bold text-slate-300 cursor-pointer shrink-0">
                          <input
                            type="checkbox"
                            checked={Boolean(currentW.enabled)}
                            onChange={e => toggleAthleteWellnessEnabled(activeAth.id, e.target.checked)}
                            className="w-3.5 h-3.5 accent-emerald-500 rounded cursor-pointer"
                          />
                          <span>Guardar al finalizar</span>
                        </label>
                      </div>

                      <div className="grid grid-cols-2 gap-2.5">
                        <div>
                          <label className="block text-[10px] font-bold text-slate-400 uppercase mb-1">
                            sRPE Individual (1–10)
                          </label>
                          <input
                            type="number"
                            min="1"
                            max="10"
                            value={currentW.srpe}
                            onChange={e => updateAthleteWellnessField(activeAth.id, 'srpe', e.target.value)}
                            className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-xs font-mono font-bold text-white focus:outline-none focus:border-emerald-500"
                          />
                        </div>
                        <div>
                          <label className="block text-[10px] font-bold text-slate-400 uppercase mb-1">
                            Duración (min) — {Math.round((Number(currentW.srpe) || 0) * (Number(currentW.durationMin) || 0))} AU
                          </label>
                          <input
                            type="number"
                            min="5"
                            max="300"
                            value={currentW.durationMin}
                            onChange={e => updateAthleteWellnessField(activeAth.id, 'durationMin', e.target.value)}
                            className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-xs font-mono font-bold text-white focus:outline-none focus:border-emerald-500"
                          />
                        </div>
                      </div>

                      <p className="text-[10px] text-slate-400">
                        Wellness 1–5 (<strong className="text-slate-200">1 = Bajo · 5 = Óptimo</strong>) · Dolor 0–10 (<strong className="text-emerald-400">0 = Sin dolor</strong> · <strong className="text-red-400">10 = Dolor máx</strong>)
                      </p>

                      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2 text-[11px]">
                        <div className="bg-slate-950/60 border border-slate-800 rounded-xl p-2">
                          <div className="flex justify-between text-slate-300 mb-0.5">
                            <span>Sueño (1–5)</span>
                            <strong className="text-emerald-400 font-mono">{currentW.sleep}/5</strong>
                          </div>
                          <input type="range" min="1" max="5" value={currentW.sleep} onChange={e => updateAthleteWellnessField(activeAth.id, 'sleep', Number(e.target.value))} className="w-full accent-emerald-500" />
                        </div>
                        <div className="bg-slate-950/60 border border-slate-800 rounded-xl p-2">
                          <div className="flex justify-between text-slate-300 mb-0.5">
                            <span>Energía (1–5)</span>
                            <strong className="text-emerald-400 font-mono">{currentW.energy}/5</strong>
                          </div>
                          <input type="range" min="1" max="5" value={currentW.energy} onChange={e => updateAthleteWellnessField(activeAth.id, 'energy', Number(e.target.value))} className="w-full accent-emerald-500" />
                        </div>
                        <div className="bg-slate-950/60 border border-slate-800 rounded-xl p-2">
                          <div className="flex justify-between text-slate-300 mb-0.5">
                            <span>Calma / Estrés (1–5)</span>
                            <strong className="text-emerald-400 font-mono">{currentW.stress}/5</strong>
                          </div>
                          <input type="range" min="1" max="5" value={currentW.stress} onChange={e => updateAthleteWellnessField(activeAth.id, 'stress', Number(e.target.value))} className="w-full accent-emerald-500" />
                        </div>
                        <div className="bg-slate-950/60 border border-slate-800 rounded-xl p-2">
                          <div className="flex justify-between text-slate-300 mb-0.5">
                            <span>Frescura DOMS (1–5)</span>
                            <strong className="text-emerald-400 font-mono">{currentW.soreness}/5</strong>
                          </div>
                          <input type="range" min="1" max="5" value={currentW.soreness} onChange={e => updateAthleteWellnessField(activeAth.id, 'soreness', Number(e.target.value))} className="w-full accent-emerald-500" />
                        </div>
                        <div className="bg-slate-950/60 border border-slate-800 rounded-xl p-2">
                          <div className="flex justify-between text-slate-300 mb-0.5">
                            <span>Ánimo / Ganas (1–5)</span>
                            <strong className="text-emerald-400 font-mono">{currentW.mood ?? 4}/5</strong>
                          </div>
                          <input type="range" min="1" max="5" value={currentW.mood ?? 4} onChange={e => updateAthleteWellnessField(activeAth.id, 'mood', Number(e.target.value))} className="w-full accent-emerald-500" />
                        </div>
                        <div className="bg-slate-950/60 border border-slate-800 rounded-xl p-2">
                          <div className="flex justify-between text-slate-300 mb-0.5">
                            <span>Hidratación (1–5)</span>
                            <strong className="text-emerald-400 font-mono">{currentW.hydration ?? 4}/5</strong>
                          </div>
                          <input type="range" min="1" max="5" value={currentW.hydration ?? 4} onChange={e => updateAthleteWellnessField(activeAth.id, 'hydration', Number(e.target.value))} className="w-full accent-emerald-500" />
                        </div>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-[11px] pt-1 border-t border-slate-800/80">
                        <div className="bg-slate-950/60 border border-slate-800 rounded-xl p-2">
                          <div className="flex justify-between text-amber-400 mb-0.5">
                            <span>Dolor Rodilla (0=Sin dolor)</span>
                            <strong className="font-mono">{currentW.kneePain}/10</strong>
                          </div>
                          <input type="range" min="0" max="10" value={currentW.kneePain} onChange={e => updateAthleteWellnessField(activeAth.id, 'kneePain', Number(e.target.value))} className="w-full accent-amber-500" />
                        </div>
                        <div className="bg-slate-950/60 border border-slate-800 rounded-xl p-2">
                          <div className="flex justify-between text-sky-400 mb-0.5">
                            <span>Dolor Hombro (0=Sin dolor)</span>
                            <strong className="font-mono">{currentW.shoulderPain}/10</strong>
                          </div>
                          <input type="range" min="0" max="10" value={currentW.shoulderPain} onChange={e => updateAthleteWellnessField(activeAth.id, 'shoulderPain', Number(e.target.value))} className="w-full accent-sky-500" />
                        </div>
                      </div>
                    </div>
                  )}

                  <p className="text-[10px] text-slate-500">
                    Solo se guardará el Wellness individual de los atletas marcados con check ({readyCount} {readyCount === 1 ? 'atleta' : 'atletas'}).
                  </p>
                </div>
              );
            })()}
          </div>

          <button
            type="button"
            onClick={handleSaveFullSession}
            disabled={sessionBlocks.length === 0}
            className={`w-full flex items-center justify-center gap-2 font-bold py-3.5 px-6 rounded-xl shadow-lg transition-all active:scale-98 ${
              sessionBlocks.length > 0 
                ? isEditing
                  ? 'bg-amber-600 hover:bg-amber-500 text-white shadow-amber-950/40'
                  : 'bg-emerald-600 hover:bg-emerald-700 text-white shadow-emerald-950/40' 
                : 'bg-slate-800 text-slate-500 cursor-not-allowed'
            }`}
          >
            <Save className="w-4 h-4" />
            <span>{isEditing ? 'Guardar Cambios de la Sesión' : 'Guardar Sesión Completa'}</span>
          </button>
        </div>

        {/* Añadir / Modificar Bloques */}
        <div className="lg:col-span-7 bg-slate-900 border border-slate-800 rounded-2xl p-4 sm:p-6 lg:p-8 space-y-6 min-w-0 max-w-full shadow-xl">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-xl font-bold text-white flex items-center gap-2">
              <Layers className="w-5 h-5 text-red-400" />
              <span>Bloques de Entrenamiento</span>
            </h3>
            <div className="flex items-center gap-2">
              {editingBlockId !== null && (
                <span className="text-xs font-bold text-amber-400 bg-amber-500/10 border border-amber-500/30 px-2.5 py-1 rounded-lg">
                  Editando Bloque
                </span>
              )}
              {sessionBlocks.length > 0 && (
                <button
                  type="button"
                  onClick={() => setIsSavingTemplate(prev => !prev)}
                  className="inline-flex items-center gap-1.5 text-xs font-bold text-indigo-300 hover:text-white bg-indigo-500/15 hover:bg-indigo-500/30 border border-indigo-500/30 px-2.5 py-1.5 rounded-lg transition-colors"
                >
                  <BookmarkPlus className="w-3.5 h-3.5" />
                  <span>Guardar como Plantilla</span>
                </button>
              )}
            </div>
          </div>

          {/* Barra de Plantillas de Sesión */}
          {(isSavingTemplate || templates.length > 0) && (
            <div className="bg-slate-800/50 border border-slate-700/60 rounded-xl p-3 space-y-2.5">
              {isSavingTemplate && (
                <div className="flex flex-col sm:flex-row gap-2">
                  <input
                    type="text"
                    value={templateName}
                    onChange={e => setTemplateName(e.target.value)}
                    placeholder="Nombre de la plantilla (ej. Día Arranque + Sentadilla)"
                    className="flex-1 bg-slate-900 border border-slate-700 rounded-lg px-3 py-1.5 text-xs text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  />
                  <div className="flex gap-1.5">
                    <button
                      type="button"
                      onClick={handleSaveTemplate}
                      disabled={!templateName.trim()}
                      className="px-3 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 text-white text-xs font-bold"
                    >
                      Guardar
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setIsSavingTemplate(false);
                        setTemplateName('');
                      }}
                      className="px-2.5 py-1.5 rounded-lg bg-slate-700 text-slate-300 text-xs font-semibold"
                    >
                      Cancelar
                    </button>
                  </div>
                </div>
              )}

              {templates.length > 0 && (
                <div className="space-y-1.5">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 flex items-center gap-1.5">
                    <FolderOpen className="w-3 h-3 text-indigo-400" />
                    <span>Plantillas Guardadas (clic para cargar):</span>
                  </span>
                  <div className="flex flex-wrap gap-1.5">
                    {templates.map(tpl => (
                      <div
                        key={tpl.id}
                        className="inline-flex items-center bg-slate-900/90 border border-slate-700 hover:border-indigo-500/50 rounded-lg overflow-hidden"
                      >
                        <button
                          type="button"
                          onClick={() => handleApplyTemplate(tpl)}
                          className="px-2.5 py-1 text-xs font-semibold text-slate-200 hover:text-indigo-300 transition-colors"
                          title={`Aplicar ${tpl.name} (${tpl.blocks?.length || 0} bloques)`}
                        >
                          {tpl.name} <span className="text-[10px] text-slate-500 font-mono">({tpl.blocks?.length || 0})</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteTemplate(tpl.id)}
                          className="px-1.5 py-1 text-slate-500 hover:text-red-400 border-l border-slate-800 transition-colors"
                          title="Eliminar plantilla"
                        >
                          <X className="w-3 h-3" />
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          <div className={`border rounded-xl p-3 sm:p-4 space-y-3 min-w-0 max-w-full transition-all ${
            editingBlockId !== null 
              ? 'bg-amber-950/20 border-amber-500/40' 
              : 'bg-slate-800/60 border-slate-700/60'
          }`}>
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-slate-300 block">
                {editingBlockId !== null ? 'Modificando Ejercicios del Bloque:' : '1. Selecciona Ejercicios para este Bloque:'}
              </span>
              {editingBlockId !== null && (
                <button
                  type="button"
                  onClick={cancelEditingBlock}
                  className="text-xs text-slate-400 hover:text-white flex items-center gap-1 font-semibold"
                >
                  <X className="w-3.5 h-3.5" />
                  <span>Cancelar</span>
                </button>
              )}
            </div>

            {/* Tags de ejercicios seleccionados (con repeticiones individuales cuando hay 2+ ejercicios / Complex) */}
            <div className="space-y-2 min-h-8">
              {currentBlockExercises.length === 0 ? (
                <span className="text-xs text-slate-500 italic">Ningún ejercicio en el bloque actual.</span>
              ) : currentBlockExercises.length === 1 ? (
                <div className="flex flex-wrap gap-2">
                  {currentBlockExercises.map(ex => (
                    <span
                      key={ex}
                      className="inline-flex items-center gap-1.5 bg-red-600/20 text-red-300 border border-red-500/30 px-3 py-1 rounded-lg text-xs font-medium max-w-full truncate"
                    >
                      <span className="truncate">{ex}</span>
                      <button
                        type="button"
                        onClick={() => removeExerciseFromCurrentBlock(ex)}
                        className="hover:text-white shrink-0 ml-1"
                      >
                        ×
                      </button>
                    </span>
                  ))}
                </div>
              ) : (
                <div className="space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-[11px] font-bold text-purple-300 uppercase tracking-wide">
                      Repeticiones por ejercicio ({supersetTag || 'Complex / Multi-ejercicio'})
                    </span>
                    <span className="text-[10px] font-mono text-slate-400">
                      Secuencia por serie: {currentBlockExercises.map(ex => exerciseRepsByName[ex] || blockReps || '1').join(' + ')}
                    </span>
                  </div>
                  <div className="space-y-1.5">
                    {currentBlockExercises.map((ex, eIdx) => (
                      <div
                        key={ex}
                        className="flex items-center justify-between gap-2 bg-slate-900/90 border border-red-500/30 rounded-xl px-3 py-1.5"
                      >
                        <div className="flex items-center gap-2 min-w-0 flex-1">
                          <span className="w-5 h-5 rounded-md bg-red-600/20 text-red-300 text-[10px] font-black flex items-center justify-center shrink-0">
                            {eIdx + 1}
                          </span>
                          <span className="text-xs font-semibold text-white truncate" title={ex}>
                            {ex}
                          </span>
                        </div>
                        <div className="flex items-center gap-1.5 shrink-0">
                          <label className="text-[10px] font-bold text-slate-400 uppercase">Reps:</label>
                          <input
                            type="text"
                            value={exerciseRepsByName[ex] ?? ''}
                            onChange={(e) =>
                              setExerciseRepsByName(prev => ({ ...prev, [ex]: e.target.value }))
                            }
                            placeholder={blockReps || '3'}
                            className="w-16 bg-slate-950 border border-slate-700 focus:border-purple-400 rounded-lg px-2 py-1 text-xs font-mono font-bold text-white text-center focus:outline-none"
                          />
                          <button
                            type="button"
                            onClick={() => removeExerciseFromCurrentBlock(ex)}
                            className="p-1 text-slate-500 hover:text-red-400 transition-colors"
                            title="Quitar ejercicio del bloque"
                          >
                            <X className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>

            <div className="flex flex-col sm:flex-row gap-2 pt-2 border-t border-slate-700 min-w-0">
              <ExerciseSearchSelect
                value={selectedExercise}
                onChange={setSelectedExercise}
                options={allExercises}
                exercisesMap={exercises}
                placeholder="Escribe para buscar ejercicio (español o inglés)..."
                className="w-full sm:flex-1"
              />
              <button
                type="button"
                onClick={addExerciseToCurrentBlock}
                className="w-full sm:w-auto bg-red-600 hover:bg-red-700 text-white font-semibold px-4 py-2.5 rounded-xl text-sm transition-colors flex items-center justify-center gap-1.5 shrink-0 shadow-md shadow-red-950/40"
              >
                <Plus className="w-4 h-4" />
                <span>Agregar</span>
              </button>
            </div>
          </div>

          {/* Series, Repeticiones & Intensidad (%1RM / Peso Fijo kg / Por Serie) */}
          <div className="bg-slate-800/50 border border-slate-700/60 rounded-xl p-3.5 space-y-3.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-bold text-slate-300 flex items-center gap-1.5">
                <Calculator className="w-3.5 h-3.5 text-amber-400" />
                <span>2. Series, Repeticiones y Carga</span>
              </span>

              {/* Selector de Esquema: Series Iguales vs Por Serie / Pirámide vs Máximo Diario (MD) */}
              <div className="inline-flex flex-wrap items-center bg-slate-900 border border-slate-700 rounded-lg p-0.5 gap-0.5">
                <button
                  type="button"
                  onClick={() => {
                    setSetScheme('uniform');
                    setIsDailyMaxBlock(false);
                  }}
                  className={`px-2.5 py-1 rounded-md text-[11px] font-black transition-colors cursor-pointer ${
                    setScheme === 'uniform'
                      ? 'bg-red-600 text-white shadow'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  Series Iguales
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setSetScheme('variable');
                    setIsDailyMaxBlock(false);
                  }}
                  className={`px-2.5 py-1 rounded-md text-[11px] font-black transition-colors cursor-pointer ${
                    setScheme === 'variable' && !isDailyMaxBlock
                      ? 'bg-sky-500 text-slate-950 shadow'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  Por Serie / Pirámide
                </button>
                <button
                  type="button"
                  onClick={() => applyVariablePreset('daily_max')}
                  className={`px-2.5 py-1 rounded-md text-[11px] font-black transition-colors cursor-pointer ${
                    setScheme === 'variable' && isDailyMaxBlock
                      ? 'bg-amber-500 text-slate-950 shadow'
                      : 'text-amber-300/90 hover:text-amber-200'
                  }`}
                  title="Genera automáticamente la rampa de aproximación al Máximo Diario (50% a 100%) + 2x2 al 90% MD"
                >
                  Máximo Diario (MD)
                </button>
              </div>
            </div>

            {setScheme === 'uniform' && (
              <div className="space-y-3">
                {/* Series y Repeticiones rápidas */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 p-2.5 rounded-xl bg-slate-900/60 border border-slate-800">
                  <div>
                    <div className="flex items-center justify-between mb-1">
                      <label className="text-[10px] font-bold text-slate-400 uppercase">Series</label>
                      <div className="flex gap-1">
                        {['2', '3', '4', '5', '6'].map(n => (
                          <button
                            key={n}
                            type="button"
                            onClick={() => setBlockSets(n)}
                            className={`px-1.5 py-0.5 rounded text-[10px] font-mono font-bold border transition-colors ${
                              blockSets === n
                                ? 'bg-red-600 border-red-500 text-white'
                                : 'bg-slate-800 border-slate-700 text-slate-400 hover:text-white'
                            }`}
                          >
                            {n}
                          </button>
                        ))}
                      </div>
                    </div>
                    <input
                      type="text"
                      value={blockSets}
                      onChange={e => setBlockSets(e.target.value)}
                      placeholder="Ej. 4"
                      className="w-full bg-slate-950 border border-slate-700 rounded-lg px-2.5 py-1.5 text-xs text-white font-mono font-bold focus:outline-none focus:ring-2 focus:ring-red-500"
                    />
                  </div>

                  <div>
                    <div className="flex items-center justify-between mb-1">
                      <label className="text-[10px] font-bold text-slate-400 uppercase">Repeticiones</label>
                      <div className="flex gap-1">
                        {['1', '2', '3', '5', '8', '10'].map(r => (
                          <button
                            key={r}
                            type="button"
                            onClick={() => setBlockReps(r)}
                            className={`px-1.5 py-0.5 rounded text-[10px] font-mono font-bold border transition-colors ${
                              blockReps === r
                                ? 'bg-red-600 border-red-500 text-white'
                                : 'bg-slate-800 border-slate-700 text-slate-400 hover:text-white'
                            }`}
                          >
                            {r}
                          </button>
                        ))}
                      </div>
                    </div>
                    <input
                      type="text"
                      value={blockReps}
                      onChange={e => setBlockReps(e.target.value)}
                      placeholder="Ej. 5 o 2+1"
                      className="w-full bg-slate-950 border border-slate-700 rounded-lg px-2.5 py-1.5 text-xs text-white font-mono font-bold focus:outline-none focus:ring-2 focus:ring-red-500"
                    />
                  </div>
                </div>

                {/* Carga: % 1RM vs Peso Fijo kg */}
                <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                  <span className="text-[11px] font-bold text-slate-400">
                    {loadMode === 'pct' ? 'Intensidad (%1RM)' : 'Peso Fijo (kg)'}
                  </span>

                  <div className="inline-flex items-center bg-slate-900 border border-slate-700 rounded-lg p-0.5">
                    <button
                      type="button"
                      onClick={() => {
                        setLoadMode('pct');
                        setActivePlatePreview(null);
                      }}
                      className={`px-2.5 py-1 rounded-md text-[11px] font-black transition-colors cursor-pointer ${
                        loadMode === 'pct'
                          ? 'bg-amber-500 text-slate-950 shadow'
                          : 'text-slate-400 hover:text-white'
                      }`}
                    >
                      % 1RM
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setLoadMode('kg');
                        setActivePlatePreview(null);
                      }}
                      className={`px-2.5 py-1 rounded-md text-[11px] font-black transition-colors cursor-pointer ${
                        loadMode === 'kg'
                          ? 'bg-emerald-500 text-slate-950 shadow'
                          : 'text-slate-400 hover:text-white'
                      }`}
                    >
                      Peso Fijo (kg)
                    </button>
                  </div>
                </div>

            {loadMode === 'pct' ? (
              <>
                {effectivePct && !blockPercentage && (
                  <span className="inline-block text-[10px] text-amber-300 bg-amber-500/10 border border-amber-500/30 px-2 py-0.5 rounded-full font-semibold">
                    Detectado de notas: {effectivePct}%
                  </span>
                )}

                <div className="flex flex-wrap items-center gap-1.5">
                  {PERCENTAGE_PRESETS.map(pct => {
                    const isActive = parseFloat(blockPercentage) === pct;
                    return (
                      <button
                        key={pct}
                        type="button"
                        onClick={() => setBlockPercentage(isActive ? '' : String(pct))}
                        className={`px-2.5 py-1 rounded-lg text-xs font-bold font-mono border transition-colors ${
                          isActive
                            ? 'bg-amber-500 text-slate-950 border-amber-400 shadow'
                            : 'bg-slate-900/80 text-slate-300 border-slate-700 hover:border-amber-500/50'
                        }`}
                      >
                        {pct}%
                      </button>
                    );
                  })}

                  <div className="flex items-center gap-1 ml-auto">
                    <input
                      type="number"
                      min="10"
                      max="120"
                      placeholder="% Otro"
                      value={blockPercentage}
                      onChange={e => setBlockPercentage(e.target.value)}
                      className="w-20 bg-slate-900 border border-slate-700 rounded-lg px-2 py-1 text-xs text-white font-mono text-center focus:outline-none focus:ring-2 focus:ring-amber-500"
                    />
                    {blockPercentage && (
                      <button
                        type="button"
                        onClick={() => {
                          setBlockPercentage('');
                          setActivePlatePreview(null);
                        }}
                        className="p-1 text-slate-400 hover:text-white"
                        title="Limpiar %"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </div>
              </>
            ) : (
              <div className="space-y-3">
                <div className="flex flex-wrap items-center gap-1.5">
                  {FIXED_KG_PRESETS.map(kg => {
                    const isActive = parseFloat(blockFixedWeight) === kg;
                    return (
                      <button
                        key={kg}
                        type="button"
                        onClick={() => setBlockFixedWeight(isActive ? '' : String(kg))}
                        className={`px-2.5 py-1 rounded-lg text-xs font-bold font-mono border transition-colors ${
                          isActive
                            ? 'bg-emerald-500 text-slate-950 border-emerald-400 shadow'
                            : 'bg-slate-900/80 text-slate-300 border-slate-700 hover:border-emerald-500/50'
                        }`}
                      >
                        {kg} kg
                      </button>
                    );
                  })}

                  <div className="flex items-center gap-1 ml-auto">
                    <input
                      type="number"
                      min="1"
                      max="500"
                      step="0.5"
                      placeholder="kg"
                      value={blockFixedWeight}
                      onChange={e => setBlockFixedWeight(e.target.value)}
                      className="w-24 bg-slate-900 border border-slate-700 rounded-lg px-2 py-1 text-xs text-white font-mono text-center focus:outline-none focus:ring-2 focus:ring-emerald-500"
                    />
                    {blockFixedWeight && (
                      <button
                        type="button"
                        onClick={() => setBlockFixedWeight('')}
                        className="p-1 text-slate-400 hover:text-white"
                        title="Limpiar peso"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </div>

                {parseFloat(blockFixedWeight) > 0 && (
                  <div className="pt-2 border-t border-slate-700/70">
                    <PlateVisualizer targetWeight={parseFloat(blockFixedWeight)} />
                  </div>
                )}
              </div>
            )}
            </div>
            )}

            {setScheme === 'variable' && (
              <div className="space-y-3">
                {/* Plantillas rápidas de progresión por serie */}
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => applyVariablePreset('pyramid')}
                      className="px-2 py-1 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-700 text-[10px] font-bold text-sky-300 transition-colors"
                    >
                      Pirámide (5-4-3-2-1)
                    </button>
                    <button
                      type="button"
                      onClick={() => applyVariablePreset('ramp')}
                      className="px-2 py-1 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-700 text-[10px] font-bold text-amber-300 transition-colors"
                    >
                      Aprox + 3x3 @80%
                    </button>
                    <button
                      type="button"
                      onClick={() => applyVariablePreset('drop')}
                      className="px-2 py-1 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-700 text-[10px] font-bold text-emerald-300 transition-colors"
                    >
                      Onda 85% → 75%
                    </button>
                    <button
                      type="button"
                      onClick={() => applyVariablePreset('daily_max')}
                      className={`px-2 py-1 rounded-lg border text-[10px] font-black transition-colors ${
                        isDailyMaxBlock
                          ? 'bg-amber-500/25 border-amber-400 text-amber-200'
                          : 'bg-slate-900 hover:bg-slate-800 border-amber-500/40 text-amber-300'
                      }`}
                    >
                      Máximo Diario (MD) + 90% 2×2
                    </button>
                  </div>

                  {athletes.length > 0 && (
                    <div className="flex flex-wrap items-center gap-1.5 ml-auto">
                      <span className="text-[10px] font-bold text-slate-400 whitespace-nowrap">
                        Series de:
                      </span>
                      <select
                        value={seriesTargetAthleteId}
                        onChange={e => setSeriesTargetAthleteId(e.target.value)}
                        className="bg-slate-900 border border-slate-700 rounded-lg px-2 py-1 text-[11px] text-white font-semibold max-w-[205px] truncate"
                        title="En «Todos (plantilla grupal)» editas la sesión base para todo el grupo; al elegir un atleta, editas solo sus variaciones individuales"
                      >
                        <option value="">Todos (plantilla grupal)</option>
                        {athletes.map(a => (
                          <option key={a.id} value={a.id}>
                            {a.name}{Array.isArray(setDetailsByAthlete[a.id]) ? ' (personalizado)' : ''}
                          </option>
                        ))}
                      </select>
                      {isCurrentAthleteCustomized && (
                        <button
                          type="button"
                          onClick={() => {
                            setSetDetailsByAthlete(prev => {
                              const next = { ...prev };
                              delete next[seriesTargetAthleteId];
                              return next;
                            });
                          }}
                          className="px-2 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-[10px] font-bold text-slate-300"
                          title="Volver a la plantilla grupal para este atleta"
                        >
                          Usar plantilla
                        </button>
                      )}
                    </div>
                  )}
                </div>

                {seriesTargetAthleteId ? (
                  <div className="flex flex-wrap items-center justify-between gap-2 text-[10px] text-sky-300/90 bg-sky-950/25 border border-sky-500/25 rounded-lg px-2.5 py-1.5">
                    <span>
                      Editando series individuales de <strong className="text-white">{athletes.find(a => a.id === seriesTargetAthleteId)?.name}</strong> (no afecta a los demás).
                    </span>
                    <button
                      type="button"
                      disabled={savingAthleteSeries}
                      onClick={handleSaveAthleteSeriesInPlace}
                      className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-black transition-all active:scale-95 shrink-0 ${
                        savedSeriesFlash === seriesTargetAthleteId
                          ? 'bg-emerald-600 text-white'
                          : 'bg-emerald-600/90 hover:bg-emerald-500 text-white shadow'
                      }`}
                    >
                      <Save className="w-3 h-3 shrink-0" />
                      <span>
                        {savingAthleteSeries
                          ? 'Guardando...'
                          : savedSeriesFlash === seriesTargetAthleteId
                            ? 'Guardado'
                            : `Guardar ${(athletes.find(a => a.id === seriesTargetAthleteId)?.name || 'Atleta').split(' ')[0]}`}
                      </span>
                    </button>
                  </div>
                ) : (
                  <div className="flex flex-wrap items-center justify-between gap-2 text-[10px] text-emerald-300/90 bg-emerald-950/20 border border-emerald-500/25 rounded-lg px-2.5 py-1.5">
                    <span>
                      Editando <strong className="text-white">Todos (plantilla grupal)</strong>: aplica a todo el grupo (salvo atletas personalizados).
                    </span>
                    <button
                      type="button"
                      disabled={savingAthleteSeries}
                      onClick={handleSaveAthleteSeriesInPlace}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-600/90 hover:bg-emerald-500 text-white text-[11px] font-black shadow transition-all active:scale-95 shrink-0"
                    >
                      <Save className="w-3 h-3 shrink-0" />
                      <span>
                        {savingAthleteSeries
                          ? 'Guardando...'
                          : savedSeriesFlash === 'all'
                            ? 'Plantilla guardada'
                            : 'Guardar plantilla'}
                      </span>
                    </button>
                  </div>
                )}

                {/* Guía explicativa del protocolo Máximo Diario (MD) */}
                {isDailyMaxBlock && (
                  <div className="p-2.5 rounded-xl bg-amber-950/30 border border-amber-500/40 text-[11px] text-amber-100/90 leading-snug space-y-1">
                    <p className="font-black text-amber-300">
                      Protocolo Máximo Diario (MD) — Aproximación + Back-off 2×2
                    </p>
                    <p className="text-slate-300">
                      <strong className="text-sky-300">Aproximación:</strong> 50%/3 → 65%/2 → 75%/1 → 85%/1 → 90%/1 → 95%/1 →{' '}
                      <strong className="text-amber-300">100%/1 (MD)</strong>{' '}
                      <em>(si sale sólido, intentar nuevo PR 102.5–105%; detener al fallo o al perder técnica limpia)</em>. Luego{' '}
                      <strong className="text-emerald-300">Back-off: 2×2 al 90% del MD logrado hoy</strong>.
                    </p>
                  </div>
                )}

                {/* Filas editables por serie */}
                <div className="space-y-1.5">
                  <div className="grid grid-cols-12 gap-1.5 px-2 text-[10px] font-bold uppercase text-slate-400">
                    <span className="col-span-2">Serie</span>
                    <span className="col-span-2 text-center">Reps</span>
                    <span className="col-span-2 text-center">Tipo</span>
                    <span className="col-span-3 text-center">Carga / %</span>
                    <span className="col-span-3 text-right pr-1">{isDailyMaxBlock ? 'MD / ×' : ''}</span>
                  </div>

                  {activeSetDetails.map((sd, sIdx) => {
                    const firstEx = currentBlockExercises[0] || '';
                    const targetAthId = seriesTargetAthleteId || '';
                    let autoKg = null;
                    let refLabel = '';
                    if (firstEx && targetAthId && parseFloat(sd.value) > 0) {
                      if (sd.mode === 'kg') {
                        autoKg = parseFloat(sd.value);
                      } else {
                        const norm = firstEx.trim().toLowerCase();
                        const matchingRms = (rmRecords || []).filter(
                          r => r.userId === targetAthId && String(r.exercise || '').trim().toLowerCase() === norm
                        );
                        const latestMdRec = isDailyMaxBlock
                          ? [...matchingRms]
                              .filter(r => r.isDailyMaxRecord || /m[aá]ximo\s+diario|\bMD\b/i.test(String(r.notes || '')))
                              .sort((a, b) => toLocalISODate(b.date).localeCompare(toLocalISODate(a.date)))[0]
                          : null;
                        const bestRM = matchingRms.reduce((m, r) => Math.max(m, parseFloat(r.weight) || 0), 0);
                        const baseRef = latestMdRec ? parseFloat(latestMdRec.weight) : bestRM;
                        refLabel = latestMdRec ? `MD ${baseRef}kg` : (bestRM > 0 ? `1RM ${bestRM}kg` : '');
                        if (baseRef > 0) {
                          autoKg = Math.round((baseRef * parseFloat(sd.value) / 100) * 2) / 2;
                        }
                      }
                    }

                    const handleMarkRowAsDailyMax = async () => {
                      // 1) Marcar esta serie como el MD del bloque (solo para el atleta activo o plantilla)
                      updateActiveSetDetails(prev =>
                        prev.map((row, idx) => {
                          if (idx === sIdx) return { ...row, phase: 'md' };
                          if (row.phase === 'md') return { ...row, phase: idx < sIdx ? 'warmup' : 'pr' };
                          return row;
                        })
                      );
                      // 2) Si hay atleta y peso calculado, registrar inmediatamente como 1RM del día (MD) para la próxima sesión
                      if (autoKg > 0 && firstEx && targetAthId && typeof addRMRecord === 'function') {
                        const athName = athletes.find(a => a.id === targetAthId)?.name || 'Atleta';
                        const ok = await addRMRecord({
                          userId: targetAthId,
                          exercise: firstEx,
                          weight: autoKg,
                          date: date || toLocalISODate(new Date()),
                          isDailyMaxRecord: true,
                          notes: `Máximo Diario (MD — ${sd.value}${sd.mode === 'kg' ? ' kg' : '%'} · ${sessionTitle.trim() || 'Sesión'})`
                        });
                        if (ok) {
                          showNotification?.(`MD guardado para ${athName}: ${autoKg} kg (vigente para la próxima sesión MD).`);
                        }
                      }
                    };

                    return (
                      <div
                        key={sIdx}
                        className={`grid grid-cols-12 gap-1.5 items-center rounded-xl px-2 py-1.5 border ${
                          sd.phase === 'md'
                            ? 'bg-amber-950/25 border-amber-500/50'
                            : 'bg-slate-900/80 border-slate-800'
                        }`}
                      >
                        <div className="col-span-2 flex flex-col leading-tight">
                          <span className="text-xs font-black font-mono text-sky-400">
                            S{sIdx + 1}
                          </span>
                          {sd.phase === 'warmup' && (
                            <span className="text-[9px] font-bold text-slate-400">Aprox</span>
                          )}
                          {sd.phase === 'md' && (
                            <span className="text-[9px] font-black text-amber-400">MD</span>
                          )}
                          {sd.phase === 'pr' && (
                            <span className="text-[9px] font-black text-purple-400">PR &gt;100%</span>
                          )}
                          {sd.phase === 'backoff' && (
                            <span className="text-[9px] font-black text-emerald-400">90% MD</span>
                          )}
                        </div>

                        <input
                          type="text"
                          value={sd.reps}
                          onChange={e => handleUpdateVariableSet(sIdx, 'reps', e.target.value)}
                          placeholder="3"
                          className="col-span-2 bg-slate-950 border border-slate-700 rounded-lg px-2 py-1 text-xs font-mono font-bold text-white text-center focus:outline-none focus:border-sky-500"
                        />

                        <button
                          type="button"
                          onClick={() => handleUpdateVariableSet(sIdx, 'mode', sd.mode === 'pct' ? 'kg' : 'pct')}
                          className={`col-span-2 py-1 rounded-lg text-[10px] font-black border transition-colors cursor-pointer ${
                            sd.mode === 'pct'
                              ? 'bg-amber-500/15 border-amber-500/40 text-amber-300'
                              : 'bg-emerald-500/15 border-emerald-500/40 text-emerald-300'
                          }`}
                          title="Cambiar entre % 1RM y kg fijos"
                        >
                          {sd.mode === 'pct' ? '%1RM' : 'kg'}
                        </button>

                        <div className="col-span-3 flex flex-col items-center gap-0.5 min-w-0">
                          <input
                            type="number"
                            step="0.5"
                            value={sd.value}
                            onChange={e => handleUpdateVariableSet(sIdx, 'value', e.target.value)}
                            placeholder={sd.mode === 'pct' ? '80' : '60'}
                            className="w-full bg-slate-950 border border-slate-700 rounded-lg px-1.5 py-1 text-xs font-mono font-bold text-white text-center focus:outline-none focus:border-amber-500"
                          />
                          {sd.mode === 'pct' && autoKg && (
                            <span
                              className="text-[10px] font-mono font-bold text-emerald-400 leading-none truncate max-w-full"
                              title={refLabel ? `Calculado sobre ${refLabel}` : `Calculado para ${firstEx}`}
                            >
                              {autoKg} kg
                            </span>
                          )}
                        </div>

                        <div className="col-span-3 flex items-center justify-end gap-1.5 shrink-0">
                          {isDailyMaxBlock && sd.phase !== 'backoff' && (
                            <button
                              type="button"
                              onClick={handleMarkRowAsDailyMax}
                              className={`px-2 py-1 rounded-md text-[10px] font-black border transition-all active:scale-95 ${
                                sd.phase === 'md'
                                  ? 'bg-amber-500 border-amber-400 text-slate-950 shadow'
                                  : 'bg-amber-500/15 hover:bg-amber-500 border-amber-500/40 text-amber-300 hover:text-slate-950'
                              }`}
                              title={
                                autoKg
                                  ? `Marcar esta serie (${autoKg} kg) como Máximo Diario (1RM del día) y dejarlo vigente para la siguiente sesión`
                                  : 'Marcar esta serie como Máximo Diario (MD)'
                              }
                            >
                              MD
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => handleRemoveVariableSet(sIdx)}
                            disabled={activeSetDetails.length <= 1}
                            className="p-1 text-slate-500 hover:text-red-400 disabled:opacity-30"
                            title="Quitar serie"
                          >
                            <X className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>

                <div className="flex flex-wrap gap-2">
                  {isDailyMaxBlock && (
                    <button
                      type="button"
                      onClick={() => {
                        updateActiveSetDetails(prev => {
                          const mdIdx = prev.findIndex(r => r.phase === 'md');
                          const firstBackoffIdx = prev.findIndex(r => r.phase === 'backoff');
                          const insertAt = mdIdx >= 0 ? mdIdx : (firstBackoffIdx >= 0 ? firstBackoffIdx : prev.length);
                          const prevRow = insertAt > 0 ? prev[insertAt - 1] : null;
                          const mode = prevRow?.mode || 'kg';
                          const prevVal = parseFloat(prevRow?.value) || 0;
                          const nextVal = mode === 'kg'
                            ? (prevVal > 0 ? String(prevVal + 5) : '')
                            : String(Math.min(97.5, prevVal > 0 ? prevVal + 2.5 : 92.5));
                          const newRow = { reps: '1', mode, value: nextVal, phase: 'warmup' };
                          const copy = [...prev];
                          copy.splice(insertAt, 0, newRow);
                          return copy;
                        });
                      }}
                      className="flex-1 min-w-[140px] py-2 px-3 rounded-xl border border-dashed border-amber-500/50 bg-amber-500/10 hover:bg-amber-500/20 text-amber-300 text-xs font-black flex items-center justify-center gap-1.5 transition-colors"
                      title="Inserta una serie intermedia de aproximación justo antes del Máximo Diario (MD)"
                    >
                      <Plus className="w-3.5 h-3.5 shrink-0" />
                      <span>Aprox. antes del MD</span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={handleAddVariableSet}
                    className="flex-1 min-w-[130px] py-2 px-3 rounded-xl border border-dashed border-sky-500/40 bg-sky-500/10 hover:bg-sky-500/20 text-sky-300 text-xs font-bold flex items-center justify-center gap-1.5 transition-colors"
                  >
                    <Plus className="w-3.5 h-3.5 shrink-0" />
                    <span>Agregar Serie ({activeSetDetails.length + 1})</span>
                  </button>
                  {isDailyMaxBlock && (
                    <button
                      type="button"
                      onClick={() => {
                        updateActiveSetDetails(prev => {
                          const firstBackoffIdx = prev.findIndex(r => r.phase === 'backoff');
                          const lastPr = [...prev].reverse().find(r => r.phase === 'pr');
                          const mdRow = prev.find(r => r.phase === 'md');
                          const refRow = lastPr || mdRow;
                          const mode = refRow?.mode || 'pct';
                          const refVal = parseFloat(refRow?.value) || (mode === 'kg' ? 0 : 100);
                          const nextVal = mode === 'kg'
                            ? (refVal > 0 ? String(refVal + 2.5) : '')
                            : String(refVal + 2.5);
                          const newRow = { reps: '1', mode, value: nextVal, phase: 'pr' };
                          if (firstBackoffIdx >= 0) {
                            const copy = [...prev];
                            copy.splice(firstBackoffIdx, 0, newRow);
                            return copy;
                          }
                          return [...prev, newRow];
                        });
                      }}
                      className="px-3 py-2 rounded-xl border border-dashed border-purple-500/50 bg-purple-500/15 hover:bg-purple-500/25 text-purple-300 text-xs font-black flex items-center justify-center gap-1.5 transition-colors"
                      title="Inserta una serie de intento de Nuevo PR (>100% o +2.5 kg) antes de las series de respaldo 2×2"
                    >
                      <Plus className="w-3.5 h-3.5 shrink-0" />
                      <span>Intento PR (&gt;100%)</span>
                    </button>
                  )}
                </div>
              </div>
            )}

            {setScheme === 'uniform' && loadMode === 'pct' && effectivePct && currentBlockExercises.length > 0 && (
              <div className="pt-2.5 border-t border-slate-700/70 space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <span className="text-[11px] font-bold text-slate-400 shrink-0">Atleta:</span>
                    <select
                      value={calcAthleteId}
                      onChange={e => {
                        setCalcAthleteId(e.target.value);
                        setActivePlatePreview(null);
                      }}
                      className="bg-slate-900 border border-slate-700 rounded-lg px-2.5 py-1 text-xs text-white font-semibold focus:outline-none focus:ring-1 focus:ring-amber-500 max-w-[180px] truncate"
                    >
                      {athletes.map(a => (
                        <option key={a.id} value={a.id}>{a.name}</option>
                      ))}
                    </select>
                  </div>

                  <div className="flex items-center gap-1 bg-slate-900 p-0.5 rounded-lg border border-slate-700 text-[11px] font-bold">
                    {[20, 15].map(bw => (
                      <button
                        key={bw}
                        type="button"
                        onClick={() => setCalcBarWeight(bw)}
                        className={`px-2 py-0.5 rounded-md transition-colors ${
                          calcBarWeight === bw ? 'bg-red-600 text-white' : 'text-slate-400 hover:text-white'
                        }`}
                      >
                        Barra {bw}kg
                      </button>
                    ))}
                  </div>
                </div>

                <div className="space-y-1.5">
                  {exerciseTargets.map(item => {
                    const isPreviewOpen = activePlatePreview?.exercise === item.exercise;
                    const shortSrc = item.sourceExercise ? item.sourceExercise.split('(')[0].trim() : '';
                    return (
                      <div
                        key={item.exercise}
                        className="bg-slate-900/80 border border-slate-700/60 rounded-lg px-3 py-2 text-xs space-y-1.5"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="min-w-0">
                            <p className="font-bold text-white truncate">{item.exercise}</p>
                            {item.bestRM > 0 ? (
                              <p className="text-[11px] text-slate-400 font-mono">
                                {item.isFallback ? `Ref. ${shortSrc}` : '1RM'} {item.bestRM} kg →{' '}
                                <span className="text-amber-400 font-bold">
                                  {item.targetWeight} kg ({effectivePct}%)
                                </span>
                              </p>
                            ) : (
                              <p className="text-[11px] text-slate-500 italic">Sin 1RM registrado para este atleta</p>
                            )}
                          </div>

                          {item.targetWeight > 0 && (
                            <button
                              type="button"
                              onClick={() =>
                                setActivePlatePreview(isPreviewOpen ? null : { exercise: item.exercise, targetWeight: item.targetWeight })
                              }
                              className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-bold border transition-colors shrink-0 ${
                                isPreviewOpen
                                  ? 'bg-red-600 text-white border-red-500'
                                  : 'bg-slate-800 text-slate-200 border-slate-600 hover:border-amber-400'
                              }`}
                            >
                              <Dumbbell className="w-3.5 h-3.5" />
                              <span>{isPreviewOpen ? 'Ocultar Barra' : 'Ver Barra'}</span>
                            </button>
                          )}
                        </div>
                        {item.attendeeWeights && item.attendeeWeights.length > 1 && (
                          <div className="flex flex-wrap items-center gap-1.5 pt-1 border-t border-slate-800/70">
                            <span className="text-[10px] font-bold text-slate-500 uppercase">Asistentes:</span>
                            {item.attendeeWeights.map(aw => (
                              <span
                                key={aw.id}
                                title={`${aw.fullName} — ${aw.isFallback ? `Ref. 1RM ${aw.sourceExercise}` : '1RM'}: ${aw.rm} kg`}
                                className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-emerald-500/15 border border-emerald-500/35 text-emerald-300 font-mono text-[10px] font-bold"
                              >
                                <span className="font-sans text-slate-200">{aw.name}:</span>
                                <span>{aw.kg} kg</span>
                              </span>
                            ))}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>

                {activePlatePreview && (
                  <div className="pt-1">
                    <PlateVisualizer
                      targetWeight={activePlatePreview.targetWeight}
                      barWeight={calcBarWeight}
                      userInventory={savedInventory}
                    />
                  </div>
                )}
              </div>
            )}
          </div>

          <div className="space-y-3">
            <div>
              <label className="block text-[10px] font-bold text-slate-400 uppercase mb-1.5">
                Agrupación / Complex / Superserie (Opcional)
              </label>
              <div className="flex flex-wrap gap-1.5">
                {[
                  { id: '', label: 'Bloque Estándar' },
                  { id: 'Complex', label: 'Complex' },
                  { id: 'Superserie A', label: 'Superserie A' },
                  { id: 'Superserie B', label: 'Superserie B' },
                  { id: 'Superserie C', label: 'Superserie C' },
                  { id: 'Circuito', label: 'Circuito' }
                ].map(opt => (
                  <button
                    key={opt.id || 'std'}
                    type="button"
                    onClick={() => setSupersetTag(opt.id)}
                    className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border transition-colors cursor-pointer ${
                      supersetTag === opt.id
                        ? opt.id
                          ? 'bg-purple-600 border-purple-500 text-white shadow'
                          : 'bg-slate-700 border-slate-600 text-white'
                        : 'bg-slate-900/70 border-slate-800 text-slate-400 hover:text-white'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1.5 uppercase">
                Notas del Bloque (RPE, Series, Descanso, Porcentajes)
              </label>
              <textarea
                rows="2"
                value={sessionNotes}
                onChange={e => setSessionNotes(e.target.value)}
                placeholder="Ej. 4 series x 3 reps @ 80%, 2 min descanso entre rondas..."
                className="w-full bg-slate-800 border border-slate-700 rounded-xl px-3.5 py-2.5 text-white focus:outline-none focus:ring-2 focus:ring-red-500 text-sm"
              />
            </div>
          </div>

          <div className="flex gap-2">
            <button
              type="button"
              onClick={saveBlockToSession}
              disabled={currentBlockExercises.length === 0}
              className={`flex-1 flex items-center justify-center gap-2 font-bold py-2.5 px-4 rounded-xl transition-all text-sm ${
                currentBlockExercises.length > 0 
                  ? editingBlockId !== null
                    ? 'bg-amber-600 hover:bg-amber-500 text-white shadow-md'
                    : 'bg-blue-600 hover:bg-blue-700 text-white shadow-md' 
                  : 'bg-slate-800 text-slate-500 cursor-not-allowed'
              }`}
            >
              {editingBlockId !== null ? <Check className="w-4 h-4" /> : <Plus className="w-4 h-4" />}
              <span>{editingBlockId !== null ? 'Actualizar Bloque' : 'Guardar Bloque en la Sesión'}</span>
            </button>

            {editingBlockId !== null && (
              <button
                type="button"
                onClick={cancelEditingBlock}
                className="px-4 py-2.5 bg-slate-800 hover:bg-slate-700 text-slate-300 rounded-xl text-sm font-semibold transition-colors"
              >
                Cancelar
              </button>
            )}
          </div>

          {/* Resumen de Bloques guardados en la sesión */}
          <div className="border-t border-slate-800 pt-5">
            <h4 className="text-sm font-bold text-white mb-3 flex items-center justify-between">
              <span>Bloques en esta sesión ({sessionBlocks.length}):</span>
              <span className="text-xs text-slate-400 font-normal">Toca editar para modificar</span>
            </h4>
            {sessionBlocks.length === 0 ? (
              <p className="text-xs text-slate-500 italic">Aún no hay bloques añadidos a esta sesión.</p>
            ) : (
              <div className="space-y-2.5">
                {sessionBlocks.map((b, idx) => (
                  <div 
                    key={b.id} 
                    className={`p-3.5 rounded-xl border flex items-center justify-between min-w-0 gap-3 transition-all ${
                      editingBlockId === b.id 
                        ? 'bg-amber-950/30 border-amber-500/60 ring-1 ring-amber-500/30' 
                        : 'bg-slate-800/80 border-slate-700'
                    }`}
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-1.5 mb-1">
                        <span className="text-xs font-bold text-red-400">Bloque #{idx + 1}</span>
                        {b.supersetTag && (
                          <span className="text-[10px] font-bold bg-purple-500/20 text-purple-300 border border-purple-500/40 px-1.5 py-0.5 rounded">
                            {b.supersetTag}
                          </span>
                        )}
                        {(Array.isArray(b.setDetails) && b.setDetails.length > 0) ? (
                          <span className="text-[10px] font-mono bg-sky-500/15 text-sky-300 border border-sky-500/30 px-1.5 py-0.5 rounded font-bold">
                            {b.setDetails.length} series {b.isDailyMax || b.setScheme === 'daily_max' ? 'MD' : 'progresivas'}
                          </span>
                        ) : (b.sets || b.reps) ? (
                          <span className="text-[10px] font-mono bg-slate-900 text-slate-200 border border-slate-700 px-1.5 py-0.5 rounded font-bold">
                            {b.sets || 3}×{b.reps || 5}
                          </span>
                        ) : null}
                        {!(Array.isArray(b.setDetails) && b.setDetails.length > 0) && b.percentage && (
                          <span className="text-[10px] font-mono bg-amber-500/15 text-amber-300 border border-amber-500/30 px-1.5 py-0.5 rounded font-bold">
                            {b.percentage}% 1RM
                          </span>
                        )}
                        {!(Array.isArray(b.setDetails) && b.setDetails.length > 0) && b.fixedWeightKg && (
                          <span className="text-[10px] font-mono bg-emerald-500/15 text-emerald-300 border border-emerald-500/30 px-1.5 py-0.5 rounded font-bold">
                            {b.fixedWeightKg} kg
                          </span>
                        )}
                        {editingBlockId === b.id && (
                          <span className="text-[10px] bg-amber-500/20 text-amber-300 px-1.5 py-0.5 rounded font-bold">
                            Editando ahora
                          </span>
                        )}
                      </div>
                      <p className="text-sm font-semibold text-white break-words">
                        {normalizeBlockExercises(b.exercises).length > 0
                          ? normalizeBlockExercises(b.exercises)
                              .map(ex => (b.exerciseReps?.[ex] ? `${b.exerciseReps[ex]}× ${ex}` : ex))
                              .join(' + ')
                          : <span className="text-slate-500 italic">Bloque sin ejercicios (toca editar o eliminar)</span>}
                      </p>
                      {Array.isArray(b.setDetails) && b.setDetails.length > 0 && (
                        <p className="text-[11px] font-mono text-sky-300/90 mt-1 break-words">
                          {b.setDetails.map((sd, i) => `S${i + 1}: ${sd.reps}r@${sd.value}${sd.mode === 'kg' ? 'kg' : '%'}`).join(' · ')}
                        </p>
                      )}
                      {(() => {
                        const athLoads = getBlockAthleteLoads(b);
                        if (athLoads.length === 0) return null;
                        return (
                          <div className="flex flex-wrap gap-1.5 mt-1.5">
                            {athLoads.map(al => (
                              <span
                                key={al.id}
                                title={`${al.fullName} — ${al.isFallback ? `Ref. 1RM ${al.sourceExercise}` : '1RM registrado'}: ${al.rm} kg`}
                                className="inline-flex items-center gap-1 text-[10px] font-mono font-bold px-2 py-0.5 rounded-md bg-emerald-500/15 text-emerald-300 border border-emerald-500/35"
                              >
                                <span className="font-sans text-slate-200">{al.name}:</span>
                                <span>{al.label}</span>
                              </span>
                            ))}
                          </div>
                        );
                      })()}
                      {b.notes && (
                        <p className="text-xs text-slate-400 mt-1 break-words italic">
                          {b.notes}
                        </p>
                      )}
                    </div>
                    
                    <div className="flex flex-wrap items-center justify-end gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => duplicateBlockInSession(b, idx)}
                        className="inline-flex items-center gap-1 px-2 py-1.5 text-[11px] font-bold text-sky-300 hover:text-white bg-sky-500/10 hover:bg-sky-500/25 border border-sky-500/30 rounded-lg transition-colors"
                        title="Repetir este mismo bloque debajo (ideal para superseries)"
                      >
                        <Copy className="w-3.5 h-3.5" />
                        <span className="hidden sm:inline">Repetir</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => cloneBlockToEditor(b)}
                        className="inline-flex items-center gap-1 px-2 py-1.5 text-[11px] font-bold text-emerald-300 hover:text-white bg-emerald-500/10 hover:bg-emerald-500/25 border border-emerald-500/30 rounded-lg transition-colors"
                        title="Copiar estructura al editor como nuevo bloque para cambiar ejercicio o peso"
                      >
                        <Layers className="w-3.5 h-3.5" />
                        <span className="hidden sm:inline">Usar base</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => startEditingBlock(b)}
                        className="p-1.5 text-slate-400 hover:text-amber-400 hover:bg-slate-700/60 rounded-lg transition-colors"
                        title="Modificar este bloque"
                      >
                        <Edit3 className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => removeBlock(b.id)}
                        className="p-1.5 text-slate-400 hover:text-red-400 hover:bg-slate-700/60 rounded-lg transition-colors"
                        title="Eliminar este bloque"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Barra fija inferior siempre visible para no olvidar guardar la sesión (especialmente en móvil) */}
      <div className="fixed bottom-[64px] left-0 right-0 lg:sticky lg:bottom-3 z-30 px-3 sm:px-4 lg:px-0 pointer-events-none">
        <div className="max-w-5xl mx-auto bg-slate-900/95 backdrop-blur-md border border-emerald-500/40 rounded-2xl p-3 shadow-2xl shadow-slate-950/90 flex items-center justify-between gap-3 pointer-events-auto">
          <div className="min-w-0">
            <p className="text-xs font-extrabold text-white truncate">
              {sessionTitle.trim() || (isEditing ? 'Editando Sesión' : 'Nueva Sesión')}
            </p>
            <p className="text-[11px] text-slate-400">
              {sessionBlocks.length} bloque(s) · {selectedAttendees.length} atleta(s)
              {editingBlockId !== null ? ' · Editando bloque' : ''}
            </p>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={onBack}
              className="px-3 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-bold transition-colors"
            >
              Cancelar
            </button>
            <button
              type="button"
              onClick={handleSaveFullSession}
              disabled={sessionBlocks.length === 0 || selectedAttendees.length === 0}
              className="inline-flex items-center gap-2 px-4 sm:px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-45 disabled:cursor-not-allowed text-white text-xs sm:text-sm font-black shadow-lg shadow-emerald-950/40 transition-all active:scale-95"
            >
              <Save className="w-4 h-4 shrink-0" />
              <span>{isEditing ? 'Guardar Cambios' : 'Guardar Sesión'}</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
