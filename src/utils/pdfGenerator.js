// src/utils/pdfGenerator.js
import { jsPDF } from 'jspdf';
import html2canvas from 'html2canvas';
import { Capacitor } from '@capacitor/core';
import { ApkInstaller } from './updateManager';
import { openWhatsApp } from './whatsappFormatter';

const getPalette = (theme = 'light') => {
  const isDark = theme === 'dark';
  return isDark
    ? {
        isDark: true,
        pageBg: [11, 15, 25],
        cardBg: [18, 25, 40],
        cardAltBg: [24, 33, 52],
        border: [45, 58, 82],
        text: [248, 250, 252],
        muted: [148, 163, 184],
        subtle: [100, 116, 139],
        accent: [220, 38, 38],
        accentSoft: [55, 20, 28],
        accentText: [248, 113, 113],
        amber: [245, 158, 11],
        emerald: [16, 185, 129],
        sky: [56, 189, 248],
        grid: [51, 65, 85]
      }
    : {
        isDark: false,
        pageBg: [255, 255, 255],
        cardBg: [248, 250, 252],
        cardAltBg: [241, 245, 249],
        border: [203, 213, 225],
        text: [15, 23, 42],
        muted: [71, 85, 105],
        subtle: [100, 116, 139],
        accent: [220, 38, 38],
        accentSoft: [254, 226, 226],
        accentText: [185, 28, 28],
        amber: [217, 119, 6],
        emerald: [5, 150, 105],
        sky: [2, 132, 199],
        grid: [203, 213, 225]
      };
};

const hexToRgb = (hex, fallback = [220, 38, 38]) => {
  if (!hex || typeof hex !== 'string') return fallback;
  const clean = hex.replace('#', '').trim();
  if (clean.length === 3) {
    return [
      parseInt(clean[0] + clean[0], 16) || fallback[0],
      parseInt(clean[1] + clean[1], 16) || fallback[1],
      parseInt(clean[2] + clean[2], 16) || fallback[2]
    ];
  }
  if (clean.length === 6) {
    return [
      parseInt(clean.slice(0, 2), 16) || fallback[0],
      parseInt(clean.slice(2, 4), 16) || fallback[1],
      parseInt(clean.slice(4, 6), 16) || fallback[2]
    ];
  }
  return fallback;
};

const pdfText = (str) => {
  if (str === null || str === undefined) return '';
  return String(str)
    .replace(/[\u{1F000}-\u{1FFFF}]/gu, '')
    .replace(/[^\x20-\x7E\xA0-\xFF]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
};

const loadImageAsJpegDataUrl = (src) => {
  return new Promise((resolve) => {
    if (!src) {
      resolve(null);
      return;
    }
    const img = new Image();
    img.crossOrigin = 'anonymous';
    const timeoutId = setTimeout(() => resolve(null), 3500);

    img.onload = () => {
      clearTimeout(timeoutId);
      try {
        const size = 240;
        const canvas = document.createElement('canvas');
        canvas.width = size;
        canvas.height = size;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(null);
          return;
        }
        const minSide = Math.min(img.width, img.height);
        const sx = Math.max(0, (img.width - minSide) / 2);
        const sy = Math.max(0, (img.height - minSide) / 2);
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, size, size);
        ctx.drawImage(img, sx, sy, minSide, minSide, 0, 0, size, size);
        resolve(canvas.toDataURL('image/jpeg', 0.85));
      } catch {
        resolve(null);
      }
    };
    img.onerror = () => {
      clearTimeout(timeoutId);
      resolve(null);
    };
    img.src = src;
  });
};

const paintPageBackground = (doc, pal) => {
  doc.setFillColor(...pal.pageBg);
  doc.rect(0, 0, 210, 297, 'F');
};

const ensureSpace = (doc, currentY, neededMm, pal, marginTop = 15) => {
  if (currentY + neededMm > 278) {
    doc.addPage();
    paintPageBackground(doc, pal);
    return marginTop;
  }
  return currentY;
};

/**
 * Dibuja el Radar 8D Octagonal Vectorial Nativo en jsPDF
 */
