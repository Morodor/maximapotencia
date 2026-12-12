import React, { useState, useMemo } from 'react';
import { useApp } from '../context/AppContext';
import { AdminOverviewModule } from './AdminOverviewModule';
import { AdminBillingModule } from './AdminBillingModule';
import { AdminSportsDirectorModule } from './AdminSportsDirectorModule';
import { UsersHRDashboard } from '../components/admin/UsersHRDashboard';
import { AdminView } from '../components/admin/AdminView';
import {
  LayoutDashboard,
  Users,
  CreditCard,
  Building2,
  Rocket,
  Megaphone,
  Database,
  ArrowLeft,
  Crown,
  ShieldAlert,
  Menu,
  X,
  Trophy,
  ClipboardList
} from 'lucide-react';

const ADMIN_NAV_SECTIONS = [
  {
    group: 'Gestión Ejecutiva',
    superOnly: false,
    items: [
      { id: 'overview', label: 'Resumen Ejecutivo', shortLabel: 'Resumen', icon: LayoutDashboard, subtitle: 'Panorama de sedes, usuarios, cobros y alertas.' },
      { id: 'sports', label: 'Dirección Deportiva', shortLabel: 'Scouting', icon: Trophy, subtitle: 'Benchmarking de sedes, Top 10 y alertas de estancamiento o lesiones.' },
      { id: 'users', label: 'RRHH & Usuarios', shortLabel: 'RRHH', icon: Users, subtitle: 'Asignación de sedes, roles, fichas RRHH y sincronización de PRs.' },
      { id: 'billing', label: 'Finanzas & Cobros', shortLabel: 'Finanzas', icon: CreditCard, subtitle: 'Control de mensualidades, pagos, vencimientos y reportes contables.' },
      { id: 'gyms', label: 'Gimnasios & Sedes', shortLabel: 'Sedes', icon: Building2, subtitle: 'Administración de clubes y bases de datos por sede.', superOnly: true }
    ]
  },
  {
    group: 'Plataforma & Sistema',
    superOnly: true,
    items: [
      { id: 'release', label: 'Versiones & OTA', shortLabel: 'OTA', icon: Rocket, subtitle: 'Publicación de versiones, APK Android y notas de actualización.' },
      { id: 'broadcast', label: 'Comunicados', shortLabel: 'Avisos', icon: Megaphone, subtitle: 'Anuncios globales visibles para entrenadores y atletas.' },
      { id: 'audit', label: 'Auditoría Admin', shortLabel: 'Auditoría', icon: ClipboardList, subtitle: 'Bitácora de acciones realizadas por Super Admin y Admins de Comunidad.' },
      { id: 'telemetry', label: 'Respaldos & Datos', shortLabel: 'Datos', icon: Database, subtitle: 'Exportación total JSON y métricas de almacenamiento en la nube.' }
    ]
  }
];

const ALL_ADMIN_ITEMS = ADMIN_NAV_SECTIONS.flatMap(s => s.items);

