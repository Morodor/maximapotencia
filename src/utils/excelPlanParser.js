import * as XLSX from 'xlsx';
import { matchCatalogExercise } from './pdfPlanParser';

const normalizeColKey = (k = '') =>
  String(k || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '');

const parseExcelDateToISO = (val) => {
  if (!val) return '';
  if (val instanceof Date && !Number.isNaN(val.getTime())) {
    const y = val.getFullYear();
    const m = String(val.getMonth() + 1).padStart(2, '0');
    const d = String(val.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
  }
  if (typeof val === 'number' && val > 25000 && val < 80000) {
    const parsed = XLSX.SSF.parse_date_code(val);
    if (parsed && parsed.y && parsed.m && parsed.d) {
      return `${parsed.y}-${String(parsed.m).padStart(2, '0')}-${String(parsed.d).padStart(2, '0')}`;
    }
  }
  const s = String(val).trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(s)) return s;
  const dmy = s.match(/^(\d{1,2})[/.-](\d{1,2})[/.-](\d{2,4})$/);
  if (dmy) {
    const dd = dmy[1].padStart(2, '0');
    const mm = dmy[2].padStart(2, '0');
    const yy = dmy[3].length === 2 ? `20${dmy[3]}` : dmy[3];
    return `${yy}-${mm}-${dd}`;
  }
  return '';
};

const getField = (rowObj, candidates = []) => {
  for (const cand of candidates) {
    if (rowObj[cand] !== undefined && rowObj[cand] !== null && String(rowObj[cand]).trim() !== '') {
      return rowObj[cand];
    }
  }
  return '';
};

const normalizeScheme = (raw = '', repsRaw = '', notesRaw = '') => {
  const s = normalizeColKey(raw);
  if (s === 'md' || s.includes('maximodiario') || s.includes('dailymax') || s.includes('bulgaro')) {
    return 'daily_max';
  }
  if (s.includes('progres') || s.includes('rampa') || s.includes('custom') || s.includes('piramide')) {
    return 'progression';
  }
  if (/^\s*md\s*$/i.test(String(repsRaw || '')) || /\bm[aá]ximo\s+diario\b/i.test(String(notesRaw || ''))) {
    return 'daily_max';
  }
  return 'uniform';
};

/**
 * Descarga la Plantilla Oficial de Excel v3 (.xlsx) con 3 hojas:
 * 1) Planificacion (columnas actualizadas: Esquema, RPE, Descanso_Seg, Fecha, VBT, %1RM, Peso_Kg)
 * 2) Catalogo_Ejercicios (todas las 6 categorías con Familia, Salida DLP y Recepción DLP)
 * 3) Instrucciones_IA (guía rápida + reglas exactas para entrenadores o Gemini)
 */