const drawVectorRadar8D = (doc, cx, cy, radius, radarData = {}, pal, comparisonData = null) => {
  const defaultAxes = [
    { label: 'Sent. Post.', raw: 'N/R', score: 20 },
    { label: 'Sent. Ant.', raw: 'N/R', score: 20 },
    { label: 'Empuje Sup.', raw: 'N/R', score: 20 },
    { label: 'Clean DLP', raw: 'N/R', score: 20 },
    { label: 'Snatch DLP', raw: 'N/R', score: 20 },
    { label: 'CMJ Prom.', raw: 'N/R', score: 20 },
    { label: 'F. Relativa', raw: 'N/R', score: 20 },
    { label: 'VBT P/M', raw: 'N/R', score: 20 }
  ];

  const axes = Array.isArray(radarData?.axes) && radarData.axes.length > 0 ? radarData.axes : defaultAxes;
  const totalAxes = axes.length;
  const levels = [0.2, 0.4, 0.6, 0.8, 1.0];
  const hasComp = Boolean(comparisonData && Array.isArray(comparisonData.axes) && comparisonData.axes.length === totalAxes);

  const getPt = (idx, ratio) => {
    const angle = ((Math.PI * 2) / totalAxes) * idx - Math.PI / 2;
    const r = radius * ratio;
    return {
      x: cx + r * Math.cos(angle),
      y: cy + r * Math.sin(angle)
    };
  };

  levels.forEach((lvl, lvlIdx) => {
    doc.setDrawColor(...pal.grid);
    doc.setLineWidth(lvlIdx === levels.length - 1 ? 0.4 : 0.2);
    const pts = axes.map((_, i) => getPt(i, lvl));
    for (let i = 0; i < pts.length; i++) {
      const next = pts[(i + 1) % pts.length];
      doc.line(pts[i].x, pts[i].y, next.x, next.y);
    }
  });

  doc.setDrawColor(...pal.grid);
  doc.setLineWidth(0.2);
  axes.forEach((_, i) => {
    const outer = getPt(i, 1.0);
    doc.line(cx, cy, outer.x, outer.y);
  });

  // Polígono Comparativo ("Antes" - punteado)
  if (hasComp) {
    const compPts = comparisonData.axes.map((a, i) => {
      const ratio = Math.max(0.12, Math.min(1.0, (a.score || 18) / 100));
      return getPt(i, ratio);
    });
    doc.setDrawColor(...pal.muted);
    doc.setLineWidth(0.45);
    if (doc.setLineDashPattern) doc.setLineDashPattern([1.3, 1.0], 0);
    for (let i = 0; i < compPts.length; i++) {
      const next = compPts[(i + 1) % compPts.length];
      doc.line(compPts[i].x, compPts[i].y, next.x, next.y);
    }
    if (doc.setLineDashPattern) doc.setLineDashPattern([], 0);
  }

  const dataPts = axes.map((a, i) => {
    const ratio = Math.max(0.12, Math.min(1.0, (a.score || 20) / 100));
    return getPt(i, ratio);
  });

  if (doc.setGState && doc.GState) {
    doc.setGState(new doc.GState({ opacity: pal.isDark ? 0.4 : 0.25 }));
  }
  doc.setFillColor(...pal.accent);
  const deltas = [];
  for (let i = 1; i < dataPts.length; i++) {
    deltas.push([dataPts[i].x - dataPts[i - 1].x, dataPts[i].y - dataPts[i - 1].y]);
  }
  deltas.push([dataPts[0].x - dataPts[dataPts.length - 1].x, dataPts[0].y - dataPts[dataPts.length - 1].y]);
  doc.lines(deltas, dataPts[0].x, dataPts[0].y, [1, 1], 'F', true);

  if (doc.setGState && doc.GState) {
    doc.setGState(new doc.GState({ opacity: 1 }));
  }

  doc.setDrawColor(...pal.accent);
  doc.setLineWidth(0.75);
  for (let i = 0; i < dataPts.length; i++) {
    const next = dataPts[(i + 1) % dataPts.length];
    doc.line(dataPts[i].x, dataPts[i].y, next.x, next.y);
  }

  dataPts.forEach((p) => {
    doc.setFillColor(...pal.accent);
    doc.setDrawColor(...pal.pageBg);
    doc.setLineWidth(0.35);
    doc.circle(p.x, p.y, 1.15, 'FD');
  });

  axes.forEach((axis, i) => {
    const labelPt = getPt(i, 1.28);
    let align = 'center';
    if (labelPt.x < cx - 5) align = 'right';
    if (labelPt.x > cx + 5) align = 'left';

    const yOffset = labelPt.y < cy - radius * 0.8 ? -1.8 : (labelPt.y > cy + radius * 0.7 ? 2.2 : 0);
    const titleStr = pdfText(axis.shortLabel || axis.label);

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(6.6);
    doc.setTextColor(...pal.text);
    doc.text(titleStr, labelPt.x, labelPt.y + yOffset, { align });

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(5.9);
    doc.setTextColor(...pal.muted);
    doc.text(pdfText(`${axis.raw} (${axis.score}p)`), labelPt.x, labelPt.y + yOffset + 2.9, { align });
  });

  if (hasComp) {
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(5.8);
    doc.setTextColor(...pal.muted);
    const deltaTxt = typeof comparisonData.scoreDelta === 'number' && comparisonData.scoreDelta !== 0
      ? ` (${comparisonData.scoreDelta > 0 ? `+${comparisonData.scoreDelta}` : comparisonData.scoreDelta} pts)`
      : '';
    doc.text(
      pdfText(`Solido: Actual  |  Punteado: ${comparisonData.label}${deltaTxt}`),
      cx,
      cy + radius + 18,
      { align: 'center' }
    );
  }
};

/**
 * Genera el Informe Oficial A4 Vectorial 7D de un Atleta
 */
