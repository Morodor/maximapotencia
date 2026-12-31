import React, { useMemo, useState, useRef } from 'react';
import { useApp } from '../../context/AppContext';
import { extractStructuredTextFromPdf, parseTrainingPlanText } from '../../utils/pdfPlanParser';
import { downloadOfficialExcelTemplate, parseExcelOrCsvPlan } from '../../utils/excelPlanParser';
import { sendPlanNotificationEmail, extractAthleteEmails } from '../../utils/emailNotifier';
import { toLocalISODate, parseLocalDate } from '../../utils/dateUtils';
import { ExerciseSearchSelect } from '../common/ExerciseSearchSelect';
import {
  X,
  FileUp,
  FileText,
  Layers,
  ClipboardList,
  CheckCircle2,
  Circle,
  Trash2,
  Building2,
  Users,
  UserCheck,
  Sparkles,
  AlertCircle,
  Loader2,
  Check,
  FileSpreadsheet,
  Download,
  Mail
} from 'lucide-react';

export const PlanImportModal = ({ isOpen, onClose, defaultImportMode = 'mesocycles', onImported = null }) => {
  const {
    athletes,
    groups,
    exercises,
    addMesocycle,
    addSession,
    showNotification,
    allowedGyms = [],
    activeGymId,
    currentUser
  } = useApp();

  const fileInputRef = useRef(null);
  const [activeTab, setActiveTab] = useState('source'); // 'source' | 'preview'
  const [pastedText, setPastedText] = useState('');
  const [fileName, setFileName] = useState('');
  const [isParsing, setIsParsing] = useState(false);
  const [isDragging, setIsDragging] = useState(false);
  const [parseError, setParseError] = useState('');

  // Datos parseados editables
  const [parsedMesos, setParsedMesos] = useState([]);
  const [importMode, setImportMode] = useState(defaultImportMode); // 'mesocycles' | 'sessions' | 'both'
  // Días de la semana elegidos (JS getDay(): 1=Lun, 2=Mar, 3=Mié, 4=Jue, 5=Vie, 6=Sáb, 0=Dom)
  const [selectedWeekdays, setSelectedWeekdays] = useState([1, 4]); // Por defecto Lun y Jue (2/sem)
  const [optionStrategy, setOptionStrategy] = useState('merge_ab'); // 'merge_ab' | 'only_a' | 'only_b' | 'separate'
  const [includeDeloadWeek, setIncludeDeloadWeek] = useState(true);
  const [athletesChooseDates, setAthletesChooseDates] = useState(false);
  const [startDate, setStartDate] = useState(() => toLocalISODate(new Date()));

  const WEEKDAY_CHIPS = [
    { day: 1, label: 'Lun' },
    { day: 2, label: 'Mar' },
    { day: 3, label: 'Mié' },
    { day: 4, label: 'Jue' },
    { day: 5, label: 'Vie' },
    { day: 6, label: 'Sáb' },
    { day: 0, label: 'Dom' }
  ];

  const toggleWeekday = (dNum) => {
    setSelectedWeekdays(prev => {
      if (prev.includes(dNum)) {
        if (prev.length <= 1) return prev; // Siempre dejar al menos 1 día
        return prev.filter(x => x !== dNum);
      }
      return [...prev, dNum];
    });
  };
  const [targetScope, setTargetScope] = useState('all'); // 'all' | 'group' | 'athletes'
  const [groupId, setGroupId] = useState('');
  const [selectedAthleteIds, setSelectedAthleteIds] = useState([]);
  const [notifyByEmail, setNotifyByEmail] = useState(true);
  const [isSaving, setIsSaving] = useState(false);

  const activeGymName = useMemo(
    () => (allowedGyms || []).find(g => g.id === activeGymId)?.name || 'Máxima Potencia',
    [allowedGyms, activeGymId]
  );

  const targetAthletesList = useMemo(() => {
    if (targetScope === 'athletes') {
      return (athletes || []).filter(a => selectedAthleteIds.includes(a.id));
    }
    if (targetScope === 'group' && groupId) {
      const grp = (groups || []).find(g => g.id === groupId);
      return (athletes || []).filter(
        a => (a.groupIds || []).includes(groupId) || (grp?.athleteIds || []).includes(a.id)
      );
    }
    return athletes || [];
  }, [targetScope, selectedAthleteIds, groupId, groups, athletes]);

  const targetEmailCount = useMemo(
    () => extractAthleteEmails(targetAthletesList).length,
    [targetAthletesList]
  );

  const allExerciseNames = useMemo(() => {
    const list = [];
    Object.values(exercises || {}).forEach(arr => {
      (arr || []).forEach(e => {
        if (e?.name && !list.includes(e.name)) list.push(e.name);
      });
    });
    return list.sort((a, b) => a.localeCompare(b));
  }, [exercises]);

  const selectedMesos = useMemo(
    () => parsedMesos.filter(m => m.selected && m.items.length > 0),
    [parsedMesos]
  );

  const hasOptionsAB = useMemo(() => {
    return selectedMesos.some(m => m.items.some(it => /opci[oó]n\s+[ab]/i.test(it.day || '')));
  }, [selectedMesos]);

  // Construir lista de sesiones agrupadas según optionStrategy
  const buildGroupedSessionsForMeso = (m) => {
    const byKey = new Map();
    m.items.forEach(it => {
      const rawDay = String(it.day || 'Día 1').trim();
      const optMatch = rawDay.match(/·\s*(Opci[oó]n\s+[A-Z0-9]+)/i);
      const optTag = optMatch ? optMatch[1].trim() : '';
      const baseDay = rawDay.replace(/\s*·\s*Opci[oó]n\s+[A-Z0-9]+/i, '').trim() || 'Día 1';

      if (optionStrategy === 'only_a' && optTag && !/opci[oó]n\s+a\b/i.test(optTag)) return;
      if (optionStrategy === 'only_b' && optTag && !/opci[oó]n\s+b\b/i.test(optTag)) return;

      const groupKey = optionStrategy === 'separate' ? rawDay : baseDay;
      if (!byKey.has(groupKey)) byKey.set(groupKey, []);
      byKey.get(groupKey).push({
        ...it,
        _optTag: optionStrategy === 'merge_ab' ? optTag : ''
      });
    });
    return Array.from(byKey.entries());
  };

  // Contar cuántas sesiones diarias se generarían
  const sessionsPreviewCount = useMemo(() => {
    let count = 0;
    selectedMesos.forEach(m => {
      count += buildGroupedSessionsForMeso(m).length;
    });
    return count;
  }, [selectedMesos, optionStrategy]);

  if (!isOpen) return null;

  const runParser = (rawText, sourceLabel = '') => {
    setParseError('');
    const result = parseTrainingPlanText(rawText, allExerciseNames);
    if (!result.mesocycles || result.mesocycles.length === 0) {
      setParseError('No se detectaron ejercicios en el documento. Verifica que el PDF tenga texto seleccionable (no solo imagen escaneada) o pega el texto manualmente.');
      return;
    }
    setParsedMesos(result.mesocycles);
    if (sourceLabel) setFileName(sourceLabel);
    const hasExplicitDeload = result.mesocycles.some(m => m.isDeloadBlock);
    if (hasExplicitDeload) setIncludeDeloadWeek(false);
    setImportMode(defaultImportMode);
    setActiveTab('preview');
  };

  const processFile = async (file) => {
    if (!file || isParsing) return;
    const lowerName = (file.name || '').toLowerCase();
    const isExcel = lowerName.endsWith('.xlsx') || lowerName.endsWith('.xls') || lowerName.endsWith('.csv');
    const isPdf = file.type === 'application/pdf' || lowerName.endsWith('.pdf');
    const isTxt = file.type === 'text/plain' || lowerName.endsWith('.txt');

    if (!isExcel && !isPdf && !isTxt) {
      setParseError('Formato no soportado. Arrastra o selecciona un archivo Excel (.xlsx / .csv), PDF (.pdf) o texto (.txt).');
      return;
    }

    setIsParsing(true);
    setParseError('');
    try {
      if (isExcel) {
        const result = await parseExcelOrCsvPlan(file, allExerciseNames);
        if (!result.mesocycles || result.mesocycles.length === 0) {
          setParseError('No se encontraron filas de ejercicios en el Excel/CSV. Descarga la Plantilla Oficial para ver el formato exacto.');
          return;
        }
        setParsedMesos(result.mesocycles);
        setFileName(file.name);
        setImportMode(defaultImportMode);
        setActiveTab('preview');
        return;
      }

      const text = isTxt ? await file.text() : await extractStructuredTextFromPdf(file);
      if (!text || text.trim().length < 15) {
        setParseError('El PDF parece ser una imagen escaneada sin capa de texto. Copia y pega el texto en el cuadro inferior.');
        return;
      }
      setPastedText(text);
      runParser(text, file.name);
    } catch (err) {
      console.error('Error leyendo archivo:', err);
      setParseError(`No se pudo leer el archivo: ${err.message || 'archivo inválido'}`);
    } finally {
      setIsParsing(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const handleFileChange = async (e) => {
    const file = e.target.files?.[0];
    if (file) await processFile(file);
  };

  const handleDragOver = (e) => {
    e.preventDefault();
    e.stopPropagation();
    if (!isDragging) setIsDragging(true);
  };

  const handleDragLeave = (e) => {
    e.preventDefault();
    e.stopPropagation();
    // Solo desactivar si salimos realmente del contenedor
    if (!e.currentTarget.contains(e.relatedTarget)) {
      setIsDragging(false);
    }
  };

  const handleDrop = async (e) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);
    const file = e.dataTransfer?.files?.[0];
    if (file) await processFile(file);
  };

  const handleToggleMeso = (mesoId) => {
    setParsedMesos(prev => prev.map(m => (m.id === mesoId ? { ...m, selected: !m.selected } : m)));
  };

  const handleUpdateMesoField = (mesoId, field, value) => {
    setParsedMesos(prev => prev.map(m => (m.id === mesoId ? { ...m, [field]: value } : m)));
  };

  const handleUpdateItem = (mesoId, itemId, field, value) => {
    setParsedMesos(prev => prev.map(m => {
      if (m.id !== mesoId) return m;
      return {
        ...m,
        items: m.items.map(it => (it.id === itemId ? { ...it, [field]: value } : it))
      };
    }));
  };

  const handleDeleteItem = (mesoId, itemId) => {
    setParsedMesos(prev => prev.map(m => {
      if (m.id !== mesoId) return m;
      return { ...m, items: m.items.filter(it => it.id !== itemId) };
    }));
  };

  const toggleAthleteId = (id) => {
    setSelectedAthleteIds(prev => (prev.includes(id) ? prev.filter(x => x !== id) : [...prev, id]));
  };

  const resolveTargetAttendees = () => {
    if (targetScope === 'athletes') return selectedAthleteIds;
    if (targetScope === 'group' && groupId) {
      const grp = (groups || []).find(g => g.id === groupId);
      return (athletes || [])
        .filter(a => (a.groupIds || []).includes(groupId) || (grp?.athleteIds || []).includes(a.id))
        .map(a => a.id);
    }
    return (athletes || []).map(a => a.id);
  };

  const handleImportConfirm = async () => {
    if (selectedMesos.length === 0) return;
    if (targetScope === 'group' && !groupId) {
      showNotification('Selecciona una cuadrilla de destino.', true);
      return;
    }
    if (targetScope === 'athletes' && selectedAthleteIds.length === 0) {
      showNotification('Selecciona al menos un atleta de destino.', true);
      return;
    }

    setIsSaving(true);
    try {
      const attendeeIds = resolveTargetAttendees();

      const shouldCreateMesos = athletesChooseDates || importMode === 'mesocycles' || importMode === 'both';
      const shouldCreateSessions = !athletesChooseDates && (importMode === 'sessions' || importMode === 'both');
      let createdMesos = 0;
      let createdSessions = 0;

      if (shouldCreateMesos) {
        let scopeLabel = 'Toda la sede';
        let finalGroupId = '';
        let finalAthleteIds = [];
        if (targetScope === 'group' && groupId) {
          finalGroupId = groupId;
          scopeLabel = (groups || []).find(g => g.id === groupId)?.name || 'Cuadrilla';
        } else if (targetScope === 'athletes') {
          finalAthleteIds = selectedAthleteIds;
          scopeLabel = selectedAthleteIds.length === 1
            ? ((athletes || []).find(a => a.id === selectedAthleteIds[0])?.name || '1 atleta')
            : `${selectedAthleteIds.length} atletas`;
        }

        let offsetWeeks = 0;
        let mesoOrderIdx = 0;
        for (const m of selectedMesos) {
          let mesoStart = '';
          const workW = Number(m.weeks) || 4;
          if (!athletesChooseDates && startDate) {
            const baseDate = parseLocalDate(startDate);
            baseDate.setDate(baseDate.getDate() + offsetWeeks * 7);
            mesoStart = toLocalISODate(baseDate);
            offsetWeeks += workW + (!m.isDeloadBlock && includeDeloadWeek ? 1 : 0);
          }

          const ok = await addMesocycle({
            name: m.name.trim() || 'Mesociclo Importado',
            phase: m.phase || 'potencia_vbt',
            weeks: workW,
            orderIndex: mesoOrderIdx++,
            includeDeloadWeek: m.isDeloadBlock ? false : Boolean(m.includeDeloadWeek || includeDeloadWeek),
            hasExplicitDeloadItems: Boolean(m.hasExplicitDeloadItems),
            deloadVolumePct: 50,
            selfScheduleByAthlete: Boolean(athletesChooseDates),
            targetScope: finalAthleteIds.length > 0 ? 'athletes' : finalGroupId ? 'group' : 'all',
            groupId: finalGroupId,
            athleteIds: finalAthleteIds,
            groupName: scopeLabel,
            startDate: mesoStart,
            notes: m.focus || '',
            items: m.items.map(it => ({
              day: it.day || 'Día 1',
              ...(it.week ? { week: Number(it.week) } : {}),
              ...(it.isDeloadItem ? { isDeloadItem: true } : {}),
              exercise: it.exercise,
              sets: Number(it.sets) || 3,
              reps: String(it.reps || '5'),
              pct1rm: Number(it.pct1rm) || 0,
              fixedWeightKg: it.fixedWeightKg || '',
              vbtTarget: it.vbtTarget || '',
              notes: it.notes || ''
            }))
          });
          if (ok) createdMesos += 1;
        }
      }

      if (shouldCreateSessions) {
        // Generar fechas exactas según los días de la semana elegidos (Lun–Dom) a partir de startDate
        const allowedDaysSet = new Set(selectedWeekdays.length > 0 ? selectedWeekdays : [1, 4]);
        const cursorDate = parseLocalDate(startDate);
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

        for (const m of selectedMesos) {
          const grouped = buildGroupedSessionsForMeso(m);
          for (const [dayLabel, dayItems] of grouped) {
            // Si el Excel traía una fecha exacta en la columna Fecha, respetarla; si no, calcular según días Lun-Dom
            const explicitDate = dayItems.find(it => it.date && /^\d{4}-\d{2}-\d{2}$/.test(it.date))?.date || '';
            const scheduledDate = explicitDate || getNextScheduledDateISO();

            const shortMeso = m.name.split(':')[0].trim();
            const title = selectedMesos.length > 1
              ? `${shortMeso} — ${dayLabel}`
              : `${m.name} — ${dayLabel}`;

            const blocks = dayItems.map((it, idx) => {
              const scheme = it.setScheme || 'uniform';
              const isMD = scheme === 'daily_max';
              const isProg = scheme === 'progression' && Array.isArray(it.setDetails) && it.setDetails.length > 0;
              const defaultMdDetails = [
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

              return {
                id: `blk_${Date.now()}_${idx}_${Math.random().toString(36).slice(2, 6)}`,
                supersetTag: it.supersetTag || it._optTag || '',
                exercises: [it.exercise],
                sets: isMD ? defaultMdDetails.length : (isProg ? it.setDetails.length : (Number(it.sets) || 3)),
                reps: isMD ? 'MD' : String(it.reps || '5'),
                percentage: Number(it.pct1rm) > 0 ? String(it.pct1rm) : '',
                fixedWeightKg: it.fixedWeightKg ? String(it.fixedWeightKg) : '',
                velocityTarget: it.vbtTarget ? it.vbtTarget.replace(/[^0-9.,–\-><]/g, '').trim() : '',
                restSeconds: Number(it.restSeconds) || 0,
                notes: [it.vbtTarget ? `VBT: ${it.vbtTarget}` : '', it.notes].filter(Boolean).join(' · '),
                setScheme: isMD ? 'daily_max' : (isProg ? 'progression' : 'uniform'),
                setDetails: isMD ? defaultMdDetails : (isProg ? it.setDetails : [])
              };
            });

            const ok = await addSession({
              title,
              date: scheduledDate,
              attendees: attendeeIds,
              blocks,
              notes: m.focus || `Importado desde ${fileName || 'texto'}`
            });
            if (ok) createdSessions += 1;
          }
        }
      }

      let emailSuffix = '';
      if (notifyByEmail && targetEmailCount > 0) {
        const planTitle = selectedMesos.length === 1
          ? selectedMesos[0].name
          : `Plan de Entrenamiento (${selectedMesos.length} Mesociclos)`;
        const shortMesoList = selectedMesos.map(m => m.name.split(':')[0].trim()).join(' · ');
        const planDetails = athletesChooseDates
          ? `${shortMesoList} — Con fecha libre para que agendes tus propios días.`
          : shouldCreateSessions
            ? `${shortMesoList} — ${createdMesos > 0 ? `${createdMesos} mesociclo(s) y ` : ''}${createdSessions} sesión(es) programadas.`
            : `${shortMesoList} — ${createdMesos} mesociclo(s) disponibles.`;

        const mailRes = await sendPlanNotificationEmail({
          athletes: targetAthletesList,
          planTitle,
          planDetails,
          gymName: activeGymName,
          coachName: currentUser?.displayName || currentUser?.email || '',
          selfScheduleByAthlete: athletesChooseDates,
          startDate: athletesChooseDates ? '' : startDate
        });
        if (mailRes.ok && mailRes.count > 0) {
          emailSuffix = ` · Correo enviado a ${mailRes.count} atleta(s).`;
        }
      }

      if (athletesChooseDates) {
        showNotification(`Importación completada: ${createdMesos} mesociclo(s) guardados sin fecha fija.${emailSuffix}`);
      } else if (importMode === 'both') {
        showNotification(`Importación completada: ${createdMesos} mesociclo(s) y ${createdSessions} sesión(es) en el calendario.${emailSuffix}`);
      } else if (importMode === 'mesocycles') {
        showNotification(`Importación completada: ${createdMesos} mesociclo(s) creados.${emailSuffix}`);
      } else {
        showNotification(`Importación completada: ${createdSessions} sesión(es) creadas (${selectedWeekdays.length} días/sem).${emailSuffix}`);
      }
      if (shouldCreateSessions && typeof onImported === 'function') {
        onImported({ mode: importMode, startDate, created: createdSessions });
      }

      onClose();
    } catch (err) {
      console.error('Error importando plan:', err);
      showNotification('Error al guardar el plan importado: ' + (err.message || ''), true);
    } finally {
      setIsSaving(false);
    }
  };

  const totalItemsSelected = selectedMesos.reduce((acc, m) => acc + m.items.length, 0);

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-sm flex items-center justify-center p-3 sm:p-4 animate-in fade-in duration-150">
      <div className="bg-slate-900 border border-slate-700/80 rounded-2xl shadow-2xl w-full max-w-3xl h-[86dvh] sm:h-[700px] max-h-[90dvh] flex flex-col overflow-hidden">
        {/* Cabecera fija */}
        <div className="shrink-0 px-5 py-4 border-b border-slate-800 bg-slate-950/60 flex items-start justify-between gap-3">
          <div className="min-w-0">
            <div className="flex items-center gap-2 text-[11px] font-bold text-amber-400 uppercase tracking-wider">
              <FileUp className="w-4 h-4 shrink-0" />
              <span>Importador Inteligente de Planes (Excel / CSV / PDF / Texto)</span>
            </div>
            <h3 className="text-base sm:text-lg font-black text-white truncate mt-0.5">
              Cargar Excel o PDF y crear Mesociclos o Sesiones automáticamente
            </h3>
            <p className="text-xs text-slate-400 mt-0.5">
              100% local y gratuito. Soporta plantillas Excel (.xlsx / .csv) sin errores y PDFs multi-columna.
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

        {/* Pestañas fijas */}
        <div className="shrink-0 px-5 py-2.5 border-b border-slate-800 bg-slate-900/90 flex items-center gap-2">
          <button
            type="button"
            onClick={() => setActiveTab('source')}
            className={`flex-1 flex items-center justify-center gap-2 py-2 px-3 rounded-xl text-xs font-bold transition-all ${
              activeTab === 'source'
                ? 'bg-red-600 text-white shadow'
                : 'bg-slate-800/70 text-slate-400 hover:text-white'
            }`}
          >
            <FileUp className="w-3.5 h-3.5 shrink-0" />
            <span>1. Cargar Excel, PDF o Texto</span>
          </button>
          <button
            type="button"
            disabled={parsedMesos.length === 0}
            onClick={() => setActiveTab('preview')}
            className={`flex-1 flex items-center justify-center gap-2 py-2 px-3 rounded-xl text-xs font-bold transition-all disabled:opacity-40 ${
              activeTab === 'preview'
                ? 'bg-amber-500 text-slate-950 shadow'
                : 'bg-slate-800/70 text-slate-400 hover:text-white'
            }`}
          >
            <Sparkles className="w-3.5 h-3.5 shrink-0" />
            <span>2. Revisar y Destino ({parsedMesos.length})</span>
          </button>
        </div>

        {/* Contenido scrollable */}
        <div className="flex-1 overflow-y-auto custom-scrollbar p-5 space-y-4">
          {activeTab === 'source' ? (
            <>
              {/* Botón Descargar Plantilla Excel Oficial */}
              <div className="p-3.5 rounded-2xl bg-emerald-950/25 border border-emerald-500/35 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="flex items-start gap-2.5">
                  <FileSpreadsheet className="w-5 h-5 text-emerald-400 shrink-0 mt-0.5" />
                  <div>
                    <p className="text-xs font-extrabold text-emerald-300">
                      Recomendado: Plantilla Oficial en Excel (.xlsx)
                    </p>
                    <p className="text-[11px] text-slate-300">
                      Incluye encabezados exactos, ejemplos y una 2ª hoja con los {allExerciseNames.length} ejercicios del catálogo para importar con 0% de errores.
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => downloadOfficialExcelTemplate(exercises)}
                  className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-black shrink-0 transition-all active:scale-95"
                >
                  <Download className="w-4 h-4 shrink-0" />
                  <span>Descargar Plantilla Excel</span>
                </button>
              </div>

              {/* Selector de archivo Excel / CSV / PDF con Arrastrar y Soltar */}
              <div
                onClick={() => !isParsing && fileInputRef.current?.click()}
                onDragEnter={handleDragOver}
                onDragOver={handleDragOver}
                onDragLeave={handleDragLeave}
                onDrop={handleDrop}
                className={`border-2 border-dashed rounded-2xl p-6 text-center cursor-pointer transition-all space-y-2.5 ${
                  isDragging
                    ? 'border-amber-400 bg-amber-500/10 ring-2 ring-amber-400/40 scale-[1.01]'
                    : 'border-slate-700 hover:border-amber-400/70 bg-slate-950/60 hover:bg-slate-950'
                }`}
              >
                <input
                  ref={fileInputRef}
                  type="file"
                  accept=".xlsx,.xls,.csv,application/pdf,.pdf,.txt"
                  onChange={handleFileChange}
                  className="hidden"
                />
                {isParsing ? (
                  <>
                    <Loader2 className="w-9 h-9 text-amber-400 mx-auto animate-spin" />
                    <p className="text-sm font-bold text-white">Analizando planilla / documento...</p>
                  </>
                ) : (
                  <>
                    <div className={`w-12 h-12 rounded-2xl border flex items-center justify-center mx-auto transition-transform ${
                      isDragging
                        ? 'bg-amber-500/25 border-amber-400 scale-110'
                        : 'bg-amber-500/15 border-amber-500/35'
                    }`}>
                      <FileUp className="w-6 h-6 text-amber-400" />
                    </div>
                    <p className="text-sm font-extrabold text-white">
                      {isDragging
                        ? 'Suelta tu Excel (.xlsx / .csv) o PDF aquí'
                        : 'Arrastra y suelta tu Excel (.xlsx / .csv) o PDF, o toca para seleccionar'}
                    </p>
                    <p className="text-xs text-slate-400 max-w-md mx-auto">
                      Compatible con planificaciones de 1 o 2 columnas (Día 1 | Día 2), múltiples Mesociclos, Opción A / B, % 1RM y rangos VBT.
                    </p>
                    {fileName && (
                      <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-500/15 border border-emerald-500/35 text-xs font-bold text-emerald-300">
                        <FileText className="w-3.5 h-3.5" />
                        <span>Último cargado: {fileName}</span>
                      </span>
                    )}
                  </>
                )}
              </div>

              {parseError && (
                <div className="p-3.5 rounded-xl bg-red-950/30 border border-red-500/40 flex items-start gap-2.5 text-xs text-red-200">
                  <AlertCircle className="w-4 h-4 text-red-400 shrink-0 mt-0.5" />
                  <span>{parseError}</span>
                </div>
              )}

              {/* Alternativa: pegar texto desde WhatsApp / Word */}
              <div className="bg-slate-950/60 border border-slate-800 rounded-2xl p-4 space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <label className="text-xs font-extrabold text-slate-200 flex items-center gap-1.5">
                    <FileText className="w-4 h-4 text-sky-400 shrink-0" />
                    <span>O pega el texto de tu rutina (WhatsApp / Word / Excel)</span>
                  </label>
                  {pastedText.trim().length > 0 && (
                    <button
                      type="button"
                      onClick={() => runParser(pastedText, fileName || 'Texto pegado')}
                      className="px-3 py-1.5 rounded-xl bg-sky-600 hover:bg-sky-500 text-white text-xs font-bold transition-colors"
                    >
                      Analizar Texto
                    </button>
                  )}
                </div>
                <textarea
                  rows={6}
                  value={pastedText}
                  onChange={e => setPastedText(e.target.value)}
                  placeholder={'Ejemplo:\nMesociclo 1: Fuerza Base (Semanas 1-4)\nDía 1\n1. Sentadilla Trasera: 4x5 (80% 1RM) · VBT: 0.60 m/s\n2. Cargada de Potencia Colgante: 4x3 (75% 1RM)'}
                  className="w-full bg-slate-900 border border-slate-700 rounded-xl p-3 text-xs text-slate-200 font-mono focus:outline-none focus:border-amber-400 resize-none"
                />
              </div>
            </>
          ) : (
            /* PESTAÑA 2: VISTA PREVIA EDITABLE Y DESTINO */
            <div className="space-y-4">
              {/* Configuración de destino e importación */}
              <div className="bg-slate-950/70 border border-slate-800 rounded-xl p-4 space-y-3">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[10px] font-black uppercase tracking-wider text-amber-400 mb-1.5">
                      ¿Cómo deseas guardar esto?
                    </label>
                    <div className="grid grid-cols-3 gap-1.5">
                      <button
                        type="button"
                        onClick={() => {
                          setAthletesChooseDates(false);
                          setImportMode('both');
                        }}
                        className={`flex items-center justify-center gap-1 py-2 px-1.5 rounded-xl border text-[11px] font-bold transition-all ${
                          !athletesChooseDates && importMode === 'both'
                            ? 'bg-emerald-500/20 border-emerald-400 text-emerald-300'
                            : 'bg-slate-900 border-slate-800 text-slate-400 hover:text-white'
                        }`}
                      >
                        <Sparkles className="w-3.5 h-3.5 shrink-0" />
                        <span>Ambos</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setImportMode('mesocycles')}
                        className={`flex items-center justify-center gap-1 py-2 px-1.5 rounded-xl border text-[11px] font-bold transition-all ${
                          athletesChooseDates || importMode === 'mesocycles'
                            ? 'bg-amber-500/20 border-amber-400 text-amber-300'
                            : 'bg-slate-900 border-slate-800 text-slate-400 hover:text-white'
                        }`}
                      >
                        <Layers className="w-3.5 h-3.5 shrink-0" />
                        <span>Mesos ({selectedMesos.length})</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setAthletesChooseDates(false);
                          setImportMode('sessions');
                        }}
                        className={`flex items-center justify-center gap-1 py-2 px-1.5 rounded-xl border text-[11px] font-bold transition-all ${
                          !athletesChooseDates && importMode === 'sessions'
                            ? 'bg-red-500/20 border-red-400 text-red-300'
                            : 'bg-slate-900 border-slate-800 text-slate-400 hover:text-white'
                        }`}
                      >
                        <ClipboardList className="w-3.5 h-3.5 shrink-0" />
                        <span>Sesiones ({sessionsPreviewCount})</span>
                      </button>
                    </div>
                  </div>

                  <div>
                    <label className="block text-[10px] font-black uppercase tracking-wider text-slate-400 mb-1.5">
                      Fecha de Inicio
                    </label>
                    {athletesChooseDates ? (
                      <div className="w-full bg-amber-950/25 border border-amber-500/40 rounded-xl px-3 py-2 text-[11px] font-bold text-amber-300">
                        Libre — cada atleta elige al agendar
                      </div>
                    ) : (
                      <input
                        type="date"
                        value={startDate}
                        onChange={e => setStartDate(e.target.value)}
                        className="w-full bg-slate-900 border border-slate-700 rounded-xl px-3 py-2 text-xs text-white"
                      />
                    )}
                  </div>
                </div>

                {/* Pregunta clave: ¿los atletas escogen sus propias fechas? */}
                <label className="flex items-start gap-2.5 p-2.5 rounded-xl bg-amber-950/20 border border-amber-500/35 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={athletesChooseDates}
                    onChange={e => {
                      const checked = e.target.checked;
                      setAthletesChooseDates(checked);
                      if (checked) setImportMode('mesocycles');
                    }}
                    className="mt-0.5 rounded border-amber-500/60 bg-slate-900 text-amber-500 focus:ring-amber-500"
                  />
                  <div className="text-[11px] leading-snug">
                    <span className="font-extrabold text-amber-300 block">
                      ¿Los atletas escogen las fechas para sus sesiones?
                    </span>
                    <span className="text-slate-400">
                      Guarda solo los Mesociclos sin fecha fija ni sesiones automáticas; cada atleta agendará sus días desde la pestaña Mesociclos.
                    </span>
                  </div>
                </label>

                {/* Opción de Semana extra de Descarga (cuando se importan Mesociclos) */}
                {(athletesChooseDates || importMode === 'mesocycles' || importMode === 'both') && (
                  <label className="flex items-center gap-2 pt-1.5 border-t border-slate-800/80 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={includeDeloadWeek}
                      onChange={e => setIncludeDeloadWeek(e.target.checked)}
                      className="rounded border-emerald-500/60 bg-slate-900 text-emerald-500 focus:ring-emerald-500"
                    />
                    <span className="text-[11px] font-bold text-emerald-300">
                      Añadir semana extra de Descarga automática (-50% series, ej. Semana 5 tras 4 semanas de carga)
                    </span>
                  </label>
                )}

                {/* Selección exacta de días de la semana (Lun–Dom) y manejo de Opciones A/B */}
                {!athletesChooseDates && (importMode === 'sessions' || importMode === 'both') && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1.5 border-t border-slate-800/80">
                    <div>
                      <div className="flex items-center justify-between mb-1.5">
                        <label className="text-[10px] font-black uppercase tracking-wider text-emerald-400">
                          ¿Qué días de la semana? ({selectedWeekdays.length}/sem)
                        </label>
                      </div>
                      <div className="grid grid-cols-7 gap-1">
                        {WEEKDAY_CHIPS.map(w => {
                          const active = selectedWeekdays.includes(w.day);
                          return (
                            <button
                              key={w.day}
                              type="button"
                              onClick={() => toggleWeekday(w.day)}
                              className={`py-1.5 rounded-lg border text-[11px] font-extrabold transition-all ${
                                active
                                  ? 'bg-emerald-500/20 border-emerald-400 text-emerald-300 shadow-sm'
                                  : 'bg-slate-900 border-slate-800 text-slate-500 hover:text-slate-200'
                              }`}
                            >
                              {w.label}
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    {hasOptionsAB && (
                      <div>
                        <label className="block text-[10px] font-black uppercase tracking-wider text-amber-400 mb-1.5">
                          Opciones A / B detectadas
                        </label>
                        <select
                          value={optionStrategy}
                          onChange={e => setOptionStrategy(e.target.value)}
                          className="w-full bg-slate-900 border border-slate-700 rounded-xl px-2.5 py-1.5 text-xs text-white"
                        >
                          <option value="merge_ab">Unir Opción A + B en el mismo Día (2/sem)</option>
                          <option value="only_a">Importar solo Opción A</option>
                          <option value="only_b">Importar solo Opción B</option>
                          <option value="separate">Crear sesiones separadas por Opción</option>
                        </select>
                      </div>
                    )}
                  </div>
                )}

                {/* Destino: Toda la sede | Cuadrilla | Atletas */}
                <div className="space-y-2 pt-1">
                  <label className="block text-[10px] font-black uppercase tracking-wider text-sky-400">
                    Asignar a:
                  </label>
                  <div className="grid grid-cols-3 gap-1.5">
                    <button
                      type="button"
                      onClick={() => setTargetScope('all')}
                      className={`flex items-center justify-center gap-1.5 py-1.5 px-2 rounded-xl border text-xs font-bold ${
                        targetScope === 'all'
                          ? 'bg-sky-500/20 border-sky-400 text-sky-300'
                          : 'bg-slate-900 border-slate-800 text-slate-400'
                      }`}
                    >
                      <Building2 className="w-3.5 h-3.5 shrink-0" />
                      <span>Toda la sede</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setTargetScope('group')}
                      className={`flex items-center justify-center gap-1.5 py-1.5 px-2 rounded-xl border text-xs font-bold ${
                        targetScope === 'group'
                          ? 'bg-sky-500/20 border-sky-400 text-sky-300'
                          : 'bg-slate-900 border-slate-800 text-slate-400'
                      }`}
                    >
                      <Users className="w-3.5 h-3.5 shrink-0" />
                      <span>Cuadrilla</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setTargetScope('athletes')}
                      className={`flex items-center justify-center gap-1.5 py-1.5 px-2 rounded-xl border text-xs font-bold ${
                        targetScope === 'athletes'
                          ? 'bg-sky-500/20 border-sky-400 text-sky-300'
                          : 'bg-slate-900 border-slate-800 text-slate-400'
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
                      className="w-full bg-slate-900 border border-slate-700 rounded-xl px-3 py-2 text-xs text-white"
                    >
                      <option value="">Selecciona una cuadrilla...</option>
                      {(groups || []).map(g => (
                        <option key={g.id} value={g.id}>{g.name}</option>
                      ))}
                    </select>
                  )}

                  {targetScope === 'athletes' && (
                    <div className="flex flex-wrap gap-1.5 max-h-24 overflow-y-auto custom-scrollbar p-1">
                      {(athletes || []).map(a => {
                        const active = selectedAthleteIds.includes(a.id);
                        return (
                          <button
                            key={a.id}
                            type="button"
                            onClick={() => toggleAthleteId(a.id)}
                            className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border text-xs font-bold ${
                              active
                                ? 'bg-emerald-500/20 border-emerald-400 text-emerald-300'
                                : 'bg-slate-900 border-slate-800 text-slate-400'
                            }`}
                          >
                            {active ? <CheckCircle2 className="w-3 h-3" /> : <Circle className="w-3 h-3" />}
                            <span>{a.name}</span>
                          </button>
                        );
                      })}
                    </div>
                  )}

                  {/* Notificación automática por correo a los atletas asignados */}
                  <label
                    className={`flex items-center gap-2.5 p-2.5 rounded-xl border transition-colors ${
                      targetEmailCount > 0
                        ? 'bg-sky-950/25 border-sky-500/35 cursor-pointer'
                        : 'bg-slate-900/50 border-slate-800 opacity-60 cursor-not-allowed'
                    }`}
                  >
                    <input
                      type="checkbox"
                      disabled={targetEmailCount === 0}
                      checked={notifyByEmail && targetEmailCount > 0}
                      onChange={e => setNotifyByEmail(e.target.checked)}
                      className="rounded border-sky-500/60 bg-slate-900 text-sky-500 focus:ring-sky-500"
                    />
                    <Mail className="w-4 h-4 text-sky-400 shrink-0" />
                    <span className="text-[11px] font-bold text-sky-200">
                      {targetEmailCount > 0
                        ? `Enviar aviso por correo a los atletas asignados (${targetEmailCount} con correo registrado)`
                        : 'Sin atletas con correo registrado en este destino'}
                    </span>
                  </label>
                </div>
              </div>

              {/* Listado editable de Mesociclos detectados */}
              <div className="space-y-4">
                {parsedMesos.map(meso => (
                  <div
                    key={meso.id}
                    className={`rounded-xl border p-3.5 space-y-3 transition-all ${
                      meso.selected
                        ? 'bg-slate-950/70 border-slate-700'
                        : 'bg-slate-950/30 border-slate-800/60 opacity-55'
                    }`}
                  >
                    <div className="flex items-start gap-2.5">
                      <button
                        type="button"
                        onClick={() => handleToggleMeso(meso.id)}
                        className="mt-1 text-emerald-400 shrink-0"
                        title={meso.selected ? 'Excluir de la importación' : 'Incluir en la importación'}
                      >
                        {meso.selected ? <CheckCircle2 className="w-5 h-5" /> : <Circle className="w-5 h-5 text-slate-600" />}
                      </button>

                      <div className="flex-1 grid grid-cols-1 sm:grid-cols-4 gap-2">
                        <input
                          type="text"
                          value={meso.name}
                          onChange={e => handleUpdateMesoField(meso.id, 'name', e.target.value)}
                          className="sm:col-span-3 bg-slate-900 border border-slate-700 rounded-lg px-2.5 py-1.5 text-xs font-bold text-white"
                        />
                        <div className="flex items-center gap-1.5">
                          <input
                            type="number"
                            min="1"
                            max="16"
                            value={meso.weeks}
                            onChange={e => handleUpdateMesoField(meso.id, 'weeks', Number(e.target.value) || 4)}
                            className="w-16 bg-slate-900 border border-slate-700 rounded-lg px-2 py-1.5 text-xs font-mono text-white text-center"
                          />
                          <span className="text-[11px] text-slate-400">sem</span>
                        </div>
                      </div>
                    </div>

                    {meso.focus && (
                      <p className="text-[11px] text-slate-400 pl-7 italic">{meso.focus}</p>
                    )}

                    {/* Filas de ejercicios editables (nombre completo visible sin recortes) */}
                    <div className="space-y-2 pl-0 sm:pl-7">
                      {meso.items.map(it => (
                        <div
                          key={it.id}
                          className="bg-slate-900 border border-slate-800 rounded-xl p-2.5 space-y-2 text-xs"
                        >
                          {/* Fila 1: Nombre completo del ejercicio (ancho completo) */}
                          <div className="w-full">
                            <ExerciseSearchSelect
                              size="sm"
                              value={it.exercise}
                              onChange={val => handleUpdateItem(meso.id, it.id, 'exercise', val)}
                              options={allExerciseNames}
                              exercisesMap={exercises}
                              placeholder="Ejercicio..."
                            />
                          </div>

                          {/* Fila 2: Día, Series x Reps, % 1RM y Eliminar */}
                          <div className="flex flex-wrap items-center gap-1.5">
                            <input
                              type="text"
                              value={it.day}
                              onChange={e => handleUpdateItem(meso.id, it.id, 'day', e.target.value)}
                              className="w-28 bg-slate-950 border border-slate-800 rounded-lg px-2 py-1 text-[11px] font-mono text-amber-300"
                              title="Día / Opción"
                            />
                            <input
                              type="text"
                              value={`${it.sets}x${it.reps}`}
                              onChange={e => {
                                const parts = e.target.value.split(/[x×]/i);
                                handleUpdateItem(meso.id, it.id, 'sets', Number(parts[0]) || 3);
                                handleUpdateItem(meso.id, it.id, 'reps', parts[1] ?? '5');
                              }}
                              className="w-28 bg-slate-950 border border-slate-800 rounded-lg px-2 py-1 text-[11px] font-mono text-slate-200 text-center"
                              title="Series x Reps"
                            />
                            <div className="flex items-center gap-1 bg-slate-950 border border-slate-800 rounded-lg px-2 py-1">
                              <input
                                type="number"
                                min="0"
                                max="110"
                                value={it.pct1rm || ''}
                                placeholder="%"
                                onChange={e => handleUpdateItem(meso.id, it.id, 'pct1rm', Number(e.target.value) || 0)}
                                className="w-10 bg-transparent text-[11px] font-mono text-sky-300 text-center focus:outline-none"
                                title="% 1RM"
                              />
                              <span className="text-[10px] text-slate-500">% 1RM</span>
                            </div>

                            <div className="ml-auto flex items-center gap-2">
                              {it.isCatalogMatch ? (
                                <span className="inline-flex items-center gap-0.5 text-[10px] text-emerald-400 font-bold">
                                  <Check className="w-3 h-3" /> Catálogo
                                </span>
                              ) : (
                                <span className="text-[10px] text-amber-400/90">Texto libre</span>
                              )}
                              <button
                                type="button"
                                onClick={() => handleDeleteItem(meso.id, it.id)}
                                className="p-1 text-slate-500 hover:text-red-400 rounded"
                                title="Quitar ejercicio"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </div>

                          {(it.vbtTarget || it.fixedWeightKg || it.notes) && (
                            <div className="flex flex-wrap items-center gap-2 text-[10px] text-slate-400 px-0.5">
                              {it.fixedWeightKg && (
                                <span className="font-mono text-emerald-300">Peso: {it.fixedWeightKg} kg</span>
                              )}
                              {it.vbtTarget && (
                                <span className="font-mono text-sky-300">VBT: {it.vbtTarget}</span>
                              )}
                              {it.notes && <span>{it.notes}</span>}
                            </div>
                          )}
                        </div>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Pie fijo */}
        <div className="shrink-0 px-5 py-3.5 border-t border-slate-800 bg-slate-950/80 flex items-center justify-between gap-3">
          {activeTab === 'source' ? (
            <>
              <span className="text-xs text-slate-400">
                Sube un PDF o pega texto para previsualizar.
              </span>
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-white text-xs font-bold"
              >
                Cancelar
              </button>
            </>
          ) : (
            <>
              <span className="text-xs text-slate-400">
                {totalItemsSelected} ejercicios listos para importar
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setActiveTab('source')}
                  className="px-3.5 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-bold"
                >
                  Cambiar archivo
                </button>
                <button
                  type="button"
                  disabled={isSaving || selectedMesos.length === 0}
                  onClick={handleImportConfirm}
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white text-xs font-black shadow-lg shadow-emerald-900/30 transition-all active:scale-95"
                >
                  {isSaving ? <Loader2 className="w-4 h-4 animate-spin" /> : <FileUp className="w-4 h-4" />}
                  <span>
                    {isSaving
                      ? 'Importando...'
                      : athletesChooseDates
                        ? `Importar ${selectedMesos.length} Mesociclo(s) (Fecha libre)`
                        : importMode === 'both'
                          ? `Importar ${selectedMesos.length} Mesos + ${sessionsPreviewCount} Sesiones`
                          : importMode === 'mesocycles'
                            ? `Importar ${selectedMesos.length} Mesociclo(s)`
                            : `Crear ${sessionsPreviewCount} Sesión(es)`}
                  </span>
                </button>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
};
