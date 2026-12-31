// src/components/power/VideoVbtJumpAnalyzer.jsx
import React, { useState, useRef, useEffect, useCallback, useMemo } from 'react';
import { useApp } from '../../context/AppContext';
import {
  Video,
  Upload,
  Play,
  Pause,
  Square,
  RotateCcw,
  Save,
  CheckCircle2,
  Sliders,
  ChevronLeft,
  ChevronRight,
  ChevronsLeft,
  ChevronsRight,
  RefreshCw,
  AlertCircle,
  Loader2,
  ArrowUpRight,
  Dumbbell,
  Timer,
  Zap,
  Sparkles,
  Trash2,
  Scissors,
  Crosshair,
  Camera,
  MessageSquare,
  Maximize2,
  Ruler,
  Target
} from 'lucide-react';
import { VbtTrajectoryModal } from './VbtTrajectoryModal';
import { requestNativeCameraPermission } from '../../utils/systemNotifications';
import {
  KinoveaPlateTracker,
  analyzeBarbellTrajectory,
  calculateVideoJumpMetrics
} from '../../utils/videoVbtEngine';
import { getVelocityZone } from '../../utils/vbtAnalysis';
import { toLocalISODate } from '../../utils/dateUtils';
import { playBeep, hapticSuccess } from '../../utils/feedback';

const JUMP_TYPES = [
  { id: 'CMJ', group: 'vertical', label: 'CMJ Bilateral', exerciseName: 'Salto Vertical — CMJ (Contramovimiento)' },
  { id: 'SJ', group: 'vertical', label: 'Squat Jump (SJ)', exerciseName: 'Salto Vertical — Squat Jump (SJ)' },
  { id: 'ABALAKOV', group: 'vertical', label: 'Abalakov (Brazos)', exerciseName: 'Salto Vertical — Abalakov (con brazos)' },
  { id: 'DROP_JUMP', group: 'vertical', label: 'Drop Jump (RSI)', exerciseName: 'Salto Vertical — Drop Jump (RSI)' },
  { id: 'CMJ_RIGHT', group: 'unilateral', label: 'CMJ Pierna Derecha', exerciseName: 'Salto CMJ Pierna Derecha (Unilateral)' },
  { id: 'CMJ_LEFT', group: 'unilateral', label: 'CMJ Pierna Izquierda', exerciseName: 'Salto CMJ Pierna Izquierda (Unilateral)' },
  { id: 'SPIKE', group: 'technical', label: 'Salto de Remache', exerciseName: 'Salto Técnico — Remache (Ataque)' },
  { id: 'BLOCK', group: 'technical', label: 'Salto de Bloqueo', exerciseName: 'Salto Técnico — Bloqueo' },
  { id: 'BROAD_JUMP', group: 'technical', label: 'Salto Longitudinal', exerciseName: 'Salto Longitudinal (Horizontal)' }
];

const JUMP_GROUPS = [
  { id: 'vertical', title: 'Verticales' },
  { id: 'unilateral', title: 'Asimetría Unilateral' },
  { id: 'technical', title: 'Técnicos & Longitudinal' }
];

const THROW_TYPES = [
  { id: 'MEDBALL_VERT', axis: 'vertical', label: 'Balón Vertical (Altura)', exerciseName: 'Lanzamiento Balón Medicinal Hacia Arriba (Vertical)' },
  { id: 'MEDBALL_HORIZ', axis: 'horizontal', label: 'Balón Horizontal (Frente)', exerciseName: 'Lanzamiento Balón Medicinal Horizontal (Frente)' },
  { id: 'MEDBALL_BACK', axis: 'horizontal', label: 'Balón Hacia Atrás', exerciseName: 'Lanzamiento Balón Medicinal Hacia Atrás (Overhead Back)' },
  { id: 'KETTLEBELL_VERT', axis: 'vertical', label: 'Kettlebell Altura / Potencia', exerciseName: 'Lanzamiento Kettlebell Vertical (Altura)' }
];

const OPTICAL_REF_PRESETS = [
  { id: 'athlete_height', label: 'Estatura del Atleta', cm: null },
  { id: 'bar_220', label: 'Barra Olímpica (220 cm)', cm: 220 },
  { id: 'cones_200', label: 'Conos en Suelo (200 cm)', cm: 200 },
  { id: 'meter_100', label: 'Referencia 100 cm', cm: 100 }
];

const PLATE_DIAMETERS_M = [
  { label: 'Disco Olímpico (45 cm)', meters: 0.45 },
  { label: 'Disco Mediano (35 cm)', meters: 0.35 },
  { label: 'Disco Pequeño (25 cm)', meters: 0.25 }
];

/**
 * Calcula los márgenes exactos de renderizado de un video con object-contain
 * (portado de calculateVideoRenderBounds en VideoAnalysisScreen.kt de VBT Lab)
 * para que las coordenadas táctiles coincidan 100% incluso en videos verticales con barras negras.
 */
function calculateVideoRenderBounds(boxW, boxH, videoW, videoH) {
  if (!boxW || !boxH || !videoW || !videoH) {
    return { scale: 1, left: 0, top: 0, renderW: boxW || 1, renderH: boxH || 1 };
  }
  const scale = Math.min(boxW / videoW, boxH / videoH);
  const renderW = videoW * scale;
  const renderH = videoH * scale;
  const left = (boxW - renderW) / 2;
  const top = (boxH - renderH) / 2;
  return { scale, left, top, renderW, renderH };
}

