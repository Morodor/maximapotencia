import React, { useState } from 'react';
import { useApp } from '../../context/AppContext';
import { navItems } from './Sidebar';
import { ShieldCheck, Wifi, Activity, Crown, ChevronDown, Users, Rocket, User, LogIn, Eye, EyeOff } from 'lucide-react';
import { CoachSwitcherModal } from '../coaches/CoachSwitcherModal';
import { CoachManagementModal } from '../coaches/CoachManagementModal';
import { AuthModal } from '../auth/AuthModal';
import { UserAvatar } from '../common/UserAvatar';
import { GymQuickSwitcher } from '../common/GymQuickSwitcher';

export const Header = () => {
  const { 
    currentPanel, 
    athletes, 
    currentCoach, 
    isHeadCoach, 
    coaches,
    hasUpdateAvailable,
    appUpdateInfo,
    setIsUpdateModalOpen,
    currentUser,
    currentUserProfile,
    isAuthModalOpen,
    setIsAuthModalOpen,
    isGuestMode,
    canUseAthletePreview,
    isViewingAsAthlete,
    impersonateAthleteId,
    enterAthletePreview,
    exitAthletePreview
  } = useApp();
  const currentItem = navItems.find(i => i.id === currentPanel) || navItems[0];

  const [isSwitcherOpen, setIsSwitcherOpen] = useState(false);
  const [isManageOpen, setIsManageOpen] = useState(false);

  // Iniciales del coach
  const coachInitials = currentCoach?.name
    ? currentCoach.name.split(' ').map(n => n[0]).join('').slice(0, 2).toUpperCase()
    : 'HC';

  return (
    <>
      {/* Banner permanente cuando el Admin/Coach está probando la app en Modo Vista Atleta */}
      {isViewingAsAthlete && (
        <div className="no-print mb-4 px-3.5 py-2.5 rounded-2xl bg-amber-500/15 border border-amber-500/45 flex flex-wrap items-center justify-between gap-2.5 shadow-lg">
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-amber-500 text-slate-950 font-black uppercase text-[10px]">
              <Eye className="w-3.5 h-3.5" />
              <span>Vista Atleta</span>
            </span>
            <span className="text-amber-200 font-semibold">Viendo exactamente como:</span>
            <select
              value={impersonateAthleteId}
              onChange={(e) => enterAthletePreview(e.target.value)}
              className="bg-slate-950 border border-amber-500/40 rounded-lg px-2.5 py-1 text-white text-xs font-bold focus:outline-none focus:ring-2 focus:ring-amber-400"
            >
              {athletes.map(a => (
                <option key={a.id} value={a.id}>{a.name}</option>
              ))}
            </select>
          </div>
          <button
            type="button"
            onClick={exitAthletePreview}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-950 hover:bg-slate-900 border border-amber-400/50 text-amber-300 hover:text-white text-xs font-black transition-all"
          >
            <EyeOff className="w-3.5 h-3.5" />
            <span>Volver a Modo Admin</span>
          </button>
        </div>
      )}

      <header className="no-print flex flex-col gap-3 md:flex-row md:items-center md:justify-between mb-5 sm:mb-7 pb-4 border-b border-slate-800">
        <div className="flex items-center gap-3 min-w-0">
          <img
            src="/icon-512.png"
            alt="Máxima Potencia"
            className="w-9 h-9 rounded-full object-cover ring-2 ring-red-600/80 shadow-md lg:hidden shrink-0"
          />
          <div className="min-w-0">
            <div className="flex items-center gap-2.5 flex-wrap">
              <h2 className="text-2xl sm:text-3xl font-extrabold text-white tracking-wide leading-none">
                {currentItem.name}
              </h2>
              {/* Live Sync Status Pill */}
              {currentUser ? (
                <span className="hidden sm:inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-emerald-500/10 border border-emerald-500/20 text-[11px] font-semibold text-emerald-400">
                  <span className="relative flex h-2 w-2">
                    <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
                    <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500"></span>
                  </span>
                  <span>Nube Activa</span>
                </span>
              ) : isGuestMode ? (
                <span className="hidden sm:inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-amber-500/10 border border-amber-500/25 text-[11px] font-semibold text-amber-400">
                  <span className="w-1.5 h-1.5 rounded-full bg-amber-400"></span>
                  <span>Modo Invitado (Local)</span>
                </span>
              ) : (
                <span className="hidden sm:inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-slate-800/80 border border-slate-700 text-[11px] font-semibold text-slate-400">
                  <span>Solo Lectura</span>
                </span>
              )}
            </div>
            <p className="text-slate-400 mt-0.5 text-xs sm:text-sm font-medium">
              {currentItem.subtitle}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 sm:gap-2.5 shrink-0">
          {/* Botón rápido Ver como Atleta (solo visible para Admin / Coach cuando no está en preview) */}
          {canUseAthletePreview && !isViewingAsAthlete && athletes.length > 0 && (
            <button
              type="button"
              onClick={() => enterAthletePreview(athletes[0]?.id)}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-sky-600/15 hover:bg-sky-600/30 border border-sky-500/40 text-sky-300 hover:text-white text-xs font-bold transition-all active:scale-95"
              title="Simular la app exacta que ve un atleta normal (sin permisos de administrador)"
            >
              <Eye className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Ver como Atleta</span>
            </button>
          )}
          {/* Selector Global de Gimnasio alineado a la derecha junto al usuario (posición fija en todas las pestañas) */}
          <GymQuickSwitcher variant="header" className="hidden md:block shrink-0" />
          {/* Píldora de Actualización Disponible */}
          {hasUpdateAvailable && (
            <button
              onClick={() => setIsUpdateModalOpen(true)}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-gradient-to-r from-red-600 to-amber-600 hover:from-red-500 hover:to-amber-500 text-white text-xs font-black shadow-md shadow-red-950/40 animate-pulse active:scale-95 transition-all"
              title="Nueva versión oficial disponible"
            >
              <Rocket className="w-3.5 h-3.5" />
              <span>v{appUpdateInfo?.latestVersion} Disponible</span>
            </button>
          )}

          {/* Tarjeta Interactiva del Entrenador Activo */}
          <button
            onClick={() => {
              if (isHeadCoach || isGuestMode) {
                setIsSwitcherOpen(true);
              } else {
                setIsAuthModalOpen(true);
              }
            }}
            className="flex items-center gap-3 bg-slate-900/90 hover:bg-slate-800/90 border border-slate-800 hover:border-slate-700 px-3.5 py-2 rounded-2xl shadow-sm backdrop-blur transition-all active:scale-95 group text-left"
            title={isHeadCoach || isGuestMode ? 'Cambiar de entrenador o gestionar equipo' : 'Tu perfil y rol asignado'}
          >
            <UserAvatar
              profile={currentCoach}
              name={currentCoach?.name || 'Entrenador'}
              email={currentUser?.email}
              color={currentCoach?.color || '#ef4444'}
              size="md"
              showCrown={isHeadCoach}
            />

            <div className="text-left text-xs pr-1">
              <p className="font-bold text-white flex items-center gap-1.5 leading-tight group-hover:text-red-400 transition-colors">
                <span>
                  {currentCoach?.nickname
                    ? `${currentCoach.name} (@${currentCoach.nickname})`
                    : (currentCoach?.name || 'Entrenador')}
                </span>
                {isHeadCoach ? (
                  <Crown className="w-3 h-3 text-amber-400 inline" />
                ) : (
                  <ShieldCheck className="w-3 h-3 text-blue-400 inline" />
                )}
              </p>
              <p className="text-slate-500 text-[11px] font-medium mt-0.5">
                {currentCoach?.title || (isHeadCoach ? 'Head Coach' : 'Coach de Cuadrilla')}
              </p>
            </div>

            <ChevronDown className="w-3.5 h-3.5 text-slate-500 group-hover:text-white transition-colors ml-1" />
          </button>

          {/* Botón de Autenticación / Cuenta Firebase */}
          {currentUser ? (
            <button
              onClick={() => setIsAuthModalOpen(true)}
              className="flex items-center gap-2.5 bg-slate-900/90 hover:bg-slate-800/90 border border-slate-800 hover:border-slate-700 px-3 py-2 rounded-2xl shadow-sm backdrop-blur transition-all active:scale-95 group text-left"
              title="Abrir Suite de Perfil y Cuenta"
            >
              <UserAvatar
                profile={currentUserProfile || currentCoach}
                name={currentUserProfile?.displayName || currentUser.displayName}
                email={currentUser.email}
                color={currentUserProfile?.color || '#10b981'}
                size="md"
              />
              <div className="hidden sm:block text-left text-xs pr-1">
                <div className="flex items-center gap-1.5 leading-tight">
                  <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse shrink-0"></span>
                  <span className="font-bold text-white group-hover:text-emerald-400 transition-colors truncate max-w-[120px]">
                    {currentUserProfile?.nickname
                      ? `@${currentUserProfile.nickname}`
                      : (currentUserProfile?.displayName || currentUser.displayName || currentUser.email?.split('@')[0] || 'Conectado')}
                  </span>
                </div>
                <p className="text-slate-500 text-[10px] font-medium truncate max-w-[120px] mt-0.5">
                  {currentUserProfile?.specialty || currentUser.email}
                </p>
              </div>
            </button>
          ) : isGuestMode ? (
            <button
              onClick={() => setIsAuthModalOpen(true)}
              className="flex items-center gap-2 bg-slate-900/90 hover:bg-slate-800/90 border border-amber-500/40 text-amber-300 font-bold px-3 py-2 rounded-2xl shadow-sm transition-all active:scale-95 group text-left"
              title="Modo Invitado activo (guardando en este dispositivo)"
            >
              <div className="w-8 h-8 rounded-xl bg-amber-500/15 border border-amber-500/30 flex items-center justify-center text-amber-400 font-bold shrink-0">
                <ShieldCheck className="w-4 h-4" />
              </div>
              <div className="hidden sm:block text-left text-xs pr-1">
                <div className="flex items-center gap-1.5 leading-tight">
                  <span className="w-1.5 h-1.5 rounded-full bg-amber-400 shrink-0"></span>
                  <span className="font-bold text-white group-hover:text-amber-400 transition-colors">Modo Invitado</span>
                </div>
                <p className="text-slate-400 text-[10px] font-medium">Solo Local</p>
              </div>
            </button>
          ) : (
            <button
              onClick={() => setIsAuthModalOpen(true)}
              className="flex items-center gap-2 bg-gradient-to-r from-red-600 to-red-700 hover:from-red-500 hover:to-red-600 text-white font-bold px-3.5 py-2.5 rounded-2xl shadow-md shadow-red-950/40 text-xs transition-all active:scale-95"
              title="Iniciar sesión en Máxima Potencia"
            >
              <LogIn className="w-4 h-4" />
              <span>Iniciar Sesión</span>
            </button>
          )}
        </div>

        {/* Selector Global de Gimnasio en Móvil (barra compacta y ordenada debajo de la cabecera) */}
        <GymQuickSwitcher variant="header" className="md:hidden" />
      </header>

      {/* Modal Autenticación Firebase */}
      <AuthModal
        isOpen={isAuthModalOpen}
        onClose={() => setIsAuthModalOpen(false)}
      />

      {/* Modal Cambio Rápido de Coach */}
      <CoachSwitcherModal
        isOpen={isSwitcherOpen}
        onClose={() => setIsSwitcherOpen(false)}
        onOpenManageCoaches={() => setIsManageOpen(true)}
      />

      {/* Modal Administración de Equipo de Coaches (Solo Head Coach) */}
      <CoachManagementModal
        isOpen={isManageOpen}
        onClose={() => setIsManageOpen(false)}
      />
    </>
  );
};
