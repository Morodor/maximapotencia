// src/utils/videoVbtEngine.js
// Motor biomecánico portado desde VBT Lab (KinoveaBarbellTracker + VBTAnalyzer + VerticalJumpAnalyzer)
// para análisis de video cuadro a cuadro de Velocidad de Barra (VBT) y Saltos Verticales (Tiempo de Vuelo).

const GRAVITY = 9.81;

/**
 * Filtro adaptativo 1-Euro (Casiez et al., CHI 2012)
 * Elimina ruido de baja amplitud en reposo y mantiene latencia mínima en movimientos rápidos.
 */
class OneEuroAxisFilter {
  constructor(minCutoff = 0.85, beta = 0.16, dCutoff = 1.0) {
    this.minCutoff = minCutoff;
    this.beta = beta;
    this.dCutoff = dCutoff;
    this.xPrev = 0;
    this.dxPrev = 0;
    this.initialized = false;
  }

  reset(value) {
    this.xPrev = value;
    this.dxPrev = 0;
    this.initialized = true;
  }

  alpha(cutoff, dt) {
    const tau = 1.0 / (2.0 * Math.PI * cutoff);
    return 1.0 / (1.0 + tau / dt);
  }

  filter(x, dtSeconds) {
    if (!this.initialized) {
      this.reset(x);
      return x;
    }
    const dt = Math.max(0.004, Math.min(0.2, dtSeconds));
    const dx = (x - this.xPrev) / dt;
    const aD = this.alpha(this.dCutoff, dt);
    const edx = aD * dx + (1.0 - aD) * this.dxPrev;
    const cutoff = this.minCutoff + this.beta * Math.abs(edx);
    const aX = this.alpha(cutoff, dt);
    const xHat = aX * x + (1.0 - aX) * this.xPrev;
    this.xPrev = xHat;
    this.dxPrev = edx;
    return xHat;
  }
}

/**
 * Tracker circular multizona + ZNCC portado de KinoveaBarbellTracker.kt (VBT Lab).
 * Opera sobre ImageData (RGBA) de un <canvas> HTML5.
 */
export class KinoveaPlateTracker {
  constructor() {
    this.numAngles = 16;
    this.cosT = new Float32Array(this.numAngles);
    this.sinT = new Float32Array(this.numAngles);
    for (let i = 0; i < this.numAngles; i++) {
      const a = (2 * Math.PI * i) / this.numAngles;
      this.cosT[i] = Math.cos(a);
      this.sinT[i] = Math.sin(a);
    }

    this.filterX = new OneEuroAxisFilter(0.9, 0.16, 1.0);
    this.filterY = new OneEuroAxisFilter(0.9, 0.18, 1.0);

    this.calibratedRadius = 40;
    this.currentX = 0;
    this.currentY = 0;
    this.velX = 0;
    this.velY = 0;
    this.plateR = 0;
    this.plateG = 0;
    this.plateB = 0;
    this.hubLum = 0;
    this.rimContrastRef = 0;
    this.templateHalf = 10;
    this.template = null;
    this.templateMean = 0;
    this.templateStd = 1;
    this.prevLum = null;
    this.restLum = null;
    this.frameW = 0;
    this.frameH = 0;
    this.isInitialized = false;
  }

  static lumAt(data, width, x, y) {
    const idx = (y * width + x) * 4;
    return 0.299 * data[idx] + 0.587 * data[idx + 1] + 0.114 * data[idx + 2];
  }

  static extractLumBuffer(data, width, height) {
    const n = width * height;
    const lum = new Float32Array(n);
    for (let i = 0, p = 0; i < n; i++, p += 4) {
      lum[i] = 0.299 * data[p] + 0.587 * data[p + 1] + 0.114 * data[p + 2];
    }
    return lum;
  }

