import * as pdfjsLib from 'pdfjs-dist';
import pdfWorkerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';

pdfjsLib.GlobalWorkerOptions.workerSrc = pdfWorkerUrl;

const normalizeText = (s = '') =>
  String(s)
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

const STOP_WORDS = new Set([
  'de', 'del', 'la', 'el', 'los', 'las', 'con', 'en', 'al', 'a', 'y', 'o', 'u',
  'por', 'para', 'un', 'una', 'desde', 'sobre', 'sin', 'core', 'movilidad',
  'estabilidad', 'escapular', 'explosivo', 'controlado', 'pesado', 'breve',
  'pausa', 'seg', 'dos', 'manos', 'unilateral', 'bilateral', 'unipodal', 'lado', 'pierna'
]);

const tokenize = (s = '') =>
  normalizeText(s)
    .split(' ')
    .filter(w => w.length >= 2 && !STOP_WORDS.has(w));

// Reglas prioritarias de sinónimos para deportes de fuerza / halterofilia / vóleibol
const DOMAIN_HINTS = [
  { pattern: /\b(sentadilla trasera|back squat)\b/i, prefer: ['sentadilla trasera', 'sentadilla (squat)', 'back squat'] },
  { pattern: /\b(sentadilla frontal|sentadilla anterior|front squat)\b/i, prefer: ['sentadilla anterior', 'sentadilla frontal', 'front squat'] },
  { pattern: /\b(estocada bulgara|sentadilla bulgara|bulgarian)\b/i, prefer: ['bulgara', 'bulgarian'] },
  { pattern: /\b(step[\s-]?up|subida al cajon)\b/i, prefer: ['subida al cajon', 'step up', 'step-up'] },
  { pattern: /\b(high hang clean|clin colgante|hang power clean|cargada colgante)\b/i, prefer: ['cargada de potencia colgante', 'hang power clean', 'cargada colgante'] },
  { pattern: /\b(clin completo|clin parado|clean completo|clean)\b/i, prefer: ['cargada (clean)', 'cargada de potencia', 'clean'] },
  { pattern: /\b(arranque desde soportes|arranque parado|arranque desde el suelo|snatch)\b/i, prefer: ['arranque (snatch)', 'arranque de potencia', 'snatch'] },
  { pattern: /\b(tiron alto de arranque|snatch high pull)\b/i, prefer: ['tiron alto de arranque', 'snatch high pull', 'tiron de arranque'] },
  { pattern: /\b(halon de envion|tiron de envion|clean pull)\b/i, prefer: ['tiron de cargada', 'clean pull', 'halon'] },
  { pattern: /\b(segundo tiempo|power jerk|push jerk|empuje de envion)\b/i, prefer: ['push jerk', 'power jerk', 'envion', 'jerk'] },
  { pattern: /\b(push press|empuje de fuerza)\b/i, prefer: ['push press'] },
  { pattern: /\b(press de banca|press banca|bench press)\b/i, prefer: ['press banca', 'press de banca plano', 'bench press'] },
  { pattern: /\b(press inclinado|incline press)\b/i, prefer: ['press inclinado', 'incline'] },
  { pattern: /\b(peso muerto rumano|romanian deadlift|rdl)\b/i, prefer: ['peso muerto rumano', 'romanian deadlift'] },
  { pattern: /\b(hip thrust|empuje de cadera)\b/i, prefer: ['hip thrust'] },
  { pattern: /\b(remo pendlay|remo con barra|barbell row)\b/i, prefer: ['remo con barra', 'pendlay'] },
  { pattern: /\b(pallof press)\b/i, prefer: ['pallof press'] },
  { pattern: /\b(rollout|rueda abdominal)\b/i, prefer: ['rollout'] },
  { pattern: /\b(face pull)\b/i, prefer: ['face pull'] },
  { pattern: /\b(farmer walk|transporte de maleta|paseo del granjero)\b/i, prefer: ['paseo del granjero', 'farmer', 'maleta'] },
  { pattern: /\b(plancha lateral|side plank)\b/i, prefer: ['plancha lateral', 'plancha'] },
  { pattern: /\b(plancha frontal|plank)\b/i, prefer: ['plancha frontal', 'plancha'] },
  { pattern: /\b(elevacion de piernas|elevaciones de piernas|hanging leg)\b/i, prefer: ['elevaciones de piernas', 'elevacion de piernas'] },
  { pattern: /\b(lenador|woodchopper)\b/i, prefer: ['lenador', 'woodchopper'] },
  { pattern: /\b(swing.*kettlebell|kettlebell.*swing)\b/i, prefer: ['swing', 'kettlebell'] },
  { pattern: /\b(balon medicinal|medball|slam)\b/i, prefer: ['lanzamiento', 'balon medicinal', 'medball'] }
];