export const downloadOfficialExcelTemplate = (exercisesMap = {}) => {
  const wb = XLSX.utils.book_new();

  const sampleRows = [
    {
      Mesociclo: 'Semana 1 — Base y Potencia',
      Semana: 1,
      Dia_Sesion: 'Lunes PM',
      Fecha: '2027-01-04',
      Superserie: '',
      Esquema: 'Uniforme',
      Ejercicio: 'Arranque desde Bloques (Block Snatch)',
      Series: 4,
      Reps: '3',
      Pct_1RM: '75',
      Peso_Kg: '',
      RPE: '',
      VBT: '>1.35 m/s',
      Descanso_Seg: 150,
      Notas: 'DLP (prioriza VP) · Sobre rodilla'
    },
    {
      Mesociclo: 'Semana 1 — Base y Potencia',
      Semana: 1,
      Dia_Sesion: 'Lunes PM',
      Fecha: '2027-01-04',
      Superserie: '',
      Esquema: 'Progresion',
      Ejercicio: 'Sentadilla con Pausa (Pause Squat)',
      Series: 4,
      Reps: '5,4,3,3',
      Pct_1RM: '65,72,78,82',
      Peso_Kg: '',
      RPE: '',
      VBT: '0.60-0.75 m/s',
      Descanso_Seg: 180,
      Notas: 'Ley de Hill (VMP) · Pausa 1 s abajo'
    },
    {
      Mesociclo: 'Semana 1 — Base y Potencia',
      Semana: 1,
      Dia_Sesion: 'Lunes PM',
      Fecha: '2027-01-04',
      Superserie: 'A1',
      Esquema: 'Uniforme',
      Ejercicio: 'Sentadillas Búlgaras (Bulgarian Split Squats)',
      Series: 3,
      Reps: '6 / pierna',
      Pct_1RM: '',
      Peso_Kg: '24',
      RPE: '7.5',
      VBT: '',
      Descanso_Seg: 90,
      Notas: 'Mancuernas · Tempo controlado'
    },
    {
      Mesociclo: 'Semana 1 — Base y Potencia',
      Semana: 1,
      Dia_Sesion: 'Viernes AM',
      Fecha: '2027-01-08',
      Superserie: '',
      Esquema: 'MD',
      Ejercicio: 'Cargada de Potencia (Power Clean)',
      Series: 1,
      Reps: 'MD',
      Pct_1RM: '100',
      Peso_Kg: '',
      RPE: '',
      VBT: '>1.20 m/s',
      Descanso_Seg: 180,
      Notas: 'Máximo Diario técnico (genera rampa + back-off automáticamente)'
    }
  ];

  const wsPlan = XLSX.utils.json_to_sheet(sampleRows);
  wsPlan['!cols'] = [
    { wch: 34 }, // Mesociclo
    { wch: 8 },  // Semana
    { wch: 16 }, // Dia_Sesion
    { wch: 12 }, // Fecha
    { wch: 11 }, // Superserie
    { wch: 12 }, // Esquema
    { wch: 48 }, // Ejercicio
    { wch: 8 },  // Series
    { wch: 14 }, // Reps
    { wch: 14 }, // Pct_1RM
    { wch: 12 }, // Peso_Kg
    { wch: 8 },  // RPE
    { wch: 15 }, // VBT
    { wch: 13 }, // Descanso_Seg
    { wch: 46 }  // Notas
  ];
  XLSX.utils.book_append_sheet(wb, wsPlan, 'Planificacion');

  const catalogRows = [];
  Object.entries(exercisesMap || {}).forEach(([category, arr]) => {
    (arr || []).forEach(ex => {
      if (ex?.name) {
        catalogRows.push({
          Categoria: category,
          Familia: ex.family || '',
          Ejercicio_Oficial: ex.name,
          Salida_DLP: ex.startPos || '',
          Recepcion_DLP: ex.catchPos || ''
        });
      }
    });
  });
  if (catalogRows.length > 0) {
    const wsCat = XLSX.utils.json_to_sheet(catalogRows);
    wsCat['!cols'] = [{ wch: 38 }, { wch: 30 }, { wch: 52 }, { wch: 30 }, { wch: 30 }];
    XLSX.utils.book_append_sheet(wb, wsCat, 'Catalogo_Ejercicios');
  }

  const guideRows = [
    { Campo: 'Mesociclo', Regla: 'Nombre del bloque o semana (ej. "Semana 1 — Base"). Repetir en todas las filas sin combinar celdas.' },
    { Campo: 'Semana', Regla: 'Número entero de semana (1, 2, 3...).' },
    { Campo: 'Dia_Sesion', Regla: 'Nombre de la sesión/día (ej. "Lunes PM", "Día 1"). Repetir en cada fila de esa sesión.' },
    { Campo: 'Fecha', Regla: 'Formato YYYY-MM-DD (ej. 2027-01-04). Si se deja vacío, la app asigna fechas según los días elegidos al importar.' },
    { Campo: 'Superserie', Regla: 'Opcional: A1, A2, B1, Opción A, etc. Dejar vacío si es ejercicio independiente.' },
    { Campo: 'Esquema', Regla: 'Uniforme (todas las series iguales) | Progresion (valores separados por coma en Pct_1RM/Peso_Kg/Reps) | MD (Máximo Diario con rampa automática).' },
    { Campo: 'Ejercicio', Regla: 'Usar exactamente los nombres de la hoja Catalogo_Ejercicios.' },
    { Campo: 'Series', Regla: 'Número entero de series (ej. 4). En Esquema=MD puede ser 1.' },
    { Campo: 'Reps', Regla: 'Número o formato (ej. 3, 6 / pierna, (2 + 1), MD, o 5,4,3,2 en Progresion).' },
    { Campo: 'Pct_1RM', Regla: 'Solo número sin % (ej. 75) o lista separada por comas en Progresion (ej. 65,72,78,82). Vacío si usa Peso_Kg o RPE.' },
    { Campo: 'Peso_Kg', Regla: 'Opcional: peso fijo en kg (ej. 24 o 60,70,80 en Progresion) si no usa %1RM.' },
    { Campo: 'RPE', Regla: 'Opcional: esfuerzo percibido (ej. 7.5, 8).' },
    { Campo: 'VBT', Regla: 'Opcional: velocidad objetivo (ej. >1.35 m/s en DLP [VP] o 0.60-0.75 m/s en Ley de Hill [VMP]).' },
    { Campo: 'Descanso_Seg', Regla: 'Opcional: tiempo sugerido de descanso en segundos para el cronómetro (ej. 120, 180).' },
    { Campo: 'Notas', Regla: 'Indicaciones técnicas, tempo, pausas o corte de velocidad.' }
  ];
  const wsGuide = XLSX.utils.json_to_sheet(guideRows);
  wsGuide['!cols'] = [{ wch: 16 }, { wch: 105 }];
  XLSX.utils.book_append_sheet(wb, wsGuide, 'Instrucciones_IA');

  XLSX.writeFile(wb, 'Plantilla_Planificacion_MaximaPotencia.xlsx');
};

