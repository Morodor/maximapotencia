// Web Audio API Synthesizer (Loud Gym Compressor + Retro Video Game Themes) & Haptic Vibration Engine
let audioCtx = null;
let masterCompressor = null;

export const TIMER_SOUND_THEMES = [
  { id: 'arcade', label: 'Arcade 8-Bit (Power-Up)' },
  { id: 'fighting', label: 'Ring / Combate (Campana)' },
  { id: 'levelup', label: 'Retro Level-Up (RPG)' },
  { id: 'gym_horn', label: 'Bocina Gimnasio (Fuerte)' }
];

function getAudioContext() {
  if (typeof window === 'undefined') return null;
  if (!audioCtx) {
    const AudioContextClass = window.AudioContext || window.webkitAudioContext;
    if (AudioContextClass) {
      audioCtx = new AudioContextClass();
    }
  }
  if (audioCtx && audioCtx.state === 'suspended') {
    audioCtx.resume().catch(() => {});
  }
  return audioCtx;
}

function getMasterNode(ctx) {
  if (!masterCompressor || masterCompressor.context !== ctx) {
    masterCompressor = ctx.createDynamicsCompressor();
    masterCompressor.threshold.setValueAtTime(-12, ctx.currentTime);
    masterCompressor.knee.setValueAtTime(12, ctx.currentTime);
    masterCompressor.ratio.setValueAtTime(8, ctx.currentTime);
    masterCompressor.attack.setValueAtTime(0.002, ctx.currentTime);
    masterCompressor.release.setValueAtTime(0.12, ctx.currentTime);
    masterCompressor.connect(ctx.destination);
  }
  return masterCompressor;
}

function playNote(ctx, dest, freq, startOffset, duration, type = 'square', peakGain = 0.72, slideToFreq = null) {
  const now = ctx.currentTime + startOffset;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, now);
  if (slideToFreq) {
    osc.frequency.exponentialRampToValueAtTime(slideToFreq, now + duration);
  }
  gain.gain.setValueAtTime(0.001, now);
  gain.gain.linearRampToValueAtTime(peakGain, now + 0.01);
  gain.gain.setValueAtTime(peakGain * 0.88, now + Math.max(0.02, duration * 0.65));
  gain.gain.exponentialRampToValueAtTime(0.001, now + duration);
  osc.connect(gain);
  gain.connect(dest);
  osc.start(now);
  osc.stop(now + duration + 0.02);
}

export function playBeep(freq = 880, duration = 0.15, type = 'sine', volume = 0.25) {
  try {
    const ctx = getAudioContext();
    if (!ctx) return;
    const dest = getMasterNode(ctx);
    playNote(ctx, dest, freq, 0, duration, type, Math.min(0.95, Math.max(0.05, volume)));
  } catch {
    // Ignore audio errors on unsupported environments
  }
}

/**
 * Pitido de cuenta regresiva 3-2-1 bien audible en gimnasio
 */
export function playCountdownTick(theme = 'arcade', volumeBoost = 1.0) {
  try {
    const ctx = getAudioContext();
    if (!ctx) return;
    const dest = getMasterNode(ctx);
    const v = Math.min(0.95, 0.68 * volumeBoost);

    if (theme === 'arcade') {
      // Clásico pitido 8-bit tipo Mario Kart (440 Hz square)
      playNote(ctx, dest, 440, 0, 0.14, 'square', v);
    } else if (theme === 'fighting') {
      playNote(ctx, dest, 660, 0, 0.12, 'sawtooth', v * 0.9);
    } else if (theme === 'levelup') {
      playNote(ctx, dest, 587.33, 0, 0.12, 'square', v);
    } else {
      playNote(ctx, dest, 520, 0, 0.15, 'sawtooth', v);
    }
  } catch {}
}

/**
 * Reproduce una alerta sonora potente según el tema de videojuegos elegido
 * eventType: 'finish' | 'work_start' | 'rest_start' | 'round'
 */
