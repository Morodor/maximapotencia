// src/components/common/CelebrationOverlay.jsx
import React, { useEffect, useRef } from 'react';
import { useApp } from '../../context/AppContext';
import { Trophy, Sparkles, Volume2, VolumeX, X, Award, Crown } from 'lucide-react';
import { playCelebrationSound } from '../../utils/achievementsEngine';
import { RankCrestSvg, AchievementMedalSvg } from '../achievements/RankMedalSvg';

const CONFETTI_COLORS = ['#ef4444', '#f59e0b', '#10b981', '#38bdf8', '#a855f7', '#fbbf24', '#ec4899'];

export const CelebrationOverlay = () => {
  const {
    celebrationEvent,
    setCelebrationEvent,
    celebrationSoundEnabled,
    toggleCelebrationSound
  } = useApp();

  const canvasRef = useRef(null);

  useEffect(() => {
    if (!celebrationEvent) return;

    if (celebrationSoundEnabled) {
      playCelebrationSound(celebrationEvent.type === 'rankup' ? 'rankup' : 'pr');
    }

    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    canvas.width = window.innerWidth;
    canvas.height = window.innerHeight;

    const particles = Array.from({ length: 95 }, () => {
      const angle = Math.random() * Math.PI * 2;
      const speed = 4 + Math.random() * 9;
      return {
        x: canvas.width / 2 + (Math.random() - 0.5) * 160,
        y: canvas.height * 0.35 + (Math.random() - 0.5) * 60,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - 4,
        size: 5 + Math.random() * 6,
        color: CONFETTI_COLORS[Math.floor(Math.random() * CONFETTI_COLORS.length)],
        rotation: Math.random() * 360,
        rotSpeed: (Math.random() - 0.5) * 12,
        opacity: 1
      };
    });

    let rafId = null;
    const startTime = performance.now();

    const animate = (now) => {
      const elapsed = now - startTime;
      ctx.clearRect(0, 0, canvas.width, canvas.height);

      particles.forEach((p) => {
        p.x += p.vx;
        p.y += p.vy;
        p.vy += 0.22; // gravedad
        p.vx *= 0.99;
        p.rotation += p.rotSpeed;
        if (elapsed > 1800) {
          p.opacity = Math.max(0, 1 - (elapsed - 1800) / 1000);
        }

        ctx.save();
        ctx.globalAlpha = p.opacity;
        ctx.translate(p.x, p.y);
        ctx.rotate((p.rotation * Math.PI) / 180);
        ctx.fillStyle = p.color;
        ctx.fillRect(-p.size / 2, -p.size / 2, p.size, p.size * 0.55);
        ctx.restore();
      });

      if (elapsed < 2900) {
        rafId = requestAnimationFrame(animate);
      } else {
        ctx.clearRect(0, 0, canvas.width, canvas.height);
      }
    };

    rafId = requestAnimationFrame(animate);

    return () => {
      if (rafId) cancelAnimationFrame(rafId);
    };
  }, [celebrationEvent, celebrationSoundEnabled]);

  if (!celebrationEvent) return null;

  const isRankUp = celebrationEvent.type === 'rankup';
  const rank = celebrationEvent.rank || null;

  return (
    <div className="fixed inset-0 z-[80] flex items-center justify-center p-4 bg-black/65 backdrop-blur-xs animate-in fade-in duration-150">
      <canvas
        ref={canvasRef}
        className="fixed inset-0 pointer-events-none z-[81]"
      />

      <div className="relative z-[82] w-full max-w-md bg-slate-900 border border-amber-500/40 rounded-3xl p-6 shadow-2xl text-center space-y-4 overflow-hidden">
        <div
          className="absolute inset-x-0 top-0 h-1.5"
          style={{ background: rank?.gradient || 'linear-gradient(90deg, #ef4444, #f59e0b, #10b981)' }}
        />

        <button
          type="button"
          onClick={() => setCelebrationEvent(null)}
          className="absolute top-4 right-4 text-slate-400 hover:text-white p-1.5 rounded-xl hover:bg-slate-800 transition-colors"
          aria-label="Cerrar celebración"
        >
          <X className="w-4 h-4" />
        </button>

        <div className="relative flex items-center justify-center py-1">
          <div
            className="absolute w-24 h-24 rounded-full blur-2xl opacity-40 pointer-events-none"
            style={{ background: rank?.gradient || 'linear-gradient(135deg, #f59e0b, #dc2626)' }}
          />
          {isRankUp && rank?.id ? (
            <RankCrestSvg rankId={rank.id} size={92} className="relative drop-shadow-2xl" />
          ) : (
            <AchievementMedalSvg
              category={celebrationEvent.unlockedBadges?.[0]?.category || 'progresion'}
              tier={celebrationEvent.unlockedBadges?.[0]?.tier || 'Élite'}
              unlocked={true}
              size={84}
              className="relative drop-shadow-2xl"
            />
          )}
        </div>

        <div className="space-y-1">
          <span className="inline-flex items-center gap-1 text-[10px] font-black uppercase tracking-widest px-2.5 py-0.5 rounded-full bg-amber-500/15 text-amber-300 border border-amber-500/30">
            <Sparkles className="w-3 h-3" />
            <span>{celebrationEvent.badgeLabel || (isRankUp ? 'Ascenso de Rango' : 'Nuevo Récord Personal')}</span>
          </span>

          <h3 className="text-xl font-black text-white tracking-tight pt-1">
            {celebrationEvent.title}
          </h3>

          {celebrationEvent.athleteName && (
            <p className="text-xs font-bold text-slate-300">{celebrationEvent.athleteName}</p>
          )}
        </div>

        {celebrationEvent.highlight && (
          <div className="bg-slate-950/90 border border-slate-800 rounded-2xl p-3.5">
            <p className="text-2xl font-black font-mono text-amber-400">
              {celebrationEvent.highlight}
            </p>
            {celebrationEvent.subtitle && (
              <p className="text-xs text-slate-400 mt-1">{celebrationEvent.subtitle}</p>
            )}
          </div>
        )}

        {Array.isArray(celebrationEvent.unlockedBadges) && celebrationEvent.unlockedBadges.length > 0 && (
          <div className="bg-emerald-500/10 border border-emerald-500/25 rounded-2xl p-3 text-left space-y-1">
            <p className="text-[10px] font-black uppercase tracking-wider text-emerald-400 flex items-center gap-1">
              <Award className="w-3.5 h-3.5" />
              <span>Logros desbloqueados:</span>
            </p>
            {celebrationEvent.unlockedBadges.slice(0, 3).map((b) => (
              <p key={b.id} className="text-xs text-slate-200 font-semibold">
                • {b.title} <span className="text-emerald-400 font-mono">(+{b.xp} XP)</span>
              </p>
            ))}
          </div>
        )}

        <div className="flex items-center justify-between gap-2 pt-2">
          <button
            type="button"
            onClick={toggleCelebrationSound}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-bold border border-slate-700 transition-colors"
            title="Activar o silenciar sonido de celebraciones"
          >
            {celebrationSoundEnabled ? (
              <>
                <Volume2 className="w-3.5 h-3.5 text-emerald-400" />
                <span>Sonido ON</span>
              </>
            ) : (
              <>
                <VolumeX className="w-3.5 h-3.5 text-slate-500" />
                <span>Silenciado</span>
              </>
            )}
          </button>

          <button
            type="button"
            onClick={() => setCelebrationEvent(null)}
            className="flex-1 py-2.5 px-4 rounded-xl bg-gradient-to-r from-amber-500 to-red-600 hover:from-amber-400 hover:to-red-500 text-white text-xs font-black shadow-lg transition-all active:scale-95"
          >
            ¡A seguir rompiendo récords!
          </button>
        </div>
      </div>
    </div>
  );
};