/**
 * Empareja un nombre crudo del PDF con el catálogo de ejercicios de la app.
 * Devuelve { matchedName, originalLabel, isCatalogMatch }
 */
export const matchCatalogExercise = (rawName, catalogNames = []) => {
  const cleanRaw = String(rawName || '')
    .replace(/^(core|movilidad|estabilidad escapular|calentamiento|activacion)\s*:\s*/i, '')
    .trim();

  if (!cleanRaw || !Array.isArray(catalogNames) || catalogNames.length === 0) {
    return { matchedName: cleanRaw || 'Ejercicio', originalLabel: cleanRaw, isCatalogMatch: false };
  }

  const normRaw = normalizeText(cleanRaw);
  const catalogIndexed = catalogNames.map(name => ({
    name,
    norm: normalizeText(name),
    tokens: tokenize(name)
  }));

  // 1. Coincidencia exacta normalizada
  const exact = catalogIndexed.find(c => c.norm === normRaw);
  if (exact) {
    return { matchedName: exact.name, originalLabel: cleanRaw, isCatalogMatch: true };
  }

  // 2. Reglas prioritarias de dominio (evita confusiones entre variantes clave)
  for (const hint of DOMAIN_HINTS) {
    if (hint.pattern.test(normRaw)) {
      for (const pref of hint.prefer) {
        const prefNorm = normalizeText(pref);
        const found = catalogIndexed.find(c => c.norm.includes(prefNorm));
        if (found) {
          return { matchedName: found.name, originalLabel: cleanRaw, isCatalogMatch: true };
        }
      }
    }
  }

  // 3. Scoring por solapamiento de tokens
  const rawTokens = tokenize(cleanRaw);
  if (rawTokens.length === 0) {
    return { matchedName: cleanRaw, originalLabel: cleanRaw, isCatalogMatch: false };
  }

  let best = null;
  let bestScore = 0;

  for (const c of catalogIndexed) {
    if (c.tokens.length === 0) continue;
    let hits = 0;
    for (const rt of rawTokens) {
      if (c.tokens.some(ct => ct === rt || (rt.length >= 4 && (ct.includes(rt) || rt.includes(ct))))) {
        hits += 1;
      }
    }
    if (hits === 0) continue;
    const precision = hits / c.tokens.length;
    const recall = hits / rawTokens.length;
    const score = (2 * precision * recall) / (precision + recall);
    if (score > bestScore) {
      bestScore = score;
      best = c;
    }
  }

  if (best && bestScore >= 0.55) {
    return { matchedName: best.name, originalLabel: cleanRaw, isCatalogMatch: true };
  }

  return { matchedName: cleanRaw, originalLabel: cleanRaw, isCatalogMatch: false };
};

/**
 * Reconstruye líneas de texto a partir de ítems PDF con coordenadas (x, y)
 */
const itemsToLines = (items) => {
  if (!items || items.length === 0) return [];
  // Agrupar por coordenada Y con tolerancia de 4pt
  const sorted = [...items].sort((a, b) => {
    if (Math.abs(b.y - a.y) > 4) return b.y - a.y;
    return a.x - b.x;
  });

  const rows = [];
  for (const it of sorted) {
    const lastRow = rows[rows.length - 1];
    if (lastRow && Math.abs(lastRow.y - it.y) <= 4.5) {
      lastRow.items.push(it);
    } else {
      rows.push({ y: it.y, items: [it] });
    }
  }

  return rows
    .map(row => {
      row.items.sort((a, b) => a.x - b.x);
      let text = '';
      for (let i = 0; i < row.items.length; i++) {
        const cur = row.items[i];
        const prev = i > 0 ? row.items[i - 1] : null;
        if (prev) {
          const gap = cur.x - (prev.x + prev.w);
          if (gap > 2 && !text.endsWith(' ') && !cur.str.startsWith(' ')) {
            text += ' ';
          }
        }
        text += cur.str;
      }
      return { y: row.y, text: text.replace(/\s+/g, ' ').trim() };
    })
    .filter(r => r.text.length > 0);
};