export const AdminSuiteShell = () => {
  const {
    isSuperAdmin,
    canAccessAdminSuite,
    setCurrentPanel,
    registeredUsers,
    allowedGyms,
    adminAuditLogs = [],
    currentUser,
    currentAppVersion
  } = useApp();

  const [activeModule, setActiveModule] = useState('overview');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const visibleSections = useMemo(() => {
    return ADMIN_NAV_SECTIONS
      .filter(sec => isSuperAdmin || !sec.superOnly)
      .map(sec => ({
        ...sec,
        items: sec.items.filter(it => isSuperAdmin || !it.superOnly)
      }));
  }, [isSuperAdmin]);

  const visibleItems = useMemo(() => visibleSections.flatMap(s => s.items), [visibleSections]);

  const allowedGymIdSet = useMemo(() => new Set((allowedGyms || []).map(g => g.id)), [allowedGyms]);

  const pendingCount = useMemo(
    () => (registeredUsers || []).filter(u => {
      if (u.role !== 'pending') return false;
      if (isSuperAdmin) return true;
      const gIds = Object.keys(u.gymMemberships || {});
      return gIds.some(id => allowedGymIdSet.has(id)) || allowedGymIdSet.has(u.assignedGymId);
    }).length,
    [registeredUsers, isSuperAdmin, allowedGymIdSet]
  );

  const activeMeta = visibleItems.find(i => i.id === activeModule) || visibleItems[0] || ALL_ADMIN_ITEMS[0];

  const handleExitSuite = () => {
    if (typeof window !== 'undefined' && window.location.pathname === '/admin') {
      window.history.replaceState({}, '', '/');
    }
    setCurrentPanel('dashboard');
  };

  if (!canAccessAdminSuite) {
    return (
      <div className="min-h-screen w-full bg-slate-950 text-slate-100 flex items-center justify-center p-6">
        <div className="max-w-md w-full bg-slate-900 border border-red-500/30 rounded-3xl p-8 text-center space-y-4 shadow-2xl">
          <div className="w-14 h-14 rounded-2xl bg-red-500/15 border border-red-500/30 text-red-400 flex items-center justify-center mx-auto">
            <ShieldAlert className="w-7 h-7" />
          </div>
          <h2 className="text-xl font-black text-white">Acceso Exclusivo Super Admin</h2>
          <p className="text-xs text-slate-400">
            Esta Suite de Administración está reservada únicamente para cuentas autorizadas de Máxima Potencia.
          </p>
          <button
            type="button"
            onClick={handleExitSuite}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-black text-xs"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Volver a la App Deportiva</span>
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="flex h-screen w-full max-w-full overflow-hidden bg-slate-950 text-slate-100 font-sans">
      {/* Sidebar Exclusivo de Admin Suite (Desktop) */}
      <aside className="hidden lg:flex w-64 bg-slate-900 border-r border-slate-800 flex-col p-3 shrink-0">
        <div className="flex-1 flex flex-col bg-slate-950/70 border border-slate-800 rounded-2xl overflow-hidden">
          {/* Brand Admin Suite */}
          <div className="px-3.5 py-3.5 border-b border-slate-800 flex items-center gap-2.5">
            <img
              src="/favicon.png"
              alt="Máxima Potencia"
              className="w-9 h-9 rounded-full object-cover ring-2 ring-amber-500/50 shrink-0"
            />
            <div className="min-w-0">
              <div className="flex items-center gap-1.5">
                <h1 className="text-sm font-black text-white tracking-tight truncate">Admin Suite</h1>
                <Crown className="w-3.5 h-3.5 text-amber-400 shrink-0" />
              </div>
              <span className="text-[10px] font-mono text-amber-400 font-semibold block leading-tight">
                Management • v{currentAppVersion || '2.6.1'}
              </span>
            </div>
          </div>

          {/* Botón Volver a App Deportiva */}
          <div className="p-2.5 border-b border-slate-800">
            <button
              type="button"
              onClick={handleExitSuite}
              className="w-full flex items-center justify-center gap-2 px-3 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 border border-slate-700 hover:border-slate-600 text-slate-200 text-xs font-bold transition-all"
            >
              <ArrowLeft className="w-3.5 h-3.5 text-red-400 shrink-0" />
              <span>Volver a App Deportiva</span>
            </button>
          </div>

          {/* Menú Modular */}
          <nav className="flex-1 overflow-y-auto custom-scrollbar p-2.5 space-y-4">
            {visibleSections.map(sec => (
              <div key={sec.group} className="space-y-1">
                <p className="px-2.5 text-[10px] font-black uppercase tracking-wider text-slate-500">
                  {sec.group}
                </p>
                {sec.items.map(item => {
                  const Icon = item.icon;
                  const isAct = activeModule === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => setActiveModule(item.id)}
                      className={`w-full flex items-center justify-between px-3 py-2.5 rounded-xl text-xs font-bold transition-all ${
                        isAct
                          ? 'bg-amber-500 text-slate-950 shadow-md shadow-amber-950/30'
                          : 'text-slate-300 hover:text-white hover:bg-slate-800/70'
                      }`}
                    >
                      <span className="flex items-center gap-2.5 min-w-0">
                        <Icon className="w-4 h-4 shrink-0" />
                        <span className="truncate">{item.label}</span>
                      </span>
                      {item.id === 'users' && pendingCount > 0 && (
                        <span className={`px-1.5 py-0.5 rounded-full text-[9px] font-black shrink-0 ${
                          isAct ? 'bg-slate-950 text-amber-300' : 'bg-red-600 text-white'
                        }`}>
                          {pendingCount}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            ))}
          </nav>

          {/* Identidad Super Admin */}
          <div className="px-3.5 py-2.5 border-t border-slate-800 bg-slate-900/60">
            <p className="text-[10px] uppercase font-bold text-slate-500">Sesión Activa</p>
            <p className="text-[11px] font-mono text-amber-300 truncate">{currentUser?.email}</p>
          </div>
        </div>
      </aside>

      {/* Área Principal Admin Suite */}
      <main
        className="flex-1 min-w-0 w-full max-w-full flex flex-col px-3 sm:px-6 lg:px-10 overflow-y-auto overflow-x-hidden custom-scrollbar pb-28 lg:pb-10 pt-6"
        style={{ paddingTop: 'max(1.5rem, calc(env(safe-area-inset-top, 0px) + 0.75rem))' }}
      >
        {/* Top Bar Admin Suite */}
        <header className="flex items-center justify-between gap-3 pb-4 mb-5 border-b border-slate-800/80">
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full border text-[10px] font-black uppercase tracking-wider ${
                isSuperAdmin
                  ? 'bg-amber-500/15 border-amber-500/35 text-amber-300'
                  : 'bg-purple-500/15 border-purple-500/35 text-purple-300'
              }`}>
                <Crown className="w-3 h-3" />
                {isSuperAdmin ? 'Super Admin Suite' : `Admin Comunidad (${(allowedGyms || []).length} sede${(allowedGyms || []).length === 1 ? '' : 's'})`}
              </span>
            </div>
            <h2 className="text-xl sm:text-2xl font-black text-white tracking-tight mt-1 truncate">
              {activeMeta.label}
            </h2>
            <p className="text-xs text-slate-400 mt-0.5 hidden sm:block">{activeMeta.subtitle}</p>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={handleExitSuite}
              className="lg:hidden inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-slate-900 border border-slate-700 text-slate-200 text-xs font-bold"
            >
              <ArrowLeft className="w-3.5 h-3.5 text-red-400" />
              <span>App</span>
            </button>
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              className="lg:hidden p-2 rounded-xl bg-amber-500/15 border border-amber-500/35 text-amber-300"
              aria-label="Abrir menú de Admin Suite"
            >
              <Menu className="w-5 h-5" />
            </button>
          </div>
        </header>

        {/* Contenido del Módulo Activo */}
        <div className="flex-1 min-w-0">
          {activeModule === 'overview' && <AdminOverviewModule onNavigate={setActiveModule} />}
          {activeModule === 'sports' && <AdminSportsDirectorModule />}
          {activeModule === 'users' && <UsersHRDashboard />}
          {activeModule === 'billing' && <AdminBillingModule onOpenUsers={() => setActiveModule('users')} />}
          {activeModule === 'audit' && isSuperAdmin && (
            <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 space-y-3 animate-in fade-in">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <h3 className="text-sm font-black text-white">Bitácora de Auditoría Administrativa</h3>
                  <p className="text-xs text-slate-400">Registro automático de cambios en RRHH, sedes, cobros, anulaciones y congelamientos.</p>
                </div>
                <span className="px-2.5 py-1 rounded-full bg-slate-950 border border-slate-800 text-[11px] font-mono text-slate-300">
                  {adminAuditLogs.length} eventos
                </span>
              </div>
              {adminAuditLogs.length === 0 ? (
                <p className="text-xs text-slate-500 italic py-4">Aún no hay eventos registrados en la bitácora.</p>
              ) : (
                <div className="space-y-2">
                  {adminAuditLogs.map(log => (
                    <div key={log.id} className="bg-slate-950 border border-slate-800 rounded-xl px-3.5 py-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
                      <div className="min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="px-2 py-0.5 rounded-full bg-amber-500/15 text-amber-300 border border-amber-500/30 text-[10px] font-bold">
                            {log.category}
                          </span>
                          <span className="font-bold text-white">{log.actorName || log.actorEmail}</span>
                          <span className={`text-[9px] font-mono uppercase px-1.5 py-0.5 rounded ${
                            log.actorRole === 'super_admin' ? 'bg-amber-500/20 text-amber-300' : 'bg-purple-500/20 text-purple-300'
                          }`}>
                            {log.actorRole === 'super_admin' ? 'Super Admin' : 'Admin Comunidad'}
                          </span>
                        </div>
                        <p className="text-slate-300 mt-1">{log.detail}</p>
                      </div>
                      <span className="font-mono text-[10px] text-slate-500 shrink-0">{log.date}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
          {isSuperAdmin && ['gyms', 'release', 'broadcast', 'telemetry'].includes(activeModule) && (
            <AdminView embeddedSection={activeModule} />
          )}
        </div>
      </main>

      {/* Navegación Inferior Móvil Exclusiva de Admin Suite */}
      <nav
        className="lg:hidden fixed bottom-0 left-0 right-0 z-40 bg-slate-900/95 backdrop-blur-md border-t border-slate-800 px-2 pt-1.5"
        style={{ paddingBottom: 'max(0.5rem, env(safe-area-inset-bottom, 0px))' }}
      >
        <div className="grid grid-cols-5 gap-1">
          {[
            ALL_ADMIN_ITEMS[0], // Resumen
            ALL_ADMIN_ITEMS[1], // RRHH
            ALL_ADMIN_ITEMS[2], // Finanzas
            ALL_ADMIN_ITEMS[3]  // Sedes
          ].map(item => {
            const Icon = item.icon;
            const isAct = activeModule === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveModule(item.id)}
                className={`flex flex-col items-center justify-center py-1.5 px-1 rounded-xl text-[10px] font-bold transition-colors ${
                  isAct ? 'text-amber-400 bg-amber-500/10' : 'text-slate-400'
                }`}
              >
                <Icon className="w-4 h-4 mb-0.5 shrink-0" />
                <span className="truncate">{item.shortLabel}</span>
              </button>
            );
          })}
          <button
            type="button"
            onClick={() => setMobileMenuOpen(true)}
            className={`flex flex-col items-center justify-center py-1.5 px-1 rounded-xl text-[10px] font-bold transition-colors ${
              ['release', 'broadcast', 'telemetry'].includes(activeModule)
                ? 'text-amber-400 bg-amber-500/10'
                : 'text-slate-400'
            }`}
          >
            <Menu className="w-4 h-4 mb-0.5 shrink-0" />
            <span>Sistema</span>
          </button>
        </div>
      </nav>

      {/* Drawer Móvil para Módulos de Sistema + Salida */}
      {mobileMenuOpen && (
        <div className="lg:hidden fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex justify-end">
          <div className="w-72 max-w-[85vw] h-full bg-slate-900 border-l border-slate-800 flex flex-col p-4 space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-slate-800">
              <div className="flex items-center gap-2">
                <Crown className="w-4 h-4 text-amber-400" />
                <span className="text-sm font-black text-white">Admin Suite</span>
              </div>
              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                className="p-1.5 rounded-xl bg-slate-800 text-slate-300"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto space-y-4">
              {visibleSections.map(sec => (
                <div key={sec.group} className="space-y-1">
                  <p className="px-2 text-[10px] font-black uppercase tracking-wider text-slate-500">
                    {sec.group}
                  </p>
                  {sec.items.map(item => {
                    const Icon = item.icon;
                    const isAct = activeModule === item.id;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => {
                          setActiveModule(item.id);
                          setMobileMenuOpen(false);
                        }}
                        className={`w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-xs font-bold ${
                          isAct ? 'bg-amber-500 text-slate-950' : 'text-slate-300 hover:bg-slate-800'
                        }`}
                      >
                        <Icon className="w-4 h-4 shrink-0" />
                        <span>{item.label}</span>
                      </button>
                    );
                  })}
                </div>
              ))}
            </div>

            <button
              type="button"
              onClick={handleExitSuite}
              className="w-full flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl bg-slate-800 border border-slate-700 text-white text-xs font-bold"
            >
              <ArrowLeft className="w-4 h-4 text-red-400" />
              <span>Volver a App Deportiva</span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