export const VideoVbtJumpAnalyzer = ({
  mode = 'barbell', // 'barbell' | 'jump'
  athlete,
  exerciseName,
  loadKg,
  addPowerRecord,
  onRecordSaved
}) => {
  // Video source & playback state
  const [videoUrl, setVideoUrl] = useState(null);
  const [videoMeta, setVideoMeta] = useState({ duration: 0, width: 0, height: 0 });
  const [currentTime, setCurrentTime] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);

  // VBT Lab 3-step workflow for Barbell mode: 'trim' | 'calibrate' | 'results'
  const [vbtStep, setVbtStep] = useState('trim');
  const [trimStartSec, setTrimStartSec] = useState(0);
  const [trimEndSec, setTrimEndSec] = useState(0);

  // Camera recording state
  const [isCameraOpen, setIsCameraOpen] = useState(false);
  const [isRecording, setIsRecording] = useState(false);
  const [recordingSeconds, setRecordingSeconds] = useState(0);
  const [cameraFacing, setCameraFacing] = useState('environment');
  const [cameraError, setCameraError] = useState('');

  // Shared video settings
  const [fps, setFps] = useState(60);
  const [slowMoFactor, setSlowMoFactor] = useState(1);
  const [autoSave, setAutoSave] = useState(false);
  const [savedBanner, setSavedBanner] = useState('');
  const [isSaving, setIsSaving] = useState(false);

  // Kinovea Barbell calibration & analysis state (normalized to REAL video frame [0..1])
  const [plateDiameterM, setPlateDiameterM] = useState(0.45);
  const [calibCenter, setCalibCenter] = useState({ x: 0.5, y: 0.58 });
  const [calibRadiusNorm, setCalibRadiusNorm] = useState(0.11); // normalized to videoWidth
  const [dragMode, setDragMode] = useState(null); // null | 'center' | 'radius'
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [analysisProgress, setAnalysisProgress] = useState(0);
  const [barbellResult, setBarbellResult] = useState(null);
  const [barbellError, setBarbellError] = useState('');
  const [techComment, setTechComment] = useState('');
  const [previewModalOpen, setPreviewModalOpen] = useState(false);

  // Jump frame-by-frame state
  const { powerRecords = [] } = useApp();
  const [jumpType, setJumpType] = useState('CMJ');
  const [contactStartSec, setContactStartSec] = useState(null);
  const [takeoffSec, setTakeoffSec] = useState(null);
  const [landingSec, setLandingSec] = useState(null);
  const [jumpResult, setJumpResult] = useState(null);
  const [jumpSnapshots, setJumpSnapshots] = useState([]);
  const [jumpComment, setJumpComment] = useState('');
  const [horizontalDistCm, setHorizontalDistCm] = useState('');
  const [technicalReachCm, setTechnicalReachCm] = useState('');
  const [sessionJumps, setSessionJumps] = useState({}); // { CMJ, SJ, CMJ_RIGHT, CMJ_LEFT }
  const [isCapturingJumpSnaps, setIsCapturingJumpSnaps] = useState(false);

  // Throw & Optical 2-Point Ruler state (usado en mode === 'throw' y en Salto Longitudinal)
  const [throwType, setThrowType] = useState('MEDBALL_VERT');
  const [opticalRefPreset, setOpticalRefPreset] = useState('athlete_height');
  const [opticalRefCm, setOpticalRefCm] = useState(() => String(Number(athlete?.height) > 100 ? Number(athlete.height) : 175));
  const [rulerStage, setRulerStage] = useState('calib'); // 'calib' | 'measure'
  const [calibP1, setCalibP1] = useState(null); // { x, y } normalized [0..1]
  const [calibP2, setCalibP2] = useState(null);
  const [measP1, setMeasP1] = useState(null); // { x, y, t }
  const [measP2, setMeasP2] = useState(null);
  const [throwComment, setThrowComment] = useState('');
  const [throwSnapshots, setThrowSnapshots] = useState([]);

  const isOpticalRulerActive = mode === 'throw' || (mode === 'jump' && jumpType === 'BROAD_JUMP');
  const activeThrowMeta = THROW_TYPES.find(t => t.id === throwType) || THROW_TYPES[0];
  const rulerAxis = mode === 'throw' ? activeThrowMeta.axis : 'horizontal';

  useEffect(() => {
    if (opticalRefPreset === 'athlete_height') {
      const h = Number(athlete?.height);
      setOpticalRefCm(String(h > 100 && h < 240 ? h : 175));
    } else {
      const found = OPTICAL_REF_PRESETS.find(p => p.id === opticalRefPreset);
      if (found?.cm) setOpticalRefCm(String(found.cm));
    }
  }, [opticalRefPreset, athlete?.height]);

  // Cálculo óptico de distancia/altura con regla de 2 puntos
  const opticalResult = useMemo(() => {
    const refCm = parseFloat(opticalRefCm) || 0;
    if (!calibP1 || !calibP2 || !measP1 || !measP2 || refCm <= 0 || !videoMeta.width || !videoMeta.height) {
      return null;
    }
    const calibDxPx = (calibP2.x - calibP1.x) * videoMeta.width;
    const calibDyPx = (calibP2.y - calibP1.y) * videoMeta.height;
    const calibLenPx = Math.hypot(calibDxPx, calibDyPx);
    if (calibLenPx < 8) return null;

    const cmPerPx = refCm / calibLenPx;
    const measDxPx = Math.abs(measP2.x - measP1.x) * videoMeta.width;
    const measDyPx = Math.abs(measP2.y - measP1.y) * videoMeta.height;
    const measTotalPx = Math.hypot(measDxPx, measDyPx);

    const primaryPx = rulerAxis === 'vertical' ? measDyPx : measDxPx;
    const distanceCm = Math.round(primaryPx * cmPerPx * 10) / 10;
    const totalVectorCm = Math.round(measTotalPx * cmPerPx * 10) / 10;
    const distanceM = Math.round((distanceCm / 100) * 100) / 100;

    const safeSlowMo = Math.max(0.25, Number(slowMoFactor) || 1);
    const dtSec = Math.abs((measP2.t || 0) - (measP1.t || 0)) / safeSlowMo;
    const flightTimeMs = dtSec > 0.04 ? Math.round(dtSec * 1000) : null;
    const velocityMs = rulerAxis === 'vertical'
      ? Math.round(Math.sqrt(2 * 9.81 * (distanceCm / 100)) * 100) / 100
      : (dtSec > 0.05 ? Math.round(((distanceCm / 100) / dtSec) * 100) / 100 : null);

    return {
      distanceCm,
      distanceM,
      totalVectorCm,
      flightTimeMs,
      velocityMs,
      axis: rulerAxis,
      refCm
    };
  }, [calibP1, calibP2, measP1, measP2, opticalRefCm, videoMeta.width, videoMeta.height, rulerAxis, slowMoFactor]);

  // Sincronizar automáticamente la distancia óptica medida al campo de Salto Longitudinal
  useEffect(() => {
    if (mode === 'jump' && jumpType === 'BROAD_JUMP' && opticalResult?.distanceCm > 0) {
      setHorizontalDistCm(String(opticalResult.distanceCm));
    }
  }, [mode, jumpType, opticalResult?.distanceCm]);

  // DOM & media refs
  const liveVideoRef = useRef(null);
  const nativeCamInputRef = useRef(null);
  const playbackVideoRef = useRef(null);
  const overlayCanvasRef = useRef(null);
  const workCanvasRef = useRef(null);
  const fileInputRef = useRef(null);
  const streamRef = useRef(null);
  const recorderRef = useRef(null);
  const recordedChunksRef = useRef([]);
  const recordTimerRef = useRef(null);
  const cancelAnalysisRef = useRef(false);
  const lastAutoSavedKeyRef = useRef('');

  useEffect(() => {
    return () => {
      stopCameraStream();
      if (videoUrl) URL.revokeObjectURL(videoUrl);
    };
  }, []);

  useEffect(() => {
    setSavedBanner('');
    setBarbellError('');
  }, [mode, athlete?.id]);

  // Recalculate jump metrics whenever timestamps or settings change
  useEffect(() => {
    if (mode !== 'jump') return;
    if (takeoffSec == null || landingSec == null) {
      setJumpResult(null);
      return;
    }
    const bw = Number(athlete?.weight) > 0 ? Number(athlete.weight) : 75;
    const res = calculateVideoJumpMetrics({
      takeoffSec,
      landingSec,
      contactStartSec: jumpType === 'DROP_JUMP' ? contactStartSec : null,
      slowMoFactor,
      bodyWeightKg: bw,
      jumpType
    });
    setJumpResult(res);
  }, [mode, takeoffSec, landingSec, contactStartSec, slowMoFactor, jumpType, athlete?.weight]);

  useEffect(() => {
    if (!autoSave || mode !== 'jump' || !jumpResult || jumpResult.error || !athlete?.id) return;
    const key = `jump_${athlete.id}_${jumpType}_${jumpResult.flightTimeMs}_${jumpResult.heightCm}`;
    if (lastAutoSavedKeyRef.current === key) return;
    lastAutoSavedKeyRef.current = key;
    handleSaveJumpRecord(jumpResult);
  }, [autoSave, mode, jumpResult, athlete?.id, jumpType]);

  const stopCameraStream = () => {
    if (recordTimerRef.current) {
      clearInterval(recordTimerRef.current);
      recordTimerRef.current = null;
    }
    if (recorderRef.current && recorderRef.current.state !== 'inactive') {
      try { recorderRef.current.stop(); } catch (_) {}
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach(t => t.stop());
      streamRef.current = null;
    }
    setIsRecording(false);
    setIsCameraOpen(false);
  };

  useEffect(() => {
    if (isCameraOpen && streamRef.current && liveVideoRef.current) {
      liveVideoRef.current.srcObject = streamRef.current;
      liveVideoRef.current.play().catch(() => {});
    }
  }, [isCameraOpen]);

  const startCameraPreview = async (facing = cameraFacing) => {
    setCameraError('');
    stopCameraStream();
    try {
      const granted = await requestNativeCameraPermission();
      if (!granted) {
        setCameraError('Permiso de cámara denegado. Actívalo en Ajustes de Android > Máxima Potencia > Permisos > Cámara, o usa «Cámara Nativa».');
        return;
      }

      if (!navigator.mediaDevices || typeof navigator.mediaDevices.getUserMedia !== 'function') {
        setCameraError('Este dispositivo no permite cámara en vivo dentro de la app. Usa «Cámara Nativa» o «Subir Video».');
        return;
      }

      const attempts = [
        {
          video: {
            facingMode: { ideal: facing },
            width: { ideal: 1280 },
            height: { ideal: 720 }
          },
          audio: false
        },
        {
          video: { facingMode: facing },
          audio: false
        },
        {
          video: true,
          audio: false
        }
      ];

      let stream = null;
      let lastErr = null;
      for (const constraints of attempts) {
        try {
          stream = await navigator.mediaDevices.getUserMedia(constraints);
          if (stream) break;
        } catch (e) {
          lastErr = e;
          if (e?.name === 'NotAllowedError' || e?.name === 'PermissionDeniedError') {
            break;
          }
        }
      }

      if (!stream) {
        throw lastErr || new Error('No se pudo iniciar la cámara');
      }

      streamRef.current = stream;
      setIsCameraOpen(true);
      requestAnimationFrame(() => {
        if (liveVideoRef.current && streamRef.current) {
          liveVideoRef.current.srcObject = streamRef.current;
          liveVideoRef.current.play().catch(() => {});
        }
      });
    } catch (err) {
      const detail = err?.name === 'NotAllowedError'
        ? 'Permiso de cámara bloqueado por el sistema.'
        : (err?.name === 'NotFoundError' ? 'No se detectó cámara disponible.' : 'No se pudo abrir la cámara en vivo.');
      setCameraError(`${detail} Puedes usar «Cámara Nativa» o «Subir Video» desde tu galería.`);
    }
  };

  const handleToggleCameraFacing = () => {
    const next = cameraFacing === 'environment' ? 'user' : 'environment';
    setCameraFacing(next);
    if (isCameraOpen) startCameraPreview(next);
  };

  const handleStartRecording = () => {
    if (!streamRef.current) return;
    recordedChunksRef.current = [];
    const mimeCandidates = [
      'video/webm;codecs=vp9',
      'video/webm;codecs=vp8',
      'video/webm',
      'video/mp4'
    ];
    const mimeType = mimeCandidates.find(m => typeof MediaRecorder !== 'undefined' && MediaRecorder.isTypeSupported(m)) || '';
    try {
      const recorder = new MediaRecorder(streamRef.current, mimeType ? { mimeType } : undefined);
      recorder.ondataavailable = (ev) => {
        if (ev.data && ev.data.size > 0) recordedChunksRef.current.push(ev.data);
      };
      recorder.onstop = () => {
        const blob = new Blob(recordedChunksRef.current, { type: mimeType || 'video/webm' });
        const url = URL.createObjectURL(blob);
        loadNewVideoUrl(url);
        stopCameraStream();
      };
      recorderRef.current = recorder;
      recorder.start(100);
      setIsRecording(true);
      setRecordingSeconds(0);
      playBeep(880, 0.1);
      recordTimerRef.current = setInterval(() => {
        setRecordingSeconds(s => s + 1);
      }, 1000);
    } catch (err) {
      setCameraError('Este navegador no soporta grabación directa. Graba con la cámara de tu teléfono y súbelo con «Subir Video».');
    }
  };

  const handleStopRecording = () => {
    playBeep(520, 0.12);
    if (recorderRef.current && recorderRef.current.state !== 'inactive') {
      recorderRef.current.stop();
    }
  };

  const loadNewVideoUrl = (url) => {
    if (videoUrl) URL.revokeObjectURL(videoUrl);
    setVideoUrl(url);
    setCurrentTime(0);
    setTrimStartSec(0);
    setTrimEndSec(0);
    setVbtStep('trim');
    setIsPlaying(false);
    setBarbellResult(null);
    setBarbellError('');
    setTechComment('');
    setPreviewModalOpen(false);
    setContactStartSec(null);
    setTakeoffSec(null);
    setLandingSec(null);
    setJumpResult(null);
    setJumpSnapshots([]);
    setJumpComment('');
    setCalibP1(null);
    setCalibP2(null);
    setMeasP1(null);
    setMeasP2(null);
    setRulerStage('calib');
    setThrowSnapshots([]);
    setThrowComment('');
    setSavedBanner('');
  };

  const handleFileSelected = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const url = URL.createObjectURL(file);
    loadNewVideoUrl(url);
    stopCameraStream();
    e.target.value = '';
  };

  // Dibujar retícula Kinovea (VBT Lab) o trayectoria + HUD en vivo alineados al frame real del video
  const drawOverlay = useCallback(() => {
    const video = playbackVideoRef.current;
    const canvas = overlayCanvasRef.current;
    if (!video || !canvas || !video.videoWidth) return;

    const rect = canvas.getBoundingClientRect();
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const cw = Math.max(1, Math.round(rect.width * dpr));
    const ch = Math.max(1, Math.round(rect.height * dpr));
    if (canvas.width !== cw || canvas.height !== ch) {
      canvas.width = cw;
      canvas.height = ch;
    }

    const ctx = canvas.getContext('2d');
    ctx.clearRect(0, 0, cw, ch);

    const bounds = calculateVideoRenderBounds(cw, ch, video.videoWidth, video.videoHeight);
    const toScreenX = (nx) => bounds.left + nx * bounds.renderW;
    const toScreenY = (ny) => bounds.top + ny * bounds.renderH;

    // 0) Regla Óptica de 2 Puntos (para Lanzamientos y Salto Longitudinal)
    if (isOpticalRulerActive) {
      ctx.save();
      // Línea de calibración (Cian)
      if (calibP1) {
        const x1 = toScreenX(calibP1.x);
        const y1 = toScreenY(calibP1.y);
        ctx.fillStyle = '#00FFCC';
        ctx.beginPath();
        ctx.arc(x1, y1, 6 * dpr, 0, Math.PI * 2);
        ctx.fill();
        if (calibP2) {
          const x2 = toScreenX(calibP2.x);
          const y2 = toScreenY(calibP2.y);
          ctx.strokeStyle = '#00FFCC';
          ctx.lineWidth = 2.5 * dpr;
          ctx.setLineDash([6 * dpr, 4 * dpr]);
          ctx.beginPath();
          ctx.moveTo(x1, y1);
          ctx.lineTo(x2, y2);
          ctx.stroke();
          ctx.setLineDash([]);

          ctx.fillStyle = '#00FFCC';
          ctx.beginPath();
          ctx.arc(x2, y2, 6 * dpr, 0, Math.PI * 2);
          ctx.fill();

          const mx = (x1 + x2) / 2;
          const my = (y1 + y2) / 2;
          const txt = `Ref: ${opticalRefCm} cm`;
          ctx.font = `800 ${11 * dpr}px monospace`;
          const tw = ctx.measureText(txt).width + 14 * dpr;
          ctx.fillStyle = 'rgba(2, 6, 23, 0.85)';
          ctx.beginPath();
          ctx.roundRect(mx - tw / 2, my - 11 * dpr, tw, 22 * dpr, 6 * dpr);
          ctx.fill();
          ctx.fillStyle = '#00FFCC';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(txt, mx, my);
        }
      }

      // Línea de medición (Ámbar / Verde)
      if (measP1) {
        const x1 = toScreenX(measP1.x);
        const y1 = toScreenY(measP1.y);
        ctx.fillStyle = '#f59e0b';
        ctx.beginPath();
        ctx.arc(x1, y1, 7 * dpr, 0, Math.PI * 2);
        ctx.fill();
        if (measP2) {
          const x2 = toScreenX(measP2.x);
          const y2 = toScreenY(measP2.y);
          ctx.strokeStyle = '#10b981';
          ctx.lineWidth = 3 * dpr;
          ctx.beginPath();
          ctx.moveTo(x1, y1);
          ctx.lineTo(x2, y2);
          ctx.stroke();

          ctx.fillStyle = '#10b981';
          ctx.beginPath();
          ctx.arc(x2, y2, 7 * dpr, 0, Math.PI * 2);
          ctx.fill();

          if (opticalResult) {
            const mx = (x1 + x2) / 2;
            const my = (y1 + y2) / 2 - 18 * dpr;
            const txt = `${opticalResult.distanceCm} cm (${opticalResult.distanceM} m)`;
            ctx.font = `900 ${12 * dpr}px monospace`;
            const tw = ctx.measureText(txt).width + 18 * dpr;
            ctx.fillStyle = 'rgba(2, 6, 23, 0.90)';
            ctx.strokeStyle = '#10b981';
            ctx.lineWidth = 1.4 * dpr;
            ctx.beginPath();
            ctx.roundRect(mx - tw / 2, my - 13 * dpr, tw, 26 * dpr, 7 * dpr);
            ctx.fill();
            ctx.stroke();
            ctx.fillStyle = '#34d399';
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText(txt, mx, my);
          }
        }
      }
      ctx.restore();
      return;
    }

    if (mode !== 'barbell') return;

    // 1) Resultados: Trayectoria + círculo siguiendo el disco + HUD VBT Lab
    if (vbtStep === 'results' && barbellResult?.samples?.length > 1) {
      ctx.save();
      ctx.lineWidth = Math.max(2.5 * dpr, bounds.renderW * 0.008);
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      for (let i = 1; i < barbellResult.samples.length; i++) {
        const prev = barbellResult.samples[i - 1];
        const curr = barbellResult.samples[i];
        const isUp = curr.vy > 0.08;
        ctx.strokeStyle = isUp ? '#00FFCC' : '#f59e0b';
        ctx.beginPath();
        ctx.moveTo(toScreenX(prev.x), toScreenY(prev.y));
        ctx.lineTo(toScreenX(curr.x), toScreenY(curr.y));
        ctx.stroke();
      }

      // Punto activo en el cuadro actual
      let activePt = barbellResult.samples[barbellResult.samples.length - 1];
      for (let i = 0; i < barbellResult.samples.length; i++) {
        if (barbellResult.samples[i].videoTime >= currentTime) {
          activePt = barbellResult.samples[i];
          break;
        }
      }
      const ax = toScreenX(activePt.x);
      const ay = toScreenY(activePt.y);
      const ar = calibRadiusNorm * bounds.renderW;

      ctx.strokeStyle = '#00FFCC';
      ctx.lineWidth = 2.5 * dpr;
      ctx.beginPath();
      ctx.arc(ax, ay, ar, 0, Math.PI * 2);
      ctx.stroke();

      ctx.fillStyle = '#00FFCC';
      ctx.beginPath();
      ctx.arc(ax, ay, 4.5 * dpr, 0, Math.PI * 2);
      ctx.fill();

      // HUD Superior estilo VBT Lab dentro del video
      const hudX = bounds.left + 10 * dpr;
      const hudY = bounds.top + 10 * dpr;
      const hudW = Math.min(bounds.renderW - 20 * dpr, 240 * dpr);
      const hudH = 50 * dpr;
      ctx.fillStyle = 'rgba(2, 6, 23, 0.80)';
      ctx.strokeStyle = 'rgba(0, 255, 204, 0.45)';
      ctx.lineWidth = 1.2 * dpr;
      ctx.beginPath();
      ctx.roundRect(hudX, hudY, hudW, hudH, 10 * dpr);
      ctx.fill();
      ctx.stroke();

      const liveVy = Math.max(0, activePt.vy || 0).toFixed(2);
      ctx.fillStyle = '#00FFCC';
      ctx.font = `900 ${14 * dpr}px monospace`;
      ctx.textAlign = 'left';
      ctx.textBaseline = 'top';
      ctx.fillText(`VEL: ${liveVy} m/s`, hudX + 10 * dpr, hudY + 8 * dpr);

      ctx.fillStyle = '#cbd5e1';
      ctx.font = `700 ${10.5 * dpr}px sans-serif`;
      const summaryTxt = barbellResult.summary
        ? `${barbellResult.model.usesPeak ? 'VP' : 'VMP'}: ${barbellResult.summary.primaryVelocity} m/s · ROM ${barbellResult.summary.avgRomCm} cm`
        : '';
      ctx.fillText(summaryTxt, hudX + 10 * dpr, hudY + 29 * dpr);
      ctx.restore();
      return;
    }

    // 2) Calibración estilo KinoveaCircleReticleCanvas (VBT Lab)
    if (vbtStep === 'calibrate') {
      const cx = toScreenX(calibCenter.x);
      const cy = toScreenY(calibCenter.y);
      const r = Math.max(14 * dpr, calibRadiusNorm * bounds.renderW);

      ctx.save();
      // Relleno translúcido cian
      ctx.fillStyle = 'rgba(0, 255, 204, 0.18)';
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.fill();

      // Borde circular exterior cian
      ctx.strokeStyle = '#00FFCC';
      ctx.lineWidth = 2.5 * dpr;
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.stroke();

      // Retícula central (buje)
      ctx.strokeStyle = '#f59e0b';
      ctx.lineWidth = 2 * dpr;
      const cross = Math.max(10 * dpr, r * 0.25);
      ctx.beginPath();
      ctx.moveTo(cx - cross, cy);
      ctx.lineTo(cx + cross, cy);
      ctx.moveTo(cx, cy - cross);
      ctx.lineTo(cx, cy + cross);
      ctx.stroke();

      // Tirador amarillo en el borde derecho para redimensionar con el dedo/mouse
      const handleX = cx + r;
      const handleY = cy;
      ctx.fillStyle = '#facc15';
      ctx.strokeStyle = '#020617';
      ctx.lineWidth = 2 * dpr;
      ctx.beginPath();
      ctx.arc(handleX, handleY, 8 * dpr, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Etiqueta de diámetro calibrado
      const label = `Disco ${Math.round(plateDiameterM * 100)} cm`;
      ctx.font = `800 ${11 * dpr}px monospace`;
      const tw = ctx.measureText(label).width + 16 * dpr;
      const th = 22 * dpr;
      const ty = Math.max(bounds.top + 6 * dpr, cy - r - th - 8 * dpr);
      ctx.fillStyle = 'rgba(2, 6, 23, 0.85)';
      ctx.beginPath();
      ctx.roundRect(cx - tw / 2, ty, tw, th, 6 * dpr);
      ctx.fill();
      ctx.fillStyle = '#00FFCC';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(label, cx, ty + th / 2);
      ctx.restore();
    }
  }, [mode, vbtStep, calibCenter, calibRadiusNorm, plateDiameterM, barbellResult, currentTime, isOpticalRulerActive, calibP1, calibP2, measP1, measP2, opticalRefCm, opticalResult]);

  useEffect(() => {
    drawOverlay();
  }, [drawOverlay, currentTime, videoMeta]);

  // Conversión exacta de puntero a coordenadas normalizadas del video (respetando object-contain)
  const pointerToVideoNorm = (e) => {
    const canvas = overlayCanvasRef.current;
    const video = playbackVideoRef.current;
    if (!canvas || !video || !video.videoWidth) return null;
    const rect = canvas.getBoundingClientRect();
    const clientX = e.touches ? e.touches[0].clientX : e.clientX;
    const clientY = e.touches ? e.touches[0].clientY : e.clientY;
    const sx = clientX - rect.left;
    const sy = clientY - rect.top;
    const bounds = calculateVideoRenderBounds(rect.width, rect.height, video.videoWidth, video.videoHeight);
    const nx = (sx - bounds.left) / bounds.renderW;
    const ny = (sy - bounds.top) / bounds.renderH;
    return { sx, sy, nx, ny, bounds };
  };

  const handlePointerDown = (e) => {
    // Regla óptica 2 puntos para Lanzamientos y Salto Longitudinal
    if (isOpticalRulerActive) {
      const pt = pointerToVideoNorm(e);
      if (!pt) return;
      const clampedX = Math.max(0.01, Math.min(0.99, pt.nx));
      const clampedY = Math.max(0.01, Math.min(0.99, pt.ny));
      if (rulerStage === 'calib') {
        if (!calibP1 || (calibP1 && calibP2)) {
          setCalibP1({ x: clampedX, y: clampedY });
          setCalibP2(null);
          playBeep(640, 0.05);
        } else {
          setCalibP2({ x: clampedX, y: clampedY });
          setRulerStage('measure');
          playBeep(840, 0.07);
        }
      } else {
        if (!measP1 || (measP1 && measP2)) {
          setMeasP1({ x: clampedX, y: clampedY, t: currentTime });
          setMeasP2(null);
          playBeep(740, 0.05);
        } else {
          setMeasP2({ x: clampedX, y: clampedY, t: currentTime });
          playBeep(980, 0.09);
        }
      }
      return;
    }

    if (mode !== 'barbell' || vbtStep !== 'calibrate' || isAnalyzing) return;
    const pt = pointerToVideoNorm(e);
    if (!pt) return;
    const cx = pt.bounds.left + calibCenter.x * pt.bounds.renderW;
    const cy = pt.bounds.top + calibCenter.y * pt.bounds.renderH;
    const r = calibRadiusNorm * pt.bounds.renderW;
    const distToHandle = Math.hypot(pt.sx - (cx + r), pt.sy - cy);
    if (distToHandle <= 26) {
      setDragMode('radius');
    } else {
      setDragMode('center');
      setCalibCenter({
        x: Math.max(0.05, Math.min(0.95, pt.nx)),
        y: Math.max(0.05, Math.min(0.95, pt.ny))
      });
    }
  };

  const handlePointerMove = (e) => {
    if (!dragMode || mode !== 'barbell' || vbtStep !== 'calibrate' || isAnalyzing) return;
    const pt = pointerToVideoNorm(e);
    if (!pt) return;
    if (dragMode === 'radius') {
      const cx = pt.bounds.left + calibCenter.x * pt.bounds.renderW;
      const cy = pt.bounds.top + calibCenter.y * pt.bounds.renderH;
      const newR = Math.hypot(pt.sx - cx, pt.sy - cy) / pt.bounds.renderW;
      setCalibRadiusNorm(Math.max(0.03, Math.min(0.35, newR)));
    } else {
      setCalibCenter({
        x: Math.max(0.05, Math.min(0.95, pt.nx)),
        y: Math.max(0.05, Math.min(0.95, pt.ny))
      });
    }
  };

  const seekTo = (targetSec) => {
    const video = playbackVideoRef.current;
    if (!video || !videoMeta.duration) return;
    const clamped = Math.max(0, Math.min(videoMeta.duration, targetSec));
    video.pause();
    setIsPlaying(false);
    video.currentTime = clamped;
    setCurrentTime(clamped);
  };

  const stepFrames = (deltaFrames) => {
    const step = 1 / Math.max(15, fps);
    seekTo(currentTime + deltaFrames * step);
  };

  const togglePlay = () => {
    const video = playbackVideoRef.current;
    if (!video) return;
    if (video.paused) {
      if (mode === 'barbell' && trimEndSec > trimStartSec && (video.currentTime < trimStartSec || video.currentTime >= trimEndSec)) {
        video.currentTime = trimStartSec;
      }
      video.play().catch(() => {});
      setIsPlaying(true);
    } else {
      video.pause();
      setIsPlaying(false);
    }
  };

  // Ejecutar análisis automático Kinovea estrictamente entre trimStartSec y trimEndSec
  const handleAnalyzeBarbell = async () => {
    const video = playbackVideoRef.current;
    if (!video || !videoMeta.duration || !video.videoWidth) return;

    video.pause();
    setIsPlaying(false);
    setIsAnalyzing(true);
    setAnalysisProgress(0);
    setBarbellError('');
    setBarbellResult(null);
    setSavedBanner('');
    cancelAnalysisRef.current = false;

    try {
      const scale = Math.min(1, 480 / video.videoWidth);
      const w = Math.max(160, Math.round(video.videoWidth * scale));
      const h = Math.max(120, Math.round(video.videoHeight * scale));

      let workCanvas = workCanvasRef.current;
      if (!workCanvas) {
        workCanvas = document.createElement('canvas');
        workCanvasRef.current = workCanvas;
      }
      workCanvas.width = w;
      workCanvas.height = h;
      const wCtx = workCanvas.getContext('2d', { willReadFrequently: true });

      const startSec = Math.max(0, trimStartSec);
      const endSec = trimEndSec > startSec + 0.2 ? Math.min(videoMeta.duration, trimEndSec) : videoMeta.duration;
      const span = endSec - startSec;
      if (span < 0.25) {
        setBarbellError('El rango recortado es demasiado corto. Amplía Inicio/Fin antes de analizar.');
        setIsAnalyzing(false);
        return;
      }

      const sampleRate = Math.min(30, Math.max(18, Math.round(260 / Math.max(1, span))));
      const dtVideo = 1 / sampleRate;
      const totalSteps = Math.max(6, Math.floor(span / dtVideo));

      const seekFrame = (t) =>
        new Promise((resolve) => {
          const onSeeked = () => {
            video.removeEventListener('seeked', onSeeked);
            resolve();
          };
          video.addEventListener('seeked', onSeeked, { once: true });
          video.currentTime = Math.min(endSec, t);
        });

      await seekFrame(startSec);
      wCtx.drawImage(video, 0, 0, w, h);
      const firstImg = wCtx.getImageData(0, 0, w, h);

      const tracker = new KinoveaPlateTracker();
      const initX = calibCenter.x * w;
      const initY = calibCenter.y * h;
      const initR = calibRadiusNorm * w;
      tracker.initialize(firstImg, initX, initY, initR);

      const metersPerPixel = plateDiameterM / (2 * initR);
      const rawPoints = [{ x: initX, y: initY, t: 0, videoTime: startSec }];

      for (let step = 1; step <= totalSteps; step++) {
        if (cancelAnalysisRef.current) break;
        const tVideo = startSec + step * dtVideo;
        await seekFrame(tVideo);
        wCtx.drawImage(video, 0, 0, w, h);
        const img = wCtx.getImageData(0, 0, w, h);

        const realDt = dtVideo / Math.max(0.25, Number(slowMoFactor) || 1);
        const pt = tracker.trackFrame(img, realDt);
        if (pt) {
          rawPoints.push({
            x: pt.x,
            y: pt.y,
            t: (step * dtVideo) / Math.max(0.25, Number(slowMoFactor) || 1),
            videoTime: tVideo
          });
        }
        if (step % 3 === 0 || step === totalSteps) {
          setAnalysisProgress(Math.round((step / totalSteps) * 100));
          setCurrentTime(tVideo);
        }
      }

      if (cancelAnalysisRef.current) {
        setIsAnalyzing(false);
        return;
      }

      const analyzed = analyzeBarbellTrajectory(rawPoints, metersPerPixel, exerciseName);
      const normSamples = analyzed.samples.map((s, idx) => ({
        ...s,
        x: s.x / w,
        y: s.y / h,
        videoTime: rawPoints[idx]?.videoTime ?? startSec
      }));

      // Capturar 3 imágenes clave (1. Inicio, 2. Velocidad Peak, 3. Recepción) con trayectoria completa dibujada
      let trajectorySnapshots = [];
      const kf = analyzed.summary?.keyframeIndices;
      if (kf && normSamples.length > 2) {
        const snapCanvas = document.createElement('canvas');
        const maxSide = 520;
        const vidW = video.videoWidth || w;
        const vidH = video.videoHeight || h;
        const snapScale = Math.min(1, maxSide / Math.max(vidW, vidH));
        const sw = Math.max(160, Math.round(vidW * snapScale));
        const sh = Math.max(160, Math.round(vidH * snapScale));
        snapCanvas.width = sw;
        snapCanvas.height = sh;
        const sCtx = snapCanvas.getContext('2d');

        const isDlpLift = Boolean(analyzed.model?.usesPeak);
        const phases = [
          {
            key: 'start',
            shortLabel: 'Inicio',
            label: 'Posición de Inicio',
            idx: Math.max(0, Math.min(normSamples.length - 1, kf.startIdx)),
            accent: '#38bdf8'
          },
          {
            key: 'peak',
            shortLabel: 'Vel. Peak',
            label: isDlpLift ? 'Velocidad Peak (VP)' : 'Máxima Aceleración (VP)',
            idx: Math.max(0, Math.min(normSamples.length - 1, kf.peakIdx)),
            accent: '#f59e0b'
          },
          {
            key: 'catch',
            shortLabel: 'Recepción',
            label: isDlpLift ? 'Recepción / Fijación' : 'Bloqueo / Fin Concéntrico',
            idx: Math.max(0, Math.min(normSamples.length - 1, kf.catchIdx)),
            accent: '#10b981'
          }
        ];

        for (let pIdx = 0; pIdx < phases.length; pIdx++) {
          const ph = phases[pIdx];
          const sample = normSamples[ph.idx];
          if (!sample) continue;
          await seekFrame(sample.videoTime);
          sCtx.clearRect(0, 0, sw, sh);
          sCtx.drawImage(video, 0, 0, sw, sh);

          // Dibujar trayectoria completa de la barra (cian ascenso, ámbar descenso/recepción)
          sCtx.save();
          sCtx.lineWidth = Math.max(2.5, sw * 0.0085);
          sCtx.lineCap = 'round';
          sCtx.lineJoin = 'round';
          for (let i = 1; i < normSamples.length; i++) {
            const prev = normSamples[i - 1];
            const curr = normSamples[i];
            const isPastOrCurrent = i <= ph.idx;
            const isUp = curr.vy > 0.08;
            sCtx.globalAlpha = isPastOrCurrent ? 0.95 : 0.35;
            sCtx.strokeStyle = isUp ? '#00FFCC' : '#f59e0b';
            sCtx.beginPath();
            sCtx.moveTo(prev.x * sw, prev.y * sh);
            sCtx.lineTo(curr.x * sw, curr.y * sh);
            sCtx.stroke();
          }
          sCtx.globalAlpha = 1;

          // Círculo y punto del disco en este instante
          const cx = sample.x * sw;
          const cy = sample.y * sh;
          const cr = Math.max(12, calibRadiusNorm * sw);
          sCtx.strokeStyle = ph.accent;
          sCtx.lineWidth = 2.5;
          sCtx.beginPath();
          sCtx.arc(cx, cy, cr, 0, Math.PI * 2);
          sCtx.stroke();

          sCtx.fillStyle = ph.accent;
          sCtx.beginPath();
          sCtx.arc(cx, cy, 4.5, 0, Math.PI * 2);
          sCtx.fill();

          // Etiqueta superior izquierda
          const velVal = Math.max(0, Number(sample.vy) || 0);
          const badgeTitle = `${pIdx + 1}. ${ph.shortLabel.toUpperCase()} · ${velVal.toFixed(2)} m/s`;
          const badgeSub = `${exerciseName || 'VBT'} · ${loadKg || 0} kg · ROM ${analyzed.summary.avgRomCm} cm`;
          const boxW = Math.min(sw - 16, 230);
          const boxH = 42;
          sCtx.fillStyle = 'rgba(2, 6, 23, 0.84)';
          sCtx.strokeStyle = ph.accent;
          sCtx.lineWidth = 1.2;
          sCtx.beginPath();
          sCtx.roundRect(8, 8, boxW, boxH, 8);
          sCtx.fill();
          sCtx.stroke();

          sCtx.fillStyle = ph.accent;
          sCtx.font = 'bold 12px monospace';
          sCtx.textAlign = 'left';
          sCtx.textBaseline = 'top';
          sCtx.fillText(badgeTitle, 16, 14);

          sCtx.fillStyle = '#e2e8f0';
          sCtx.font = 'bold 10px sans-serif';
          sCtx.fillText(badgeSub.slice(0, 34), 16, 31);
          sCtx.restore();

          trajectorySnapshots.push({
            key: ph.key,
            shortLabel: ph.shortLabel,
            label: ph.label,
            timeSec: Math.round((sample.t || 0) * 100) / 100,
            velocity: Math.round(velVal * 100) / 100,
            imageDataUrl: snapCanvas.toDataURL('image/jpeg', 0.66)
          });
        }
        // Dejar el video posicionado en el instante de Velocidad Peak para la vista en vivo
        const peakSample = normSamples[kf.peakIdx] || normSamples[0];
        if (peakSample) {
          await seekFrame(peakSample.videoTime);
          setCurrentTime(peakSample.videoTime);
        }
      }

      // Trayectoria compacta (máx 65 puntos) para referencia numérica
      const stride = Math.max(1, Math.ceil(normSamples.length / 65));
      const compactBarPath = normSamples
        .filter((_, idx) => idx % stride === 0 || idx === normSamples.length - 1)
        .map(pt => ({
          x: Math.round(pt.x * 1000) / 1000,
          y: Math.round(pt.y * 1000) / 1000,
          vy: Math.round((pt.vy || 0) * 100) / 100
        }));

      const fullResult = {
        ...analyzed,
        samples: normSamples,
        trajectorySnapshots,
        barPath: compactBarPath
      };
      setBarbellResult(fullResult);
      setVbtStep('results');

      if (!fullResult.summary) {
        setBarbellError('No se detectó una fase concéntrica clara (>18 cm). Verifica el recorte y que el círculo cian calce exacto en el disco.');
      } else {
        hapticSuccess();
        playBeep(980, 0.12);
        if (autoSave && athlete?.id) {
          await handleSaveBarbellRecord(fullResult);
        }
      }
    } catch (err) {
      setBarbellError('Error al analizar el video. Prueba recortando el clip a solo los segundos del levantamiento.');
    } finally {
      setIsAnalyzing(false);
    }
  };

  const handleSaveBarbellRecord = async (resultObj = barbellResult) => {
    if (!athlete?.id || !resultObj?.summary || !addPowerRecord) return;
    setIsSaving(true);
    try {
      const s = resultObj.summary;
      const isDlp = Boolean(resultObj.model?.usesPeak);
      const cleanComment = (techComment || '').trim();
      const baseSummaryNote = isDlp
        ? `Video VBT DLP (${s.repCount} rep${s.repCount > 1 ? 's' : ''} · VP ${s.bestPeak} m/s · VMP ${s.bestMean} m/s · ROM ${s.avgRomCm} cm)`
        : `Video VBT (${s.repCount} rep${s.repCount > 1 ? 's' : ''} · VMP ${s.bestMean} m/s · VP ${s.bestPeak} m/s · ROM ${s.avgRomCm} cm)`;
      const ok = await addPowerRecord({
        userId: athlete.id,
        exercise: exerciseName || 'Sentadilla (Squat)',
        load: parseFloat(loadKg) || 0,
        velocity: s.primaryVelocity,
        velocityMetric: isDlp ? 'VP' : 'VMP',
        meanVelocity: s.bestMean,
        peakVelocity: s.bestPeak,
        romCm: s.avgRomCm,
        reps: s.repCount,
        velocityLossPct: s.velocityLossPct,
        estimated1RMPct: s.estPct1RM,
        date: toLocalISODate(new Date()),
        source: 'video_vbt',
        comment: cleanComment,
        notes: cleanComment ? `${cleanComment} — ${baseSummaryNote}` : baseSummaryNote,
        trajectorySnapshots: Array.isArray(resultObj.trajectorySnapshots) ? resultObj.trajectorySnapshots : [],
        barPath: Array.isArray(resultObj.barPath) ? resultObj.barPath : []
      });
      if (ok) {
        hapticSuccess();
        setSavedBanner(`Guardado en ficha de ${athlete.name}: ${isDlp ? 'VP' : 'VMP'} ${s.primaryVelocity} m/s (${s.repCount} reps)`);
        if (onRecordSaved) onRecordSaved();
      }
    } finally {
      setIsSaving(false);
    }
  };

  // Captura 3 imágenes anotadas del salto (1. Contacto/Despegue, 2. Ápice, 3. Aterrizaje)
  const captureJumpSnapshots = async (resObj = jumpResult) => {
    const video = playbackVideoRef.current;
    if (!video || !video.videoWidth || !resObj || resObj.error || takeoffSec == null || landingSec == null) {
      return [];
    }
    setIsCapturingJumpSnaps(true);
    try {
      const seekFrame = (t) =>
        new Promise((resolve) => {
          const onSeeked = () => {
            video.removeEventListener('seeked', onSeeked);
            resolve();
          };
          video.addEventListener('seeked', onSeeked, { once: true });
          video.currentTime = Math.max(0, Math.min(video.duration || t, t));
        });

      const snapCanvas = document.createElement('canvas');
      const maxSide = 520;
      const scale = Math.min(1, maxSide / Math.max(video.videoWidth, video.videoHeight));
      const sw = Math.max(160, Math.round(video.videoWidth * scale));
      const sh = Math.max(160, Math.round(video.videoHeight * scale));
      snapCanvas.width = sw;
      snapCanvas.height = sh;
      const ctx = snapCanvas.getContext('2d');

      const apexSec = (takeoffSec + landingSec) / 2;
      const typeInfo = JUMP_TYPES.find(j => j.id === resObj.jumpType);
      const phases = [
        {
          key: 'start',
          shortLabel: resObj.jumpType === 'DROP_JUMP' && contactStartSec != null ? 'Contacto' : 'Despegue',
          label: resObj.jumpType === 'DROP_JUMP' && contactStartSec != null ? 'Contacto Inicial (Suelo)' : 'Despegue (Takeoff)',
          t: resObj.jumpType === 'DROP_JUMP' && contactStartSec != null ? contactStartSec : takeoffSec,
          accent: '#38bdf8'
        },
        {
          key: 'peak',
          shortLabel: 'Ápice',
          label: `Ápice · Altura ${resObj.heightCm} cm`,
          t: apexSec,
          accent: '#f59e0b'
        },
        {
          key: 'catch',
          shortLabel: 'Aterrizaje',
          label: 'Aterrizaje (Landing)',
          t: landingSec,
          accent: '#10b981'
        }
      ];

      const captured = [];
      const prevTime = video.currentTime;
      for (let i = 0; i < phases.length; i++) {
        const ph = phases[i];
        await seekFrame(ph.t);
        ctx.clearRect(0, 0, sw, sh);
        ctx.drawImage(video, 0, 0, sw, sh);

        const boxW = Math.min(sw - 16, 250);
        const boxH = 44;
        ctx.fillStyle = 'rgba(2, 6, 23, 0.86)';
        ctx.strokeStyle = ph.accent;
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.roundRect(8, 8, boxW, boxH, 8);
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = ph.accent;
        ctx.font = 'bold 12px monospace';
        ctx.textAlign = 'left';
        ctx.textBaseline = 'top';
        ctx.fillText(`${i + 1}. ${ph.shortLabel.toUpperCase()} · ${resObj.heightCm} cm`, 16, 14);

        ctx.fillStyle = '#e2e8f0';
        ctx.font = 'bold 10px sans-serif';
        const sub = `${typeInfo?.label || resObj.jumpType} · Vuelo ${resObj.flightTimeMs}ms${resObj.contactTimeMs ? ` · CT ${resObj.contactTimeMs}ms` : ''}`;
        ctx.fillText(sub.slice(0, 38), 16, 32);

        captured.push({
          key: ph.key,
          shortLabel: ph.shortLabel,
          label: ph.label,
          timeSec: Math.round(ph.t * 100) / 100,
          velocity: null,
          imageDataUrl: snapCanvas.toDataURL('image/jpeg', 0.66)
        });
      }
      await seekFrame(prevTime);
      setJumpSnapshots(captured);
      return captured;
    } catch {
      return [];
    } finally {
      setIsCapturingJumpSnaps(false);
    }
  };

  // Comparativas en vivo de Jump Tracker (CMJ vs SJ + Asimetría Izq vs Der)
  const jumpLiveComparisons = useMemo(() => {
    const bw = Number(athlete?.weight) > 0 ? Number(athlete.weight) : 75;
    const athPwr = (powerRecords || []).filter(p => athlete?.id && p.userId === athlete.id);
    const norm = (s = '') => String(s).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

    const savedCmj = athPwr.reduce((m, p) => {
      const ex = norm(p.exercise);
      const isUni = ex.includes('derecha') || ex.includes('izquierda') || ex.includes('right') || ex.includes('left');
      if (isUni) return m;
      const v = Number(p.cmjCm) || (ex.includes('cmj') ? Number(p.distance) || 0 : 0);
      return Math.max(m, v);
    }, 0);
    const savedSj = athPwr.reduce((m, p) => {
      const ex = norm(p.exercise);
      const v = Number(p.sjCm) || (ex.includes('squat jump') || ex.includes('(sj)') ? Number(p.distance) || 0 : 0);
      return Math.max(m, v);
    }, 0);
    const savedRight = athPwr.reduce((m, p) => {
      const ex = norm(p.exercise);
      if (ex.includes('cmj') && (ex.includes('derecha') || ex.includes('right'))) {
        return Math.max(m, Number(p.distance) || 0);
      }
      return m;
    }, 0);
    const savedLeft = athPwr.reduce((m, p) => {
      const ex = norm(p.exercise);
      if (ex.includes('cmj') && (ex.includes('izquierda') || ex.includes('left'))) {
        return Math.max(m, Number(p.distance) || 0);
      }
      return m;
    }, 0);

    const curH = jumpResult && !jumpResult.error ? jumpResult.heightCm : 0;
    const bestCmj = Math.max(savedCmj, sessionJumps.CMJ || 0, jumpType === 'CMJ' ? curH : 0);
    const bestSj = Math.max(savedSj, sessionJumps.SJ || 0, jumpType === 'SJ' ? curH : 0);
    const bestRight = Math.max(savedRight, sessionJumps.CMJ_RIGHT || 0, jumpType === 'CMJ_RIGHT' ? curH : 0);
    const bestLeft = Math.max(savedLeft, sessionJumps.CMJ_LEFT || 0, jumpType === 'CMJ_LEFT' ? curH : 0);

    let cmjSj = null;
    if (bestCmj > 0 && bestSj > 0) {
      const iePct = Math.round(((bestCmj - bestSj) / bestSj) * 1000) / 10;
      const cmjPower = Math.max(0, Math.round(60.7 * bestCmj + 45.3 * bw - 2055));
      const sjPower = Math.max(0, Math.round(60.7 * bestSj + 45.3 * bw - 2055));
      const deltaWatts = cmjPower - sjPower;
      const deltaRel = Math.round((deltaWatts / bw) * 10) / 10;
      cmjSj = { bestCmj, bestSj, iePct, cmjPower, sjPower, deltaWatts, deltaRel };
    }

    let asymmetry = null;
    if (bestRight > 0 && bestLeft > 0) {
      const maxLeg = Math.max(bestRight, bestLeft);
      const pct = Math.round((Math.abs(bestRight - bestLeft) / maxLeg) * 1000) / 10;
      const dominant = bestRight > bestLeft ? 'Derecha' : bestLeft > bestRight ? 'Izquierda' : 'Simétrico';
      const status = pct >= 15 ? 'risk' : pct >= 10 ? 'caution' : 'optimal';
      asymmetry = { bestRight, bestLeft, pct, dominant, status };
    }

    return { cmjSj, asymmetry };
  }, [athlete?.id, athlete?.weight, powerRecords, sessionJumps, jumpResult, jumpType]);

  const handleSaveJumpRecord = async (resObj = jumpResult) => {
    if (!athlete?.id || !resObj || resObj.error || !addPowerRecord) return;
    setIsSaving(true);
    try {
      const bw = Number(athlete?.weight) > 0 ? Number(athlete.weight) : 75;
      const typeMeta = JUMP_TYPES.find(j => j.id === resObj.jumpType);
      const typeLabel = typeMeta?.label || resObj.jumpType;
      const exerciseTitle = typeMeta?.exerciseName || `Salto Vertical — ${typeLabel}`;
      const snaps = jumpSnapshots.length > 0 ? jumpSnapshots : await captureJumpSnapshots(resObj);
      const cleanComment = (jumpComment || '').trim();
      const horizVal = resObj.jumpType === 'BROAD_JUMP' && parseFloat(horizontalDistCm) > 0 ? parseFloat(horizontalDistCm) : null;
      const reachVal = (resObj.jumpType === 'SPIKE' || resObj.jumpType === 'BLOCK') && parseFloat(technicalReachCm) > 0 ? parseFloat(technicalReachCm) : null;
      const mainDistance = horizVal || resObj.heightCm;
      const extraMetricTxt = horizVal
        ? ` · Alcance Horizontal ${horizVal} cm`
        : reachVal
          ? ` · Alcance ${resObj.jumpType === 'SPIKE' ? 'Ataque' : 'Bloqueo'} ${reachVal} cm`
          : '';
      const baseNote = `Video Salto (${typeLabel} · Vuelo ${resObj.flightTimeMs} ms · Altura ${resObj.heightCm} cm${extraMetricTxt} · ${resObj.peakPowerWatts} W${resObj.contactTimeMs ? ` · Contacto ${resObj.contactTimeMs} ms` : ''}${resObj.rsi ? ` · RSI ${resObj.rsi}` : ''})`;

      const ok = await addPowerRecord({
        recordType: 'jump',
        userId: athlete.id,
        exercise: exerciseTitle,
        category: 'Saltos & Vóleibol',
        date: toLocalISODate(new Date()),
        distance: mainDistance,
        jumpHeightCm: resObj.heightCm,
        horizontalDistanceCm: horizVal,
        attackReachCm: resObj.jumpType === 'SPIKE' ? reachVal : null,
        blockReachCm: resObj.jumpType === 'BLOCK' ? reachVal : null,
        cmjCm: resObj.jumpType === 'CMJ' ? resObj.heightCm : null,
        sjCm: resObj.jumpType === 'SJ' ? resObj.heightCm : null,
        abalakovCm: resObj.jumpType === 'ABALAKOV' ? resObj.heightCm : null,
        dropJumpHeightCm: resObj.jumpType === 'DROP_JUMP' ? resObj.heightCm : null,
        unilateralSide: resObj.jumpType === 'CMJ_RIGHT' ? 'right' : (resObj.jumpType === 'CMJ_LEFT' ? 'left' : null),
        contactTimeMs: resObj.contactTimeMs,
        rsi: resObj.rsi,
        flightTimeMs: resObj.flightTimeMs,
        peakPowerWatts: resObj.peakPowerWatts,
        bodyWeightKg: bw,
        source: 'video_jump',
        comment: cleanComment,
        notes: cleanComment ? `${cleanComment} — ${baseNote}` : baseNote,
        trajectorySnapshots: snaps
      });
      if (ok) {
        hapticSuccess();
        setSessionJumps(prev => ({
          ...prev,
          [resObj.jumpType]: Math.max(prev[resObj.jumpType] || 0, resObj.heightCm)
        }));
        setSavedBanner(`Salto guardado en ficha de ${athlete.name}: ${typeLabel} ${resObj.heightCm} cm (${resObj.flightTimeMs} ms)`);
        if (onRecordSaved) onRecordSaved();
      }
    } finally {
      setIsSaving(false);
    }
  };

  // Guardar registro de Lanzamiento (Balón Medicinal / Kettlebell) con 2 capturas anotadas
  const handleSaveThrowRecord = async () => {
    if (!athlete?.id || !opticalResult || !addPowerRecord) return;
    setIsSaving(true);
    try {
      const video = playbackVideoRef.current;
      let snaps = throwSnapshots;
      if (snaps.length === 0 && video && video.videoWidth && measP1 && measP2) {
        const snapCanvas = document.createElement('canvas');
        const maxSide = 520;
        const sc = Math.min(1, maxSide / Math.max(video.videoWidth, video.videoHeight));
        const sw = Math.max(160, Math.round(video.videoWidth * sc));
        const sh = Math.max(160, Math.round(video.videoHeight * sc));
        snapCanvas.width = sw;
        snapCanvas.height = sh;
        const ctx = snapCanvas.getContext('2d');
        const seekF = (t) =>
          new Promise((resolve) => {
            const onS = () => { video.removeEventListener('seeked', onS); resolve(); };
            video.addEventListener('seeked', onS, { once: true });
            video.currentTime = Math.max(0, Math.min(video.duration || t, t));
          });
        const prevT = video.currentTime;
        const phases = [
          { key: 'start', shortLabel: 'Suelta', label: 'Suelta / Inicio', t: measP1.t || 0, accent: '#f59e0b' },
          { key: 'peak', shortLabel: rulerAxis === 'vertical' ? 'Ápice' : 'Impacto', label: `${rulerAxis === 'vertical' ? 'Altura Máx.' : 'Impacto'} · ${opticalResult.distanceCm} cm`, t: measP2.t || 0, accent: '#10b981' }
        ];
        const captured = [];
        for (let i = 0; i < phases.length; i++) {
          const ph = phases[i];
          await seekF(ph.t);
          ctx.clearRect(0, 0, sw, sh);
          ctx.drawImage(video, 0, 0, sw, sh);
          // Dibujar línea de medición
          ctx.strokeStyle = '#10b981';
          ctx.lineWidth = 3;
          ctx.beginPath();
          ctx.moveTo(measP1.x * sw, measP1.y * sh);
          ctx.lineTo(measP2.x * sw, measP2.y * sh);
          ctx.stroke();
          ctx.fillStyle = 'rgba(2, 6, 23, 0.86)';
          ctx.strokeStyle = ph.accent;
          ctx.lineWidth = 1.4;
          ctx.beginPath();
          ctx.roundRect(8, 8, Math.min(sw - 16, 250), 42, 8);
          ctx.fill();
          ctx.stroke();
          ctx.fillStyle = ph.accent;
          ctx.font = 'bold 12px monospace';
          ctx.fillText(`${i + 1}. ${ph.shortLabel.toUpperCase()} · ${opticalResult.distanceCm} cm`, 16, 24);
          ctx.fillStyle = '#e2e8f0';
          ctx.font = 'bold 10px sans-serif';
          ctx.fillText(`${activeThrowMeta.label} · ${loadKg || 0} kg`, 16, 40);
          captured.push({
            key: ph.key,
            shortLabel: ph.shortLabel,
            label: ph.label,
            timeSec: Math.round(ph.t * 100) / 100,
            velocity: opticalResult.velocityMs,
            imageDataUrl: snapCanvas.toDataURL('image/jpeg', 0.66)
          });
        }
        await seekF(prevT);
        snaps = captured;
        setThrowSnapshots(captured);
      }

      const cleanComment = (throwComment || '').trim();
      const baseNote = `Video Lanzamiento (${activeThrowMeta.label} · ${opticalResult.distanceCm} cm / ${opticalResult.distanceM} m${opticalResult.velocityMs ? ` · ${opticalResult.velocityMs} m/s` : ''}${loadKg ? ` · ${loadKg} kg` : ''})`;
      const ok = await addPowerRecord({
        recordType: 'throw',
        userId: athlete.id,
        exercise: activeThrowMeta.exerciseName,
        category: 'Balístico Explosivo',
        date: toLocalISODate(new Date()),
        distance: opticalResult.distanceCm,
        load: parseFloat(loadKg) || 0,
        velocity: opticalResult.velocityMs || 0,
        flightTimeMs: opticalResult.flightTimeMs,
        source: 'video_throw',
        comment: cleanComment,
        notes: cleanComment ? `${cleanComment} — ${baseNote}` : baseNote,
        trajectorySnapshots: snaps
      });
      if (ok) {
        hapticSuccess();
        setSavedBanner(`Lanzamiento guardado en ficha de ${athlete.name}: ${opticalResult.distanceCm} cm (${opticalResult.distanceM} m)`);
        if (onRecordSaved) onRecordSaved();
      }
    } finally {
      setIsSaving(false);
    }
  };

  const velocityZone = barbellResult?.summary ? getVelocityZone(barbellResult.summary.primaryVelocity) : null;

  return (
    <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4 sm:p-5 shadow-xl space-y-4">
      {/* Cabecera y botones Grabar / Subir Video */}
      <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-slate-800">
        <div>
          <h4 className="text-sm sm:text-base font-black text-white flex items-center gap-2">
            {mode === 'barbell' ? (
              <Dumbbell className="w-4 h-4 text-sky-400 shrink-0" />
            ) : mode === 'throw' ? (
              <Target className="w-4 h-4 text-amber-400 shrink-0" />
            ) : (
              <ArrowUpRight className="w-4 h-4 text-emerald-400 shrink-0" />
            )}
            <span>
              {mode === 'barbell'
                ? 'Análisis de Video VBT (Recorte → Calibrar Disco → Medir)'
                : mode === 'throw'
                  ? 'Análisis de Lanzamientos (Balón Medicinal / Kettlebell · Regla Óptica)'
                  : 'Análisis de Salto por Video (Frame a Frame · Tiempo de Vuelo)'}
            </span>
          </h4>
          <p className="text-[11px] text-slate-400 mt-0.5">
            {mode === 'barbell'
              ? 'Graba o carga tu video, recorta el levantamiento, ajusta la retícula sobre el disco y guarda directo en la ficha.'
              : mode === 'throw'
                ? 'Calibra con la estatura del atleta (2 puntos) y marca suelta + ápice/impacto para medir altura o distancia exacta.'
                : 'Graba o carga el salto, avanza cuadro a cuadro y marca Despegue y Aterrizaje para calcular altura y potencia.'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => (isCameraOpen ? stopCameraStream() : startCameraPreview())}
            className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-black transition-all ${
              isCameraOpen
                ? 'bg-red-600/20 border border-red-500/40 text-red-300 hover:bg-red-600/30'
                : 'bg-sky-600 hover:bg-sky-500 text-white shadow'
            }`}
          >
            <Video className="w-4 h-4 shrink-0" />
            <span>{isCameraOpen ? 'Cerrar Cámara' : 'Grabar Video'}</span>
          </button>

          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-100 text-xs font-bold transition-all"
          >
            <Upload className="w-4 h-4 shrink-0 text-amber-400" />
            <span>Subir Video</span>
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept="video/*"
            onChange={handleFileSelected}
            className="hidden"
          />
          <input
            ref={nativeCamInputRef}
            type="file"
            accept="video/*"
            capture="environment"
            onChange={handleFileSelected}
            className="hidden"
          />
        </div>
      </div>

      {/* Ficha destino + Auto-Guardar */}
      <div className="flex flex-wrap items-center justify-between gap-2 bg-slate-950/70 border border-slate-800 rounded-xl px-3 py-2 text-[11px]">
        <div className="flex items-center gap-2 text-slate-300">
          <Sparkles className="w-3.5 h-3.5 text-amber-400 shrink-0" />
          <span>
            Ficha destino: <strong className="text-white">{athlete?.name || 'Sin seleccionar'}</strong>
          </span>
        </div>
        <label className="inline-flex items-center gap-2 cursor-pointer select-none">
          <input
            type="checkbox"
            checked={autoSave}
            onChange={e => setAutoSave(e.target.checked)}
            className="rounded border-slate-600 bg-slate-900 text-emerald-500 focus:ring-emerald-500"
          />
          <span className="font-bold text-slate-300">Auto-guardar en la ficha</span>
        </label>
      </div>

      {cameraError && (
        <div className="p-3 rounded-xl bg-red-950/30 border border-red-500/40 text-xs text-red-200 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0 flex-1">
            <AlertCircle className="w-4 h-4 shrink-0 text-red-400" />
            <span>{cameraError}</span>
          </div>
          <button
            type="button"
            onClick={() => nativeCamInputRef.current?.click()}
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-sky-600 hover:bg-sky-500 text-white text-[11px] font-black shrink-0"
          >
            <Camera className="w-3.5 h-3.5" />
            <span>Cámara Nativa</span>
          </button>
        </div>
      )}

      {savedBanner && (
        <div className="p-3 rounded-xl bg-emerald-950/35 border border-emerald-500/45 text-xs text-emerald-200 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 font-bold">
            <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-400" />
            <span>{savedBanner}</span>
          </div>
          <button
            type="button"
            onClick={() => setSavedBanner('')}
            className="text-[11px] text-emerald-300/80 hover:text-white font-bold"
          >
            OK
          </button>
        </div>
      )}

      {/* Selector de Tipo de Lanzamiento SIEMPRE VISIBLE en modo Lanzamientos */}
      {mode === 'throw' && (
        <div className="bg-slate-950/75 border border-slate-800 rounded-xl p-3 space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-black uppercase tracking-wider text-amber-400">
              1. Selecciona el Tipo de Lanzamiento
            </span>
            <span className="text-[11px] font-bold text-white">
              {activeThrowMeta.label}
            </span>
          </div>
          <div className="grid grid-cols-2 gap-1.5">
            {THROW_TYPES.map(tt => (
              <button
                key={tt.id}
                type="button"
                onClick={() => {
                  setThrowType(tt.id);
                  setMeasP1(null);
                  setMeasP2(null);
                }}
                className={`px-2.5 py-2 rounded-lg text-[11px] font-bold border text-center transition-all truncate ${
                  throwType === tt.id
                    ? 'bg-amber-500/20 border-amber-500/60 text-amber-300 shadow-sm'
                    : 'bg-slate-900/90 border-slate-800 text-slate-400 hover:text-white hover:border-slate-700'
                }`}
              >
                {tt.label}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Selector de Tipo de Salto SIEMPRE VISIBLE en modo Salto (antes de grabar o subir el video) */}
      {mode === 'jump' && (
        <div className="bg-slate-950/75 border border-slate-800 rounded-xl p-3 space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-black uppercase tracking-wider text-emerald-400">
              1. Selecciona el Tipo de Salto a Medir
            </span>
            <span className="text-[11px] font-bold text-white">
              {JUMP_TYPES.find(j => j.id === jumpType)?.label}
            </span>
          </div>
          {JUMP_GROUPS.map(grp => (
            <div key={grp.id} className="space-y-1.5">
              <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500 block">
                {grp.title}
              </span>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
                {JUMP_TYPES.filter(jt => jt.group === grp.id).map(jt => (
                  <button
                    key={jt.id}
                    type="button"
                    onClick={() => setJumpType(jt.id)}
                    className={`px-2.5 py-2 rounded-lg text-[11px] font-bold border text-center transition-all truncate ${
                      jumpType === jt.id
                        ? 'bg-emerald-600/20 border-emerald-500/60 text-emerald-300 shadow-sm'
                        : 'bg-slate-900/90 border-slate-800 text-slate-400 hover:text-white hover:border-slate-700'
                    }`}
                  >
                    {jt.label}
                  </button>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* VISTA 1: Cámara en vivo para grabar */}
      {isCameraOpen && (
        <div className="space-y-3">
          <div className="relative rounded-2xl overflow-hidden bg-black border border-slate-700 aspect-video">
            <video
              ref={liveVideoRef}
              playsInline
              muted
              autoPlay
              className="w-full h-full object-contain"
            />
            {isRecording && (
              <div className="absolute top-3 left-3 inline-flex items-center gap-2 px-3 py-1 rounded-full bg-red-600/90 text-white text-xs font-mono font-black">
                <span className="w-2 h-2 rounded-full bg-white animate-pulse" />
                <span>REC {String(Math.floor(recordingSeconds / 60)).padStart(2, '0')}:{String(recordingSeconds % 60).padStart(2, '0')}</span>
              </div>
            )}
            <button
              type="button"
              onClick={handleToggleCameraFacing}
              className="absolute top-3 right-3 p-2 rounded-xl bg-slate-900/80 hover:bg-slate-800 text-white border border-slate-700"
              title="Cambiar cámara frontal / trasera"
            >
              <RefreshCw className="w-4 h-4" />
            </button>
          </div>

          <div className="flex justify-center">
            {!isRecording ? (
              <button
                type="button"
                onClick={handleStartRecording}
                className="inline-flex items-center gap-2 px-6 py-2.5 rounded-xl bg-red-600 hover:bg-red-500 text-white text-xs font-black shadow-lg"
              >
                <Video className="w-4 h-4" />
                <span>Iniciar Grabación</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={handleStopRecording}
                className="inline-flex items-center gap-2 px-6 py-2.5 rounded-xl bg-slate-100 hover:bg-white text-slate-950 text-xs font-black shadow-lg"
              >
                <Square className="w-4 h-4 fill-current" />
                <span>Detener y Analizar Video</span>
              </button>
            )}
          </div>
        </div>
      )}

      {/* VISTA 2: Zona de carga cuando no hay video */}
      {!isCameraOpen && !videoUrl && (
        <div
          onClick={() => fileInputRef.current?.click()}
          className="cursor-pointer py-10 px-4 rounded-2xl border-2 border-dashed border-slate-700 hover:border-sky-500/60 bg-slate-950/60 text-center space-y-2 transition-colors"
        >
          <Upload className="w-8 h-8 text-slate-500 mx-auto" />
          <p className="text-xs font-bold text-slate-300">
            Toca aquí para subir un video o pulsa <span className="text-sky-400">Grabar Video</span> arriba
          </p>
          <p className="text-[11px] text-slate-500">
            Soporta MP4, MOV y WebM (incluyendo cámara lenta 60 / 120 / 240 fps)
          </p>
        </div>
      )}

      {/* VISTA 3: Reproductor y Analizador */}
      {!isCameraOpen && videoUrl && (
        <div className="space-y-4">
          {/* Barra de pasos guiados estilo VBT Lab (solo en modo Barra) */}
          {mode === 'barbell' && (
            <div className="grid grid-cols-3 gap-1.5 bg-slate-950 p-1 rounded-xl border border-slate-800">
              {[
                { id: 'trim', label: '1. Recortar', icon: Scissors },
                { id: 'calibrate', label: '2. Calibrar Disco', icon: Crosshair },
                { id: 'results', label: '3. Resultados', icon: Zap }
              ].map((st) => {
                const Icon = st.icon;
                const disabled = st.id === 'results' && !barbellResult;
                return (
                  <button
                    key={st.id}
                    type="button"
                    disabled={disabled || isAnalyzing}
                    onClick={() => {
                      setVbtStep(st.id);
                      if (st.id === 'calibrate') seekTo(trimStartSec);
                    }}
                    className={`inline-flex items-center justify-center gap-1.5 py-1.5 px-2 rounded-lg text-[11px] font-black transition-all disabled:opacity-40 ${
                      vbtStep === st.id
                        ? 'bg-sky-600 text-white shadow'
                        : 'text-slate-400 hover:text-white'
                    }`}
                  >
                    <Icon className="w-3.5 h-3.5 shrink-0" />
                    <span className="truncate">{st.label}</span>
                  </button>
                );
              })}
            </div>
          )}

          {/* Contenedor del video + canvas overlay exacto */}
          <div className="relative rounded-2xl overflow-hidden bg-black border border-slate-700">
            <video
              ref={playbackVideoRef}
              src={videoUrl}
              playsInline
              muted
              onLoadedMetadata={(e) => {
                const v = e.currentTarget;
                const dur = v.duration || 0;
                setVideoMeta({
                  duration: dur,
                  width: v.videoWidth || 0,
                  height: v.videoHeight || 0
                });
                setTrimStartSec(0);
                setTrimEndSec(dur);
                drawOverlay();
              }}
              onTimeUpdate={(e) => {
                const t = e.currentTarget.currentTime;
                if (!isAnalyzing) {
                  setCurrentTime(t);
                  if (mode === 'barbell' && isPlaying && trimEndSec > trimStartSec && t >= trimEndSec) {
                    e.currentTarget.pause();
                    setIsPlaying(false);
                  }
                }
              }}
              onEnded={() => setIsPlaying(false)}
              className="w-full max-h-[420px] object-contain mx-auto block"
            />
            {((mode === 'barbell' && (vbtStep === 'calibrate' || vbtStep === 'results')) || isOpticalRulerActive) && (
              <canvas
                ref={overlayCanvasRef}
                onMouseDown={handlePointerDown}
                onMouseMove={handlePointerMove}
                onMouseUp={() => setDragMode(null)}
                onMouseLeave={() => setDragMode(null)}
                onTouchStart={handlePointerDown}
                onTouchMove={handlePointerMove}
                onTouchEnd={() => setDragMode(null)}
                className={`absolute inset-0 w-full h-full touch-none ${
                  (mode === 'barbell' && vbtStep === 'calibrate') || isOpticalRulerActive
                    ? 'cursor-crosshair'
                    : 'pointer-events-none'
                }`}
              />
            )}

            {/* Indicador de tiempo exacto */}
            <div className="absolute bottom-2.5 left-2.5 px-2.5 py-1 rounded-lg bg-slate-950/85 border border-slate-700 text-[11px] font-mono font-bold text-white">
              {currentTime.toFixed(2)}s / {videoMeta.duration.toFixed(2)}s
            </div>

            <button
              type="button"
              onClick={() => loadNewVideoUrl(null)}
              className="absolute top-2.5 right-2.5 p-1.5 rounded-lg bg-slate-950/85 hover:bg-red-900/70 border border-slate-700 text-slate-300 hover:text-white"
              title="Quitar video"
            >
              <Trash2 className="w-3.5 h-3.5" />
            </button>
          </div>

          {/* Controles de línea de tiempo y paso cuadro a cuadro */}
          <div className="bg-slate-950/80 border border-slate-800 rounded-xl p-3 space-y-2.5">
            <input
              type="range"
              min={0}
              max={videoMeta.duration || 0}
              step={1 / Math.max(15, fps)}
              value={currentTime}
              onChange={e => seekTo(parseFloat(e.target.value))}
              className="w-full accent-sky-500 cursor-pointer"
            />

            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => stepFrames(-5)}
                  className="px-2 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 text-[11px] font-mono font-bold inline-flex items-center gap-0.5"
                >
                  <ChevronsLeft className="w-3.5 h-3.5" />
                  <span>5f</span>
                </button>
                <button
                  type="button"
                  onClick={() => stepFrames(-1)}
                  className="px-2 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 text-[11px] font-mono font-bold inline-flex items-center gap-0.5"
                >
                  <ChevronLeft className="w-3.5 h-3.5" />
                  <span>1f</span>
                </button>
                <button
                  type="button"
                  onClick={togglePlay}
                  className="px-3 py-1.5 rounded-lg bg-sky-600 hover:bg-sky-500 text-white text-xs font-bold inline-flex items-center gap-1"
                >
                  {isPlaying ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                  <span>{isPlaying ? 'Pausa' : 'Play'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => stepFrames(1)}
                  className="px-2 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 text-[11px] font-mono font-bold inline-flex items-center gap-0.5"
                >
                  <span>1f</span>
                  <ChevronRight className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => stepFrames(5)}
                  className="px-2 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 text-[11px] font-mono font-bold inline-flex items-center gap-0.5"
                >
                  <span>5f</span>
                  <ChevronsRight className="w-3.5 h-3.5" />
                </button>
              </div>

              <div className="flex flex-wrap items-center gap-2 text-[11px]">
                <label className="inline-flex items-center gap-1 text-slate-400 font-bold">
                  <span>FPS:</span>
                  <select
                    value={fps}
                    onChange={e => setFps(Number(e.target.value))}
                    className="bg-slate-900 border border-slate-700 rounded-lg px-2 py-1 text-white font-mono"
                  >
                    <option value={30}>30</option>
                    <option value={60}>60</option>
                    <option value={120}>120</option>
                    <option value={240}>240</option>
                  </select>
                </label>
                <label className="inline-flex items-center gap-1 text-slate-400 font-bold">
                  <span>Slow-Mo:</span>
                  <select
                    value={slowMoFactor}
                    onChange={e => setSlowMoFactor(Number(e.target.value))}
                    className="bg-slate-900 border border-slate-700 rounded-lg px-2 py-1 text-white font-mono"
                  >
                    <option value={1}>1× (Normal)</option>
                    <option value={2}>2× (60→30)</option>
                    <option value={4}>4× (120→30)</option>
                    <option value={8}>8× (240→30)</option>
                  </select>
                </label>
              </div>
            </div>
          </div>

          {/* ==================== MODO BARRA — PASO 1: RECORTE ==================== */}
          {mode === 'barbell' && vbtStep === 'trim' && (
            <div className="bg-slate-950/80 border border-slate-800 rounded-xl p-3.5 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-black text-sky-300 flex items-center gap-1.5">
                  <Scissors className="w-4 h-4" />
                  <span>Paso 1: Recorta solo el levantamiento</span>
                </span>
                <span className="text-[11px] font-mono text-slate-400">
                  Clip: {trimStartSec.toFixed(2)}s → {trimEndSec.toFixed(2)}s ({Math.max(0, trimEndSec - trimStartSec).toFixed(2)}s)
                </span>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => {
                    const nextStart = Math.min(currentTime, Math.max(0, trimEndSec - 0.3));
                    setTrimStartSec(nextStart);
                    playBeep(660, 0.05);
                  }}
                  className="py-2 px-3 rounded-xl bg-slate-900 hover:bg-slate-800 border border-sky-500/40 text-xs font-bold text-sky-300"
                >
                  Fijar Inicio aquí ({currentTime.toFixed(2)}s)
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const nextEnd = Math.max(currentTime, Math.min(videoMeta.duration, trimStartSec + 0.3));
                    setTrimEndSec(nextEnd);
                    playBeep(780, 0.05);
                  }}
                  className="py-2 px-3 rounded-xl bg-slate-900 hover:bg-slate-800 border border-amber-500/40 text-xs font-bold text-amber-300"
                >
                  Fijar Fin aquí ({currentTime.toFixed(2)}s)
                </button>
              </div>

              <button
                type="button"
                onClick={() => {
                  seekTo(trimStartSec);
                  setVbtStep('calibrate');
                }}
                className="w-full py-2.5 px-4 rounded-xl bg-sky-600 hover:bg-sky-500 text-white text-xs font-black flex items-center justify-center gap-2 shadow"
              >
                <Crosshair className="w-4 h-4" />
                <span>Continuar a Calibración del Disco</span>
              </button>
            </div>
          )}

          {/* ==================== MODO BARRA — PASO 2: CALIBRAR DISCO ==================== */}
          {mode === 'barbell' && vbtStep === 'calibrate' && (
            <div className="space-y-3">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 bg-slate-950/70 border border-slate-800 rounded-xl p-3">
                <div>
                  <label className="flex items-center justify-between text-[10px] font-bold uppercase text-sky-400 mb-1">
                    <span className="inline-flex items-center gap-1">
                      <Sliders className="w-3 h-3" />
                      Radio del disco (o arrastra el punto amarillo)
                    </span>
                    <span className="font-mono">{Math.round(calibRadiusNorm * 100)}%</span>
                  </label>
                  <input
                    type="range"
                    min={0.03}
                    max={0.32}
                    step={0.002}
                    value={calibRadiusNorm}
                    onChange={e => setCalibRadiusNorm(parseFloat(e.target.value))}
                    className="w-full accent-sky-500"
                  />
                  <p className="text-[10px] text-slate-400 mt-0.5">
                    Arrastra el círculo cian al centro del disco y ajusta el tamaño con el tirador amarillo.
                  </p>
                </div>

                <div>
                  <label className="block text-[10px] font-bold uppercase text-slate-400 mb-1">
                    Diámetro de referencia
                  </label>
                  <select
                    value={plateDiameterM}
                    onChange={e => setPlateDiameterM(parseFloat(e.target.value))}
                    className="w-full bg-slate-900 border border-slate-700 rounded-lg px-2.5 py-1.5 text-xs text-white font-semibold"
                  >
                    {PLATE_DIAMETERS_M.map(p => (
                      <option key={p.meters} value={p.meters}>{p.label}</option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  disabled={isAnalyzing}
                  onClick={handleAnalyzeBarbell}
                  className="flex-1 inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 disabled:opacity-60 text-slate-950 text-xs font-black shadow-lg"
                >
                  {isAnalyzing ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      <span>Analizando trayectoria... {analysisProgress}%</span>
                    </>
                  ) : (
                    <>
                      <Zap className="w-4 h-4" />
                      <span>Analizar Velocidad ({trimStartSec.toFixed(1)}s – {trimEndSec.toFixed(1)}s)</span>
                    </>
                  )}
                </button>
                {isAnalyzing && (
                  <button
                    type="button"
                    onClick={() => { cancelAnalysisRef.current = true; }}
                    className="px-3 py-2.5 rounded-xl bg-slate-800 hover:bg-red-900/50 text-slate-200 text-xs font-bold"
                  >
                    Cancelar
                  </button>
                )}
              </div>
            </div>
          )}

          {barbellError && (
            <div className="p-3 rounded-xl bg-amber-950/30 border border-amber-500/40 text-xs text-amber-200 flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0 text-amber-400" />
              <span>{barbellError}</span>
            </div>
          )}

          {/* ==================== MODO BARRA — PASO 3: RESULTADOS ==================== */}
          {mode === 'barbell' && vbtStep === 'results' && barbellResult?.summary && (
            <div className="bg-slate-950 border border-emerald-500/35 rounded-2xl p-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <span className="text-[10px] font-black uppercase text-emerald-400">
                    Resultado VBT ({barbellResult.model.family === 'DLP' ? 'Olímpico · VP' : 'Fuerza · VMP'})
                  </span>
                  <p className="text-xs text-slate-400">
                    {exerciseName} · {loadKg || 0} kg · {barbellResult.summary.repCount} rep(s) detectadas
                  </p>
                </div>
                {velocityZone && (
                  <span
                    className="px-2.5 py-1 rounded-lg text-[11px] font-bold border"
                    style={{ color: velocityZone.color, borderColor: `${velocityZone.color}55`, backgroundColor: `${velocityZone.color}18` }}
                  >
                    {velocityZone.name}
                  </span>
                )}
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                <div className="p-2.5 rounded-xl bg-slate-900 border border-slate-800">
                  <span className="text-[10px] text-slate-400 uppercase block font-bold">
                    {barbellResult.model.usesPeak ? 'Vel. Pico (VP)' : 'Vel. Media (VMP)'}
                  </span>
                  <span className="text-lg font-mono font-black text-amber-400">
                    {barbellResult.summary.primaryVelocity} m/s
                  </span>
                </div>
                <div className="p-2.5 rounded-xl bg-slate-900 border border-slate-800">
                  <span className="text-[10px] text-slate-400 uppercase block font-bold">
                    {barbellResult.model.usesPeak ? 'Vel. Media (VMP)' : 'Vel. Pico (VP)'}
                  </span>
                  <span className="text-lg font-mono font-black text-sky-400">
                    {barbellResult.model.usesPeak ? barbellResult.summary.bestMean : barbellResult.summary.bestPeak} m/s
                  </span>
                </div>
                <div className="p-2.5 rounded-xl bg-slate-900 border border-slate-800">
                  <span className="text-[10px] text-slate-400 uppercase block font-bold">ROM Promedio</span>
                  <span className="text-lg font-mono font-black text-emerald-400">
                    {barbellResult.summary.avgRomCm} cm
                  </span>
                </div>
                <div className="p-2.5 rounded-xl bg-slate-900 border border-slate-800">
                  <span className="text-[10px] text-slate-400 uppercase block font-bold">%1RM Estimado</span>
                  <span className="text-lg font-mono font-black text-purple-400">
                    {barbellResult.summary.estPct1RM ? `${barbellResult.summary.estPct1RM}%` : '--'}
                  </span>
                </div>
              </div>

              {barbellResult.reps.length > 0 && (
                <div className="overflow-x-auto">
                  <table className="w-full text-[11px] text-left">
                    <thead>
                      <tr className="text-slate-400 border-b border-slate-800">
                        <th className="py-1.5 pr-2">Rep</th>
                        <th className="py-1.5 px-2 text-amber-300">
                          {barbellResult.model.usesPeak ? 'VP (Principal)' : 'VMP (Principal)'}
                        </th>
                        <th className="py-1.5 px-2">
                          {barbellResult.model.usesPeak ? 'VMP' : 'VP'}
                        </th>
                        <th className="py-1.5 px-2">ROM</th>
                        <th className="py-1.5 px-2">Pérdida</th>
                        <th className="py-1.5 pl-2">%1RM</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-800/70 font-mono">
                      {barbellResult.reps.map(r => (
                        <tr key={r.repNumber} className="text-slate-200">
                          <td className="py-1.5 pr-2 font-bold text-amber-300">#{r.repNumber}</td>
                          <td className="py-1.5 px-2 font-black text-amber-300">
                            {barbellResult.model.usesPeak ? r.peakVelocity : r.meanVelocity} m/s
                          </td>
                          <td className="py-1.5 px-2 text-slate-400">
                            {barbellResult.model.usesPeak ? r.meanVelocity : r.peakVelocity} m/s
                          </td>
                          <td className="py-1.5 px-2">{r.romCm} cm</td>
                          <td className="py-1.5 px-2 text-slate-400">-{r.velocityLossPct}%</td>
                          <td className="py-1.5 pl-2 text-purple-300">{r.estPct1RM}%</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}

              {/* 3 Capturas Clave con Trayectoria Completa (Inicio · Vel. Peak · Recepción) */}
              {Array.isArray(barbellResult.trajectorySnapshots) && barbellResult.trajectorySnapshots.length > 0 && (
                <div className="space-y-2 pt-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] font-black uppercase tracking-wider text-sky-400 inline-flex items-center gap-1.5">
                      <Camera className="w-3.5 h-3.5" />
                      <span>Capturas de Trayectoria (se guardan en la ficha)</span>
                    </span>
                    <button
                      type="button"
                      onClick={() => setPreviewModalOpen(true)}
                      className="inline-flex items-center gap-1 text-[11px] font-bold text-slate-300 hover:text-white"
                    >
                      <Maximize2 className="w-3 h-3" />
                      <span>Ampliar</span>
                    </button>
                  </div>
                  <div className="grid grid-cols-3 gap-2">
                    {barbellResult.trajectorySnapshots.map((snap, idx) => (
                      <button
                        key={snap.key || idx}
                        type="button"
                        onClick={() => setPreviewModalOpen(true)}
                        className="group relative rounded-xl overflow-hidden bg-black border border-slate-800 hover:border-sky-500/60 text-left transition-all"
                      >
                        <img
                          src={snap.imageDataUrl}
                          alt={snap.label}
                          className="w-full aspect-[3/4] object-contain group-hover:scale-[1.03] transition-transform"
                        />
                        <div className="px-2 py-1.5 bg-slate-900/95 border-t border-slate-800">
                          <p className="text-[10px] font-black text-white truncate">
                            {idx + 1}. {snap.shortLabel}
                          </p>
                          <p className="text-[10px] font-mono text-emerald-400 font-bold">
                            {Number(snap.velocity || 0).toFixed(2)} m/s
                          </p>
                        </div>
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {/* Comentario técnico opcional antes de guardar */}
              <div className="space-y-1">
                <label className="text-[10px] font-bold uppercase tracking-wider text-slate-400 flex items-center gap-1.5">
                  <MessageSquare className="w-3.5 h-3.5 text-sky-400" />
                  <span>Comentario técnico (opcional, se guarda junto a las 3 fotos)</span>
                </label>
                <textarea
                  rows={2}
                  value={techComment}
                  onChange={e => setTechComment(e.target.value)}
                  placeholder="Ej: Buen segundo tirón vertical, recepción sólida; corregir ligera apertura de barra en el primer tirón..."
                  className="w-full bg-slate-900 border border-slate-800 focus:border-sky-500 rounded-xl px-3 py-2 text-xs text-white placeholder-slate-500 outline-none resize-none"
                />
              </div>

              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => {
                    seekTo(trimStartSec);
                    setVbtStep('calibrate');
                  }}
                  className="px-3.5 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-200 text-xs font-bold inline-flex items-center gap-1.5"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>Recalibrar</span>
                </button>
                <button
                  type="button"
                  disabled={isSaving || !athlete?.id}
                  onClick={() => handleSaveBarbellRecord(barbellResult)}
                  className="flex-1 py-2.5 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white text-xs font-black inline-flex items-center justify-center gap-2 shadow"
                >
                  <Save className="w-4 h-4" />
                  <span>
                    {isSaving
                      ? 'Guardando...'
                      : `Guardar en ficha de ${athlete?.name || 'Atleta'}`}
                  </span>
                </button>
              </div>
            </div>
          )}

          {/* ==================== MODO LANZAMIENTOS (REGLA ÓPTICA 2 PUNTOS) ==================== */}
          {mode === 'throw' && (
            <div className="space-y-3.5">
              <div className="bg-slate-950/80 border border-amber-500/35 rounded-xl p-3.5 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-black text-amber-300 flex items-center gap-1.5">
                    <Ruler className="w-4 h-4" />
                    <span>Regla Óptica sobre Video ({rulerAxis === 'vertical' ? 'Altura Vertical' : 'Distancia Horizontal'})</span>
                  </span>
                  <button
                    type="button"
                    onClick={() => { setCalibP1(null); setCalibP2(null); setMeasP1(null); setMeasP2(null); setRulerStage('calib'); setThrowSnapshots([]); }}
                    className="text-[11px] font-bold text-slate-400 hover:text-white inline-flex items-center gap-1"
                  >
                    <RotateCcw className="w-3 h-3" />
                    <span>Reiniciar puntos</span>
                  </button>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 text-xs">
                  <select
                    value={opticalRefPreset}
                    onChange={e => setOpticalRefPreset(e.target.value)}
                    className="bg-slate-900 border border-slate-700 rounded-lg px-2.5 py-1.5 text-white font-semibold"
                  >
                    {OPTICAL_REF_PRESETS.map(p => (
                      <option key={p.id} value={p.id}>{p.label}</option>
                    ))}
                  </select>
                  <input
                    type="number"
                    step="0.5"
                    value={opticalRefCm}
                    onChange={e => setOpticalRefCm(e.target.value)}
                    placeholder="Ref. cm (ej. 178)"
                    className="bg-slate-900 border border-slate-700 rounded-lg px-2.5 py-1.5 text-white font-mono font-bold"
                  />
                  <div className="grid grid-cols-2 gap-1 bg-slate-900 p-0.5 rounded-lg border border-slate-700">
                    <button
                      type="button"
                      onClick={() => setRulerStage('calib')}
                      className={`py-1 rounded text-[10px] font-black ${rulerStage === 'calib' ? 'bg-sky-600 text-white' : 'text-slate-400'}`}
                    >
                      1. Calibrar
                    </button>
                    <button
                      type="button"
                      onClick={() => setRulerStage('measure')}
                      className={`py-1 rounded text-[10px] font-black ${rulerStage === 'measure' ? 'bg-emerald-600 text-white' : 'text-slate-400'}`}
                    >
                      2. Medir A→B
                    </button>
                  </div>
                </div>

                <p className="text-[11px] text-slate-300 leading-relaxed">
                  {rulerStage === 'calib'
                    ? 'Paso 1 (Calibrar): Toca 2 puntos en el video sobre la estatura del atleta (cabeza y pies) o tu referencia conocida.'
                    : rulerAxis === 'vertical'
                      ? 'Paso 2 (Medir Altura): En el cuadro de suelta toca las manos/balón (A); avanza al punto más alto del vuelo y toca el balón (B).'
                      : 'Paso 2 (Medir Distancia): En el cuadro de suelta toca la línea de pies (A); avanza al primer impacto en el suelo y toca el balón (B).'}
                </p>
              </div>

              {opticalResult && (
                <div className="bg-slate-950 border border-emerald-500/40 rounded-2xl p-4 space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[10px] font-black uppercase text-emerald-400">
                      Resultado · {activeThrowMeta.label}
                    </span>
                    <span className="text-[11px] font-mono text-slate-400">
                      Implemento: {loadKg || 0} kg · Escala {opticalResult.refCm} cm
                    </span>
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                    <div className="p-2.5 rounded-xl bg-slate-900 border border-slate-800">
                      <span className="text-[10px] text-slate-400 uppercase block font-bold">
                        {rulerAxis === 'vertical' ? 'Altura Alcanzada' : 'Distancia Horizontal'}
                      </span>
                      <span className="text-lg font-mono font-black text-emerald-400">
                        {opticalResult.distanceCm} cm
                      </span>
                      <span className="text-[10px] text-slate-400 font-mono block">{opticalResult.distanceM} m</span>
                    </div>
                    <div className="p-2.5 rounded-xl bg-slate-900 border border-slate-800">
                      <span className="text-[10px] text-slate-400 uppercase block font-bold">Velocidad Est.</span>
                      <span className="text-lg font-mono font-black text-amber-400">
                        {opticalResult.velocityMs != null ? `${opticalResult.velocityMs} m/s` : '--'}
                      </span>
                    </div>
                    <div className="p-2.5 rounded-xl bg-slate-900 border border-slate-800">
                      <span className="text-[10px] text-slate-400 uppercase block font-bold">Tiempo Vuelo</span>
                      <span className="text-lg font-mono font-black text-sky-400">
                        {opticalResult.flightTimeMs != null ? `${opticalResult.flightTimeMs} ms` : '--'}
                      </span>
                    </div>
                  </div>

                  <textarea
                    rows={2}
                    value={throwComment}
                    onChange={e => setThrowComment(e.target.value)}
                    placeholder="Comentario técnico del lanzamiento (ej: buena extensión de cadera, ángulo óptimo)..."
                    className="w-full bg-slate-900 border border-slate-800 focus:border-amber-500 rounded-xl px-3 py-2 text-xs text-white placeholder-slate-500 outline-none resize-none"
                  />

                  <button
                    type="button"
                    disabled={isSaving || !athlete?.id}
                    onClick={handleSaveThrowRecord}
                    className="w-full py-2.5 px-4 rounded-xl bg-amber-500 hover:bg-amber-400 disabled:opacity-50 text-slate-950 text-xs font-black inline-flex items-center justify-center gap-2 shadow"
                  >
                    <Save className="w-4 h-4" />
                    <span>
                      {isSaving
                        ? 'Guardando...'
                        : `Guardar Lanzamiento + fotos en ficha de ${athlete?.name || 'Atleta'}`}
                    </span>
                  </button>
                </div>
              )}
            </div>
          )}

          {/* ==================== MODO SALTO (FRAME A FRAME) ==================== */}
          {mode === 'jump' && (
            <div className="space-y-3.5">
              {/* Regla Óptica de 2 Puntos para Salto Longitudinal (o ingreso manual) */}
              {jumpType === 'BROAD_JUMP' && (
                <div className="bg-slate-950/75 border border-sky-500/35 rounded-xl p-3 space-y-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-xs font-black text-sky-300 flex items-center gap-1.5">
                      <Ruler className="w-4 h-4" />
                      <span>Medición Óptica Salto Longitudinal (2 pasos sobre el video)</span>
                    </span>
                    <button
                      type="button"
                      onClick={() => { setCalibP1(null); setCalibP2(null); setMeasP1(null); setMeasP2(null); setRulerStage('calib'); }}
                      className="text-[11px] font-bold text-slate-400 hover:text-white inline-flex items-center gap-1"
                    >
                      <RotateCcw className="w-3 h-3" />
                      <span>Reiniciar regla</span>
                    </button>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 text-xs">
                    <select
                      value={opticalRefPreset}
                      onChange={e => setOpticalRefPreset(e.target.value)}
                      className="bg-slate-900 border border-slate-700 rounded-lg px-2.5 py-1.5 text-white font-semibold"
                    >
                      {OPTICAL_REF_PRESETS.map(p => (
                        <option key={p.id} value={p.id}>{p.label}</option>
                      ))}
                    </select>
                    <input
                      type="number"
                      step="0.5"
                      value={opticalRefCm}
                      onChange={e => setOpticalRefCm(e.target.value)}
                      placeholder="Ref. cm (ej. 178)"
                      className="bg-slate-900 border border-slate-700 rounded-lg px-2.5 py-1.5 text-white font-mono font-bold"
                    />
                    <div className="grid grid-cols-2 gap-1 bg-slate-900 p-0.5 rounded-lg border border-slate-700">
                      <button
                        type="button"
                        onClick={() => setRulerStage('calib')}
                        className={`py-1 rounded text-[10px] font-black ${rulerStage === 'calib' ? 'bg-sky-600 text-white' : 'text-slate-400'}`}
                      >
                        1. Calibrar
                      </button>
                      <button
                        type="button"
                        onClick={() => setRulerStage('measure')}
                        className={`py-1 rounded text-[10px] font-black ${rulerStage === 'measure' ? 'bg-emerald-600 text-white' : 'text-slate-400'}`}
                      >
                        2. Medir A→B
                      </button>
                    </div>
                  </div>

                  <p className="text-[11px] text-slate-400">
                    {rulerStage === 'calib'
                      ? 'Paso 1: Toca 2 puntos en el video sobre tu referencia (ej. cabeza y pies del atleta de pie).'
                      : 'Paso 2: En el despegue toca la punta del pie (A); avanza al aterrizaje y toca el talón más atrasado (B).'}
                  </p>

                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pt-1 border-t border-slate-800/80">
                    <span className="text-xs font-bold text-emerald-300">
                      Distancia Horizontal (auto-calculada o manual en cm):
                    </span>
                    <input
                      type="number"
                      step="0.5"
                      placeholder="Ej: 245"
                      value={horizontalDistCm}
                      onChange={e => setHorizontalDistCm(e.target.value)}
                      className="w-full sm:w-32 bg-slate-900 border border-emerald-500/40 rounded-lg px-3 py-1.5 text-sm font-mono font-black text-emerald-300"
                    />
                  </div>
                </div>
              )}

              {(jumpType === 'SPIKE' || jumpType === 'BLOCK') && (
                <div className="bg-slate-950/70 border border-amber-500/35 rounded-xl p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div>
                    <span className="text-xs font-bold text-amber-300 block">
                      {jumpType === 'SPIKE' ? 'Alcance de Remache / Ataque (cm, opcional)' : 'Alcance de Bloqueo (cm, opcional)'}
                    </span>
                    <span className="text-[10px] text-slate-400">Se guarda junto a la altura de vuelo medida en el video.</span>
                  </div>
                  <input
                    type="number"
                    step="0.5"
                    placeholder={jumpType === 'SPIKE' ? 'Ej: 325' : 'Ej: 310'}
                    value={technicalReachCm}
                    onChange={e => setTechnicalReachCm(e.target.value)}
                    className="w-full sm:w-32 bg-slate-900 border border-slate-700 rounded-lg px-3 py-1.5 text-sm font-mono font-bold text-white"
                  />
                </div>
              )}

              <div className={`grid grid-cols-1 ${jumpType === 'DROP_JUMP' ? 'sm:grid-cols-3' : 'sm:grid-cols-2'} gap-2.5`}>
                {jumpType === 'DROP_JUMP' && (
                  <button
                    type="button"
                    onClick={() => { setContactStartSec(currentTime); playBeep(620, 0.06); }}
                    className={`p-3 rounded-xl border text-left transition-all ${
                      contactStartSec != null
                        ? 'bg-purple-950/35 border-purple-500/50 text-purple-200'
                        : 'bg-slate-950 border-slate-800 hover:border-purple-500/40 text-slate-300'
                    }`}
                  >
                    <span className="text-[10px] font-black uppercase text-purple-400 block">
                      1. Contacto Inicial (Suelo)
                    </span>
                    <span className="text-xs font-mono font-bold">
                      {contactStartSec != null ? `${(contactStartSec * 1000).toFixed(0)} ms` : 'Tocar en el cuadro exacto'}
                    </span>
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => { setTakeoffSec(currentTime); playBeep(760, 0.06); }}
                  className={`p-3 rounded-xl border text-left transition-all ${
                    takeoffSec != null
                      ? 'bg-amber-950/35 border-amber-500/50 text-amber-200'
                      : 'bg-slate-950 border-slate-800 hover:border-amber-500/40 text-slate-300'
                  }`}
                >
                  <span className="text-[10px] font-black uppercase text-amber-400 block">
                    {jumpType === 'DROP_JUMP' ? '2. Despegue (Takeoff)' : '1. Despegue (Takeoff)'}
                  </span>
                  <span className="text-xs font-mono font-bold">
                    {takeoffSec != null ? `${(takeoffSec * 1000).toFixed(0)} ms` : 'Tocar al despegar los pies'}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => { setLandingSec(currentTime); playBeep(920, 0.08); }}
                  className={`p-3 rounded-xl border text-left transition-all ${
                    landingSec != null
                      ? 'bg-emerald-950/35 border-emerald-500/50 text-emerald-200'
                      : 'bg-slate-950 border-slate-800 hover:border-emerald-500/40 text-slate-300'
                  }`}
                >
                  <span className="text-[10px] font-black uppercase text-emerald-400 block">
                    {jumpType === 'DROP_JUMP' ? '3. Aterrizaje (Landing)' : '2. Aterrizaje (Landing)'}
                  </span>
                  <span className="text-xs font-mono font-bold">
                    {landingSec != null ? `${(landingSec * 1000).toFixed(0)} ms` : 'Tocar al volver a tocar suelo'}
                  </span>
                </button>
              </div>

              {(contactStartSec != null || takeoffSec != null || landingSec != null) && (
                <div className="flex justify-end">
                  <button
                    type="button"
                    onClick={() => { setContactStartSec(null); setTakeoffSec(null); setLandingSec(null); setJumpResult(null); }}
                    className="inline-flex items-center gap-1 text-[11px] font-bold text-slate-400 hover:text-white"
                  >
                    <RotateCcw className="w-3 h-3" />
                    <span>Limpiar marcas</span>
                  </button>
                </div>
              )}

              {jumpResult?.error && (
                <div className="p-3 rounded-xl bg-amber-950/30 border border-amber-500/40 text-xs text-amber-200 flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0 text-amber-400" />
                  <span>{jumpResult.error}</span>
                </div>
              )}

              {jumpResult && !jumpResult.error && (
                <div className="bg-slate-950 border border-emerald-500/35 rounded-2xl p-4 space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[10px] font-black uppercase text-emerald-400 inline-flex items-center gap-1">
                      <Timer className="w-3.5 h-3.5" />
                      Resultado Salto Vertical ({jumpType})
                    </span>
                    <span className="text-[11px] text-slate-400 font-mono">
                      Peso ref.: {Number(athlete?.weight) || 75} kg
                    </span>
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                    <div className="p-2.5 rounded-xl bg-slate-900 border border-slate-800">
                      <span className="text-[10px] text-slate-400 uppercase block font-bold">Altura Salto</span>
                      <span className="text-lg font-mono font-black text-emerald-400">
                        {jumpResult.heightCm} cm
                      </span>
                    </div>
                    <div className="p-2.5 rounded-xl bg-slate-900 border border-slate-800">
                      <span className="text-[10px] text-slate-400 uppercase block font-bold">Tiempo Vuelo</span>
                      <span className="text-lg font-mono font-black text-sky-400">
                        {jumpResult.flightTimeMs} ms
                      </span>
                    </div>
                    <div className="p-2.5 rounded-xl bg-slate-900 border border-slate-800">
                      <span className="text-[10px] text-slate-400 uppercase block font-bold">Potencia (Sayers)</span>
                      <span className="text-lg font-mono font-black text-amber-400">
                        {jumpResult.peakPowerWatts} W
                      </span>
                      <span className="text-[10px] text-slate-500 block">{jumpResult.relativePower} W/kg</span>
                    </div>
                    <div className="p-2.5 rounded-xl bg-slate-900 border border-slate-800">
                      <span className="text-[10px] text-slate-400 uppercase block font-bold">
                        {jumpResult.rsi != null ? 'RSI (Reactividad)' : 'Fórmula Física'}
                      </span>
                      <span className="text-lg font-mono font-black text-purple-400">
                        {jumpResult.rsi != null ? `${jumpResult.rsi}` : 'h=½g(t/2)²'}
                      </span>
                      {jumpResult.contactTimeMs != null && (
                        <span className="text-[10px] text-slate-400 block">
                          Contacto: <strong className="text-white">{jumpResult.contactTimeMs} ms</strong>{' '}
                          ({jumpResult.contactTimeMs < 200 ? 'Excelente' : jumpResult.contactTimeMs <= 250 ? 'Moderado' : 'Lento'})
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Diagnóstico específico Drop Jump si falta marcar Contacto Inicial */}
                  {jumpType === 'DROP_JUMP' && jumpResult.contactTimeMs == null && (
                    <div className="p-2.5 rounded-xl bg-purple-950/30 border border-purple-500/40 text-[11px] text-purple-200">
                      Marca también <strong>1. Contacto Inicial (Suelo)</strong> al caer del cajón para medir el <strong>Tiempo de Contacto (ms)</strong> y el <strong>RSI</strong>.
                    </div>
                  )}

                  {/* Índice de Potencia & Elasticidad (CMJ vs SJ) + Asimetría Unilateral en vivo */}
                  {(jumpLiveComparisons.cmjSj || jumpLiveComparisons.asymmetry) && (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      {jumpLiveComparisons.cmjSj && (
                        <div className="p-3 rounded-xl bg-slate-900 border border-sky-500/35 space-y-1 text-xs">
                          <span className="text-[10px] font-black uppercase text-sky-400 block">
                            Índice de Potencia & Elasticidad (CMJ vs SJ)
                          </span>
                          <div className="flex items-baseline justify-between gap-2 font-mono">
                            <span className="text-slate-300">
                              CMJ <strong>{jumpLiveComparisons.cmjSj.bestCmj}</strong> vs SJ <strong>{jumpLiveComparisons.cmjSj.bestSj} cm</strong>
                            </span>
                            <span className="font-black text-sky-300">
                              IE {jumpLiveComparisons.cmjSj.iePct}%
                            </span>
                          </div>
                          <p className="text-[11px] text-slate-400">
                            Ganancia elástica: <strong className="text-emerald-400">{jumpLiveComparisons.cmjSj.deltaWatts >= 0 ? '+' : ''}{jumpLiveComparisons.cmjSj.deltaWatts} W</strong> ({jumpLiveComparisons.cmjSj.deltaRel >= 0 ? '+' : ''}{jumpLiveComparisons.cmjSj.deltaRel} W/kg)
                          </p>
                        </div>
                      )}

                      {jumpLiveComparisons.asymmetry && (
                        <div className={`p-3 rounded-xl border space-y-1 text-xs ${
                          jumpLiveComparisons.asymmetry.status === 'risk'
                            ? 'bg-red-950/25 border-red-500/45'
                            : jumpLiveComparisons.asymmetry.status === 'caution'
                              ? 'bg-amber-950/25 border-amber-500/45'
                              : 'bg-slate-900 border-emerald-500/35'
                        }`}>
                          <span className="text-[10px] font-black uppercase text-amber-400 block">
                            Asimetría Unilateral (Der vs Izq)
                          </span>
                          <div className="flex items-baseline justify-between gap-2 font-mono">
                            <span className="text-slate-300">
                              Der <strong>{jumpLiveComparisons.asymmetry.bestRight}</strong> vs Izq <strong>{jumpLiveComparisons.asymmetry.bestLeft} cm</strong>
                            </span>
                            <span className={`font-black ${
                              jumpLiveComparisons.asymmetry.status === 'risk'
                                ? 'text-red-400'
                                : jumpLiveComparisons.asymmetry.status === 'caution'
                                  ? 'text-amber-300'
                                  : 'text-emerald-400'
                            }`}>
                              {jumpLiveComparisons.asymmetry.pct}%
                            </span>
                          </div>
                          <p className="text-[11px] text-slate-400">
                            Dominante: <strong className="text-white">{jumpLiveComparisons.asymmetry.dominant}</strong> ·{' '}
                            {jumpLiveComparisons.asymmetry.status === 'risk'
                              ? 'Riesgo (≥15%)'
                              : jumpLiveComparisons.asymmetry.status === 'caution'
                                ? 'Precaución (10–15%)'
                                : 'Simétrico (<10%)'}
                          </p>
                        </div>
                      )}
                    </div>
                  )}

                  {/* 3 Capturas del Salto + Comentario Técnico */}
                  <div className="space-y-2 pt-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[11px] font-black uppercase tracking-wider text-emerald-400 inline-flex items-center gap-1.5">
                        <Camera className="w-3.5 h-3.5" />
                        <span>3 Capturas del Salto (se guardan en la ficha)</span>
                      </span>
                      <button
                        type="button"
                        disabled={isCapturingJumpSnaps}
                        onClick={() => captureJumpSnapshots(jumpResult)}
                        className="px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-[11px] font-bold text-sky-300"
                      >
                        {isCapturingJumpSnaps ? 'Capturando...' : (jumpSnapshots.length > 0 ? 'Recapturar 3 fotos' : 'Capturar 3 fotos ahora')}
                      </button>
                    </div>

                    {jumpSnapshots.length > 0 && (
                      <div className="grid grid-cols-3 gap-2">
                        {jumpSnapshots.map((snap, idx) => (
                          <div key={snap.key || idx} className="rounded-xl overflow-hidden bg-black border border-slate-800">
                            <img src={snap.imageDataUrl} alt={snap.label} className="w-full aspect-[3/4] object-contain" />
                            <div className="px-2 py-1 bg-slate-900 border-t border-slate-800 text-[10px] font-bold text-white truncate">
                              {idx + 1}. {snap.shortLabel}
                            </div>
                          </div>
                        ))}
                      </div>
                    )}

                    <textarea
                      rows={2}
                      value={jumpComment}
                      onChange={e => setJumpComment(e.target.value)}
                      placeholder="Comentario técnico del salto (ej: buena rigidez de tobillo en Drop Jump, rodilla estable en aterrizaje unilateral)..."
                      className="w-full bg-slate-900 border border-slate-800 focus:border-emerald-500 rounded-xl px-3 py-2 text-xs text-white placeholder-slate-500 outline-none resize-none"
                    />
                  </div>

                  <button
                    type="button"
                    disabled={isSaving || !athlete?.id}
                    onClick={() => handleSaveJumpRecord(jumpResult)}
                    className="w-full py-2.5 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white text-xs font-black inline-flex items-center justify-center gap-2 shadow"
                  >
                    <Save className="w-4 h-4" />
                    <span>
                      {isSaving
                        ? 'Guardando...'
                        : `Guardar Salto + 3 fotos en ficha de ${athlete?.name || 'Atleta'}`}
                    </span>
                  </button>
                </div>
              )}
            </div>
          )}
        </div>
      )}
      {/* Modal de vista previa de las 3 capturas */}
      {previewModalOpen && barbellResult?.summary && (
        <VbtTrajectoryModal
          record={{
            exercise: exerciseName || 'Levantamiento',
            load: parseFloat(loadKg) || 0,
            velocity: barbellResult.summary.primaryVelocity,
            velocityMetric: barbellResult.model?.usesPeak ? 'VP' : 'VMP',
            peakVelocity: barbellResult.summary.bestPeak,
            meanVelocity: barbellResult.summary.bestMean,
            romCm: barbellResult.summary.avgRomCm,
            estimated1RMPct: barbellResult.summary.estPct1RM,
            date: toLocalISODate(new Date()),
            comment: techComment,
            trajectorySnapshots: barbellResult.trajectorySnapshots || []
          }}
          athleteName={athlete?.name}
          onClose={() => setPreviewModalOpen(false)}
        />
      )}
    </div>
  );
};