/**
 * Extrae texto estructurado de un archivo PDF respetando diseños de 2 columnas (Día 1 | Día 2)
 */
export const extractStructuredTextFromPdf = async (file) => {
  const buffer = await file.arrayBuffer();
  const loadingTask = pdfjsLib.getDocument({ data: buffer });
  const pdf = await loadingTask.promise;

  const pageBlocks = [];

  for (let pageNum = 1; pageNum <= pdf.numPages; pageNum++) {
    const page = await pdf.getPage(pageNum);
    const viewport = page.getViewport({ scale: 1.0 });
    const pageWidth = viewport.width || 600;
    const textContent = await page.getTextContent();

    const rawItems = (textContent.items || [])
      .map(it => ({
        str: it.str || '',
        x: it.transform ? it.transform[4] : 0,
        y: it.transform ? it.transform[5] : 0,
        w: it.width || 0
      }))
      .filter(it => it.str.trim().length > 0);

    if (rawItems.length === 0) continue;

    // Detectar si existe una cabecera de 2 columnas (ej. "Día 1" a la izquierda y "Día 2" a la derecha)
    const dayHits = rawItems.filter(it => /^\s*(d[ií]a\s*\d+|sesi[oó]n\s*\d+|lunes|martes|mi[eé]rcoles|jueves|viernes|s[aá]bado)\b/i.test(it.str));
    let splitY = null;
    let splitX = pageWidth * 0.48;

    for (let i = 0; i < dayHits.length; i++) {
      for (let j = i + 1; j < dayHits.length; j++) {
        const a = dayHits[i];
        const b = dayHits[j];
        if (Math.abs(a.y - b.y) <= 22 && Math.abs(a.x - b.x) >= pageWidth * 0.25) {
          const left = a.x < b.x ? a : b;
          const right = a.x < b.x ? b : a;
          splitY = Math.max(left.y, right.y) + 12;
          splitX = right.x - 12;
          break;
        }
      }
      if (splitY !== null) break;
    }

    if (splitY !== null) {
      const headerItems = rawItems.filter(it => it.y > splitY);
      const bodyItems = rawItems.filter(it => it.y <= splitY);
      const leftItems = bodyItems.filter(it => it.x < splitX);
      const rightItems = bodyItems.filter(it => it.x >= splitX);

      const headerLines = itemsToLines(headerItems).map(l => l.text);
      const leftLines = itemsToLines(leftItems).map(l => l.text);
      const rightLines = itemsToLines(rightItems).map(l => l.text);

      pageBlocks.push([...headerLines, '', ...leftLines, '', ...rightLines].join('\n'));
    } else {
      const allLines = itemsToLines(rawItems).map(l => l.text);
      pageBlocks.push(allLines.join('\n'));
    }
  }

  return pageBlocks.join('\n\n---PAGE---\n\n');
};

/**
 * Inferencia de fase de mesociclo a partir del título
 */
const inferPhase = (title = '') => {
  const t = normalizeText(title);
  if (t.includes('realizacion') || t.includes('pico') || t.includes('peaking') || t.includes('bulgaro') || t.includes('compet')) {
    return 'peaking';
  }
  if (t.includes('potencia') || t.includes('aceleracion') || t.includes('vbt') || t.includes('intensificacion')) {
    return 'potencia_vbt';
  }
  if (t.includes('mantenimiento') || t.includes('temporada')) {
    return 'mantenimiento';
  }
  return 'fuerza_base';
};

/**
 * Extrae duración en semanas (ej. "Semanas 5–8" -> 4, "6 semanas" -> 6)
 */
const inferWeeks = (title = '') => {
  const rangeMatch = title.match(/semanas?\s*(\d+)\s*[-–—a]\s*(\d+)/i);
  if (rangeMatch) {
    const start = parseInt(rangeMatch[1], 10);
    const end = parseInt(rangeMatch[2], 10);
    if (end >= start && end - start + 1 <= 16) return end - start + 1;
  }
  const singleMatch = title.match(/(\d+)\s*semanas?/i);
  if (singleMatch) {
    const n = parseInt(singleMatch[1], 10);
    if (n >= 1 && n <= 16) return n;
  }
  return 4;
};

