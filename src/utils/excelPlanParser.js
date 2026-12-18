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
    // Número de serie de fecha de Excel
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

/**
 * Descarga la Plantilla Oficial de Excel (.xlsx) con 2 hojas:
 * 1) Planificacion (encabezados exactos + ejemplos)
 * 2) Catalogo_Ejercicios (todos los ejercicios oficiales por categoría)
 */
export const downloadOfficialExcelTemplate = (exercisesMap = {}) => {
  const wb = XLSX.utils.book_new();

  const sampleRows = [
    {
      Mesociclo: 'Mesociclo 1: Acumulación (Semanas 1-4)',
      Semana: 1,
      Dia_Sesion: 'Día 1',
      Fecha: '',
      Superserie: 'Opción A',
      Ejercicio: 'Sentadilla con Pausa (Pause Squat)',
      Series: 4,
      Reps: '5',
      Pct_1RM: 75,
      Peso_Kg: '',
      VBT: '0.65-0.75 m/s',
      Notas: 'Pausa 1 seg abajo'
    },
    {
      Mesociclo: 'Mesociclo 1: Acumulación (Semanas 1-4)',
      Semana: 1,
      Dia_Sesion: 'Día 1',
      Fecha: '',
      Superserie: 'Opción A',
      Ejercicio: 'Arranque desde Bloques (Block Snatch)',
      Series: 4,
      Reps: '4',
      Pct_1RM: 78,
      Peso_Kg: '',
      VBT: '>1.35 m/s',
      Notas: 'Sobre rodilla'
    },
    {
      Mesociclo: 'Mesociclo 1: Acumulación (Semanas 1-4)',
      Semana: 1,
      Dia_Sesion: 'Día 2',
      Fecha: '',
      Superserie: 'Opción A',
      Ejercicio: 'Push Press',
      Series: 4,
      Reps: '5',
      Pct_1RM: 75,
      Peso_Kg: '',
      VBT: '0.85-0.95 m/s',
      Notas: ''
    },
    {
      Mesociclo: 'Mesociclo 1: Acumulación (Semanas 1-4)',
      Semana: 1,
      Dia_Sesion: 'Día 2',
      Fecha: '',
      Superserie: 'Opción A',
      Ejercicio: 'Peso Muerto Rumano (Romanian Deadlift)',
      Series: 3,
      Reps: '6',
      Pct_1RM: 73,
      Peso_Kg: '',
      VBT: '',
      Notas: 'Control excéntrico'
    }
  ];

  const wsPlan = XLSX.utils.json_to_sheet(sampleRows);
  wsPlan['!cols'] = [
    { wch: 36 }, { wch: 9 }, { wch: 12 }, { wch: 13 }, { wch: 12 },
    { wch: 44 }, { wch: 8 }, { wch: 12 }, { wch: 10 }, { wch: 10 }, { wch: 16 }, { wch: 28 }
  ];
  XLSX.utils.book_append_sheet(wb, wsPlan, 'Planificacion');

  const catalogRows = [];
  Object.entries(exercisesMap || {}).forEach(([category, arr]) => {
    (arr || []).forEach(ex => {
      if (ex?.name) {
        catalogRows.push({ Categoria: category, Ejercicio_Oficial: ex.name });
      }
    });
  });
  if (catalogRows.length > 0) {
    const wsCat = XLSX.utils.json_to_sheet(catalogRows);
    wsCat['!cols'] = [{ wch: 36 }, { wch: 56 }];
    XLSX.utils.book_append_sheet(wb, wsCat, 'Catalogo_Ejercicios');
  }

  XLSX.writeFile(wb, 'Plantilla_Planificacion_MaximaPotencia.xlsx');
};

/**
 * Parsea un archivo Excel (.xlsx / .xls) o CSV (.csv) a la estructura de Mesociclos de PlanImportModal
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
    // Normalizar claves de columna para soportar variaciones de acentos/mayúsculas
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
    const setsVal = parseInt(getField(normRow, ['series', 'sets']), 10) || 3;
    const repsVal = String(getField(normRow, ['reps', 'repeticiones', 'rep']) || '5').trim();
    const pctRaw = String(getField(normRow, ['pct1rm', '1rm', 'porcentaje', 'pct', 'intensidad']) || '').replace('%', '').trim();
    const pct1rm = parseInt(pctRaw, 10) || 0;
    const kgRaw = String(getField(normRow, ['pesokg', 'peso', 'kg', 'cargakg', 'fixedweightkg']) || '').replace(/kg/i, '').trim();
    const vbtTarget = String(getField(normRow, ['vbt', 'velocidad', 'objetivovbt']) || '').trim();
    const notes = String(getField(normRow, ['notas', 'notes', 'observaciones', 'comentarios']) || '').trim();

    const { matchedName, originalLabel, isCatalogMatch } = matchCatalogExercise(rawExercise, catalogNames);

    if (!mesoMap.has(mesoName)) {
      mesoMap.set(mesoName, {
        id: `xlsx_meso_${Date.now()}_${mesoMap.size}`,
        selected: true,
        name: mesoName,
        phase: /descarga/i.test(mesoName) ? 'mantenimiento' : /pico|realizaci|peaking/i.test(mesoName) ? 'peaking' : /potencia|intensif/i.test(mesoName) ? 'potencia_vbt' : 'fuerza_base',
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
      exercise: matchedName,
      originalName: originalLabel,
      isCatalogMatch,
      sets: setsVal,
      reps: repsVal,
      pct1rm,
      fixedWeightKg: kgRaw,
      vbtTarget,
      notes
    });
  });

  const mesocycles = Array.from(mesoMap.values()).filter(m => m.items.length > 0);
  return {
    macroTitle: file.name.replace(/\.(xlsx|xls|csv)$/i, ''),
    mesocycles
  };
};
