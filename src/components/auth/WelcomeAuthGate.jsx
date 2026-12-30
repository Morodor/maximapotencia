import React, { useState, useEffect } from 'react';
import { Capacitor } from '@capacitor/core';
import {
  KeyRound,
  Mail,
  ShieldCheck,
  Smartphone,
  Download,
  Loader2,
  CheckCircle2,
  Building2
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { AuthModal, GoogleIcon } from './AuthModal';
import { triggerLatestApkDownload } from '../../utils/updateManager';
import { IOSInstallGuideModal, IOSInstallBanner, isIOSDevice, isPWAStandalone } from '../common/IOSInstallGuideModal';
import { registeredGymsRef, getDocs } from '../../config/firebase';

export const WelcomeAuthGate = () => {
  const {
    pendingInviteCode,
    setPendingInviteCode,
    loginWithGoogle,
    isAuthModalOpen,
    setIsAuthModalOpen,
    currentAppVersion,
    showNotification
  } = useApp();

  const [pinDraft, setPinDraft] = useState(pendingInviteCode || '');
  const [invitedGymName, setInvitedGymName] = useState(() => {
    try {
      if (typeof window !== 'undefined') {
        const params = new URLSearchParams(window.location.search || '');
        const fromUrl = (params.get('gym') || '').trim();
        if (fromUrl) {
          localStorage.setItem('mp_pending_invite_gym_name', fromUrl);
          return fromUrl;
        }
      }
      return (localStorage.getItem('mp_pending_invite_gym_name') || '').trim();
    } catch {
      return '';
    }
  });
  const [googleLoading, setGoogleLoading] = useState(false);
  const [showIOSGuide, setShowIOSGuide] = useState(false);
  const isIOS = isIOSDevice();
  const isStandalone = isPWAStandalone();
  const isNative = Capacitor.isNativePlatform();

  useEffect(() => {
    if (pendingInviteCode) {
      setPinDraft(pendingInviteCode);
    }
  }, [pendingInviteCode]);

  // Resolver nombre oficial del gimnasio desde Firestore cuando hay PIN (por link o escrito manualmente)
  useEffect(() => {
    const codeToCheck = String(pendingInviteCode || pinDraft || '').trim().toUpperCase();
    if (codeToCheck.length < 4) {
      if (!pendingInviteCode) setInvitedGymName('');
      return;
    }
    let cancelled = false;
    getDocs(registeredGymsRef)
      .then((snap) => {
        if (cancelled) return;
        const match = snap.docs
          .map(d => ({ id: d.id, ...d.data() }))
          .find(g => (g.inviteCode || '').trim().toUpperCase() === codeToCheck);
        if (match?.name) {
          setInvitedGymName(match.name);
          try { localStorage.setItem('mp_pending_invite_gym_name', match.name); } catch {}
        }
      })
      .catch(() => {});
    return () => { cancelled = true; };
  }, [pendingInviteCode, pinDraft]);

  const persistDraftPin = () => {
    const clean = String(pinDraft || '').trim().toUpperCase();
    if (clean) {
      setPendingInviteCode(clean);
    }
  };

  const handleGoogleStart = async () => {
    persistDraftPin();
    setGoogleLoading(true);
    const res = await loginWithGoogle();
    setGoogleLoading(false);
    if (res && res.success === false && res.error && !String(res.error).includes('popup-closed')) {
      showNotification('No se pudo iniciar sesión con Google: ' + res.error, true);
    }
  };

  const handleEmailStart = () => {
    persistDraftPin();
    setIsAuthModalOpen(true);
  };

  return (
    <div className="min-h-screen w-full bg-slate-950 text-slate-100 flex flex-col items-center justify-center p-4 sm:p-6 relative overflow-y-auto">
      {/* Fondo sutil radial */}
      <div className="pointer-events-none fixed inset-0 bg-[radial-gradient(ellipse_at_top,rgba(220,38,38,0.16),transparent_60%)]" />

      {/* Aviso automático de instalación en Pantalla de Inicio para iPhone / iPad */}
      <IOSInstallBanner variant="card" />

      <div className="relative z-10 w-full max-w-md rounded-3xl bg-slate-900/95 border border-slate-800 shadow-2xl overflow-hidden">
        {/* Cabecera con logo */}
        <div className="p-6 sm:p-7 text-center border-b border-slate-800 bg-slate-950/60">
          <div className="w-16 h-16 mx-auto mb-3.5 rounded-full overflow-hidden shadow-lg shadow-red-900/40 ring-2 ring-red-500/40 bg-slate-950 flex items-center justify-center">
            <img
              src="/favicon.png"
              alt="Máxima Potencia"
              className="w-full h-full object-cover"
            />
          </div>
          <h1 className="text-2xl font-black text-white tracking-tight">Máxima Potencia</h1>
          <p className="text-xs text-slate-400 mt-1">
            Fuerza, Halterofilia, VBT Científico y Rendimiento Deportivo
          </p>
        </div>

        <div className="p-6 sm:p-7 space-y-5">
          {/* Si llegó con link de invitación */}
          {pendingInviteCode ? (
            <div className="p-4 rounded-2xl bg-red-600/15 border border-red-500/40 space-y-2">
              <div className="flex items-center gap-2 text-red-400 text-xs font-black uppercase tracking-wider">
                <Building2 className="w-4 h-4 shrink-0" />
                <span>Invitación de Gimnasio</span>
              </div>
              {invitedGymName && (
                <p className="text-base font-black text-white tracking-tight">
                  Te invitaron a unirte a {invitedGymName}
                </p>
              )}
              <p className="text-xs text-slate-200 leading-relaxed">
                PIN de registro:{' '}
                <strong className="font-mono text-white px-1.5 py-0.5 rounded bg-red-600/30 border border-red-500/40">
                  {pendingInviteCode}
                </strong>
              </p>
              <p className="text-[11px] text-slate-400">
                Inicia sesión o crea tu cuenta para enviar tu solicitud de ingreso al entrenador.
              </p>
            </div>
          ) : (
            <div className="space-y-2">
              <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-400 flex items-center gap-1.5">
                <KeyRound className="w-3.5 h-3.5 text-amber-400" />
                ¿Tienes un PIN de tu gimnasio? (Opcional)
              </label>
              <input
                type="text"
                value={pinDraft}
                onChange={(e) => setPinDraft(e.target.value.toUpperCase())}
                placeholder="Ej: UOH-6WZY (déjalo vacío para Plan Free)"
                className="w-full px-4 py-2.5 rounded-xl bg-slate-950 border border-slate-700 text-white font-mono text-sm uppercase tracking-wider placeholder:font-sans placeholder:normal-case placeholder:tracking-normal placeholder:text-slate-500 focus:outline-none focus:border-red-500"
              />
              {invitedGymName && pinDraft.trim().length >= 4 && (
                <div className="px-3 py-2 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-xs text-emerald-300 flex items-center gap-2">
                  <Building2 className="w-3.5 h-3.5 shrink-0" />
                  <span>Gimnasio detectado: <strong className="text-white">{invitedGymName}</strong></span>
                </div>
              )}
            </div>
          )}

          {/* Botones principales de acceso */}
          <div className="space-y-2.5">
            <button
              type="button"
              disabled={googleLoading}
              onClick={handleGoogleStart}
              className="w-full py-3 px-4 rounded-xl bg-white hover:bg-slate-100 text-slate-900 font-black text-xs sm:text-sm flex items-center justify-center gap-2.5 shadow-lg transition-colors cursor-pointer disabled:opacity-60"
            >
              {googleLoading ? <Loader2 className="w-4 h-4 animate-spin text-slate-700" /> : <GoogleIcon className="w-4 h-4" />}
              <span>{googleLoading ? 'Conectando con Google...' : 'Continuar con Google'}</span>
            </button>

            <button
              type="button"
              onClick={handleEmailStart}
              className="w-full py-3 px-4 rounded-xl bg-red-600 hover:bg-red-500 text-white font-black text-xs sm:text-sm flex items-center justify-center gap-2 shadow-lg shadow-red-950/40 transition-colors cursor-pointer"
            >
              <Mail className="w-4 h-4" />
              <span>Iniciar Sesión o Crear Cuenta con Correo</span>
            </button>
          </div>

          {/* Qué pasa al ingresar */}
          <div className="p-3.5 rounded-2xl bg-slate-950/70 border border-slate-800 space-y-2">
            <div className="flex items-center gap-2 text-[11px] font-bold text-slate-300">
              <ShieldCheck className="w-4 h-4 text-emerald-400 shrink-0" />
              <span>Al iniciar sesión podrás elegir:</span>
            </div>
            <ul className="space-y-1 text-[11px] text-slate-400 pl-1">
              <li className="flex items-center gap-1.5">
                <CheckCircle2 className="w-3.5 h-3.5 text-red-500 shrink-0" />
                <span>Unirte al gimnasio de tu entrenador con PIN (Plan Club / Pro)</span>
              </li>
              <li className="flex items-center gap-1.5">
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
                <span>Entrenar por tu cuenta en espacio personal aislado (Plan Free)</span>
              </li>
            </ul>
          </div>

          {/* Descarga APK (Android/Desktop) o Guía de Instalación iPhone (iOS Safari) */}
          {!isNative && isIOS && !isStandalone && (
            <button
              type="button"
              onClick={() => setShowIOSGuide(true)}
              className="w-full py-2.5 px-4 rounded-xl bg-sky-600/15 hover:bg-sky-600/25 border border-sky-500/35 text-sky-300 font-bold text-xs flex items-center justify-between transition-colors cursor-pointer"
            >
              <span className="flex items-center gap-2">
                <Smartphone className="w-4 h-4 text-sky-400 shrink-0" />
                <span>Instalar App en iPhone (Pantalla de Inicio)</span>
              </span>
              <Download className="w-3.5 h-3.5 text-sky-400 shrink-0" />
            </button>
          )}

          {!isNative && !isIOS && (
            <button
              type="button"
              onClick={triggerLatestApkDownload}
              className="w-full py-2.5 px-4 rounded-xl bg-emerald-600/15 hover:bg-emerald-600/25 border border-emerald-500/35 text-emerald-300 font-bold text-xs flex items-center justify-between transition-colors cursor-pointer"
            >
              <span className="flex items-center gap-2">
                <Smartphone className="w-4 h-4 text-emerald-400 shrink-0" />
                <span>Descargar App Android (.apk)</span>
              </span>
              <Download className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
            </button>
          )}
        </div>

        <div className="px-6 py-3 border-t border-slate-800/80 bg-slate-950/50 text-center text-[11px] text-slate-500">
          Máxima Potencia v{currentAppVersion || '2.6.2'} • Acceso seguro y privado por sede
        </div>
      </div>

      {/* Modal de autenticación con correo */}
      <AuthModal isOpen={isAuthModalOpen} onClose={() => setIsAuthModalOpen(false)} />
      <IOSInstallGuideModal isOpen={showIOSGuide} onClose={() => setShowIOSGuide(false)} />
    </div>
  );
};