/**
 * Parsea una línea de ejercicio individual (ej. "1. Sentadilla Trasera con Pausa (1 seg): 4x5 (72–77% 1RM) · VBT: 0.65–0.75 m/s")
 */
const parseExerciseEntry = (rawEntry, catalogNames = []) => {
  const text = String(rawEntry || '').replace(/^\s*(?:\d+[.)]\s*|[-•*]\s*)/, '').trim();
  if (!text) return null;

  // Extraer VBT
  let vbtTarget = '';
  const vbtMatch = text.match(/VBT\s*:?\s*([><≥≤]?\s*\d+(?:[.,]\d+)?(?:\s*[-–—]\s*\d+(?:[.,]\d+)?)?\s*m\/s)/i)
    || text.match(/([><≥≤]?\s*\d+(?:[.,]\d+)?(?:\s*[-–—]\s*\d+(?:[.,]\d+)?)?\s*m\/s)/i);
  if (vbtMatch) {
    vbtTarget = vbtMatch[1].replace(/,/g, '.').replace(/\s+/g, ' ').trim();
  }

  // Extraer % 1RM (rango o valor único)
  let pct1rm = 0;
  let pctRangeNote = '';
  const pctRangeMatch = text.match(/(\d{2,3})\s*[-–—]\s*(\d{2,3})\s*%/);
  const pctSingleMatch = !pctRangeMatch ? text.match(/(\d{2,3})\s*%/) : null;
  if (pctRangeMatch) {
    const lo = parseInt(pctRangeMatch[1], 10);
    const hi = parseInt(pctRangeMatch[2], 10);
    pct1rm = Math.round((lo + hi) / 2);
    pctRangeNote = `${lo}–${hi}%`;
  } else if (pctSingleMatch) {
    pct1rm = parseInt(pctSingleMatch[1], 10);
  }

  // Extraer peso fijo en kg (solo si no hay % 1RM o si es balón/kettlebell explícito)
  let fixedWeightKg = '';
  const kgRangeMatch = text.match(/(\d+(?:[.,]\d+)?)\s*[-–—]\s*(\d+(?:[.,]\d+)?)\s*kg/i);
  const kgSingleMatch = !kgRangeMatch ? text.match(/(\d+(?:[.,]\d+)?)\s*kg/i) : null;
  let kgNote = '';
  if (kgRangeMatch) {
    const lo = parseFloat(kgRangeMatch[1].replace(',', '.'));
    const hi = parseFloat(kgRangeMatch[2].replace(',', '.'));
    if (!pct1rm) fixedWeightKg = String(Math.round(((lo + hi) / 2) * 2) / 2);
    kgNote = `${lo}–${hi} kg`;
  } else if (kgSingleMatch) {
    const val = parseFloat(kgSingleMatch[1].replace(',', '.'));
    if (!pct1rm) fixedWeightKg = String(val);
    kgNote = `${val} kg`;
  }

  // Extraer RPE
  const rpeMatch = text.match(/RPE\s*[:=]?\s*(\d+(?:[.,]\d+)?)/i);
  const rpeNote = rpeMatch ? `RPE ${rpeMatch[1].replace(',', '.')}` : '';

  // Extraer Series x Reps
  let sets = 3;
  let reps = '5';
  let srMatchIndex = -1;

  const srMatch = text.match(/(\d+)\s*[x×]\s*(\d+(?:\s*(?:\/\s*(?:pierna|lado|brazo|c\/u)|c\/u|seg(?:\/lado)?|s\b|m(?:\/lado)?))?)/i);
  if (srMatch) {
    sets = parseInt(srMatch[1], 10) || 3;
    reps = srMatch[2].replace(/\s+/g, ' ').trim();
    srMatchIndex = srMatch.index;
  } else {
    // Casos tipo "Subir hasta Máximo Diario. Luego 2 series (Dropback) de 2 reps al 90% del MD."
    const dropMatch = text.match(/(\d+)\s*series?.*?de\s*(\d+)\s*reps?/i);
    if (dropMatch) {
      sets = parseInt(dropMatch[1], 10) || 2;
      reps = dropMatch[2];
    } else if (/m[aá]ximo diario/i.test(text)) {
      sets = 1;
      reps = 'MD';
    }
  }

  // Aislar el nombre del ejercicio (antes de ":" o antes del "4x5")
  let rawName = text;
  const colonIdx = text.indexOf(':');
  // Cuidado con prefijos tipo "Core: Pallof Press..." o "Movilidad: ..."
  if (colonIdx !== -1) {
    const prefix = text.slice(0, colonIdx).trim();
    const afterColon = text.slice(colonIdx + 1).trim();
    if (/^(core|movilidad|estabilidad escapular|calentamiento|activaci[oó]n)$/i.test(prefix)) {
      const nextColon = afterColon.indexOf(':');
      if (nextColon !== -1 && nextColon < 65) {
        rawName = afterColon.slice(0, nextColon).trim();
      } else {
        const innerSr = afterColon.match(/(\d+)\s*[x×]\s*\d+/i);
        rawName = innerSr && innerSr.index > 2 ? afterColon.slice(0, innerSr.index).trim() : afterColon;
      }
    } else if (colonIdx < 75 && (srMatchIndex === -1 || colonIdx < srMatchIndex)) {
      rawName = prefix;
    }
  } else if (srMatchIndex > 2) {
    rawName = text.slice(0, srMatchIndex).trim();
  }

  // Limpiar posibles restos de peso/paréntesis finales del nombre
  rawName = rawName
    .replace(/\(\s*\d{2,3}\s*[-–—]?\s*\d{0,3}\s*%[^)]*\)/gi, '')
    .replace(/\b\d+(?:[.,]\d+)?\s*kg\b/gi, '')
    .replace(/[·\-–—:,]+$/, '')
    .trim();

  const { matchedName, originalLabel, isCatalogMatch } = matchCatalogExercise(rawName, catalogNames);

  // Construir notas con los matices útiles del PDF
  const noteParts = [];
  if (isCatalogMatch && normalizeText(matchedName) !== normalizeText(originalLabel)) {
    noteParts.push(originalLabel);
  }
  if (/m[aá]ximo diario|dropback/i.test(text)) {
    const afterColon = colonIdx !== -1 ? text.slice(colonIdx + 1).trim() : text;
    noteParts.push(afterColon);
  } else {
    if (pctRangeNote) noteParts.push(`Rango ${pctRangeNote} 1RM`);
    if (rpeNote) noteParts.push(rpeNote);
    if (kgNote && pct1rm) noteParts.push(kgNote);
  }

  return {
    id: `imp_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    exercise: matchedName,
    originalName: originalLabel,
    isCatalogMatch,
    sets,
    reps,
    pct1rm,
    fixedWeightKg,
    vbtTarget,
    notes: noteParts.join(' · ')
  };
};

/**
 * Parsea texto completo (extraído de PDF o pegado desde WhatsApp/Word)
 * en una lista estructurada de Mesociclos con sus Días/Opciones e ítems.
 */
export const parseTrainingPlanText = (rawText, catalogNames = []) => {
  const lines = String(rawText || '')
    .replace(/\r\n/g, '\n')
    .split('\n')
    .map(l => l.trim());

  let macroTitle = '';
  const mesocycles = [];
  let currentMeso = null;
  let currentDay = 'Día 1';
  let currentOption = '';
  let currentItemBuffer = '';

  const ensureMeso = () => {
    if (!currentMeso) {
      currentMeso = {
        id: `meso_${Date.now()}_${mesocycles.length}`,
        selected: true,
        name: macroTitle || 'Plan Importado',
        phase: inferPhase(macroTitle),
        weeks: inferWeeks(macroTitle),
        focus: '',
        items: []
      };
      mesocycles.push(currentMeso);
    }
    return currentMeso;
  };

  const flushItem = () => {
    if (!currentItemBuffer.trim()) return;
    const parsed = parseExerciseEntry(currentItemBuffer, catalogNames);
    currentItemBuffer = '';
    if (!parsed) return;
    const meso = ensureMeso();
    const dayWithOption = currentOption ? `${currentDay} · ${currentOption}` : currentDay;
    meso.items.push({
      ...parsed,
      day: dayWithOption
    });
  };

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];

    if (!line || line === '---PAGE---') {
      flushItem();
      continue;
    }

    // Título de Macrociclo
    if (/^macrociclo\b/i.test(line)) {
      flushItem();
      macroTitle = line;
      continue;
    }

    // Línea descriptiva de planificación global
    if (/^planificaci[oó]n\s+de\s+\d+/i.test(line)) {
      continue;
    }

    // Nuevo Mesociclo / Bloque
    if (/^(mesociclo\s*\d+|bloque\s*\d+|fase\s*\d+|meso\s*\d+)\b/i.test(line)) {
      flushItem();
      // Revisar si la siguiente línea continúa el título (ej. "8)" en línea siguiente)
      let fullTitle = line;
      const nextLine = lines[i + 1] || '';
      if (nextLine && nextLine.length <= 28 && !/^(foco|d[ií]a|opci[oó]n|\d+\.)/i.test(nextLine) && (/\($|[-–—]$/.test(line) || /^\d+\)$/.test(nextLine) || /^\(semanas/i.test(nextLine))) {
        fullTitle = `${line} ${nextLine}`.replace(/\s+/g, ' ');
        i += 1;
      }
      currentMeso = {
        id: `meso_${Date.now()}_${mesocycles.length}`,
        selected: true,
        name: fullTitle,
        phase: inferPhase(fullTitle),
        weeks: inferWeeks(fullTitle),
        focus: '',
        items: []
      };
      mesocycles.push(currentMeso);
      currentDay = 'Día 1';
      currentOption = '';
      continue;
    }

    // Línea de Foco / Notas del mesociclo
    if (/^(foco|objetivo|nota)\s*:/i.test(line)) {
      flushItem();
      const meso = ensureMeso();
      let focusText = line;
      // Si la siguiente línea continúa el foco (no es Día ni Opción ni ejercicio numerado)
      const nextLine = lines[i + 1] || '';
      if (
        nextLine &&
        nextLine !== '---PAGE---' &&
        !/^(d[ií]a\s*\d+|sesi[oó]n\s*\d+|opci[oó]n\s*[a-z0-9]|mesociclo|\d+[.)]\s)/i.test(nextLine)
      ) {
        focusText = `${focusText} ${nextLine}`;
        i += 1;
      }
      meso.focus = meso.focus ? `${meso.focus} ${focusText}` : focusText;
      continue;
    }

    // Encabezado de Día / Sesión (ej. "Día 1 (Tracción Olímpica / Rodilla Bilateral)")
    if (/^(d[ií]a\s*\d+|sesi[oó]n\s*\d+|lunes|martes|mi[eé]rcoles|jueves|viernes|s[aá]bado)\b/i.test(line)) {
      flushItem();
      let dayTitle = line;
      // Si el paréntesis quedó abierto y continúa en la siguiente línea
      const openCount = (dayTitle.match(/\(/g) || []).length;
      const closeCount = (dayTitle.match(/\)/g) || []).length;
      if (openCount > closeCount && lines[i + 1] && !/^(opci[oó]n|\d+[.)])/i.test(lines[i + 1])) {
        dayTitle = `${dayTitle} ${lines[i + 1]}`;
        i += 1;
      }
      // Acortar título de día si es muy largo manteniendo "Día X"
      const shortDayMatch = dayTitle.match(/^(d[ií]a\s*\d+|sesi[oó]n\s*\d+|lunes|martes|mi[eé]rcoles|jueves|viernes|s[aá]bado)/i);
      currentDay = shortDayMatch ? shortDayMatch[1].replace(/\s+/g, ' ') : dayTitle.slice(0, 32);
      currentOption = '';
      continue;
    }

    // Encabezado de Opción (ej. "OPCIÓN A", "OPCIÓN B")
    if (/^opci[oó]n\s+[a-z0-9]+$/i.test(line)) {
      flushItem();
      currentOption = line.replace(/^opci[oó]n/i, 'Opción').trim();
      continue;
    }

    // Inicio de un ejercicio numerado ("1. ...", "2) ...") o viñeta ("- ...", "• ...")
    if (/^(\d+[.)]\s+|[-•*]\s+)/.test(line)) {
      flushItem();
      currentItemBuffer = line;
      continue;
    }

    // Si estamos dentro de un ejercicio numerado, la línea es continuación del ejercicio
    if (currentItemBuffer) {
      currentItemBuffer = `${currentItemBuffer} ${line}`;
    } else if (/(\d+\s*[x×]\s*\d+|%\s*1rm|kg\b|m\/s)/i.test(line)) {
      // Línea de ejercicio sin numeración pero con patrón de carga/series
      currentItemBuffer = line;
      flushItem();
    }
  }

  flushItem();

  // Filtrar mesociclos vacíos
  const validMesos = mesocycles.filter(m => m.items.length > 0);
  return {
    macroTitle,
    mesocycles: validMesos
  };
};