  initialize(imageData, cx, cy, radiusPx) {
    const { data, width, height } = imageData;
    this.frameW = width;
    this.frameH = height;
    this.calibratedRadius = Math.max(10, Math.min(radiusPx, Math.min(width, height) * 0.45));
    this.currentX = cx;
    this.currentY = cy;
    this.velX = 0;
    this.velY = 0;
    this.filterX.reset(cx);
    this.filterY.reset(cy);

    const lumBuf = KinoveaPlateTracker.extractLumBuffer(data, width, height);
    this.restLum = lumBuf;
    this.prevLum = lumBuf;

    // 1. Firma cromática del anillo del disco (0.52R y 0.76R)
    let sumR = 0;
    let sumG = 0;
    let sumB = 0;
    let count = 0;
    const rings = [0.52, 0.76];
    for (const f of rings) {
      for (let i = 0; i < this.numAngles; i++) {
        const sx = Math.round(cx + this.cosT[i] * this.calibratedRadius * f);
        const sy = Math.round(cy + this.sinT[i] * this.calibratedRadius * f);
        if (sx >= 0 && sx < width && sy >= 0 && sy < height) {
          const idx = (sy * width + sx) * 4;
          sumR += data[idx];
          sumG += data[idx + 1];
          sumB += data[idx + 2];
          count++;
        }
      }
    }
    if (count > 0) {
      this.plateR = sumR / count;
      this.plateG = sumG / count;
      this.plateB = sumB / count;
    }

    // 2. Plantilla ZNCC del buje central (~0.30R, máx 12px half-size)
    this.templateHalf = Math.max(6, Math.min(12, Math.round(this.calibratedRadius * 0.3)));
    const side = this.templateHalf * 2 + 1;
    this.template = new Float32Array(side * side);
    let tSum = 0;
    let k = 0;
    const icx = Math.round(cx);
    const icy = Math.round(cy);

    for (let dy = -this.templateHalf; dy <= this.templateHalf; dy++) {
      const py = Math.max(0, Math.min(height - 1, icy + dy));
      for (let dx = -this.templateHalf; dx <= this.templateHalf; dx++) {
        const px = Math.max(0, Math.min(width - 1, icx + dx));
        const l = lumBuf[py * width + px];
        this.template[k++] = l;
        tSum += l;
      }
    }
    this.templateMean = tSum / this.template.length;
    this.hubLum = this.templateMean;
    let varSum = 0;
    for (let i = 0; i < this.template.length; i++) {
      const d = this.template[i] - this.templateMean;
      varSum += d * d;
    }
    this.templateStd = Math.sqrt(varSum / this.template.length) || 1;
    this.isInitialized = true;
  }

