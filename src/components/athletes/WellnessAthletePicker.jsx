import React, { useMemo, useState } from 'react';
import { X, Search, Activity, CheckCircle2 } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { UserAvatar } from '../common/UserAvatar';

const todayStr = () => {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
};

/**
 * Selector de atleta para el Check-in Wellness rapido del Inicio.
 * Muestra quien ya tiene check-in hoy para que el entrenador vea de un vistazo a quien le falta.
 */
export const WellnessAthletePicker = ({ isOpen, onClose, athletes = [], onPick, scopeLabel = 'Todos' }) => {
  const { wellnessLogs = [] } = useApp();
  const [query, setQuery] = useState('');

  const doneToday = useMemo(() => {
    const today = todayStr();
    const set = new Set();
    (wellnessLogs || []).forEach(l => {
      const d = typeof l.date === 'string' ? l.date.slice(0, 10) : '';
      if (d === today && l.athleteId) set.add(l.athleteId);
    });
    return set;
  }, [wellnessLogs]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    const base = [...athletes].sort((a, b) => {
      const da = doneToday.has(a.id) ? 1 : 0;
      const db = doneToday.has(b.id) ? 1 : 0;
      if (da !== db) return da - db; // primero los que faltan
      return String(a.name || '').localeCompare(String(b.name || ''));
    });
    if (!q) return base;
    return base.filter(a =>
      `${a.name || ''} ${a.nickname || ''}`.toLowerCase().includes(q)
    );
  }, [athletes, query, doneToday]);

  if (!isOpen) return null;

  const doneCount = athletes.filter(a => doneToday.has(a.id)).length;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/80 backdrop-blur-sm">
      <div className="bg-slate-900 border border-slate-700 rounded-3xl w-full max-w-md h-[78dvh] sm:h-[560px] max-h-[90dvh] flex flex-col shadow-2xl overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-800 bg-slate-950/70 flex items-center justify-between gap-3 shrink-0">
          <div className="min-w-0">
            <h3 className="text-base font-black text-white flex items-center gap-2">
              <Activity className="w-4 h-4 text-emerald-400 shrink-0" />
              <span className="truncate">Check-in Wellness</span>
            </h3>
            <p className="text-xs text-slate-400 truncate">
              {scopeLabel} · {doneCount}/{athletes.length} con check-in hoy
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 cursor-pointer"
            aria-label="Cerrar"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="px-4 pt-3 pb-2 shrink-0">
          <div className="relative">
            <Search className="w-4 h-4 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={query}
              onChange={e => setQuery(e.target.value)}
              placeholder="Buscar atleta..."
              className="w-full bg-slate-950 border border-slate-700 rounded-xl pl-9 pr-3 py-2.5 text-sm text-white placeholder-slate-500 focus:outline-none focus:border-emerald-500"
            />
          </div>
        </div>

        <div className="flex-1 overflow-y-auto custom-scrollbar px-3 pb-3 space-y-1.5">
          {filtered.length === 0 ? (
            <p className="text-sm text-slate-500 text-center py-10">Sin atletas que coincidan.</p>
          ) : (
            filtered.map(a => {
              const done = doneToday.has(a.id);
              return (
                <button
                  key={a.id}
                  type="button"
                  onClick={() => onPick(a)}
                  className="w-full flex items-center justify-between gap-3 p-2.5 rounded-xl border border-slate-800 bg-slate-950/60 hover:bg-slate-800/80 hover:border-emerald-500/40 transition-colors text-left cursor-pointer"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <UserAvatar profile={a} name={a.name} size="md" className="rounded-full" />
                    <div className="min-w-0">
                      <p className="text-sm font-bold text-white truncate">{a.name}</p>
                      {a.nickname && (
                        <p className="text-[11px] text-slate-400 truncate">"{a.nickname}"</p>
                      )}
                    </div>
                  </div>
                  {done ? (
                    <span className="inline-flex items-center gap-1 text-[10px] font-bold text-emerald-300 bg-emerald-500/15 border border-emerald-500/30 px-2 py-0.5 rounded-full shrink-0">
                      <CheckCircle2 className="w-3 h-3" />
                      Hoy
                    </span>
                  ) : (
                    <span className="text-[10px] font-bold text-amber-300 bg-amber-500/10 border border-amber-500/30 px-2 py-0.5 rounded-full shrink-0">
                      Pendiente
                    </span>
                  )}
                </button>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
};
