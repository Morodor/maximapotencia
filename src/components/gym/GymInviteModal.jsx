import React, { useState, useEffect } from 'react';
import {
  X,
  KeyRound,
  Copy,
  Check,
  RefreshCw,
  MessageCircle,
  Bell,
  Mail,
  Phone,
  Users,
  Link2,
  ShieldCheck
} from 'lucide-react';
import { useApp } from '../../context/AppContext';

export const GymInviteModal = () => {
  const {
    isInviteModalOpen,
    setIsInviteModalOpen,
    activeGymId,
    registeredGyms,
    groups,
    ensureGymInviteCode,
    regenerateGymInviteCode,
    updateGymInviteSettings,
    requestBrowserNotificationPermission,
    showNotification
  } = useApp();

  const [pinCode, setPinCode] = useState('');
  const [selectedGroupId, setSelectedGroupId] = useState('');
  const [notificationEmail, setNotificationEmail] = useState('');
  const [notificationWhatsapp, setNotificationWhatsapp] = useState('');
  const [inviteEnabled, setInviteEnabled] = useState(true);
  const [copiedType, setCopiedType] = useState('');
  const [savingSettings, setSavingSettings] = useState(false);
  const [regenerating, setRegenerating] = useState(false);

  const gymObj = registeredGyms.find(g => g.id === activeGymId);
  const gymName = gymObj?.name || 'Mi Gimnasio';

  useEffect(() => {
    if (!isInviteModalOpen || !activeGymId) return;
    setNotificationEmail(gymObj?.notificationEmail || '');
    setNotificationWhatsapp(gymObj?.notificationWhatsapp || '');
    setInviteEnabled(gymObj?.inviteEnabled !== false);
    if (gymObj?.inviteCode) {
      setPinCode(gymObj.inviteCode);
    } else {
      ensureGymInviteCode(activeGymId).then(code => {
        if (code) setPinCode(code);
      });
    }
  }, [isInviteModalOpen, activeGymId, gymObj?.inviteCode, gymObj?.notificationEmail, gymObj?.notificationWhatsapp, gymObj?.inviteEnabled]);

  if (!isInviteModalOpen) return null;

  const inviteLink = pinCode
    ? `https://maximapotencia.web.app/?invite=${encodeURIComponent(pinCode)}&gym=${encodeURIComponent(gymName)}${selectedGroupId ? `&group=${encodeURIComponent(selectedGroupId)}` : ''}`
    : '';

  const copyText = async (text, label) => {
    if (!text) return;
    try {
      await navigator.clipboard.writeText(text);
      setCopiedType(label);
      showNotification(`${label === 'pin' ? 'PIN' : 'Enlace de invitación'} copiado al portapapeles.`);
      setTimeout(() => setCopiedType(''), 2000);
    } catch {
      showNotification('No se pudo copiar automáticamente.', true);
    }
  };

  const handleShareWhatsapp = () => {
    if (!inviteLink) return;
    const grpName = groups.find(g => g.id === selectedGroupId)?.name;
    const text = encodeURIComponent(
      `Únete a ${gymName}${grpName ? ` (${grpName})` : ''} en Máxima Potencia.\n\nEnlace directo: ${inviteLink}\nPIN de registro: ${pinCode}\n\nAl registrarte quedarás pendiente de aprobación por el entrenador.`
    );
    window.open(`https://wa.me/?text=${text}`, '_blank', 'noopener,noreferrer');
  };

  const handleRegenerate = async () => {
    setRegenerating(true);
    const nextCode = await regenerateGymInviteCode(activeGymId);
    if (nextCode) setPinCode(nextCode);
    setRegenerating(false);
  };

  const handleSaveSettings = async (e) => {
    e.preventDefault();
    setSavingSettings(true);
    await updateGymInviteSettings(activeGymId, {
      notificationEmail,
      notificationWhatsapp,
      inviteEnabled
    });
    setSavingSettings(false);
  };

  const notifPermission =
    typeof window !== 'undefined' && 'Notification' in window
      ? window.Notification.permission
      : 'unsupported';

  return (
    <div className="fixed inset-0 z-[120] bg-slate-950/85 backdrop-blur-sm flex items-center justify-center p-3 sm:p-4 overflow-y-auto">
      <div className="w-full max-w-xl h-[82dvh] sm:h-[660px] max-h-[90dvh] rounded-3xl bg-slate-900 border border-slate-800 shadow-2xl overflow-hidden flex flex-col">
        <div className="p-5 border-b border-slate-800 flex items-center justify-between gap-3 bg-slate-950/60">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-2xl bg-red-600/20 border border-red-500/40 text-red-500 flex items-center justify-center shrink-0">
              <KeyRound className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h2 className="text-base sm:text-lg font-black text-white truncate">Invitar Atletas a {gymName}</h2>
              <p className="text-xs text-slate-400">PIN único y enlace directo con aprobación del entrenador</p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setIsInviteModalOpen(false)}
            className="p-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 cursor-pointer"
            aria-label="Cerrar"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-5 flex-1 overflow-y-auto custom-scrollbar">
          {/* PIN grande + regenerar */}
          <div className="p-4 rounded-2xl bg-slate-950 border border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <span className="text-[10px] font-black uppercase tracking-widest text-slate-400">
                PIN de Registro de la Sede
              </span>
              <div className="text-2xl sm:text-3xl font-mono font-black text-white tracking-widest mt-1">
                {pinCode || '---'}
              </div>
              <p className="text-[11px] text-slate-500 mt-1">
                Compártelo con tus atletas que usan la APK o la web.
              </p>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => copyText(pinCode, 'pin')}
                className="px-3.5 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer"
              >
                {copiedType === 'pin' ? <Check className="w-4 h-4 text-emerald-400" /> : <Copy className="w-4 h-4" />}
                Copiar PIN
              </button>
              <button
                type="button"
                onClick={handleRegenerate}
                disabled={regenerating}
                title="Generar un nuevo PIN (invalida el anterior)"
                className="p-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white cursor-pointer"
              >
                <RefreshCw className={`w-4 h-4 ${regenerating ? 'animate-spin' : ''}`} />
              </button>
            </div>
          </div>

          {/* Enlace directo + selector de grupo */}
          <div className="p-4 rounded-2xl bg-slate-950/70 border border-slate-800 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-black uppercase tracking-wider text-slate-300 flex items-center gap-1.5">
                <Link2 className="w-4 h-4 text-red-500" />
                Enlace de Referencia
              </span>
              {groups.length > 0 && (
                <div className="flex items-center gap-1.5">
                  <Users className="w-3.5 h-3.5 text-slate-400" />
                  <select
                    value={selectedGroupId}
                    onChange={(e) => setSelectedGroupId(e.target.value)}
                    className="bg-slate-900 border border-slate-700 rounded-lg px-2 py-1 text-xs text-slate-200 focus:outline-none focus:border-red-500"
                  >
                    <option value="">Sin grupo preasignado</option>
                    {groups.map(g => (
                      <option key={g.id} value={g.id}>{g.name}</option>
                    ))}
                  </select>
                </div>
              )}
            </div>

            <div className="px-3 py-2.5 rounded-xl bg-slate-900 border border-slate-800 text-xs font-mono text-slate-300 break-all">
              {inviteLink || 'Generando enlace...'}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => copyText(inviteLink, 'link')}
                className="py-2.5 px-4 rounded-xl bg-slate-800 hover:bg-slate-700 text-white text-xs font-bold flex items-center justify-center gap-2 cursor-pointer"
              >
                {copiedType === 'link' ? <Check className="w-4 h-4 text-emerald-400" /> : <Copy className="w-4 h-4" />}
                Copiar Enlace
              </button>
              <button
                type="button"
                onClick={handleShareWhatsapp}
                className="py-2.5 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold flex items-center justify-center gap-2 cursor-pointer"
              >
                <MessageCircle className="w-4 h-4" />
                Enviar por WhatsApp
              </button>
            </div>
          </div>

          {/* Configuración de alertas al entrenador */}
          <form onSubmit={handleSaveSettings} className="p-4 rounded-2xl bg-slate-950/70 border border-slate-800 space-y-3.5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-black uppercase tracking-wider text-slate-300 flex items-center gap-1.5">
                <Bell className="w-4 h-4 text-amber-400" />
                Notificaciones al Entrenador
              </span>
              {notifPermission !== 'granted' && notifPermission !== 'unsupported' && (
                <button
                  type="button"
                  onClick={requestBrowserNotificationPermission}
                  className="px-2.5 py-1 rounded-lg bg-amber-500/15 border border-amber-500/30 text-amber-400 hover:bg-amber-500/25 text-[11px] font-bold cursor-pointer"
                >
                  Activar Alertas en Teléfono / PC
                </button>
              )}
              {notifPermission === 'granted' && (
                <span className="text-[11px] font-bold text-emerald-400 flex items-center gap-1">
                  <ShieldCheck className="w-3.5 h-3.5" /> Alertas Activas
                </span>
              )}
            </div>

            <p className="text-[11px] text-slate-400">
              Recibirás una alerta inmediata dentro de la app (y notificación del dispositivo) cada vez que un atleta solicite ingreso. También puedes configurar tu correo y WhatsApp para avisos directos:
            </p>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-[11px] font-bold text-slate-400 mb-1 flex items-center gap-1">
                  <Mail className="w-3 h-3" /> Correo designado
                </label>
                <input
                  type="email"
                  value={notificationEmail}
                  onChange={(e) => setNotificationEmail(e.target.value)}
                  placeholder="entrenador@club.com"
                  className="w-full px-3 py-2 rounded-xl bg-slate-900 border border-slate-700 text-xs text-white focus:outline-none focus:border-red-500"
                />
              </div>
              <div>
                <label className="block text-[11px] font-bold text-slate-400 mb-1 flex items-center gap-1">
                  <Phone className="w-3 h-3" /> WhatsApp del entrenador
                </label>
                <input
                  type="tel"
                  value={notificationWhatsapp}
                  onChange={(e) => setNotificationWhatsapp(e.target.value)}
                  placeholder="+56912345678"
                  className="w-full px-3 py-2 rounded-xl bg-slate-900 border border-slate-700 text-xs text-white focus:outline-none focus:border-red-500"
                />
              </div>
            </div>

            <label className="flex items-center justify-between gap-3 pt-1 cursor-pointer">
              <span className="text-xs text-slate-300 font-medium">Permitir nuevas solicitudes con este PIN</span>
              <input
                type="checkbox"
                checked={inviteEnabled}
                onChange={(e) => setInviteEnabled(e.target.checked)}
                className="w-4 h-4 accent-red-600 rounded"
              />
            </label>

            <button
              type="submit"
              disabled={savingSettings}
              className="w-full py-2.5 rounded-xl bg-red-600 hover:bg-red-500 disabled:opacity-50 text-white text-xs font-black uppercase tracking-wider cursor-pointer"
            >
              {savingSettings ? 'Guardando...' : 'Guardar Configuración de Alertas'}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
};
