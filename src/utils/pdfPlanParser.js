import * as pdfjsLib from 'pdfjs-dist';
import pdfWorkerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';

pdfjsLib.GlobalWorkerOptions.workerSrc = pdfWorkerUrl;

// Mapa de glifos de Área de Uso Privado (PUA) que Google Docs / Chrome PDF / fuente Inter incrustan al exportar a PDF
const PDF_PUA_MAP = {
  '\uE081': '(',
  '\uE082': ')',
  '\uE089': '–',
  '\uE092': ':',
  '\uE098': '>',
  '\uE09D': '+',
  '\uE09F': '×',
  '\uE0A3': '~'
};

const sanitizePdfGlyphs = (s = '') =>
  String(s || '')
    .replace(/[\uE081\uE082\uE089\uE092\uE098\uE09D\uE09F\uE0A3]/g, ch => PDF_PUA_MAP[ch] || '')
    .replace(/[\uE000-\uF8FF]/g, '')
    .replace(/\uFFFD/g, '-');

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
  { pattern: /\b(sentadilla trasera.*pausa|pause.*squat)\b/i, prefer: ['sentadilla con pausa', 'sentadilla (squat)'] },
  { pattern: /\b(sentadilla trasera|back squat)\b/i, prefer: ['sentadilla (squat)', 'sentadilla trasera', 'back squat'] },
  { pattern: /\b(sentadilla frontal|sentadilla anterior|front squat)\b/i, prefer: ['sentadilla anterior', 'sentadilla frontal', 'front squat'] },
  { pattern: /\b(estocada bulgara|sentadilla bulgara|bulgarian)\b/i, prefer: ['sentadilla bulgara con mancuernas', 'bulgarian split squat'] },
  { pattern: /\b(step[\s-]?up.*explosivo)\b/i, prefer: ['subida al cajon explosiva'] },
  { pattern: /\b(step[\s-]?up|subida al cajon)\b/i, prefer: ['subida al cajon (step up)', 'subida al cajon', 'step up'] },
  { pattern: /\b(high hang clean|clin colgante desde cadera)\b/i, prefer: ['cargada colgante desde cadera', 'cargada de potencia colgante'] },
  { pattern: /\b(hang power clean|cargada colgante)\b/i, prefer: ['cargada de potencia colgante', 'cargada colgante (hang clean)'] },
  { pattern: /\b(arranque desde soportes|arranque desde bloques|block snatch)\b/i, prefer: ['arranque desde bloques (block snatch)', 'arranque (snatch)'] },
  { pattern: /\b(muscle snatch)\b/i, prefer: ['arranque de fuerza (muscle snatch)'] },
  { pattern: /\b(tall snatch)\b/i, prefer: ['tall snatch'] },
  { pattern: /\b(tall clean)\b/i, prefer: ['tall clean'] },
  { pattern: /\b(tall jerk)\b/i, prefer: ['tall jerk'] },
  { pattern: /\b(halon de envion|tiron de envion|clean pull)\b/i, prefer: ['tirones de cargada (clean pulls)', 'tiron de cargada'] },
  { pattern: /\b(clin completo|clin parado|clean completo|clean)\b/i, prefer: ['cargada (clean)', 'cargada de potencia'] },
  { pattern: /\b(arranque colgante|hang snatch)\b/i, prefer: ['arranque colgante (hang snatch)', 'arranque de potencia colgante'] },
  { pattern: /\b(arranque parado|arranque desde el suelo|snatch)\b/i, prefer: ['arranque (snatch)', 'arranque de potencia'] },
  { pattern: /\b(tiron alto de arranque|snatch high pull)\b/i, prefer: ['tiron alto de arranque (snatch high pull)'] },
  { pattern: /\b(tiron de arranque.*pausa)\b/i, prefer: ['tiron de arranque con pausa bajo rodilla'] },
  { pattern: /\b(tiron de arranque|snatch pull)\b/i, prefer: ['tirones de arranque', 'tiron de arranque'] },
  { pattern: /\b(segundo tiempo|power jerk)\b/i, prefer: ['power jerk'] },
  { pattern: /\b(push jerk|empuje de envion)\b/i, prefer: ['push jerk'] },
  { pattern: /\b(push press|empuje de fuerza)\b/i, prefer: ['push press'] },
  { pattern: /\b(press de banca|press banca|bench press)\b/i, prefer: ['press banca (bench press)', 'press de banca plano'] },
  { pattern: /\b(press inclinado|incline press)\b/i, prefer: ['press de banca inclinado', 'press inclinado', 'incline'] },
  { pattern: /\b(peso muerto rumano unipodal|single.?leg.*rdl)\b/i, prefer: ['peso muerto rumano unipodal'] },
  { pattern: /\b(peso muerto rumano|romanian deadlift|rdl)\b/i, prefer: ['peso muerto rumano (romanian deadlift)'] },
  { pattern: /\b(hip thrust|empuje de cadera)\b/i, prefer: ['hip thrust', 'puente de gluteo unilateral'] },
  { pattern: /\b(remo pendlay|pendlay)\b/i, prefer: ['remo pendlay (pendlay row)'] },
  { pattern: /\b(remo con barra|barbell row)\b/i, prefer: ['remo con barra'] },
  { pattern: /\b(pallof press)\b/i, prefer: ['press pallof (antirrotacion)', 'press pallof'] },
  { pattern: /\b(rollout|rueda abdominal)\b/i, prefer: ['rueda abdominal (ab wheel rollout)', 'rollout en fitball'] },
  { pattern: /\b(face pull)\b/i, prefer: ['face pull'] },
  { pattern: /\b(transporte de maleta|suitcase carry)\b/i, prefer: ['paseo de maleta unilateral (suitcase carry)'] },
  { pattern: /\b(farmer walk|paseo del granjero)\b/i, prefer: ['paseo del granjero'] },
  { pattern: /\b(copenhague|copenhagen)\b/i, prefer: ['plancha copenhague'] },
  { pattern: /\b(plancha lateral|side plank)\b/i, prefer: ['plancha lateral (side plank)'] },
  { pattern: /\b(plancha frontal|plank)\b/i, prefer: ['plancha frontal (plank)'] },
  { pattern: /\b(elevacion de piernas|elevaciones de piernas|hanging leg)\b/i, prefer: ['elevacion de piernas colgado'] },
  { pattern: /\b(lenador|woodchopper)\b/i, prefer: ['lenador en polea alta a baja', 'lenador'] },
  { pattern: /\b(floor slides|deslizamientos por el suelo)\b/i, prefer: ['deslizamientos por el suelo (floor slides)'] },
  { pattern: /\b(foam roller|movilidad con bandas)\b/i, prefer: ['movilidad con bandas y foam roller'] },
  { pattern: /\b(rotacion de cadera y tobillo)\b/i, prefer: ['rotacion de cadera y tobillo'] },
  { pattern: /\b(swing.*kettlebell|kettlebell.*swing)\b/i, prefer: ['kettlebell swing'] },
  { pattern: /\b(slam|balon medicinal al suelo)\b/i, prefer: ['azote de balon medicinal (med ball slam)'] },
  { pattern: /\b(lanzamiento frontal.*balon medicinal)\b/i, prefer: ['lanzamiento frontal de balon medicinal desde pecho'] },
  { pattern: /\b(lanzamiento lateral.*balon medicinal|lanzamiento lateral con estocada)\b/i, prefer: ['lanzamiento lateral de balon medicinal con giro'] },
  { pattern: /\b(lanzamiento vertical.*balon medicinal)\b/i, prefer: ['lanzamiento vertical de balon medicinal'] }
];