export const generateAthletePdfReport = async ({
  athlete,
  athleteGroups = [],
  currentCoach = null,
  gymName = 'Máxima Potencia Club',
  perf = {},
  comparisonData = null,
  coachNotes = '',
  theme = 'light',
  returnDoc = false
}) => {
  if (!athlete) {
    throw new Error('No se proporcionó un atleta válido para generar el PDF.');
  }

  const pal = getPalette(theme);
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4', compress: true });
  paintPageBackground(doc, pal);

  const margin = 13;
  const contentWidth = 210 - margin * 2;
  let y = 13;

  // 1. HEADER OFICIAL
  doc.setFillColor(...pal.accent);
  doc.roundedRect(margin, y, 12.5, 12.5, 2.8, 2.8, 'F');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11.5);
  doc.setTextColor(255, 255, 255);
  doc.text('MP', margin + 6.25, y + 8, { align: 'center' });

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(14.5);
  doc.setTextColor(...pal.text);
  doc.text('MAXIMA POTENCIA', margin + 16.5, y + 5.5);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(7.5);
  doc.setTextColor(...pal.accentText);
  doc.text(pdfText(`INFORME OFICIAL 8D & VBT  |  ${gymName}`), margin + 16.5, y + 10.2);

  const docCode = `DOC #MP-${(athlete.id || '001').slice(0, 6).toUpperCase()}`;
  const formattedDate = new Date().toLocaleDateString('es-ES', { day: '2-digit', month: 'short', year: 'numeric' });
  const coachName = pdfText(currentCoach?.name || 'Bayron Quezada');

  doc.setFillColor(...pal.accentSoft);
  doc.setDrawColor(...pal.accent);
  doc.setLineWidth(0.25);
  doc.roundedRect(210 - margin - 34, y, 34, 5.2, 1.8, 1.8, 'FD');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(6.8);
  doc.setTextColor(...pal.accentText);
  doc.text(docCode, 210 - margin - 17, y + 3.6, { align: 'center' });

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.2);
  doc.setTextColor(...pal.muted);
  doc.text(pdfText(`Fecha: ${formattedDate}`), 210 - margin, y + 8.6, { align: 'right' });
  doc.text(pdfText(`Evaluador: ${coachName}`), 210 - margin, y + 12, { align: 'right' });

  y += 16;
  doc.setDrawColor(...pal.border);
  doc.setLineWidth(0.3);
  doc.line(margin, y, 210 - margin, y);
  y += 4.5;

  // 2. IDENTIDAD DEL ATLETA & BIOMETRIA (Edad, Peso, Talla, Fuerza Relativa)
  const photoDataUrl = await loadImageAsJpegDataUrl(athlete.photoUrl || athlete.avatarUrl || '');
  const athColor = hexToRgb(athlete.color, pal.accent);

  if (photoDataUrl) {
    doc.addImage(photoDataUrl, 'JPEG', margin, y, 17, 17);
    doc.setDrawColor(...pal.accent);
    doc.setLineWidth(0.4);
    doc.roundedRect(margin, y, 17, 17, 2, 2, 'S');
  } else {
    doc.setFillColor(...athColor);
    doc.roundedRect(margin, y, 17, 17, 2.5, 2.5, 'F');
    const initials = pdfText(athlete.name || 'AT')
      .split(/\s+/)
      .map(p => p[0])
      .join('')
      .slice(0, 2)
      .toUpperCase() || 'AT';
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(13);
    doc.setTextColor(255, 255, 255);
    doc.text(initials, margin + 8.5, y + 10.6, { align: 'center' });
  }

  const infoX = margin + 20.5;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(13.5);
  doc.setTextColor(...pal.text);
  const nameWithScore = perf.overallScore > 0 ? `${athlete.name}  [${perf.overallScore}/100 pts]` : (athlete.name || 'Atleta');
  doc.text(pdfText(nameWithScore), infoX, y + 5.5);

  let subY = y + 9.8;
  const iwfTxt = perf.iwfCategory?.code && perf.iwfCategory.code !== 'Sin peso'
    ? ` | ${perf.iwfCategory.fullLabel}`
    : '';
  if ((perf.ageInfo?.age !== null && perf.ageInfo?.age !== undefined) || iwfTxt) {
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7.3);
    doc.setTextColor(...pal.amber);
    const catBase = perf.ageInfo?.age !== null && perf.ageInfo?.age !== undefined
      ? perf.ageInfo.category
      : 'Categoria Oficial';
    const bonusTxt = perf.ageInfo?.bonusPct > 0 ? ` | Bono Edad +${perf.ageInfo.bonusPct}%` : '';
    doc.text(pdfText(`${catBase}${bonusTxt}${iwfTxt}`), infoX, subY);
    subY += 3.8;
  }

  if (athleteGroups.length > 0) {
    const groupText = athleteGroups.map(g => g.name).join(' | ');
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.2);
    doc.setTextColor(...pal.muted);
    doc.text(pdfText(`Cuadrilla: ${groupText}`), infoX, subY);
  }

  // 4 Cajas Biométricas
  const bioW = 19.5;
  const bioGap = 2;
  const bioStartX = 210 - margin - (bioW * 4 + bioGap * 3);
  const bioBoxes = [
    { label: 'EDAD', val: perf.ageInfo?.age !== null && perf.ageInfo?.age !== undefined ? `${perf.ageInfo.age} a` : '-', color: pal.amber },
    { label: 'PESO', val: perf.weight ? `${perf.weight} kg` : '-', color: pal.text },
    { label: 'TALLA', val: perf.height ? `${perf.height} cm` : '-', color: pal.text },
    { label: 'F. REL.', val: perf.avgRelStrength > 0 ? `${perf.avgRelStrengthStr}x` : '-', color: pal.sky }
  ];

  bioBoxes.forEach((box, idx) => {
    const bx = bioStartX + idx * (bioW + bioGap);
    doc.setFillColor(...pal.cardBg);
    doc.setDrawColor(...pal.border);
    doc.setLineWidth(0.25);
    doc.roundedRect(bx, y + 0.5, bioW, 15.5, 2, 2, 'FD');

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(6);
    doc.setTextColor(...pal.muted);
    doc.text(box.label, bx + bioW / 2, y + 5.2, { align: 'center' });

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9.5);
    doc.setTextColor(...box.color);
    doc.text(pdfText(box.val), bx + bioW / 2, y + 12, { align: 'center' });
  });

  y += 20.5;
  doc.setDrawColor(...pal.border);
  doc.setLineWidth(0.3);
  doc.line(margin, y, 210 - margin, y);
  y += 5;

  // 3. RADAR 8D + 8 INDICADORES OFICIALES
  const leftColW = 88;
  const rightColX = margin + leftColW + 5;
  const rightColW = contentWidth - leftColW - 5;

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.2);
  doc.setTextColor(...pal.text);
  doc.text('RADAR 8D DE RENDIMIENTO INTEGRAL', margin, y);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(6.6);
  doc.setTextColor(...pal.muted);
  doc.text('Sentadillas, Empuje Sup., DLP, CMJ, Fuerza Relativa y VBT (ajustado por edad).', margin, y + 3.6);

  doc.setFillColor(...pal.cardBg);
  doc.setDrawColor(...pal.border);
  doc.setLineWidth(0.25);
  doc.roundedRect(margin, y + 6, leftColW, 86, 2.5, 2.5, 'FD');
  drawVectorRadar8D(doc, margin + leftColW / 2, y + 47.5, 21, perf.radarData, pal, comparisonData);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.2);
  doc.setTextColor(...pal.text);
  doc.text('LOS 8 PILARES DE RENDIMIENTO', rightColX, y);

  const metricRows = [
    {
      title: 'SENTADILLA POSTERIOR (1RM)',
      value: perf.bestBackSquat > 0 ? `${perf.bestBackSquat} kg` : 'Sin registro',
      badge: perf.relBackSquat !== '-' ? `${perf.relBackSquat}x BW` : '1RM',
      valColor: perf.bestBackSquat > 0 ? pal.accentText : pal.muted
    },
    {
      title: 'SENTADILLA ANTERIOR (1RM)',
      value: perf.bestFrontSquat > 0 ? `${perf.bestFrontSquat} kg` : 'Sin registro',
      badge: perf.relFrontSquat !== '-' ? `${perf.relFrontSquat}x BW` : '1RM',
      valColor: perf.bestFrontSquat > 0 ? pal.text : pal.muted
    },
    {
      title: 'EMPUJE TREN SUPERIOR',
      value: perf.bestUpperPush > 0 ? `${perf.bestUpperPush} kg` : 'Sin registro',
      badge: perf.relUpperPush !== '-' ? `${perf.relUpperPush}x BW` : 'Empuje',
      valColor: perf.bestUpperPush > 0 ? pal.amber : pal.muted
    },
    {
      title: 'CLEAN (CARGADA + DLP)',
      value: perf.bestClean > 0 ? `${perf.bestClean} kg` : 'Sin registro',
      badge: perf.relClean !== '-' ? `${perf.relClean}x BW` : `${perf.cleanCount || 0} reg`,
      valColor: perf.bestClean > 0 ? pal.emerald : pal.muted
    },
    {
      title: 'SNATCH (ARRANQUE + DLP)',
      value: perf.bestSnatch > 0 ? `${perf.bestSnatch} kg` : 'Sin registro',
      badge: perf.relSnatch !== '-' ? `${perf.relSnatch}x BW` : `${perf.snatchCount || 0} reg`,
      valColor: perf.bestSnatch > 0 ? pal.accentText : pal.muted
    },
    {
      title: 'SALTO CMJ PROMEDIO',
      value: perf.avgCMJ > 0 ? `${perf.avgCMJ} cm` : 'Sin registro',
      badge: perf.bestCMJ > 0 ? `Pico ${perf.bestCMJ}cm` : 'Salto',
      valColor: perf.avgCMJ > 0 ? pal.amber : pal.muted
    },
    {
      title: 'FUERZA RELATIVA MEDIA',
      value: perf.avgRelStrength > 0 ? `${perf.avgRelStrengthStr}x BW` : 'Sin registro',
      badge: 'Global',
      valColor: perf.avgRelStrength > 0 ? pal.sky : pal.muted
    },
    {
      title: 'VELOCIDAD VBT (PICO / MEDIA)',
      value: perf.peakVelocity > 0 ? `${perf.peakVelocity} / ${perf.avgVelocity} m/s` : 'Sin registro',
      badge: `${perf.vbtCount || 0} series`,
      valColor: perf.peakVelocity > 0 ? pal.text : pal.muted
    }
  ];

  let my = y + 6;
  metricRows.forEach((m) => {
    doc.setFillColor(...pal.cardBg);
    doc.setDrawColor(...pal.border);
    doc.setLineWidth(0.22);
    doc.roundedRect(rightColX, my, rightColW, 9.8, 1.6, 1.6, 'FD');

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(5.9);
    doc.setTextColor(...pal.muted);
    doc.text(m.title, rightColX + 3, my + 3.7);

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8.9);
    doc.setTextColor(...m.valColor);
    doc.text(pdfText(m.value), rightColX + 3, my + 8.1);

    doc.setFillColor(...pal.cardAltBg);
    doc.roundedRect(rightColX + rightColW - 23.5, my + 2.2, 20.5, 5.4, 1.3, 1.3, 'F');
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(6.1);
    doc.setTextColor(...pal.text);
    doc.text(pdfText(m.badge), rightColX + rightColW - 13.25, my + 5.8, { align: 'center' });

    my += 10.9;
  });

  y += 97;
  doc.setDrawColor(...pal.border);
  doc.setLineWidth(0.3);
  doc.line(margin, y, 210 - margin, y);
  y += 5;

  // 4. PROGRESION DE FUERZA
  const progressions = perf.progressions || [];
  if (progressions.length > 0) {
    y = ensureSpace(doc, y, 20 + progressions.length * 6.8, pal);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8.2);
    doc.setTextColor(...pal.text);
    doc.text('HISTORIAL DE GANANCIA DE FUERZA & PROGRESION', margin, y);
    y += 3.5;

    doc.setFillColor(...pal.cardAltBg);
    doc.roundedRect(margin, y, contentWidth, 6.8, 1.4, 1.4, 'F');
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(6.8);
    doc.setTextColor(...pal.muted);
    doc.text('Ejercicio', margin + 3, y + 4.6);
    doc.text('Marca Inicial', margin + 98, y + 4.6, { align: 'center' });
    doc.text('Record Actual', margin + 136, y + 4.6, { align: 'center' });
    doc.text('Ganancia (%)', 210 - margin - 3, y + 4.6, { align: 'right' });
    y += 7.6;

    progressions.forEach((p, idx) => {
      y = ensureSpace(doc, y, 7, pal);
      if (idx % 2 === 1) {
        doc.setFillColor(...pal.cardBg);
        doc.rect(margin, y - 0.5, contentWidth, 6.4, 'F');
      }
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(7.4);
      doc.setTextColor(...pal.text);
      doc.text(pdfText(p.exercise).slice(0, 45), margin + 3, y + 3.9);

      doc.setFont('helvetica', 'normal');
      doc.setTextColor(...pal.muted);
      doc.text(`${p.initial} kg`, margin + 98, y + 3.9, { align: 'center' });

      doc.setFont('helvetica', 'bold');
      doc.setTextColor(...pal.text);
      doc.text(`${p.current} kg`, margin + 136, y + 3.9, { align: 'center' });

      doc.setTextColor(...(p.increasePct > 0 ? pal.emerald : pal.muted));
      doc.text(p.increasePct > 0 ? `+${p.increasePct}%` : 'Base', 210 - margin - 3, y + 3.9, { align: 'right' });

      y += 6.4;
    });

    y += 3.5;
    doc.setDrawColor(...pal.border);
    doc.setLineWidth(0.3);
    doc.line(margin, y, 210 - margin, y);
    y += 5;
  }

  // 5. DIAGNOSTICO Y SUGERENCIAS (CON EDAD)
  const notesText = pdfText(coachNotes || perf.autoCoachSuggestion || 'Sin observaciones registradas.');
  const noteLines = doc.splitTextToSize(notesText, contentWidth - 8);
  const notesBoxHeight = Math.max(16, noteLines.length * 4.2 + 7);
  y = ensureSpace(doc, y, notesBoxHeight + 26, pal);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.2);
  doc.setTextColor(...pal.text);
  doc.text('DIAGNOSTICO & SUGERENCIA TECNICA (FACTOR EDAD Y RATIOS)', margin, y);
  y += 3.5;

  doc.setFillColor(...pal.cardBg);
  doc.setDrawColor(...pal.border);
  doc.setLineWidth(0.25);
  doc.roundedRect(margin, y, contentWidth, notesBoxHeight, 2, 2, 'FD');

  doc.setFont('helvetica', 'italic');
  doc.setFontSize(7.8);
  doc.setTextColor(...pal.text);
  doc.text(noteLines, margin + 4, y + 5.5);

  y += notesBoxHeight + 8;

  // 6. PIE Y FIRMA
  const footerY = Math.max(y, 270);
  if (footerY > 278) {
    doc.addPage();
    paintPageBackground(doc, pal);
  }
  const fy = footerY > 278 ? 262 : footerY;

  doc.setDrawColor(...pal.border);
  doc.setLineWidth(0.3);
  doc.line(margin, fy, 210 - margin, fy);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(7.2);
  doc.setTextColor(...pal.muted);
  doc.text('Informe expedido por Maxima Potencia Performance System', margin, fy + 5.5);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(6.5);
  doc.setTextColor(...pal.subtle);
  doc.text('Evaluacion 8D: Sentadillas, Empuje Superior, DLP Olimpicos, CMJ Promedio, Fuerza Relativa, VBT y Edad', margin, fy + 9.2);

  doc.setDrawColor(...pal.border);
  doc.line(210 - margin - 50, fy + 5.5, 210 - margin, fy + 5.5);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(7.8);
  doc.setTextColor(...pal.text);
  doc.text(coachName, 210 - margin, fy + 9.8, { align: 'right' });

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(6.5);
  doc.setTextColor(...pal.accentText);
  doc.text(pdfText(currentCoach?.title || 'Head Coach & Director Tecnico').toUpperCase(), 210 - margin, fy + 13.3, { align: 'right' });

  const sanitizedName = pdfText(athlete.name || 'atleta')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '') || 'atleta';
  const filename = `ficha_${sanitizedName}_maxima_potencia.pdf`;
  if (returnDoc) {
    return { doc, filename };
  }
  doc.save(filename);
  return true;
};

