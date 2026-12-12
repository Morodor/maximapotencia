import React, { useState } from 'react';
import {
  X,
  UserPlus,
  CheckCircle2,
  XCircle,
  Bell,
  Building2,
  Clock,
  Mail
} from 'lucide-react';
import { useApp } from '../../context/AppContext';

export const PendingJoinRequestsModal = () => {
  const {
    isPendingRequestsModalOpen,
    setIsPendingRequestsModalOpen,
    coachPendingJoinRequests,
    activeGymId,
    groups,
    approveJoinRequest,
    rejectJoinRequest,
    requestBrowserNotificationPermission
  } = useApp();

  const [selectedGroups, setSelectedGroups] = useState({});
  const [busyId, setBusyId] = useState('');

  if (!isPendingRequestsModalOpen) return null;

  const notifPermission =
    typeof window !== 'undefined' && 'Notification' in window
      ? window.Notification.permission
      : 'unsupported';

  const handleApprove = async (req) => {
    setBusyId(req.id);
    await approveJoinRequest(req, { groupId: selectedGroups[req.id] || req.groupId || '' });
    setBusyId('');
  };

  const handleReject = async (req) => {
    setBusyId(req.id);
    await rejectJoinRequest(req);
    setBusyId('');
  };

  return (
    <div className="fixed inset-0 z-[120] bg-slate-950/85 backdrop-blur-sm flex items-center justify-center p-3 sm:p-4 overflow-y-auto">
      <div className="w-full max-w-2xl h-[82dvh] sm:h-[640px] max-h-[90dvh] rounded-3xl bg-slate-900 border border-slate-800 shadow-2xl overflow-hidden flex flex-col">
        <div className="p-5 border-b border-slate-800 flex items-center justify-between gap-3 bg-slate-950/60">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-amber-500/20 border border-amber-500/40 text-amber-400 flex items-center justify-center shrink-0">
              <UserPlus className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base sm:text-lg font-black text-white">
                Solicitudes de Ingreso ({coachPendingJoinRequests.length})
              </h2>
              <p className="text-xs text-slate-400">
                Aprueba o rechaza atletas que ingresaron con el PIN de tu gimnasio
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setIsPendingRequestsModalOpen(false)}
            className="p-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 cursor-pointer"
            aria-label="Cerrar"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-4 flex-1 overflow-y-auto custom-scrollbar">
          {notifPermission !== 'granted' && notifPermission !== 'unsupported' && (
            <div className="p-3.5 rounded-2xl bg-amber-500/10 border border-amber-500/30 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-center gap-2.5 text-xs text-amber-200">
                <Bell className="w-4 h-4 text-amber-400 shrink-0" />
                <span>Activa las alertas del dispositivo para enterarte al instante cuando un nuevo atleta solicite ingreso.</span>
              </div>
              <button
                type="button"
                onClick={requestBrowserNotificationPermission}
                className="px-3.5 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-black text-[11px] uppercase tracking-wider shrink-0 cursor-pointer"
              >
                Activar Alertas
              </button>
            </div>
          )}

          {coachPendingJoinRequests.length === 0 ? (
            <div className="py-12 text-center space-y-2">
              <Clock className="w-10 h-10 text-slate-600 mx-auto" />
              <p className="text-sm font-bold text-slate-300">No hay solicitudes pendientes</p>
              <p className="text-xs text-slate-500">
                Cuando un atleta se registre con tu PIN o enlace de invitación, aparecerá aquí para tu aprobación.
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              {coachPendingJoinRequests.map(req => {
                const isBusy = busyId === req.id;
                const isSameGym = req.gymId === activeGymId;
                return (
                  <div
                    key={req.id}
                    className="p-4 rounded-2xl bg-slate-950/80 border border-slate-800 space-y-3"
                  >
                    <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="text-sm font-black text-white">{req.displayName || 'Atleta'}</span>
                          <span className="px-2 py-0.5 rounded-md bg-amber-500/15 border border-amber-500/30 text-amber-400 text-[10px] font-black uppercase">
                            PIN: {req.inviteCode}
                          </span>
                        </div>
                        <div className="flex items-center gap-3 flex-wrap text-xs text-slate-400 mt-1">
                          <span className="flex items-center gap-1">
                            <Mail className="w-3.5 h-3.5" /> {req.email}
                          </span>
                          <span className="flex items-center gap-1 text-slate-300 font-semibold">
                            <Building2 className="w-3.5 h-3.5 text-red-500" /> {req.gymName}
                          </span>
                        </div>
                        {req.note && (
                          <p className="text-xs text-slate-300 bg-slate-900 border border-slate-800 rounded-lg px-2.5 py-1.5 mt-2">
                            Nota: {req.note}
                          </p>
                        )}
                      </div>
                    </div>

                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 pt-2 border-t border-slate-800/80">
                      {isSameGym && groups.length > 0 ? (
                        <select
                          value={selectedGroups[req.id] ?? req.groupId ?? ''}
                          onChange={(e) => setSelectedGroups(prev => ({ ...prev, [req.id]: e.target.value }))}
                          className="bg-slate-900 border border-slate-700 rounded-xl px-3 py-2 text-xs text-slate-200 focus:outline-none focus:border-red-500"
                        >
                          <option value="">Asignar a grupo (opcional)...</option>
                          {groups.map(g => (
                            <option key={g.id} value={g.id}>{g.name}</option>
                          ))}
                        </select>
                      ) : (
                        <span className="text-[11px] text-slate-500">
                          Al aprobar se crea/vincula su ficha de atleta automáticamente.
                        </span>
                      )}

                      <div className="flex items-center gap-2 shrink-0">
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => handleReject(req)}
                          className="px-3.5 py-2 rounded-xl bg-slate-800 hover:bg-red-950/80 border border-slate-700 hover:border-red-500/40 text-slate-300 hover:text-red-300 text-xs font-bold flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                        >
                          <XCircle className="w-4 h-4" />
                          Rechazar
                        </button>
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => handleApprove(req)}
                          className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-black uppercase tracking-wider flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                        >
                          <CheckCircle2 className="w-4 h-4" />
                          {isBusy ? 'Procesando...' : 'Aprobar'}
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
