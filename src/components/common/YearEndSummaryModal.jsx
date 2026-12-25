// src/components/common/YearEndSummaryModal.jsx
import React, { useState, useEffect, useMemo, useRef, useCallback } from 'react';
import {
  X,
  Play,
  RotateCcw,
  Download,
  Sparkles,
  Image as ImageIcon,
  Loader2,
  CheckCircle2,
  Award,
  Users,
  Building2,
  User,
  Volume2,
  VolumeX
} from 'lucide-react';
import { toLocalISODate } from '../../utils/dateUtils';

/**
 * Determina si estamos en ventana automática de Resumen de Fin de Año
 * (del 15 de diciembre al 15 de enero de cada año).
 */
export function getYearEndSeasonInfo(now = new Date()) {
  const month = now.getMonth(); // 0 = Ene, 11 = Dic
  const day = now.getDate();
  const year = now.getFullYear();

  if (month === 11 && day >= 15) {
    return { isActive: true, summaryYear: year, nextYear: year + 1 };
  }
  if (month === 0 && day <= 15) {
    return { isActive: true, summaryYear: year - 1, nextYear: year };
  }
  return { isActive: false, summaryYear: year, nextYear: year + 1 };
}

const CANVAS_W = 720;
const CANVAS_H = 1280;
const TOTAL_DURATION_SEC = 15; // 5 escenas x 3s

/**
 * Sintetiza una pista musical motivacional estilo "Sports Highlight / Synth Uplifting" (~120 BPM)
 * 100% offline con Web Audio API (sin derechos de autor y 0 KB extra en el APK).
 * Se puede enrutar tanto a los altavoces (vista previa) como a MediaStreamAudioDestinationNode (video exportado).
 */
function scheduleYearEndMusic(ctx, targetNode, startTime, durationSec = TOTAL_DURATION_SEC) {
  const master = ctx.createGain();
  master.gain.setValueAtTime(0.001, startTime);
  master.gain.linearRampToValueAtTime(0.32, startTime + 0.6);
  master.gain.setValueAtTime(0.32, Math.max(startTime + 0.7, startTime + durationSec - 1.4));
  master.gain.linearRampToValueAtTime(0.001, startTime + durationSec);
  master.connect(targetNode);

  // Progresión épica optimista (C mayor / Am / F / G — 4 compases x 2s, cicla suavemente)
  const chords = [
    { bass: 130.81, notes: [261.63, 329.63, 392.0, 523.25] }, // C
    { bass: 110.0,  notes: [220.0, 261.63, 329.63, 440.0] },  // Am
    { bass: 87.31,  notes: [174.61, 220.0, 261.63, 349.23] }, // F
    { bass: 98.0,   notes: [196.0, 246.94, 293.66, 392.0] }   // G
  ];

  const beatSec = 0.5; // 120 BPM
  const totalBeats = Math.ceil(durationSec / beatSec);

  for (let b = 0; b < totalBeats; b++) {
    const t = startTime + b * beatSec;
    if (t >= startTime + durationSec) break;
    const chord = chords[Math.floor(b / 4) % chords.length];

    // 1) Bombo suave estilo synth-pop en cada pulso
    const kickOsc = ctx.createOscillator();
    const kickGain = ctx.createGain();
    kickOsc.type = 'sine';
    kickOsc.frequency.setValueAtTime(125, t);
    kickOsc.frequency.exponentialRampToValueAtTime(42, t + 0.14);
    kickGain.gain.setValueAtTime(0.45, t);
    kickGain.gain.exponentialRampToValueAtTime(0.001, t + 0.16);
    kickOsc.connect(kickGain);
    kickGain.connect(master);
    kickOsc.start(t);
    kickOsc.stop(t + 0.18);

    // 2) Bajo pulsante en corcheas
    for (let sub = 0; sub < 2; sub++) {
      const st = t + sub * (beatSec / 2);
      if (st >= startTime + durationSec) break;
      const bassOsc = ctx.createOscillator();
      const bassFilter = ctx.createBiquadFilter();
      const bassGain = ctx.createGain();
      bassOsc.type = 'triangle';
      bassOsc.frequency.setValueAtTime(chord.bass, st);
      bassFilter.type = 'lowpass';
      bassFilter.frequency.setValueAtTime(420, st);
      bassGain.gain.setValueAtTime(0.001, st);
      bassGain.gain.linearRampToValueAtTime(sub === 0 ? 0.24 : 0.16, st + 0.02);
      bassGain.gain.exponentialRampToValueAtTime(0.001, st + 0.22);
      bassOsc.connect(bassFilter);
      bassFilter.connect(bassGain);
      bassGain.connect(master);
      bassOsc.start(st);
      bassOsc.stop(st + 0.24);
    }

    // 3) Pad cálido al inicio de cada acorde (cada 4 pulsos)
    if (b % 4 === 0) {
      const padDur = Math.min(beatSec * 4, startTime + durationSec - t);
      chord.notes.slice(0, 3).forEach((freq) => {
        const osc = ctx.createOscillator();
        const filter = ctx.createBiquadFilter();
        const gain = ctx.createGain();
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(freq, t);
        filter.type = 'lowpass';
        filter.frequency.setValueAtTime(950, t);
        gain.gain.setValueAtTime(0.001, t);
        gain.gain.linearRampToValueAtTime(0.055, t + 0.25);
        gain.gain.setValueAtTime(0.055, Math.max(t + 0.3, t + padDur - 0.3));
        gain.gain.linearRampToValueAtTime(0.001, t + padDur);
        osc.connect(filter);
        filter.connect(gain);
        gain.connect(master);
        osc.start(t);
        osc.stop(t + padDur + 0.05);
      });
    }

    // 4) Arpegio brillante ascendente (cada semicorchea / corchea)
    for (let step = 0; step < 2; step++) {
      const at = t + step * (beatSec / 2);
      if (at >= startTime + durationSec) break;
      const noteFreq = chord.notes[(b * 2 + step) % chord.notes.length] * (b >= 24 ? 2 : 1);
      const arpOsc = ctx.createOscillator();
      const arpGain = ctx.createGain();
      arpOsc.type = 'sine';
      arpOsc.frequency.setValueAtTime(noteFreq, at);
      arpGain.gain.setValueAtTime(0.001, at);
      arpGain.gain.linearRampToValueAtTime(0.11, at + 0.015);
      arpGain.gain.exponentialRampToValueAtTime(0.001, at + 0.22);
      arpOsc.connect(arpGain);
      arpGain.connect(master);
      arpOsc.start(at);
      arpOsc.stop(at + 0.24);
    }
  }

  return master;
}

