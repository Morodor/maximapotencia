import React, { useState, useEffect } from 'react';
import { WifiOff, Wifi } from 'lucide-react';

export const OfflineStatusBanner = () => {
  const [isOnline, setIsOnline] = useState(() =>
    typeof navigator !== 'undefined' ? navigator.onLine !== false : true
  );
  const [showReconnected, setShowReconnected] = useState(false);

  useEffect(() => {
    if (typeof window === 'undefined') return;

    let timer = null;
    const handleOffline = () => {
      if (timer) clearTimeout(timer);
      setShowReconnected(false);
      setIsOnline(false);
    };

    const handleOnline = () => {
      setIsOnline(true);
      setShowReconnected(true);
      if (timer) clearTimeout(timer);
      timer = setTimeout(() => setShowReconnected(false), 3500);
    };

    window.addEventListener('offline', handleOffline);
    window.addEventListener('online', handleOnline);

    return () => {
      window.removeEventListener('offline', handleOffline);
      window.removeEventListener('online', handleOnline);
      if (timer) clearTimeout(timer);
    };
  }, []);

  if (isOnline && !showReconnected) return null;

  if (!isOnline) {
    return (
      <div className="no-print mb-3 rounded-2xl bg-amber-950/75 border border-amber-500/45 px-4 py-2.5 shadow-lg flex items-center gap-3 text-xs text-amber-100 animate-in fade-in slide-in-from-top-2 duration-200">
        <div className="w-8 h-8 rounded-xl bg-amber-500/20 border border-amber-500/40 text-amber-300 flex items-center justify-center shrink-0">
          <WifiOff className="w-4 h-4" />
        </div>
        <div className="min-w-0">
          <p className="font-black text-amber-200 leading-tight">Sin conexión • Modo Offline activo</p>
          <p className="text-[11px] text-amber-100/80 leading-snug mt-0.5">
            Puedes seguir entrenando y registrando marcas. Se sincronizarán automáticamente al volver la señal.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="no-print mb-3 rounded-2xl bg-emerald-950/75 border border-emerald-500/45 px-4 py-2.5 shadow-lg flex items-center gap-2.5 text-xs text-emerald-100 animate-in fade-in slide-in-from-top-2 duration-200">
      <Wifi className="w-4 h-4 text-emerald-400 shrink-0" />
      <span className="font-bold">Conexión restablecida • Sincronizando cambios con la nube...</span>
    </div>
  );
};
