import React, { useState, useEffect } from 'react';
import { Capacitor } from '@capacitor/core';
import { X, Share, PlusSquare, Compass, Check, Copy, Smartphone, CheckCircle2, ArrowUpRight, AlertTriangle } from 'lucide-react';

const IOS_BANNER_DISMISS_KEY = 'mp_ios_install_banner_dismissed_at';
const DISMISS_TTL_MS = 24 * 60 * 60 * 1000; // 24 horas

export const isIOSDevice = () => {
  if (typeof navigator === 'undefined') return false;
  return (
    /iPad|iPhone|iPod/.test(navigator.userAgent) ||
    (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)
  );
};

export const isPWAStandalone = () => {
  if (typeof window === 'undefined') return false;
  return Boolean(
    window.navigator?.standalone === true ||
    window.matchMedia?.('(display-mode: standalone)')?.matches
  );
};

export const isIOSSafari = () => {
  if (typeof navigator === 'undefined') return false;
  const ua = navigator.userAgent || '';
  const isSafariEngine = /Safari/i.test(ua);
  const isOtherBrowser = /CriOS|FxiOS|OPiOS|EdgiOS|FBAN|FBAV|Instagram|WhatsApp|Line|MicroMessenger/i.test(ua);
  return isIOSDevice() && isSafariEngine && !isOtherBrowser;
};

