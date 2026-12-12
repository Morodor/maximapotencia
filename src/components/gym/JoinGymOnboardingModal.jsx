import React, { useState, useEffect } from 'react';
import {
  KeyRound,
  Building2,
  UserCheck,
  CheckCircle2,
  Clock,
  X,
  MessageCircle,
  Mail,
  AlertCircle,
  ShieldCheck,
  ArrowRight
} from 'lucide-react';
import { useApp } from '../../context/AppContext';

export const JoinGymOnboardingModal = () => {
  const {
    currentUser,
    needsOnboarding,
    isJoinModalOpen,
    setIsJoinModalOpen,
    pendingInviteCode,
    pendingInviteGroup,
    clearPendingInvite,
    submitJoinRequestByPin,
    activateFreeSoloMode,
    myPendingJoinRequests,
    registeredGyms
  } = useApp();

  const [pinInput, setPinInput] = useState('');
  const matchedGymPreview = (() => {
    const clean = String(pinInput || '').trim().toUpperCase().replace(/\s+/g, '');
    if (clean.length < 4) return null;
    return (registeredGyms || []).find(g => (g.inviteCode || '').trim().toUpperCase() === clean) || null;
  })();
  const [noteInput, setNoteInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [submittedResult, setSubmittedResult] = useState(null);

  const isOpen = Boolean(currentUser && (needsOnboarding || isJoinModalOpen));

  useEffect(() => {
    if (pendingInviteCode) {
      setPinInput(pendingInviteCode);
    }
  }, [pendingInviteCode, isOpen]);

  if (!isOpen) return null;

  const handleClose = () => {
    if (needsOnboarding) return; // En onboarding inicial debe elegir PIN o Plan Free
    setSubmittedResult(null);
    setErrorMsg('');
    clearPendingInvite();
    setIsJoinModalOpen(false);
  };

  const handleSubmitPin = async (e) => {
    e.preventDefault();
    setErrorMsg('');
    setLoading(true);
    const res = await submitJoinRequestByPin({
      code: pinInput,
      groupId: pendingInviteGroup,
      note: noteInput
    });
    setLoading(false);
    if (!res.ok) {
      setErrorMsg(res.error || 'No se pudo enviar la solicitud.');
      return;
    }
    setSubmittedResult(res);
  };

  const handleFreeSolo = async () => {
    setErrorMsg('');
    setLoading(true);
    const ok = await activateFreeSoloMode();
    setLoading(false);
    if (ok) {
      setSubmittedResult(null);
      setIsJoinModalOpen(false);
    }
  };

  const buildWhatsappCoachUrl = (gym) => {
    const rawPhone = String(gym?.notificationWhatsapp || '').replace(/[^\d]/g, '');
    if (!rawPhone) return null;
    const msg = encodeURIComponent(
      `Hola! Acabo de solicitar ingreso a ${gym.name} en Máxima Potencia con el PIN ${gym.inviteCode}. Mi cuenta es ${currentUser?.email || ''}.`
    );
    return `https://wa.me/${rawPhone}?text=${msg}`;
  };

  const buildMailtoCoachUrl = (gym) => {
    const mail = String(gym?.notificationEmail || '').trim();
    if (!mail) return null;
    const subject = encodeURIComponent(`Nueva solicitud de atleta - ${gym.name}`);
    const body = encodeURIComponent(
      `Hola,\n\nAcabo de enviar mi solicitud de registro para unirme a ${gym.name} en Máxima Potencia.\n\nNombre: ${currentUser?.displayName || ''}\nCorreo: ${currentUser?.email || ''}\nPIN usado: ${gym.inviteCode || ''}\n\nQuedo atento a tu aprobación.`
    );
    return `mailto:${mail}?subject=${subject}&body=${body}`;
  };

  return (
    <div className="fixed inset-0 z-[120] bg-slate-950/90 backdrop-blur-md flex items-center justify-center p-3 sm:p-4 overflow-y-auto">
      <div className="w-full max-w-xl h-[82dvh] sm:h-[620px] max-h-[90dvh] rounded-3xl bg-slate-900 border border-slate-800 shadow-2xl overflow-hidden flex flex-col">
        {/* Cabecera */}
        <div className="p-5 sm:p-6 border-b border-slate-800 flex items-start justify-between gap-4 bg-slate-950/60">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-2xl bg-red-600/20 border border-red-500/40 text-red-500 flex items-center justify-center shrink-0">
              <Building2 className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-lg sm:text-xl font-black text-white tracking-tight">
                {needsOnboarding ? 'Bienvenido a Máxima Potencia' : 'Unirme a un Gimnasio con PIN'}
              </h2>
              <p className="text-xs text-slate-400 mt-0.5">
                {needsOnboarding
                  ? 'Conéctate al gimnasio de tu entrenador o entrena por tu cuenta en Plan Free.'
                  : 'Ingresa el código entregado por tu entrenador para solicitar acceso a su sede.'}
              </p>
            </div>
          </div>
          {!needsOnboarding && (
            <button
              type="button"
              onClick={handleClose}
              className="p-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 transition-colors cursor-pointer"
              aria-label="Cerrar"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>

        <div className="p-5 sm:p-6 space-y-5 flex-1 overflow-y-auto custom-scrollbar">
          {submittedResult ? (
            <div className="space-y-4 text-center py-2">
              <div className="w-14 h-14 mx-auto rounded-2xl bg-emerald-500/15 border border-emerald-500/30 text-emerald-400 flex items-center justify-center">
                <Clock className="w-7 h-7" />
              </div>
              <div>
                <h3 className="text-lg font-black text-white">Solicitud Pendiente de Aprobación</h3>
                <p className="text-sm text-slate-300 mt-1.5">
                  Tu solicitud para unirte a <strong className="text-white">{submittedResult.gym?.name}</strong> fue enviada correctamente.
                </p>
                <p className="text-xs text-slate-400 mt-2">
                  El entrenador recibió una alerta en su panel. Mientras aprueba tu ingreso, puedes utilizar la aplicación sin problemas.
                </p>
              </div>

              {(buildWhatsappCoachUrl(submittedResult.gym) || buildMailtoCoachUrl(submittedResult.gym)) && (
                <div className="p-4 rounded-2xl bg-slate-950/70 border border-slate-800 space-y-2.5">
                  <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                    Avisar directamente al entrenador
                  </p>
                  <div className="flex flex-col sm:flex-row gap-2.5 justify-center">
                    {buildWhatsappCoachUrl(submittedResult.gym) && (
                      <a
                        href={buildWhatsappCoachUrl(submittedResult.gym)}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs flex items-center justify-center gap-2 transition-colors"
                      >
                        <MessageCircle className="w-4 h-4" />
                        Avisar por WhatsApp
                      </a>
                    )}
                    {buildMailtoCoachUrl(submittedResult.gym) && (
                      <a
                        href={buildMailtoCoachUrl(submittedResult.gym)}
                        className="px-4 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-500 text-white font-bold text-xs flex items-center justify-center gap-2 transition-colors"
                      >
                        <Mail className="w-4 h-4" />
                        Enviar Correo al Entrenador
                      </a>
                    )}
                  </div>
                </div>
              )}

              <button
                type="button"
                onClick={() => {
                  setSubmittedResult(null);
                  setIsJoinModalOpen(false);
                }}
                className="w-full py-3 rounded-xl bg-slate-800 hover:bg-slate-700 text-white font-black text-xs uppercase tracking-wider transition-colors cursor-pointer"
              >
                Continuar a la App
              </button>
            </div>
          ) : (
            <>
              {/* Opción 1: PIN de Gimnasio */}
              <form onSubmit={handleSubmitPin} className="p-4 sm:p-5 rounded-2xl bg-slate-950/80 border border-slate-800 space-y-3.5">
                <div className="flex items-center gap-2.5">
                  <KeyRound className="w-4 h-4 text-red-500" />
                  <h3 className="text-sm font-black text-white uppercase tracking-wider">
                    Tengo un PIN o Link de mi Entrenador
                  </h3>
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-slate-400 uppercase tracking-wider mb-1.5">
                    PIN de Invitación del Gimnasio
                  </label>
                  <input
                    type="text"
                    value={pinInput}
                    onChange={(e) => setPinInput(e.target.value.toUpperCase())}
                    placeholder="Ej: UOH-4821"
                    className="w-full px-4 py-3 rounded-xl bg-slate-900 border border-slate-700 text-white font-mono font-black text-base tracking-widest uppercase focus:outline-none focus:border-red-500"
                    required
                  />
                  {matchedGymPreview && (
                    <div className="mt-2 px-3 py-2 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-xs text-emerald-300 flex items-center gap-2">
                      <Building2 className="w-3.5 h-3.5 shrink-0" />
                      <span>Gimnasio: <strong className="text-white">{matchedGymPreview.name}</strong></span>
                    </div>
                  )}
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-slate-400 uppercase tracking-wider mb-1.5">
                    Nota para el entrenador (opcional)
                  </label>
                  <input
                    type="text"
                    value={noteInput}
                    onChange={(e) => setNoteInput(e.target.value)}
                    placeholder="Ej: Selección Masculina / Horario 18:00"
                    className="w-full px-3.5 py-2.5 rounded-xl bg-slate-900 border border-slate-700 text-sm text-white placeholder-slate-500 focus:outline-none focus:border-red-500"
                  />
                </div>

                {errorMsg && (
                  <div className="p-3 rounded-xl bg-red-500/10 border border-red-500/30 text-red-300 text-xs flex items-start gap-2">
                    <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                    <span>{errorMsg}</span>
                  </div>
                )}

                <button
                  type="submit"
                  disabled={loading || !pinInput.trim()}
                  className="w-full py-3 rounded-xl bg-red-600 hover:bg-red-500 disabled:opacity-50 text-white font-black text-xs uppercase tracking-wider flex items-center justify-center gap-2 transition-colors cursor-pointer"
                >
                  <UserCheck className="w-4 h-4" />
                  {loading ? 'Validando PIN...' : 'Solicitar Ingreso a este Gimnasio'}
                </button>
              </form>

              {/* Solicitudes ya pendientes */}
              {myPendingJoinRequests.length > 0 && (
                <div className="p-3.5 rounded-2xl bg-blue-500/10 border border-blue-500/30 space-y-1.5">
                  <div className="flex items-center gap-2 text-blue-300 text-xs font-bold">
                    <Clock className="w-4 h-4" />
                    Solicitudes pendientes de aprobación
                  </div>
                  {myPendingJoinRequests.map(req => (
                    <div key={req.id} className="text-xs text-slate-300 flex items-center justify-between">
                      <span>{req.gymName}</span>
                      <span className="px-2 py-0.5 rounded-md bg-blue-500/20 text-blue-300 font-bold text-[10px] uppercase">
                        Pendiente
                      </span>
                    </div>
                  ))}
                </div>
              )}

              {/* Opción 2: Plan Free Independiente */}
              {needsOnboarding && (
                <div className="p-4 sm:p-5 rounded-2xl bg-slate-950/50 border border-slate-800 space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <ShieldCheck className="w-4 h-4 text-slate-400" />
                      <h3 className="text-sm font-black text-slate-200 uppercase tracking-wider">
                        Entrenar por mi cuenta
                      </h3>
                    </div>
                    <span className="px-2.5 py-0.5 rounded-full bg-slate-800 text-slate-300 text-[10px] font-black uppercase tracking-wider">
                      Versión Free
                    </span>
                  </div>
                  <p className="text-xs text-slate-400 leading-relaxed">
                    Espacio personal aislado para registrar tus propios 1RM, saltos y sesiones básicas. Las herramientas de club (Análisis 8D, Mesociclos, PDFs, Wellness/ACWR y múltiples atletas) se desbloquean al unirte a un gimnasio.
                  </p>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 text-[11px] text-slate-400">
                    <div className="flex items-center gap-1.5">
                      <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
                      Tu ficha personal y registro de 1RM
                    </div>
                    <div className="flex items-center gap-1.5">
                      <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
                      Saltos, calculadora de discos y ciencia
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={handleFreeSolo}
                    disabled={loading}
                    className="w-full py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 font-bold text-xs uppercase tracking-wider flex items-center justify-center gap-2 transition-colors cursor-pointer"
                  >
                    Continuar en Versión Free
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
};
