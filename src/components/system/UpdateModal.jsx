import React, { useState } from 'react';
import { Capacitor } from '@capacitor/core';
import { useApp } from '../../context/AppContext';
import { CURRENT_APP_VERSION, DEFAULT_APK_URL, startNativeUpdate, reloadWebApp } from '../../utils/updateManager';
import { 
  Rocket, 
  CheckCircle2, 
  X, 
  Sparkles, 
  AlertCircle,
  RefreshCw,
  Zap
} from 'lucide-react';

export const UpdateModal = ({ isOpen, onClose }) => {
  const { appUpdateInfo, hasUpdateAvailable, showNotification } = useApp();
  const [isDownloading, setIsDownloading] = useState(false);
  const [progressPercent, setProgressPercent] = useState(0);
  const [downloadStats, setDownloadStats] = useState(null);
  const [statusMessage, setStatusMessage] = useState('');
  const [errorMessage, setErrorMessage] = useState('');
  const isNative = Capacitor.isNativePlatform();

  if (!isOpen) return null;

  const targetVersion = appUpdateInfo?.latestVersion || CURRENT_APP_VERSION;
  const downloadUrl = appUpdateInfo?.downloadUrl || appUpdateInfo?.apkUrl || DEFAULT_APK_URL;
  const isAlreadyUpToDate = !hasUpdateAvailable;

  const handleStartUpdate = async () => {
    if (isAlreadyUpToDate && !isNative) {
      try {
        localStorage.setItem('mp_last_seen_web_version', CURRENT_APP_VERSION);
      } catch {}
      onClose();
      return;
    }

    if (!isNative) {
      try {
        localStorage.setItem('mp_last_seen_web_version', targetVersion);
      } catch {}
      await reloadWebApp();
      return;
    }

    setIsDownloading(true);
    setProgressPercent(0);
    setErrorMessage('');
    setStatusMessage('Conectando con el servidor oficial...');

    const ok = await startNativeUpdate(
      downloadUrl,
      (data) => {
        if (data.percent !== undefined) {
          setProgressPercent(data.percent);
        }
        if (data.currentBytes && data.totalBytes) {
          const currentMb = (data.currentBytes / (1024 * 1024)).toFixed(1);
          const totalMb = (data.totalBytes / (1024 * 1024)).toFixed(1);
          setDownloadStats(`${currentMb} MB / ${totalMb} MB`);
        }
        if (data.percent === 100) {
          setStatusMessage('¡Descarga completa! Abriendo instalador de Android...');
        } else if (data.percent > 0) {
          setStatusMessage(`Descargando actualización (${data.percent}%)...`);
        }
      },
      (err) => {
        setIsDownloading(false);
        setErrorMessage(err);
        showNotification(err, true);
      }
    );

    if (!ok) {
      setIsDownloading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto">
      <div className="bg-slate-900 border border-slate-800 rounded-3xl w-full max-w-lg shadow-2xl relative overflow-hidden animate-in fade-in zoom-in-95 duration-150 p-6 sm:p-8 space-y-6">
        <div className="absolute -top-24 -right-24 w-48 h-48 bg-red-600/20 rounded-full blur-3xl pointer-events-none" />
        <div className="absolute -bottom-24 -left-24 w-48 h-48 bg-amber-500/20 rounded-full blur-3xl pointer-events-none" />

        {!isDownloading && (
          <button
            type="button"
            onClick={onClose}
            className="absolute top-5 right-5 text-slate-400 hover:text-white p-2 rounded-xl hover:bg-slate-800 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        )}

        {/* Cabecera */}
        <div className="flex items-center gap-4">
          <div className={`w-14 h-14 rounded-2xl flex items-center justify-center text-white shadow-lg shrink-0 ${
            isAlreadyUpToDate
              ? 'bg-gradient-to-br from-emerald-600 to-sky-600'
              : 'bg-gradient-to-br from-red-600 to-amber-600 shadow-red-950/50'
          }`}>
            {isAlreadyUpToDate ? <CheckCircle2 className="w-7 h-7" /> : <Rocket className="w-7 h-7 animate-pulse" />}
          </div>
          <div>
            <div className="flex items-center gap-2">
              <span className={`text-[10px] font-black uppercase tracking-wider px-2 py-0.5 rounded-full border ${
                isAlreadyUpToDate
                  ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/30'
                  : 'bg-red-500/20 text-red-400 border-red-500/30'
              }`}>
                {isAlreadyUpToDate
                  ? 'Versión Activa y Actualizada'
                  : isNative
                    ? 'Actualización APK Disponible'
                    : 'Nueva Versión Web Disponible'}
              </span>
            </div>
            <h3 className="text-xl sm:text-2xl font-black text-white tracking-tight mt-1">
              Máxima Potencia v{targetVersion} Pro
            </h3>
          </div>
        </div>

        {/* Comparativa de Versiones */}
        <div className="grid grid-cols-2 gap-3 p-3 bg-slate-950/70 rounded-2xl border border-slate-800 text-xs">
          <div className="text-center p-2 rounded-xl bg-slate-900/60 border border-slate-800">
            <span className="text-[10px] text-slate-500 uppercase font-bold block">En este dispositivo</span>
            <span className="text-sm font-mono font-bold text-slate-300">v{CURRENT_APP_VERSION}</span>
          </div>
          <div className="text-center p-2 rounded-xl bg-emerald-950/20 border border-emerald-900/40">
            <span className="text-[10px] text-emerald-400 uppercase font-bold block">Última Oficial</span>
            <span className="text-sm font-mono font-bold text-emerald-400">v{targetVersion} ✨</span>
          </div>
        </div>

        {/* Novedades y Notas de la Versión */}
        <div className="space-y-2">
          <span className="text-xs font-bold text-slate-300 uppercase tracking-wider flex items-center gap-1.5">
            <Sparkles className="w-3.5 h-3.5 text-amber-400" />
            <span>Novedades incluidas:</span>
          </span>
          <div className="p-4 rounded-2xl bg-slate-950/80 border border-slate-800 text-xs text-slate-300 leading-relaxed whitespace-pre-line max-h-44 overflow-y-auto custom-scrollbar font-sans">
            {appUpdateInfo?.releaseNotes ||
              '• Radar 8D Comparativo (Antes vs Ahora) con Empuje Tren Superior.\n• Historial de Peso Corporal + Categoría Oficial IWF y aviso de pesaje mensual.\n• Control de Asistencia por Cuadrilla, Racha y Detector de Plateau (+45d).\n• 20 temas alineados + Estudio de Tema Personalizado.'}
          </div>
        </div>

        {/* Botón de Acción */}
        <div className="space-y-3 pt-1">
          {isDownloading ? (
            <div className="p-4 rounded-2xl bg-slate-950/90 border border-slate-800 space-y-3 animate-in fade-in">
              <div className="flex justify-between items-center text-xs font-bold">
                <span className="flex items-center gap-2 text-white">
                  <RefreshCw className="w-4 h-4 animate-spin text-red-500" />
                  <span>{statusMessage || 'Descargando e instalando...'}</span>
                </span>
                <span className="text-emerald-400 font-mono text-sm">
                  {progressPercent >= 0 ? `${progressPercent}%` : ''}
                </span>
              </div>

              <div className="w-full bg-slate-800 rounded-full h-3 overflow-hidden border border-slate-700 p-0.5">
                <div 
                  className="bg-gradient-to-r from-red-600 via-amber-500 to-emerald-500 h-full rounded-full transition-all duration-150"
                  style={{ width: `${Math.max(4, progressPercent)}%` }}
                />
              </div>

              <div className="flex justify-between text-[11px] text-slate-400 font-mono">
                <span>{downloadStats || 'Descargando paquete oficial...'}</span>
                <span>Instalación directa</span>
              </div>

              <p className="text-[11px] text-amber-300/80 text-center italic pt-1">
                Apenas termine, Android te pedirá confirmar "Instalar". No cierres la app.
              </p>
            </div>
          ) : (
            <button
              type="button"
              onClick={handleStartUpdate}
              className={`w-full flex items-center justify-center gap-2.5 text-white font-black text-sm py-3.5 px-6 rounded-2xl shadow-xl transition-all active:scale-98 ${
                isAlreadyUpToDate
                  ? 'bg-emerald-600 hover:bg-emerald-500 shadow-emerald-950/40'
                  : 'bg-gradient-to-r from-red-600 to-amber-600 hover:from-red-500 hover:to-amber-500 shadow-red-950/60'
              }`}
            >
              {isAlreadyUpToDate ? (
                <>
                  <CheckCircle2 className="w-4 h-4" />
                  <span>¡Entendido, continuar!</span>
                </>
              ) : isNative ? (
                <>
                  <Zap className="w-4 h-4 text-yellow-300 fill-yellow-300" />
                  <span>Actualizar Ahora (1 Clic)</span>
                </>
              ) : (
                <>
                  <RefreshCw className="w-4 h-4 text-white" />
                  <span>Recargar y Actualizar Web</span>
                </>
              )}
            </button>
          )}

          {errorMessage && (
            <div className="p-3 rounded-xl bg-red-950/30 border border-red-900/50 text-xs text-red-300 flex items-start gap-2">
              <AlertCircle className="w-4 h-4 text-red-400 shrink-0 mt-0.5" />
              <span>{errorMessage}</span>
            </div>
          )}
        </div>

        <div className="flex items-center justify-between text-[11px] text-slate-500 pt-2 border-t border-slate-800/60">
          <span>Publicado: {appUpdateInfo?.releaseDate || 'Hoy'}</span>
          {!isDownloading && !isAlreadyUpToDate && (
            <button
              type="button"
              onClick={onClose}
              className="text-slate-400 hover:text-white font-semibold"
            >
              Posponer
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
