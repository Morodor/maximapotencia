import React, { useMemo } from 'react';
import { useApp } from '../context/AppContext';
import { DEFAULT_GYM_ID } from '../config/firebase';
import { GymQuickSwitcher } from '../components/common/GymQuickSwitcher';
import {
  Users,
  Building2,
  DollarSign,
  AlertTriangle,
  CreditCard,
  Rocket,
  Megaphone,
  Database,
  ArrowRight,
  CheckCircle2,
  Clock,
  ShieldAlert
} from 'lucide-react';

const formatCLP = (n = 0) => `$${Math.round(Number(n) || 0).toLocaleString('es-CL')}`;

const getEffectivePayStatus = (billing = {}, role = 'pending') => {
  if (billing?.paymentStatus === 'exempt') return 'exempt';
  if (billing?.paymentStatus === 'trial') return 'trial';
  if (role === 'super_admin' && !billing?.monthlyFee && !billing?.paymentStatus) return 'exempt';
  if (!billing?.paymentStatus && !billing?.monthlyFee) return 'exempt';
  const status = billing.paymentStatus || 'paid';
  if (billing.nextDueDate && /^\d{4}-\d{2}-\d{2}$/.test(billing.nextDueDate)) {
    const today = new Date();
    const todayMid = new Date(today.getFullYear(), today.getMonth(), today.getDate());
    const [y, m, d] = billing.nextDueDate.split('-').map(Number);
    const diffDays = Math.round((new Date(y, m - 1, d) - todayMid) / (1000 * 60 * 60 * 24));
    if (diffDays < 0) return 'overdue';
    if (diffDays <= 5 && status === 'paid') return 'due_soon';
  }
  return status;
};