  scoreCandidate(data, lumBuf, width, height, cx, cy, predX, predY, isMoving) {
    const r = this.calibratedRadius;

    // A) Similitud cromática del anillo (0.52R y 0.78R) con guardia de 4 cuadrantes
    let colorErr = 0;
    let colorCount = 0;
    let rimInSum = 0;
    let rimOutSum = 0;
    let rimCount = 0;
    let motionSum = 0;
    let motionCount = 0;

    for (let i = 0; i < this.numAngles; i += 2) {
      const ct = this.cosT[i];
      const st = this.sinT[i];

      // Anillo interior (0.55R) y exterior (0.80R)
      const x1 = Math.round(cx + ct * r * 0.55);
      const y1 = Math.round(cy + st * r * 0.55);
      const x2 = Math.round(cx + ct * r * 0.80);
      const y2 = Math.round(cy + st * r * 0.80);
      if (x2 < 0 || x2 >= width || y2 < 0 || y2 >= height) return -1e9;

      for (const [sx, sy] of [[x1, y1], [x2, y2]]) {
        if (sx < 0 || sx >= width || sy < 0 || sy >= height) return -1e9;
        const idx = (sy * width + sx) * 4;
        const dr = data[idx] - this.plateR;
        const dg = data[idx + 1] - this.plateG;
        const db = data[idx + 2] - this.plateB;
        colorErr += Math.sqrt(dr * dr + dg * dg + db * db);
        colorCount++;

        if (this.restLum && this.prevLum) {
          const pIdx = sy * width + sx;
          const diffRest = Math.abs(lumBuf[pIdx] - this.restLum[pIdx]);
          const diffPrev = Math.abs(lumBuf[pIdx] - this.prevLum[pIdx]);
          motionSum += Math.max(diffRest * 0.65, diffPrev);
          motionCount++;
        }
      }

      // Contraste perimétrico del borde exterior (0.84R vs 1.15R)
      const xOut = Math.round(cx + ct * r * 1.15);
      const yOut = Math.round(cy + st * r * 1.15);
      if (xOut >= 0 && xOut < width && yOut >= 0 && yOut < height) {
        rimInSum += lumBuf[y2 * width + x2];
        rimOutSum += lumBuf[yOut * width + xOut];
        rimCount++;
      }
    }
    const colorScore = 1.0 - (colorErr / (colorCount * 170.0));
    const rimDiff = rimCount > 0 ? Math.abs(rimOutSum - rimInSum) / (rimCount * 90.0) : 0;
    const rimScore = Math.min(1.0, rimDiff);
    const motionScore = motionCount > 0 ? Math.min(1.0, (motionSum / motionCount) / 38.0) : 0;

    // B) Simetría radial (0.72R)
    let symDiff = 0;
    let symCount = 0;
    for (let i = 0; i < this.numAngles / 2; i += 2) {
      const dx = Math.round(this.cosT[i] * r * 0.72);
      const dy = Math.round(this.sinT[i] * r * 0.72);
      const x1 = cx + dx;
      const y1 = cy + dy;
      const x2 = cx - dx;
      const y2 = cy - dy;
      if (x1 >= 0 && x1 < width && y1 >= 0 && y1 < height && x2 >= 0 && x2 < width && y2 >= 0 && y2 < height) {
        symDiff += Math.abs(lumBuf[y1 * width + x1] - lumBuf[y2 * width + x2]);
        symCount++;
      }
    }
    const symScore = symCount > 0 ? 1.0 - (symDiff / (symCount * 110.0)) : 0;

    // C) ZNCC del buje central (submuestreado paso 2)
    let zncc = 0;
    if (this.template) {
      const h = this.templateHalf;
      const side = h * 2 + 1;
      let patchSum = 0;
      let patchSq = 0;
      let cross = 0;
      let n = 0;
      for (let dy = -h; dy <= h; dy += 2) {
        const py = cy + dy;
        if (py < 0 || py >= height) continue;
        const rowOff = (dy + h) * side;
        for (let dx = -h; dx <= h; dx += 2) {
          const px = cx + dx;
          if (px < 0 || px >= width) continue;
          const p = lumBuf[py * width + px];
          const t = this.template[rowOff + (dx + h)] - this.templateMean;
          patchSum += p;
          patchSq += p * p;
          cross += p * t;
          n++;
        }
      }
      if (n > 4) {
        const pMean = patchSum / n;
        const pVar = Math.max(1e-3, patchSq / n - pMean * pMean);
        zncc = (cross / n) / (Math.sqrt(pVar) * this.templateStd);
      }
    }

    // D) Penalización por desvío lateral excesivo (un levantamiento es predominantemente vertical)
    const dxPred = Math.abs(cx - predX) / Math.max(12, r);
    const lateralPenalty = dxPred * 0.14;

    // Cuando la barra está en movimiento, priorizar zonas con cambio real vs fondo estático (evita pegarse a racks oscuros)
    const motionWeight = isMoving ? 0.24 : 0.08;
    return 0.34 * colorScore + 0.26 * zncc + 0.16 * rimScore + 0.12 * symScore + motionWeight * motionScore - lateralPenalty;
  }