/**
 * Genera el Informe Oficial A4 Vectorial 7D de una Cuadrilla / Grupo
 */
export const generateGroupPdfReport = async ({
  group,
  groupAthletes = [],
  assignedCoach = null,
  gymName = 'Máxima Potencia Club',
  stats = {},
  theme = 'light',
  returnDoc = false
}) => {
  if (!group) {
    throw new Error('No se proporcionó una cuadrilla válida para generar el PDF.');
  }

  const pal = getPalette(theme);
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4', compress: true });
  paintPageBackground(doc, pal);

  const margin = 13;
  const contentWidth = 210 - margin * 2;
  let y = 13;
  const grpColor = hexToRgb(group.color, pal.accent);

  doc.setFillColor(...grpColor);
  doc.roundedRect(margin, y, 12.5, 12.5, 2.8, 2.8, 'F');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(12.5);
  doc.setTextColor(255, 255, 255);
  doc.text(pdfText((group.name || 'G').charAt(0).toUpperCase()), margin + 6.25, y + 8.2, { align: 'center' });

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(14);
  doc.setTextColor(...pal.text);
  doc.text(pdfText(`CUADRILLA: ${group.name}`).toUpperCase(), margin + 16.5, y + 5.5);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(7.5);
  doc.setTextColor(...pal.accentText);
  doc.text(pdfText(`INFORME COLECTIVO 8D  |  ${gymName}`), margin + 16.5, y + 10.2);

  const coachName = pdfText(assignedCoach?.name || 'Bayron Quezada');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(7.2);
  doc.setTextColor(...pal.text);
  const ageHeader = stats.avgAge ? ` | Edad media ${stats.avgAge}a` : '';
  doc.text(pdfText(`${groupAthletes.length} Atletas${ageHeader}`), 210 - margin, y + 5, { align: 'right' });

  doc.setFont('helvetica', 'normal');
  doc.setTextColor(...pal.muted);
  doc.text(pdfText(`Coach: ${coachName}`), 210 - margin, y + 9, { align: 'right' });

  y += 16;
  doc.setDrawColor(...pal.border);
  doc.setLineWidth(0.3);
  doc.line(margin, y, 210 - margin, y);
  y += 5;

  // Radar 8D Promedio + 8 KPIs Colectivos
  const leftW = 84;
  const rightX = margin + leftW + 5;
  const rightW = contentWidth - leftW - 5;

  doc.setFillColor(...pal.cardBg);
  doc.setDrawColor(...pal.border);
  doc.roundedRect(margin, y, leftW, 75, 2.5, 2.5, 'FD');
  drawVectorRadar8D(doc, margin + leftW / 2, y + 38.5, 19, stats.teamRadarData, pal);

  const kpis = [
    { label: 'SENT. POSTERIOR MEDIA', val: stats.avgBackSquat > 0 ? `${stats.avgBackSquat} kg` : '-', col: pal.accentText },
    { label: 'SENT. ANTERIOR MEDIA', val: stats.avgFrontSquat > 0 ? `${stats.avgFrontSquat} kg` : '-', col: pal.text },
    { label: 'EMPUJE SUPERIOR MEDIO', val: stats.avgUpperPush > 0 ? `${stats.avgUpperPush} kg` : '-', col: pal.amber },
    { label: 'CLEAN (DLP) MEDIO', val: stats.avgClean > 0 ? `${stats.avgClean} kg` : '-', col: pal.emerald },
    { label: 'SNATCH (DLP) MEDIO', val: stats.avgSnatch > 0 ? `${stats.avgSnatch} kg` : '-', col: pal.accentText },
    { label: 'SALTO CMJ PROMEDIO', val: stats.avgCMJ > 0 ? `${stats.avgCMJ} cm` : '-', col: pal.amber },
    { label: 'FUERZA RELATIVA MEDIA', val: stats.avgRelStrength > 0 ? `${stats.avgRelStrength}x BW` : '-', col: pal.sky },
    { label: 'VELOCIDAD VBT PICO/MEDIA', val: stats.peakVelocity > 0 ? `${stats.peakVelocity} / ${stats.avgVelocity} m/s` : '-', col: pal.text }
  ];

  let ky = y;
  kpis.forEach((k) => {
    doc.setFillColor(...pal.cardBg);
    doc.setDrawColor(...pal.border);
    doc.roundedRect(rightX, ky, rightW, 8.4, 1.5, 1.5, 'FD');
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(5.9);
    doc.setTextColor(...pal.muted);
    doc.text(k.label, rightX + 3, ky + 5.3);
    doc.setFontSize(8.5);
    doc.setTextColor(...k.col);
    doc.text(pdfText(k.val), rightX + rightW - 3, ky + 5.5, { align: 'right' });
    ky += 9.5;
  });

  y += 80;

  // Tabla Nomina Individual
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.2);
  doc.setTextColor(...pal.text);
  doc.text('NOMINA INDIVIDUAL DE LA CUADRILLA (8 PILARES & EDAD)', margin, y);
  y += 3.5;

  const drawTableHeader = (currY) => {
    doc.setFillColor(...pal.cardAltBg);
    doc.roundedRect(margin, currY, contentWidth, 7, 1.4, 1.4, 'F');
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(6.2);
    doc.setTextColor(...pal.muted);
    doc.text('Atleta', margin + 2.5, currY + 4.7);
    doc.text('Edad', margin + 51, currY + 4.7, { align: 'center' });
    doc.text('S.Post', margin + 67, currY + 4.7, { align: 'center' });
    doc.text('S.Ant', margin + 84, currY + 4.7, { align: 'center' });
    doc.text('Emp.', margin + 100, currY + 4.7, { align: 'center' });
    doc.text('Clean', margin + 116, currY + 4.7, { align: 'center' });
    doc.text('Snatch', margin + 132, currY + 4.7, { align: 'center' });
    doc.text('CMJ', margin + 148, currY + 4.7, { align: 'center' });
    doc.text('F.Rel', margin + 163, currY + 4.7, { align: 'center' });
    doc.text('VBT P/M', 210 - margin - 2.5, currY + 4.7, { align: 'right' });
    return currY + 7.8;
  };

  y = drawTableHeader(y);

  const summaries = stats.athleteSummaries || [];
  summaries.forEach((ath, idx) => {
    if (y + 7.5 > 274) {
      doc.addPage();
      paintPageBackground(doc, pal);
      y = 15;
      y = drawTableHeader(y);
    }

    if (idx % 2 === 1) {
      doc.setFillColor(...pal.cardBg);
      doc.rect(margin, y - 0.5, contentWidth, 6.5, 'F');
    }

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(6.6);
    doc.setTextColor(...pal.text);
    doc.text(pdfText(ath.name).slice(0, 23), margin + 2.5, y + 4);

    doc.setFont('helvetica', 'normal');
    doc.setTextColor(...pal.muted);
    doc.text(ath.age !== null && ath.age !== undefined ? `${ath.age}a` : '-', margin + 51, y + 4, { align: 'center' });

    doc.setFont('helvetica', 'bold');
    doc.setTextColor(...(ath.backSquat > 0 ? pal.accentText : pal.muted));
    doc.text(ath.backSquat > 0 ? `${ath.backSquat}` : '-', margin + 67, y + 4, { align: 'center' });

    doc.setFont('helvetica', 'normal');
    doc.setTextColor(...pal.text);
    doc.text(ath.frontSquat > 0 ? `${ath.frontSquat}` : '-', margin + 84, y + 4, { align: 'center' });

    doc.setFont('helvetica', 'bold');
    doc.setTextColor(...(ath.upperPush > 0 ? pal.amber : pal.muted));
    doc.text(ath.upperPush > 0 ? `${ath.upperPush}` : '-', margin + 100, y + 4, { align: 'center' });

    doc.setTextColor(...(ath.clean > 0 ? pal.emerald : pal.muted));
    doc.text(ath.clean > 0 ? `${ath.clean}` : '-', margin + 116, y + 4, { align: 'center' });

    doc.setTextColor(...(ath.snatch > 0 ? pal.accentText : pal.muted));
    doc.text(ath.snatch > 0 ? `${ath.snatch}` : '-', margin + 132, y + 4, { align: 'center' });

    doc.setTextColor(...(ath.avgCMJ > 0 ? pal.amber : pal.muted));
    doc.text(ath.avgCMJ > 0 ? `${ath.avgCMJ}` : '-', margin + 148, y + 4, { align: 'center' });

    doc.setTextColor(...(ath.avgRelStrength > 0 ? pal.sky : pal.muted));
    doc.text(ath.avgRelStrength > 0 ? `${ath.avgRelStrength.toFixed(2)}x` : '-', margin + 163, y + 4, { align: 'center' });

    doc.setFont('helvetica', 'normal');
    doc.setTextColor(...pal.text);
    doc.text(ath.peakVelocity > 0 ? `${ath.peakVelocity}/${ath.avgVelocity}` : '-', 210 - margin - 2.5, y + 4, { align: 'right' });

    y += 6.5;
  });

  const fy = Math.max(y + 8, 274);
  if (fy > 282) {
    doc.addPage();
    paintPageBackground(doc, pal);
  }
  const finalY = fy > 282 ? 270 : fy;
  doc.setDrawColor(...pal.border);
  doc.setLineWidth(0.3);
  doc.line(margin, finalY, 210 - margin, finalY);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7);
  doc.setTextColor(...pal.muted);
  doc.text('Generado por Maxima Potencia Pro - Evaluacion Integral 8D', margin, finalY + 5);
  doc.text(pdfText(`Coach a cargo: ${coachName}`), 210 - margin, finalY + 5, { align: 'right' });

  const sanitizedName = pdfText(group.name || 'cuadrilla')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '') || 'cuadrilla';
  const filename = `informe_cuadrilla_${sanitizedName}_maxima_potencia.pdf`;
  if (returnDoc) {
    return { doc, filename };
  }
  doc.save(filename);
  return true;
};

