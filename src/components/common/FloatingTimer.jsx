import React, { useState, useEffect, useRef, useCallback } from 'react';
import {
  Timer,
  Play,
  Pause,
  RotateCcw,
  Volume2,
  VolumeX,
  Minimize2,
  Plus,
  Minus,
  Flag,
  Gamepad2,
  Repeat,
  Flame
} from 'lucide-react';
import {
  TIMER_SOUND_THEMES,
  playTimerSound,
  playCountdownTick,
  hapticTap,
  hapticAlert
} from '../../utils/feedback';
import {
  startNativeTimerNotification,
  stopNativeTimerNotification
} from '../../utils/systemNotifications';

const MODES = [
  { id: 'rest', label: 'Descanso', icon: Timer },
  { id: 'emom', label: 'EMOM', icon: Repeat },
  { id: 'tabata', label: 'Tabata', icon: Flame },
  { id: 'stopwatch', label: 'Crono', icon: Timer }
];

const REST_PRESETS = [
  { label: '30s', secs: 30 },
  { label: '45s', secs: 45 },
  { label: '1m', secs: 60 },
  { label: '90s', secs: 90 },
  { label: '2m', secs: 120 },
  { label: '3m', secs: 180 },
  { label: '5m', secs: 300 }
];

export const FloatingTimer = () => {
  const [isMinimized, setIsMinimized] = useState(true);
  const [mode, setMode] = useState('rest'); // 'rest' | 'emom' | 'tabata' | 'stopwatch'

  // Audio settings persisted
  const [soundEnabled, setSoundEnabled] = useState(true);
  const [soundTheme, setSoundTheme] = useState(() => {
    try {
      return localStorage.getItem('mp_timer_sound_theme') || 'arcade';
    } catch {
      return 'arcade';
    }
  });
  const [volumeBoost, setVolumeBoost] = useState(() => {
    try {
      const saved = parseFloat(localStorage.getItem('mp_timer_volume'));
      return Number.isFinite(saved) ? saved : 1.15;
    } catch {
      return 1.15;
    }
  });

  // Shared run state
  const [isRunning, setIsRunning] = useState(false);
  const [justFinished, setJustFinished] = useState(false);

  // Mode 1: Rest
  const [initialSeconds, setInitialSeconds] = useState(90);
  const [secondsLeft, setSecondsLeft] = useState(90);

  // Mode 2: EMOM
  const [emomInterval, setEmomInterval] = useState(60); // 60 | 90 | 120
  const [emomTotalRounds, setEmomTotalRounds] = useState(10);
  const [emomRound, setEmomRound] = useState(1);

  // Mode 3: Tabata / HIIT
  const [tabataWork, setTabataWork] = useState(20);
  const [tabataRest, setTabataRest] = useState(10);
  const [tabataTotalRounds, setTabataTotalRounds] = useState(8);
  const [tabataRound, setTabataRound] = useState(1);
  const [tabataPhase, setTabataPhase] = useState('work'); // 'work' | 'rest'

  // Mode 4: Stopwatch
  const [elapsedMs, setElapsedMs] = useState(0);
  const [laps, setLaps] = useState([]);

  // Absolute wall-clock refs (precisión real en segundo plano o pantalla bloqueada)
  const phaseEndTimeRef = useRef(null);
  const stopwatchStartRef = useRef(null);
  const stopwatchAccumRef = useRef(0);
  const lastBeepSecRef = useRef(null);

  // Refs for latest config inside interval callback
  const stateRef = useRef({});
  stateRef.current = {
    mode,
    soundEnabled,
    soundTheme,
    volumeBoost,
    emomInterval,
    emomTotalRounds,
    emomRound,
    tabataWork,
    tabataRest,
    tabataTotalRounds,
    tabataRound,
    tabataPhase
  };

  useEffect(() => {
    try { localStorage.setItem('mp_timer_sound_theme', soundTheme); } catch {}
  }, [soundTheme]);

  useEffect(() => {
    try { localStorage.setItem('mp_timer_volume', String(volumeBoost)); } catch {}
  }, [volumeBoost]);

  const syncNativeTimer = useCallback((opts = {}) => {
    const st = stateRef.current;
    const activeMode = opts.mode || st.mode;
    const activeSound = opts.soundEnabled !== undefined ? opts.soundEnabled : st.soundEnabled;

    if (activeMode === 'stopwatch') {
      const baseStart = opts.startTimeMs || (
        stopwatchStartRef.current != null
          ? stopwatchStartRef.current - stopwatchAccumRef.current
          : Date.now()
      );
      startNativeTimerNotification({
        endTimeMs: 0,
        startTimeMs: baseStart,
        title: 'Cronómetro activo',
        body: 'Contando tiempo — Máxima Potencia',
        soundEnabled: activeSound
      });
      return;
    }

    const targetEnd = opts.endTimeMs || phaseEndTimeRef.current || 0;
    if (targetEnd <= Date.now()) return;

    let title = 'Descanso en curso';
    let body = 'Máxima Potencia · Toca para abrir';
    let alarmTitle = '¡Descanso finalizado!';
    let alarmBody = 'Listo para la siguiente serie. Toca para volver a Máxima Potencia.';

    if (activeMode === 'emom') {
      const r = opts.emomRound ?? st.emomRound;
      const tot = opts.emomTotalRounds ?? st.emomTotalRounds;
      title = `EMOM · Ronda ${r}/${tot}`;
      body = 'Cronómetro en curso — Máxima Potencia';
      alarmTitle = r < tot ? `EMOM · Ronda ${r} completada` : '¡EMOM completado!';
      alarmBody = r < tot ? `Comienza ronda ${r + 1} de ${tot}.` : 'Todas las rondas finalizadas.';
    } else if (activeMode === 'tabata') {
      const r = opts.tabataRound ?? st.tabataRound;
      const tot = opts.tabataTotalRounds ?? st.tabataTotalRounds;
      const ph = opts.tabataPhase ?? st.tabataPhase;
      title = `Tabata · ${ph === 'work' ? 'TRABAJO' : 'DESCANSO'} (R${r}/${tot})`;
      body = 'Cronómetro en curso — Máxima Potencia';
      alarmTitle = ph === 'work' ? `Tabata · Fin trabajo (R${r}/${tot})` : `Tabata · Fin descanso (R${r}/${tot})`;
      alarmBody = 'Toca para volver al cronómetro de Máxima Potencia.';
    }

    startNativeTimerNotification({
      endTimeMs: targetEnd,
      startTimeMs: 0,
      title,
      body,
      alarmTitle,
      alarmBody,
      soundEnabled: activeSound
    });
  }, []);

  const stopAll = useCallback(() => {
    phaseEndTimeRef.current = null;
    stopwatchStartRef.current = null;
    lastBeepSecRef.current = null;
    setIsRunning(false);
    stopNativeTimerNotification({ clearAlarmNotification: true });
  }, []);

  useEffect(() => {
    return () => {
      stopNativeTimerNotification({ clearAlarmNotification: false });
    };
  }, []);

  // Si el usuario activa/silencia el sonido con el cronómetro corriendo, actualizar la alarma nativa
  useEffect(() => {
    if (!isRunning) return;
    syncNativeTimer({ soundEnabled });
  }, [soundEnabled, isRunning, syncNativeTimer]);

  const switchMode = (nextMode) => {
    hapticTap();
    stopAll();
    setJustFinished(false);
    setMode(nextMode);
    if (nextMode === 'rest') {
      setSecondsLeft(initialSeconds);
    } else if (nextMode === 'emom') {
      setEmomRound(1);
      setSecondsLeft(emomInterval);
    } else if (nextMode === 'tabata') {
      setTabataRound(1);
      setTabataPhase('work');
      setSecondsLeft(tabataWork);
    } else if (nextMode === 'stopwatch') {
      stopwatchAccumRef.current = 0;
      setElapsedMs(0);
      setLaps([]);
    }
  };

  const syncTick = useCallback(() => {
    const st = stateRef.current;

    if (st.mode === 'stopwatch') {
      if (stopwatchStartRef.current != null) {
        setElapsedMs(stopwatchAccumRef.current + (Date.now() - stopwatchStartRef.current));
      }
      return;
    }

    if (!phaseEndTimeRef.current) return;
    const now = Date.now();
    const remMs = phaseEndTimeRef.current - now;
    const nextSecs = Math.max(0, Math.ceil(remMs / 1000));

    if (nextSecs > 0) {
      setSecondsLeft(nextSecs);
      if (nextSecs <= 3 && st.soundEnabled && lastBeepSecRef.current !== nextSecs) {
        lastBeepSecRef.current = nextSecs;
        playCountdownTick(st.soundTheme, st.volumeBoost);
      }
      return;
    }

    // La fase actual llegó a 0
    lastBeepSecRef.current = null;
    const alreadyFiredInBackground = remMs <= -1500;

    if (st.mode === 'rest') {
      phaseEndTimeRef.current = null;
      setSecondsLeft(0);
      setIsRunning(false);
      setJustFinished(true);
      if (!alreadyFiredInBackground) {
        stopNativeTimerNotification({ clearAlarmNotification: false });
        if (st.soundEnabled) playTimerSound(st.soundTheme, 'finish', st.volumeBoost);
        hapticAlert();
      }
      return;
    }

    if (st.mode === 'emom') {
      if (st.emomRound < st.emomTotalRounds) {
        const nextR = st.emomRound + 1;
        const nextEnd = now + st.emomInterval * 1000;
        setEmomRound(nextR);
        setSecondsLeft(st.emomInterval);
        phaseEndTimeRef.current = nextEnd;
        syncNativeTimer({ mode: 'emom', endTimeMs: nextEnd, emomRound: nextR });
        if (!alreadyFiredInBackground && st.soundEnabled) playTimerSound(st.soundTheme, 'round', st.volumeBoost);
        hapticTap();
      } else {
        phaseEndTimeRef.current = null;
        setSecondsLeft(0);
        setIsRunning(false);
        setJustFinished(true);
        if (!alreadyFiredInBackground) {
          stopNativeTimerNotification({ clearAlarmNotification: false });
          if (st.soundEnabled) playTimerSound(st.soundTheme, 'finish', st.volumeBoost);
          hapticAlert();
        }
      }
      return;
    }

    if (st.mode === 'tabata') {
      if (st.tabataPhase === 'work') {
        if (st.tabataRest > 0) {
          const nextEnd = now + st.tabataRest * 1000;
          setTabataPhase('rest');
          setSecondsLeft(st.tabataRest);
          phaseEndTimeRef.current = nextEnd;
          syncNativeTimer({ mode: 'tabata', endTimeMs: nextEnd, tabataPhase: 'rest', tabataRound: st.tabataRound });
          if (!alreadyFiredInBackground && st.soundEnabled) playTimerSound(st.soundTheme, 'rest_start', st.volumeBoost);
          hapticTap();
        } else if (st.tabataRound < st.tabataTotalRounds) {
          const nextR = st.tabataRound + 1;
          const nextEnd = now + st.tabataWork * 1000;
          setTabataRound(nextR);
          setSecondsLeft(st.tabataWork);
          phaseEndTimeRef.current = nextEnd;
          syncNativeTimer({ mode: 'tabata', endTimeMs: nextEnd, tabataPhase: 'work', tabataRound: nextR });
          if (!alreadyFiredInBackground && st.soundEnabled) playTimerSound(st.soundTheme, 'work_start', st.volumeBoost);
        } else {
          phaseEndTimeRef.current = null;
          setSecondsLeft(0);
          setIsRunning(false);
          setJustFinished(true);
          if (!alreadyFiredInBackground) {
            stopNativeTimerNotification({ clearAlarmNotification: false });
            if (st.soundEnabled) playTimerSound(st.soundTheme, 'finish', st.volumeBoost);
            hapticAlert();
          }
        }
      } else {
        // Terminó descanso -> siguiente ronda de trabajo o fin
        if (st.tabataRound < st.tabataTotalRounds) {
          const nextR = st.tabataRound + 1;
          const nextEnd = now + st.tabataWork * 1000;
          setTabataRound(nextR);
          setTabataPhase('work');
          setSecondsLeft(st.tabataWork);
          phaseEndTimeRef.current = nextEnd;
          syncNativeTimer({ mode: 'tabata', endTimeMs: nextEnd, tabataPhase: 'work', tabataRound: nextR });
          if (!alreadyFiredInBackground && st.soundEnabled) playTimerSound(st.soundTheme, 'work_start', st.volumeBoost);
          hapticTap();
        } else {
          phaseEndTimeRef.current = null;
          setSecondsLeft(0);
          setIsRunning(false);
          setJustFinished(true);
          if (!alreadyFiredInBackground) {
            stopNativeTimerNotification({ clearAlarmNotification: false });
            if (st.soundEnabled) playTimerSound(st.soundTheme, 'finish', st.volumeBoost);
            hapticAlert();
          }
        }
      }
    }
  }, [syncNativeTimer]);

  useEffect(() => {
    if (!isRunning) return;

    syncTick();
    const intervalMs = mode === 'stopwatch' ? 100 : 200;
    const interval = setInterval(syncTick, intervalMs);

    const handleResume = () => {
      if (document.visibilityState !== 'hidden') {
        syncTick();
      }
    };
    document.addEventListener('visibilitychange', handleResume);
    window.addEventListener('focus', handleResume);

    return () => {
      clearInterval(interval);
      document.removeEventListener('visibilitychange', handleResume);
      window.removeEventListener('focus', handleResume);
    };
  }, [isRunning, mode, syncTick]);

  const startPreset = (secs) => {
    hapticTap();
    const endMs = Date.now() + secs * 1000;
    setMode('rest');
    setInitialSeconds(secs);
    setSecondsLeft(secs);
    phaseEndTimeRef.current = endMs;
    lastBeepSecRef.current = null;
    setJustFinished(false);
    setIsRunning(true);
    setIsMinimized(true);
    syncNativeTimer({ mode: 'rest', endTimeMs: endMs });
  };

  const toggleRun = () => {
    hapticTap();
    if (mode === 'stopwatch') {
      if (isRunning) {
        if (stopwatchStartRef.current != null) {
          stopwatchAccumRef.current += Date.now() - stopwatchStartRef.current;
          setElapsedMs(stopwatchAccumRef.current);
          stopwatchStartRef.current = null;
        }
        setIsRunning(false);
        stopNativeTimerNotification({ clearAlarmNotification: true });
      } else {
        const now = Date.now();
        stopwatchStartRef.current = now;
        setIsRunning(true);
        syncNativeTimer({ mode: 'stopwatch', startTimeMs: now - stopwatchAccumRef.current });
      }
      return;
    }

    if (isRunning) {
      if (phaseEndTimeRef.current) {
        const rem = Math.max(0, Math.ceil((phaseEndTimeRef.current - Date.now()) / 1000));
        setSecondsLeft(rem);
      }
      phaseEndTimeRef.current = null;
      setIsRunning(false);
      stopNativeTimerNotification({ clearAlarmNotification: true });
    } else {
      let startSecs = secondsLeft;
      let nextEmomR = emomRound;
      let nextTabR = tabataRound;
      let nextTabPh = tabataPhase;
      if (secondsLeft === 0 || justFinished) {
        setJustFinished(false);
        if (mode === 'rest') {
          startSecs = initialSeconds;
        } else if (mode === 'emom') {
          nextEmomR = 1;
          setEmomRound(1);
          startSecs = emomInterval;
        } else if (mode === 'tabata') {
          nextTabR = 1;
          nextTabPh = 'work';
          setTabataRound(1);
          setTabataPhase('work');
          startSecs = tabataWork;
        }
        setSecondsLeft(startSecs);
      }
      const endMs = Date.now() + startSecs * 1000;
      phaseEndTimeRef.current = endMs;
      lastBeepSecRef.current = null;
      setIsRunning(true);
      syncNativeTimer({
        mode,
        endTimeMs: endMs,
        emomRound: nextEmomR,
        tabataRound: nextTabR,
        tabataPhase: nextTabPh
      });
      if (soundEnabled && (mode === 'emom' || mode === 'tabata')) {
        playTimerSound(soundTheme, 'work_start', volumeBoost);
      }
    }
  };

  const resetTimer = () => {
    hapticTap();
    stopAll();
    setJustFinished(false);
    if (mode === 'rest') {
      setSecondsLeft(initialSeconds);
    } else if (mode === 'emom') {
      setEmomRound(1);
      setSecondsLeft(emomInterval);
    } else if (mode === 'tabata') {
      setTabataRound(1);
      setTabataPhase('work');
      setSecondsLeft(tabataWork);
    } else if (mode === 'stopwatch') {
      stopwatchAccumRef.current = 0;
      setElapsedMs(0);
      setLaps([]);
    }
  };

  const adjustTime = (delta) => {
    hapticTap();
    if (isRunning && phaseEndTimeRef.current) {
      const currentRem = Math.max(0, Math.ceil((phaseEndTimeRef.current - Date.now()) / 1000));
      const nextRem = Math.max(5, currentRem + delta);
      const nextEnd = Date.now() + nextRem * 1000;
      phaseEndTimeRef.current = nextEnd;
      setSecondsLeft(nextRem);
      if (mode === 'rest') setInitialSeconds(prev => Math.max(nextRem, prev + delta));
      syncNativeTimer({ endTimeMs: nextEnd });
    } else {
      setSecondsLeft(prev => Math.max(5, prev + delta));
      if (mode === 'rest') setInitialSeconds(prev => Math.max(5, prev + delta));
    }
  };

  const addLap = () => {
    hapticTap();
    const cur = stopwatchStartRef.current != null
      ? stopwatchAccumRef.current + (Date.now() - stopwatchStartRef.current)
      : elapsedMs;
    setLaps(prev => [{ num: prev.length + 1, ms: cur }, ...prev].slice(0, 12));
  };

  const formatTime = (secs) => {
    const mins = Math.floor(secs / 60);
    const rem = secs % 60;
    return `${mins.toString().padStart(2, '0')}:${rem.toString().padStart(2, '0')}`;
  };

  const formatStopwatch = (ms) => {
    const totalSec = Math.floor(ms / 1000);
    const mins = Math.floor(totalSec / 60);
    const secs = totalSec % 60;
    const tenths = Math.floor((ms % 1000) / 100);
    return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}.${tenths}`;
  };

  const currentPhaseTotal = mode === 'rest'
    ? initialSeconds
    : mode === 'emom'
      ? emomInterval
      : mode === 'tabata'
        ? (tabataPhase === 'work' ? tabataWork : tabataRest)
        : 1;

  const progressPercent = mode === 'stopwatch'
    ? 0
    : currentPhaseTotal > 0
      ? Math.min(100, Math.max(0, ((currentPhaseTotal - secondsLeft) / currentPhaseTotal) * 100))
      : 0;

  // Floating Minimized Button (arriba de barras fijas inferiores en móvil)
  if (isMinimized) {
    const pillLabel = justFinished
      ? '¡TIEMPO!'
      : mode === 'stopwatch'
        ? formatStopwatch(elapsedMs)
        : mode === 'emom'
          ? `R${emomRound} · ${formatTime(secondsLeft)}`
          : mode === 'tabata'
            ? `${tabataPhase === 'work' ? 'GO' : 'OFF'} · ${formatTime(secondsLeft)}`
            : formatTime(secondsLeft);

    return (
      <div className="no-print fixed bottom-[154px] lg:bottom-6 right-3 lg:right-5 z-40">
        <button
          onClick={() => { hapticTap(); setIsMinimized(false); }}
          className={`flex items-center gap-2 px-3 py-2 rounded-full shadow-2xl border backdrop-blur-md transition-all duration-200 transform hover:scale-105 active:scale-95 ${
            justFinished
              ? 'bg-emerald-600 text-white border-emerald-400 animate-bounce'
              : isRunning && mode === 'tabata' && tabataPhase === 'work'
              ? 'bg-emerald-950/95 text-emerald-300 border-emerald-500/70 ring-2 ring-emerald-500/30'
              : isRunning
              ? 'bg-slate-900/95 text-red-400 border-red-500/60 ring-2 ring-red-500/30'
              : 'bg-slate-900/90 text-slate-300 border-slate-700/80 hover:border-slate-600'
          }`}
        >
          <Timer className={`w-4 h-4 ${isRunning ? 'animate-spin' : ''}`} style={{ animationDuration: '4s' }} />
          <span className="font-mono font-bold text-xs sm:text-sm tracking-tight text-white">
            {pillLabel}
          </span>
          {isRunning && (
            <span className="relative flex h-2 w-2">
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-red-400 opacity-75"></span>
              <span className="relative inline-flex rounded-full h-2 w-2 bg-red-500"></span>
            </span>
          )}
        </button>
      </div>
    );
  }

  // Expanded Overlay Card
  return (
    <div className="no-print fixed bottom-20 lg:bottom-6 right-3 left-3 sm:left-auto sm:right-4 z-50 sm:w-[400px] max-h-[82dvh] flex flex-col overflow-hidden bg-slate-900/95 backdrop-blur-xl border border-slate-700/80 rounded-3xl shadow-2xl text-white animate-in fade-in zoom-in-95">
      {/* Header */}
      <div className="shrink-0 flex items-center justify-between px-4 pt-4 pb-3 border-b border-slate-800">
        <div className="flex items-center gap-2">
          <div className="w-7 h-7 rounded-lg bg-red-600/20 text-red-400 flex items-center justify-center">
            <Timer className="w-4 h-4" />
          </div>
          <div>
            <h4 className="font-bold text-sm text-white">Cronómetro Pro</h4>
            <span className="text-[10px] text-slate-400 font-medium">Precisión real · Audio potente</span>
          </div>
        </div>
        <div className="flex items-center gap-1">
          <button
            onClick={() => setSoundEnabled(!soundEnabled)}
            className="p-1.5 rounded-lg text-slate-400 hover:text-white transition-colors"
            title={soundEnabled ? 'Silenciar' : 'Activar sonido'}
          >
            {soundEnabled ? <Volume2 className="w-4 h-4 text-emerald-400" /> : <VolumeX className="w-4 h-4 text-slate-500" />}
          </button>
          <button
            onClick={() => { hapticTap(); setIsMinimized(true); }}
            className="p-1.5 rounded-lg text-slate-400 hover:text-white transition-colors"
            title="Minimizar"
          >
            <Minimize2 className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Selector de 4 Modos */}
      <div className="shrink-0 px-4 pt-3">
        <div className="grid grid-cols-4 gap-1 bg-slate-950 p-1 rounded-xl border border-slate-800">
          {MODES.map(m => {
            const Icon = m.icon;
            const active = mode === m.id;
            return (
              <button
                key={m.id}
                type="button"
                onClick={() => switchMode(m.id)}
                className={`py-1.5 px-1 rounded-lg text-[11px] font-bold flex items-center justify-center gap-1 transition-all ${
                  active ? 'bg-red-600 text-white shadow' : 'text-slate-400 hover:text-white'
                }`}
              >
                <Icon className="w-3 h-3 shrink-0" />
                <span>{m.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Body scrollable */}
      <div className="flex-1 overflow-y-auto custom-scrollbar px-4 py-4 space-y-4">
        {/* Display Principal */}
        <div className="text-center flex flex-col items-center justify-center">
          {mode === 'emom' && (
            <span className="mb-1 px-2.5 py-0.5 rounded-full bg-sky-500/15 border border-sky-500/40 text-sky-300 text-[11px] font-black uppercase">
              EMOM · Ronda {emomRound} / {emomTotalRounds}
            </span>
          )}
          {mode === 'tabata' && (
            <span className={`mb-1 px-2.5 py-0.5 rounded-full border text-[11px] font-black uppercase ${
              tabataPhase === 'work'
                ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-300'
                : 'bg-amber-500/15 border-amber-500/40 text-amber-300'
            }`}>
              {tabataPhase === 'work' ? 'TRABAJO' : 'DESCANSO'} · Ronda {tabataRound} / {tabataTotalRounds}
            </span>
          )}

          {justFinished ? (
            <div className="animate-bounce my-2">
              <span className="text-3xl font-black text-emerald-400 tracking-wider">
                {mode === 'rest' ? '¡A LA BARRA!' : '¡COMPLETADO!'}
              </span>
              <p className="text-xs text-emerald-300/80 mt-1 font-medium">
                {mode === 'rest' ? 'Descanso terminado. ¡Siguiente serie!' : 'Todas las rondas finalizadas.'}
              </p>
            </div>
          ) : (
            <>
              <div className={`font-mono text-5xl font-black tracking-tight ${
                mode === 'tabata' && isRunning
                  ? (tabataPhase === 'work' ? 'text-emerald-400' : 'text-amber-400')
                  : 'text-white'
              }`}>
                {mode === 'stopwatch' ? formatStopwatch(elapsedMs) : formatTime(secondsLeft)}
              </div>
              {mode !== 'stopwatch' && (
                <div className="w-full bg-slate-800 h-2 rounded-full mt-3 overflow-hidden">
                  <div
                    className={`h-full rounded-full transition-all duration-200 ${
                      mode === 'tabata' && tabataPhase === 'work'
                        ? 'bg-gradient-to-r from-emerald-500 to-teal-400'
                        : 'bg-gradient-to-r from-red-600 to-amber-500'
                    }`}
                    style={{ width: `${progressPercent}%` }}
                  />
                </div>
              )}
            </>
          )}

          {mode === 'rest' && (
            <div className="flex items-center gap-2 mt-3">
              <button
                onClick={() => adjustTime(-15)}
                className="flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-semibold text-slate-300"
              >
                <Minus className="w-3 h-3" /> 15s
              </button>
              <button
                onClick={() => adjustTime(15)}
                className="flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-semibold text-slate-300"
              >
                <Plus className="w-3 h-3" /> 15s
              </button>
            </div>
          )}
        </div>

        {/* Controles Principales */}
        <div className="flex items-center justify-center gap-2.5">
          <button
            onClick={resetTimer}
            className="p-3 rounded-2xl bg-slate-800 hover:bg-slate-700 text-slate-300 transition-colors"
            title="Reiniciar"
          >
            <RotateCcw className="w-5 h-5" />
          </button>
          <button
            onClick={toggleRun}
            className={`flex-1 py-3 px-5 rounded-2xl font-bold flex items-center justify-center gap-2 shadow-lg transition-transform active:scale-95 ${
              isRunning
                ? 'bg-amber-600 hover:bg-amber-700 text-white'
                : 'bg-red-600 hover:bg-red-700 text-white'
            }`}
          >
            {isRunning ? <Pause className="w-5 h-5" /> : <Play className="w-5 h-5" />}
            <span>{isRunning ? 'Pausar' : (justFinished ? 'Repetir' : 'Iniciar')}</span>
          </button>
          {mode === 'stopwatch' && (
            <button
              onClick={addLap}
              disabled={!isRunning && elapsedMs === 0}
              className="p-3 rounded-2xl bg-sky-600 hover:bg-sky-500 disabled:opacity-40 text-white transition-colors"
              title="Registrar vuelta (Lap)"
            >
              <Flag className="w-5 h-5" />
            </button>
          )}
        </div>

        {/* Configuración específica por modo */}
        {mode === 'rest' && (
          <div className="pt-2 border-t border-slate-800">
            <span className="text-[10px] uppercase font-bold text-slate-400 tracking-wider block mb-2">
              Presets Rápidos
            </span>
            <div className="grid grid-cols-4 sm:grid-cols-7 gap-1.5">
              {REST_PRESETS.map(p => (
                <button
                  key={p.secs}
                  onClick={() => startPreset(p.secs)}
                  className="py-1.5 rounded-xl bg-slate-800/80 hover:bg-red-600/30 hover:border-red-500/50 border border-slate-700/60 text-[11px] font-bold text-slate-300 hover:text-white transition-all text-center"
                >
                  {p.label}
                </button>
              ))}
            </div>
          </div>
        )}

        {mode === 'emom' && !isRunning && (
          <div className="pt-2 border-t border-slate-800 grid grid-cols-2 gap-2.5 text-xs">
            <div>
              <label className="text-[10px] uppercase font-bold text-slate-400 block mb-1">Cada cuánto</label>
              <select
                value={emomInterval}
                onChange={e => {
                  const val = Number(e.target.value);
                  setEmomInterval(val);
                  setSecondsLeft(val);
                }}
                className="w-full bg-slate-950 border border-slate-700 rounded-xl px-2.5 py-1.5 text-white font-mono font-bold"
              >
                <option value={60}>1:00 (EMOM)</option>
                <option value={90}>1:30 (E90S)</option>
                <option value={120}>2:00 (E2MOM)</option>
                <option value={180}>3:00 (E3MOM)</option>
              </select>
            </div>
            <div>
              <label className="text-[10px] uppercase font-bold text-slate-400 block mb-1">Rondas totales</label>
              <input
                type="number"
                min={2}
                max={30}
                value={emomTotalRounds}
                onChange={e => setEmomTotalRounds(Math.max(2, Math.min(30, Number(e.target.value) || 2)))}
                className="w-full bg-slate-950 border border-slate-700 rounded-xl px-2.5 py-1.5 text-white font-mono font-bold"
              />
            </div>
          </div>
        )}

        {mode === 'tabata' && !isRunning && (
          <div className="pt-2 border-t border-slate-800 grid grid-cols-3 gap-2 text-xs">
            <div>
              <label className="text-[10px] uppercase font-bold text-emerald-400 block mb-1">Trabajo (s)</label>
              <input
                type="number"
                min={5}
                max={180}
                value={tabataWork}
                onChange={e => {
                  const v = Math.max(5, Number(e.target.value) || 20);
                  setTabataWork(v);
                  if (tabataPhase === 'work') setSecondsLeft(v);
                }}
                className="w-full bg-slate-950 border border-slate-700 rounded-xl px-2 py-1.5 text-white font-mono font-bold"
              />
            </div>
            <div>
              <label className="text-[10px] uppercase font-bold text-amber-400 block mb-1">Descanso (s)</label>
              <input
                type="number"
                min={0}
                max={180}
                value={tabataRest}
                onChange={e => setTabataRest(Math.max(0, Number(e.target.value) || 0))}
                className="w-full bg-slate-950 border border-slate-700 rounded-xl px-2 py-1.5 text-white font-mono font-bold"
              />
            </div>
            <div>
              <label className="text-[10px] uppercase font-bold text-slate-400 block mb-1">Rondas</label>
              <input
                type="number"
                min={1}
                max={30}
                value={tabataTotalRounds}
                onChange={e => setTabataTotalRounds(Math.max(1, Number(e.target.value) || 8))}
                className="w-full bg-slate-950 border border-slate-700 rounded-xl px-2 py-1.5 text-white font-mono font-bold"
              />
            </div>
          </div>
        )}

        {mode === 'stopwatch' && laps.length > 0 && (
          <div className="pt-2 border-t border-slate-800 max-h-28 overflow-y-auto custom-scrollbar space-y-1">
            {laps.map(l => (
              <div key={l.num} className="flex items-center justify-between text-xs px-2.5 py-1 rounded-lg bg-slate-950 border border-slate-800 font-mono">
                <span className="text-slate-400">Vuelta #{l.num}</span>
                <span className="font-bold text-sky-300">{formatStopwatch(l.ms)}</span>
              </div>
            ))}
          </div>
        )}

        {/* Selector de Sonido Estilo Videojuegos + Volumen Alto */}
        <div className="pt-2.5 border-t border-slate-800 space-y-2">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[10px] uppercase font-bold text-amber-400 flex items-center gap-1">
              <Gamepad2 className="w-3.5 h-3.5" />
              <span>Sonido de Alarma (Fuerte)</span>
            </span>
            <button
              type="button"
              onClick={() => {
                playTimerSound(soundTheme, 'finish', volumeBoost);
                hapticAlert();
              }}
              className="px-2 py-0.5 rounded-lg bg-amber-500/20 hover:bg-amber-500/35 border border-amber-500/40 text-amber-300 text-[10px] font-black transition-colors"
            >
              Probar sonido
            </button>
          </div>
          <div className="grid grid-cols-3 gap-1.5">
            <select
              value={soundTheme}
              onChange={e => setSoundTheme(e.target.value)}
              className="col-span-2 bg-slate-950 border border-slate-700 rounded-xl px-2.5 py-1.5 text-[11px] font-bold text-white"
            >
              {TIMER_SOUND_THEMES.map(t => (
                <option key={t.id} value={t.id}>{t.label}</option>
              ))}
            </select>
            <select
              value={volumeBoost}
              onChange={e => setVolumeBoost(parseFloat(e.target.value))}
              className="bg-slate-950 border border-slate-700 rounded-xl px-2 py-1.5 text-[11px] font-bold text-emerald-300"
            >
              <option value={0.7}>Medio</option>
              <option value={1.0}>Alto</option>
              <option value={1.25}>Máximo</option>
            </select>
          </div>
        </div>
      </div>
    </div>
  );
};
