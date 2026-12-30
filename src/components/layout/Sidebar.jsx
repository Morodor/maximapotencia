import React from 'react';
import { Capacitor } from '@capacitor/core';
import { useApp } from '../../context/AppContext';
import { DEFAULT_APK_URL, triggerLatestApkDownload } from '../../utils/updateManager';
import { UserAvatar } from '../common/UserAvatar';
import { 
  LayoutDashboard, 
  Users, 
  Dumbbell, 
  TrendingUp, 
  Zap, 
  CalendarPlus, 
  BarChart2, 
  History, 
  Wrench, 
  Trophy, 
  Youtube, 
  HelpCircle, 
  Settings,
  User,
  Crown,
  Smartphone,
  Download
} from 'lucide-react';

export const navItems = [
  { id: 'dashboard', name: 'Dashboard', icon: LayoutDashboard, subtitle: 'Resumen del rendimiento de tu equipo.' },
  { id: 'athletes', name: 'Atletas', icon: Users, subtitle: 'Gestiona y sigue el progreso de tus atletas.' },
  { id: 'exercises', name: 'Ejercicios', icon: Dumbbell, subtitle: 'Gestiona tu biblioteca de ejercicios.' },
  { id: '1rm', name: '1RM', icon: TrendingUp, subtitle: 'Calcula y registra tus récords de 1RM.' },
  { id: 'power', name: 'Potencia/VBT', icon: Zap, subtitle: 'Monitoriza las métricas de potencia, saltos y velocidad (VBT).' },
  { id: 'sessions', name: 'Sesiones', icon: CalendarPlus, subtitle: 'Registra y planifica sesiones de entrenamiento.' },
  { id: 'analysis', name: 'Análisis', icon: BarChart2, subtitle: 'Visualiza perfiles de rendimiento y VBT.' },
  { id: 'history', name: 'Historial', icon: History, subtitle: 'Explora el historial completo de datos.' },
  { id: 'utilities', name: 'Utilidades', icon: Wrench, subtitle: 'Herramientas y calculadoras de gimnasio.' },
  { id: 'achievements', name: 'Logros', icon: Trophy, subtitle: 'Visualiza hitos y récords alcanzados.' },
  { id: 'guide', name: 'Guía & Ciencia', icon: HelpCircle, subtitle: 'Manual de uso, fórmulas y respaldo científico.' },
  { id: 'settings', name: 'Ajustes', icon: Settings, subtitle: 'Configuración y copias de seguridad.' }
];