  trackFrame(imageData, dtSeconds) {
    if (!this.isInitialized) return null;
    const { data, width, height } = imageData;
    const dt = Math.max(0.004, Math.min(0.15, dtSeconds || 1 / 30));
    const lumBuf = KinoveaPlateTracker.extractLumBuffer(data, width, height);

    const speedPx = Math.hypot(this.velX, this.velY);
    const isMoving = speedPx > this.calibratedRadius * 0.6;

    // Predicción lineal con inercia vertical (clave para tirones explosivos de Arranque/Cargada)
    const predX = Math.max(4, Math.min(width - 5, this.currentX + this.velX * dt * 0.55));
    const predY = Math.max(4, Math.min(height - 5, this.currentY + this.velY * dt * 0.85));

    // Ventana de búsqueda: estrecha en X (evita saltar a muebles laterales) y amplia en Y (sigue tirones rápidos)
    const searchRx = Math.max(16, Math.round(this.calibratedRadius * 0.55));
    const searchRyUp = Math.max(44, Math.round(this.calibratedRadius * 2.2));
    const searchRyDown = Math.max(36, Math.round(this.calibratedRadius * 1.5));

    let bestScore = -1e9;
    let bestX = Math.round(predX);
    let bestY = Math.round(predY);

    const minX = Math.max(4, Math.round(predX - searchRx));
    const maxX = Math.min(width - 5, Math.round(predX + searchRx));
    const minY = Math.max(4, Math.round(predY - searchRyUp));
    const maxY = Math.min(height - 5, Math.round(predY + searchRyDown));

    for (let y = minY; y <= maxY; y += 3) {
      for (let x = minX; x <= maxX; x += 3) {
        const s = this.scoreCandidate(data, lumBuf, width, height, x, y, predX, predY, isMoving);
        if (s > bestScore) {
          bestScore = s;
          bestX = x;
          bestY = y;
        }
      }
    }

    // Refinamiento fino (paso 1 px) alrededor del ganador
    let fineBestScore = bestScore;
    let fineX = bestX;
    let fineY = bestY;
    for (let y = Math.max(4, bestY - 3); y <= Math.min(height - 5, bestY + 3); y++) {
      for (let x = Math.max(4, bestX - 3); x <= Math.min(width - 5, bestX + 3); x++) {
        const s = this.scoreCandidate(data, lumBuf, width, height, x, y, predX, predY, isMoving);
        if (s > fineBestScore) {
          fineBestScore = s;
          fineX = x;
          fineY = y;
        }
      }
    }

    this.prevLum = lumBuf;

    // Filtro 1-Euro para suavizado sin latencia
    const filtX = this.filterX.filter(fineX, dt);
    const filtY = this.filterY.filter(fineY, dt);

    this.velX = (filtX - this.currentX) / dt;
    this.velY = (filtY - this.currentY) / dt;
    this.currentX = filtX;
    this.currentY = filtY;

    return {
      x: filtX,
      y: filtY,
      confidence: Math.max(0, Math.min(1, (fineBestScore + 0.5) / 1.5))
    };
  }
}

/**
 * Clasifica un ejercicio como DLP (Olímpico -> Velocidad Pico) o Ley de Hill (Fuerza -> Velocidad Media)
 * y estima %1RM usando las ecuaciones de VBTAnalyzer.kt (VBT Lab).
 */