export const AdminOverviewModule = ({ onNavigate }) => {
  const { isSuperAdmin, allowedGyms, registeredUsers, registeredGyms, athletes, rmRecords, powerRecords, sessions, currentAppVersion, appUpdateInfo } = useApp();

  const stats = useMemo(() => {
    const allowedSet = isSuperAdmin ? null : new Set((allowedGyms || []).map(g => g.id));
    const users = (registeredUsers || []).filter(u => {
      if (!allowedSet) return true;
      const gIds = Object.keys(u.gymMemberships || {});
      return gIds.some(id => allowedSet.has(id)) || allowedSet.has(u.assignedGymId);
    });
    const pendingUsers = users.filter(u => u.role === 'pending');
    const multiGymUsers = users.filter(u => Object.keys(u.gymMemberships || {}).length >= 2);
    const overdueUsers = users.filter(u => getEffectivePayStatus(u.billing, u.role) === 'overdue');
    const dueSoonUsers = users.filter(u => getEffectivePayStatus(u.billing, u.role) === 'due_soon');
    const paidUsers = users.filter(u => getEffectivePayStatus(u.billing, u.role) === 'paid');

    const monthlyCLP = users
      .filter(u => (u.billing?.currency || 'CLP') === 'CLP' && Number(u.billing?.monthlyFee) > 0 && u.status !== 'inactive')
      .reduce((s, u) => s + Number(u.billing.monthlyFee), 0);

    const overdueCLP = overdueUsers
      .filter(u => (u.billing?.currency || 'CLP') === 'CLP' && Number(u.billing?.monthlyFee) > 0)
      .reduce((s, u) => s + Number(u.billing.monthlyFee), 0);

    const gymsCount = isSuperAdmin
      ? Math.max(1, (registeredGyms || []).length || 1)
      : Math.max(1, (allowedGyms || []).length || 1);

    return {
      totalUsers: users.length,
      pendingUsers,
      multiGymUsersCount: multiGymUsers.length,
      overdueUsers,
      dueSoonUsers,
      paidCount: paidUsers.length,
      monthlyCLP,
      overdueCLP,
      gymsCount
    };
  }, [isSuperAdmin, allowedGyms, registeredUsers, registeredGyms]);

  const quickModules = [
    {
      id: 'users',
      title: 'RRHH & Usuarios',
      desc: 'Asignación multi-sede, roles por gimnasio, fichas RRHH y sincronización de PRs.',
      icon: Users,
      accent: 'text-amber-400 bg-amber-500/15 border-amber-500/30',
      badge: stats.pendingUsers.length > 0 ? `${stats.pendingUsers.length} pend.` : `${stats.totalUsers} cuentas`
    },
    {
      id: 'billing',
      title: 'Finanzas & Cobros',
      desc: 'Control de mensualidades, alertas de vencimiento, registro de pagos y reportes CSV.',
      icon: CreditCard,
      accent: 'text-emerald-400 bg-emerald-500/15 border-emerald-500/30',
      badge: stats.overdueUsers.length > 0 ? `${stats.overdueUsers.length} vencidos` : `${stats.paidCount} al día`
    },
    {
      id: 'gyms',
      title: 'Gimnasios & Sedes',
      desc: 'Administra sedes registradas, crea nuevos clubes y revisa usuarios asignados.',
      icon: Building2,
      accent: 'text-sky-400 bg-sky-500/15 border-sky-500/30',
      badge: `${stats.gymsCount} sedes`
    },
    {
      id: 'release',
      title: 'Versiones & OTA',
      desc: 'Publicación de nuevas versiones, enlaces de APK y notas de lanzamiento.',
      icon: Rocket,
      accent: 'text-red-400 bg-red-500/15 border-red-500/30',
      badge: `v${currentAppVersion || '2.6.1'}`
    },
    {
      id: 'broadcast',
      title: 'Comunicados Oficiales',
      desc: 'Envía anuncios globales visibles en la parte superior para toda la comunidad.',
      icon: Megaphone,
      accent: 'text-purple-400 bg-purple-500/15 border-purple-500/30',
      badge: appUpdateInfo?.announcement?.active ? 'Activo' : 'Inactivo'
    },
    {
      id: 'telemetry',
      title: 'Respaldos & Métricas',
      desc: 'Exportación completa JSON de la base de datos y métricas de la sede activa.',
      icon: Database,
      accent: 'text-cyan-400 bg-cyan-500/15 border-cyan-500/30',
      badge: `${athletes.length} atletas`
    }
  ];

  return (
    <div className="space-y-6 animate-in fade-in">
      {/* Selector Híbrido de Sede Activa (Orden fijo + Lista desplegable) */}
      <GymQuickSwitcher maxQuickButtons={4} label="Sede Activa en Supervisión • Admin Suite" />

      {/* KPIs Ejecutivos de Plataforma */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
        <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4 space-y-1.5">
          <div className="flex items-center justify-between text-slate-400">
            <span className="text-[11px] font-bold uppercase tracking-wider">Usuarios Globales</span>
            <Users className="w-4 h-4 text-sky-400 shrink-0" />
          </div>
          <p className="text-2xl sm:text-3xl font-black text-white">{stats.totalUsers}</p>
          <p className="text-[11px] text-slate-400">
            {stats.multiGymUsersCount} multi-sede · {stats.pendingUsers.length} sin rol
          </p>
        </div>

        <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4 space-y-1.5">
          <div className="flex items-center justify-between text-slate-400">
            <span className="text-[11px] font-bold uppercase tracking-wider">Sedes Activas</span>
            <Building2 className="w-4 h-4 text-amber-400 shrink-0" />
          </div>
          <p className="text-2xl sm:text-3xl font-black text-amber-300">{stats.gymsCount}</p>
          <p className="text-[11px] text-slate-400">
            {athletes.length} atletas · {rmRecords.length + powerRecords.length} tests en sede actual
          </p>
        </div>

        <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4 space-y-1.5">
          <div className="flex items-center justify-between text-slate-400">
            <span className="text-[11px] font-bold uppercase tracking-wider">Facturación Mensual</span>
            <DollarSign className="w-4 h-4 text-emerald-400 shrink-0" />
          </div>
          <p className="text-2xl sm:text-3xl font-black text-emerald-400">{formatCLP(stats.monthlyCLP)}</p>
          <p className="text-[11px] text-slate-400">
            {stats.paidCount} cuentas al día
          </p>
        </div>

        <div className={`border rounded-2xl p-4 space-y-1.5 ${
          stats.overdueUsers.length > 0
            ? 'bg-red-950/20 border-red-500/40'
            : 'bg-slate-900 border-slate-800'
        }`}>
          <div className="flex items-center justify-between text-slate-400">
            <span className="text-[11px] font-bold uppercase tracking-wider">Alertas de Cobro</span>
            <AlertTriangle className={`w-4 h-4 shrink-0 ${stats.overdueUsers.length > 0 ? 'text-red-400' : 'text-slate-500'}`} />
          </div>
          <p className={`text-2xl sm:text-3xl font-black ${stats.overdueUsers.length > 0 ? 'text-red-400' : 'text-white'}`}>
            {stats.overdueUsers.length}
          </p>
          <p className="text-[11px] text-slate-400">
            {stats.overdueCLP > 0
              ? `Vencido: ${formatCLP(stats.overdueCLP)}`
              : `${stats.dueSoonUsers.length} por vencer`}
          </p>
        </div>
      </div>

      {/* Alertas Accionables */}
      {(stats.pendingUsers.length > 0 || stats.overdueUsers.length > 0 || stats.dueSoonUsers.length > 0) && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
          {stats.pendingUsers.length > 0 && (
            <div className="bg-amber-950/20 border border-amber-500/35 rounded-2xl p-4 flex items-center justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-10 h-10 rounded-xl bg-amber-500/20 border border-amber-500/35 flex items-center justify-center text-amber-400 shrink-0">
                  <ShieldAlert className="w-5 h-5" />
                </div>
                <div className="min-w-0">
                  <p className="text-xs font-extrabold text-amber-300">
                    {stats.pendingUsers.length} usuario(s) esperando asignación de rol
                  </p>
                  <p className="text-[11px] text-slate-400 truncate">
                    {stats.pendingUsers.map(u => u.displayName || u.email).slice(0, 2).join(', ')}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => onNavigate('users')}
                className="px-3 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-black shrink-0"
              >
                Asignar
              </button>
            </div>
          )}

          {(stats.overdueUsers.length > 0 || stats.dueSoonUsers.length > 0) && (
            <div className="bg-red-950/20 border border-red-500/35 rounded-2xl p-4 flex items-center justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-10 h-10 rounded-xl bg-red-500/20 border border-red-500/35 flex items-center justify-center text-red-400 shrink-0">
                  <Clock className="w-5 h-5" />
                </div>
                <div className="min-w-0">
                  <p className="text-xs font-extrabold text-red-300">
                    {stats.overdueUsers.length} vencido(s) · {stats.dueSoonUsers.length} por vencer
                  </p>
                  <p className="text-[11px] text-slate-400 truncate">
                    Revisa mensualidades y envía recordatorios por WhatsApp
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => onNavigate('billing')}
                className="px-3 py-2 rounded-xl bg-red-500 hover:bg-red-400 text-white text-xs font-black shrink-0"
              >
                Gestionar
              </button>
            </div>
          )}
        </div>
      )}

      {/* Accesos Rápidos a Módulos de la Suite */}
      <div className="space-y-3">
        <h3 className="text-xs font-black uppercase tracking-wider text-slate-400">
          Módulos de Administración
        </h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
          {quickModules.filter(m => isSuperAdmin || ['users', 'billing'].includes(m.id)).map(mod => {
            const Icon = mod.icon;
            return (
              <button
                key={mod.id}
                type="button"
                onClick={() => onNavigate(mod.id)}
                className="text-left bg-slate-900 hover:bg-slate-800/80 border border-slate-800 hover:border-amber-500/40 rounded-2xl p-4 transition-all group flex flex-col justify-between gap-3"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className={`w-10 h-10 rounded-xl border flex items-center justify-center shrink-0 ${mod.accent}`}>
                    <Icon className="w-5 h-5" />
                  </div>
                  <span className="text-[10px] font-bold px-2.5 py-0.5 rounded-full bg-slate-950 border border-slate-800 text-slate-300 whitespace-nowrap">
                    {mod.badge}
                  </span>
                </div>
                <div className="space-y-1">
                  <div className="flex items-center justify-between gap-2">
                    <h4 className="text-sm font-extrabold text-white group-hover:text-amber-300 transition-colors">
                      {mod.title}
                    </h4>
                    <ArrowRight className="w-4 h-4 text-slate-500 group-hover:text-amber-400 group-hover:translate-x-0.5 transition-all shrink-0" />
                  </div>
                  <p className="text-xs text-slate-400 leading-relaxed">{mod.desc}</p>
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Estado rápido de la sede actual */}
      <div className="bg-slate-900/70 border border-slate-800 rounded-2xl p-4 flex flex-wrap items-center justify-between gap-3 text-xs text-slate-400">
        <div className="flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
          <span>Sesiones registradas en sede actual: <strong className="text-white">{sessions.length}</strong></span>
        </div>
        <span className="font-mono text-[11px] text-slate-500">
          Máxima Potencia Admin Suite • v{currentAppVersion || '2.6.1'}
        </span>
      </div>
    </div>
  );
};