export const Sidebar = () => {
  const { currentPanel, setCurrentPanel, currentUser, currentUserProfile, currentCoach, setIsAuthModalOpen, isGuestMode, currentAppVersion, isSuperAdmin, canAccessAdminSuite, appUpdateInfo } = useApp();
  const isNative = Capacitor.isNativePlatform();
  const apkDownloadUrl = appUpdateInfo?.downloadUrl || appUpdateInfo?.apkUrl || DEFAULT_APK_URL;

  return (
    <aside className="no-print w-60 bg-slate-900 border-r border-slate-800/90 flex-shrink-0 hidden lg:flex flex-col">
      <div className="flex-1 flex flex-col w-full overflow-hidden">
        {/* Identidad de Marca: Disco Olímpico Rojo + Letras Blancas */}
        <div className="px-3.5 py-3.5 border-b border-slate-800/90 shrink-0 bg-slate-950/50">
          <div className="flex items-center gap-2.5">
            <div className="relative shrink-0">
              <img
                src="/icon-512.png"
                alt="Máxima Potencia"
                className="w-10 h-10 rounded-full object-cover shadow-md shadow-red-950/60 ring-2 ring-red-600/80"
              />
            </div>
            <div className="min-w-0 flex-1">
              <h1 className="text-[18px] font-extrabold text-white tracking-wide leading-tight whitespace-nowrap">
                MÁXIMA POTENCIA
              </h1>
              <div className="flex items-center gap-1.5 mt-0.5">
                <span className="w-1.5 h-1.5 rounded-full bg-red-600 shrink-0" />
                <span className="text-[10px] font-mono tracking-normal text-slate-400 font-semibold whitespace-nowrap">
                  v{currentAppVersion || '3.0.0'} · Pro Lab
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* Acceso Rápido a Cuenta / Perfil */}
        <div className="px-3 py-2.5 border-b border-slate-800/80 shrink-0">
          <button
            onClick={() => setIsAuthModalOpen(true)}
            className="w-full flex items-center justify-between p-2 rounded-lg bg-slate-950/70 hover:bg-slate-800/80 border border-slate-800 hover:border-slate-700 transition-all text-left group"
          >
            <div className="flex items-center gap-2 min-w-0 flex-1">
              {currentUser ? (
                <UserAvatar
                  profile={currentUserProfile || currentCoach}
                  name={currentUserProfile?.displayName || currentUser.displayName}
                  email={currentUser.email}
                  color={currentUserProfile?.color || currentCoach?.color}
                  size="xs"
                  showCrown={isSuperAdmin}
                />
              ) : (
                <div className={`w-7 h-7 rounded-lg flex items-center justify-center font-bold text-xs shrink-0 ${
                  isGuestMode
                    ? 'bg-amber-500/20 text-amber-400 border border-amber-500/30'
                    : 'bg-red-600/20 text-red-400 border border-red-500/30'
                }`}>
                  <User className="w-3.5 h-3.5" />
                </div>
              )}
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-1 min-w-0">
                  <span className="text-xs font-bold text-white truncate group-hover:text-red-400 transition-colors">
                    {currentUser 
                      ? (currentUserProfile?.nickname
                          ? `@${currentUserProfile.nickname}`
                          : (currentUserProfile?.displayName || currentUser.displayName || currentUser.email?.split('@')[0]))
                      : isGuestMode
                      ? 'Modo Invitado'
                      : 'Iniciar Sesión'}
                  </span>
                  {isSuperAdmin && (
                    <span className="text-[8px] bg-amber-500/20 text-amber-300 border border-amber-500/40 px-1 py-0.2 rounded font-black tracking-wide shrink-0">
                      ADMIN
                    </span>
                  )}
                </div>
                <p className="text-[10px] text-slate-400 truncate leading-tight">
                  {isSuperAdmin ? 'Super Admin • Control Total' : currentUser ? (currentUserProfile?.specialty || currentUser.email) : isGuestMode ? 'Solo LocalStorage' : 'Cuenta & Acceso'}
                </p>
              </div>
            </div>
            {currentUser && (
              <span className={`w-2 h-2 rounded-full shrink-0 ml-1 ${isSuperAdmin ? 'bg-amber-400' : 'bg-emerald-500'}`}></span>
            )}
            {isGuestMode && !currentUser && (
              <span className="w-2 h-2 rounded-full bg-amber-400 shrink-0 ml-1"></span>
            )}
          </button>
        </div>

        {/* Navigation list */}
        <nav className="flex-1 min-h-0 flex flex-col gap-1 p-1.5 overflow-y-auto custom-scrollbar">
          {canAccessAdminSuite && (
            <button
              onClick={() => setCurrentPanel('admin')}
              className={`w-full flex-1 min-h-[30px] flex items-center justify-between px-3 py-1 rounded-xl font-bold text-xs transition-all duration-150 border ${
                currentPanel === 'admin'
                  ? 'bg-amber-500 text-slate-950 border-amber-400 shadow-md shadow-amber-950/40'
                  : 'bg-amber-950/20 text-amber-300 border-amber-500/30 hover:bg-amber-950/40 hover:border-amber-500/50'
              }`}
            >
              <div className="flex items-center gap-2.5">
                <Crown className={`w-3.5 h-3.5 ${currentPanel === 'admin' ? 'text-slate-950 fill-slate-950' : 'text-amber-400'}`} />
                <span>Admin Suite</span>
              </div>
              <span className={`text-[9px] uppercase px-1.5 py-0.2 rounded font-black tracking-wider ${
                currentPanel === 'admin' ? 'bg-slate-950 text-amber-300' : 'bg-amber-500/20 text-amber-300'
              }`}>
                Suite
              </span>
            </button>
          )}

          {navItems.map((item) => {
            const Icon = item.icon;
            const isActive = currentPanel === item.id;
            return (
              <button
                key={item.id}
                onClick={() => setCurrentPanel(item.id)}
                className={`relative w-full flex-1 min-h-[32px] flex items-center gap-2.5 px-3 py-1.5 rounded-lg font-medium text-[13px] transition-all duration-150 ${
                  isActive
                    ? 'bg-red-600/15 text-white border border-red-600/35 font-bold'
                    : 'text-slate-400 hover:text-white hover:bg-slate-800/70 border border-transparent'
                }`}
              >
                {isActive && (
                  <span className="absolute left-0 top-1.5 bottom-1.5 w-1 rounded-r bg-red-600" />
                )}
                <Icon className={`w-4 h-4 shrink-0 ${isActive ? 'text-red-500' : 'text-slate-500'}`} />
                <span className="truncate">{item.name}</span>
              </button>
            );
          })}
        </nav>

        {/* Footer: Descarga APK (solo en Web) + YouTube */}
        <div className="p-1.5 border-t border-slate-700/50 shrink-0 space-y-1">
          {!isNative && (
            <button
              type="button"
              onClick={triggerLatestApkDownload}
              className="w-full flex items-center justify-between gap-2 px-3 py-2 rounded-xl text-xs font-bold bg-emerald-600/15 hover:bg-emerald-600/25 text-emerald-300 border border-emerald-500/30 transition-colors cursor-pointer"
              title="Descargar última versión oficial para Android"
            >
              <span className="flex items-center gap-2 min-w-0">
                <Smartphone className="w-4 h-4 text-emerald-400 shrink-0" />
                <span className="truncate">App Android (.apk)</span>
              </span>
              <Download className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
            </button>
          )}

          <a
            href="https://www.youtube.com/@M%C3%A1ximaPotencia3000"
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center gap-2 px-3 py-1.5 rounded-xl text-xs font-medium text-slate-400 hover:text-red-400 hover:bg-slate-700/40 transition-colors"
          >
            <Youtube className="w-4 h-4 text-red-500 shrink-0" />
            <span>Canal de YouTube</span>
          </a>
        </div>
      </div>
    </aside>
  );
};