/**
 * Empareja un nombre crudo del PDF con el catálogo de ejercicios de la app.
 */
export const matchCatalogExercise = (rawName, catalogNames = []) => {
  const cleanRaw = String(rawName || '')
    .replace(/^(core|movilidad|estabilidad escapular|calentamiento|activaci[oó]n|core y estabilidad|core bal[ií]stico\s*\/\s*control)\s*:\s*/i, '')
    .trim();

  if (!cleanRaw || !Array.isArray(catalogNames) || catalogNames.length === 0) {
    return { matchedName: cleanRaw || 'Ejercicio', originalLabel: cleanRaw, isCatalogMatch: false };
  }

  const normRaw = normalizeText(cleanRaw);
  const wantsComplex = cleanRaw.includes('+') || /\bcomplex\b/i.test(normRaw);
  const wantsMachine = /\b(multipower|smith|maquina|polea|cable)\b/i.test(normRaw);

  const catalogIndexed = catalogNames.map(name => {
    const norm = normalizeText(name);
    return {
      name,
      norm,
      isComplex: /^complex\b/.test(norm) || name.includes('+'),
      isMachine: /\b(multipower|smith|maquina)\b/.test(norm),
      tokens: tokenize(name)
    };
  });

  // Filtrar candidatos incompatibles (no asignar Complex ni Multipower/Máquina si el texto no lo pide)
  const eligibleCatalog = catalogIndexed.filter(c => {
    if (c.isComplex && !wantsComplex) return false;
    if (c.isMachine && !wantsMachine) return false;
    return true;
  });
  const pool = eligibleCatalog.length > 0 ? eligibleCatalog : catalogIndexed;

  const exact = pool.find(c => c.norm === normRaw);
  if (exact) {
    return { matchedName: exact.name, originalLabel: cleanRaw, isCatalogMatch: true };
  }

  for (const hint of DOMAIN_HINTS) {
    if (hint.pattern.test(normRaw)) {
      for (const pref of hint.prefer) {
        const prefNorm = normalizeText(pref);
        // Preferir coincidencia exacta o que comience igual antes que una subcadena cualquiera
        const found =
          pool.find(c => c.norm === prefNorm) ||
          pool.find(c => c.norm.startsWith(prefNorm)) ||
          pool.find(c => c.norm.includes(prefNorm));
        if (found) {
          return { matchedName: found.name, originalLabel: cleanRaw, isCatalogMatch: true };
        }
      }
    }
  }

  const rawTokens = tokenize(cleanRaw);
  if (rawTokens.length === 0) {
    return { matchedName: cleanRaw, originalLabel: cleanRaw, isCatalogMatch: false };
  }

  let best = null;
  let bestScore = 0;

  for (const c of pool) {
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
      return {
        y: row.y,
        minX: row.items[0]?.x ?? 0,
        text: text.replace(/\s+/g, ' ').trim()
      };
    })
    .filter(r => r.text.length > 0);
};