export function getExerciseVbtModel(exerciseName = '') {
  const n = String(exerciseName || '').toLowerCase();
  const isDlp =
    /arranque|snatch|cargada|clean|envi[oó]n|jerk|tir[oó]n|pull|push\s*press|kettlebell|bal[oó]n|lanzamiento/.test(n);

  if (/power\s*snatch|arranque\s+de\s+potencia/.test(n)) {
    return { family: 'DLP', usesPeak: true, mvt: 1.85, calcPct: (pv) => clamp(159.2 - 32.0 * pv, 35, 100) };
  }
  if (/arranque|snatch/.test(n)) {
    return { family: 'DLP', usesPeak: true, mvt: 1.65, calcPct: (pv) => clamp(152.8 - 32.0 * pv, 35, 100) };
  }
  if (/power\s*clean|cargada\s+de\s+potencia/.test(n)) {
    return { family: 'DLP', usesPeak: true, mvt: 1.70, calcPct: (pv) => clamp(156.1 - 33.0 * pv, 35, 100) };
  }
  if (/cargada|clean|envi[oó]n|jerk/.test(n)) {
    return { family: 'DLP', usesPeak: true, mvt: 1.45, calcPct: (pv) => clamp(149.3 - 34.0 * pv, 35, 100) };
  }
  if (isDlp) {
    return { family: 'DLP', usesPeak: true, mvt: 1.50, calcPct: (pv) => clamp(151.0 - 34.0 * pv, 35, 100) };
  }
  if (/banca|bench/.test(n)) {
    return { family: 'HILL', usesPeak: false, mvt: 0.17, calcPct: (_, mv) => clamp(-84.07 * mv + 114.3, 35, 100) };
  }
  if (/peso\s*muerto|deadlift/.test(n)) {
    return { family: 'HILL', usesPeak: false, mvt: 0.15, calcPct: (_, mv) => clamp(-56.34 * mv + 108.5, 35, 100) };
  }
  if (/hip\s*thrust/.test(n)) {
    return { family: 'HILL', usesPeak: false, mvt: 0.24, calcPct: (_, mv) => clamp(-62.5 * mv + 115.0, 35, 100) };
  }
  if (/militar|overhead\s*press|hombro/.test(n)) {
    return { family: 'HILL', usesPeak: false, mvt: 0.20, calcPct: (_, mv) => clamp(-74.0 * mv + 114.8, 35, 100) };
  }
  // Sentadilla y fuerza general (Hill)
  return { family: 'HILL', usesPeak: false, mvt: 0.30, calcPct: (_, mv) => clamp(-62.5 * mv + 118.8, 35, 100) };
}

function clamp(v, min, max) {
  return Math.max(min, Math.min(max, v));
}

/**
 * Analiza una trayectoria completa [{ x, y, t }] (t en segundos reales, corregidos por slowMo)
 * usando la calibración `metersPerPixel` y detecta cada repetición concéntrica ascendente.
 */