function easeOutCubic(t) {
  const c = Math.max(0, Math.min(1, t));
  return 1 - Math.pow(1 - c, 3);
}

function roundRectPath(ctx, x, y, w, h, r) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

function wrapTextLines(ctx, text, maxWidth) {
  const words = String(text || '').split(/\s+/);
  const lines = [];
  let line = '';
  for (const w of words) {
    const test = line ? `${line} ${w}` : w;
    if (ctx.measureText(test).width > maxWidth && line) {
      lines.push(line);
      line = w;
    } else {
      line = test;
    }
  }
  if (line) lines.push(line);
  return lines;
}

/**
 * Dibuja un frame exacto (tSec en [0..TOTAL_DURATION_SEC]) de la animación 9:16.
 */
function renderYearEndFrame(ctx, tSec, stats) {
  const w = CANVAS_W;
  const h = CANVAS_H;

  // Fondo degradado nocturno dinámico
  const grad = ctx.createLinearGradient(0, 0, w, h);
  grad.addColorStop(0, '#020617');
  grad.addColorStop(0.48, '#0f172a');
  grad.addColorStop(1, '#1e1b4b');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);

  // Partículas sutiles flotantes
  ctx.save();
  for (let i = 0; i < 24; i++) {
    const px = ((i * 137 + tSec * (18 + (i % 5) * 6)) % (w + 60)) - 30;
    const py = ((i * 211 + Math.sin(tSec * 1.1 + i) * 45) % h + h) % h;
    const pr = 2 + (i % 4) * 1.3;
    ctx.fillStyle = i % 3 === 0 ? 'rgba(245,158,11,0.22)' : i % 3 === 1 ? 'rgba(56,189,248,0.20)' : 'rgba(16,185,129,0.20)';
    ctx.beginPath();
    ctx.arc(px, py, pr, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();

  // Encabezado persistente + barra de progreso tipo Story (5 segmentos)
  const segGap = 8;
  const segW = (w - 80 - segGap * 4) / 5;
  const sceneIdx = Math.min(4, Math.floor(tSec / 3));
  const sceneT = (tSec - sceneIdx * 3) / 3; // 0..1 dentro de la escena

  for (let i = 0; i < 5; i++) {
    const sx = 40 + i * (segW + segGap);
    ctx.fillStyle = 'rgba(255,255,255,0.16)';
    roundRectPath(ctx, sx, 36, segW, 6, 3);
    ctx.fill();

    const fillRatio = i < sceneIdx ? 1 : i === sceneIdx ? Math.min(1, sceneT) : 0;
    if (fillRatio > 0) {
      ctx.fillStyle = '#f59e0b';
      roundRectPath(ctx, sx, 36, segW * fillRatio, 6, 3);
      ctx.fill();
    }
  }

  ctx.fillStyle = '#94a3b8';
  ctx.font = 'bold 20px sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(`MÁXIMA POTENCIA · ${stats.summaryYear}`, 40, 82);
  ctx.textAlign = 'right';
  ctx.fillStyle = '#f59e0b';
  ctx.fillText(stats.gymName.slice(0, 26).toUpperCase(), w - 40, 82);

  // Transición suave de entrada/salida por escena
  const enter = easeOutCubic(Math.min(1, sceneT / 0.28));
  const exit = sceneT > 0.88 && sceneIdx < 4 ? 1 - (sceneT - 0.88) / 0.12 : 1;
  ctx.save();
  ctx.globalAlpha = Math.max(0, Math.min(1, enter * exit));
  const slideY = (1 - enter) * 40;
  ctx.translate(0, slideY);

  // ==================== ESCENA 1: PORTADA ====================
  if (sceneIdx === 0) {
    // Aro luminoso central
    ctx.save();
    ctx.strokeStyle = 'rgba(245, 158, 11, 0.35)';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(w / 2, 460, 150 + Math.sin(tSec * 2.5) * 8, 0, Math.PI * 2);
    ctx.stroke();

    ctx.strokeStyle = 'rgba(56, 189, 248, 0.35)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(w / 2, 460, 185 - Math.sin(tSec * 2) * 6, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();

    ctx.textAlign = 'center';
    ctx.fillStyle = '#f59e0b';
    ctx.font = '900 112px sans-serif';
    ctx.fillText(String(stats.summaryYear), w / 2, 495);

    ctx.fillStyle = '#38bdf8';
    ctx.font = '800 28px sans-serif';
    ctx.fillText(stats.scopeHeadline || 'TU RESUMEN DEL AÑO', w / 2, 690);

    ctx.fillStyle = '#ffffff';
    ctx.font = '900 50px sans-serif';
    const nameLines = wrapTextLines(ctx, stats.subjectTitle, w - 100);
    nameLines.slice(0, 2).forEach((ln, idx) => {
      ctx.fillText(ln, w / 2, 765 + idx * 60);
    });

    ctx.fillStyle = '#cbd5e1';
    ctx.font = '600 25px sans-serif';
    ctx.fillText(stats.coverSubtitle || 'Cada serie, cada kilo y cada sesión contaron.', w / 2, 930);
  }

  // ==================== ESCENA 2: CONSTANCIA Y VOLUMEN ====================
  if (sceneIdx === 1) {
    const countP = easeOutCubic(Math.min(1, sceneT / 0.6));
    const shownSessions = Math.round(stats.sessionsCount * countP);
    const shownRms = Math.round(stats.rmRecordsCount * countP);
    const shownTons = (stats.tonnageTons * countP).toFixed(1);

    ctx.textAlign = 'center';
    ctx.fillStyle = '#38bdf8';
    ctx.font = '800 26px sans-serif';
    ctx.fillText(stats.isTeamScope ? 'FUERZA COLECTIVA DEL EQUIPO' : 'CONSTANCIA & DISCIPLINA', w / 2, 220);

    // Tarjeta Sesiones
    ctx.fillStyle = 'rgba(15, 23, 42, 0.85)';
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.45)';
    ctx.lineWidth = 2;
    roundRectPath(ctx, 60, 270, w - 120, 230, 28);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#ffffff';
    ctx.font = '900 104px monospace';
    ctx.fillText(String(shownSessions), w / 2, 400);
    ctx.fillStyle = '#94a3b8';
    ctx.font = '700 26px sans-serif';
    ctx.fillText(stats.isTeamScope ? 'ASISTENCIAS / SESIONES EN EQUIPO' : 'SESIONES COMPLETADAS', w / 2, 458);

    // Tarjeta Tonelaje + Registros
    ctx.fillStyle = 'rgba(15, 23, 42, 0.85)';
    ctx.strokeStyle = 'rgba(245, 158, 11, 0.45)';
    roundRectPath(ctx, 60, 540, w - 120, 250, 28);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#f59e0b';
    ctx.font = '900 84px monospace';
    ctx.fillText(stats.tonnageTons > 0 ? `${shownTons} T` : `${shownRms}`, w / 2, 665);
    ctx.fillStyle = '#e2e8f0';
    ctx.font = '700 25px sans-serif';
    ctx.fillText(
      stats.tonnageTons > 0
        ? (stats.isTeamScope ? 'TONELADAS MOVIDAS JUNTOS' : 'TONELADAS MOVIDAS EN EL AÑO')
        : 'MARCAS DE 1RM / MD REGISTRADAS',
      w / 2,
      722
    );

    if (stats.tonnageTons > 0) {
      const cars = Math.max(1, Math.round(stats.tonnageTons / 1.4));
      ctx.fillStyle = '#34d399';
      ctx.font = '700 26px sans-serif';
      ctx.fillText(`Equivalente a levantar ${cars} autos compactos`, w / 2, 875);
    }
    ctx.fillStyle = '#94a3b8';
    ctx.font = '600 24px sans-serif';
    ctx.fillText(
      stats.isTeamScope
        ? `${stats.activeAthletesCount} atletas activos · ${shownRms} marcas registradas`
        : `Marcas registradas en ${stats.summaryYear}: ${shownRms}`,
      w / 2,
      935
    );
  }

  // ==================== ESCENA 3: TOP PRs O PODIO DEL EQUIPO ====================
  if (sceneIdx === 2) {
    const barP = easeOutCubic(Math.min(1, sceneT / 0.65));
    ctx.textAlign = 'center';
    ctx.fillStyle = '#f59e0b';
    ctx.font = '800 26px sans-serif';
    ctx.fillText(
      stats.isTeamScope ? `DESTACADOS DEL EQUIPO EN ${stats.summaryYear}` : `TUS MEJORES MARCAS DE ${stats.summaryYear}`,
      w / 2,
      220
    );

    if (stats.topExercises.length === 0) {
      ctx.fillStyle = '#e2e8f0';
      ctx.font = '700 32px sans-serif';
      ctx.fillText('Construyendo bases de fuerza', w / 2, 560);
      ctx.fillStyle = '#94a3b8';
      ctx.font = '500 24px sans-serif';
      ctx.fillText(`En ${stats.nextYear} iremos por nuevos PRs`, w / 2, 620);
    } else {
      const maxVal = Math.max(...stats.topExercises.map(e => e.bestKg), 1);
      stats.topExercises.forEach((ex, idx) => {
        const y = 290 + idx * 215;
        ctx.fillStyle = 'rgba(15, 23, 42, 0.88)';
        ctx.strokeStyle = idx === 0 ? 'rgba(245, 158, 11, 0.65)' : 'rgba(51, 65, 85, 0.8)';
        ctx.lineWidth = 2;
        roundRectPath(ctx, 56, y, w - 112, 180, 24);
        ctx.fill();
        ctx.stroke();

        ctx.textAlign = 'left';
        ctx.fillStyle = idx === 0 ? '#f59e0b' : '#38bdf8';
        ctx.font = '900 24px monospace';
        ctx.fillText(`#${idx + 1}`, 86, y + 48);

        ctx.fillStyle = '#ffffff';
        ctx.font = '800 27px sans-serif';
        const shortName = ex.name.length > 26 ? `${ex.name.slice(0, 25)}…` : ex.name;
        ctx.fillText(shortName, 136, y + 48);

        // Barra animada
        const barW = (w - 172) * (ex.bestKg / maxVal) * barP;
        ctx.fillStyle = 'rgba(30, 41, 59, 0.9)';
        roundRectPath(ctx, 86, y + 74, w - 172, 20, 10);
        ctx.fill();
        ctx.fillStyle = idx === 0 ? '#f59e0b' : idx === 1 ? '#38bdf8' : '#10b981';
        roundRectPath(ctx, 86, y + 74, Math.max(24, barW), 20, 10);
        ctx.fill();

        ctx.fillStyle = '#ffffff';
        ctx.font = '900 38px monospace';
        ctx.fillText(ex.primaryLabel || `${ex.bestKg} kg`, 86, y + 148);

        if (ex.rightBadge) {
          ctx.textAlign = 'right';
          ctx.fillStyle = '#34d399';
          ctx.font = '800 24px monospace';
          ctx.fillText(ex.rightBadge, w - 86, y + 146);
        } else if (ex.gainKg > 0) {
          ctx.textAlign = 'right';
          ctx.fillStyle = '#34d399';
          ctx.font = '800 26px monospace';
          ctx.fillText(`+${ex.gainKg} kg en ${stats.summaryYear}`, w - 86, y + 146);
        }
      });
    }
  }

  // ==================== ESCENA 4: POTENCIA, SALTOS & BIENESTAR ====================
  if (sceneIdx === 3) {
    const p = easeOutCubic(Math.min(1, sceneT / 0.6));
    ctx.textAlign = 'center';
    ctx.fillStyle = '#10b981';
    ctx.font = '800 26px sans-serif';
    ctx.fillText('POTENCIA & BIENESTAR', w / 2, 220);

    const cards = [
      {
        title: 'MEJOR SALTO CMJ',
        val: stats.bestCmj > 0 ? `${(stats.bestCmj * p).toFixed(1)} cm` : 'Listo para medir',
        color: '#f59e0b'
      },
      {
        title: 'VELOCIDAD PICO VBT',
        val: stats.bestVelocity > 0 ? `${(stats.bestVelocity * p).toFixed(2)} m/s` : 'Listo para medir',
        color: '#38bdf8'
      },
      {
        title: 'READINESS PROMEDIO',
        val: stats.avgReadiness != null ? `${Math.round(stats.avgReadiness * p)}%` : 'Equilibrio y salud',
        color: '#10b981'
      }
    ];

    cards.forEach((c, idx) => {
      const y = 290 + idx * 210;
      ctx.fillStyle = 'rgba(15, 23, 42, 0.88)';
      ctx.strokeStyle = 'rgba(51, 65, 85, 0.85)';
      ctx.lineWidth = 2;
      roundRectPath(ctx, 70, y, w - 140, 175, 26);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#94a3b8';
      ctx.font = '800 22px sans-serif';
      ctx.fillText(c.title, w / 2, y + 54);

      ctx.fillStyle = c.color;
      ctx.font = '900 58px monospace';
      ctx.fillText(c.val, w / 2, y + 128);
    });
  }

  // ==================== ESCENA 5: MENSAJE POSITIVO & CIERRE ====================
  if (sceneIdx === 4) {
    ctx.textAlign = 'center';
    ctx.fillStyle = '#f59e0b';
    ctx.font = '800 28px sans-serif';
    ctx.fillText(`¡FELICITACIONES, ${stats.firstName.toUpperCase()}!`, w / 2, 300);

    // Caja de mensaje motivacional
    ctx.fillStyle = 'rgba(15, 23, 42, 0.9)';
    ctx.strokeStyle = 'rgba(245, 158, 11, 0.55)';
    ctx.lineWidth = 2.5;
    roundRectPath(ctx, 56, 360, w - 112, 430, 32);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#f8fafc';
    ctx.font = '700 34px sans-serif';
    const msgLines = wrapTextLines(ctx, stats.positiveMessage, w - 180);
    const startY = 470 - Math.min(40, (msgLines.length - 3) * 18);
    msgLines.forEach((ln, idx) => {
      ctx.fillText(ln, w / 2, startY + idx * 50);
    });

    ctx.fillStyle = '#34d399';
    ctx.font = '900 38px sans-serif';
    ctx.fillText(`¡A ROMPERLA EN ${stats.nextYear}!`, w / 2, 885);

    ctx.fillStyle = '#94a3b8';
    ctx.font = '700 22px sans-serif';
    ctx.fillText('MÁXIMA POTENCIA · ENTRENAMIENTO INTELIGENTE', w / 2, 1160);
  }

  ctx.restore();
}

