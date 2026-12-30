import React, { useState, useEffect } from 'react';
import { Capacitor } from '@capacitor/core';
import { useApp } from '../../context/AppContext';
import { 
  Settings, 
  Download, 
  Upload, 
  Shield, 
  Save, 
  Database, 
  Crown, 
  Users, 
  KeyRound, 
  ShieldCheck, 
  Rocket, 
  RefreshCw, 
  Smartphone, 
  CheckCircle2, 
  ExternalLink, 
  ChevronDown, 
  ChevronUp,
  Sparkles,
  Palette,
  Check,
  Zap,
  Radio,
  SlidersHorizontal,
  Building2,
  Copy,
  User,
  LogIn,
  LogOut,
  HardDrive,
  Bell,
  BellOff
} from 'lucide-react';
import { CoachManagementModal } from '../coaches/CoachManagementModal';
import { GoogleIcon } from '../auth/AuthModal';
import { UserAvatar } from '../common/UserAvatar';
import { IOSInstallGuideModal, isIOSDevice, isPWAStandalone } from '../common/IOSInstallGuideModal';
import { DEFAULT_APK_URL, CURRENT_APP_VERSION, reloadWebApp, triggerLatestApkDownload } from '../../utils/updateManager';
import {
  isSystemNotificationsEnabled,
  setSystemNotificationsEnabled,
  checkSystemNotificationPermission,
  requestSystemNotificationPermission,
  sendSystemNotification
} from '../../utils/systemNotifications';
import { getSuiteConfig, saveSuiteConfig, checkSpeedTrackerInstalled, launchSpeedTracker } from '../../utils/suiteLauncher';
import { CUSTOM_THEME_PRESETS, suggestHarmonizedSurface } from '../../utils/customThemeEngine';