export const IOSInstallGuideModal = ({ isOpen, onClose }) => {
  const [copied, setCopied] = useState(false);
  if (!isOpen) return null;

  const inSafari = isIOSSafari();
  const currentUrl = typeof window !== 'undefined' ? window.location.origin : 'https://maximapotencia.web.app';

  const handleCopyLink = async () => {
    try {
      await navigator.clipboard.writeText(currentUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    } catch {
      // Fallback silencioso
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/80 backdrop-blur-sm animate-in fade-in duration-150"
      onClick={onClose}
    >
      <div
        className="bg-slate-900 border border-slate-700 rounded-3xl w-full max-w-md h-[82dvh] sm:h-[600px] max-h-[90dvh] flex flex-col shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Cabecera */}
        <div className="px-5 py-4 border-b border-slate-800 bg-slate-950/70 flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-red-600/15 border border-red-500/35 text-red-400 flex items-center justify-center shrink-0 overflow-hidden">
              <img src="/favicon.png" alt="Máxima Potencia" className="w-7 h-7 rounded-full object-cover" />
            </div>
            <div className="min-w-0">
              <h3 className="text-sm sm:text-base font-black text-white truncate">
                Instalar en iPhone / iPad
              </h3>
              <p className="text-[11px] text-slate-400 truncate">
                Sin APK ni App Store • Pantalla completa automática
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Contenido */}
        <div className="flex-1 overflow-y-auto custom-scrollbar p-5 space-y-4">
          <div className="p-3.5 rounded-2xl bg-sky-500/10 border border-sky-500/30 text-xs text-sky-200 leading-relaxed">
            En iPhone no se instalan archivos <strong>.apk</strong>. Safari instala <strong>Máxima Potencia</strong> directo en tu pantalla de inicio con su icono oficial y actualizaciones automáticas.
          </div>

          {!inSafari && (
            <div className="p-3.5 rounded-2xl bg-amber-500/12 border border-amber-500/40 flex items-start gap-2.5 text-xs text-amber-200 leading-relaxed">
              <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
              <div>
                <p className="font-extrabold text-amber-300">Estás fuera de Safari</p>
                <p className="text-amber-100/90 mt-0.5">
                  Si abriste el enlace desde WhatsApp, Instagram o Chrome, primero ábrelo en <strong>Safari</strong> (toca el icono de la brújula abajo o copia el enlace aquí abajo).
                </p>
              </div>
            </div>
          )}

          <div className="space-y-3">
            {!inSafari && (
              <div className="bg-slate-950/80 border border-slate-800 rounded-2xl p-3.5 flex items-start gap-3">
                <div className="w-8 h-8 rounded-xl bg-amber-500/15 border border-amber-500/30 text-amber-400 flex items-center justify-center shrink-0 font-black text-xs">
                  1
                </div>
                <div className="space-y-1 text-xs">
                  <p className="font-extrabold text-white flex items-center gap-1.5">
                    <Compass className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                    <span>Ábrelo en Safari</span>
                  </p>
                  <p className="text-slate-400 leading-relaxed">
                    Toca el icono de la <strong>brújula (Safari)</strong> abajo a la derecha, o usa el botón <strong>Copiar enlace</strong> y pégalo en Safari.
                  </p>
                </div>
              </div>
            )}

            <div className="bg-slate-950/80 border border-slate-800 rounded-2xl p-3.5 flex items-start gap-3">
              <div className="w-8 h-8 rounded-xl bg-sky-500/15 border border-sky-500/30 text-sky-400 flex items-center justify-center shrink-0 font-black text-xs">
                {inSafari ? '1' : '2'}
              </div>
              <div className="space-y-1 text-xs">
                <p className="font-extrabold text-white flex items-center gap-1.5">
                  <Share className="w-3.5 h-3.5 text-sky-400 shrink-0" />
                  <span>Toca «Compartir» en la barra inferior</span>
                </p>
                <p className="text-slate-400 leading-relaxed">
                  Presiona el botón de <strong>Compartir</strong> en la barra inferior de Safari (el cuadrado con la flecha apuntando hacia arriba).
                </p>
              </div>
            </div>

            <div className="bg-slate-950/80 border border-slate-800 rounded-2xl p-3.5 flex items-start gap-3">
              <div className="w-8 h-8 rounded-xl bg-emerald-500/15 border border-emerald-500/30 text-emerald-400 flex items-center justify-center shrink-0 font-black text-xs">
                {inSafari ? '2' : '3'}
              </div>
              <div className="space-y-1 text-xs">
                <p className="font-extrabold text-white flex items-center gap-1.5">
                  <PlusSquare className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                  <span>Elige «Agregar a pantalla de inicio»</span>
                </p>
                <p className="text-slate-400 leading-relaxed">
                  Desliza el menú hacia abajo, toca <strong>«Agregar a pantalla de inicio»</strong> y confirma con <strong>«Agregar»</strong> arriba a la derecha.
                </p>
              </div>
            </div>
          </div>

          <div className="p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/25 flex items-center gap-2 text-[11px] text-emerald-300">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>Al abrirla desde tu pantalla de inicio funcionará como app a pantalla completa y siempre estará actualizada.</span>
          </div>
        </div>

        {/* Pie */}
        <div className="px-5 py-3.5 border-t border-slate-800 bg-slate-950/70 flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={handleCopyLink}
            className="flex-1 py-2.5 px-3 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-xs font-bold text-white flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
          >
            {copied ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5 text-sky-400" />}
            <span>{copied ? 'Enlace copiado' : 'Copiar enlace para Safari'}</span>
          </button>
          <button
            type="button"
            onClick={onClose}
            className="py-2.5 px-4 rounded-xl bg-red-600 hover:bg-red-500 text-xs font-black text-white transition-colors cursor-pointer"
          >
            Entendido
          </button>
        </div>
      </div>
    </div>
  );
};

export const IOSInstallBanner = ({ variant = 'banner' }) => {
  const [visible, setVisible] = useState(false);
  const [guideOpen, setGuideOpen] = useState(false);

  useEffect(() => {
    if (Capacitor.isNativePlatform()) return;
    if (!isIOSDevice() || isPWAStandalone()) return;
    try {
      const dismissedAt = Number(localStorage.getItem(IOS_BANNER_DISMISS_KEY) || '0');
      if (dismissedAt && Date.now() - dismissedAt < DISMISS_TTL_MS) {
        return;
      }
    } catch {}
    setVisible(true);
  }, []);

  if (!visible) return null;

  const handleDismiss = () => {
    setVisible(false);
    try {
      localStorage.setItem(IOS_BANNER_DISMISS_KEY, String(Date.now()));
    } catch {}
  };

  const inSafari = isIOSSafari();

  if (variant === 'card') {
    return (
      <>
        <div className="relative z-10 w-full max-w-md mb-3 rounded-2xl bg-slate-900/95 border border-sky-500/40 p-3.5 shadow-xl shadow-sky-950/30 animate-in fade-in slide-in-from-top-2 duration-200">
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-xl bg-slate-950 border border-red-500/40 flex items-center justify-center shrink-0 overflow-hidden">
              <img src="/favicon.png" alt="Máxima Potencia" className="w-8 h-8 rounded-full object-cover" />
            </div>
            <div className="flex-1 min-w-0">
              <div className="flex items-start justify-between gap-2">
                <p className="text-xs font-black text-white leading-tight">
                  Instala Máxima Potencia en tu iPhone
                </p>
                <button
                  type="button"
                  onClick={handleDismiss}
                  className="p-1 -mr-1 -mt-1 text-slate-400 hover:text-white rounded-lg hover:bg-slate-800 transition-colors shrink-0"
                  aria-label="Cerrar aviso"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
              <p className="text-[11px] text-slate-300 mt-1 leading-snug">
                {inSafari
                  ? 'Toca Compartir abajo y elige «Agregar a pantalla de inicio» para usarla como app.'
                  : 'En iPhone no se baja APK: ábrela en Safari y agrégala a tu Pantalla de Inicio en 2 toques.'}
              </p>
              <div className="mt-2.5 flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setGuideOpen(true)}
                  className="px-3 py-1.5 rounded-xl bg-sky-600 hover:bg-sky-500 text-white text-[11px] font-black flex items-center gap-1.5 shadow-md transition-colors cursor-pointer"
                >
                  <Smartphone className="w-3.5 h-3.5" />
                  <span>Cómo instalar en iPhone</span>
                  <ArrowUpRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          </div>
        </div>
        <IOSInstallGuideModal isOpen={guideOpen} onClose={() => setGuideOpen(false)} />
      </>
    );
  }

  return (
    <>
      <div className="no-print mb-3 rounded-2xl bg-gradient-to-r from-sky-950/90 via-slate-900 to-slate-900 border border-sky-500/40 px-3.5 py-3 shadow-lg flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 animate-in fade-in slide-in-from-top-2 duration-200">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-9 h-9 rounded-xl bg-slate-950 border border-red-500/40 flex items-center justify-center shrink-0 overflow-hidden">
            <img src="/favicon.png" alt="Máxima Potencia" className="w-7 h-7 rounded-full object-cover" />
          </div>
          <div className="min-w-0">
            <p className="text-xs sm:text-sm font-black text-white leading-tight truncate">
              Instala Máxima Potencia en tu iPhone
            </p>
            <p className="text-[11px] text-sky-200/90 flex items-center gap-1 flex-wrap mt-0.5">
              {inSafari ? (
                <>
                  <span>Toca</span>
                  <Share className="w-3 h-3 inline text-sky-400 shrink-0" />
                  <span>Compartir y luego</span>
                  <PlusSquare className="w-3 h-3 inline text-emerald-400 shrink-0" />
                  <strong className="text-white">Agregar a inicio</strong>
                </>
              ) : (
                <span>Ábrela en Safari y agrégala a tu Pantalla de Inicio (sin APK).</span>
              )}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 self-end sm:self-auto shrink-0">
          <button
            type="button"
            onClick={() => setGuideOpen(true)}
            className="px-3 py-1.5 rounded-xl bg-sky-600 hover:bg-sky-500 text-white text-xs font-black flex items-center gap-1.5 shadow-md transition-colors cursor-pointer"
          >
            <Smartphone className="w-3.5 h-3.5" />
            <span>Instalar App</span>
          </button>
          <button
            type="button"
            onClick={handleDismiss}
            className="p-1.5 text-slate-400 hover:text-white rounded-lg hover:bg-slate-800 transition-colors"
            title="Ocultar por 24 horas"
            aria-label="Ocultar aviso"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>
      <IOSInstallGuideModal isOpen={guideOpen} onClose={() => setGuideOpen(false)} />
    </>
  );
};