const FULL_WIDTH_SECTION_RE = /^(macrociclo\b|mesociclo\s*\d+|semana\s*\d+\s*\(|foco\s*:|mapa\s+general|planificaci[oó]n\s+detallada|planificaci[oó]n\s+de\s+\d+)/i;

/**
 * Extrae texto estructurado de un archivo PDF soportando MÚLTIPLES tablas de 2 columnas
 * apiladas verticalmente en la misma página (ej. Semana 2, Semana 3 y Semana 4 en la misma hoja).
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
        str: sanitizePdfGlyphs(it.str || ''),
        x: it.transform ? it.transform[4] : 0,
        y: it.transform ? it.transform[5] : 0,
        w: it.width || 0
      }))
      .filter(it => it.str.trim().length > 0);

    if (rawItems.length === 0) continue;

    // 1. Detectar TODOS los pares de encabezados lado a lado ("Día X" a la izq + "Día Y" a la der)
    const dayHits = rawItems.filter(it =>
      /^\s*(d[ií]a\s*\d+|sesi[oó]n\s*\d+|lunes|martes|mi[eé]rcoles|jueves|viernes|s[aá]bado)\b/i.test(it.str)
    );

    const usedHits = new Set();
    const tableHeaders = [];

    for (let i = 0; i < dayHits.length; i++) {
      if (usedHits.has(i)) continue;
      for (let j = i + 1; j < dayHits.length; j++) {
        if (usedHits.has(j)) continue;
        const a = dayHits[i];
        const b = dayHits[j];
        if (Math.abs(a.y - b.y) <= 24 && Math.abs(a.x - b.x) >= pageWidth * 0.25) {
          const left = a.x < b.x ? a : b;
          const right = a.x < b.x ? b : a;
          tableHeaders.push({
            topY: Math.max(left.y, right.y) + 10,
            splitX: right.x - 10
          });
          usedHits.add(i);
          usedHits.add(j);
          break;
        }
      }
    }

    if (tableHeaders.length === 0) {
      // Página de 1 sola columna
      pageBlocks.push(itemsToLines(rawItems).map(l => l.text).join('\n'));
      continue;
    }

    // Ordenar cabeceras de tabla de arriba hacia abajo (Y descendente en coordenadas PDF)
    tableHeaders.sort((a, b) => b.topY - a.topY);

    // 2. Detectar también cabeceras full-width ("Semana X (...)", "MESOCICLO X...", "Foco:...")
    const allFullLines = itemsToLines(rawItems);
    const fullWidthBreaks = allFullLines
      .filter(l => FULL_WIDTH_SECTION_RE.test(l.text))
      .map(l => l.y + 8)
      .sort((a, b) => b - a);

    // 3. Construir bandas verticales alternando: Full-Width -> Tabla 2-col -> Full-Width -> Tabla 2-col...
    const pageOut = [];
    let cursorTopY = Infinity;

    for (let tIdx = 0; tIdx < tableHeaders.length; tIdx++) {
      const th = tableHeaders[tIdx];
      const nextTableTopY = tIdx + 1 < tableHeaders.length ? tableHeaders[tIdx + 1].topY : -Infinity;

      // A) Emitir contenido Full-Width por encima de esta tabla
      const aboveItems = rawItems.filter(it => it.y <= cursorTopY && it.y > th.topY);
      if (aboveItems.length > 0) {
        pageOut.push(...itemsToLines(aboveItems).map(l => l.text));
        pageOut.push('');
      }

      // B) Determinar dónde termina esta tabla 2-col:
      // termina en el primer full-width break que esté debajo de th.topY (y encima de nextTableTopY), o en nextTableTopY
      const breakBelow = fullWidthBreaks.find(by => by < th.topY - 20 && by > nextTableTopY);
      const tableBottomY = breakBelow !== undefined ? breakBelow : nextTableTopY;

      const tableItems = rawItems.filter(it => it.y <= th.topY && it.y > tableBottomY);
      const leftItems = tableItems.filter(it => it.x < th.splitX);
      const rightItems = tableItems.filter(it => it.x >= th.splitX);

      const leftLines = itemsToLines(leftItems).map(l => l.text);
      const rightLines = itemsToLines(rightItems).map(l => l.text);

      if (leftLines.length > 0) {
        pageOut.push(...leftLines);
        pageOut.push('');
      }
      if (rightLines.length > 0) {
        pageOut.push(...rightLines);
        pageOut.push('');
      }

      cursorTopY = tableBottomY;
    }

    // C) Emitir cualquier contenido Full-Width al pie de la página (ej. MESOCICLO 3 al final de pág 6)
    const footerItems = rawItems.filter(it => it.y <= cursorTopY);
    if (footerItems.length > 0) {
      pageOut.push(...itemsToLines(footerItems).map(l => l.text));
    }

    pageBlocks.push(pageOut.join('\n'));
  }

  return pageBlocks.join('\n\n---PAGE---\n\n');
};

const inferPhase = (title = '') => {
  const t = normalizeText(title);
  if (t.includes('descarga') || t.includes('transicion')) return 'mantenimiento';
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

const inferWeeks = (title = '') => {
  const rangeMatch = title.match(/semanas?\s*(\d+)\s*[-–—a]\s*(\d+)/i);
  if (rangeMatch) {
    const start = parseInt(rangeMatch[1], 10);
    const end = parseInt(rangeMatch[2], 10);
    if (end >= start && end - start + 1 <= 16) return end - start + 1;
  }
  if (/^semana\s*\d+\b/i.test(title)) return 1;
  const singleMatch = title.match(/(\d+)\s*semanas?/i);
  if (singleMatch) {
    const n = parseInt(singleMatch[1], 10);
    if (n >= 1 && n <= 16) return n;
  }
  return 4;
};

/**
 * Parsea una línea de ejercicio individual
 */
const parseExerciseEntry = (rawEntry, catalogNames = []) => {
  const text = String(rawEntry || '').replace(/^\s*(?:\d+[.)]\s*|[-•*●]\s*)/, '').trim();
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

  // Extraer peso fijo en kg (solo si no hay % 1RM)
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
  const rpeMatch = text.match(/RPE\s*[:=]?\s*(\d+(?:[.,]\d+)?(?:\s*[-–—]\s*\d+(?:[.,]\d+)?)?)/i);
  const rpeNote = rpeMatch ? `RPE ${rpeMatch[1].replace(',', '.')}` : '';

  // Extraer Series x Reps (incluye complejos tipo 3x(2+2) y rangos tipo 2x45-60 seg/zona)
  let sets = 3;
  let reps = '5';
  let srMatchIndex = -1;

  const srMatch = text.match(/(\d+)\s*[x×]\s*(\(\d+\+\d+\)|\d+(?:[-–—]\d+)?(?:\s*(?:\/\s*(?:pierna|lado|brazo|zona|c\/u)|c\/u|seg(?:\/(?:lado|zona))?|s\b|m(?:\/lado)?))?)/i);
  if (srMatch) {
    sets = parseInt(srMatch[1], 10) || 3;
    reps = srMatch[2].replace(/\s+/g, ' ').trim();
    srMatchIndex = srMatch.index;
  } else {
    const dropMatch = text.match(/(\d+)\s*series?.*?de\s*(\d+)\s*reps?/i);
    if (dropMatch) {
      sets = parseInt(dropMatch[1], 10) || 2;
      reps = dropMatch[2];
    } else if (/m[aá]ximo diario/i.test(text)) {
      sets = 1;
      reps = 'MD';
    }
  }

  // Aislar el nombre del ejercicio
  let rawName = text;
  const colonIdx = text.indexOf(':');
  if (colonIdx !== -1) {
    const prefix = text.slice(0, colonIdx).trim();
    const afterColon = text.slice(colonIdx + 1).trim();
    if (/^(core|movilidad|estabilidad escapular|calentamiento|activaci[oó]n|core y estabilidad|core bal[ií]stico\s*\/\s*control)$/i.test(prefix)) {
      const nextColon = afterColon.indexOf(':');
      if (nextColon !== -1 && nextColon < 70) {
        rawName = afterColon.slice(0, nextColon).trim();
      } else {
        const innerSr = afterColon.match(/(\d+)\s*[x×]\s*(?:\(\d+|\d+)/i);
        rawName = innerSr && innerSr.index > 2 ? afterColon.slice(0, innerSr.index).trim() : afterColon;
      }
    } else if (colonIdx < 85 && (srMatchIndex === -1 || colonIdx < srMatchIndex)) {
      rawName = prefix;
    }
  } else if (srMatchIndex > 2) {
    rawName = text.slice(0, srMatchIndex).trim();
  }

  rawName = rawName
    .replace(/\(\s*\d{2,3}\s*[-–—]?\s*\d{0,3}\s*%[^)]*\)/gi, '')
    .replace(/\b\d+(?:[.,]\d+)?\s*kg\b/gi, '')
    .replace(/[·\-–—:,]+$/, '')
    .trim();

  const { matchedName, originalLabel, isCatalogMatch } = matchCatalogExercise(rawName, catalogNames);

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
 * Parsea texto estructurado (de PDF o pegado) en Mesociclos con Días ordenados y sin duplicar días partidos entre páginas.
 */
export const parseTrainingPlanText = (rawText, catalogNames = []) => {
  const lines = sanitizePdfGlyphs(rawText || '')
    .replace(/\r\n/g, '\n')
    .split('\n')
    .map(l => l.trim());

  let macroTitle = '';
  let inIndexSection = false;
  const mesocycles = [];
  let currentMeso = null;
  let currentDay = 'Día 1';
  let currentOption = '';
  let currentRelWeek = 0;
  let inDeloadWeek = false;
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
      day: dayWithOption,
      ...(currentRelWeek > 0 ? { week: currentRelWeek } : {}),
      ...(inDeloadWeek ? { isDeloadItem: true } : {})
    });
  };

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];

    if (!line || line === '---PAGE---') {
      flushItem();
      continue;
    }

    // Saltar índice / Mapa General de los Mesociclos
    if (/^mapa\s+general\b/i.test(line)) {
      flushItem();
      inIndexSection = true;
      continue;
    }
    if (inIndexSection) {
      // Salir del índice cuando empieza un MESOCICLO real (sin viñeta) o Semana real o Día real
      if (/^(mesociclo\s*\d+|semana\s*\d+\s*\(|d[ií]a\s*\d+)/i.test(line)) {
        inIndexSection = false;
      } else {
        continue;
      }
    }

    // Título de Macrociclo
    if (/^macrociclo\b/i.test(line)) {
      flushItem();
      macroTitle = line;
      continue;
    }

    if (/^planificaci[oó]n\s+(detallada|de\s+\d+)/i.test(line)) {
      continue;
    }

    // Nuevo Mesociclo / Bloque (sin viñeta de índice)
    if (/^(mesociclo\s*\d+|bloque\s*\d+|fase\s*\d+|meso\s*\d+)\b/i.test(line)) {
      flushItem();
      let fullTitle = line;
      while (i + 1 < lines.length) {
        const nextLine = lines[i + 1];
        if (
          nextLine &&
          nextLine !== '---PAGE---' &&
          !/^(foco|d[ií]a\s*\d+|semana\s*\d+|opci[oó]n|\d+[.)]\s)/i.test(nextLine) &&
          (nextLine.length <= 55 && (nextLine === nextLine.toUpperCase() || /\(semanas|\d+\)$/i.test(nextLine) || /^—/.test(nextLine)))
        ) {
          fullTitle = `${fullTitle} ${nextLine}`.replace(/\s+/g, ' ');
          i += 1;
        } else {
          break;
        }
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
      currentRelWeek = 0;
      inDeloadWeek = false;
      continue;
    }

    // Semana de Descarga / Transición: pertenece al Mesociclo anterior como su Semana extra de Descarga (ej. Sem 5 de Meso 1, Sem 10 de Meso 2)
    if (/^semana\s*\d+\s*\(.*descarga/i.test(line)) {
      flushItem();
      if (currentMeso) {
        const deloadW = (Number(currentMeso.weeks) || 4) + 1;
        currentMeso.includeDeloadWeek = true;
        currentMeso.hasExplicitDeloadItems = true;
        currentRelWeek = deloadW;
        inDeloadWeek = true;
        currentDay = 'Día 1';
        currentOption = '';
      } else {
        currentMeso = {
          id: `meso_${Date.now()}_${mesocycles.length}`,
          selected: true,
          name: line,
          phase: 'mantenimiento',
          weeks: 1,
          isDeloadBlock: true,
          focus: 'Semana de descarga y refinamiento técnico.',
          items: []
        };
        mesocycles.push(currentMeso);
        currentRelWeek = 1;
        inDeloadWeek = true;
        currentDay = 'Día 1';
        currentOption = '';
      }
      continue;
    }

    // Encabezado de Semana dentro de un mesociclo (ej. "Semana 1 (Opción A)", "Semana 2 (Opción B)")
    if (/^semana\s*\d+\b/i.test(line)) {
      flushItem();
      inDeloadWeek = false;
      const optMatch = line.match(/(opci[oó]n\s+[a-z0-9]+)/i);
      currentOption = optMatch ? optMatch[1].replace(/^opci[oó]n/i, 'Opción').trim() : '';
      currentRelWeek = currentRelWeek > 0 ? currentRelWeek + 1 : 1;
      continue;
    }

    // Línea de Foco / Notas del mesociclo
    if (/^(foco|objetivo|nota)\s*:/i.test(line)) {
      flushItem();
      const meso = ensureMeso();
      let focusText = line;
      const nextLine = lines[i + 1] || '';
      if (
        nextLine &&
        nextLine !== '---PAGE---' &&
        !/^(d[ií]a\s*\d+|sesi[oó]n\s*\d+|semana\s*\d+|opci[oó]n\s*[a-z0-9]|mesociclo|\d+[.)]\s)/i.test(nextLine)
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
      const openCount = (dayTitle.match(/\(/g) || []).length;
      const closeCount = (dayTitle.match(/\)/g) || []).length;
      if (openCount > closeCount && lines[i + 1] && !/^(opci[oó]n|semana|\d+[.)])/i.test(lines[i + 1])) {
        dayTitle = `${dayTitle} ${lines[i + 1]}`;
        i += 1;
      }
      const shortDayMatch = dayTitle.match(/^(d[ií]a\s*\d+|sesi[oó]n\s*\d+|lunes|martes|mi[eé]rcoles|jueves|viernes|s[aá]bado)/i);
      currentDay = shortDayMatch ? shortDayMatch[1].replace(/\s+/g, ' ') : dayTitle.slice(0, 32);
      // Si el PDF usa "Día 1..Día 28" secuenciales, NO añadir "· Opción A" porque cada Día ya es único
      const dayNumMatch = currentDay.match(/\d+/);
      if (dayNumMatch && parseInt(dayNumMatch[0], 10) >= 3) {
        currentOption = '';
      }
      continue;
    }

    // Encabezado de Opción suelto (ej. "OPCIÓN A", "OPCIÓN B")
    if (/^opci[oó]n\s+[a-z0-9]+$/i.test(line)) {
      flushItem();
      currentOption = line.replace(/^opci[oó]n/i, 'Opción').trim();
      continue;
    }

    // Inicio de un ejercicio numerado ("1. ...", "2) ...")
    if (/^(\d+[.)]\s+|[-•*]\s+)/.test(line)) {
      flushItem();
      currentItemBuffer = line;
      continue;
    }

    // Continuación de ejercicio numerado en línea siguiente
    if (currentItemBuffer) {
      currentItemBuffer = `${currentItemBuffer} ${line}`;
    } else if (/(\d+\s*[x×]\s*\d+|%\s*1rm|kg\b|m\/s)/i.test(line)) {
      currentItemBuffer = line;
      flushItem();
    }
  }

  flushItem();

  // Filtrar mesociclos vacíos y ordenar los días de cada mesociclo numéricamente (Día 1, Día 2, Día 3...)
  const validMesos = mesocycles
    .filter(m => m.items.length > 0)
    .map(m => {
      // Si un mesociclo tiene días secuenciales Día 1..Día 8 (ya distintos), limpiar sufijo "· Opción A" de Día 1 y 2 también
      const uniqueBaseDays = new Set(m.items.map(it => it.day.replace(/\s*·\s*Opci[oó]n\s+[A-Z0-9]+/i, '').trim()));
      const hasSequentialDays = Array.from(uniqueBaseDays).some(d => {
        const num = parseInt((d.match(/\d+/) || ['0'])[0], 10);
        return num >= 3;
      });
      const normalizedItems = hasSequentialDays
        ? m.items.map(it => ({ ...it, day: it.day.replace(/\s*·\s*Opci[oó]n\s+[A-Z0-9]+/i, '').trim() }))
        : m.items;

      // Agrupar y ordenar días por número natural (une Día 7 de pág 2 + pág 3 en el mismo bloque!)
      const dayGroups = new Map();
      normalizedItems.forEach(it => {
        if (!dayGroups.has(it.day)) dayGroups.set(it.day, []);
        dayGroups.get(it.day).push(it);
      });
      const sortedDayKeys = Array.from(dayGroups.keys()).sort((a, b) =>
        a.localeCompare(b, 'es', { numeric: true, sensitivity: 'base' })
      );
      const orderedItems = [];
      sortedDayKeys.forEach(k => orderedItems.push(...dayGroups.get(k)));

      return {
        ...m,
        items: orderedItems
      };
    });

  return {
    macroTitle,
    mesocycles: validMesos
  };
};