export const YearEndSummaryModal = ({
  isOpen,
  onClose,
  athletes = [],
  groups = [],
  getAthleteGroups,
  defaultAthleteId,
  gymName = 'Máxima Potencia',
  rmRecords = [],
  powerRecords = [],
  sessions = [],
  wellnessLogs = [],
  canPickAnyAthlete = false
}) => {
  const season = useMemo(() => getYearEndSeasonInfo(), []);
  // scope: 'athlete' | 'group' | 'gym'
  const [scope, setScope] = useState('athlete');
  const [selectedAthleteId, setSelectedAthleteId] = useState(defaultAthleteId || athletes[0]?.id || '');
  const [selectedGroupId, setSelectedGroupId] = useState(groups[0]?.id || '');
  const [isPlaying, setIsPlaying] = useState(true);
  const [musicEnabled, setMusicEnabled] = useState(true);
  const [isExporting, setIsExporting] = useState(false);
  const [exportProgress, setExportProgress] = useState(0);
  const [exportDoneMsg, setExportDoneMsg] = useState('');

  const canvasRef = useRef(null);
  const rafRef = useRef(null);
  const startMsRef = useRef(0);
  const previewAudioCtxRef = useRef(null);

  const stopPreviewAudio = useCallback(() => {
    if (previewAudioCtxRef.current) {
      try { previewAudioCtxRef.current.close(); } catch (_) {}
      previewAudioCtxRef.current = null;
    }
  }, []);

  const startPreviewAudio = useCallback(() => {
    stopPreviewAudio();
    if (!musicEnabled) return;
    try {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return;
      const ctx = new AudioCtx();
      previewAudioCtxRef.current = ctx;
      scheduleYearEndMusic(ctx, ctx.destination, ctx.currentTime + 0.05, TOTAL_DURATION_SEC);
    } catch (_) {}
  }, [musicEnabled, stopPreviewAudio]);

  useEffect(() => {
    if (!isOpen) {
      stopPreviewAudio();
      return;
    }
    setSelectedAthleteId(defaultAthleteId || athletes[0]?.id || '');
    if (groups.length > 0 && !selectedGroupId) setSelectedGroupId(groups[0].id);
    setIsPlaying(true);
    setExportDoneMsg('');
    startMsRef.current = performance.now();
  }, [isOpen, defaultAthleteId, athletes, groups, stopPreviewAudio]);

  useEffect(() => {
    return () => stopPreviewAudio();
  }, [stopPreviewAudio]);

  const athlete = useMemo(
    () => athletes.find(a => a.id === selectedAthleteId) || athletes[0] || null,
    [athletes, selectedAthleteId]
  );

  const selectedGroup = useMemo(
    () => groups.find(g => g.id === selectedGroupId) || groups[0] || null,
    [groups, selectedGroupId]
  );

  // Calcular estadísticas reales del año según scope ('athlete' | 'group' | 'gym')
  const yearStats = useMemo(() => {
    const year = season.summaryYear;
    const yearPrefix = `${year}-`;
    const isTeamScope = scope === 'gym' || scope === 'group';

    const targetAthletes = scope === 'gym'
      ? athletes
      : scope === 'group' && selectedGroup
        ? athletes.filter(a => {
            if (typeof getAthleteGroups === 'function') {
              return getAthleteGroups(a).some(g => g.id === selectedGroup.id);
            }
            return (a.groupIds && a.groupIds.includes(selectedGroup.id)) ||
              (selectedGroup.athleteIds && selectedGroup.athleteIds.includes(a.id));
          })
        : athlete ? [athlete] : [];

    const targetIds = new Set(targetAthletes.map(a => a.id));
    const subjectTitle = scope === 'gym'
      ? gymName
      : scope === 'group'
        ? (selectedGroup?.name || 'Grupo')
        : (athlete?.name || 'Atleta');
    const firstName = isTeamScope ? subjectTitle : (subjectTitle.split(' ')[0] || 'Atleta');

    if (targetIds.size === 0) {
      return {
        summaryYear: year,
        nextYear: season.nextYear,
        isTeamScope,
        scopeHeadline: isTeamScope ? 'RESUMEN ANUAL DEL EQUIPO' : 'TU RESUMEN DEL AÑO',
        subjectTitle,
        athleteName: subjectTitle,
        firstName,
        coverSubtitle: isTeamScope ? 'Un año entrenando juntos con disciplina.' : 'Cada serie, cada kilo y cada sesión contaron.',
        gymName,
        activeAthletesCount: 0,
        sessionsCount: 0,
        rmRecordsCount: 0,
        tonnageTons: 0,
        topExercises: [],
        bestCmj: 0,
        bestVelocity: 0,
        avgReadiness: null,
        positiveMessage: `Cada paso cuenta. Este ${season.nextYear} es nuestro momento para entrenar con constancia y superar todas las marcas.`
      };
    }

    // 1. Sesiones completadas en el año + tonelaje estimado + ranking de constancia por atleta
    let sessionsCount = 0;
    let totalTonnageKg = 0;
    const sessionsByAth = new Map();
    const activeAthSet = new Set();

    (sessions || []).forEach(s => {
      const blocks = Array.isArray(s.blocks) ? s.blocks : [];
      let sessionBlockKg = 0;
      blocks.forEach(b => {
        const sets = parseInt(b.sets, 10) || (Array.isArray(b.setDetails) ? b.setDetails.length : 3);
        const reps = parseInt(b.reps, 10) || 4;
        const kg = Number(b.fixedWeightKg) || 40;
        sessionBlockKg += sets * reps * kg;
      });

      targetAthletes.forEach(ath => {
        const comp = s.completions && s.completions[ath.id];
        const attended = Array.isArray(s.attendees) && s.attendees.includes(ath.id);
        const iso = toLocalISODate(comp?.completedDate || s.date);
        if (!iso || !iso.startsWith(yearPrefix)) return;
        if (comp?.completed || comp?.status === 'completed' || (!comp && attended)) {
          sessionsCount += 1;
          totalTonnageKg += sessionBlockKg;
          sessionsByAth.set(ath.id, (sessionsByAth.get(ath.id) || 0) + 1);
          activeAthSet.add(ath.id);
        }
      });
    });

    // 2. RMs del año
    const yearRms = (rmRecords || [])
      .filter(r => targetIds.has(r.userId) && toLocalISODate(r.date).startsWith(yearPrefix) && Number(r.weight) > 0)
      .sort((a, b) => toLocalISODate(a.date).localeCompare(toLocalISODate(b.date)));
    yearRms.forEach(r => activeAthSet.add(r.userId));

    let topExercises = [];
    if (!isTeamScope) {
      const exMap = new Map();
      yearRms.forEach(r => {
        const name = String(r.exercise || '').trim();
        if (!name) return;
        const w = Number(r.weight);
        if (!exMap.has(name)) {
          exMap.set(name, { name, firstKg: w, bestKg: w });
        } else {
          const cur = exMap.get(name);
          cur.bestKg = Math.max(cur.bestKg, w);
        }
      });
      topExercises = Array.from(exMap.values())
        .map(e => ({ ...e, gainKg: Math.round((e.bestKg - e.firstKg) * 10) / 10 }))
        .sort((a, b) => b.bestKg - a.bestKg)
        .slice(0, 3);
    } else {
      // En modo Gimnasio / Grupo: Top 3 atletas destacados por sesiones + marcas registradas
      const rmsByAth = new Map();
      yearRms.forEach(r => rmsByAth.set(r.userId, (rmsByAth.get(r.userId) || 0) + 1));
      topExercises = targetAthletes
        .map(a => {
          const ses = sessionsByAth.get(a.id) || 0;
          const rms = rmsByAth.get(a.id) || 0;
          const score = ses * 2 + rms;
          return {
            name: a.name,
            bestKg: score,
            gainKg: 0,
            primaryLabel: `${ses} sesiones`,
            rightBadge: rms > 0 ? `${rms} PRs / RMs` : 'Constancia'
          };
        })
        .filter(x => x.bestKg > 0)
        .sort((a, b) => b.bestKg - a.bestKg)
        .slice(0, 3);
    }

    // 3. Potencia / Saltos del año
    const yearPower = (powerRecords || []).filter(
      p => targetIds.has(p.userId) && toLocalISODate(p.date).startsWith(yearPrefix)
    );
    const bestCmj = yearPower.reduce((m, p) => Math.max(m, Number(p.cmjCm || p.distance || 0)), 0);
    const bestVelocity = yearPower.reduce((m, p) => Math.max(m, Number(p.peakVelocity || p.velocity || 0)), 0);

    // 4. Wellness promedio del año
    const yearWellness = (wellnessLogs || []).filter(
      w => targetIds.has(w.athleteId) && toLocalISODate(w.date).startsWith(yearPrefix)
    );
    let readySum = 0;
    let readyCnt = 0;
    yearWellness.forEach(w => {
      const vals = [w.sleep, w.fatigue, w.stress, w.doms, w.mood, w.hydration]
        .map(Number)
        .filter(v => !Number.isNaN(v) && v > 0);
      if (vals.length > 0) {
        readySum += (vals.reduce((a, b) => a + b, 0) / (vals.length * 5)) * 100;
        readyCnt++;
      }
    });
    const avgReadiness = readyCnt > 0 ? Math.round(readySum / readyCnt) : null;

    // 5. Mensaje positivo personalizado
    let positiveMessage = '';
    if (isTeamScope) {
      positiveMessage = `¡Gran año en equipo! Entre ${Math.max(1, activeAthSet.size)} atletas sumaron ${sessionsCount} sesiones y ${yearRms.length} registros de fuerza. Juntos llegamos más lejos en ${season.nextYear}.`;
    } else {
      const totalGain = topExercises.reduce((s, e) => s + Math.max(0, e.gainKg), 0);
      positiveMessage = `En ${year} demostraste compromiso y constancia en cada entrenamiento. Sigue confiando en el proceso: tu versión más fuerte se construye día a día.`;
      if (totalGain >= 10 && sessionsCount >= 20) {
        positiveMessage = `¡Año brutal! Sumaste ${sessionsCount} sesiones y +${totalGain} kg en tus principales levantamientos. Tu disciplina está dando frutos reales.`;
      } else if (sessionsCount >= 30) {
        positiveMessage = `¡Imparable! Completaste ${sessionsCount} sesiones este ${year}. Esa constancia es el verdadero secreto para llegar al siguiente nivel.`;
      } else if (yearRms.length >= 5) {
        positiveMessage = `Registraste ${yearRms.length} marcas de fuerza este ${year}. Cada registro refleja tu esfuerzo y te prepara para superar nuevos récords.`;
      }
    }

    return {
      summaryYear: year,
      nextYear: season.nextYear,
      isTeamScope,
      scopeHeadline: scope === 'gym'
        ? 'RESUMEN ANUAL DEL GIMNASIO'
        : scope === 'group'
          ? 'RESUMEN ANUAL DEL GRUPO'
          : 'TU RESUMEN DEL AÑO',
      subjectTitle,
      athleteName: subjectTitle,
      firstName,
      coverSubtitle: isTeamScope
        ? `${targetAthletes.length} atletas · Entrenando juntos hacia la máxima potencia.`
        : 'Cada serie, cada kilo y cada sesión contaron.',
      gymName,
      activeAthletesCount: Math.max(activeAthSet.size, targetAthletes.length),
      sessionsCount,
      rmRecordsCount: yearRms.length,
      tonnageTons: Math.round((totalTonnageKg / 1000) * 10) / 10,
      topExercises,
      bestCmj,
      bestVelocity,
      avgReadiness,
      positiveMessage
    };
  }, [scope, athlete, selectedGroup, athletes, getAthleteGroups, season, gymName, sessions, rmRecords, powerRecords, wellnessLogs]);

  // Loop de vista previa en vivo
  useEffect(() => {
    if (!isOpen || !isPlaying || isExporting) return;
    startMsRef.current = performance.now();

    const tick = (now) => {
      const canvas = canvasRef.current;
      if (!canvas) return;
      const ctx = canvas.getContext('2d');
      const elapsed = ((now - startMsRef.current) / 1000) % TOTAL_DURATION_SEC;
      renderYearEndFrame(ctx, elapsed, yearStats);
      rafRef.current = requestAnimationFrame(tick);
    };

    rafRef.current = requestAnimationFrame(tick);
    return () => {
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
    };
  }, [isOpen, isPlaying, isExporting, yearStats]);

  // Exportar video animado completo (.webm / .mp4) CON pista musical integrada
  const handleExportVideo = useCallback(async () => {
    const canvas = canvasRef.current;
    if (!canvas || isExporting) return;

    if (typeof canvas.captureStream !== 'function' || typeof MediaRecorder === 'undefined') {
      handleDownloadPng();
      return;
    }

    stopPreviewAudio();
    setIsExporting(true);
    setExportProgress(0);
    setExportDoneMsg('');
    if (rafRef.current) cancelAnimationFrame(rafRef.current);

    let exportAudioCtx = null;
    try {
      const videoStream = canvas.captureStream(30);
      let combinedStream = videoStream;

      // Mezclar música de fondo sintética directamente en el stream del video exportado
      if (musicEnabled) {
        try {
          const AudioCtx = window.AudioContext || window.webkitAudioContext;
          if (AudioCtx) {
            exportAudioCtx = new AudioCtx();
            const audioDest = exportAudioCtx.createMediaStreamDestination();
            scheduleYearEndMusic(exportAudioCtx, audioDest, exportAudioCtx.currentTime + 0.05, TOTAL_DURATION_SEC);
            // También permitir escuchar suavemente mientras se exporta
            scheduleYearEndMusic(exportAudioCtx, exportAudioCtx.destination, exportAudioCtx.currentTime + 0.05, TOTAL_DURATION_SEC);
            combinedStream = new MediaStream([
              ...videoStream.getVideoTracks(),
              ...audioDest.stream.getAudioTracks()
            ]);
          }
        } catch (_) {
          combinedStream = videoStream;
        }
      }

      const mimeCandidates = [
        'video/mp4;codecs=avc1,mp4a.40.2',
        'video/webm;codecs=vp9,opus',
        'video/webm;codecs=vp8,opus',
        'video/webm'
      ];
      const mimeType = mimeCandidates.find(m => MediaRecorder.isTypeSupported(m)) || 'video/webm';
      const ext = mimeType.includes('mp4') ? 'mp4' : 'webm';
      const chunks = [];
      const recorder = new MediaRecorder(combinedStream, { mimeType, videoBitsPerSecond: 3500000 });

      const recordingDone = new Promise((resolve) => {
        recorder.ondataavailable = (ev) => {
          if (ev.data && ev.data.size > 0) chunks.push(ev.data);
        };
        recorder.onstop = () => resolve();
      });

      recorder.start(100);
      const ctx = canvas.getContext('2d');
      const startTime = performance.now();

      await new Promise((resolve) => {
        const step = (now) => {
          const elapsed = (now - startTime) / 1000;
          if (elapsed >= TOTAL_DURATION_SEC) {
            renderYearEndFrame(ctx, TOTAL_DURATION_SEC - 0.05, yearStats);
            setExportProgress(100);
            resolve();
            return;
          }
          renderYearEndFrame(ctx, elapsed, yearStats);
          setExportProgress(Math.min(99, Math.round((elapsed / TOTAL_DURATION_SEC) * 100)));
          requestAnimationFrame(step);
        };
        requestAnimationFrame(step);
      });

      recorder.stop();
      await recordingDone;
      if (exportAudioCtx) {
        try { exportAudioCtx.close(); } catch (_) {}
      }

      const blob = new Blob(chunks, { type: mimeType });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      const safeName = yearStats.athleteName.replace(/[^a-zA-Z0-9_-]+/g, '_');
      a.href = url;
      a.download = `Resumen_${yearStats.summaryYear}_${safeName}.${ext}`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      setTimeout(() => URL.revokeObjectURL(url), 4000);

      setExportDoneMsg(`Video ${musicEnabled ? 'con música ' : ''}descargado (Resumen_${yearStats.summaryYear}_${safeName}.${ext}). ¡Listo para compartir!`);
    } catch (err) {
      if (exportAudioCtx) {
        try { exportAudioCtx.close(); } catch (_) {}
      }
      setExportDoneMsg('No se pudo grabar video en este navegador; usa «Guardar Imagen» como alternativa.');
    } finally {
      setIsExporting(false);
      setIsPlaying(true);
    }
  }, [isExporting, musicEnabled, stopPreviewAudio, yearStats]);

  const handleDownloadPng = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    renderYearEndFrame(ctx, 13.5, yearStats);
    const url = canvas.toDataURL('image/png');
    const a = document.createElement('a');
    const safeName = yearStats.athleteName.replace(/[^a-zA-Z0-9_-]+/g, '_');
    a.href = url;
    a.download = `Resumen_${yearStats.summaryYear}_${safeName}.png`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setExportDoneMsg('Tarjeta resumen guardada en PNG.');
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/85 backdrop-blur-sm flex items-center justify-center p-3 sm:p-4 animate-in fade-in duration-150">
      <div className="bg-slate-900 border border-amber-500/40 rounded-2xl shadow-2xl w-full max-w-2xl h-[84dvh] sm:h-[680px] max-h-[90dvh] flex flex-col overflow-hidden">
        {/* Cabecera fija */}
        <div className="shrink-0 px-5 py-3.5 border-b border-slate-800 bg-slate-950/70 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-amber-500/15 border border-amber-500/35 text-amber-400 flex items-center justify-center shrink-0">
              <Sparkles className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h3 className="text-sm sm:text-base font-black text-white truncate">
                Resumen del Año {yearStats.summaryYear}
              </h3>
              <p className="text-[11px] text-slate-400 truncate">
                Video animado 9:16 con logros, PRs y mensaje motivacional
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-xl text-slate-400 hover:text-white hover:bg-slate-800 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Contenido scrollable */}
        <div className="flex-1 overflow-y-auto custom-scrollbar p-4 sm:p-5 space-y-4">
          {/* Selector de Alcance: Atleta / Grupo / Todo el Gimnasio */}
          <div className="bg-slate-950/70 border border-slate-800 rounded-xl p-2.5 space-y-2.5">
            <div className="grid grid-cols-3 gap-1 bg-slate-900 p-1 rounded-lg border border-slate-800">
              <button
                type="button"
                disabled={isExporting}
                onClick={() => { setScope('athlete'); startMsRef.current = performance.now(); }}
                className={`inline-flex items-center justify-center gap-1.5 py-1.5 px-2 rounded-md text-[11px] font-bold transition-all ${
                  scope === 'athlete' ? 'bg-amber-500 text-slate-950 shadow' : 'text-slate-400 hover:text-white'
                }`}
              >
                <User className="w-3.5 h-3.5 shrink-0" />
                <span>Atleta</span>
              </button>
              <button
                type="button"
                disabled={isExporting || groups.length === 0}
                onClick={() => { setScope('group'); startMsRef.current = performance.now(); }}
                className={`inline-flex items-center justify-center gap-1.5 py-1.5 px-2 rounded-md text-[11px] font-bold transition-all disabled:opacity-40 ${
                  scope === 'group' ? 'bg-sky-600 text-white shadow' : 'text-slate-400 hover:text-white'
                }`}
              >
                <Users className="w-3.5 h-3.5 shrink-0" />
                <span>Grupo</span>
              </button>
              <button
                type="button"
                disabled={isExporting}
                onClick={() => { setScope('gym'); startMsRef.current = performance.now(); }}
                className={`inline-flex items-center justify-center gap-1.5 py-1.5 px-2 rounded-md text-[11px] font-bold transition-all ${
                  scope === 'gym' ? 'bg-emerald-600 text-white shadow' : 'text-slate-400 hover:text-white'
                }`}
              >
                <Building2 className="w-3.5 h-3.5 shrink-0" />
                <span>Gimnasio</span>
              </button>
            </div>

            {scope === 'athlete' && canPickAnyAthlete && athletes.length > 1 && (
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-[11px] font-bold text-slate-400 uppercase flex items-center gap-1.5">
                  <Award className="w-3.5 h-3.5 text-amber-400" />
                  <span>Atleta:</span>
                </span>
                <select
                  value={selectedAthleteId}
                  onChange={e => {
                    setSelectedAthleteId(e.target.value);
                    startMsRef.current = performance.now();
                  }}
                  disabled={isExporting}
                  className="bg-slate-900 border border-slate-700 rounded-lg px-2.5 py-1 text-xs font-bold text-white"
                >
                  {athletes.map(a => (
                    <option key={a.id} value={a.id}>{a.name}</option>
                  ))}
                </select>
              </div>
            )}

            {scope === 'group' && groups.length > 0 && (
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-[11px] font-bold text-slate-400 uppercase flex items-center gap-1.5">
                  <Users className="w-3.5 h-3.5 text-sky-400" />
                  <span>Grupo / Cuadrilla:</span>
                </span>
                <select
                  value={selectedGroupId}
                  onChange={e => {
                    setSelectedGroupId(e.target.value);
                    startMsRef.current = performance.now();
                  }}
                  disabled={isExporting}
                  className="bg-slate-900 border border-slate-700 rounded-lg px-2.5 py-1 text-xs font-bold text-white"
                >
                  {groups.map(g => (
                    <option key={g.id} value={g.id}>{g.name}</option>
                  ))}
                </select>
              </div>
            )}
          </div>

          {exportDoneMsg && (
            <div className="p-3 rounded-xl bg-emerald-950/35 border border-emerald-500/45 text-xs text-emerald-200 flex items-center gap-2 font-bold">
              <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-400" />
              <span>{exportDoneMsg}</span>
            </div>
          )}

          {/* Vista previa 9:16 del video animado */}
          <div className="flex flex-col items-center gap-3">
            <div className="relative rounded-2xl overflow-hidden border border-slate-700 shadow-2xl bg-slate-950 w-[230px] sm:w-[250px] aspect-[9/16]">
              <canvas
                ref={canvasRef}
                width={CANVAS_W}
                height={CANVAS_H}
                className="w-full h-full block"
              />
              {isExporting && (
                <div className="absolute inset-0 bg-slate-950/75 backdrop-blur-xs flex flex-col items-center justify-center gap-2 p-4 text-center">
                  <Loader2 className="w-8 h-8 text-amber-400 animate-spin" />
                  <p className="text-xs font-black text-white">Generando video... {exportProgress}%</p>
                  <p className="text-[10px] text-slate-300">Mantén esta pantalla abierta (~15s)</p>
                </div>
              )}
            </div>

            <div className="flex flex-wrap items-center justify-center gap-2">
              <button
                type="button"
                disabled={isExporting}
                onClick={() => {
                  startMsRef.current = performance.now();
                  setIsPlaying(true);
                  if (musicEnabled) startPreviewAudio();
                }}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-bold border border-slate-700"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Reiniciar</span>
              </button>
              <button
                type="button"
                disabled={isExporting}
                onClick={() => {
                  setIsPlaying(p => {
                    if (p) stopPreviewAudio();
                    else if (musicEnabled) startPreviewAudio();
                    return !p;
                  });
                }}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-bold border border-slate-700"
              >
                <Play className="w-3.5 h-3.5" />
                <span>{isPlaying ? 'Pausar' : 'Reproducir'}</span>
              </button>
              <button
                type="button"
                disabled={isExporting}
                onClick={() => {
                  setMusicEnabled(prev => {
                    const next = !prev;
                    if (!next) {
                      stopPreviewAudio();
                    } else {
                      startMsRef.current = performance.now();
                      setIsPlaying(true);
                      // Iniciar pista tras actualizar estado
                      setTimeout(() => {
                        try {
                          const AudioCtx = window.AudioContext || window.webkitAudioContext;
                          if (!AudioCtx) return;
                          stopPreviewAudio();
                          const ctx = new AudioCtx();
                          previewAudioCtxRef.current = ctx;
                          scheduleYearEndMusic(ctx, ctx.destination, ctx.currentTime + 0.05, TOTAL_DURATION_SEC);
                        } catch (_) {}
                      }, 20);
                    }
                    return next;
                  });
                }}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold border transition-colors ${
                  musicEnabled
                    ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-300'
                    : 'bg-slate-800 border-slate-700 text-slate-400'
                }`}
              >
                {musicEnabled ? <Volume2 className="w-3.5 h-3.5" /> : <VolumeX className="w-3.5 h-3.5" />}
                <span>{musicEnabled ? 'Música: ON' : 'Música: OFF'}</span>
              </button>
            </div>
          </div>
        </div>

        {/* Pie fijo con acciones */}
        <div className="shrink-0 px-5 py-3.5 border-t border-slate-800 bg-slate-950/80 flex flex-wrap items-center justify-between gap-2">
          <button
            type="button"
            disabled={isExporting}
            onClick={handleDownloadPng}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-200 text-xs font-bold"
          >
            <ImageIcon className="w-4 h-4 text-sky-400" />
            <span>Guardar Imagen</span>
          </button>

          <button
            type="button"
            disabled={isExporting}
            onClick={handleExportVideo}
            className="flex-1 sm:flex-initial inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 disabled:opacity-60 text-slate-950 text-xs font-black shadow-lg"
          >
            {isExporting ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                <span>Renderizando {exportProgress}%...</span>
              </>
            ) : (
              <>
                <Download className="w-4 h-4" />
                <span>Descargar Video ({yearStats.summaryYear})</span>
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
};
