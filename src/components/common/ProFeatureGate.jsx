import React from 'react';
import { Lock, KeyRound, Clock, Sparkles, CheckCircle2 } from 'lucide-react';
import { useApp } from '../../context/AppContext';

export const ProFeatureGate = ({
  title = 'Función exclusiva de Clubes y Plan Pro',
  description = 'Esta herramienta avanzada está disponible para atletas y entrenadores vinculados a un gimnasio o club registrado en Máxima Potencia.',
  features = [],
  compact = false
}) => {
  const { setIsJoinModalOpen, myPendingJoinRequests } = useApp();
  const hasPending = myPendingJoinRequests && myPendingJoinRequests.length > 0;

  if (compact) {
    return (
      <div className="rounded-2xl border border-amber-500/30 bg-slate-900/90 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-start gap-3">
          <div className="w-9 h-9 rounded-xl bg-amber-500/15 border border-amber-500/30 text-amber-400 flex items-center justify-center shrink-0">
            <Lock className="w-4 h-4" />
          </div>
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <span className="text-xs font-black uppercase tracking-wider text-amber-400">Plan Free</span>
              <span className="text-sm font-bold text-white">{title}</span>
            </div>
            <p className="text-xs text-slate-400 mt-0.5">{description}</p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => setIsJoinModalOpen(true)}
          className="px-4 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-black text-xs uppercase tracking-wider flex items-center justify-center gap-2 shrink-0 transition-colors cursor-pointer"
        >
          <KeyRound className="w-3.5 h-3.5" />
          Ingresar PIN de Club
        </button>
      </div>
    );
  }

  return (
    <div className="max-w-2xl mx-auto my-8 rounded-3xl border border-slate-800 bg-slate-900/90 p-6 sm:p-8 text-center shadow-2xl">
      <div className="w-14 h-14 mx-auto rounded-2xl bg-amber-500/15 border border-amber-500/30 text-amber-400 flex items-center justify-center mb-4">
        <Lock className="w-7 h-7" />
      </div>

      <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-500/10 border border-amber-500/30 text-amber-400 text-[11px] font-black uppercase tracking-widest mb-3">
        <Sparkles className="w-3.5 h-3.5" />
        Versión Free Activa
      </span>

      <h2 className="text-xl sm:text-2xl font-black text-white tracking-tight">{title}</h2>
      <p className="text-sm text-slate-400 mt-2 max-w-lg mx-auto leading-relaxed">{description}</p>

      {features.length > 0 && (
        <div className="mt-6 grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-left">
          {features.map((feat, idx) => (
            <div key={idx} className="flex items-start gap-2.5 p-3 rounded-xl bg-slate-950/70 border border-slate-800">
              <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
              <span className="text-xs text-slate-300 font-medium">{feat}</span>
            </div>
          ))}
        </div>
      )}

      {hasPending && (
        <div className="mt-5 p-3.5 rounded-xl bg-blue-500/10 border border-blue-500/30 text-blue-300 text-xs flex items-center justify-center gap-2">
          <Clock className="w-4 h-4 shrink-0" />
          <span>
            Tienes una solicitud pendiente para <strong>{myPendingJoinRequests[0].gymName}</strong>. Apenas tu entrenador la apruebe, se desbloquearán todas las funciones.
          </span>
        </div>
      )}

      <div className="mt-6 flex flex-col sm:flex-row items-center justify-center gap-3">
        <button
          type="button"
          onClick={() => setIsJoinModalOpen(true)}
          className="w-full sm:w-auto px-6 py-3 rounded-xl bg-red-600 hover:bg-red-500 text-white font-black text-xs uppercase tracking-wider flex items-center justify-center gap-2 transition-colors shadow-lg shadow-red-900/30 cursor-pointer"
        >
          <KeyRound className="w-4 h-4" />
          Ingresar PIN de mi Gimnasio
        </button>
      </div>
    </div>
  );
};
