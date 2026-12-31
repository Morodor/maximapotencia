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
  { pattern: /\b(overcoming\s+isometrics?.*sentadilla|isometric.*squat.*90)\b/i, prefer: ['sentadilla isometrica maxima contra rack 90'] },
  { pattern: /\b(overcoming\s+isometrics?.*(clin|clean|contacto)|imtp)\b/i, prefer: ['tiron isometrico en medio muslo (imtp)'] },
  { pattern: /\b(wall\s*sit|sentadilla\s+isometrica\s+en\s+pared)\b/i, prefer: ['sentadilla isometrica en pared (wall sit'] },
  { pattern: /\b(power\s+clean\s+push\s+jerk|cargada\s+de\s+potencia\s+push\s+jerk)\b/i, prefer: ['cargada de potencia push jerk', 'power clean push jerk'] },
  { pattern: /\b(snatch\s+desde\s+tacos|arranque\s+desde\s+soportes|arranque\s+desde\s+bloques|block\s+snatch)\b/i, prefer: ['arranque desde bloques (block snatch)', 'arranque (snatch)'] },
  { pattern: /\b(power\s+clean\s+desde\s+tacos|block\s+power\s+clean)\b/i, prefer: ['cargada de potencia desde bloques (block power clean)'] },
  { pattern: /\b(power\s+snatch|arranque\s+de\s+potencia)\b/i, prefer: ['arranque de potencia (power snatch)'] },
  { pattern: /\b(jerk\s+drive)\b/i, prefer: ['push jerk', 'impulso de envion desde rack (jerk drive)'] },
  { pattern: /\b(sentadilla trasera.*pausa|pause.*squat)\b/i, prefer: ['sentadilla con pausa', 'sentadilla (squat)'] },
  { pattern: /\b(sentadilla trasera|back squat)\b/i, prefer: ['sentadilla (squat)', 'sentadilla trasera', 'back squat'] },
  { pattern: /\b(sentadilla frontal|sentadilla anterior|front squat)\b/i, prefer: ['sentadilla anterior', 'sentadilla frontal', 'front squat'] },
  { pattern: /\b(estocada bulgara|sentadilla bulgara|bulgarian)\b/i, prefer: ['sentadillas bulgaras (bulgarian split squats)', 'bulgarian split squat'] },
  { pattern: /\b(step[\s-]?up.*rapido.*sin\s+salto|step[\s-]?up.*rapido)\b/i, prefer: ['subida al cajon rapida sin salto'] },
  { pattern: /\b(step[\s-]?up.*excentrico)\b/i, prefer: ['bajada excentrica desde cajon'] },
  { pattern: /\b(step[\s-]?up.*explosivo)\b/i, prefer: ['subida al cajon explosiva'] },
  { pattern: /\b(step[\s-]?up|subida al cajon)\b/i, prefer: ['subida al cajon (step up)', 'subida al cajon', 'step up'] },
  { pattern: /\b(high hang clean|clin colgante desde cadera)\b/i, prefer: ['cargada colgante desde cadera', 'cargada de potencia colgante'] },
  { pattern: /\b(hang power clean|cargada colgante)\b/i, prefer: ['cargada de potencia colgante', 'cargada colgante (hang clean)'] },
  { pattern: /\b(muscle snatch)\b/i, prefer: ['arranque de fuerza (muscle snatch)'] },
  { pattern: /\b(tall snatch)\b/i, prefer: ['tall snatch'] },
  { pattern: /\b(tall clean)\b/i, prefer: ['tall clean'] },
  { pattern: /\b(tall jerk)\b/i, prefer: ['tall jerk'] },
  { pattern: /\b(tiron\s+alto\s+de\s+(clin|clean|cargada)|clean\s+high\s+pull)\b/i, prefer: ['tiron alto de cargada (clean high pull)'] },
  { pattern: /\b(halon de envion|tiron de envion|tiron de clin|clean pull)\b/i, prefer: ['tirones de cargada (clean pulls)', 'tiron de cargada'] },
  { pattern: /\b(clin completo|clin parado|clean completo|clean)\b/i, prefer: ['cargada (clean)', 'cargada de potencia'] },
  { pattern: /\b(arranque colgante|hang snatch)\b/i, prefer: ['arranque colgante (hang snatch)', 'arranque de potencia colgante'] },
  { pattern: /\b(arranque parado|arranque desde el suelo|snatch)\b/i, prefer: ['arranque (snatch)', 'arranque de potencia'] },
  { pattern: /\b(tiron alto de arranque|snatch high pull)\b/i, prefer: ['tiron alto de arranque (snatch high pull)'] },
  { pattern: /\b(tiron de arranque.*pausa)\b/i, prefer: ['tiron de arranque con pausa bajo rodilla'] },
  { pattern: /\b(tiron de arranque|tiron de snatch|snatch pull)\b/i, prefer: ['tirones de arranque (snatch pulls)', 'tirones de arranque'] },
  { pattern: /\b(segundo tiempo|power jerk)\b/i, prefer: ['power jerk'] },
  { pattern: /\b(push jerk|empuje de envion)\b/i, prefer: ['push jerk'] },
  { pattern: /\b(push press|empuje de fuerza)\b/i, prefer: ['push press'] },
  { pattern: /\b(press de banca|press banca|bench press)\b/i, prefer: ['press banca (bench press)', 'press de banca plano'] },
  { pattern: /\b(press inclinado|incline press)\b/i, prefer: ['press de banca inclinado', 'press inclinado', 'incline'] },
  { pattern: /\b(peso muerto rumano unipodal|single.?leg.*rdl)\b/i, prefer: ['peso muerto unilateral (single-leg rdl)', 'peso muerto rumano (romanian deadlift)'] },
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
  { pattern: /\b(open books?)\b/i, prefer: ['open books toracicos'] },
  { pattern: /\b(movilidad.*cadera.*90|90\/90)\b/i, prefer: ['movilidad de cadera 90/90'] },
  { pattern: /\b(dorsiflexion.*tobillo|knee.to.wall)\b/i, prefer: ['dorsiflexion de tobillo contra pared'] },
  { pattern: /\b(foam roller|movilidad con bandas)\b/i, prefer: ['movilidad con bandas y foam roller'] },
  { pattern: /\b(rotacion de cadera y tobillo)\b/i, prefer: ['rotacion de cadera y tobillo'] },
  { pattern: /\b(swing.*kettlebell|kettlebell.*swing)\b/i, prefer: ['kettlebell swing'] },
  { pattern: /\b(slam|balon medicinal al suelo)\b/i, prefer: ['azote de balon medicinal (med ball slam)'] },
  { pattern: /\b(lanzamiento frontal.*balon medicinal|pase de pecho)\b/i, prefer: ['pase de pecho con balon medicinal'] },
  { pattern: /\b(lanzamiento lateral.*balon|lanzamiento.*rotacional.*balon)\b/i, prefer: ['lanzamiento balon rotacional (derecha)'] },
  { pattern: /\b(lanzamiento vertical.*balon)\b/i, prefer: ['lanzamiento de balon medicinal hacia arriba / vertical'] }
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

    // 0. Detectar tablas estructuradas multi-columna por cabecera ("Día | # | Ejercicio | Series × Reps | Carga | VBT/Notas")
    //    Reconstruye cada fila aunque el texto de las celdas esté partido en varias líneas verticales.
    const allLinesRaw = itemsToLines(rawItems);
    const tabularHeaderRows = [];
    for (const lineObj of allLinesRaw) {
      if (/\bd[ií]a\b/i.test(lineObj.text) && /\bejercicio\b/i.test(lineObj.text)) {
        const headerBandItems = rawItems.filter(it => Math.abs(it.y - lineObj.y) <= 14);
        const findColX = (re) => {
          const hit = headerBandItems.find(it => re.test(it.str.trim()));
          return hit ? hit.x : null;
        };
        const dayX = findColX(/^d[ií]a$/i);
        const numX = findColX(/^#$|^n[°º]?$/i);
        const exX = findColX(/^ejercicio/i);
        const srX = findColX(/^series/i);
        const loadX = findColX(/^carga|^intensidad/i);
        const notesX = findColX(/^vbt|^notas|^obs/i);
        if (dayX !== null && exX !== null && exX > dayX + 30) {
          const cols = [
            { key: 'day', x: dayX },
            ...(numX !== null ? [{ key: 'num', x: numX }] : []),
            { key: 'exercise', x: exX },
            ...(srX !== null ? [{ key: 'setsReps', x: srX }] : []),
            ...(loadX !== null ? [{ key: 'load', x: loadX }] : []),
            ...(notesX !== null ? [{ key: 'notes', x: notesX }] : [])
          ].sort((a, b) => a.x - b.x);
          tabularHeaderRows.push({ headerY: lineObj.y, cols });
        }
      }
    }

    if (tabularHeaderRows.length > 0) {
      tabularHeaderRows.sort((a, b) => b.headerY - a.headerY);
      const sectionBreaks = allLinesRaw
        .filter(l => /^(semana\s*\d+|mesociclo\s*\d+|bloque\s*\d+|martes\s+y\s+jueves|protocolo\s+de)/i.test(l.text))
        .map(l => l.y + 8)
        .sort((a, b) => b - a);

      const pageOut = [];
      let cursorTopY = Infinity;

      for (let tIdx = 0; tIdx < tabularHeaderRows.length; tIdx++) {
        const th = tabularHeaderRows[tIdx];
        const nextHeaderY = tIdx + 1 < tabularHeaderRows.length ? tabularHeaderRows[tIdx + 1].headerY : -Infinity;

        // Contenido arriba de la cabecera de tabla (ej. "SEMANA 1 (4 al 8 de enero)...")
        const aboveItems = rawItems.filter(it => it.y <= cursorTopY && it.y > th.headerY + 12);
        if (aboveItems.length > 0) {
          pageOut.push(...itemsToLines(aboveItems).map(l => l.text));
          pageOut.push('');
        }

        const breakBelow = sectionBreaks.find(by => by < th.headerY - 18 && by > nextHeaderY);
        const tableBottomY = breakBelow !== undefined ? breakBelow : nextHeaderY + 12;

        // Ítems dentro del cuerpo de la tabla (debajo de la cabecera, hasta tableBottomY)
        const bodyItems = rawItems.filter(it => it.y < th.headerY - 14 && it.y > tableBottomY);
        const cols = th.cols;
        const assignCol = (x) => {
          let chosen = cols[0].key;
          for (let c = 0; c < cols.length; c++) {
            const boundary = c === 0 ? -Infinity : (cols[c - 1].x + cols[c].x) / 2;
            if (x >= boundary - 4) chosen = cols[c].key;
          }
          return chosen;
        };

        // Detectar anclas de inicio de fila: columna "#" (1, 2, 3...) o columna "Día" iniciando con Lunes/Martes/...
        const hasNumCol = cols.some(c => c.key === 'num');
        const rowAnchors = bodyItems
          .filter(it => {
            const colKey = assignCol(it.x);
            const s = it.str.trim();
            if (hasNumCol) return colKey === 'num' && /^\d{1,2}$/.test(s);
            return colKey === 'day' && /^(lunes|martes|mi[eé]rcoles|jueves|viernes|s[aá]bado|d[ií]a\s*\d+)/i.test(s);
          })
          .map(it => ({ y: it.y, num: it.str.trim() }))
          .sort((a, b) => b.y - a.y);

        // Deduplicar anclas muy cercanas verticalmente
        const cleanAnchors = [];
        for (const a of rowAnchors) {
          if (cleanAnchors.length === 0 || Math.abs(cleanAnchors[cleanAnchors.length - 1].y - a.y) > 10) {
            cleanAnchors.push(a);
          }
        }

        const extractedRows = [];
        for (let rIdx = 0; rIdx < cleanAnchors.length; rIdx++) {
          const curY = cleanAnchors[rIdx].y;
          const prevY = rIdx > 0 ? cleanAnchors[rIdx - 1].y : th.headerY - 14;
          const nextY = rIdx + 1 < cleanAnchors.length ? cleanAnchors[rIdx + 1].y : tableBottomY;
          const bandTop = rIdx === 0 ? prevY : (prevY + curY) / 2;
          const bandBottom = rIdx + 1 < cleanAnchors.length ? (curY + nextY) / 2 : nextY;

          const rowItems = bodyItems.filter(it => it.y <= bandTop && it.y > bandBottom);
          const buckets = { day: [], num: [], exercise: [], setsReps: [], load: [], notes: [] };
          rowItems.forEach(it => {
            const k = assignCol(it.x);
            if (buckets[k]) buckets[k].push(it);
          });

          const joinCol = (arr) =>
            itemsToLines(arr)
              .map(l => l.text)
              .join(' ')
              .replace(/\s+/g, ' ')
              .trim();

          const dayText = joinCol(buckets.day);
          const numText = joinCol(buckets.num) || String(rIdx + 1);
          const exText = joinCol(buckets.exercise);
          const srText = joinCol(buckets.setsReps);
          const loadText = joinCol(buckets.load);
          const notesText = joinCol(buckets.notes);

          if (exText) {
            extractedRows.push({
              dayText,
              numVal: parseInt(numText, 10) || (rIdx + 1),
              numText,
              exText,
              srText,
              loadText,
              notesText
            });
          }
        }

        // Propagar celdas "Día" combinadas verticalmente (rowspan):
        // En tablas de Word/PDF donde "Lunes PM" está centrado verticalmente entre filas 1..6,
        // agrupamos por reinicio de numeración (# == 1 o # <= anterior) y propagamos el Día a todo el bloque.
        if (hasNumCol && extractedRows.length > 0) {
          const dayBlocks = [];
          let curBlock = [];
          for (const row of extractedRows) {
            const prev = curBlock[curBlock.length - 1];
            if (curBlock.length > 0 && (row.numVal === 1 || (prev && row.numVal <= prev.numVal))) {
              dayBlocks.push(curBlock);
              curBlock = [row];
            } else {
              curBlock.push(row);
            }
          }
          if (curBlock.length > 0) dayBlocks.push(curBlock);

          for (const block of dayBlocks) {
            const detectedDay = block
              .map(r => r.dayText)
              .filter(t => /^(lunes|martes|mi[eé]rcoles|jueves|viernes|s[aá]bado|domingo|d[ií]a\s*\d+|sesi[oó]n\s*\d+)/i.test(t))[0]
              || block.map(r => r.dayText).find(Boolean)
              || '';
            if (detectedDay) {
              block.forEach(r => { r.dayText = detectedDay; });
            }
          }
        }

        for (const r of extractedRows) {
          const parts = [r.exText];
          if (r.srText) parts.push(r.srText);
          if (r.loadText) parts.push(r.loadText);
          if (r.notesText) parts.push(r.notesText);
          pageOut.push(`__TABLEROW__|${r.dayText}|${r.numText}|${parts.join(' · ')}`);
        }

        cursorTopY = tableBottomY;
      }

      const footerItems = rawItems.filter(it => it.y <= cursorTopY);
      if (footerItems.length > 0) {
        pageOut.push(...itemsToLines(footerItems).map(l => l.text));
      }

      pageBlocks.push(pageOut.join('\n'));
      continue;
    }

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

  // Extraer Series x Reps (incluye complejos tipo 4 × (2 + 1), rondas 3 rondas × (3 × 5 s) y rangos tipo 3 × 15 s / lado)
  let sets = 3;
  let reps = '5';
  let srMatchIndex = -1;

  const roundsMatch = text.match(/(\d+)\s*rondas?\s*[x×]\s*\(([^)]+)\)/i);
  const srMatch = !roundsMatch
    ? text.match(/(\d+)\s*[x×]\s*(\(\s*\d+\s*\+\s*\d+\s*\)|\d+(?:[-–—]\d+)?(?:\s*(?:\/\s*(?:pierna|lado|brazo|zona|c\/u)|c\/u|seg(?:\/(?:lado|zona))?|s\s*\/\s*(?:lado|pierna)|s\b|m(?:\/lado)?))?)/i)
    : null;
  if (roundsMatch) {
    sets = parseInt(roundsMatch[1], 10) || 3;
    reps = roundsMatch[2].replace(/\s+/g, ' ').trim();
    srMatchIndex = roundsMatch.index;
  } else if (srMatch) {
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

    // Saltar índice / Mapa General / Calendario Completo de resumen (pág 1)
    if (/^(mapa\s+general|calendario\s+completo|resumen\s+metodol[oó]gico)\b/i.test(line)) {
      flushItem();
      inIndexSection = true;
      continue;
    }
    if (inIndexSection) {
      // Salir del índice cuando empieza un MESOCICLO real, Semana real (sin viñeta) o fila tabular
      if (/^(__TABLEROW__\||mesociclo\s*\d+|semana\s*\d+\s*\(|d[ií]a\s*\d+)/i.test(line)) {
        inIndexSection = false;
      } else {
        continue;
      }
    }

    // Fila de tabla estructurada extraída directamente de PDF multi-columna (__TABLEROW__|Día|#|Ejercicio · Series · Carga · Notas)
    if (line.startsWith('__TABLEROW__|')) {
      flushItem();
      const [, rawDayCell = '', , rawBody = ''] = line.split('|');
      const shortDayMatch = rawDayCell.match(/^(d[ií]a\s*\d+|sesi[oó]n\s*\d+|lunes|martes|mi[eé]rcoles|jueves|viernes|s[aá]bado|domingo)(?:\s+(?:am|pm))?/i);
      if (shortDayMatch) {
        currentDay = shortDayMatch[0].replace(/\s+/g, ' ').trim();
      } else if (rawDayCell.trim()) {
        currentDay = rawDayCell.trim().slice(0, 28);
      }
      currentItemBuffer = rawBody.trim();
      flushItem();
      continue;
    }

    // Título de Macrociclo o Plan General
    if (/^(macrociclo|plan\s+de\s+peaking|plan\s+de\s+entrenamiento)\b/i.test(line)) {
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

    // Semana de Descarga / Transición: si hay un MESOCICLO padre explícito, se adjunta como semana extra de descarga;
    // si el plan está estructurado por semanas independientes (SEMANA 1..6), se crea como bloque propio de 1 semana.
    if (/^semana\s*\d+\s*\(.*descarga/i.test(line) || /^semana\s*\d+\b.*—\s*descarga/i.test(line)) {
      flushItem();
      const hasExplicitParentMeso = mesocycles.some(m => /^(mesociclo|bloque|fase|meso)\s*\d+/i.test(m.name || ''));
      if (currentMeso && hasExplicitParentMeso) {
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

    // Encabezado de Semana (ej. "SEMANA 1 (4 al 8 de enero de 2027) — Base y Volumen" o "Semana 1 (Opción A)")
    if (/^semana\s*\d+\b/i.test(line)) {
      flushItem();
      let weekTitle = line;
      if (
        i + 1 < lines.length &&
        lines[i + 1] &&
        lines[i + 1] !== '---PAGE---' &&
        !lines[i + 1].startsWith('__TABLEROW__|') &&
        !/^(d[ií]a\b|lunes|martes|mi[eé]rcoles|jueves|viernes|s[aá]bado|semana\s*\d+|mesociclo|\d+[.)]\s)/i.test(lines[i + 1]) &&
        lines[i + 1].length <= 45
      ) {
        weekTitle = `${weekTitle} ${lines[i + 1]}`.replace(/\s+/g, ' ').trim();
        i += 1;
      }

      const optMatch = weekTitle.match(/(opci[oó]n\s+[a-z0-9]+)/i);
      const hasExplicitParentMeso = mesocycles.some(m => /^(mesociclo|bloque|fase|meso)\s*\d+/i.test(m.name || ''));

      // Si el plan está organizado por semanas independientes (SEMANA 1 .. SEMANA 6 sin MESOCICLO padre),
      // crear un bloque semanal de 1 semana por cada SEMANA para conservar sus cargas y ejercicios exactos.
      if (!hasExplicitParentMeso && !optMatch) {
        const isDeload = /descarga|taper|puesta\s+a\s+punto/i.test(weekTitle);
        currentMeso = {
          id: `meso_${Date.now()}_${mesocycles.length}`,
          selected: true,
          name: weekTitle,
          phase: inferPhase(weekTitle),
          weeks: 1,
          ...(isDeload ? { isDeloadBlock: true } : {}),
          focus: '',
          items: []
        };
        mesocycles.push(currentMeso);
        currentDay = 'Día 1';
        currentOption = '';
        currentRelWeek = 1;
        inDeloadWeek = isDeload;
      } else {
        inDeloadWeek = false;
        currentOption = optMatch ? optMatch[1].replace(/^opci[oó]n/i, 'Opción').trim() : '';
        currentRelWeek = currentRelWeek > 0 ? currentRelWeek + 1 : 1;
      }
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
    // Nota: Si la línea YA trae un ejercicio completo en la misma línea (ej. pegado desde tabla: "Lunes PM 1 Snatch 4 × 3 72%"),
    // extraer el día Y parsear el ejercicio en lugar de descartarlo!
    if (/^(d[ií]a\s*\d+|sesi[oó]n\s*\d+|lunes|martes|mi[eé]rcoles|jueves|viernes|s[aá]bado)\b/i.test(line)) {
      flushItem();
      const inlineExerciseMatch = line.match(
        /^((?:d[ií]a\s*\d+|sesi[oó]n\s*\d+|lunes|martes|mi[eé]rcoles|jueves|viernes|s[aá]bado)(?:\s+(?:am|pm))?(?:\s*\([^)]*\))?)\s+(?:\d+\s+)?(.+?(?:\d+\s*[x×]\s*(?:\(\d+|\d+)|\d+\s*rondas?\s*[x×]|%\s*1rm|rpe\s*\d).*)$/i
      );
      if (inlineExerciseMatch) {
        const shortDay = inlineExerciseMatch[1].match(/^(d[ií]a\s*\d+|sesi[oó]n\s*\d+|lunes|martes|mi[eé]rcoles|jueves|viernes|s[aá]bado)(?:\s+(?:am|pm))?/i);
        currentDay = shortDay ? shortDay[0].replace(/\s+/g, ' ').trim() : inlineExerciseMatch[1].slice(0, 28);
        currentItemBuffer = inlineExerciseMatch[2].trim();
        flushItem();
        continue;
      }

      let dayTitle = line;
      const openCount = (dayTitle.match(/\(/g) || []).length;
      const closeCount = (dayTitle.match(/\)/g) || []).length;
      if (openCount > closeCount && lines[i + 1] && !/^(opci[oó]n|semana|\d+[.)])/i.test(lines[i + 1])) {
        dayTitle = `${dayTitle} ${lines[i + 1]}`;
        i += 1;
      }
      const shortDayMatch = dayTitle.match(/^(d[ií]a\s*\d+|sesi[oó]n\s*\d+|lunes|martes|mi[eé]rcoles|jueves|viernes|s[aá]bado)(?:\s+(?:am|pm))?/i);
      currentDay = shortDayMatch ? shortDayMatch[0].replace(/\s+/g, ' ') : dayTitle.slice(0, 32);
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
      const WEEKDAY_RANK = [
        [/\blunes\b/i, 1],
        [/\bmartes\b/i, 2],
        [/\bmi[eé]rcoles\b/i, 3],
        [/\bjueves\b/i, 4],
        [/\bviernes\b/i, 5],
        [/\bs[aá]bado\b/i, 6],
        [/\bdomingo\b/i, 7]
      ];
      const getWeekdayRank = (label) => {
        for (const [re, rank] of WEEKDAY_RANK) {
          if (re.test(label)) return rank;
        }
        return 99;
      };
      const sortedDayKeys = Array.from(dayGroups.keys()).sort((a, b) => {
        const ra = getWeekdayRank(a);
        const rb = getWeekdayRank(b);
        if (ra !== rb) return ra - rb;
        return a.localeCompare(b, 'es', { numeric: true, sensitivity: 'base' });
      });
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