export function playTimerSound(theme = 'arcade', eventType = 'finish', volumeBoost = 1.0) {
  try {
    const ctx = getAudioContext();
    if (!ctx) return;
    const dest = getMasterNode(ctx);
    const v = Math.min(0.98, 0.78 * volumeBoost);

    // Transición a descanso (tono descendente claro)
    if (eventType === 'rest_start') {
      playNote(ctx, dest, 784, 0, 0.12, 'square', v * 0.85);
      playNote(ctx, dest, 523.25, 0.13, 0.24, 'square', v * 0.85);
      return;
    }

    // Inicio de ronda EMOM / trabajo Tabata (tono ascendente enérgico)
    if (eventType === 'work_start' || eventType === 'round') {
      if (theme === 'fighting') {
        // Campana doble rápida de ring
        playNote(ctx, dest, 1180, 0, 0.22, 'sawtooth', v);
        playNote(ctx, dest, 1560, 0, 0.22, 'square', v * 0.65);
        playNote(ctx, dest, 1180, 0.24, 0.30, 'sawtooth', v);
        playNote(ctx, dest, 1560, 0.24, 0.30, 'square', v * 0.65);
      } else {
        // "GO!" 8-bit agudo (880 Hz -> 1175 Hz)
        playNote(ctx, dest, 880, 0, 0.12, 'square', v);
        playNote(ctx, dest, 1174.66, 0.12, 0.28, 'square', v);
      }
      return;
    }

    // EVENTO FINAL ('finish') — volumen máximo y melodía inconfundible
    if (theme === 'arcade') {
      // Fanfarria clásica 8-Bit Power-Up / Stage Clear (C5-E5-G5-C6 + acorde final)
      const notes = [
        [523.25, 0.00, 0.10],
        [659.25, 0.10, 0.10],
        [783.99, 0.20, 0.10],
        [1046.50, 0.30, 0.14],
        [783.99, 0.45, 0.10],
        [1046.50, 0.56, 0.42]
      ];
      notes.forEach(([f, t, d]) => {
        playNote(ctx, dest, f, t, d, 'square', v);
        playNote(ctx, dest, f / 2, t, d, 'triangle', v * 0.45);
      });
    } else if (theme === 'fighting') {
      // Triple campana metálica de ring de boxeo / fighting game
      [0, 0.26, 0.52].forEach((offset, idx) => {
        const dur = idx === 2 ? 0.55 : 0.22;
        playNote(ctx, dest, 1046, offset, dur, 'sawtooth', v);
        playNote(ctx, dest, 1480, offset, dur, 'square', v * 0.7);
        playNote(ctx, dest, 2217, offset, dur * 0.7, 'triangle', v * 0.45);
      });
    } else if (theme === 'levelup') {
      // Arpegio retro RPG Level-Up (D5-F#5-A5-D6-F#6)
      const arp = [587.33, 739.99, 880.0, 1174.66, 1479.98];
      arp.forEach((f, idx) => {
        const dur = idx === arp.length - 1 ? 0.45 : 0.11;
        playNote(ctx, dest, f, idx * 0.10, dur, 'square', v);
      });
    } else {
      // Bocina de Gimnasio (doble sawtooth desafinado tipo airhorn)
      playNote(ctx, dest, 440, 0, 0.32, 'sawtooth', v);
      playNote(ctx, dest, 446, 0, 0.32, 'sawtooth', v * 0.85);
      playNote(ctx, dest, 660, 0.38, 0.55, 'sawtooth', v);
      playNote(ctx, dest, 668, 0.38, 0.55, 'sawtooth', v * 0.85);
    }
  } catch {
    // Ignore audio errors
  }
}

export function playTimerFinishBeep(theme = 'arcade', volumeBoost = 1.0) {
  playTimerSound(theme, 'finish', volumeBoost);
}

export function hapticTap() {
  if (typeof navigator !== 'undefined' && navigator.vibrate) {
    try { navigator.vibrate(20); } catch {}
  }
}

export function hapticSuccess() {
  if (typeof navigator !== 'undefined' && navigator.vibrate) {
    try { navigator.vibrate([40, 50, 60]); } catch {}
  }
}

export function hapticAlert() {
  if (typeof navigator !== 'undefined' && navigator.vibrate) {
    try { navigator.vibrate([120, 60, 120, 60, 260]); } catch {}
  }
}