export const exportElementToPdf = async (element, filename = 'reporte_maxima_potencia.pdf', options = {}) => {
  if (!element) {
    throw new Error('Elemento DOM no encontrado para exportar a PDF.');
  }

  const { orientation = 'portrait', backgroundColor = '#0b0f19', quality = 2 } = options;
  const canvas = await html2canvas(element, {
    scale: quality,
    useCORS: true,
    allowTaint: true,
    logging: false,
    backgroundColor,
    onclone: (clonedDoc) => {
      clonedDoc.querySelectorAll('style').forEach((styleTag) => {
        if (styleTag.textContent && styleTag.textContent.includes('oklch(')) {
          styleTag.textContent = styleTag.textContent.replace(/oklch\([^)]+\)/g, '#334155');
        }
      });
    }
  });

  const imgData = canvas.toDataURL('image/png');
  const pdf = new jsPDF({ orientation, unit: 'mm', format: 'a4', compress: true });
  const pdfWidth = orientation === 'portrait' ? 210 : 297;
  const pdfHeight = orientation === 'portrait' ? 297 : 210;
  const imgWidth = pdfWidth;
  const imgHeight = (canvas.height * pdfWidth) / canvas.width;

  if (imgHeight <= pdfHeight) {
    pdf.addImage(imgData, 'PNG', 0, 0, imgWidth, imgHeight, undefined, 'FAST');
  } else {
    let heightLeft = imgHeight;
    let position = 0;
    pdf.addImage(imgData, 'PNG', 0, position, imgWidth, imgHeight, undefined, 'FAST');
    heightLeft -= pdfHeight;
    while (heightLeft > 0) {
      position = heightLeft - imgHeight;
      pdf.addPage();
      pdf.addImage(imgData, 'PNG', 0, position, imgWidth, imgHeight, undefined, 'FAST');
      heightLeft -= pdfHeight;
    }
  }

  pdf.save(filename);
  return true;
};

