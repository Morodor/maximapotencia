import React, { useState } from 'react';
import { X, Share, PlusSquare, Compass, Check, Copy, Smartphone, CheckCircle2 } from 'lucide-react';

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

export const IOSInstallGuideModal = ({ isOpen, onClose }) => {
  const [copied, setCopied] = useState(false);
  if (!isOpen) return null;

  const currentUrl = typeof window !== 'undefined' ? window.location.href : 'https://maximapotencia.web.app';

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
        className="bg-slate-900 border border-slate-700 rounded-3xl w-full max-w-md h-[80dvh] sm:h-[580px] max-h-[90dvh] flex flex-col shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Cabecera */}
        <div className="px-5 py-4 border-b border-slate-800 bg-slate-950/70 flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-sky-500/15 border border-sky-500/30 text-sky-400 flex items-center justify-center shrink-0">
              <Smartphone className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h3 className="text-sm sm:text-base font-black text-white truncate">
                Instalar en iPhone / iPad
              </h3>
              <p className="text-[11px] text-slate-400 truncate">
                Sin App Store • Pantalla completa y actualizaciones automáticas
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
            Tu iPhone instala <strong>Máxima Potencia</strong> directamente desde <strong>Safari</strong> con su icono oficial, sin necesidad de App Store ni descargas externas.
          </div>

          <div className="space-y-3">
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
                  Si abriste el enlace desde WhatsApp o Instagram, toca el icono de la <strong>brújula (Safari)</strong> abajo a la derecha, o copia el enlace y pégalo en Safari.
                </p>
              </div>
            </div>

            <div className="bg-slate-950/80 border border-slate-800 rounded-2xl p-3.5 flex items-start gap-3">
              <div className="w-8 h-8 rounded-xl bg-sky-500/15 border border-sky-500/30 text-sky-400 flex items-center justify-center shrink-0 font-black text-xs">
                2
              </div>
              <div className="space-y-1 text-xs">
                <p className="font-extrabold text-white flex items-center gap-1.5">
                  <Share className="w-3.5 h-3.5 text-sky-400 shrink-0" />
                  <span>Toca «Compartir» en Safari</span>
                </p>
                <p className="text-slate-400 leading-relaxed">
                  En la barra inferior de Safari, presiona el botón de <strong>Compartir</strong> (cuadrado con una flecha apuntando hacia arriba).
                </p>
              </div>
            </div>

            <div className="bg-slate-950/80 border border-slate-800 rounded-2xl p-3.5 flex items-start gap-3">
              <div className="w-8 h-8 rounded-xl bg-emerald-500/15 border border-emerald-500/30 text-emerald-400 flex items-center justify-center shrink-0 font-black text-xs">
                3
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
            <span>Al abrirla desde tu pantalla de inicio funcionará a pantalla completa y se actualizará sola.</span>
          </div>
        </div>

        {/* Pie */}
        <div className="px-5 py-3.5 border-t border-slate-800 bg-slate-950/70 flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={handleCopyLink}
            className="flex-1 py-2.5 px-3 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-xs font-bold text-white flex items-center justify-center gap-1.5 transition-colors"
          >
            {copied ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5 text-sky-400" />}
            <span>{copied ? 'Enlace copiado' : 'Copiar enlace para Safari'}</span>
          </button>
          <button
            type="button"
            onClick={onClose}
            className="py-2.5 px-4 rounded-xl bg-red-600 hover:bg-red-500 text-xs font-black text-white transition-colors"
          >
            Entendido
          </button>
        </div>
      </div>
    </div>
  );
};