export function analyzeBarbellTrajectory(points, metersPerPixel, exerciseName = '') {
  if (!Array.isArray(points) || points.length < 5 || !metersPerPixel || metersPerPixel <= 0) {
    return { reps: [], summary: null, samples: [] };
  }

  // Suavizado ligero de ventana 3 puntos sobre Y para derivada limpia
  const smoothY = points.map((p, i) => {
    if (i === 0 || i === points.length - 1) return p.y;
    return (points[i - 1].y + 2 * p.y + points[i + 1].y) / 4;
  });

  // Velocidad vertical (m/s, positiva hacia arriba porque Y crece hacia abajo en canvas)
  const samples = points.map((p, i) => {
    let vy = 0;
    if (i > 0) {
      const dt = p.t - points[i - 1].t;
      if (dt > 0.002) {
        vy = ((smoothY[i - 1] - smoothY[i]) * metersPerPixel) / dt;
      }
    }
    return {
      x: p.x,
      y: smoothY[i],
      t: p.t,
      vy: Math.max(-5, Math.min(5, vy))
    };
  });

  // Segmentar fases concéntricas ascendentes (vy > 0.08 m/s sostenido con desplazamiento >= 18 cm)
  const reps = [];
  let inConcentric = false;
  let startIdx = 0;
  let negStreak = 0;

  const finalizeSegment = (sIdx, eIdx) => {
    if (eIdx <= sIdx + 2) return;
    const seg = samples.slice(sIdx, eIdx + 1);
    const startY = seg[0].y;
    let minY = startY;
    let apexIdx = 0;
    seg.forEach((pt, idx) => {
      if (pt.y < minY) {
        minY = pt.y;
        apexIdx = idx;
      }
    });
    const romMeters = (startY - minY) * metersPerPixel;
    if (romMeters < 0.18) return; // descartar micro-ajustes < 18 cm

    const ascent = seg.slice(0, Math.max(2, apexIdx + 1));
    const duration = ascent[ascent.length - 1].t - ascent[0].t;
    if (duration < 0.12) return;

    const meanVelocity = romMeters / duration;
    let peakVelocity = meanVelocity;
    let peakRelIdx = 0;
    ascent.forEach((a, idx) => {
      if (a.vy > peakVelocity) {
        peakVelocity = a.vy;
        peakRelIdx = idx;
      }
    });
    if (meanVelocity < 0.08 || peakVelocity > 4.2) return;

    const absApexIdx = sIdx + apexIdx;
    // Detectar recepción / estabilización tras el ápice (hasta 0.75s después del punto más alto)
    let absCatchIdx = absApexIdx;
    const apexTime = samples[absApexIdx]?.t ?? ascent[ascent.length - 1].t;
    let maxCatchY = samples[absApexIdx]?.y ?? minY;
    for (let k = absApexIdx + 1; k < samples.length; k++) {
      const dtAfter = samples[k].t - apexTime;
      if (dtAfter > 0.75) break;
      // En halterofilia (recepción) la barra cae tras el ápice y se frena en el punto más bajo de la recepción
      if (samples[k].y >= maxCatchY) {
        maxCatchY = samples[k].y;
        absCatchIdx = k;
      } else if (dtAfter > 0.15 && samples[k].vy > 0.15) {
        // Ya comenzó a subir desde la recepción (recuperación de la sentadilla)
        break;
      }
    }

    reps.push({
      repNumber: reps.length + 1,
      meanVelocity: Math.round(meanVelocity * 100) / 100,
      peakVelocity: Math.round(peakVelocity * 100) / 100,
      romCm: Math.round(romMeters * 100),
      durationSec: Math.round(duration * 100) / 100,
      startTime: ascent[0].t,
      endTime: ascent[ascent.length - 1].t,
      startIdx: sIdx,
      peakIdx: sIdx + peakRelIdx,
      apexIdx: absApexIdx,
      catchIdx: absCatchIdx
    });
  };

  for (let i = 1; i < samples.length; i++) {
    const vy = samples[i].vy;
    if (!inConcentric) {
      if (vy > 0.12) {
        inConcentric = true;
        startIdx = Math.max(0, i - 1);
        negStreak = 0;
      }
    } else {
      if (vy < 0.03) {
        negStreak++;
        if (negStreak >= 3) {
          finalizeSegment(startIdx, i - negStreak);
          inConcentric = false;
          negStreak = 0;
        }
      } else {
        negStreak = 0;
      }
    }
  }
  if (inConcentric) {
    finalizeSegment(startIdx, samples.length - 1);
  }

  // Fallback si no segmentó pero hubo desplazamiento claro (1 sola rep continua)
  if (reps.length === 0) {
    let maxYIdx = 0;
    let minYIdx = 0;
    samples.forEach((s, i) => {
      if (s.y > samples[maxYIdx].y) maxYIdx = i;
      if (s.y < samples[minYIdx].y) minYIdx = i;
    });
    if (minYIdx > maxYIdx) {
      finalizeSegment(maxYIdx, minYIdx);
    }
  }

  const model = getExerciseVbtModel(exerciseName);
  const bestPrimary = reps.length > 0
    ? Math.max(...reps.map(r => (model.usesPeak ? r.peakVelocity : r.meanVelocity)))
    : 0;

  const enrichedReps = reps.map(r => {
    const primary = model.usesPeak ? r.peakVelocity : r.meanVelocity;
    const lossPct = bestPrimary > 0 ? Math.max(0, Math.round(((bestPrimary - primary) / bestPrimary) * 1000) / 10) : 0;
    const estPct1RM = Math.round(model.calcPct(r.peakVelocity, r.meanVelocity));
    return { ...r, velocityLossPct: lossPct, estPct1RM };
  });

  const bestMean = enrichedReps.length > 0 ? Math.max(...enrichedReps.map(r => r.meanVelocity)) : 0;
  const bestPeak = enrichedReps.length > 0 ? Math.max(...enrichedReps.map(r => r.peakVelocity)) : 0;
  const avgMean = enrichedReps.length > 0
    ? Math.round((enrichedReps.reduce((s, r) => s + r.meanVelocity, 0) / enrichedReps.length) * 100) / 100
    : 0;
  const avgRomCm = enrichedReps.length > 0
    ? Math.round(enrichedReps.reduce((s, r) => s + r.romCm, 0) / enrichedReps.length)
    : 0;
  const lastLossPct = enrichedReps.length > 1 ? enrichedReps[enrichedReps.length - 1].velocityLossPct : 0;
  const primaryVelocity = model.usesPeak ? bestPeak : bestMean;
  const estPct1RM = primaryVelocity > 0 ? Math.round(model.calcPct(bestPeak, bestMean)) : null;

  // Mejor repetición para extraer los 3 cuadros clave (Inicio, Velocidad Peak, Recepción)
  const bestRep = enrichedReps.length > 0
    ? enrichedReps.reduce((best, r) => {
        const bestVal = model.usesPeak ? best.peakVelocity : best.meanVelocity;
        const curVal = model.usesPeak ? r.peakVelocity : r.meanVelocity;
        return curVal > bestVal ? r : best;
      }, enrichedReps[0])
    : null;

  return {
    reps: enrichedReps,
    samples,
    model,
    summary: enrichedReps.length > 0
      ? {
          repCount: enrichedReps.length,
          primaryVelocity,
          primaryLabel: model.usesPeak ? 'Velocidad Pico (VP)' : 'Velocidad Media (VMP)',
          bestMean,
          avgMean,
          bestPeak,
          avgRomCm,
          velocityLossPct: lastLossPct,
          estPct1RM,
          keyframeIndices: bestRep
            ? {
                startIdx: bestRep.startIdx,
                peakIdx: bestRep.peakIdx,
                catchIdx: bestRep.catchIdx
              }
            : null
        }
      : null
  };
}