const SettingsAccordion = ({ title, subtitle, icon: Icon, iconColor = 'text-red-500', badge = null, isOpen, onToggle, children }) => (
  <div className="bg-slate-900 border border-slate-800 rounded-2xl shadow-xl overflow-hidden transition-all">
    <button
      type="button"
      onClick={onToggle}
      className="w-full px-5 py-4 sm:px-6 flex items-center justify-between gap-3 text-left hover:bg-slate-800/40 transition-colors"
    >
      <div className="flex items-center gap-3 min-w-0">
        <div className="w-9 h-9 rounded-xl bg-slate-950 border border-slate-800 flex items-center justify-center shrink-0">
          <Icon className={`w-4 h-4 ${iconColor}`} />
        </div>
        <div className="min-w-0">
          <div className="flex items-center gap-2 flex-wrap">
            <h3 className="text-sm sm:text-base font-extrabold text-white truncate">{title}</h3>
            {badge}
          </div>
          {subtitle && <p className="text-[11px] text-slate-400 truncate mt-0.5">{subtitle}</p>}
        </div>
      </div>
      <div className="p-1.5 rounded-lg bg-slate-950 border border-slate-800 text-slate-400 shrink-0">
        {isOpen ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
      </div>
    </button>
    {isOpen && (
      <div className="px-5 pb-6 pt-2 sm:px-6 lg:px-8 border-t border-slate-800/80 space-y-5 animate-in fade-in duration-150">
        {children}
      </div>
    )}
  </div>
);

export const SettingsView = () => {
  const { 
    athletes, 
    groups,
    rmRecords, 
    powerRecords, 
    sessions, 
    exercises, 
    coaches,
    currentCoach,
    isHeadCoach,
    updateCoach,
    showNotification,
    currentAppVersion,
    appUpdateInfo,
    hasUpdateAvailable,
    publishAppUpdate,
    checkForUpdatesManual,
    setIsUpdateModalOpen,
    downloadAndInstallUpdate,
    appTheme,
    changeTheme,
    availableThemes,
    customThemeConfig,
    customThemeDescriptor,
    updateCustomTheme,
    resetCustomTheme,
    activeGymId,
    switchGym,
    resetDefaultGym,
    createMyGym,
    registeredGyms = [],
    allowedGyms = [],
    currentUser,
    currentUserProfile,
    isSuperAdmin,
    canAccessAdminSuite,
    setCurrentPanel,
    setIsAuthModalOpen,
    logout,
    isGuestMode,
    toggleGuestMode,
    migrateGuestDataToCloud
  } = useApp();

  const [inputGymId, setInputGymId] = useState(activeGymId || '');
  const [showNewGymForm, setShowNewGymForm] = useState(false);
  const [showIOSGuide, setShowIOSGuide] = useState(false);
  const [sysNotifEnabled, setSysNotifEnabled] = useState(() => isSystemNotificationsEnabled());
  const [sysNotifGranted, setSysNotifGranted] = useState(false);

  useEffect(() => {
    checkSystemNotificationPermission().then(setSysNotifGranted).catch(() => {});
  }, []);
  const [newGymName, setNewGymName] = useState('');
  const [newGymDesc, setNewGymDesc] = useState('');

  // Control de módulos desplegables (Acordeón) para navegación compacta en móvil
  const [openSections, setOpenSections] = useState({
    account: true,
    coaches: false,
    profile: false,
    theme: false,
    updates: false,
    suite: false,
    gyms: false,
    backup: false
  });
  const toggleSection = (key) => setOpenSections(prev => ({ ...prev, [key]: !prev[key] }));

  useEffect(() => {
    setInputGymId(activeGymId || '');
  }, [activeGymId]);

  const [coachName, setCoachName] = useState('');
  const [coachTitle, setCoachTitle] = useState('');
  const [coachPin, setCoachPin] = useState('');
  const [isManageCoachesOpen, setIsManageCoachesOpen] = useState(false);

  // Estados para Publicación de Actualizaciones (Solo Head Coach)
  const [showPublisher, setShowPublisher] = useState(false);
  const [pubVersion, setPubVersion] = useState(CURRENT_APP_VERSION);
  const [pubUrl, setPubUrl] = useState(DEFAULT_APK_URL);
  const [pubNotes, setPubNotes] = useState('');
  const [pubMandatory, setPubMandatory] = useState(false);

  // Estados para Ecosistema Suite (VBT Lab)
  const [suiteConfig, setSuiteConfig] = useState(getSuiteConfig());
  const [themeCategoryFilter, setThemeCategoryFilter] = useState('all'); // 'all' | 'light' | 'tinted' | 'dark' | 'custom'
  const [hexDrafts, setHexDrafts] = useState({
    accentHex: customThemeConfig?.accentHex || '#e11d48',
    bgHex: customThemeConfig?.bgHex || '#0b1120',
    surfaceHex: customThemeConfig?.surfaceHex || '#131c31'
  });

  useEffect(() => {
    if (customThemeConfig) {
      setHexDrafts({
        accentHex: customThemeConfig.accentHex || '#e11d48',
        bgHex: customThemeConfig.bgHex || '#0b1120',
        surfaceHex: customThemeConfig.surfaceHex || '#131c31'
      });
    }
  }, [customThemeConfig?.accentHex, customThemeConfig?.bgHex, customThemeConfig?.surfaceHex]);
  const [suitePackage, setSuitePackage] = useState('');
  const [suiteScheme, setSuiteScheme] = useState('');
  const [suiteWebUrl, setSuiteWebUrl] = useState('');
  const [suiteSavedMsg, setSuiteSavedMsg] = useState(false);
  const [suiteTestingMsg, setSuiteTestingMsg] = useState(null);

  useEffect(() => {
    if (currentCoach) {
      setCoachName(currentCoach.name || '');
      setCoachTitle(currentCoach.title || '');
      setCoachPin(currentCoach.pin || '');
    }
  }, [currentCoach]);

  useEffect(() => {
    if (appUpdateInfo) {
      setPubVersion(appUpdateInfo.latestVersion || CURRENT_APP_VERSION);
      setPubUrl(appUpdateInfo.downloadUrl || DEFAULT_APK_URL);
      setPubNotes(appUpdateInfo.releaseNotes || '');
      setPubMandatory(Boolean(appUpdateInfo.mandatory));
    }
  }, [appUpdateInfo]);

  useEffect(() => {
    const cfg = getSuiteConfig();
    setSuiteConfig(cfg);
    setSuitePackage(cfg.speedTracker?.packageName || 'com.vbtlab');
    setSuiteScheme(cfg.speedTracker?.scheme || 'vbtlab://');
    setSuiteWebUrl(cfg.speedTracker?.webUrl || 'https://vbtlab.web.app');
  }, []);

  const handleSaveSuiteConfig = (e) => {
    e.preventDefault();
    const updated = {
      ...suiteConfig,
      speedTracker: {
        ...suiteConfig.speedTracker,
        name: 'VBT Lab',
        packageName: suitePackage.trim() || 'com.vbtlab',
        scheme: suiteScheme.trim() || 'vbtlab://',
        webUrl: suiteWebUrl.trim() || 'https://vbtlab.web.app'
      }
    };
    saveSuiteConfig(updated);
    setSuiteConfig(updated);
    setSuiteSavedMsg(true);
    setTimeout(() => setSuiteSavedMsg(false), 3000);
  };

  const handleTestSpeedTracker = async () => {
    setSuiteTestingMsg({ loading: true, text: 'Probando enlace con VBT Lab...' });
    const res = await launchSpeedTracker({
      athleteName: currentCoach?.name || 'Coach Test',
      exercise: 'Sentadilla Test',
      load: 100
    });
    if (res.success) {
      setSuiteTestingMsg({ success: true, text: '¡VBT Lab iniciado correctamente!' });
    } else {
      setSuiteTestingMsg({ error: true, text: res.message || 'No se pudo abrir automáticamente. Verifica el ID o instalación.' });
    }
    setTimeout(() => setSuiteTestingMsg(null), 4000);
  };

  const handleSaveCurrentCoach = async () => {
    if (!currentCoach?.id) return;
    await updateCoach(currentCoach.id, {
      name: coachName,
      title: coachTitle,
      pin: coachPin
    });
  };

  const handlePublishUpdateSubmit = async (e) => {
    e.preventDefault();
    if (!pubVersion.trim()) return;
    await publishAppUpdate({
      latestVersion: pubVersion,
      downloadUrl: pubUrl,
      releaseNotes: pubNotes,
      mandatory: pubMandatory
    });
  };

  // Exportar backup completo
  const handleExportFullBackup = () => {
    const fullBackup = {
      version: '2.0.0',
      exportedAt: new Date().toISOString(),
      coaches,
      groups,
      athletes,
      rmRecords,
      powerRecords,
      sessions,
      exercises
    };

    const dataStr = "data:text/json;charset=utf-8," + encodeURIComponent(JSON.stringify(fullBackup, null, 2));
    const downloadAnchor = document.createElement('a');
    downloadAnchor.setAttribute("href", dataStr);
    downloadAnchor.setAttribute("download", `maxima_potencia_backup_total_${new Date().toISOString().split('T')[0]}.json`);
    document.body.appendChild(downloadAnchor);
    downloadAnchor.click();
    downloadAnchor.remove();
    showNotification('Copia de seguridad descargada.');
  };

  return (
    <div className="space-y-3.5 animate-in fade-in duration-150">
      {/* Sección 0: Cuenta de Usuario & Firebase Auth */}
      <SettingsAccordion
        title="Cuenta & Sesión de Usuario"
        subtitle={currentUser ? (currentUser.email || 'Sincronizado en la nube') : (isGuestMode ? 'Modo Invitado local' : 'Inicia sesión para respaldar en la nube')}
        icon={User}
        iconColor="text-red-500"
        isOpen={openSections.account}
        onToggle={() => toggleSection('account')}
      >
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-800">
          <div>
            <p className="text-xs text-slate-400">
              Inicia sesión con tu correo electrónico para sincronizar y respaldar tu identidad en la nube de Firebase.
            </p>
          </div>

          {currentUser ? (
            <div className="flex items-center gap-2">
              <button
                onClick={() => setIsAuthModalOpen(true)}
                className="px-3.5 py-2 bg-slate-800 hover:bg-slate-700 text-white rounded-xl text-xs font-bold transition-all border border-slate-700 active:scale-95"
              >
                Ver Mi Perfil
              </button>
              <button
                onClick={logout}
                className="flex items-center gap-1.5 px-3.5 py-2 bg-red-600/20 hover:bg-red-600/30 text-red-400 border border-red-500/30 rounded-xl text-xs font-bold transition-all active:scale-95"
              >
                <LogOut className="w-3.5 h-3.5" />
                <span>Cerrar Sesión</span>
              </button>
            </div>
          ) : (
            <button
              onClick={() => setIsAuthModalOpen(true)}
              className="flex items-center gap-2 px-4 py-2 bg-red-600 hover:bg-red-700 text-white rounded-xl text-xs font-bold shadow-lg shadow-red-950/40 transition-all active:scale-95 shrink-0"
            >
              <LogIn className="w-4 h-4" />
              <span>Iniciar Sesión / Registrarse</span>
            </button>
          )}
        </div>

        {currentUser ? (
          <div className="space-y-3">
            <div className="bg-emerald-950/20 border border-emerald-500/30 rounded-xl p-4 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-10 h-10 rounded-xl bg-emerald-500/20 border border-emerald-500/40 flex items-center justify-center text-emerald-400 font-bold text-base shrink-0">
                  {currentUser.email ? currentUser.email[0].toUpperCase() : 'U'}
                </div>
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-sm font-bold text-white">{currentUser.displayName || 'Usuario de Máxima Potencia'}</span>
                    <span className="inline-flex items-center justify-center text-center whitespace-nowrap shrink-0 text-[10px] bg-emerald-500/20 text-emerald-300 font-bold px-2.5 py-0.5 rounded-full border border-emerald-500/30">
                      Sincronizado en la Nube
                    </span>
                  </div>
                  <p className="text-xs text-slate-400 font-mono mt-0.5 break-all">{currentUser.email}</p>
                  <p className="text-[10px] text-slate-500 font-mono mt-0.5 break-all">UID: {currentUser.uid}</p>
                </div>
              </div>
              <div className="text-left sm:text-right text-[11px] text-slate-400">
                <span className="block text-[10px] uppercase font-bold text-slate-500 tracking-wider">Método de Acceso</span>
                <span className="font-semibold text-slate-300 inline-flex items-center gap-1.5 mt-0.5">
                  {currentUser.providerData?.[0]?.providerId === 'google.com' ? (
                    <>
                      <GoogleIcon className="w-3.5 h-3.5" />
                      <span>Google Account</span>
                    </>
                  ) : (
                    <span>Email & Contraseña</span>
                  )}
                </span>
              </div>
            </div>

            <button
              type="button"
              onClick={migrateGuestDataToCloud}
              className="flex items-center gap-2 px-3.5 py-2 rounded-xl bg-emerald-600/15 hover:bg-emerald-600/25 border border-emerald-500/30 text-emerald-300 text-xs font-bold transition-all active:scale-95"
            >
              <Database className="w-4 h-4 text-emerald-400" />
              <span>Sincronizar mis registros locales de invitado con la base central</span>
            </button>
          </div>
        ) : isGuestMode ? (
          <div className="bg-amber-950/20 border border-amber-500/30 rounded-xl p-4 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-amber-500/20 border border-amber-500/40 flex items-center justify-center text-amber-400 shrink-0">
                <HardDrive className="w-5 h-5" />
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <span className="text-sm font-bold text-white">Modo Invitado Activo</span>
                  <span className="text-[10px] bg-amber-500/20 text-amber-300 font-bold px-2 py-0.5 rounded-full border border-amber-500/30">
                    Solo LocalStorage
                  </span>
                </div>
                <p className="text-xs text-slate-400 mt-0.5">
                  Tus atletas, 1RM y sesiones se guardan solo en la memoria de este teléfono y NO se actualizan en la nube.
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <button
                onClick={toggleGuestMode}
                className="text-xs font-bold px-3 py-1.5 bg-slate-800 hover:bg-slate-700 text-slate-300 border border-slate-700 rounded-xl transition-all"
              >
                Desactivar Invitado
              </button>
              <button
                onClick={() => setIsAuthModalOpen(true)}
                className="text-xs font-bold text-amber-400 hover:text-amber-300 underline"
              >
                Iniciar Sesión
              </button>
            </div>
          </div>
        ) : (
          <div className="bg-slate-800/40 border border-slate-700/60 rounded-xl p-4 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-slate-700/60 border border-slate-600 flex items-center justify-center text-slate-400 shrink-0">
                <Shield className="w-5 h-5" />
              </div>
              <div>
                <p className="text-sm font-semibold text-white">Modo Solo Lectura (Sin Sesión Iniciada)</p>
                <p className="text-xs text-slate-400">Por seguridad, para registrar atletas o sesiones debes iniciar sesión o activar el Modo Invitado.</p>
              </div>
            </div>
            <div className="flex items-center gap-3">
              <button
                onClick={toggleGuestMode}
                className="text-xs font-bold px-3.5 py-2 bg-amber-600/20 hover:bg-amber-600/30 text-amber-300 border border-amber-500/30 rounded-xl transition-all active:scale-95"
              >
                Activar Modo Invitado
              </button>
              <button
                onClick={() => setIsAuthModalOpen(true)}
                className="text-xs font-bold text-red-400 hover:text-red-300 underline"
              >
                Iniciar Sesión
              </button>
            </div>
          </div>
        )}
      </SettingsAccordion>

      {/* Tarjeta Exclusiva de Acceso a Admin Suite */}
      {canAccessAdminSuite && (
        <div className="bg-gradient-to-r from-amber-950/40 via-slate-900 to-slate-900 border border-amber-500/40 rounded-2xl p-6 shadow-xl flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 animate-in fade-in">
          <div className="flex items-center gap-3.5 min-w-0">
            <div className="w-12 h-12 rounded-2xl bg-amber-500/20 border border-amber-500/40 text-amber-400 flex items-center justify-center font-black shadow-md shrink-0">
              <Crown className="w-6 h-6 fill-amber-400" />
            </div>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center justify-center text-center whitespace-nowrap shrink-0 text-[10px] uppercase font-black tracking-wider bg-amber-500/20 text-amber-300 border border-amber-500/40 px-2.5 py-0.5 rounded-full">
                  Exclusivo Super Admin
                </span>
                <span className="text-xs font-mono text-slate-400 font-bold truncate">{currentUser?.email}</span>
              </div>
              <h4 className="text-base font-bold text-white mt-0.5">Consola Central de Super Administrador</h4>
              <p className="text-xs text-slate-400 mt-0.5">
                Control total de usuarios, roles, publicaciones OTA y comunicados comunitarios del gimnasio.
              </p>
            </div>
          </div>

          <button
            onClick={() => setCurrentPanel('admin')}
            className="w-full sm:w-auto flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-black text-xs shadow-lg shadow-amber-950/40 transition-all active:scale-95 shrink-0"
          >
            <Crown className="w-4 h-4 fill-slate-950" />
            <span>Abrir Admin Suite</span>
          </button>
        </div>
      )}

      {/* Sección 1: Equipo de Entrenadores y Jerarquía (Solo Head Coach / Admin) */}
      {(isHeadCoach || canAccessAdminSuite) && (
      <SettingsAccordion
        title="Jerarquía & Equipo de Entrenadores"
        subtitle={`${coaches.length} entrenadores · ${groups.length} cuadrillas en sede activa`}
        icon={Crown}
        iconColor="text-amber-400"
        isOpen={openSections.coaches}
        onToggle={() => toggleSection('coaches')}
      >
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-800">
          <div>
            <p className="text-xs text-slate-400">
              Administra los rangos entre Head Coach y entrenadores encargados de cada cuadrilla.
            </p>
          </div>

          {isHeadCoach && (
            <button
              onClick={() => setIsManageCoachesOpen(true)}
              className="flex items-center gap-2 px-4 py-2 bg-red-600 hover:bg-red-700 text-white rounded-xl text-xs font-bold shadow-lg shadow-red-950/40 transition-all active:scale-95 shrink-0"
            >
              <Users className="w-4 h-4" />
              <span>Gestionar Coaches ({coaches.length})</span>
            </button>
          )}
        </div>

        {/* Resumen del equipo */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-1">
          <div className="bg-slate-800/60 p-4 rounded-xl border border-slate-700/60">
            <span className="text-[10px] uppercase font-bold text-slate-400 tracking-wider block">Tu Rol Actual</span>
            <p className="text-base font-bold text-white mt-1 flex items-center gap-1.5">
              {isHeadCoach ? (
                <>
                  <Crown className="w-4 h-4 text-amber-400" />
                  <span>Head Coach (Super Admin)</span>
                </>
              ) : (
                <>
                  <ShieldCheck className="w-4 h-4 text-blue-400" />
                  <span>Coach de Cuadrilla</span>
                </>
              )}
            </p>
            <p className="text-[11px] text-slate-500 mt-1">
              {isHeadCoach ? 'Control de todo el gimnasio' : `${currentCoach?.assignedGroupIds?.length || 0} cuadrillas asignadas`}
            </p>
          </div>

          <div className="bg-slate-800/60 p-4 rounded-xl border border-slate-700/60">
            <span className="text-[10px] uppercase font-bold text-slate-400 tracking-wider block">Entrenadores Registrados</span>
            <p className="text-2xl font-black text-white mt-1 font-mono">{coaches.length}</p>
            <p className="text-[11px] text-slate-500 mt-1">
              {coaches.filter(c => c.role === 'head_coach').length} Head Coach • {coaches.filter(c => c.role === 'coach').length} de Grupo
            </p>
          </div>

          <div className="bg-slate-800/60 p-4 rounded-xl border border-slate-700/60">
            <span className="text-[10px] uppercase font-bold text-slate-400 tracking-wider block">Grupos / Cuadrillas</span>
            <p className="text-2xl font-black text-white mt-1 font-mono">{groups.length}</p>
            <p className="text-[11px] text-slate-500 mt-1">
              {athletes.length} Atletas asignables
            </p>
          </div>
        </div>
      </SettingsAccordion>
      )}

      {/* Sección 2: Suite de Perfil de Usuario */}
      <SettingsAccordion
        title="Identidad & Perfil Deportivo"
        subtitle={currentUserProfile?.displayName || currentCoach?.name || 'Personaliza tu avatar, apodo y especialidad'}
        icon={ShieldCheck}
        iconColor="text-emerald-400"
        isOpen={openSections.profile}
        onToggle={() => toggleSection('profile')}
      >
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-4 min-w-0">
            <UserAvatar
              profile={currentUserProfile || currentCoach}
              name={currentUserProfile?.displayName || currentCoach?.name}
              email={currentUser?.email}
              color={currentUserProfile?.color || currentCoach?.color}
              size="lg"
              showCrown={isSuperAdmin || isHeadCoach}
            />
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <h3 className="text-lg sm:text-xl font-bold text-white truncate">
                  {currentUserProfile?.displayName || currentCoach?.name || 'Mi Perfil'}
                </h3>
                {(currentUserProfile?.nickname || currentCoach?.nickname) && (
                  <span className="text-xs font-mono font-bold px-2 py-0.5 rounded-full bg-slate-800 border border-slate-700 text-amber-300">
                    @{currentUserProfile?.nickname || currentCoach?.nickname}
                  </span>
                )}
              </div>
              <p className="text-xs text-slate-400 truncate mt-0.5">
                {currentUserProfile?.title || currentCoach?.title || 'Entrenador'}
                {(currentUserProfile?.specialty || currentCoach?.specialty)
                  ? ` • ${currentUserProfile?.specialty || currentCoach?.specialty}`
                  : ''}
                {(currentUserProfile?.certification || currentCoach?.certification)
                  ? ` • ${currentUserProfile?.certification || currentCoach?.certification}`
                  : ''}
              </p>
              {(currentUserProfile?.bio || currentCoach?.bio) && (
                <p className="text-xs text-slate-500 italic mt-1 line-clamp-1">
                  “{currentUserProfile?.bio || currentCoach?.bio}”
                </p>
              )}
            </div>
          </div>

          {currentUser && (
            <button
              type="button"
              onClick={() => setIsAuthModalOpen(true)}
              className="flex items-center justify-center gap-2 bg-red-600 hover:bg-red-500 text-white font-bold text-xs px-5 py-2.5 rounded-xl shadow-lg shadow-red-950/40 transition-all active:scale-95 shrink-0"
            >
              <Sparkles className="w-4 h-4" />
              <span>Abrir Suite de Perfil</span>
            </button>
          )}
        </div>

        {!currentUser && (
          <div className="space-y-4 pt-2 border-t border-slate-800">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1.5 uppercase">
                  Nombre
                </label>
                <input
                  type="text"
                  value={coachName}
                  onChange={e => setCoachName(e.target.value)}
                  className="w-full bg-slate-800 border border-slate-700 rounded-xl px-3.5 py-2.5 text-white text-sm focus:outline-none focus:ring-2 focus:ring-red-500"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1.5 uppercase">
                  Descripción / Cargo
                </label>
                <input
                  type="text"
                  value={coachTitle}
                  onChange={e => setCoachTitle(e.target.value)}
                  className="w-full bg-slate-800 border border-slate-700 rounded-xl px-3.5 py-2.5 text-white text-sm focus:outline-none focus:ring-2 focus:ring-red-500"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1.5 uppercase flex items-center gap-1">
                  <KeyRound className="w-3.5 h-3.5 text-amber-400" />
                  <span>PIN de Acceso (4 dígitos)</span>
                </label>
                <input
                  type="password"
                  maxLength={4}
                  value={coachPin}
                  onChange={e => setCoachPin(e.target.value.replace(/\D/g, ''))}
                  placeholder="Sin PIN (acceso libre)"
                  className="w-full bg-slate-800 border border-slate-700 rounded-xl px-3.5 py-2.5 text-white text-sm font-mono focus:outline-none focus:ring-2 focus:ring-red-500"
                />
              </div>
            </div>

            <button
              onClick={handleSaveCurrentCoach}
              className="flex items-center gap-2 bg-emerald-600 hover:bg-emerald-700 text-white font-semibold text-xs px-5 py-2.5 rounded-xl transition-colors"
            >
              <Save className="w-4 h-4" />
              <span>Guardar Mi Perfil</span>
            </button>
          </div>
        )}
      </SettingsAccordion>

      {/* Sección: Paleta de Color y Personalización Visual */}
      <SettingsAccordion
        title="Paleta de Color & Temas"
        subtitle="Tema oscuro, claro, colores de acento y tema personalizado"
        icon={Palette}
        iconColor="text-red-500"
        isOpen={openSections.theme}
        onToggle={() => toggleSection('theme')}
      >
        {(() => {
          const lightThemes = availableThemes?.filter(t => t.category === 'light') || [];
          const tintedThemes = availableThemes?.filter(t => t.category === 'tinted') || [];
          const darkThemes = availableThemes?.filter(t => t.category === 'dark') || [];
          const isCustomSelected = appTheme === 'custom';
          const activeThemeObj = isCustomSelected
            ? customThemeDescriptor
            : (availableThemes?.find(t => t.id === (appTheme || 'red')) || availableThemes?.[0]);

          const visiblePresetThemes = themeCategoryFilter === 'custom'
            ? []
            : (availableThemes || []).filter(t => themeCategoryFilter === 'all' || t.category === themeCategoryFilter);

          const quickAccentSwatches = ['#ef4444', '#f97316', '#f59e0b', '#84cc16', '#10b981', '#06b6d4', '#3b82f6', '#8b5cf6', '#ec4899'];
          const quickBgSwatches = ['#000000', '#09090b', '#0b1120', '#0c150e', '#150306', '#1e293b', '#f1f5f9', '#f7f4ec'];

          return (
            <>
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-slate-800">
                <div>
                  <h3 className="text-xl font-bold text-white flex items-center gap-2">
                    <Palette className="w-5 h-5 text-red-500" />
                    <span>Paleta de Color y Personalización</span>
                  </h3>
                  <p className="text-xs text-slate-400 mt-0.5">
                    Elige entre {availableThemes?.length || 20} estilos profesionales alineados o diseña tu propio tema personalizado.
                  </p>
                </div>
                <span className="text-xs font-semibold text-slate-400 px-3 py-1.5 bg-slate-800/80 rounded-xl border border-slate-700 w-fit flex items-center gap-2">
                  <span
                    className="w-2.5 h-2.5 rounded-full shrink-0"
                    style={{ backgroundColor: activeThemeObj?.colorHex || '#ef4444' }}
                  />
                  <span>Tema Activo: <strong className="text-white">{activeThemeObj?.name || appTheme}</strong></span>
                </span>
              </div>

              {/* Selector Desplegable + Filtros por Ambiente */}
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-end">
                <div className="lg:col-span-5">
                  <label className="block text-xs font-semibold text-slate-300 mb-1.5 uppercase">
                    Selector Rápido ({(availableThemes?.length || 20) + 1} Opciones)
                  </label>
                  <div className="relative">
                    <select
                      value={appTheme || 'red'}
                      onChange={e => changeTheme(e.target.value)}
                      className="w-full bg-slate-800 border border-slate-700 rounded-xl px-4 py-2.5 text-white text-xs sm:text-sm font-bold focus:outline-none focus:ring-2 focus:ring-red-500 appearance-none pr-10 cursor-pointer shadow-md"
                    >
                      <optgroup label="🎨 Personalizado por el Usuario">
                        <option value="custom" className="bg-slate-900 text-white py-2">
                          🎨 {customThemeDescriptor?.name || 'Personalizado'} — Tus propios colores
                        </option>
                      </optgroup>
                      <optgroup label={`☀️ Modos Claros & Luminosos (${lightThemes.length})`}>
                        {lightThemes.map(t => (
                          <option key={t.id} value={t.id} className="bg-slate-900 text-white py-2">
                            ☀️ {t.name} — {t.environmentName}
                          </option>
                        ))}
                      </optgroup>
                      <optgroup label={`⚡ Ambientes Tintados & Vívidos (${tintedThemes.length})`}>
                        {tintedThemes.map(t => (
                          <option key={t.id} value={t.id} className="bg-slate-900 text-white py-2">
                            ⚡ {t.name} — {t.environmentName}
                          </option>
                        ))}
                      </optgroup>
                      <optgroup label={`🌙 Clásicos Nocturnos Élite (${darkThemes.length})`}>
                        {darkThemes.map(t => (
                          <option key={t.id} value={t.id} className="bg-slate-900 text-white py-2">
                            🌙 {t.name} — {t.environmentName}
                          </option>
                        ))}
                      </optgroup>
                    </select>
                    <div className="absolute right-3.5 top-1/2 -translate-y-1/2 pointer-events-none text-slate-400">
                      <ChevronDown className="w-4 h-4" />
                    </div>
                  </div>
                </div>

                {/* Pestañas de Filtro Uniformes */}
                <div className="lg:col-span-7">
                  <label className="block text-xs font-semibold text-slate-300 mb-1.5 uppercase">
                    Filtrar Muestras por Categoría
                  </label>
                  <div className="grid grid-cols-2 sm:grid-cols-5 gap-1.5 p-1 bg-slate-950/80 rounded-xl border border-slate-800">
                    <button
                      type="button"
                      onClick={() => setThemeCategoryFilter('all')}
                      className={`px-2.5 py-2 rounded-lg text-[11px] font-bold transition-all text-center truncate ${
                        themeCategoryFilter === 'all'
                          ? 'bg-red-600 text-white shadow-xs'
                          : 'text-slate-400 hover:text-white'
                      }`}
                    >
                      Todos ({availableThemes?.length || 20})
                    </button>
                    <button
                      type="button"
                      onClick={() => setThemeCategoryFilter('light')}
                      className={`px-2.5 py-2 rounded-lg text-[11px] font-bold transition-all text-center truncate ${
                        themeCategoryFilter === 'light'
                          ? 'bg-amber-500 text-slate-950 shadow-xs'
                          : 'text-amber-400/85 hover:text-amber-300'
                      }`}
                    >
                      ☀️ Claros ({lightThemes.length})
                    </button>
                    <button
                      type="button"
                      onClick={() => setThemeCategoryFilter('tinted')}
                      className={`px-2.5 py-2 rounded-lg text-[11px] font-bold transition-all text-center truncate ${
                        themeCategoryFilter === 'tinted'
                          ? 'bg-emerald-600 text-white shadow-xs'
                          : 'text-emerald-400/85 hover:text-emerald-300'
                      }`}
                    >
                      ⚡ Tintados ({tintedThemes.length})
                    </button>
                    <button
                      type="button"
                      onClick={() => setThemeCategoryFilter('dark')}
                      className={`px-2.5 py-2 rounded-lg text-[11px] font-bold transition-all text-center truncate ${
                        themeCategoryFilter === 'dark'
                          ? 'bg-indigo-600 text-white shadow-xs'
                          : 'text-indigo-400/85 hover:text-indigo-300'
                      }`}
                    >
                      🌙 Oscuros ({darkThemes.length})
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setThemeCategoryFilter('custom');
                        changeTheme('custom');
                      }}
                      className={`col-span-2 sm:col-span-1 px-2.5 py-2 rounded-lg text-[11px] font-bold transition-all text-center truncate ${
                        themeCategoryFilter === 'custom' || isCustomSelected
                          ? 'bg-gradient-to-r from-pink-600 to-amber-500 text-white shadow-xs'
                          : 'text-pink-400 hover:text-pink-300'
                      }`}
                    >
                      🎨 Personalizado
                    </button>
                  </div>
                </div>
              </div>

              {/* Tarjeta Destacada: Tema Personalizado del Usuario */}
              <div
                className={`p-4 sm:p-5 rounded-2xl border transition-all ${
                  isCustomSelected
                    ? 'border-red-500 ring-2 ring-red-500/40 bg-slate-950/90 shadow-xl'
                    : 'border-slate-700/80 bg-slate-800/50 hover:border-slate-600'
                }`}
              >
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="flex items-center -space-x-1.5 shrink-0">
                      <span
                        className="w-6 h-6 rounded-full border-2 border-slate-900 shadow z-20"
                        style={{ backgroundColor: customThemeConfig?.accentHex }}
                        title="Color Principal"
                      />
                      <span
                        className="w-6 h-6 rounded-full border-2 border-slate-900 shadow z-10"
                        style={{ backgroundColor: customThemeConfig?.surfaceHex }}
                        title="Color Tarjetas"
                      />
                      <span
                        className="w-6 h-6 rounded-full border-2 border-slate-900 shadow"
                        style={{ backgroundColor: customThemeConfig?.bgHex }}
                        title="Color Fondo"
                      />
                    </div>
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="text-sm font-extrabold text-white truncate">
                          🎨 Tema Personalizado ({customThemeConfig?.name || 'Mi Tema Pro'})
                        </span>
                        {isCustomSelected && (
                          <span className="text-[10px] font-black uppercase px-2 py-0.5 rounded-full bg-red-600 text-white">
                            En uso
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-slate-400 truncate">
                        Elige libremente tu color de acento principal, fondo de pantalla y tarjetas.
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    {isCustomSelected && (
                      <button
                        type="button"
                        onClick={resetCustomTheme}
                        className="px-3 py-2 rounded-xl text-xs font-bold bg-slate-800 hover:bg-slate-700 text-slate-300 border border-slate-700 transition-colors"
                      >
                        Restablecer
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => changeTheme('custom')}
                      className={`px-4 py-2 rounded-xl text-xs font-extrabold transition-all flex items-center gap-1.5 ${
                        isCustomSelected
                          ? 'bg-emerald-600 text-white shadow-md'
                          : 'bg-red-600 hover:bg-red-500 text-white shadow-md active:scale-95'
                      }`}
                    >
                      <SlidersHorizontal className="w-3.5 h-3.5" />
                      <span>{isCustomSelected ? 'Personalizando en Vivo' : 'Usar y Personalizar'}</span>
                    </button>
                  </div>
                </div>

                {/* Estudio Interactivo de Selección de Colores (visible cuando Personalizado está activo o filtrado) */}
                {(isCustomSelected || themeCategoryFilter === 'custom') && (
                  <div className="mt-4 pt-4 border-t border-slate-800 space-y-4 animate-in fade-in">
                    {/* Combinaciones Base de 1 Toque */}
                    <div>
                      <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block mb-2">
                        Plantillas Rápidas de Punto de Partida
                      </span>
                      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2">
                        {CUSTOM_THEME_PRESETS.map((preset) => (
                          <button
                            key={preset.name}
                            type="button"
                            onClick={() => updateCustomTheme(preset, true)}
                            className="px-2.5 py-2 rounded-xl border border-slate-700/80 bg-slate-900/90 hover:border-slate-500 flex items-center gap-2 text-left transition-all"
                          >
                            <span className="flex items-center -space-x-1 shrink-0">
                              <span className="w-3.5 h-3.5 rounded-full border border-black/40 z-10" style={{ backgroundColor: preset.accentHex }} />
                              <span className="w-3.5 h-3.5 rounded-full border border-black/40" style={{ backgroundColor: preset.bgHex }} />
                            </span>
                            <span className="text-[11px] font-bold text-slate-200 truncate">{preset.name}</span>
                          </button>
                        ))}
                      </div>
                    </div>

                    {/* Los 3 Selectores de Color Principales + Contraste */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
                      {/* 1. Color de Acento Principal */}
                      <div className="p-3.5 rounded-xl bg-slate-900 border border-slate-800 space-y-2.5">
                        <label className="block text-[11px] font-extrabold uppercase text-slate-300">
                          1. Color Principal (Acento)
                        </label>
                        <div className="flex items-center gap-2">
                          <input
                            type="color"
                            value={customThemeConfig?.accentHex || '#e11d48'}
                            onChange={(e) => updateCustomTheme({ accentHex: e.target.value }, true)}
                            className="w-11 h-10 rounded-lg cursor-pointer bg-transparent border border-slate-700 shrink-0 p-0.5"
                          />
                          <input
                            type="text"
                            maxLength={7}
                            value={hexDrafts.accentHex}
                            onChange={(e) => {
                              const raw = e.target.value;
                              const val = raw.startsWith('#') ? raw : `#${raw}`;
                              setHexDrafts(prev => ({ ...prev, accentHex: val }));
                              if (/^#[0-9a-fA-F]{6}$/.test(val)) {
                                updateCustomTheme({ accentHex: val }, true);
                              }
                            }}
                            className="w-full bg-slate-950 border border-slate-700 rounded-lg px-2.5 py-2 text-xs font-mono font-bold text-white uppercase"
                          />
                        </div>
                        <div className="flex items-center justify-between gap-1 pt-0.5">
                          {quickAccentSwatches.map(hex => (
                            <button
                              key={hex}
                              type="button"
                              onClick={() => updateCustomTheme({ accentHex: hex }, true)}
                              className={`w-5 h-5 rounded-full border transition-transform hover:scale-110 ${
                                customThemeConfig?.accentHex?.toLowerCase() === hex ? 'border-white scale-110 ring-1 ring-white' : 'border-black/40'
                              }`}
                              style={{ backgroundColor: hex }}
                              title={hex}
                            />
                          ))}
                        </div>
                      </div>

                      {/* 2. Color de Fondo General */}
                      <div className="p-3.5 rounded-xl bg-slate-900 border border-slate-800 space-y-2.5">
                        <label className="block text-[11px] font-extrabold uppercase text-slate-300">
                          2. Fondo Principal App
                        </label>
                        <div className="flex items-center gap-2">
                          <input
                            type="color"
                            value={customThemeConfig?.bgHex || '#0b1120'}
                            onChange={(e) => {
                              const nextBg = e.target.value;
                              updateCustomTheme({
                                bgHex: nextBg,
                                surfaceHex: suggestHarmonizedSurface(nextBg)
                              }, true);
                            }}
                            className="w-11 h-10 rounded-lg cursor-pointer bg-transparent border border-slate-700 shrink-0 p-0.5"
                          />
                          <input
                            type="text"
                            maxLength={7}
                            value={hexDrafts.bgHex}
                            onChange={(e) => {
                              const raw = e.target.value;
                              const val = raw.startsWith('#') ? raw : `#${raw}`;
                              setHexDrafts(prev => ({ ...prev, bgHex: val }));
                              if (/^#[0-9a-fA-F]{6}$/.test(val)) {
                                updateCustomTheme({ bgHex: val }, true);
                              }
                            }}
                            className="w-full bg-slate-950 border border-slate-700 rounded-lg px-2.5 py-2 text-xs font-mono font-bold text-white uppercase"
                          />
                        </div>
                        <div className="flex items-center justify-between gap-1 pt-0.5">
                          {quickBgSwatches.map(hex => (
                            <button
                              key={hex}
                              type="button"
                              onClick={() => updateCustomTheme({
                                bgHex: hex,
                                surfaceHex: suggestHarmonizedSurface(hex)
                              }, true)}
                              className={`w-5 h-5 rounded-full border transition-transform hover:scale-110 ${
                                customThemeConfig?.bgHex?.toLowerCase() === hex ? 'border-red-400 scale-110 ring-1 ring-red-400' : 'border-slate-600'
                              }`}
                              style={{ backgroundColor: hex }}
                              title={hex}
                            />
                          ))}
                        </div>
                      </div>

                      {/* 3. Color de Tarjetas y Paneles */}
                      <div className="p-3.5 rounded-xl bg-slate-900 border border-slate-800 space-y-2.5">
                        <div className="flex items-center justify-between gap-1">
                          <label className="block text-[11px] font-extrabold uppercase text-slate-300 truncate">
                            3. Tarjetas y Paneles
                          </label>
                          <button
                            type="button"
                            onClick={() => updateCustomTheme({ surfaceHex: suggestHarmonizedSurface(customThemeConfig?.bgHex) }, true)}
                            className="text-[10px] font-bold text-red-400 hover:underline shrink-0"
                            title="Calcular automáticamente según el fondo"
                          >
                            Auto-ajustar
                          </button>
                        </div>
                        <div className="flex items-center gap-2">
                          <input
                            type="color"
                            value={customThemeConfig?.surfaceHex || '#131c31'}
                            onChange={(e) => updateCustomTheme({ surfaceHex: e.target.value }, true)}
                            className="w-11 h-10 rounded-lg cursor-pointer bg-transparent border border-slate-700 shrink-0 p-0.5"
                          />
                          <input
                            type="text"
                            maxLength={7}
                            value={hexDrafts.surfaceHex}
                            onChange={(e) => {
                              const raw = e.target.value;
                              const val = raw.startsWith('#') ? raw : `#${raw}`;
                              setHexDrafts(prev => ({ ...prev, surfaceHex: val }));
                              if (/^#[0-9a-fA-F]{6}$/.test(val)) {
                                updateCustomTheme({ surfaceHex: val }, true);
                              }
                            }}
                            className="w-full bg-slate-950 border border-slate-700 rounded-lg px-2.5 py-2 text-xs font-mono font-bold text-white uppercase"
                          />
                        </div>
                        <p className="text-[10px] text-slate-500 leading-tight">
                          Define el color de bloques, modales y barra lateral.
                        </p>
                      </div>

                      {/* 4. Nombre y Modo de Lectura */}
                      <div className="p-3.5 rounded-xl bg-slate-900 border border-slate-800 space-y-2.5">
                        <label className="block text-[11px] font-extrabold uppercase text-slate-300">
                          4. Contraste de Texto
                        </label>
                        <select
                          value={customThemeConfig?.textMode || 'auto'}
                          onChange={(e) => updateCustomTheme({ textMode: e.target.value }, true)}
                          className="w-full bg-slate-950 border border-slate-700 rounded-lg px-2.5 py-2 text-xs font-bold text-white"
                        >
                          <option value="auto">Automático (según brillo)</option>
                          <option value="dark">Modo Oscuro (Texto claro)</option>
                          <option value="light">Modo Claro (Texto oscuro)</option>
                        </select>
                        <input
                          type="text"
                          maxLength={24}
                          value={customThemeConfig?.name || ''}
                          onChange={(e) => updateCustomTheme({ name: e.target.value }, true)}
                          placeholder="Nombre de tu tema..."
                          className="w-full bg-slate-950 border border-slate-700 rounded-lg px-2.5 py-1.5 text-xs text-white"
                        />
                      </div>
                    </div>
                  </div>
                )}
              </div>

              {/* Grilla Simétrica de Muestras Táctiles (Ancho 100% Uniforme en Columnas) */}
              {visiblePresetThemes.length > 0 && (
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-bold uppercase text-slate-400 tracking-wider">
                      Muestras Táctiles Predefinidas (Toca para cambiar al instante)
                    </span>
                    <span className="text-[11px] font-mono text-slate-500">
                      {visiblePresetThemes.length} estilos alineados
                    </span>
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-2.5">
                    {visiblePresetThemes.map(t => {
                      const isSelected = (appTheme || 'red') === t.id;
                      return (
                        <button
                          key={t.id}
                          type="button"
                          onClick={() => changeTheme(t.id)}
                          className={`w-full h-full px-3.5 py-3 rounded-xl text-xs font-bold border flex items-center justify-between gap-2 transition-all text-left ${
                            isSelected
                              ? 'border-white ring-2 ring-red-500 shadow-lg'
                              : 'border-slate-700/90 bg-slate-800/85 text-slate-200 hover:border-slate-500 hover:bg-slate-800'
                          }`}
                          style={{
                            backgroundColor: isSelected ? t.surfaceHex : undefined,
                            color: isSelected ? (t.isLight ? '#0f172a' : '#ffffff') : undefined
                          }}
                        >
                          <div className="flex items-center gap-2.5 min-w-0">
                            {/* Swatch dual fijo: Acento + Fondo */}
                            <span className="flex items-center -space-x-1.5 shrink-0">
                              <span
                                className="w-4 h-4 rounded-full border border-black/30 shadow-xs z-10"
                                style={{ backgroundColor: t.colorHex }}
                                title={`Acento: ${t.colorHex}`}
                              />
                              <span
                                className="w-4 h-4 rounded-full border border-white/15 shadow-xs"
                                style={{ backgroundColor: t.bgHex }}
                                title={`Fondo: ${t.bgHex}`}
                              />
                            </span>
                            <div className="min-w-0">
                              <span className="block truncate leading-tight font-extrabold">
                                {t.name}
                              </span>
                              <span
                                className="block text-[10px] font-medium truncate leading-tight mt-0.5"
                                style={{
                                  color: isSelected
                                    ? (t.isLight ? '#475569' : '#cbd5e1')
                                    : '#94a3b8'
                                }}
                              >
                                {t.subtitle}
                              </span>
                            </div>
                          </div>

                          <div className="shrink-0 flex items-center gap-1">
                            {t.isLight && (
                              <span className="text-[9px] px-1.5 py-0.5 rounded bg-amber-500/20 text-amber-400 border border-amber-500/30 uppercase font-black">
                                Claro
                              </span>
                            )}
                            {isSelected && (
                              <span
                                className="w-5 h-5 rounded-full flex items-center justify-center text-white shadow-xs"
                                style={{ backgroundColor: t.colorHex }}
                              >
                                <Check className="w-3 h-3" />
                              </span>
                            )}
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Tarjeta de Vista Previa en Vivo */}
              {activeThemeObj && (
                <div className="p-5 rounded-2xl border border-slate-700/80 bg-slate-950/80 shadow-2xl space-y-4 animate-in fade-in">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-800">
                    <div className="flex items-center gap-3">
                      <div
                        className="w-11 h-11 rounded-2xl shadow-lg flex items-center justify-center border-2 border-slate-800 shrink-0"
                        style={{ backgroundColor: activeThemeObj.colorHex }}
                      >
                        <Sparkles className="w-5 h-5 text-white" />
                      </div>
                      <div>
                        <div className="flex items-center gap-2 flex-wrap">
                          <h4 className="text-base font-bold text-white">{activeThemeObj.name}</h4>
                          <span
                            className="text-[10px] font-bold px-2 py-0.5 rounded-full text-white shadow-xs"
                            style={{ backgroundColor: activeThemeObj.colorHex }}
                          >
                            Activo
                          </span>
                          {activeThemeObj.isLight ? (
                            <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-amber-500/20 text-amber-300 border border-amber-500/40">
                              ☀️ Modo Fondo Claro
                            </span>
                          ) : (
                            <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-slate-800 text-slate-400 border border-slate-700">
                              🌙 Modo Fondo Oscuro
                            </span>
                          )}
                        </div>
                        <p className="text-xs text-slate-400">{activeThemeObj.environmentName || activeThemeObj.subtitle}</p>
                      </div>
                    </div>

                    <div className="flex items-center gap-3">
                      <div className="text-left sm:text-right">
                        <span className="text-[10px] text-slate-500 block uppercase font-mono">Atmósfera de Color</span>
                        <div className="flex flex-wrap items-center gap-1.5 sm:justify-end mt-0.5">
                          <div className="flex items-center gap-1 px-2 py-1 rounded-lg bg-slate-900 border border-slate-800 text-[10px] font-mono text-slate-300">
                            <span className="w-3 h-3 rounded-full border border-slate-600" style={{ backgroundColor: activeThemeObj.bgHex }} />
                            <span>Fondo: {activeThemeObj.bgHex}</span>
                          </div>
                          <div className="flex items-center gap-1 px-2 py-1 rounded-lg bg-slate-900 border border-slate-800 text-[10px] font-mono text-slate-300">
                            <span className="w-3 h-3 rounded-full border border-slate-600" style={{ backgroundColor: activeThemeObj.surfaceHex }} />
                            <span>Tarjeta: {activeThemeObj.surfaceHex}</span>
                          </div>
                          <div className="flex items-center gap-1 px-2 py-1 rounded-lg bg-slate-900 border border-slate-800 text-[10px] font-mono text-slate-300">
                            <span className="w-3 h-3 rounded-full border border-slate-600" style={{ backgroundColor: activeThemeObj.colorHex }} />
                            <span>Acento: {activeThemeObj.colorHex}</span>
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>

                  <p className="text-xs text-slate-300 leading-relaxed">
                    {activeThemeObj.description}
                  </p>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-1">
                    <div className="p-3.5 rounded-xl border border-slate-800 bg-slate-900 flex flex-col justify-between gap-2.5">
                      <span className="text-[10px] uppercase font-bold text-slate-400">Botón de Acción</span>
                      <button
                        type="button"
                        className="w-full py-2 px-3 rounded-xl text-xs font-bold text-white shadow-md active:scale-95 transition-transform"
                        style={{ backgroundColor: activeThemeObj.colorHex, color: '#ffffff' }}
                      >
                        Registrar Serie 🏋️
                      </button>
                    </div>

                    <div className="p-3.5 rounded-xl border border-slate-800 bg-slate-900 flex flex-col justify-between gap-2.5">
                      <span className="text-[10px] uppercase font-bold text-slate-400">Insignia y Métrica VBT</span>
                      <div className="flex items-center gap-2">
                        <span
                          className="text-xs font-bold px-2.5 py-1 rounded-lg text-white shadow-xs"
                          style={{ backgroundColor: activeThemeObj.colorHex, color: '#ffffff' }}
                        >
                          0.85 m/s
                        </span>
                        <span className="text-xs font-bold text-slate-200 font-mono">140 kg (85%)</span>
                      </div>
                    </div>

                    <div className="p-3.5 rounded-xl border border-slate-800 bg-slate-900 flex flex-col justify-between gap-2.5">
                      <span className="text-[10px] uppercase font-bold text-slate-400">Superficie & Tarjetas</span>
                      <div className="flex items-center justify-between text-xs">
                        <span className="text-slate-400">Tono Tarjeta:</span>
                        <span className="font-bold text-white font-mono">{activeThemeObj.surfaceHex}</span>
                      </div>
                    </div>
                  </div>
                </div>
              )}
            </>
          );
        })()}
      </SettingsAccordion>

      {/* Sección 3: Centro de Actualizaciones del Sistema */}
      <SettingsAccordion
        title="Actualizaciones & Compartir App"
        subtitle={`Versión instalada v${currentAppVersion || CURRENT_APP_VERSION} Pro · Descarga APK y enlace web`}
        icon={Rocket}
        iconColor="text-red-500"
        badge={hasUpdateAvailable ? (
          <span className="text-[10px] font-black px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 border border-emerald-500/40">
            Nueva versión
          </span>
        ) : null}
        isOpen={openSections.updates}
        onToggle={() => toggleSection('updates')}
      >
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-800">
          <div>
            <p className="text-xs text-slate-400">
              Control de versiones oficiales de Máxima Potencia para Android y tablets.
            </p>
          </div>

          <div className="flex items-center gap-2">
            <span className="text-xs font-mono font-bold px-3 py-1 bg-slate-800 text-slate-300 rounded-xl border border-slate-700">
              Instalada: v{currentAppVersion}
            </span>
            <button
              onClick={checkForUpdatesManual}
              className="flex items-center gap-1.5 px-3.5 py-1.5 bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-bold rounded-xl border border-slate-700 transition-colors"
              title="Comprobar en la nube"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              <span>Comprobar</span>
            </button>
          </div>
        </div>

        {/* Estado de la Actualización */}
        {hasUpdateAvailable ? (
          <div className="p-4 rounded-2xl bg-gradient-to-r from-red-950/40 to-amber-950/40 border border-red-500/40 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-xl bg-red-600 text-white flex items-center justify-center font-bold shrink-0 shadow-lg shadow-red-950/50 mt-0.5">
                <Rocket className="w-5 h-5 animate-pulse" />
              </div>
              <div>
                <p className="text-sm font-black text-white flex items-center gap-2">
                  <span>¡Nueva versión oficial v{appUpdateInfo?.latestVersion} disponible!</span>
                  <span className="text-[10px] bg-red-500/20 text-red-400 border border-red-500/30 px-2 py-0.5 rounded-full font-sans">
                    Recomendada
                  </span>
                </p>
                <p className="text-xs text-slate-300 mt-1 line-clamp-2">
                  {appUpdateInfo?.releaseNotes?.split('\n')[0] || 'Correcciones de interfaz móvil y nuevas optimizaciones de rendimiento.'}
                </p>
              </div>
            </div>

            {Capacitor.isNativePlatform() ? (
              <button
                onClick={() => setIsUpdateModalOpen(true)}
                className="w-full sm:w-auto shrink-0 flex items-center justify-center gap-2 bg-gradient-to-r from-red-600 to-amber-600 hover:from-red-500 hover:to-amber-500 text-white font-extrabold text-xs px-5 py-2.5 rounded-xl shadow-lg shadow-red-950/40 transition-all active:scale-95"
              >
                <Download className="w-4 h-4" />
                <span>Instalar v{appUpdateInfo?.latestVersion}</span>
              </button>
            ) : (
              <button
                onClick={() => reloadWebApp()}
                className="w-full sm:w-auto shrink-0 flex items-center justify-center gap-2 bg-gradient-to-r from-red-600 to-amber-600 hover:from-red-500 hover:to-amber-500 text-white font-extrabold text-xs px-5 py-2.5 rounded-xl shadow-lg shadow-red-950/40 transition-all active:scale-95"
              >
                <RefreshCw className="w-4 h-4" />
                <span>Recargar v{appUpdateInfo?.latestVersion}</span>
              </button>
            )}
          </div>
        ) : (
          <div className="p-4 rounded-2xl bg-slate-800/40 border border-slate-800 flex items-center gap-3 text-xs text-slate-300">
            <CheckCircle2 className="w-5 h-5 text-emerald-400 shrink-0" />
            <div>
              <p className="font-bold text-white">Tu aplicación está al día (v{currentAppVersion})</p>
              <p className="text-slate-400 text-[11px] mt-0.5">
                Tienes instalada la versión más reciente con todas las mejoras de visualización y análisis científico.
              </p>
            </div>
          </div>
        )}

        {/* Tarjeta Oficial para Compartir y Descargar la App (Visible en Web y Móvil) */}
        {(() => {
          const isNative = Capacitor.isNativePlatform();
          const isIOS = isIOSDevice();
          const isStandalone = isPWAStandalone();
          const apkUrl = DEFAULT_APK_URL;
          const webUrl = 'https://maximapotencia.web.app';
          const latestVer = appUpdateInfo?.latestVersion || currentAppVersion;
          const waShareText = `Máxima Potencia Pro v${latestVer}\nAndroid (.apk): ${apkUrl}\niPhone (abrir en Safari y Agregar a inicio): ${webUrl}`;

          return (
            <div className={`p-4 sm:p-5 rounded-2xl border space-y-3 ${
              !isNative && isIOS
                ? 'bg-gradient-to-r from-sky-950/35 via-slate-950/80 to-slate-900 border-sky-500/35'
                : 'bg-gradient-to-r from-emerald-950/35 via-slate-950/80 to-slate-900 border-emerald-500/35'
            }`}>
              <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                <div className="flex items-start gap-3">
                  <div className={`w-11 h-11 rounded-2xl flex items-center justify-center shrink-0 border ${
                    !isNative && isIOS
                      ? 'bg-sky-500/20 border-sky-500/40 text-sky-400'
                      : 'bg-emerald-500/20 border-emerald-500/40 text-emerald-400'
                  }`}>
                    <Smartphone className="w-6 h-6" />
                  </div>
                  <div>
                    <div className="flex items-center gap-2 flex-wrap">
                      <h4 className="text-sm font-extrabold text-white">
                        {isNative
                          ? 'Compartir App Oficial (Android & iPhone)'
                          : isIOS
                            ? 'App Oficial para iPhone / iPad'
                            : 'App Oficial para Android (.apk)'}
                      </h4>
                      <span className={`text-[10px] font-mono font-bold px-2 py-0.5 rounded-full border ${
                        !isNative && isIOS
                          ? 'bg-sky-500/20 text-sky-300 border-sky-500/30'
                          : 'bg-emerald-500/20 text-emerald-300 border-emerald-500/30'
                      }`}>
                        v{latestVer}{!isIOS ? ' • ~7 MB' : ' • PWA iOS'}
                      </span>
                    </div>
                    <p className="text-xs text-slate-400 mt-1 leading-relaxed">
                      {!isNative && isIOS
                        ? (isStandalone
                            ? 'Ya estás usando Máxima Potencia instalada en tu pantalla de inicio con actualizaciones automáticas.'
                            : 'En iPhone no se descarga APK: agrégala desde Safari a tu Pantalla de Inicio para usarla a pantalla completa.')
                        : 'Comparte el enlace directo de descarga del instalador Android (.apk) o el acceso Web para iPhone con tus atletas.'}
                    </p>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  {!isNative && isIOS && !isStandalone && (
                    <button
                      type="button"
                      onClick={() => setShowIOSGuide(true)}
                      className="flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-sky-600 hover:bg-sky-500 text-white text-xs font-extrabold shadow-lg shadow-sky-950/40 transition-all active:scale-95 cursor-pointer"
                    >
                      <Smartphone className="w-4 h-4" />
                      <span>Instalar en iPhone</span>
                    </button>
                  )}

                  {!isNative && !isIOS && (
                    <button
                      type="button"
                      onClick={triggerLatestApkDownload}
                      className="flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-extrabold shadow-lg shadow-emerald-950/40 transition-all active:scale-95 cursor-pointer"
                    >
                      <Download className="w-4 h-4" />
                      <span>Descargar APK</span>
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={() => {
                      navigator.clipboard?.writeText(apkUrl);
                      showNotification('Enlace de descarga APK copiado al portapapeles.');
                    }}
                    className="flex items-center gap-1.5 px-3 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 text-xs font-bold transition-colors"
                    title="Copiar enlace de descarga APK"
                  >
                    <Copy className="w-3.5 h-3.5" />
                    <span>Copiar Link APK</span>
                  </button>

                  <a
                    href={`https://wa.me/?text=${encodeURIComponent(waShareText)}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-emerald-600/20 hover:bg-emerald-600/30 text-emerald-300 border border-emerald-500/40 text-xs font-extrabold transition-colors"
                    title="Compartir enlace por WhatsApp"
                  >
                    <ExternalLink className="w-3.5 h-3.5" />
                    <span>Compartir WhatsApp</span>
                  </a>
                </div>
              </div>
            </div>
          );
        })()}

        {/* Tarjeta de Notificaciones Persistentes del Teléfono / Navegador */}
        <div className="p-4 sm:p-5 rounded-2xl bg-slate-950/75 border border-slate-800 space-y-3">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
            <div className="flex items-start gap-3">
              <div className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 border ${
                sysNotifEnabled && sysNotifGranted
                  ? 'bg-amber-500/15 border-amber-500/40 text-amber-400'
                  : 'bg-slate-800 border-slate-700 text-slate-400'
              }`}>
                {sysNotifEnabled ? <Bell className="w-5 h-5" /> : <BellOff className="w-5 h-5" />}
              </div>
              <div>
                <div className="flex items-center gap-2 flex-wrap">
                  <h4 className="text-sm font-extrabold text-white">
                    Notificaciones en el Teléfono (PRs, Logros y Sesiones)
                  </h4>
                  <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full border ${
                    !sysNotifEnabled
                      ? 'bg-slate-800 text-slate-400 border-slate-700'
                      : sysNotifGranted
                        ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/35'
                        : 'bg-amber-500/15 text-amber-300 border-amber-500/35'
                  }`}>
                    {!sysNotifEnabled ? 'Desactivadas' : sysNotifGranted ? 'Activas' : 'Falta permiso'}
                  </span>
                </div>
                <p className="text-xs text-slate-400 mt-1 leading-relaxed">
                  Muestra avisos persistentes en la barra del teléfono cuando se registra un nuevo PR, logro o sesión. Permanecen visibles hasta que tocas para abrir la app o los descartas.
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={async () => {
                  const next = !sysNotifEnabled;
                  setSysNotifEnabled(next);
                  setSystemNotificationsEnabled(next);
                  if (next) {
                    const granted = await requestSystemNotificationPermission();
                    setSysNotifGranted(granted);
                    showNotification(
                      granted
                        ? 'Notificaciones del teléfono activadas.'
                        : 'Activadas. Concede el permiso de notificaciones en tu teléfono si se solicita.'
                    );
                  } else {
                    showNotification('Notificaciones del teléfono pausadas.');
                  }
                }}
                className={`px-3.5 py-2 rounded-xl text-xs font-extrabold border transition-colors cursor-pointer ${
                  sysNotifEnabled
                    ? 'bg-slate-800 hover:bg-slate-700 border-slate-700 text-slate-200'
                    : 'bg-amber-600 hover:bg-amber-500 border-amber-500 text-white'
                }`}
              >
                {sysNotifEnabled ? 'Pausar' : 'Activar'}
              </button>

              {sysNotifEnabled && !sysNotifGranted && (
                <button
                  type="button"
                  onClick={async () => {
                    const granted = await requestSystemNotificationPermission();
                    setSysNotifGranted(granted);
                    showNotification(
                      granted
                        ? 'Permiso concedido. Ya recibirás notificaciones en tu teléfono.'
                        : 'Permiso no concedido aún. Acepta el diálogo del sistema o actívalo en Ajustes del teléfono.',
                      !granted
                    );
                  }}
                  className="px-3.5 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-black transition-colors cursor-pointer"
                >
                  Permitir Notificaciones
                </button>
              )}

              {sysNotifEnabled && (
                <button
                  type="button"
                  onClick={async () => {
                    const granted = await requestSystemNotificationPermission();
                    setSysNotifGranted(granted);
                    const res = await sendSystemNotification({
                      title: '¡Máxima Potencia lista!',
                      body: 'Así aparecerán tus avisos de nuevos PRs, logros y sesiones. Toca para abrir o desliza para borrar.',
                      tag: `test_${Date.now()}`
                    });
                    if (res.shown) {
                      showNotification('Notificación enviada a la barra de tu teléfono.');
                    } else {
                      showNotification('Concede el permiso de notificaciones y vuelve a presionar Probar.', true);
                    }
                  }}
                  className="px-3.5 py-2 rounded-xl bg-sky-600/20 hover:bg-sky-600/30 border border-sky-500/40 text-sky-300 text-xs font-extrabold transition-colors cursor-pointer flex items-center gap-1.5"
                >
                  <Bell className="w-3.5 h-3.5" />
                  <span>Probar Notificación</span>
                </button>
              )}
            </div>
          </div>
        </div>

        {/* Panel de Publicación para Head Coach */}
        {isHeadCoach && (
          <div className="border-t border-slate-800/80 pt-3">
            <button
              type="button"
              onClick={() => setShowPublisher(!showPublisher)}
              className="flex items-center justify-between w-full text-left py-2 text-xs font-bold text-slate-400 hover:text-white transition-colors"
            >
              <span className="flex items-center gap-2">
                <Crown className="w-3.5 h-3.5 text-amber-400" />
                <span>Publicar Nueva Actualización para Todos los Dispositivos (Solo Head Coach)</span>
              </span>
              {showPublisher ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
            </button>

            {showPublisher && (
              <form onSubmit={handlePublishUpdateSubmit} className="mt-4 p-4 rounded-2xl bg-slate-950/80 border border-slate-800 space-y-4 animate-in fade-in">
                <p className="text-[11px] text-slate-400 leading-relaxed">
                  Cuando compiles un nuevo APK o tengas un enlace de descarga (en Google Drive, Dropbox, Firebase Hosting o GitHub), publícalo aquí.
                  <strong> Inmediatamente todos los móviles y tablets con la app recibirán la notificación de actualización sin necesidad de enviarles el archivo a cada uno por WhatsApp.</strong>
                </p>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-300 mb-1 uppercase">
                      Número de Versión *
                    </label>
                    <input
                      type="text"
                      required
                      placeholder="Ej. 2.0.2"
                      value={pubVersion}
                      onChange={e => setPubVersion(e.target.value)}
                      className="w-full bg-slate-900 border border-slate-700 rounded-xl px-3 py-2 text-white text-xs font-mono font-bold focus:outline-none focus:ring-2 focus:ring-red-500"
                    />
                  </div>

                  <div>
                    <label className="block text-[11px] font-semibold text-slate-300 mb-1 uppercase">
                      Enlace de Descarga Directa del APK *
                    </label>
                    <input
                      type="url"
                      required
                      placeholder="https://.../Maxima_Potencia.apk"
                      value={pubUrl}
                      onChange={e => setPubUrl(e.target.value)}
                      className="w-full bg-slate-900 border border-slate-700 rounded-xl px-3 py-2 text-white text-xs focus:outline-none focus:ring-2 focus:ring-red-500"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-[11px] font-semibold text-slate-300 mb-1 uppercase">
                    Novedades y Cambios en esta Versión
                  </label>
                  <textarea
                    rows="3"
                    placeholder="• Corrección de márgenes y botones en móvil...&#10;• Nuevas opciones de análisis VBT..."
                    value={pubNotes}
                    onChange={e => setPubNotes(e.target.value)}
                    className="w-full bg-slate-900 border border-slate-700 rounded-xl px-3 py-2 text-white text-xs focus:outline-none focus:ring-2 focus:ring-red-500"
                  />
                </div>

                <div className="flex items-center justify-between pt-1">
                  <label className="flex items-center gap-2 cursor-pointer text-xs text-slate-300">
                    <input
                      type="checkbox"
                      checked={pubMandatory}
                      onChange={e => setPubMandatory(e.target.checked)}
                      className="rounded border-slate-700 text-red-600 focus:ring-red-500 bg-slate-900"
                    />
                    <span>Actualización obligatoria</span>
                  </label>

                  <button
                    type="submit"
                    className="flex items-center gap-2 bg-red-600 hover:bg-red-700 text-white font-bold text-xs px-5 py-2 rounded-xl shadow-lg shadow-red-950/40 transition-all active:scale-95"
                  >
                    <Rocket className="w-3.5 h-3.5" />
                    <span>Publicar Actualización Ahora</span>
                  </button>
                </div>
              </form>
            )}
          </div>
        )}
      </SettingsAccordion>

      {/* Sección 4: Ecosistema Suite Máxima Potencia (Solo Admin / Super Admin) */}
      {canAccessAdminSuite && (
      <SettingsAccordion
        title="Ecosistema Suite VBT Lab (Técnico)"
        subtitle="Configuración de Package Name y Deep Link (Solo Administración)"
        icon={Zap}
        iconColor="text-red-500"
        badge={<span className="text-[10px] bg-red-500/20 text-red-300 border border-red-500/30 font-bold px-2 py-0.5 rounded-full">Admin</span>}
        isOpen={openSections.suite}
        onToggle={() => toggleSection('suite')}
      >
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-red-600/20 border border-red-500/40 text-red-500 flex items-center justify-center font-bold">
              <Zap className="w-5 h-5 fill-red-500" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="text-xl font-bold text-white">Ecosistema Suite Máxima Potencia</h3>
                <span className="text-[10px] bg-red-500/20 text-red-300 border border-red-500/30 font-bold px-2.5 py-0.5 rounded-full">
                  VBT Lab
                </span>
              </div>
              <p className="text-xs text-slate-400">
                Vinculación directa para medir velocidad de desplazamiento del disco (próximamente app dedicada para saltos).
              </p>
            </div>
          </div>
        </div>

        <form onSubmit={handleSaveSuiteConfig} className="space-y-4 pt-2">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1 uppercase">
                ID de Paquete Android (Package Name)
              </label>
              <input
                type="text"
                value={suitePackage}
                onChange={e => setSuitePackage(e.target.value)}
                placeholder="com.vbtlab"
                className="w-full bg-slate-800 border border-slate-700 rounded-xl px-3.5 py-2.5 text-white font-mono text-xs focus:outline-none focus:ring-2 focus:ring-red-500"
              />
              <span className="text-[11px] text-slate-500 mt-1 block">
                Nombre de paquete con el que compilaste tu app VBT Lab.
              </span>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1 uppercase">
                Esquema URI (Deep Link)
              </label>
              <input
                type="text"
                value={suiteScheme}
                onChange={e => setSuiteScheme(e.target.value)}
                placeholder="vbtlab://"
                className="w-full bg-slate-800 border border-slate-700 rounded-xl px-3.5 py-2.5 text-white font-mono text-xs focus:outline-none focus:ring-2 focus:ring-red-500"
              />
              <span className="text-[11px] text-slate-500 mt-1 block">
                Permite enviar atleta, ejercicio y carga directamente.
              </span>
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-300 mb-1 uppercase">
              URL Web / Descarga Alternativa
            </label>
            <input
              type="url"
              value={suiteWebUrl}
              onChange={e => setSuiteWebUrl(e.target.value)}
              placeholder="https://vbtlab.web.app"
              className="w-full bg-slate-800 border border-slate-700 rounded-xl px-3.5 py-2.5 text-white font-mono text-xs focus:outline-none focus:ring-2 focus:ring-red-500"
            />
          </div>

          {suiteSavedMsg && (
            <div className="p-3 rounded-xl bg-emerald-950/40 border border-emerald-500/40 text-emerald-300 text-xs flex items-center gap-2 animate-in fade-in">
              <CheckCircle2 className="w-4 h-4 text-emerald-400" />
              <span>Configuración de Suite guardada correctamente.</span>
            </div>
          )}

          {suiteTestingMsg && (
            <div className={`p-3 rounded-xl text-xs flex items-center gap-2 animate-in fade-in ${
              suiteTestingMsg.success
                ? 'bg-emerald-950/40 border border-emerald-500/40 text-emerald-300'
                : suiteTestingMsg.error
                ? 'bg-amber-950/40 border border-amber-500/40 text-amber-300'
                : 'bg-slate-800 border border-slate-700 text-slate-300'
            }`}>
              {suiteTestingMsg.success ? (
                <CheckCircle2 className="w-4 h-4 text-emerald-400" />
              ) : (
                <AlertCircle className="w-4 h-4 text-amber-400" />
              )}
              <span>{suiteTestingMsg.text}</span>
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
            <button
              type="button"
              onClick={handleTestSpeedTracker}
              className="flex items-center gap-2 bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-semibold px-4 py-2.5 rounded-xl border border-slate-700 transition-colors"
            >
              <Zap className="w-3.5 h-3.5 text-amber-400" />
              <span>Probar Enlace con VBT Lab</span>
            </button>

            <button
              type="submit"
              className="flex items-center gap-2 bg-red-600 hover:bg-red-700 text-white font-bold text-xs px-5 py-2.5 rounded-xl shadow-lg shadow-red-950/40 transition-all active:scale-95"
            >
              <Save className="w-3.5 h-3.5" />
              <span>Guardar Configuración de Suite</span>
            </button>
          </div>
        </form>
      </SettingsAccordion>
      )}

      {/* Sección 5: Espacio de Trabajo / Gimnasio Multi-Tenancy (Solo Admin o usuarios Multi-Sede) */}
      {(canAccessAdminSuite || allowedGyms.length > 1) && (
      <SettingsAccordion
        title="Mis Gimnasios & Sedes"
        subtitle="Cambiar de sede o crear un nuevo club"
        icon={Building2}
        iconColor="text-blue-400"
        isOpen={openSections.gyms}
        onToggle={() => toggleSection('gyms')}
      >
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-blue-600/20 border border-blue-500/40 text-blue-400 flex items-center justify-center font-bold">
              <Building2 className="w-5 h-5 text-blue-400" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="text-xl font-bold text-white">Mis Gimnasios & Grupos</h3>
                <span className="text-[10px] bg-blue-500/20 text-blue-300 border border-blue-500/30 font-bold px-2 py-0.5 rounded-full">
                  Multi-Club
                </span>
              </div>
              <p className="text-xs text-slate-400">
                Crea tu propio gimnasio o cambia de sede para administrar tus propios atletas y cuadrillas de trabajo.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap gap-2">
            {currentUser && (
              <button
                type="button"
                onClick={() => setShowNewGymForm(!showNewGymForm)}
                className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-bold shadow-md transition-all active:scale-95"
              >
                <span>{showNewGymForm ? 'Cerrar' : '+ Crear Nuevo Gimnasio'}</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => setCurrentPanel('athletes')}
              className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 text-xs font-bold transition-all"
            >
              <Users className="w-3.5 h-3.5 text-emerald-400" />
              <span>Ir a Grupos / Atletas</span>
            </button>
          </div>
        </div>

        {/* Formulario para que cualquier entrenador cree su propio gimnasio */}
        {showNewGymForm && (
          <div className="p-4 rounded-xl bg-slate-950 border border-blue-500/40 space-y-3 animate-in fade-in">
            <h4 className="text-xs font-bold text-blue-300 uppercase">Crear Mi Propio Gimnasio / Sede</h4>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <input
                type="text"
                value={newGymName}
                onChange={e => setNewGymName(e.target.value)}
                placeholder="Nombre del gimnasio (Ej. Box Fuerza Sur)"
                className="bg-slate-900 border border-slate-700 rounded-xl px-3.5 py-2.5 text-white text-xs focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
              <input
                type="text"
                value={newGymDesc}
                onChange={e => setNewGymDesc(e.target.value)}
                placeholder="Ciudad o descripción (Opcional)"
                className="bg-slate-900 border border-slate-700 rounded-xl px-3.5 py-2.5 text-white text-xs focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowNewGymForm(false)}
                className="px-3.5 py-2 rounded-xl bg-slate-800 text-slate-300 text-xs font-bold"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={async () => {
                  if (!newGymName.trim()) return;
                  const id = await createMyGym({ name: newGymName, description: newGymDesc });
                  if (id) {
                    setNewGymName('');
                    setNewGymDesc('');
                    setShowNewGymForm(false);
                  }
                }}
                className="px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-bold shadow"
              >
                Crear y Entrar al Gimnasio
              </button>
            </div>
          </div>
        )}

        {/* Selector rápido de gimnasios permitidos (Super Admin: todos; Entrenadores/Atletas: solo los suyos) */}
        {allowedGyms.length > 0 && (
          <div className="flex flex-wrap gap-2">
            {allowedGyms.map(g => {
              const isAct = activeGymId === g.id;
              return (
                <button
                  key={g.id}
                  type="button"
                  onClick={() => switchGym(g.id)}
                  className={`px-3 py-2 rounded-xl text-xs font-bold border transition-all flex items-center gap-2 ${
                    isAct
                      ? 'bg-blue-600/20 border-blue-500 text-blue-300 ring-1 ring-blue-500/40'
                      : 'bg-slate-950 border-slate-800 text-slate-400 hover:text-white hover:border-slate-700'
                  }`}
                >
                  <Building2 className="w-3.5 h-3.5" />
                  <span>{g.name}</span>
                </button>
              );
            })}
          </div>
        )}

        <div className="p-4 rounded-xl bg-slate-950 border border-slate-800 space-y-3">
          {isSuperAdmin ? (
            <>
              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1 uppercase">
                  ID del Gimnasio Activo (Super Admin)
                </label>
                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    value={inputGymId}
                    onChange={e => setInputGymId(e.target.value)}
                    placeholder="ID de gimnasio..."
                    className="flex-1 bg-slate-900 border border-slate-700 rounded-xl px-3.5 py-2.5 text-white font-mono text-xs focus:outline-none focus:ring-2 focus:ring-red-500"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      navigator.clipboard.writeText(inputGymId);
                      showNotification('ID de gimnasio copiado al portapapeles.');
                    }}
                    className="p-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 border border-slate-700 transition-colors"
                    title="Copiar ID"
                  >
                    <Copy className="w-4 h-4" />
                  </button>
                </div>
                <span className="text-[11px] text-slate-500 mt-1 block">
                  Gimnasio actual: {registeredGyms.find(g => g.id === activeGymId)?.name || (activeGymId === 'oXaFQadDDaLQbTO0k9dL' ? 'Gimnasio Principal (Máxima Potencia)' : activeGymId)}
                </span>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
                <button
                  type="button"
                  onClick={resetDefaultGym}
                  className="text-xs text-slate-400 hover:text-white underline font-medium"
                >
                  Restablecer al Gimnasio Principal
                </button>

                <button
                  type="button"
                  onClick={() => switchGym(inputGymId)}
                  className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs rounded-xl shadow-lg shadow-blue-950/40 transition-all active:scale-95"
                >
                  Conectar a este Gimnasio
                </button>
              </div>
            </>
          ) : (
            <div className="flex items-center justify-between gap-2 text-xs">
              <span className="text-slate-400 font-medium">Gimnasio activo:</span>
              <span className="font-bold text-white truncate">
                {allowedGyms.find(g => g.id === activeGymId)?.name || 'Mi Gimnasio'}
              </span>
            </div>
          )}
        </div>
      </SettingsAccordion>
      )}

      {/* Sección 6: Gestión de Datos y Backups (Solo Head Coach / Admin) */}
      {(isHeadCoach || canAccessAdminSuite) && (
      <SettingsAccordion
        title="Copias de Seguridad (Backup JSON)"
        subtitle="Exporta un respaldo completo de atletas, 1RM, potencia y sesiones"
        icon={Database}
        iconColor="text-blue-400"
        isOpen={openSections.backup}
        onToggle={() => toggleSection('backup')}
      >
        <p className="text-xs text-slate-400 leading-relaxed">
          Descarga un archivo JSON con todos los entrenadores, grupos de trabajo, atletas, registros de 1RM, potencia, sesiones y ejercicios.
        </p>

        <div className="flex flex-wrap gap-4 pt-2">
          <button
            onClick={handleExportFullBackup}
            className="flex items-center gap-2 bg-blue-600 hover:bg-blue-700 text-white font-semibold text-sm px-5 py-2.5 rounded-xl shadow-lg shadow-blue-950/40 transition-colors"
          >
            <Download className="w-4 h-4" />
            <span>Descargar Copia de Seguridad JSON</span>
          </button>
        </div>
      </SettingsAccordion>
      )}

      {/* Modal de Gestión de Coaches */}
      <CoachManagementModal
        isOpen={isManageCoachesOpen}
        onClose={() => setIsManageCoachesOpen(false)}
      />
      <IOSInstallGuideModal
        isOpen={showIOSGuide}
        onClose={() => setShowIOSGuide(false)}
      />
    </div>
  );
};

export default SettingsView;
