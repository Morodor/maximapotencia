import React, { useState } from 'react';
import { useApp } from '../../context/AppContext';
import { 
  Crown, 
  ShieldCheck, 
  ShieldAlert, 
  Users, 
  Rocket, 
  Megaphone, 
  Database, 
  Plus, 
  Edit3, 
  Trash2, 
  Check, 
  X, 
  Search, 
  KeyRound, 
  Download, 
  Sparkles, 
  ExternalLink, 
  Smartphone, 
  RefreshCw, 
  Activity, 
  AlertTriangle, 
  CheckCircle2, 
  Layers, 
  BarChart3,
  Calendar,
  Lock,
  Mail,
  UserCheck,
  Building2
} from 'lucide-react';
import { GROUP_COLORS } from '../athletes/GroupManagementModal';
import { DEFAULT_APK_URL, CURRENT_APP_VERSION } from '../../utils/updateManager';
import { DEFAULT_GYM_ID } from '../../config/firebase';
import { UserAvatar } from '../common/UserAvatar';

export const AdminView = () => {
  const { 
    currentUser, 
    isSuperAdmin, 
    coaches, 
    registeredUsers = [],
    registeredGyms = [],
    activeGymId,
    switchGym,
    groups, 
    athletes, 
    sessions, 
    rmRecords, 
    powerRecords, 
    exercises,
    addCoach, 
    updateCoach, 
    deleteCoach, 
    assignUserRoleAndGym,
    removeUserGymMembership,
    createOrUpdateGym,
    createMyGym,
    deleteRegisteredUser,
    publishAppUpdate, 
    appUpdateInfo, 
    currentAppVersion, 
    updateAnnouncement,
    showNotification,
    setCurrentPanel
  } = useApp();

  const [activeTab, setActiveTab] = useState('users'); // 'users' | 'release' | 'broadcast' | 'telemetry'

  // ==================== ESTADO TAB 1: USUARIOS & GIMNASIOS ====================
  const [searchTerm, setSearchTerm] = useState('');
  const [roleFilter, setRoleFilter] = useState('all');
  const [gymFilter, setGymFilter] = useState('all');
  const [isEditingUser, setIsEditingUser] = useState(false);
  const [editingCoachId, setEditingCoachId] = useState(null);
  const [editingUserUid, setEditingUserUid] = useState(null);
  const [editingOldGymId, setEditingOldGymId] = useState(null);

  // Formulario Usuario / Entrenador
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [role, setRole] = useState('coach'); // 'super_admin' | 'head_coach' | 'coach' | 'assistant' | 'pending'
  const [targetGymId, setTargetGymId] = useState(DEFAULT_GYM_ID);
  const [newGymName, setNewGymName] = useState('');
  const [isCreatingNewGym, setIsCreatingNewGym] = useState(false);
  const [title, setTitle] = useState('');
  const [pin, setPin] = useState('');
  const [color, setColor] = useState(GROUP_COLORS[1].hex);
  const [assignedGroupIds, setAssignedGroupIds] = useState([]);
  const [canViewAllAthletes, setCanViewAllAthletes] = useState(false);
  const [status, setStatus] = useState('active'); // 'active' | 'suspended'
  const [linkedAthleteId, setLinkedAthleteId] = useState('');
  const [autoCreateAthlete, setAutoCreateAthlete] = useState(true);
  const [userToDelete, setUserToDelete] = useState(null);

  // Estado Tab Gimnasios
  const [showCreateGymForm, setShowCreateGymForm] = useState(false);
  const [gymFormName, setGymFormName] = useState('');
  const [gymFormDesc, setGymFormDesc] = useState('');

  // ==================== ESTADO TAB 2: VERSIONES ====================
  const [releaseVersion, setReleaseVersion] = useState(CURRENT_APP_VERSION);
  const [releaseNotes, setReleaseNotes] = useState(
    appUpdateInfo?.releaseNotes || 
    '• Panel de Super Administrador Oficial integrado.\n• Gestión centralizada de usuarios, roles y permisos.\n• Acceso y registro con Google unificado en maximapotencia.web.app y Android.\n• Comunicados globales para la comunidad del gimnasio.'
  );
  const [downloadUrl, setDownloadUrl] = useState(appUpdateInfo?.downloadUrl || DEFAULT_APK_URL);
  const [isMandatory, setIsMandatory] = useState(Boolean(appUpdateInfo?.mandatory));
  const [publishing, setPublishing] = useState(false);

  // ==================== ESTADO TAB 3: COMUNICADOS ====================
  const [broadcastActive, setBroadcastActive] = useState(Boolean(appUpdateInfo?.announcement?.active));
  const [broadcastTitle, setBroadcastTitle] = useState(appUpdateInfo?.announcement?.title || '¡Nuevo Torneo de Fuerza y Potencia VBT!');
  const [broadcastMessage, setBroadcastMessage] = useState(
    appUpdateInfo?.announcement?.message || 
    'Este fin de semana realizaremos evaluaciones de 1RM y velocidad media propulsiva (VBT). Revisa tu cuadrilla asignada y prepárate con tu entrenador.'
  );
  const [broadcastType, setBroadcastType] = useState(appUpdateInfo?.announcement?.type || 'trophy');
  const [savingBroadcast, setSavingBroadcast] = useState(false);

  // Protección de acceso estricta para Super Admin
  if (!isSuperAdmin) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[60vh] p-6 text-center animate-in fade-in">
        <div className="w-16 h-16 rounded-3xl bg-red-600/20 border-2 border-red-500/40 text-red-500 flex items-center justify-center mb-4 shadow-xl shadow-red-950/50">
          <ShieldAlert className="w-8 h-8 text-red-500" />
        </div>
        <h2 className="text-xl font-bold text-white mb-2">Acceso Restringido</h2>
        <p className="text-sm text-slate-400 max-w-md mb-6 leading-relaxed">
          Esta consola está reservada exclusivamente para el <strong>Super Administrador General</strong> (bayron.quezada@gmail.com).
        </p>
        <button
          onClick={() => setCurrentPanel('dashboard')}
          className="px-5 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-white text-xs font-bold border border-slate-700 transition-all"
        >
          Volver al Inicio
        </button>
      </div>
    );
  }

  // ==================== MANEJADORES DE USUARIOS ====================
  const handleOpenCreateUser = () => {
    setEditingCoachId(null);
    setEditingUserUid(null);
    setEditingOldGymId(null);
    setName('');
    setEmail('');
    setRole('coach');
    setTargetGymId(activeGymId || DEFAULT_GYM_ID);
    setIsCreatingNewGym(false);
    setNewGymName('');
    setTitle('Entrenador de Cuadrilla');
    setPin('');
    setColor(GROUP_COLORS[Math.floor(Math.random() * GROUP_COLORS.length)].hex);
    setAssignedGroupIds([]);
    setCanViewAllAthletes(false);
    setStatus('active');
    setLinkedAthleteId('');
    setAutoCreateAthlete(true);
    setIsEditingUser(true);
  };

  const handleOpenEditUser = (userObj) => {
    setEditingCoachId(userObj.coachId || (userObj.isRegisteredOnly ? null : userObj.id));
    setEditingUserUid(userObj.uid || null);
    setEditingOldGymId(userObj.assignedGymId || activeGymId || DEFAULT_GYM_ID);
    setName(userObj.name || userObj.displayName || '');
    setEmail(userObj.email || '');
    setRole(userObj.role || 'pending');
    setTargetGymId(userObj.assignedGymId || activeGymId || DEFAULT_GYM_ID);
    setIsCreatingNewGym(false);
    setNewGymName('');
    setTitle(userObj.title || '');
    setPin(userObj.pin || '');
    setColor(userObj.color || GROUP_COLORS[1].hex);
    setAssignedGroupIds(userObj.assignedGroupIds || []);
    setCanViewAllAthletes(userObj.canViewAllAthletes || false);
    setStatus(userObj.status || 'active');
    const matchedAth = athletes.find(a =>
      a.id === userObj.linkedAthleteId ||
      (userObj.uid && a.uid === userObj.uid) ||
      (userObj.email && a.email?.toLowerCase().trim() === userObj.email.toLowerCase().trim())
    );
    setLinkedAthleteId(userObj.linkedAthleteId || matchedAth?.id || '');
    setAutoCreateAthlete(true);
    setIsEditingUser(true);
  };

  const handleSaveUser = async (e) => {
    e.preventDefault();
    if (!name.trim()) return;

    let finalGymId = targetGymId;
    let finalGymName = registeredGyms.find(g => g.id === targetGymId)?.name || (targetGymId === DEFAULT_GYM_ID ? 'Gimnasio Principal (Máxima Potencia)' : targetGymId);

    if (isCreatingNewGym && newGymName.trim()) {
      const slug = newGymName.trim().toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '');
      const createdId = await createOrUpdateGym({
        id: slug || `gym_${Date.now()}`,
        name: newGymName.trim()
      });
      if (createdId) {
        finalGymId = createdId;
        finalGymName = newGymName.trim();
      }
    }

    let ok = false;
    if (editingUserUid || email.trim()) {
      ok = await assignUserRoleAndGym({
        uid: editingUserUid,
        email: email.trim().toLowerCase(),
        displayName: name.trim(),
        gymId: finalGymId,
        gymName: finalGymName,
        oldGymId: editingOldGymId,
        role,
        title: title.trim(),
        pin: pin.trim(),
        color,
        assignedGroupIds: (role === 'head_coach' || role === 'super_admin' || role === 'athlete') ? [] : assignedGroupIds,
        canViewAllAthletes: (role === 'head_coach' || role === 'super_admin') ? true : (role === 'athlete' ? false : canViewAllAthletes),
        status,
        linkedAthleteId,
        autoCreateAthlete
      });
    } else if (editingCoachId) {
      ok = await updateCoach(editingCoachId, {
        name: name.trim(),
        email: email.trim().toLowerCase(),
        role,
        title: title.trim() || (role === 'head_coach' ? 'Head Coach' : role === 'super_admin' ? 'Super Admin' : 'Entrenador de Cuadrilla'),
        pin: pin.trim(),
        color,
        assignedGroupIds: (role === 'head_coach' || role === 'super_admin' || role === 'athlete') ? [] : assignedGroupIds,
        canViewAllAthletes: (role === 'head_coach' || role === 'super_admin') ? true : (role === 'athlete' ? false : canViewAllAthletes),
        status,
        linkedAthleteId,
        autoCreateAthlete
      });
    } else {
      ok = await addCoach({
        name: name.trim(),
        email: email.trim().toLowerCase(),
        role,
        title: title.trim() || (role === 'head_coach' ? 'Head Coach' : 'Entrenador de Cuadrilla'),
        pin: pin.trim(),
        color,
        assignedGroupIds: (role === 'head_coach' || role === 'super_admin' || role === 'athlete') ? [] : assignedGroupIds,
        canViewAllAthletes: (role === 'head_coach' || role === 'super_admin') ? true : (role === 'athlete' ? false : canViewAllAthletes),
        status,
        linkedAthleteId,
        autoCreateAthlete
      });
    }

    if (ok) {
      setIsEditingUser(false);
    }
  };

  const handleDeleteUser = async () => {
    if (!userToDelete) return;
    let ok = false;
    if (userToDelete.coachId) {
      ok = await deleteCoach(userToDelete.coachId);
    }
    if (userToDelete.uid) {
      ok = await deleteRegisteredUser(userToDelete.uid);
    } else if (!userToDelete.coachId && userToDelete.id) {
      ok = await deleteCoach(userToDelete.id);
    }
    if (ok) {
      setUserToDelete(null);
    }
  };

  // ==================== MANEJADOR DE ACTUALIZACIONES ====================
  const handlePublishRelease = async (e) => {
    e.preventDefault();
    if (!releaseVersion.trim()) return;

    setPublishing(true);
    const ok = await publishAppUpdate({
      latestVersion: releaseVersion.trim(),
      releaseNotes: releaseNotes.trim(),
      downloadUrl: downloadUrl.trim() || DEFAULT_APK_URL,
      mandatory: isMandatory
    });
    setPublishing(false);
  };

  // ==================== MANEJADOR DE COMUNICADOS ====================
  const handleSaveBroadcast = async (e) => {
    e.preventDefault();
    setSavingBroadcast(true);

    const announcementPayload = {
      id: `announcement_${Date.now()}`,
      active: broadcastActive,
      title: broadcastTitle.trim(),
      message: broadcastMessage.trim(),
      type: broadcastType,
      date: new Date().toLocaleDateString('es-CL', { day: '2-digit', month: 'short', year: 'numeric' }),
      author: currentUser?.displayName || currentUser?.email || 'Super Admin'
    };

    await updateAnnouncement(announcementPayload);
    setSavingBroadcast(false);
  };

  // ==================== EXPORTACIÓN TOTAL DE RESPALDO ====================
  const handleExportFullBackup = () => {
    const fullBackup = {
      exportedAt: new Date().toISOString(),
      systemVersion: currentAppVersion,
      superAdmin: currentUser?.email,
      counts: {
        athletes: athletes.length,
        groups: groups.length,
        coaches: coaches.length,
        sessions: sessions.length,
        rmRecords: rmRecords.length,
        powerRecords: powerRecords.length,
        exercises: exercises.length
      },
      data: {
        athletes,
        groups,
        coaches,
        sessions,
        rmRecords,
        powerRecords,
        exercises
      }
    };

    const blob = new Blob([JSON.stringify(fullBackup, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `backup_maxima_potencia_total_${new Date().toISOString().split('T')[0]}.json`;
    a.click();
    URL.revokeObjectURL(url);
    showNotification('Copia de seguridad completa generada y descargada.');
  };

  // Combinar directorio global de usuarios registrados + coaches del gimnasio activo
  const unifiedUsers = (() => {
    const map = new Map();

    // 1. Añadir todos los usuarios globales que han iniciado sesión con Google o Correo
    registeredUsers.forEach(u => {
      const key = (u.email || u.uid || u.id).toLowerCase().trim();
      const matchedCoach = coaches.find(c =>
        (u.uid && c.uid === u.uid) ||
        (u.email && c.email && c.email.toLowerCase().trim() === u.email.toLowerCase().trim())
      );
      map.set(key, {
        id: u.uid || u.id,
        uid: u.uid || u.id,
        coachId: matchedCoach?.id || null,
        name: matchedCoach?.name || u.displayName || u.email?.split('@')[0] || 'Usuario',
        nickname: u.nickname || matchedCoach?.nickname || '',
        avatarType: u.avatarType || matchedCoach?.avatarType || (u.avatarUrl || u.photoURL ? 'photo' : 'initials'),
        avatarUrl: u.avatarUrl || matchedCoach?.avatarUrl || '',
        avatarPreset: u.avatarPreset || matchedCoach?.avatarPreset || '',
        photoURL: u.photoURL || matchedCoach?.photoURL || '',
        specialty: u.specialty || matchedCoach?.specialty || '',
        certification: u.certification || matchedCoach?.certification || '',
        email: u.email || '',
        role: matchedCoach?.role || u.role || 'pending',
        title: matchedCoach?.title || u.title || (u.role === 'pending' ? 'Nuevo Usuario (Sin Rol)' : 'Entrenador'),
        pin: matchedCoach?.pin || '',
        color: u.color || matchedCoach?.color || '#3b82f6',
        assignedGroupIds: matchedCoach?.assignedGroupIds || [],
        canViewAllAthletes: matchedCoach?.canViewAllAthletes ?? false,
        status: matchedCoach?.status || u.status || 'active',
        assignedGymId: u.assignedGymId || DEFAULT_GYM_ID,
        assignedGymName: u.assignedGymName || registeredGyms.find(g => g.id === (u.assignedGymId || DEFAULT_GYM_ID))?.name || (u.assignedGymId === DEFAULT_GYM_ID || !u.assignedGymId ? 'Gimnasio Principal' : u.assignedGymId),
        gymMemberships: u.gymMemberships || {},
        linkedAthleteId: u.linkedAthleteId || '',
        linkedAthleteName: u.linkedAthleteName || '',
        provider: u.provider || 'google',
        isRegisteredUser: true
      });
    });

    // 2. Añadir coaches manuales del gimnasio activo que no estén aún en registeredUsers
    const hasBayronInMap = Array.from(map.values()).some(u => u.email?.toLowerCase().includes('bayron.quezada'));
    coaches.forEach(c => {
      // Evitar tarjeta duplicada de ficha legacy "Bayron Quezada" sin correo cuando ya existe el Super Admin autenticado
      if (!c.email && hasBayronInMap && c.name?.toLowerCase().includes('bayron')) {
        return;
      }
      const key = (c.email || c.id).toLowerCase().trim();
      if (!map.has(key)) {
        map.set(key, {
          ...c,
          coachId: c.id,
          uid: c.uid || null,
          assignedGymId: activeGymId || DEFAULT_GYM_ID,
          assignedGymName: registeredGyms.find(g => g.id === (activeGymId || DEFAULT_GYM_ID))?.name || (activeGymId === DEFAULT_GYM_ID ? 'Gimnasio Principal' : activeGymId),
          isRegisteredUser: false
        });
      }
    });

    return Array.from(map.values()).sort((a, b) => {
      if (a.role === 'pending' && b.role !== 'pending') return -1;
      if (b.role === 'pending' && a.role !== 'pending') return 1;
      return (a.name || '').localeCompare(b.name || '');
    });
  })();

  // Filtrado de usuarios
  const filteredUsers = unifiedUsers.filter(c => {
    const matchesSearch = 
      (c.name || '').toLowerCase().includes(searchTerm.toLowerCase()) ||
      (c.email || '').toLowerCase().includes(searchTerm.toLowerCase()) ||
      (c.title || '').toLowerCase().includes(searchTerm.toLowerCase()) ||
      (c.assignedGymName || '').toLowerCase().includes(searchTerm.toLowerCase());
    
    const matchesRole = roleFilter === 'all'
      ? true
      : roleFilter === 'suspended'
        ? c.status === 'suspended'
        : c.role === roleFilter;

    const matchesGym = gymFilter === 'all' ? true : c.assignedGymId === gymFilter;

    return matchesSearch && matchesRole && matchesGym;
  });

  const pendingCount = unifiedUsers.filter(u => u.role === 'pending').length;

  return (
    <div className="space-y-6 pb-12 animate-in fade-in duration-200">
      {/* Cabecera Principal Super Admin */}
      <div className="relative overflow-hidden bg-gradient-to-r from-slate-900 via-slate-900 to-amber-950/40 border border-amber-500/30 rounded-3xl p-6 sm:p-8 shadow-2xl">
        <div className="absolute top-0 right-0 w-96 h-96 bg-amber-500/5 rounded-full blur-3xl pointer-events-none" />

        <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div className="flex items-start sm:items-center gap-4">
            <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-amber-500 to-amber-700 flex items-center justify-center text-slate-950 font-black shadow-lg shadow-amber-950/50 shrink-0">
              <Crown className="w-8 h-8 text-slate-950 fill-slate-950" />
            </div>
            <div>
              <div className="flex items-center gap-2 flex-wrap mb-1">
                <span className="text-[10px] font-black uppercase tracking-wider bg-amber-500/20 text-amber-300 border border-amber-500/40 px-2.5 py-0.5 rounded-full">
                  Super Admin Console
                </span>
                <span className="text-[10px] font-mono text-slate-400 bg-slate-800/80 px-2 py-0.5 rounded-full border border-slate-700/60">
                  v{currentAppVersion || '2.5.14'} Pro
                </span>
              </div>
              <h1 className="text-xl sm:text-2xl font-black text-white tracking-tight">
                Panel de Control & Administración General
              </h1>
              <p className="text-xs text-slate-400 mt-1 max-w-xl">
                Supervisión centralizada de usuarios, sincronización en tiempo real, control de versiones OTA y políticas de acceso.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <div className="bg-slate-950/80 border border-slate-800 px-3.5 py-2 rounded-2xl text-right">
              <span className="text-[10px] uppercase font-bold text-slate-500 block">Identidad Activa</span>
              <span className="text-xs font-bold text-amber-300 font-mono truncate block max-w-[200px]">
                {currentUser?.email}
              </span>
            </div>
          </div>
        </div>

        {/* Barra de Pestañas Super Admin */}
        <div className="mt-8 pt-4 border-t border-slate-800 flex items-center gap-2 overflow-x-auto custom-scrollbar">
          <button
            onClick={() => setActiveTab('users')}
            className={`flex items-center gap-2 px-4 py-2.5 rounded-2xl text-xs font-bold transition-all shrink-0 ${
              activeTab === 'users'
                ? 'bg-amber-500 text-slate-950 shadow-lg shadow-amber-950/30'
                : 'text-slate-400 hover:text-white hover:bg-slate-800/60'
            }`}
          >
            <Users className="w-4 h-4" />
            <span>Usuarios & Roles ({unifiedUsers.length})</span>
            {pendingCount > 0 && (
              <span className="px-1.5 py-0.2 rounded-full bg-red-600 text-white text-[10px] font-black animate-pulse">
                {pendingCount} nuevos
              </span>
            )}
          </button>

          <button
            onClick={() => setActiveTab('gyms')}
            className={`flex items-center gap-2 px-4 py-2.5 rounded-2xl text-xs font-bold transition-all shrink-0 ${
              activeTab === 'gyms'
                ? 'bg-amber-500 text-slate-950 shadow-lg shadow-amber-950/30'
                : 'text-slate-400 hover:text-white hover:bg-slate-800/60'
            }`}
          >
            <Building2 className="w-4 h-4" />
            <span>Gimnasios & Sedes ({Math.max(1, registeredGyms.length)})</span>
          </button>

          <button
            onClick={() => setActiveTab('release')}
            className={`flex items-center gap-2 px-4 py-2.5 rounded-2xl text-xs font-bold transition-all shrink-0 ${
              activeTab === 'release'
                ? 'bg-amber-500 text-slate-950 shadow-lg shadow-amber-950/30'
                : 'text-slate-400 hover:text-white hover:bg-slate-800/60'
            }`}
          >
            <Rocket className="w-4 h-4" />
            <span>Lanzamiento de Versiones</span>
          </button>

          <button
            onClick={() => setActiveTab('broadcast')}
            className={`flex items-center gap-2 px-4 py-2.5 rounded-2xl text-xs font-bold transition-all shrink-0 ${
              activeTab === 'broadcast'
                ? 'bg-amber-500 text-slate-950 shadow-lg shadow-amber-950/30'
                : 'text-slate-400 hover:text-white hover:bg-slate-800/60'
            }`}
          >
            <Megaphone className="w-4 h-4" />
            <span>Comunicados Oficiales</span>
            {appUpdateInfo?.announcement?.active && (
              <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
            )}
          </button>

          <button
            onClick={() => setActiveTab('telemetry')}
            className={`flex items-center gap-2 px-4 py-2.5 rounded-2xl text-xs font-bold transition-all shrink-0 ${
              activeTab === 'telemetry'
                ? 'bg-amber-500 text-slate-950 shadow-lg shadow-amber-950/30'
                : 'text-slate-400 hover:text-white hover:bg-slate-800/60'
            }`}
          >
            <Database className="w-4 h-4" />
            <span>Métricas & Respaldo Total</span>
          </button>
        </div>
      </div>

      {/* ========================================================= */}
      {/* TAB 1: GESTIÓN DE USUARIOS, ROLES & GIMNASIOS             */}
      {/* ========================================================= */}
      {activeTab === 'users' && (
        <div className="space-y-4 animate-in fade-in">
          {/* Resumen Rápido de Usuarios */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
            <div className="bg-slate-900/90 border border-slate-800 rounded-2xl p-3">
              <span className="text-[10px] uppercase font-bold text-slate-400 block">Total Usuarios</span>
              <span className="text-lg font-black text-white font-mono">{unifiedUsers.length}</span>
            </div>
            <div className={`border rounded-2xl p-3 ${pendingCount > 0 ? 'bg-amber-950/25 border-amber-500/40' : 'bg-slate-900/90 border-slate-800'}`}>
              <span className="text-[10px] uppercase font-bold text-amber-400 block">Sin Rol / Nuevos</span>
              <span className="text-lg font-black text-amber-300 font-mono">{pendingCount}</span>
            </div>
            <div className="bg-slate-900/90 border border-slate-800 rounded-2xl p-3">
              <span className="text-[10px] uppercase font-bold text-red-400 block">Head Coaches</span>
              <span className="text-lg font-black text-white font-mono">
                {unifiedUsers.filter(u => u.role === 'head_coach' || u.role === 'super_admin').length}
              </span>
            </div>
            <div className="bg-slate-900/90 border border-slate-800 rounded-2xl p-3">
              <span className="text-[10px] uppercase font-bold text-emerald-400 block">Entrenadores</span>
              <span className="text-lg font-black text-white font-mono">
                {unifiedUsers.filter(u => u.role === 'coach' || u.role === 'assistant').length}
              </span>
            </div>
          </div>

          {/* Selector de Gimnasio Activo para Supervisión */}
          <div className="bg-slate-900/90 border border-amber-500/20 rounded-2xl p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <Database className="w-4 h-4 text-amber-400 shrink-0" />
              <div className="text-xs">
                <span className="text-slate-400">Gimnasio en vista: </span>
                <strong className="text-white">
                  {registeredGyms.find(g => g.id === activeGymId)?.name || (activeGymId === DEFAULT_GYM_ID ? 'Gimnasio Principal (Máxima Potencia)' : activeGymId)}
                </strong>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <select
                value={activeGymId || DEFAULT_GYM_ID}
                onChange={(e) => switchGym(e.target.value)}
                className="bg-slate-800 border border-slate-700 rounded-xl py-1.5 px-3 text-xs text-white font-semibold focus:outline-none focus:ring-2 focus:ring-amber-500"
              >
                <option value={DEFAULT_GYM_ID}>Gimnasio Principal ({DEFAULT_GYM_ID.slice(0, 6)}...)</option>
                {registeredGyms.filter(g => g.id !== DEFAULT_GYM_ID).map(g => (
                  <option key={g.id} value={g.id}>{g.name} ({g.id})</option>
                ))}
              </select>
            </div>
          </div>

          {/* Barra de Filtros y Acción */}
          <div className="flex flex-col lg:flex-row items-stretch lg:items-center justify-between gap-3 bg-slate-900 border border-slate-800 p-4 rounded-2xl">
            <div className="flex flex-wrap items-center gap-2.5 flex-1">
              <div className="relative flex-1 min-w-[200px] max-w-sm">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  placeholder="Buscar por nombre, correo o gimnasio..."
                  className="w-full bg-slate-800 border border-slate-700 rounded-xl py-2 pl-9 pr-3 text-xs text-white placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-amber-500"
                />
              </div>

              <select
                value={roleFilter}
                onChange={(e) => setRoleFilter(e.target.value)}
                className="bg-slate-800 border border-slate-700 rounded-xl py-2 px-3 text-xs text-slate-300 focus:outline-none focus:ring-2 focus:ring-amber-500"
              >
                <option value="all">Todos los roles</option>
                <option value="pending">Sin rol / Pendientes ({pendingCount})</option>
                <option value="head_coach">Head Coach</option>
                <option value="coach">Entrenador</option>
                <option value="assistant">Asistente</option>
                <option value="athlete">Atleta</option>
                <option value="suspended">Suspendidos</option>
              </select>

              <select
                value={gymFilter}
                onChange={(e) => setGymFilter(e.target.value)}
                className="bg-slate-800 border border-slate-700 rounded-xl py-2 px-3 text-xs text-slate-300 focus:outline-none focus:ring-2 focus:ring-amber-500"
              >
                <option value="all">Todos los gimnasios</option>
                <option value={DEFAULT_GYM_ID}>Mi Gimnasio Principal</option>
                {registeredGyms.filter(g => g.id !== DEFAULT_GYM_ID).map(g => (
                  <option key={g.id} value={g.id}>{g.name}</option>
                ))}
              </select>
            </div>

            <div className="flex items-center gap-2 px-3 py-2 rounded-xl bg-slate-950/70 border border-slate-800 text-[11px] text-slate-400 shrink-0">
              <UserCheck className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
              <span>Los usuarios aparecen automáticamente al iniciar sesión con Google</span>
            </div>
          </div>

          {/* Directorio de Usuarios */}
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
            {filteredUsers.map((coach) => {
              const isSuper = coach.email?.toLowerCase().includes('bayron.quezada') || coach.email?.toLowerCase().includes('unchainedfreemusic') || coach.role === 'super_admin';
              const isPending = !isSuper && coach.role === 'pending';
              const isCurrent = currentUser?.email && coach.email && currentUser.email.toLowerCase() === coach.email.toLowerCase();

              return (
                <div 
                  key={coach.id}
                  className={`p-5 rounded-2xl border transition-all flex flex-col justify-between gap-4 ${
                    isSuper 
                      ? 'bg-gradient-to-br from-slate-900 via-slate-900 to-amber-950/20 border-amber-500/40 shadow-lg' 
                      : isPending
                      ? 'bg-gradient-to-br from-slate-900 to-red-950/20 border-amber-500/50 shadow-md'
                      : coach.status === 'suspended'
                      ? 'bg-slate-950/60 border-red-950/40 opacity-70'
                      : 'bg-slate-900/90 border-slate-800 hover:border-slate-700'
                  }`}
                >
                  <div>
                    <div className="flex items-start justify-between gap-3 mb-3">
                      <div className="flex items-center gap-3 min-w-0">
                        <UserAvatar
                          profile={coach}
                          name={coach.name}
                          email={coach.email}
                          color={coach.color}
                          size="lg"
                          showCrown={isSuper}
                        />
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <h4 className="text-sm font-bold text-white truncate">{coach.name}</h4>
                            {coach.nickname && (
                              <span className="text-[10px] text-amber-300 font-mono truncate">
                                @{coach.nickname}
                              </span>
                            )}
                            {isCurrent && (
                              <span className="text-[9px] bg-emerald-500/20 text-emerald-400 border border-emerald-500/40 px-1.5 py-0.2 rounded font-bold">
                                Tú
                              </span>
                            )}
                          </div>
                          <p className="text-xs text-slate-400 truncate">
                            {coach.title || 'Usuario'}
                            {coach.specialty ? ` • ${coach.specialty}` : ''}
                          </p>
                        </div>
                      </div>

                      <span className={`text-[10px] font-black uppercase tracking-wider px-2 py-0.5 rounded-full border shrink-0 ${
                        isSuper
                          ? 'bg-amber-500/20 text-amber-300 border-amber-500/40'
                          : isPending
                          ? 'bg-amber-500/20 text-amber-300 border-amber-500/50 animate-pulse'
                          : coach.role === 'head_coach'
                          ? 'bg-red-500/20 text-red-300 border-red-500/40'
                          : coach.role === 'assistant'
                          ? 'bg-blue-500/20 text-blue-300 border-blue-500/40'
                          : coach.role === 'athlete'
                          ? 'bg-cyan-500/20 text-cyan-300 border-cyan-500/40'
                          : 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40'
                      }`}>
                        {isSuper ? 'Super Admin' : isPending ? 'Sin Rol' : coach.role === 'head_coach' ? 'Head Coach' : coach.role === 'assistant' ? 'Asistente' : coach.role === 'athlete' ? 'Atleta' : 'Entrenador'}
                      </span>
                    </div>

                    {/* Detalles de cuenta */}
                    <div className="space-y-1.5 pt-2 border-t border-slate-800/80 text-xs text-slate-400">
                      <div className="flex items-center gap-2 truncate">
                        <Mail className="w-3.5 h-3.5 text-slate-500 shrink-0" />
                        <span className="truncate font-mono">
                          {coach.email || <span className="text-slate-600 italic">Sin correo vinculado</span>}
                        </span>
                      </div>

                      <div className="flex items-start gap-2">
                        <Database className="w-3.5 h-3.5 text-amber-400 shrink-0 mt-0.5" />
                        {coach.gymMemberships && Object.keys(coach.gymMemberships).length > 1 ? (
                          <div className="flex flex-wrap gap-1 min-w-0">
                            {Object.entries(coach.gymMemberships).map(([gId, mem]) => (
                              <span
                                key={gId}
                                className="inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-full bg-slate-800 text-slate-200 border border-slate-700"
                              >
                                <span className="truncate max-w-[110px]">
                                  {registeredGyms.find(g => g.id === gId)?.name || mem?.gymName || gId}
                                </span>
                                <span className="text-[9px] text-amber-400 uppercase">({mem?.role || 'coach'})</span>
                              </span>
                            ))}
                          </div>
                        ) : (
                          <span className="truncate text-slate-300 font-medium">
                            {coach.assignedGymName || 'Gimnasio Principal'}
                          </span>
                        )}
                      </div>

                      <div className="flex items-center gap-2">
                        <Layers className="w-3.5 h-3.5 text-slate-500 shrink-0" />
                        <span>
                          {coach.role === 'athlete'
                            ? (coach.linkedAthleteName ? `Ficha unificada: ${coach.linkedAthleteName}` : 'Perfil de Atleta')
                            : coach.canViewAllAthletes 
                            ? 'Acceso a todos los atletas' 
                            : `${coach.assignedGroupIds?.length || 0} cuadrillas asignadas`}
                        </span>
                      </div>

                      <div className="flex items-center gap-2">
                        <KeyRound className="w-3.5 h-3.5 text-slate-500 shrink-0" />
                        <span>{coach.pin ? 'PIN de 4 dígitos activado' : 'Sin PIN de protección'}</span>
                      </div>
                    </div>
                  </div>

                  {/* Acciones de gestión */}
                  <div className="flex items-center justify-between gap-2 pt-3 border-t border-slate-800">
                    <span className={`text-[10px] font-bold px-2 py-0.5 rounded-md ${
                      coach.status === 'suspended'
                        ? 'bg-red-950/40 text-red-400 border border-red-800/40'
                        : 'bg-emerald-950/40 text-emerald-400 border border-emerald-800/40'
                    }`}>
                      {coach.status === 'suspended' ? 'Suspendido' : 'Activo'}
                    </span>

                    <div className="flex items-center gap-1.5">
                      <button
                        onClick={() => handleOpenEditUser(coach)}
                        className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-amber-500/15 hover:bg-amber-500/25 border border-amber-500/30 text-amber-300 hover:text-amber-200 text-[11px] font-bold transition-colors"
                        title="Asignar rol, gimnasio y cuadrillas"
                      >
                        <Edit3 className="w-3.5 h-3.5" />
                        <span>Asignar Rol / Gym</span>
                      </button>

                      {!isSuper && (
                        <button
                          onClick={() => setUserToDelete(coach)}
                          className="p-1.5 rounded-lg bg-red-950/40 hover:bg-red-900/60 text-red-400 hover:text-red-300 transition-colors"
                          title="Eliminar usuario"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* ========================================================= */}
      {/* TAB 1B: GESTIÓN DE GIMNASIOS & SEDES                      */}
      {/* ========================================================= */}
      {activeTab === 'gyms' && (
        <div className="space-y-4 animate-in fade-in">
          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h3 className="text-base font-bold text-white flex items-center gap-2">
                <Building2 className="w-5 h-5 text-amber-400" />
                <span>Gimnasios & Sedes Registradas</span>
              </h3>
              <p className="text-xs text-slate-400 mt-0.5">
                Cada gimnasio tiene su propia base de atletas, grupos/cuadrillas, sesiones y registros aislados.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setShowCreateGymForm(!showCreateGymForm)}
              className="flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs shadow-md transition-all active:scale-95 shrink-0"
            >
              <Plus className="w-4 h-4" />
              <span>{showCreateGymForm ? 'Cerrar Formulario' : 'Crear Nuevo Gimnasio'}</span>
            </button>
          </div>

          {showCreateGymForm && (
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                if (!gymFormName.trim()) return;
                const okId = await createMyGym({ name: gymFormName.trim(), description: gymFormDesc.trim() });
                if (okId) {
                  setGymFormName('');
                  setGymFormDesc('');
                  setShowCreateGymForm(false);
                }
              }}
              className="bg-slate-900 border border-amber-500/40 rounded-2xl p-5 space-y-3 animate-in fade-in"
            >
              <h4 className="text-sm font-bold text-amber-300">Nuevo Gimnasio / Club</h4>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-bold text-slate-300 uppercase mb-1">Nombre del Gimnasio</label>
                  <input
                    type="text"
                    required
                    value={gymFormName}
                    onChange={(e) => setGymFormName(e.target.value)}
                    placeholder="Ej. Club Halterofilia Norte"
                    className="w-full bg-slate-800 border border-slate-700 rounded-xl px-3.5 py-2.5 text-white text-xs focus:outline-none focus:ring-2 focus:ring-amber-500"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-slate-300 uppercase mb-1">Descripción / Ciudad (Opcional)</label>
                  <input
                    type="text"
                    value={gymFormDesc}
                    onChange={(e) => setGymFormDesc(e.target.value)}
                    placeholder="Ej. Sede Santiago Centro"
                    className="w-full bg-slate-800 border border-slate-700 rounded-xl px-3.5 py-2.5 text-white text-xs focus:outline-none focus:ring-2 focus:ring-amber-500"
                  />
                </div>
              </div>
              <div className="flex justify-end gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setShowCreateGymForm(false)}
                  className="px-4 py-2 rounded-xl bg-slate-800 text-slate-300 text-xs font-bold"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-bold shadow"
                >
                  Crear y Abrir Gimnasio
                </button>
              </div>
            </form>
          )}

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {(registeredGyms.length > 0 ? registeredGyms : [{ id: DEFAULT_GYM_ID, name: 'Gimnasio Principal (Máxima Potencia)', isDefault: true }]).map((gym) => {
              const isActive = activeGymId === gym.id;
              const gymUsersCount = unifiedUsers.filter(u => u.assignedGymId === gym.id).length;
              return (
                <div
                  key={gym.id}
                  className={`p-5 rounded-2xl border transition-all flex flex-col justify-between gap-4 ${
                    isActive
                      ? 'bg-gradient-to-br from-slate-900 to-amber-950/20 border-amber-500/50 shadow-lg'
                      : 'bg-slate-900/90 border-slate-800 hover:border-slate-700'
                  }`}
                >
                  <div className="space-y-2">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <h4 className="text-sm font-bold text-white">{gym.name}</h4>
                        <p className="text-[11px] font-mono text-slate-500 mt-0.5 break-all">ID: {gym.id}</p>
                      </div>
                      <span className={`inline-flex items-center justify-center text-center whitespace-nowrap shrink-0 text-[10px] font-black uppercase px-2.5 py-0.5 rounded-full border ${
                        isActive
                          ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40'
                          : 'bg-slate-800 text-slate-400 border-slate-700'
                      }`}>
                        {isActive ? 'Activo ahora' : gym.isDefault ? 'Principal' : 'Sede'}
                      </span>
                    </div>
                    {gym.description && <p className="text-xs text-slate-400">{gym.description}</p>}
                    <div className="flex items-center gap-4 text-[11px] text-slate-400 pt-1">
                      <span>👥 {gymUsersCount} usuario(s) asignado(s)</span>
                      {gym.ownerEmail && <span className="truncate font-mono">Admin: {gym.ownerEmail}</span>}
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 pt-3 border-t border-slate-800">
                    {!isActive ? (
                      <button
                        type="button"
                        onClick={() => switchGym(gym.id)}
                        className="flex-1 py-2 px-3 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs transition-all"
                      >
                        Abrir / Supervisar Gimnasio
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setCurrentPanel('athletes')}
                        className="flex-1 py-2 px-3 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs transition-all"
                      >
                        Gestionar Atletas y Grupos
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* ========================================================= */}
      {/* TAB 2: LANZAMIENTO DE VERSIONES                          */}
      {/* ========================================================= */}
      {activeTab === 'release' && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 animate-in fade-in">
          {/* Formulario de Lanzamiento */}
          <div className="lg:col-span-2 bg-slate-900 border border-slate-800 rounded-2xl p-6 space-y-5">
            <div className="flex items-center gap-3 pb-4 border-b border-slate-800">
              <div className="w-10 h-10 rounded-xl bg-amber-500/20 text-amber-400 flex items-center justify-center">
                <Rocket className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-base font-bold text-white">Publicar Nueva Versión en la Nube</h3>
                <p className="text-xs text-slate-400">
                  Notifica automáticamente a todos los dispositivos (Android y Web) para actualizar.
                </p>
              </div>
            </div>

            <form onSubmit={handlePublishRelease} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-[11px] font-bold text-slate-300 uppercase mb-1">
                    Número de Versión (SemVer)
                  </label>
                  <input
                    type="text"
                    required
                    value={releaseVersion}
                    onChange={(e) => setReleaseVersion(e.target.value)}
                    placeholder="2.5.14"
                    className="w-full bg-slate-800 border border-slate-700 rounded-xl px-3.5 py-2.5 text-white text-xs font-mono focus:outline-none focus:ring-2 focus:ring-amber-500"
                  />
                  <span className="text-[10px] text-slate-500 mt-1 block">
                    Instalada en este equipo: <strong>v{currentAppVersion}</strong>
                  </span>
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-slate-300 uppercase mb-1">
                    URL de Descarga APK Directo
                  </label>
                  <input
                    type="url"
                    required
                    value={downloadUrl}
                    onChange={(e) => setDownloadUrl(e.target.value)}
                    placeholder="https://github.com/.../Maxima_Potencia.apk"
                    className="w-full bg-slate-800 border border-slate-700 rounded-xl px-3.5 py-2.5 text-white text-xs font-mono focus:outline-none focus:ring-2 focus:ring-amber-500"
                  />
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-bold text-slate-300 uppercase mb-1">
                  Notas del Parche (Qué novedades incluye)
                </label>
                <textarea
                  rows={5}
                  value={releaseNotes}
                  onChange={(e) => setReleaseNotes(e.target.value)}
                  placeholder="• Novedad 1...&#10;• Corrección de bugs..."
                  className="w-full bg-slate-800 border border-slate-700 rounded-xl p-3 text-white text-xs leading-relaxed focus:outline-none focus:ring-2 focus:ring-amber-500 font-sans"
                />
              </div>

              <div className="p-3 rounded-xl bg-slate-950 border border-slate-800 flex items-center justify-between">
                <div>
                  <h4 className="text-xs font-bold text-white">Actualización Obligatoria</h4>
                  <p className="text-[11px] text-slate-400">Si se activa, los usuarios no podrán posponer la instalación.</p>
                </div>
                <input
                  type="checkbox"
                  checked={isMandatory}
                  onChange={(e) => setIsMandatory(e.target.checked)}
                  className="w-4 h-4 accent-amber-500 rounded cursor-pointer"
                />
              </div>

              <button
                type="submit"
                disabled={publishing}
                className="w-full py-3 rounded-xl bg-gradient-to-r from-amber-500 to-amber-600 hover:from-amber-400 hover:to-amber-500 text-slate-950 font-black text-xs shadow-lg shadow-amber-950/40 transition-all active:scale-95 flex items-center justify-center gap-2"
              >
                <Rocket className="w-4 h-4" />
                <span>{publishing ? 'Transmitiendo a todos los dispositivos...' : 'Publicar y Notificar a Todos Ahora'}</span>
              </button>
            </form>
          </div>

          {/* Estado de la Nube */}
          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6 space-y-4">
            <h4 className="text-xs font-bold text-slate-300 uppercase tracking-wider">Estado Remoto en Firestore</h4>

            <div className="p-4 rounded-xl bg-slate-950 border border-slate-800 space-y-2">
              <span className="text-[10px] text-slate-500 font-bold uppercase block">Versión Activa en la Red</span>
              <p className="text-xl font-black text-white font-mono">
                v{appUpdateInfo?.latestVersion || CURRENT_APP_VERSION}
              </p>
              <p className="text-xs text-slate-400">
                Lanzada: {appUpdateInfo?.releaseDate || 'Recientemente'}
              </p>
            </div>

            <div className="text-xs text-slate-400 space-y-2 pt-2">
              <p className="font-semibold text-white">Flujo de Actualización:</p>
              <p className="text-[11px] leading-relaxed">
                1. Al hacer clic en <strong>Publicar</strong>, Firestore emite un evento en tiempo real a todas las tablets y teléfonos activos.
              </p>
              <p className="text-[11px] leading-relaxed">
                2. Si un atleta o entrenador tiene una versión menor, verá el banner superior con opción de actualizar en 1 clic.
              </p>
            </div>
          </div>
        </div>
      )}

      {/* ========================================================= */}
      {/* TAB 3: COMUNICADOS GLOBALES                               */}
      {/* ========================================================= */}
      {activeTab === 'broadcast' && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 animate-in fade-in">
          <div className="lg:col-span-2 bg-slate-900 border border-slate-800 rounded-2xl p-6 space-y-5">
            <div className="flex items-center gap-3 pb-4 border-b border-slate-800">
              <div className="w-10 h-10 rounded-xl bg-cyan-500/20 text-cyan-400 flex items-center justify-center">
                <Megaphone className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-base font-bold text-white">Avisos & Comunicados del Gimnasio</h3>
                <p className="text-xs text-slate-400">
                  Transmite noticias, campeonatos de fuerza, recordatorios o avisos a todos los usuarios.
                </p>
              </div>
            </div>

            <form onSubmit={handleSaveBroadcast} className="space-y-4">
              <div className="p-3 rounded-xl bg-slate-950 border border-slate-800 flex items-center justify-between">
                <div>
                  <h4 className="text-xs font-bold text-white">Banner Comunitario Activo</h4>
                  <p className="text-[11px] text-slate-400">Muestra el comunicado en la pantalla principal de los usuarios.</p>
                </div>
                <input
                  type="checkbox"
                  checked={broadcastActive}
                  onChange={(e) => setBroadcastActive(e.target.checked)}
                  className="w-5 h-5 accent-cyan-500 rounded cursor-pointer"
                />
              </div>

              <div>
                <label className="block text-[11px] font-bold text-slate-300 uppercase mb-1">
                  Estilo / Tipo de Mensaje
                </label>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  {[
                    { id: 'trophy', name: '🏆 Torneo / VBT', color: 'border-amber-500/40 text-amber-300' },
                    { id: 'info', name: '📢 Informativo', color: 'border-cyan-500/40 text-cyan-300' },
                    { id: 'alert', name: '⚠️ Alerta / Urgente', color: 'border-red-500/40 text-red-300' },
                    { id: 'success', name: '🎉 Felicitaciones', color: 'border-emerald-500/40 text-emerald-300' }
                  ].map(t => (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => setBroadcastType(t.id)}
                      className={`p-2.5 rounded-xl border text-xs font-bold transition-all text-center ${
                        broadcastType === t.id
                          ? 'bg-slate-800 border-amber-400 text-white shadow-md'
                          : 'bg-slate-950/60 border-slate-800 text-slate-400 hover:text-white'
                      }`}
                    >
                      {t.name}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-bold text-slate-300 uppercase mb-1">
                  Título del Comunicado
                </label>
                <input
                  type="text"
                  required
                  value={broadcastTitle}
                  onChange={(e) => setBroadcastTitle(e.target.value)}
                  placeholder="Ej. Evaluación de Potencia VBT este Sábado"
                  className="w-full bg-slate-800 border border-slate-700 rounded-xl px-3.5 py-2.5 text-white text-xs font-bold focus:outline-none focus:ring-2 focus:ring-cyan-500"
                />
              </div>

              <div>
                <label className="block text-[11px] font-bold text-slate-300 uppercase mb-1">
                  Mensaje Detallado
                </label>
                <textarea
                  rows={4}
                  required
                  value={broadcastMessage}
                  onChange={(e) => setBroadcastMessage(e.target.value)}
                  placeholder="Detalles del aviso para atletas y entrenadores..."
                  className="w-full bg-slate-800 border border-slate-700 rounded-xl p-3 text-white text-xs leading-relaxed focus:outline-none focus:ring-2 focus:ring-cyan-500 font-sans"
                />
              </div>

              <button
                type="submit"
                disabled={savingBroadcast}
                className="w-full py-3 rounded-xl bg-gradient-to-r from-cyan-600 to-blue-600 hover:from-cyan-500 hover:to-blue-500 text-white font-black text-xs shadow-lg shadow-cyan-950/40 transition-all active:scale-95 flex items-center justify-center gap-2"
              >
                <Megaphone className="w-4 h-4" />
                <span>{savingBroadcast ? 'Guardando en la nube...' : 'Guardar y Transmitir Comunicado'}</span>
              </button>
            </form>
          </div>

          {/* Vista previa en vivo */}
          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6 space-y-4">
            <h4 className="text-xs font-bold text-slate-300 uppercase tracking-wider">Vista Previa en Vivo</h4>
            <p className="text-[11px] text-slate-400">Así es como verán el comunicado tus atletas y entrenadores:</p>

            <div className={`p-4 rounded-2xl border ${
              broadcastType === 'trophy' ? 'bg-amber-950/30 border-amber-500/40' :
              broadcastType === 'alert' ? 'bg-red-950/30 border-red-500/40' :
              broadcastType === 'success' ? 'bg-emerald-950/30 border-emerald-500/40' :
              'bg-blue-950/30 border-cyan-500/40'
            }`}>
              <span className="text-[10px] font-bold uppercase tracking-wider text-amber-400 block mb-1">
                {broadcastType === 'trophy' ? '🏆 Competencia' : broadcastType === 'alert' ? '⚠️ Aviso' : broadcastType === 'success' ? '🎉 Comunidad' : '📢 Comunicado'}
              </span>
              <h5 className="text-sm font-bold text-white mb-1">{broadcastTitle || 'Sin título'}</h5>
              <p className="text-xs text-slate-300 whitespace-pre-line leading-relaxed">{broadcastMessage || 'Sin contenido'}</p>
            </div>
          </div>
        </div>
      )}

      {/* ========================================================= */}
      {/* TAB 4: MÉTRICAS & RESPALDO TOTAL                         */}
      {/* ========================================================= */}
      {activeTab === 'telemetry' && (
        <div className="space-y-6 animate-in fade-in">
          {/* Tarjetas de Métricas */}
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
            {[
              { label: 'Atletas', count: athletes.length, color: 'text-red-400', icon: Users },
              { label: 'Cuadrillas', count: groups.length, color: 'text-amber-400', icon: Layers },
              { label: 'Entrenadores', count: coaches.length, color: 'text-blue-400', icon: ShieldCheck },
              { label: 'Sesiones', count: sessions.length, color: 'text-emerald-400', icon: Activity },
              { label: 'Récords 1RM', count: rmRecords.length, color: 'text-purple-400', icon: BarChart3 },
              { label: 'Potencia VBT', count: powerRecords.length, color: 'text-cyan-400', icon: Sparkles }
            ].map((m, idx) => {
              const Icon = m.icon;
              return (
                <div key={idx} className="bg-slate-900 border border-slate-800 p-4 rounded-2xl text-center">
                  <Icon className={`w-5 h-5 ${m.color} mx-auto mb-1`} />
                  <span className="text-2xl font-black text-white font-mono block">{m.count}</span>
                  <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">{m.label}</span>
                </div>
              );
            })}
          </div>

          {/* Respaldo y Exportación */}
          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6 space-y-4">
            <div className="flex items-center gap-3 pb-3 border-b border-slate-800">
              <div className="w-10 h-10 rounded-xl bg-purple-500/20 text-purple-400 flex items-center justify-center">
                <Database className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-base font-bold text-white">Copia de Seguridad Integral (JSON)</h3>
                <p className="text-xs text-slate-400">
                  Descarga un archivo con toda la base de datos de atletas, récords, sesiones y cuadrillas para resguardo seguro.
                </p>
              </div>
            </div>

            <div className="flex flex-col sm:flex-row items-center justify-between gap-4 pt-2">
              <div className="text-xs text-slate-400 space-y-1">
                <p>• Incluye {athletes.length} atletas, {sessions.length} sesiones completas y {rmRecords.length + powerRecords.length} mediciones biomecánicas.</p>
                <p>• Formato JSON estándar compatible con importación y auditorías de seguridad.</p>
              </div>

              <button
                onClick={handleExportFullBackup}
                className="w-full sm:w-auto flex items-center justify-center gap-2 px-6 py-3 rounded-xl bg-purple-600 hover:bg-purple-500 text-white font-bold text-xs shadow-lg shadow-purple-950/40 transition-all active:scale-95 shrink-0"
              >
                <Download className="w-4 h-4" />
                <span>Descargar Backup Total Ahora</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ========================================================= */}
      {/* MODAL EDITAR / CREAR USUARIO                             */}
      {/* ========================================================= */}
      {isEditingUser && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm animate-in fade-in">
          <div className="bg-slate-900 border border-slate-800 rounded-3xl w-full max-w-lg overflow-hidden shadow-2xl flex flex-col max-h-[92vh]">
            <div className="p-5 border-b border-slate-800 flex items-center justify-between bg-gradient-to-r from-amber-950/40 via-slate-900 to-slate-900">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-2xl bg-amber-500/20 border border-amber-500/40 text-amber-400 flex items-center justify-center font-bold">
                  <UserCheck className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-base font-bold text-white">
                    Asignar Rol y Gimnasio
                  </h3>
                  <p className="text-xs text-slate-400">Permisos del usuario autenticado</p>
                </div>
              </div>
              <button
                onClick={() => setIsEditingUser(false)}
                className="text-slate-400 hover:text-white p-2 rounded-xl bg-slate-800/60 hover:bg-slate-800 transition-colors"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveUser} className="p-6 overflow-y-auto space-y-4 custom-scrollbar">
              {/* Tarjeta de Identidad del Usuario Logueado (Solo Lectura) */}
              <div className="p-3.5 rounded-2xl bg-slate-950 border border-slate-800 flex items-center gap-3">
                <div
                  className="w-11 h-11 rounded-2xl flex items-center justify-center font-black text-sm text-white shrink-0 shadow"
                  style={{ backgroundColor: color || '#3b82f6' }}
                >
                  {name ? name.substring(0, 2).toUpperCase() : 'US'}
                </div>
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-bold text-white truncate">{name || 'Usuario'}</p>
                  <p className="text-xs font-mono text-slate-400 truncate">{email || 'Sin correo'}</p>
                </div>
                <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-400 border border-emerald-500/30 shrink-0">
                  Verificado
                </span>
              </div>

              {/* Selector de Gimnasio Destino (Soporta Multi-Gimnasio) */}
              <div className="p-3.5 rounded-2xl bg-slate-950/80 border border-slate-800 space-y-2.5">
                {editingUserUid && (() => {
                  const liveUser = registeredUsers.find(u => (u.uid || u.id) === editingUserUid);
                  const memEntries = Object.entries(liveUser?.gymMemberships || {});
                  if (memEntries.length === 0) return null;
                  return (
                    <div className="space-y-1.5 pb-2 border-b border-slate-800">
                      <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block">
                        Sedes Actuales ({memEntries.length}) — clic en × para quitar:
                      </span>
                      <div className="flex flex-wrap gap-1.5">
                        {memEntries.map(([gId, mem]) => (
                          <span
                            key={gId}
                            className="inline-flex items-center gap-1.5 text-[11px] font-bold px-2.5 py-1 rounded-xl bg-slate-900 border border-slate-700 text-slate-200"
                          >
                            <span>{registeredGyms.find(g => g.id === gId)?.name || mem?.gymName || gId}</span>
                            <span className="text-[9px] font-mono text-amber-400 uppercase">{mem?.role || 'coach'}</span>
                            <button
                              type="button"
                              onClick={() => removeUserGymMembership({ uid: editingUserUid, email, gymId: gId })}
                              className="text-slate-400 hover:text-red-400 ml-0.5"
                              title="Quitar membresía de esta sede"
                            >
                              <X className="w-3 h-3" />
                            </button>
                          </span>
                        ))}
                      </div>
                    </div>
                  );
                })()}

                <div className="flex items-center justify-between">
                  <label className="block text-[11px] font-bold text-amber-300 uppercase">
                    Añadir / Actualizar Gimnasio
                  </label>
                  <button
                    type="button"
                    onClick={() => setIsCreatingNewGym(!isCreatingNewGym)}
                    className="text-[11px] font-bold text-amber-400 hover:text-amber-300 underline"
                  >
                    {isCreatingNewGym ? 'Elegir existente' : '+ Crear nuevo gimnasio'}
                  </button>
                </div>

                {isCreatingNewGym ? (
                  <input
                    type="text"
                    value={newGymName}
                    onChange={(e) => setNewGymName(e.target.value)}
                    placeholder="Nombre del nuevo gimnasio (Ej. Club Atlético Sur)"
                    className="w-full bg-slate-800 border border-amber-500/40 rounded-xl px-3.5 py-2.5 text-white text-xs focus:outline-none focus:ring-2 focus:ring-amber-500"
                  />
                ) : (
                  <select
                    value={targetGymId}
                    onChange={(e) => setTargetGymId(e.target.value)}
                    className="w-full bg-slate-800 border border-slate-700 rounded-xl px-3.5 py-2.5 text-white text-xs focus:outline-none focus:ring-2 focus:ring-amber-500"
                  >
                    <option value={DEFAULT_GYM_ID}>Mi Gimnasio Principal (Máxima Potencia)</option>
                    {registeredGyms.filter(g => g.id !== DEFAULT_GYM_ID).map(g => (
                      <option key={g.id} value={g.id}>{g.name} ({g.id})</option>
                    ))}
                  </select>
                )}
                <p className="text-[10px] text-slate-500">
                  Un usuario puede ser entrenador o atleta en varios gimnasios a la vez. Guardar añade o actualiza esta sede sin borrar sus otras sedes.
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-bold text-slate-300 uppercase mb-1">Rol en el Gimnasio</label>
                  <select
                    value={role}
                    onChange={(e) => setRole(e.target.value)}
                    className="w-full bg-slate-800 border border-slate-700 rounded-xl px-3.5 py-2.5 text-white text-xs focus:outline-none focus:ring-2 focus:ring-amber-500"
                  >
                    <option value="head_coach">Head Coach (Control Total del Gym)</option>
                    <option value="coach">Entrenador de Cuadrilla</option>
                    <option value="assistant">Asistente / Preparador</option>
                    <option value="athlete">Atleta (Ve y unifica su Ficha)</option>
                    <option value="pending">Sin Rol (Pendiente / Solo Lectura)</option>
                  </select>
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-slate-300 uppercase mb-1">Título Oficial</label>
                  <input
                    type="text"
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    placeholder={role === 'athlete' ? 'Atleta del Club' : 'Preparador Físico VBT'}
                    className="w-full bg-slate-800 border border-slate-700 rounded-xl px-3.5 py-2.5 text-white text-xs focus:outline-none focus:ring-2 focus:ring-amber-500"
                  />
                </div>
              </div>

              {role === 'athlete' && (
                <div className="p-3.5 rounded-2xl bg-cyan-950/20 border border-cyan-500/30 space-y-2.5">
                  <label className="block text-[11px] font-bold text-cyan-300 uppercase">
                    Unificar con Ficha de Atleta ({targetGymId === activeGymId ? 'Sede en vista' : 'Elegir en sede activa'})
                  </label>
                  <select
                    value={linkedAthleteId}
                    onChange={(e) => setLinkedAthleteId(e.target.value)}
                    className="w-full bg-slate-800 border border-slate-700 rounded-xl px-3.5 py-2.5 text-white text-xs focus:outline-none focus:ring-2 focus:ring-cyan-500"
                  >
                    <option value="">-- Sin ficha seleccionada (o auto-detectar por correo) --</option>
                    {athletes.map(a => (
                      <option key={a.id} value={a.id}>
                        {a.name}{a.email ? ` (${a.email})` : ''}
                      </option>
                    ))}
                  </select>
                  {!linkedAthleteId && (
                    <label className="flex items-center gap-2 text-[11px] text-slate-300 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={autoCreateAthlete}
                        onChange={(e) => setAutoCreateAthlete(e.target.checked)}
                        className="w-4 h-4 accent-cyan-500 rounded"
                      />
                      <span>Si aún no tiene ficha en este gimnasio, crearla automáticamente al guardar.</span>
                    </label>
                  )}
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-bold text-slate-300 uppercase mb-1">PIN de Seguridad (4 dígitos)</label>
                  <input
                    type="password"
                    maxLength={4}
                    value={pin}
                    onChange={(e) => setPin(e.target.value.replace(/\D/g, ''))}
                    placeholder="Opcional"
                    className="w-full bg-slate-800 border border-slate-700 rounded-xl px-3.5 py-2.5 text-white text-xs font-mono tracking-widest focus:outline-none focus:ring-2 focus:ring-amber-500"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-slate-300 uppercase mb-1">Estado de Acceso</label>
                  <select
                    value={status}
                    onChange={(e) => setStatus(e.target.value)}
                    className="w-full bg-slate-800 border border-slate-700 rounded-xl px-3.5 py-2.5 text-white text-xs focus:outline-none focus:ring-2 focus:ring-amber-500"
                  >
                    <option value="active">Activo (Acceso Permitido)</option>
                    <option value="suspended">Suspendido (Sin Acceso)</option>
                  </select>
                </div>
              </div>

              {/* Permiso global (solo staff) */}
              {role !== 'athlete' && (
                <div className="p-3 rounded-xl bg-slate-950 border border-slate-800 flex items-center justify-between">
                  <div>
                    <h4 className="text-xs font-bold text-white">Ver y Gestionar Todos los Atletas</h4>
                    <p className="text-[11px] text-slate-400">Si se desactiva, solo verá sus cuadrillas asignadas abajo.</p>
                  </div>
                  <input
                    type="checkbox"
                    checked={canViewAllAthletes || role === 'head_coach'}
                    disabled={role === 'head_coach'}
                    onChange={(e) => setCanViewAllAthletes(e.target.checked)}
                    className="w-4 h-4 accent-amber-500 rounded cursor-pointer"
                  />
                </div>
              )}

              {/* Asignación de Cuadrillas (solo staff sin permiso global) */}
              {role !== 'head_coach' && role !== 'athlete' && !canViewAllAthletes && (
                <div>
                  <label className="block text-[11px] font-bold text-slate-300 uppercase mb-1.5">
                    Cuadrillas / Grupos Asignados
                  </label>
                  {groups.length === 0 ? (
                    <p className="text-xs text-slate-500 italic">No hay cuadrillas registradas.</p>
                  ) : (
                    <div className="space-y-1.5 max-h-36 overflow-y-auto custom-scrollbar p-1">
                      {groups.map((group) => {
                        const isAssigned = assignedGroupIds.includes(group.id);
                        return (
                          <div
                            key={group.id}
                            onClick={() => {
                              if (isAssigned) {
                                setAssignedGroupIds(assignedGroupIds.filter(id => id !== group.id));
                              } else {
                                setAssignedGroupIds([...assignedGroupIds, group.id]);
                              }
                            }}
                            className={`p-2 rounded-xl border text-xs flex items-center justify-between cursor-pointer transition-all ${
                              isAssigned
                                ? 'bg-amber-950/20 border-amber-500/40 text-amber-200'
                                : 'bg-slate-950/40 border-slate-800 text-slate-400 hover:text-white'
                            }`}
                          >
                            <span className="font-bold">{group.name}</span>
                            <div className={`w-4 h-4 rounded-md border flex items-center justify-center ${
                              isAssigned ? 'bg-amber-500 border-amber-500 text-slate-950' : 'border-slate-700'
                            }`}>
                              {isAssigned && <Check className="w-3 h-3 stroke-[3]" />}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              )}

              <div className="pt-3 border-t border-slate-800 flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setIsEditingUser(false)}
                  className="px-4 py-2.5 rounded-xl bg-slate-800 text-slate-300 hover:text-white text-xs font-bold transition-colors"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="px-5 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-bold shadow-md transition-all active:scale-95"
                >
                  Guardar Usuario
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ========================================================= */}
      {/* MODAL CONFIRMAR ELIMINAR USUARIO                         */}
      {/* ========================================================= */}
      {userToDelete && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm animate-in fade-in">
          <div className="bg-slate-900 border border-slate-800 rounded-3xl w-full max-w-sm p-6 text-center space-y-4 shadow-2xl">
            <div className="w-12 h-12 rounded-2xl bg-red-600/20 border border-red-500/40 text-red-500 mx-auto flex items-center justify-center">
              <AlertTriangle className="w-6 h-6" />
            </div>
            <div>
              <h4 className="text-base font-bold text-white">¿Eliminar a {userToDelete.name}?</h4>
              <p className="text-xs text-slate-400 mt-1">
                Esta acción removerá sus permisos de acceso y su perfil del gimnasio.
              </p>
            </div>
            <div className="flex items-center gap-2 pt-2">
              <button
                type="button"
                onClick={() => setUserToDelete(null)}
                className="flex-1 py-2.5 rounded-xl bg-slate-800 text-slate-300 hover:text-white text-xs font-bold transition-colors"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={handleDeleteUser}
                className="flex-1 py-2.5 rounded-xl bg-red-600 hover:bg-red-700 text-white text-xs font-bold transition-all shadow-md shadow-red-950/40"
              >
                Eliminar
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
