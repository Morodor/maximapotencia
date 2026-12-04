import React, { useState, useEffect } from 'react';
import { Capacitor } from '@capacitor/core';
import { useApp } from '../../context/AppContext';
import { CURRENT_APP_VERSION, isNewerVersion, reloadWebApp } from '../../utils/updateManager';
import { Rocket, X, ArrowRight, RefreshCw, Sparkles } from 'lucide-react';

const LAST_SEEN_WEB_VERSION_KEY = 'mp_last_seen_web_version';

export const UpdateBanner = () => {
  const { hasUpdateAvailable, appUpdateInfo, setIsUpdateModalOpen } = useApp();
  const [isDismissed, setIsDismissed] = useState(false);
  const [showWebUpdatedNotice, setShowWebUpdatedNotice] = useState(false);
  const isNative = Capacitor.isNativePlatform();

  useEffect(() => {
    if (appUpdateInfo?.latestVersion) {
      const dismissed = sessionStorage.getItem(`dismissed_update_${appUpdateInfo.latestVersion}`);
      setIsDismissed(dismissed === 'true');
    }
  }, [appUpdateInfo?.latestVersion]);

  // En Web: si la página ya cargó automáticamente una versión nueva que el usuario aún no ha visto, mostrar aviso de "Web Actualizada"
  useEffect(() => {
    if (isNative) return;
    try {
      const lastSeen = localStorage.getItem(LAST_SEEN_WEB_VERSION_KEY);
      if (!lastSeen || isNewerVersion(CURRENT_APP_VERSION, lastSeen)) {
        setShowWebUpdatedNotice(true);
      } else {
        setShowWebUpdatedNotice(false);
      }
    } catch {
      setShowWebUpdatedNotice(false);
    }
  }, [isNative]);

  const acknowledgeWebVersion = () => {
    setShowWebUpdatedNotice(false);
    try {
      localStorage.setItem(LAST_SEEN_WEB_VERSION_KEY, CURRENT_APP_VERSION);
    } catch {}
  };

  // Caso 1: Hay una versión remota superior a la que está corriendo en memoria (APK móvil desactualizado o pestaña Web abierta antigua)
  if (hasUpdateAvailable && !isDismissed && appUpdateInfo) {
    const handleDismiss = () => {
      setIsDismissed(true);
      if (appUpdateInfo?.latestVersion) {
        sessionStorage.setItem(`dismissed_update_${appUpdateInfo.latestVersion}`, 'true');
      }
    };

    return (
      <div className="no-print mb-4 bg-gradient-to-r from-red-950/90 via-slate-900 to-amber-950/90 border border-red-500/40 p-3.5 rounded-2xl shadow-xl flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 animate-in slide-in-from-top-2 duration-200">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-9 h-9 rounded-xl bg-red-600 text-white flex items-center justify-center shrink-0 shadow-md shadow-red-950/40">
            <Rocket className="w-4 h-4 animate-pulse" />
          </div>
          <div className="min-w-0">
            <p className="text-xs sm:text-sm font-extrabold text-white flex items-center gap-1.5 truncate">
              <span>¡Nueva actualización oficial v{appUpdateInfo.latestVersion} disponible!</span>
              <span className="hidden sm:inline-flex text-[10px] bg-red-500/20 text-red-300 border border-red-500/30 px-1.5 py-0.2 rounded-md">
                Instalada: v{CURRENT_APP_VERSION}
              </span>
            </p>
            <p className="text-[11px] text-slate-300 truncate">
              {appUpdateInfo.releaseNotes?.split('\n')[0] || 'Nuevas funciones de análisis 8D, IWF y mejoras visuales.'}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 self-end sm:self-auto shrink-0 w-full sm:w-auto justify-end">
          <button
            type="button"
            onClick={() => setIsUpdateModalOpen(true)}
            className="flex-1 sm:flex-none flex items-center justify-center gap-1.5 px-3.5 py-2 bg-red-600 hover:bg-red-500 text-white rounded-xl text-xs font-extrabold shadow-md shadow-red-950/30 transition-all active:scale-95"
          >
            {isNative ? (
              <>
                <span>Descargar e Instalar</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </>
            ) : (
              <>
                <RefreshCw className="w-3.5 h-3.5" />
                <span>Actualizar Web</span>
              </>
            )}
          </button>
          <button
            type="button"
            onClick={handleDismiss}
            className="p-1.5 text-slate-400 hover:text-white rounded-lg hover:bg-slate-800 transition-colors"
            title="Ocultar por ahora"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>
    );
  }

  // Caso 2 (Solo Web): El navegador ya cargó la versión más reciente desde Firebase Hosting; avisar al usuario qué cambió
  if (!isNative && showWebUpdatedNotice) {
    return (
      <div className="no-print mb-4 bg-gradient-to-r from-emerald-950/80 via-slate-900 to-sky-950/80 border border-emerald-500/40 p-3.5 rounded-2xl shadow-xl flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 animate-in slide-in-from-top-2 duration-200">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-9 h-9 rounded-xl bg-emerald-600 text-white flex items-center justify-center shrink-0 shadow-md">
            <Sparkles className="w-4 h-4" />
          </div>
          <div className="min-w-0">
            <p className="text-xs sm:text-sm font-extrabold text-white flex items-center gap-2 truncate">
              <span>¡Máxima Potencia Web actualizada a v{CURRENT_APP_VERSION} Pro!</span>
              <span className="hidden sm:inline-flex text-[10px] bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 px-2 py-0.2 rounded-full">
                Ya activa
              </span>
            </p>
            <p className="text-[11px] text-slate-300 truncate">
              {appUpdateInfo?.releaseNotes?.split('\n')[0] || 'Ya estás usando la versión más reciente con todas las mejoras desplegadas.'}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 self-end sm:self-auto shrink-0 w-full sm:w-auto justify-end">
          <button
            type="button"
            onClick={() => {
              acknowledgeWebVersion();
              setIsUpdateModalOpen(true);
            }}
            className="flex-1 sm:flex-none px-3.5 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-extrabold shadow transition-all"
          >
            Ver Novedades
          </button>
          <button
            type="button"
            onClick={acknowledgeWebVersion}
            className="p-1.5 text-slate-400 hover:text-white rounded-lg hover:bg-slate-800 transition-colors"
            title="Cerrar aviso"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>
    );
  }

  return null;
};