export const shareReportNative = async ({ title, text, url }) => {
  if (navigator.share) {
    try {
      await navigator.share({
        title: title || 'Ficha de Rendimiento Máxima Potencia',
        text: text || '',
        url: url || window.location.href
      });
      return true;
    } catch (err) {
      if (err.name !== 'AbortError') {
        console.warn('Error en navigator.share:', err);
      }
      return false;
    }
  }
  return false;
};

/**
 * Comparte un documento jsPDF real (archivo .pdf) vía WhatsApp/Share nativo en Android
 * o mediante Web Share API (files) en navegadores móviles compatibles, con fallback
 * automático a descarga local + apertura de WhatsApp en escritorio.
 */
export const sharePdfReport = async ({
  doc,
  filename = 'informe_maxima_potencia.pdf',
  title = 'Informe Técnico Máxima Potencia',
  text = '',
  phone = '',
  preferWhatsApp = true
}) => {
  if (!doc) throw new Error('Documento PDF no disponible.');

  if (Capacitor.isNativePlatform()) {
    const dataUri = doc.output('datauristring');
    const base64Data = dataUri.includes(',') ? dataUri.split(',')[1] : dataUri;
    await ApkInstaller.sharePdfFile({
      base64Data,
      fileName: filename,
      title,
      text,
      preferWhatsApp
    });
    return { method: 'native', ok: true };
  }

  const blob = doc.output('blob');
  const file = new File([blob], filename, { type: 'application/pdf' });

  if (typeof navigator !== 'undefined' && navigator.canShare && navigator.canShare({ files: [file] })) {
    try {
      await navigator.share({
        files: [file],
        title,
        text
      });
      return { method: 'web-share', ok: true };
    } catch (err) {
      if (err.name === 'AbortError') {
        return { method: 'aborted', ok: false };
      }
      console.warn('navigator.share con archivo falló, usando fallback:', err);
    }
  }

  doc.save(filename);
  openWhatsApp({ phone, text });
  return { method: 'fallback-download', ok: true };
};