const round2 = (n) => Math.round((Number(n) || 0) * 100) / 100;

/**
 * Detecta si un ejercicio o registro corresponde a un salto vertical medible por biomecánica de vuelo.
 */
export function isVerticalJumpRecord(recordOrName) {
  if (!recordOrName) return false;
  if (typeof recordOrName === 'object') {
    if (recordOrName.recordType === 'jump' && !/longitudinal|broad/i.test(recordOrName.exercise || '')) {
      return Boolean(Number(recordOrName.jumpHeightCm || recordOrName.distance) > 0);
    }
    const name = String(recordOrName.exercise || '');
    const cat = String(recordOrName.category || '');
    const h = Number(recordOrName.jumpHeightCm || recordOrName.distance || 0);
    if (h <= 0 || h > 160) return false;
    if (/longitudinal|broad|alcance|reach/i.test(name)) return false;
    return /salto|jump|cmj|sj|abalakov|drop jump|contramovimiento|remache|bloqueo/i.test(`${name} ${cat}`);
  }
  const s = String(recordOrName);
  if (/longitudinal|broad|alcance|reach/i.test(s)) return false;
  return /salto|jump|cmj|sj|abalakov|drop jump|contramovimiento|remache|bloqueo/i.test(s);
}

/**
 * Calcula el perfil biomecánico completo de un salto vertical (Samozino et al., 2008 + Sayers, 1999):
 * Altura, Tiempo de vuelo, Fuerza (N y N/kg), Potencia media (W y W/kg), Potencia pico Sayers,
 * Velocidad media, Velocidad de despegue, Impulso (kg·m/s) y RSI (si hay tiempo de contacto).
 * Acepta flightTimeMs (desde video) o heightCm (desde registro manual o historial).
 */