/**
 * Parsea un archivo Excel (.xlsx / .xls) o CSV (.csv) a la estructura de Mesociclos de PlanImportModal
 * Soporta Esquema (Uniforme / Progresion / MD), RPE, Descanso_Seg, Fecha exacta, %1RM y Peso_Kg.
 */
export const parseExcelOrCsvPlan = async (file, catalogNames = []) => {
  const buffer = await file.arrayBuffer();
  const wb = XLSX.read(buffer, { type: 'array', cellDates: true });
  const firstSheetName = wb.SheetNames[0];
  if (!firstSheetName) return { macroTitle: '', mesocycles: [] };

  const ws = wb.Sheets[firstSheetName];
  const rawRows = XLSX.utils.sheet_to_json(ws, { defval: '' });

  const mesoMap = new Map();

  rawRows.forEach((rawRow, idx) => {
    const normRow = {};
    Object.entries(rawRow || {}).forEach(([k, v]) => {
      normRow[normalizeColKey(k)] = v;
    });

    const rawExercise = String(getField(normRow, ['ejercicio', 'exercise', 'nombre', 'movimiento']) || '').trim();
    if (!rawExercise) return;

    const mesoName = String(getField(normRow, ['mesociclo', 'bloque', 'plan', 'meso', 'fase']) || 'Plan Excel').trim();
    const weekNum = parseInt(getField(normRow, ['semana', 'week', 'sem']), 10) || 1;
    const dayLabel = String(getField(normRow, ['diasesion', 'dia', 'sesion', 'day', 'session']) || `Día ${weekNum}`).trim();
    const dateISO = parseExcelDateToISO(getField(normRow, ['fecha', 'date']));
    const supersetTag = String(getField(normRow, ['superserie', 'opcion', 'grupo', 'superset', 'bloqueetiqueta']) || '').trim();
    const schemeRaw = String(getField(normRow, ['esquema', 'scheme', 'setscheme', 'tipo', 'modalidad']) || '').trim();
    const setsVal = parseInt(getField(normRow, ['series', 'sets']), 10) || 3;
    const repsRaw = String(getField(normRow, ['reps', 'repeticiones', 'rep']) || '5').trim();
    const pctRaw = String(getField(normRow, ['pct1rm', '1rm', 'porcentaje', 'pct', 'intensidad']) || '').replace(/%/g, '').trim();
    const kgRaw = String(getField(normRow, ['pesokg', 'peso', 'kg', 'cargakg', 'fixedweightkg']) || '').replace(/kg/gi, '').trim();
    const rpeVal = String(getField(normRow, ['rpe', 'rir', 'esfuerzo']) || '').trim();
    const vbtTarget = String(getField(normRow, ['vbt', 'velocidad', 'objetivovbt']) || '').trim();
    const restSecVal = parseInt(getField(normRow, ['descansoseg', 'descanso', 'rest', 'pausa']), 10) || 0;
    const rawNotes = String(getField(normRow, ['notas', 'notes', 'observaciones', 'comentarios']) || '').trim();

    let setScheme = normalizeScheme(schemeRaw, repsRaw, rawNotes);
    const hasCommaProgression = pctRaw.includes(',') || kgRaw.includes(',') || repsRaw.includes(',');
    if (setScheme === 'uniform' && hasCommaProgression) {
      setScheme = 'progression';
    }

    // Construir setDetails si es progresión con valores separados por coma
    let setDetails = [];
    if (setScheme === 'progression') {
      const pctParts = pctRaw ? pctRaw.split(',').map(s => s.trim()).filter(Boolean) : [];
      const kgParts = kgRaw ? kgRaw.split(',').map(s => s.trim()).filter(Boolean) : [];
      const repParts = repsRaw ? repsRaw.split(',').map(s => s.trim()).filter(Boolean) : [];
      const totalSets = Math.max(setsVal, pctParts.length, kgParts.length, repParts.length, 1);
      for (let s = 0; s < totalSets; s++) {
        const useKg = kgParts.length > 0 && pctParts.length === 0;
        const val = useKg
          ? (kgParts[s] ?? kgParts[kgParts.length - 1] ?? '')
          : (pctParts[s] ?? pctParts[pctParts.length - 1] ?? '');
        const rep = repParts[s] ?? repParts[repParts.length - 1] ?? '5';
        setDetails.push({
          reps: rep,
          mode: useKg ? 'kg' : 'pct',
          value: String(val),
          phase: 'work'
        });
      }
    }

    const firstPct = parseInt(pctRaw.split(',')[0], 10) || 0;
    const firstKg = kgRaw.split(',')[0]?.trim() || '';

    const noteParts = [];
    if (rpeVal) noteParts.push(`RPE ${rpeVal}`);
    if (restSecVal > 0) noteParts.push(`Descanso ${restSecVal}s`);
    if (rawNotes) noteParts.push(rawNotes);
    const combinedNotes = noteParts.join(' · ');

    const { matchedName, originalLabel, isCatalogMatch } = matchCatalogExercise(rawExercise, catalogNames);

    if (!mesoMap.has(mesoName)) {
      mesoMap.set(mesoName, {
        id: `xlsx_meso_${Date.now()}_${mesoMap.size}`,
        selected: true,
        name: mesoName,
        phase: /descarga|taper/i.test(mesoName) ? 'mantenimiento' : /pico|realizaci|peaking/i.test(mesoName) ? 'peaking' : /potencia|intensif/i.test(mesoName) ? 'potencia_vbt' : 'fuerza_base',
        weeks: weekNum,
        focus: '',
        items: []
      });
    }

    const meso = mesoMap.get(mesoName);
    if (weekNum > meso.weeks) meso.weeks = weekNum;

    meso.items.push({
      id: `xlsx_it_${Date.now()}_${idx}`,
      day: dayLabel,
      week: weekNum,
      date: dateISO,
      supersetTag,
      setScheme,
      setDetails,
      rpe: rpeVal,
      restSeconds: restSecVal,
      exercise: matchedName,
      originalName: originalLabel,
      isCatalogMatch,
      sets: setDetails.length > 0 ? setDetails.length : setsVal,
      reps: repsRaw,
      pct1rm: firstPct,
      fixedWeightKg: firstKg,
      vbtTarget,
      notes: combinedNotes
    });
  });

  const mesocycles = Array.from(mesoMap.values()).filter(m => m.items.length > 0);
  return {
    macroTitle: file.name.replace(/\.(xlsx|xls|csv)$/i, ''),
    mesocycles
  };
};
