import React, { useState } from 'react';
import { Capacitor } from '@capacitor/core';
import { useApp } from '../../context/AppContext';
import { navItems } from './Sidebar';
import { hapticTap } from '../../utils/feedback';
import { DEFAULT_APK_URL, triggerLatestApkDownload } from '../../utils/updateManager';
import { UserAvatar } from '../common/UserAvatar';
import { IOSInstallGuideModal, isIOSDevice, isPWAStandalone } from '../common/IOSInstallGuideModal';
import { 
  LayoutDashboard, 
  Users, 
  TrendingUp, 
  CalendarPlus, 
  Menu, 
  X,
  LayoutGrid,
  User,
  ChevronRight,
  Crown,
  Smartphone,
  Download,
  Share2,
  Eye,
  EyeOff,
  Camera,
  ArrowUpRight,
  Calculator
} from 'lucide-react';

export const MobileNav = () => {
  const { currentPanel, setCurrentPanel, currentUser, currentUserProfile, currentCoach, setIsAuthModalOpen, isGuestMode, isSuperAdmin, canAccessAdminSuite, appUpdateInfo, currentAppVersion, athletes, canUseAthletePreview, isViewingAsAthlete, enterAthletePreview, exitAthletePreview } = useApp();
  const [isOpen, setIsOpen] = useState(false);
  const [isIOSGuideOpen, setIsIOSGuideOpen] = useState(false);
  const isNative = Capacitor.isNativePlatform();
  const isIOS = isIOSDevice();
  const isStandalone = isPWAStandalone();
  const apkDownloadUrl = DEFAULT_APK_URL;
  const webAppUrl = 'https://maximapotencia.web.app';
  const shareMessage = `Máxima Potencia Pro\nDescargar App Android (.apk): ${apkDownloadUrl}\nAcceso Web: ${webAppUrl}`;

  const handleShareApp = async () => {
    hapticTap();
    if (navigator.share) {
      try {
        await navigator.share({
          title: 'Máxima Potencia Pro',
          text: `Descarga Máxima Potencia v${appUpdateInfo?.latestVersion || currentAppVersion} (Android APK) o ingresa desde la Web:`,
          url: apkDownloadUrl
        });
        return;
      } catch {}
    }
    window.open(`https://wa.me/?text=${encodeURIComponent(shareMessage)}`, '_blank');
  };

  const mainButtons = [
    { id: 'dashboard', name: 'Inicio', icon: LayoutDashboard },
    { id: 'athletes', name: 'Atletas', icon: Users },
    { id: '1rm', name: '1RM', icon: TrendingUp },
    { id: 'sessions', name: 'Sesiones', icon: CalendarPlus }
  ];

  return (
    <div className="no-print lg:hidden fixed bottom-0 left-0 right-0 z-40">
      {/* Backdrop oscuro con blur */}
      {isOpen && (
        <div 
          onClick={() => setIsOpen(false)}
          className="fixed inset-0 bg-black/80 backdrop-blur-xs z-30 transition-opacity animate-in fade-in duration-200"
        />
      )}

      {/* Expanded Menu Drawer (Bottom Sheet Completo) */}
      {isOpen && (
        <div className="fixed inset-x-0 bottom-0 z-40 bg-slate-900/98 backdrop-blur-md border-t border-slate-800 p-4 pb-24 sm:pb-20 rounded-t-3xl shadow-2xl animate-in slide-in-from-bottom duration-250 max-h-[88vh] flex flex-col">
          {/* Barra de arrastre táctil */}
          <div className="w-12 h-1.5 bg-slate-700/80 rounded-full mx-auto mb-2 shrink-0" />

          {/* Cabecera del Cajón */}
          <div className="flex justify-between items-center mb-3 pb-3 border-b border-slate-800/80 shrink-0">
            <div className="flex items-center gap-2">
              <div className="w-7 h-7 rounded-xl bg-red-600/20 border border-red-500/30 flex items-center justify-center text-red-500">
                <LayoutGrid className="w-4 h-4" />
              </div>
              <div>
                <span className="text-xs font-black text-white uppercase tracking-wider block">
                  Módulos de Máxima Potencia
                </span>
                <span className="text-[10px] text-slate-400 font-medium">
                  Perfil de Usuario y Módulos
                </span>
              </div>
            </div>
            <button 
              onClick={() => setIsOpen(false)} 
              className="text-slate-400 hover:text-white p-2 rounded-xl hover:bg-slate-800 transition-colors"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* Tarjeta Destacada de Perfil / Cuenta de Usuario */}
          <div 
            onClick={() => {
              hapticTap();
              setIsAuthModalOpen(true);
              setIsOpen(false);
            }}
            className="mb-3 p-3 bg-gradient-to-r from-slate-800/90 via-slate-800/70 to-slate-900 border border-slate-700/80 hover:border-slate-600 rounded-2xl flex items-center justify-between cursor-pointer active:scale-98 transition-all shrink-0 shadow-md group"
          >
            <div className="flex items-center gap-3 min-w-0">
              {currentUser ? (
                <UserAvatar
                  profile={currentUserProfile || currentCoach}
                  name={currentUserProfile?.displayName || currentUser.displayName}
                  email={currentUser.email}
                  color={currentUserProfile?.color || currentCoach?.color}
                  size="md"
                  showCrown={isSuperAdmin}
                />
              ) : (
                <div className={`w-10 h-10 rounded-xl flex items-center justify-center font-black text-sm shrink-0 border ${
                  isGuestMode
                    ? 'bg-amber-500/20 border-amber-500/40 text-amber-400'
                    : 'bg-red-600/20 border-red-500/40 text-red-400'
                }`}>
                  <User className="w-5 h-5" />
                </div>
              )}
              <div className="min-w-0 text-left">
                <div className="flex items-center gap-1.5">
                  {currentUser && <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse shrink-0"></span>}
                  {isGuestMode && <span className="w-2 h-2 rounded-full bg-amber-400 shrink-0"></span>}
                  <p className="text-xs font-bold text-white truncate group-hover:text-red-400 transition-colors">
                    {currentUser 
                      ? (currentUserProfile?.nickname
                          ? `@${currentUserProfile.nickname}`
                          : (currentUserProfile?.displayName || currentUser.displayName || currentUser.email?.split('@')[0] || 'Mi Perfil'))
                      : isGuestMode
                      ? 'Modo Invitado Activo'
                      : 'Cuenta & Sesión'}
                  </p>
                </div>
                <p className="text-[11px] text-slate-400 truncate">
                  {currentUser 
                    ? (currentUserProfile?.specialty || currentUser.email)
                    : isGuestMode
                    ? 'Guardando solo en este teléfono (LocalStorage)'
                    : 'Toca para iniciar sesión o registrarte'}
                </p>
              </div>
            </div>
            
            <div className={`px-2.5 py-1 rounded-xl text-[11px] font-bold shrink-0 flex items-center gap-1 border ${
              currentUser 
                ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-400' 
                : isGuestMode
                ? 'bg-amber-500/10 border-amber-500/30 text-amber-400'
                : 'bg-red-600 text-white border-red-500 shadow-sm'
            }`}>
              {currentUser ? <span>Mi Cuenta</span> : isGuestMode ? <span>Invitado</span> : <span>Ingresar</span>}
              <ChevronRight className="w-3.5 h-3.5" />
            </div>
          </div>

          {/* Rejilla de Módulos (Amplia, visible al 100% sin cortes) */}
          <div className="flex-1 overflow-y-auto custom-scrollbar pr-0.5 py-1">
            <div className="grid grid-cols-3 gap-2.5 sm:gap-3">
              {/* Posición 1: Botón Directo Mi Cuenta / Perfil de Usuario */}
              <button
                onClick={() => {
                  hapticTap();
                  setIsAuthModalOpen(true);
                  setIsOpen(false);
                }}
                className={`flex flex-col items-center justify-center p-3.5 sm:p-4 rounded-2xl transition-all active:scale-95 text-center bg-gradient-to-b from-slate-800 to-slate-800/80 hover:bg-slate-800 text-slate-200 border shadow-xs relative overflow-hidden group ${
                  isGuestMode ? 'border-amber-500/40' : 'border-red-500/40'
                }`}
              >
                {currentUser && (
                  <span className="absolute top-2 right-2 w-2 h-2 rounded-full bg-emerald-500 animate-pulse ring-2 ring-emerald-500/20"></span>
                )}
                {isGuestMode && (
                  <span className="absolute top-2 right-2 w-2 h-2 rounded-full bg-amber-400 ring-2 ring-amber-400/20"></span>
                )}
                <div className={`w-7 h-7 rounded-xl border flex items-center justify-center mb-1 shrink-0 group-hover:scale-110 transition-transform ${
                  isGuestMode 
                    ? 'bg-amber-500/20 border-amber-500/40 text-amber-400'
                    : 'bg-red-600/20 border-red-500/40 text-red-400'
                }`}>
                  <User className="w-4 h-4" />
                </div>
                <span className="text-xs font-bold tracking-tight truncate w-full block text-white">
                  Mi Cuenta
                </span>
                <span className="text-[9px] text-slate-400 mt-0.5 truncate w-full block">
                  {currentUser ? 'Perfil' : isGuestMode ? 'Invitado' : 'Ingresar'}
                </span>
              </button>

              {/* Botón Ver como Atleta / Volver a Admin (para Admin/Coach en móvil) */}
              {canUseAthletePreview && athletes?.length > 0 && (
                <button
                  onClick={() => {
                    hapticTap();
                    if (isViewingAsAthlete) {
                      exitAthletePreview();
                    } else {
                      enterAthletePreview(athletes[0]?.id);
                    }
                    setIsOpen(false);
                  }}
                  className={`flex flex-col items-center justify-center p-3.5 sm:p-4 rounded-2xl transition-all active:scale-95 text-center border shadow-xs relative overflow-hidden group ${
                    isViewingAsAthlete
                      ? 'bg-amber-500 text-slate-950 font-black border-amber-400 shadow-lg'
                      : 'bg-gradient-to-b from-sky-950/40 to-slate-900 border-sky-500/40 text-sky-300'
                  }`}
                >
                  <div className={`w-7 h-7 rounded-xl flex items-center justify-center mb-1 shrink-0 ${
                    isViewingAsAthlete ? 'bg-slate-950/20 text-slate-950' : 'bg-sky-500/20 text-sky-300'
                  }`}>
                    {isViewingAsAthlete ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </div>
                  <span className={`text-xs font-bold tracking-tight truncate w-full block ${isViewingAsAthlete ? 'text-slate-950' : 'text-white'}`}>
                    {isViewingAsAthlete ? 'Salir Vista' : 'Ver Atleta'}
                  </span>
                  <span className={`text-[9px] mt-0.5 truncate w-full block ${isViewingAsAthlete ? 'text-slate-900' : 'text-slate-400'}`}>
                    {isViewingAsAthlete ? 'Modo Admin' : 'Simular'}
                  </span>
                </button>
              )}

              {/* Botón Admin Suite (Super Admin y Admins de Comunidad) */}
              {canAccessAdminSuite && (
                <button
                  onClick={() => {
                    hapticTap();
                    setCurrentPanel('admin');
                    setIsOpen(false);
                  }}
                  className={`flex flex-col items-center justify-center p-3.5 sm:p-4 rounded-2xl transition-all active:scale-95 text-center border shadow-xs relative overflow-hidden group ${
                    currentPanel === 'admin'
                      ? 'bg-amber-500 text-slate-950 font-black border-amber-400 shadow-lg'
                      : 'bg-gradient-to-b from-amber-950/40 to-slate-900 border-amber-500/40 text-amber-300'
                  }`}
                >
                  <div className={`w-7 h-7 rounded-xl flex items-center justify-center mb-1 shrink-0 ${
                    currentPanel === 'admin' ? 'bg-slate-950 text-amber-400' : 'bg-amber-500/20 text-amber-400'
                  }`}>
                    <Crown className="w-4 h-4 fill-current" />
                  </div>
                  <span className="text-xs font-bold tracking-tight truncate w-full block">
                    Admin Suite
                  </span>
                  <span className={`text-[9px] mt-0.5 truncate w-full block font-bold ${
                    currentPanel === 'admin' ? 'text-slate-900/80' : 'text-amber-400/80'
                  }`}>
                    {isSuperAdmin ? 'Super Admin' : 'Admin'}
                  </span>
                </button>
              )}

              {navItems.map((item) => {
                const Icon = item.icon;
                const isActive = currentPanel === item.id;
                return (
                  <button
                    key={item.id}
                    onClick={() => {
                      hapticTap();
                      setCurrentPanel(item.id);
                      setIsOpen(false);
                    }}
                    className={`flex flex-col items-center justify-center p-3.5 sm:p-4 rounded-2xl transition-all active:scale-95 text-center ${
                      isActive
                        ? 'bg-red-600 text-white font-extrabold shadow-lg shadow-red-950/60 ring-2 ring-red-400/40'
                        : 'bg-slate-800/85 hover:bg-slate-800 text-slate-200 border border-slate-700/60 shadow-xs'
                    }`}
                  >
                    <Icon className={`w-6 h-6 mb-1.5 shrink-0 ${isActive ? 'text-white' : 'text-slate-400'}`} />
                    <span className="text-xs font-bold tracking-tight truncate w-full block">
                      {item.name}
                    </span>
                  </button>
                );
              })}

              {/* Accesos directos para completar la grilla simétrica de 3 columnas sin huecos ni duplicados */}
              {(() => {
                const topCount =
                  1 +
                  (canUseAthletePreview && athletes?.length > 0 ? 1 : 0) +
                  (canAccessAdminSuite ? 1 : 0);
                const remainder = (topCount + navItems.length) % 3;
                const needed = remainder === 0 ? 3 : (remainder === 1 ? 2 : 4);
                const quickTiles = [
                  {
                    id: 'quick_video_vbt',
                    label: 'Video VBT',
                    sub: 'Cámara / Salto',
                    icon: Camera,
                    colorClass: 'bg-sky-500/15 hover:bg-sky-500/25 text-sky-300 border-sky-500/40',
                    iconClass: 'text-sky-400',
                    onClick: () => {
                      hapticTap();
                      try { sessionStorage.setItem('mp_power_initial_tab', 'camera'); } catch {}
                      setCurrentPanel('power');
                      setIsOpen(false);
                    }
                  },
                  {
                    id: 'quick_jump_profile',
                    label: 'Perfil Saltos',
                    sub: 'CMJ / SJ / RSI',
                    icon: ArrowUpRight,
                    colorClass: 'bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-300 border-emerald-500/40',
                    iconClass: 'text-emerald-400',
                    onClick: () => {
                      hapticTap();
                      try { sessionStorage.setItem('mp_power_initial_tab', 'jumps'); } catch {}
                      setCurrentPanel('power');
                      setIsOpen(false);
                    }
                  },
                  {
                    id: 'quick_plates_calc',
                    label: 'Discos / %1RM',
                    sub: 'Calculadora',
                    icon: Calculator,
                    colorClass: 'bg-amber-500/15 hover:bg-amber-500/25 text-amber-300 border-amber-500/40',
                    iconClass: 'text-amber-400',
                    onClick: () => {
                      hapticTap();
                      setCurrentPanel('utilities');
                      setIsOpen(false);
                    }
                  },
                  {
                    id: 'quick_share_app',
                    label: 'Compartir',
                    sub: 'APK + Web',
                    icon: Share2,
                    colorClass: 'bg-purple-500/15 hover:bg-purple-500/25 text-purple-300 border-purple-500/40',
                    iconClass: 'text-purple-400',
                    onClick: handleShareApp
                  }
                ].slice(0, needed);

                return quickTiles.map((qt) => {
                  const QIcon = qt.icon;
                  return (
                    <button
                      key={qt.id}
                      type="button"
                      onClick={qt.onClick}
                      className={`flex flex-col items-center justify-center p-3.5 sm:p-4 rounded-2xl transition-all active:scale-95 text-center border shadow-xs ${qt.colorClass}`}
                    >
                      <QIcon className={`w-6 h-6 mb-1 shrink-0 ${qt.iconClass}`} />
                      <span className="text-xs font-bold tracking-tight truncate w-full block text-white">
                        {qt.label}
                      </span>
                      <span className="text-[9px] text-slate-400 mt-0.5 truncate w-full block">
                        {qt.sub}
                      </span>
                    </button>
                  );
                });
              })()}
            </div>

            {/* Acceso directo a Compartir App (Móvil Nativo y Web) + Descargar APK (Web) */}
            <div className="mt-3 grid grid-cols-1 gap-2">
              <button
                type="button"
                onClick={handleShareApp}
                className="w-full p-3.5 rounded-2xl bg-gradient-to-r from-sky-950/70 to-slate-900 border border-sky-500/40 flex items-center justify-between gap-3 shadow-md active:scale-98 transition-all"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-9 h-9 rounded-xl bg-sky-500/20 border border-sky-500/40 text-sky-400 flex items-center justify-center shrink-0">
                    <Share2 className="w-5 h-5" />
                  </div>
                  <div className="min-w-0 text-left">
                    <p className="text-xs font-extrabold text-white truncate">
                      Compartir App con Atletas
                    </p>
                    <p className="text-[10px] text-sky-300/90 truncate">
                      Enviar enlace oficial (APK Android + Web)
                    </p>
                  </div>
                </div>
                <span className="px-3 py-1.5 rounded-xl bg-sky-600 text-white text-[11px] font-black flex items-center gap-1 shrink-0">
                  <Share2 className="w-3.5 h-3.5" />
                  <span>Enviar</span>
                </span>
              </button>

              {!isNative && isIOS && !isStandalone && (
                <button
                  type="button"
                  onClick={() => {
                    hapticTap();
                    setIsOpen(false);
                    setIsIOSGuideOpen(true);
                  }}
                  className="w-full p-3.5 rounded-2xl bg-gradient-to-r from-sky-950/70 to-slate-900 border border-sky-500/40 flex items-center justify-between gap-3 shadow-md active:scale-98 transition-all cursor-pointer"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-9 h-9 rounded-xl bg-sky-500/20 border border-sky-500/40 text-sky-400 flex items-center justify-center shrink-0">
                      <Smartphone className="w-5 h-5" />
                    </div>
                    <div className="min-w-0 text-left">
                      <p className="text-xs font-extrabold text-white truncate">
                        Instalar App en iPhone
                      </p>
                      <p className="text-[10px] text-sky-300/90 truncate">
                        Agregar a pantalla de inicio (Safari)
                      </p>
                    </div>
                  </div>
                  <span className="px-3 py-1.5 rounded-xl bg-sky-600 text-white text-[11px] font-black flex items-center gap-1 shrink-0">
                    <Download className="w-3.5 h-3.5" />
                    <span>Ver</span>
                  </span>
                </button>
              )}

              {!isNative && !isIOS && (
                <button
                  type="button"
                  onClick={() => {
                    hapticTap();
                    triggerLatestApkDownload();
                  }}
                  className="w-full p-3.5 rounded-2xl bg-gradient-to-r from-emerald-950/70 to-slate-900 border border-emerald-500/40 flex items-center justify-between gap-3 shadow-md active:scale-98 transition-all cursor-pointer"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-9 h-9 rounded-xl bg-emerald-500/20 border border-emerald-500/40 text-emerald-400 flex items-center justify-center shrink-0">
                      <Smartphone className="w-5 h-5" />
                    </div>
                    <div className="min-w-0 text-left">
                      <p className="text-xs font-extrabold text-white truncate">
                        Descargar App Android (.apk)
                      </p>
                      <p className="text-[10px] text-emerald-300/90 truncate">
                        Instalar última versión en tu teléfono
                      </p>
                    </div>
                  </div>
                  <span className="px-3 py-1.5 rounded-xl bg-emerald-600 text-white text-[11px] font-black flex items-center gap-1 shrink-0">
                    <Download className="w-3.5 h-3.5" />
                    <span>Bajar</span>
                  </span>
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Main Bar Inferior Fija */}
      <nav 
        className="relative z-40 grid grid-cols-5 gap-1 p-1 bg-slate-900 border-t border-slate-800 shadow-xl"
        style={{ paddingBottom: 'max(0.35rem, env(safe-area-inset-bottom, 0px))' }}
      >
        {mainButtons.map((btn) => {
          const Icon = btn.icon;
          const isActive = currentPanel === btn.id;
          return (
            <button
              key={btn.id}
              onClick={() => {
                hapticTap();
                setCurrentPanel(btn.id);
                setIsOpen(false);
              }}
              className={`flex flex-col items-center justify-center py-1.5 rounded-lg text-[10px] font-medium transition-colors ${
                isActive ? 'text-red-500 font-bold' : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              <Icon className="w-5 h-5" />
              <span className="mt-0.5">{btn.name}</span>
            </button>
          );
        })}
        <button
          onClick={() => setIsOpen(!isOpen)}
          className={`flex flex-col items-center justify-center py-1.5 rounded-lg text-[10px] font-medium transition-colors ${
            isOpen ? 'text-red-500 font-bold' : 'text-slate-400 hover:text-slate-200'
          }`}
        >
          {isOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          <span className="mt-0.5">Más</span>
        </button>
      </nav>
      <IOSInstallGuideModal isOpen={isIOSGuideOpen} onClose={() => setIsIOSGuideOpen(false)} />
    </div>
  );
};