export function computeJumpBiomechanics({
  heightCm = null,
  flightTimeMs = null,
  bodyWeightKg = 75,
  heightBodyCm = null,
  pushOffCm = null,
  contactTimeMs = null
} = {}) {
  const bw = Number(bodyWeightKg) > 0 ? Number(bodyWeightKg) : 75;

  let flightSec = Number(flightTimeMs) > 0 ? Number(flightTimeMs) / 1000 : 0;
  let hMeters = Number(heightCm) > 0 ? Number(heightCm) / 100 : 0;

  if (flightSec > 0) {
    const tApex = flightSec / 2.0;
    hMeters = 0.5 * GRAVITY * tApex * tApex;
  } else if (hMeters > 0) {
    flightSec = Math.sqrt((8 * hMeters) / GRAVITY);
  } else {
    return null;
  }

  const finalHeightCm = Math.round(hMeters * 1000) / 10;
  const finalFlightMs = Math.round(flightSec * 1000);

  // Cinemática de despegue
  const takeoffVelocity = (GRAVITY * flightSec) / 2.0; // m/s
  const meanVelocity = takeoffVelocity / 2.0; // m/s
  const impulse = bw * takeoffVelocity; // kg·m/s (N·s)

  // Distancia de empuje h_po (Samozino et al., 2008)
  const hPo = Number(pushOffCm) > 0
    ? Number(pushOffCm) / 100
    : (Number(heightBodyCm) > 100
        ? Math.max(0.22, Math.min(0.45, Number(heightBodyCm) * 0.0017))
        : 0.29);

  // Fuerza y Potencia media (Samozino)
  const meanForceN = bw * GRAVITY * (hMeters / hPo + 1);
  const relativeForceNkg = meanForceN / bw;
  const meanPowerWatts = meanForceN * meanVelocity;
  const relativePowerWkg = meanPowerWatts / bw;

  // Potencia pico estimada (Sayers et al., 1999)
  const peakPowerWatts = Math.max(0, Math.round(60.7 * finalHeightCm + 45.3 * bw - 2055));
  const relativePower = Math.round((peakPowerWatts / bw) * 10) / 10;

  // RSI si existe tiempo de contacto válido
  let finalContactMs = null;
  let rsi = null;
  if (Number(contactTimeMs) >= 80 && Number(contactTimeMs) <= 700) {
    finalContactMs = Math.round(Number(contactTimeMs));
    rsi = round2(hMeters / (finalContactMs / 1000));
  }

  return {
    heightCm: finalHeightCm,
    heightMeters: hMeters,
    flightTimeMs: finalFlightMs,
    flightTimeSec: Math.round(flightSec * 1000) / 1000,
    meanForceN: round2(meanForceN),
    relativeForceNkg: round2(relativeForceNkg),
    meanPowerWatts: round2(meanPowerWatts),
    relativePowerWkg: round2(relativePowerWkg),
    meanVelocity: round2(meanVelocity),
    takeoffVelocity: round2(takeoffVelocity),
    impulse: round2(impulse),
    peakPowerWatts,
    relativePower,
    bodyWeightKg: bw,
    contactTimeMs: finalContactMs,
    rsi
  };
}

/**
 * Calcula métricas biomecánicas de salto vertical desde timestamps de video (en segundos)
 * portado de VerticalJumpAnalyzer.kt (VBT Lab) + perfil completo Samozino (My Jump 3).
 */
export function calculateVideoJumpMetrics({
  takeoffSec,
  landingSec,
  contactStartSec = null,
  slowMoFactor = 1,
  bodyWeightKg = 75,
  heightBodyCm = null,
  pushOffCm = null,
  jumpType = 'CMJ'
}) {
  if (takeoffSec == null || landingSec == null || landingSec <= takeoffSec) {
    return null;
  }
  const safeSlowMo = Math.max(0.25, Math.min(16, Number(slowMoFactor) || 1));
  const flightTimeSec = (landingSec - takeoffSec) / safeSlowMo;
  if (flightTimeSec < 0.08 || flightTimeSec > 1.35) {
    return { error: 'Tiempo de vuelo fuera de rango fisiológico (80 ms – 1350 ms). Revisa los cuadros o el factor Slow-Mo.' };
  }

  let contactTimeMs = null;
  if (jumpType === 'DROP_JUMP' && contactStartSec != null && takeoffSec > contactStartSec) {
    const contactSec = (takeoffSec - contactStartSec) / safeSlowMo;
    if (contactSec >= 0.08 && contactSec <= 0.7) {
      contactTimeMs = Math.round(contactSec * 1000);
    }
  }

  const bio = computeJumpBiomechanics({
    flightTimeMs: flightTimeSec * 1000,
    bodyWeightKg,
    heightBodyCm,
    pushOffCm,
    contactTimeMs
  });

  return {
    jumpType,
    ...bio
  };
}
