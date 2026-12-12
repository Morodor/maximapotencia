import React, { useMemo, useState } from 'react';
import { useApp } from '../../context/AppContext';
import { DEFAULT_GYM_ID } from '../../config/firebase';
import { UserAvatar } from '../common/UserAvatar';
import {
  Users,
  Building2,
  CreditCard,
  Search,
  CheckCircle2,
  AlertTriangle,
  Clock,
  Shield,
  SlidersHorizontal,
  Download,
  RefreshCw,
  Plus,
  X,
  Save,
  Phone,
  FileText,
  DollarSign,
  Calendar,
  Trash2,
  MessageCircle,
  Check,
  Briefcase,
  UserCheck
} from 'lucide-react';

const ROLE_LABELS = {
  super_admin: { label: 'Super Admin', cls: 'bg-amber-500/20 text-amber-300 border-amber-500/40' },
  head_coach: { label: 'Head Coach', cls: 'bg-red-500/20 text-red-300 border-red-500/40' },
  coach: { label: 'Entrenador', cls: 'bg-blue-500/20 text-blue-300 border-blue-500/40' },
  assistant: { label: 'Asistente', cls: 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40' },
  athlete: { label: 'Atleta', cls: 'bg-cyan-500/20 text-cyan-300 border-cyan-500/40' },
  pending: { label: 'Pendiente', cls: 'bg-slate-700/60 text-slate-300 border-slate-600' }
};

const PAYMENT_STATUS_META = {
  paid: { label: 'Al día', cls: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/35' },
  due_soon: { label: 'Por vencer', cls: 'bg-amber-500/15 text-amber-300 border-amber-500/35' },
  overdue: { label: 'Vencido', cls: 'bg-red-500/15 text-red-300 border-red-500/35' },
  trial: { label: 'Prueba', cls: 'bg-sky-500/15 text-sky-300 border-sky-500/35' },
  exempt: { label: 'Exento / Staff', cls: 'bg-slate-700/50 text-slate-300 border-slate-600/60' }
};

const PLAN_PRESETS = [
  'Mensualidad Estándar',
  'Plan Atleta Pro',
  'Plan Coach Multi-Sede',
  'Plan Club / Gimnasio',
  'Becado / Staff'
];

const PAYMENT_METHODS = ['Transferencia', 'Efectivo', 'Tarjeta / Link', 'MercadoPago', 'Otro'];

const formatMoney = (amount = 0, currency = 'CLP') => {
  const n = Number(amount) || 0;
  if (currency === 'USD') {
    return `US$${n.toLocaleString('es-CL', { minimumFractionDigits: 0, maximumFractionDigits: 2 })}`;
  }
  return `$${Math.round(n).toLocaleString('es-CL')}`;
};

const computeEffectivePaymentStatus = (billing = {}, role = 'pending') => {
  if (billing?.paymentStatus === 'exempt') return 'exempt';
  if (billing?.paymentStatus === 'trial') return 'trial';
  if (role === 'super_admin' && !billing?.monthlyFee && !billing?.paymentStatus) return 'exempt';
  if (!billing?.paymentStatus && !billing?.monthlyFee) return 'exempt';

  const status = billing.paymentStatus || 'paid';
  if (billing.nextDueDate && /^\d{4}-\d{2}-\d{2}$/.test(billing.nextDueDate)) {
    const today = new Date();
    const todayMid = new Date(today.getFullYear(), today.getMonth(), today.getDate());
    const [y, m, d] = billing.nextDueDate.split('-').map(Number);
    const dueMid = new Date(y, m - 1, d);
    const diffDays = Math.round((dueMid - todayMid) / (1000 * 60 * 60 * 24));
    if (diffDays < 0) return 'overdue';
    if (diffDays <= 5 && status === 'paid') return 'due_soon';
  }
  return status;
};

export const UsersHRDashboard = () => {
  const {
    isSuperAdmin,
    allowedGyms,
    registeredUsers,
    registeredGyms,
    financeConfig,
    saveUserMembershipsAndHR,
    recordUserPayment,
    syncAthleteRecordsAcrossGyms,
    createOrUpdateGym,
    deleteRegisteredUser,
    showNotification
  } = useApp();

  // Filtros del Dashboard RRHH
  const [searchTerm, setSearchTerm] = useState('');
  const [gymFilter, setGymFilter] = useState('all');
  const [roleFilter, setRoleFilter] = useState('all');
  const [paymentFilter, setPaymentFilter] = useState('all');

  // Modal Ficha RRHH & Multi-Sede
  const [selectedUser, setSelectedUser] = useState(null);
  const [modalTab, setModalTab] = useState('gyms'); // 'gyms' | 'billing' | 'hr'
  const [saving, setSaving] = useState(false);
  const [syncingPRs, setSyncingPRs] = useState(false);

  // Estado editable dentro del modal
  const [editMemberships, setEditMemberships] = useState({});
  const [editPrimaryGymId, setEditPrimaryGymId] = useState(DEFAULT_GYM_ID);
  const [newGymInlineName, setNewGymInlineName] = useState('');
  const [showNewGymInput, setShowNewGymInput] = useState(false);

  const [editHR, setEditHR] = useState({
    title: '',
    phone: '',
    rutOrDni: '',
    accountStatus: 'active',
    isCommunityAdmin: false,
    hrNotes: ''
  });

  const [editBilling, setEditBilling] = useState({
    planName: 'Mensualidad Estándar',
    monthlyFee: '',
    currency: 'CLP',
    paymentStatus: 'exempt',
    nextDueDate: '',
    paymentMethod: 'Transferencia'
  });

  // Lista de sedes administrables (Super Admin: todas; Admin de Comunidad: solo sus sedes asignadas)
  const allGyms = useMemo(() => {
    if (!isSuperAdmin) {
      return (allowedGyms || []).map(g => ({ id: g.id, name: g.name || g.id }));
    }
    const map = new Map();
    const defReg = (registeredGyms || []).find(g => g.id === DEFAULT_GYM_ID);
    map.set(DEFAULT_GYM_ID, {
      id: DEFAULT_GYM_ID,
      name: defReg?.name || 'Gimnasio Principal (Máxima Potencia)'
    });
    (registeredGyms || []).forEach(g => {
      if (g?.id && !map.has(g.id)) {
        map.set(g.id, { id: g.id, name: g.name || g.id });
      }
    });
    return Array.from(map.values());
  }, [isSuperAdmin, allowedGyms, registeredGyms]);

  // Normalizar usuarios con sus sedes completas y estado de pago efectivo (aislado por sede para Admin Comunidad)
  const enrichedUsers = useMemo(() => {
    const allowedSet = isSuperAdmin ? null : new Set(allGyms.map(g => g.id));
    return (registeredUsers || [])
      .filter(u => {
        if (!allowedSet) return true;
        const gIds = Object.keys(u.gymMemberships || {});
        return gIds.some(id => allowedSet.has(id)) || allowedSet.has(u.assignedGymId);
      })
      .map(u => {
      const uid = u.uid || u.id;
      const rawMems = u.gymMemberships || {};
      const memEntries = Object.entries(rawMems)
        .map(([gId, mem]) => ({
          gymId: gId,
          gymName: allGyms.find(g => g.id === gId)?.name || mem?.gymName || gId,
          role: mem?.role || u.role || 'pending',
          alsoAthlete: Boolean(mem?.alsoAthlete || mem?.role === 'athlete' || mem?.linkedAthleteId),
          linkedAthleteId: mem?.linkedAthleteId || ''
        }))
        .sort((a, b) => {
          if (a.gymId === DEFAULT_GYM_ID) return -1;
          if (b.gymId === DEFAULT_GYM_ID) return 1;
          return (a.gymName || a.gymId).localeCompare(b.gymName || b.gymId);
        });

      // Fallback si el usuario solo tiene assignedGymId antiguo sin gymMemberships
      if (memEntries.length === 0 && u.assignedGymId) {
        memEntries.push({
          gymId: u.assignedGymId,
          gymName: allGyms.find(g => g.id === u.assignedGymId)?.name || u.assignedGymName || u.assignedGymId,
          role: u.role || 'pending',
          alsoAthlete: Boolean(u.role === 'athlete' || u.linkedAthleteId),
          linkedAthleteId: u.linkedAthleteId || ''
        });
      }

      const billing = u.billing || {};
      const effectivePaymentStatus = computeEffectivePaymentStatus(billing, u.role);
      const isMultiGym = memEntries.length >= 2;
      const athleteGymCount = memEntries.filter(m => m.linkedAthleteId).length;

      return {
        ...u,
        uid,
        name: u.displayName || u.name || u.email?.split('@')[0] || 'Usuario',
        memEntries,
        isMultiGym,
        athleteGymCount,
        billing,
        effectivePaymentStatus
      };
    }).sort((a, b) => {
      const prio = { super_admin: 5, head_coach: 4, coach: 3, assistant: 2, athlete: 1, pending: 0 };
      return (prio[b.role] || 0) - (prio[a.role] || 0) || a.name.localeCompare(b.name);
    });
  }, [registeredUsers, allGyms]);

  // KPIs ejecutivos
  const kpis = useMemo(() => {
    const total = enrichedUsers.length;
    const staff = enrichedUsers.filter(u => ['super_admin', 'head_coach', 'coach', 'assistant'].includes(u.role)).length;
    const athletesCount = enrichedUsers.filter(u => u.role === 'athlete').length;
    const pendingCount = enrichedUsers.filter(u => u.role === 'pending').length;
    const multiGymCount = enrichedUsers.filter(u => u.isMultiGym).length;

    const paidCount = enrichedUsers.filter(u => u.effectivePaymentStatus === 'paid').length;
    const dueSoonCount = enrichedUsers.filter(u => u.effectivePaymentStatus === 'due_soon').length;
    const overdueCount = enrichedUsers.filter(u => u.effectivePaymentStatus === 'overdue').length;

    const activeMonthlyCLP = enrichedUsers
      .filter(u => (u.billing?.currency || 'CLP') === 'CLP' && Number(u.billing?.monthlyFee) > 0 && u.status !== 'inactive')
      .reduce((sum, u) => sum + Number(u.billing.monthlyFee), 0);

    const overdueCLP = enrichedUsers
      .filter(u => (u.billing?.currency || 'CLP') === 'CLP' && u.effectivePaymentStatus === 'overdue' && Number(u.billing?.monthlyFee) > 0)
      .reduce((sum, u) => sum + Number(u.billing.monthlyFee), 0);

    return {
      total,
      staff,
      athletesCount,
      pendingCount,
      multiGymCount,
      paidCount,
      dueSoonCount,
      overdueCount,
      activeMonthlyCLP,
      overdueCLP
    };
  }, [enrichedUsers]);

  // Filtrado
  const filteredUsers = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return enrichedUsers.filter(u => {
      if (q) {
        const inName = u.name.toLowerCase().includes(q);
        const inEmail = (u.email || '').toLowerCase().includes(q);
        const inPhone = (u.phone || '').toLowerCase().includes(q);
        const inPlan = (u.billing?.planName || '').toLowerCase().includes(q);
        const inGyms = u.memEntries.some(m => m.gymName.toLowerCase().includes(q));
        if (!inName && !inEmail && !inPhone && !inPlan && !inGyms) return false;
      }

      if (gymFilter !== 'all') {
        const belongs = u.memEntries.some(m => m.gymId === gymFilter);
        if (!belongs) return false;
      }

      if (roleFilter === 'multi_gym') {
        if (!u.isMultiGym) return false;
      } else if (roleFilter !== 'all') {
        const hasRole = u.role === roleFilter || u.memEntries.some(m => m.role === roleFilter);
        if (!hasRole) return false;
      }

      if (paymentFilter !== 'all') {
        if (u.effectivePaymentStatus !== paymentFilter) return false;
      }

      return true;
    });
  }, [enrichedUsers, searchTerm, gymFilter, roleFilter, paymentFilter]);

  const openHRModal = (u, initialTab = 'gyms') => {
    setSelectedUser(u);
    setModalTab(initialTab);
    setShowNewGymInput(false);
    setNewGymInlineName('');

    const memMap = {};
    allGyms.forEach(g => {
      const existing = u.memEntries.find(m => m.gymId === g.id);
      memMap[g.id] = {
        enabled: Boolean(existing),
        gymName: g.name,
        role: existing?.role || (u.role === 'super_admin' ? 'head_coach' : (u.role || 'athlete')),
        alsoAthlete: Boolean(existing?.alsoAthlete || existing?.linkedAthleteId),
        linkedAthleteId: existing?.linkedAthleteId || ''
      };
    });
    setEditMemberships(memMap);
    setEditPrimaryGymId(u.assignedGymId || u.memEntries[0]?.gymId || DEFAULT_GYM_ID);

    setEditHR({
      title: u.title || '',
      phone: u.phone || '',
      rutOrDni: u.rutOrDni || '',
      accountStatus: u.status || 'active',
      isCommunityAdmin: Boolean(u.isCommunityAdmin || u.role === 'super_admin'),
      hrNotes: u.hrNotes || ''
    });

    setEditBilling({
      planName: u.billing?.planName || 'Mensualidad Estándar',
      basePrice: u.billing?.basePrice ?? u.billing?.monthlyFee ?? '',
      discountPct: u.billing?.discountPct ?? 0,
      monthlyFee: u.billing?.monthlyFee ?? '',
      currency: u.billing?.currency || 'CLP',
      durationDays: u.billing?.durationDays || 30,
      paymentStatus: u.billing?.paymentStatus || (u.billing?.monthlyFee ? 'paid' : 'exempt'),
      nextDueDate: u.billing?.nextDueDate || '',
      paymentMethod: u.billing?.paymentMethod || 'Transferencia'
    });
  };

  const handleToggleGym = (gymId) => {
    setEditMemberships(prev => {
      const current = prev[gymId] || { enabled: false, role: 'athlete', alsoAthlete: false };
      const nextEnabled = !current.enabled;
      return {
        ...prev,
        [gymId]: {
          ...current,
          enabled: nextEnabled,
          role: current.role || 'athlete'
        }
      };
    });
  };

  const handleCreateInlineGym = async () => {
    const clean = newGymInlineName.trim();
    if (!clean) return;
    const slug = clean.toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '').slice(0, 24);
    const gymId = `${slug || 'gym'}_${Date.now().toString(36)}`;
    const ok = await createOrUpdateGym({ id: gymId, name: clean, description: 'Sede creada desde RRHH Admin' });
    if (ok) {
      setEditMemberships(prev => ({
        ...prev,
        [gymId]: {
          enabled: true,
          gymName: clean,
          role: 'coach',
          alsoAthlete: false,
          linkedAthleteId: ''
        }
      }));
      setNewGymInlineName('');
      setShowNewGymInput(false);
    }
  };

  const handleSaveModal = async (e) => {
    e.preventDefault();
    if (!selectedUser?.uid) return;
    setSaving(true);
    const ok = await saveUserMembershipsAndHR({
      uid: selectedUser.uid,
      email: selectedUser.email,
      displayName: selectedUser.name,
      memberships: editMemberships,
      primaryGymId: editPrimaryGymId,
      hrData: {
        ...editHR,
        billing: {
          ...editBilling,
          monthlyFee: editBilling.monthlyFee === '' ? 0 : Number(editBilling.monthlyFee)
        }
      }
    });
    setSaving(false);
    if (ok) {
      setSelectedUser(null);
    }
  };

  const handleQuickPayment = async (u) => {
    const fee = Number(u.billing?.monthlyFee) || 0;
    const currency = u.billing?.currency || 'CLP';
    const ok = await recordUserPayment({
      uid: u.uid,
      amount: fee,
      currency,
      method: u.billing?.paymentMethod || 'Transferencia',
      planName: u.billing?.planName || 'Mensualidad Estándar'
    });
    if (ok && selectedUser?.uid === u.uid) {
      setEditBilling(prev => ({ ...prev, paymentStatus: 'paid' }));
    }
  };

  const handleSyncPRs = async (uid) => {
    setSyncingPRs(true);
    await syncAthleteRecordsAcrossGyms(uid, false);
    setSyncingPRs(false);
  };

  const handleSendWhatsAppReminder = (u) => {
    const cleanPhone = (u.phone || '').replace(/[^\d+]/g, '').replace(/^\+/, '');
    if (!cleanPhone) {
      showNotification('Este usuario no tiene teléfono/WhatsApp registrado en su ficha RRHH.', true);
      return;
    }
    const feeTxt = u.billing?.monthlyFee ? formatMoney(u.billing.monthlyFee, u.billing.currency || 'CLP') : '';
    const dueTxt = u.billing?.nextDueDate ? ` (vencimiento: ${u.billing.nextDueDate})` : '';
    const msg = `Hola ${u.name}, te escribimos desde Máxima Potencia respecto a tu ${u.billing?.planName || 'mensualidad'}${feeTxt ? ` por ${feeTxt}` : ''}${dueTxt}. Quedamos atentos a tu comprobante. Muchas gracias.`;
    window.open(`https://wa.me/${cleanPhone}?text=${encodeURIComponent(msg)}`, '_blank', 'noopener,noreferrer');
  };

  const handleExportCSV = () => {
    const headers = ['Nombre', 'Email', 'Telefono', 'RUT_DNI', 'Rol_Global', 'Sedes_y_Roles', 'Plan', 'Mensualidad', 'Moneda', 'Estado_Pago', 'Proximo_Vencimiento', 'Estado_Cuenta'];
    const rows = filteredUsers.map(u => [
      `"${(u.name || '').replace(/"/g, '""')}"`,
      `"${(u.email || '').replace(/"/g, '""')}"`,
      `"${(u.phone || '').replace(/"/g, '""')}"`,
      `"${(u.rutOrDni || '').replace(/"/g, '""')}"`,
      u.role || 'pending',
      `"${u.memEntries.map(m => `${m.gymName} (${ROLE_LABELS[m.role]?.label || m.role})`).join(' | ').replace(/"/g, '""')}"`,
      `"${(u.billing?.planName || '').replace(/"/g, '""')}"`,
      Number(u.billing?.monthlyFee) || 0,
      u.billing?.currency || 'CLP',
      PAYMENT_STATUS_META[u.effectivePaymentStatus]?.label || u.effectivePaymentStatus,
      u.billing?.nextDueDate || '',
      u.status || 'active'
    ]);
    const csv = '\uFEFF' + [headers.join(','), ...rows.map(r => r.join(','))].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `MaximaPotencia_RRHH_Nomina_${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    showNotification(`Nómina exportada (${filteredUsers.length} usuarios).`);
  };

  const liveModalUser = selectedUser ? enrichedUsers.find(u => u.uid === selectedUser.uid) || selectedUser : null;

  return (
    <div className="space-y-5">
      {/* KPI Executive Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4 space-y-1">
          <div className="flex items-center justify-between text-slate-400">
            <span className="text-[11px] font-bold uppercase tracking-wider">Directorio Total</span>
            <Users className="w-4 h-4 text-sky-400" />
          </div>
          <p className="text-2xl font-black text-white">{kpis.total}</p>
          <p className="text-[11px] text-slate-400">
            {kpis.staff} staff · {kpis.athletesCount} atletas · {kpis.pendingCount} pend.
          </p>
        </div>

        <button
          type="button"
          onClick={() => setRoleFilter(roleFilter === 'multi_gym' ? 'all' : 'multi_gym')}
          className={`text-left bg-slate-900 border rounded-2xl p-4 space-y-1 transition-all ${
            roleFilter === 'multi_gym'
              ? 'border-amber-500/60 bg-amber-950/20'
              : 'border-slate-800 hover:border-slate-700'
          }`}
        >
          <div className="flex items-center justify-between text-slate-400">
            <span className="text-[11px] font-bold uppercase tracking-wider">Multi-Sede (2+)</span>
            <Building2 className="w-4 h-4 text-amber-400" />
          </div>
          <p className="text-2xl font-black text-amber-300">{kpis.multiGymCount}</p>
          <p className="text-[11px] text-slate-400">
            Coaches y atletas en varias sedes
          </p>
        </button>

        <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4 space-y-1">
          <div className="flex items-center justify-between text-slate-400">
            <span className="text-[11px] font-bold uppercase tracking-wider">Mensualidades</span>
            <CreditCard className="w-4 h-4 text-emerald-400" />
          </div>
          <div className="flex items-baseline gap-2">
            <span className="text-2xl font-black text-emerald-400">{kpis.paidCount}</span>
            <span className="text-xs font-bold text-slate-400">al día</span>
          </div>
          <p className="text-[11px] text-slate-400">
            <span className={kpis.dueSoonCount > 0 ? 'text-amber-400 font-bold' : ''}>{kpis.dueSoonCount} por vencer</span>
            {' · '}
            <span className={kpis.overdueCount > 0 ? 'text-red-400 font-bold' : ''}>{kpis.overdueCount} vencidos</span>
          </p>
        </div>

        <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4 space-y-1">
          <div className="flex items-center justify-between text-slate-400">
            <span className="text-[11px] font-bold uppercase tracking-wider">Ingreso Mensual</span>
            <DollarSign className="w-4 h-4 text-emerald-400" />
          </div>
          <p className="text-2xl font-black text-white">{formatMoney(kpis.activeMonthlyCLP, 'CLP')}</p>
          <p className="text-[11px] text-slate-400">
            {kpis.overdueCLP > 0
              ? <span className="text-red-400 font-semibold">Pendiente: {formatMoney(kpis.overdueCLP, 'CLP')}</span>
              : 'Sin saldos vencidos'}
          </p>
        </div>
      </div>

      {/* Barra de Búsqueda y Filtros RRHH */}
      <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4 space-y-3">
        <div className="flex flex-col lg:flex-row gap-2.5">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Buscar por nombre, correo, teléfono, sede o plan..."
              className="w-full bg-slate-950 border border-slate-800 rounded-xl pl-10 pr-4 py-2.5 text-xs text-white focus:outline-none focus:ring-2 focus:ring-amber-500"
            />
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            <select
              value={gymFilter}
              onChange={(e) => setGymFilter(e.target.value)}
              className="bg-slate-950 border border-slate-800 rounded-xl px-3 py-2.5 text-xs text-slate-200 focus:outline-none focus:ring-2 focus:ring-amber-500"
            >
              <option value="all">Todas las sedes ({allGyms.length})</option>
              {allGyms.map(g => (
                <option key={g.id} value={g.id}>{g.name}</option>
              ))}
            </select>

            <select
              value={roleFilter}
              onChange={(e) => setRoleFilter(e.target.value)}
              className="bg-slate-950 border border-slate-800 rounded-xl px-3 py-2.5 text-xs text-slate-200 focus:outline-none focus:ring-2 focus:ring-amber-500"
            >
              <option value="all">Todos los roles</option>
              <option value="multi_gym">Multi-Sede (2+)</option>
              <option value="super_admin">Super Admin</option>
              <option value="head_coach">Head Coach</option>
              <option value="coach">Entrenador</option>
              <option value="assistant">Asistente</option>
              <option value="athlete">Atleta</option>
              <option value="pending">Pendiente</option>
            </select>

            <select
              value={paymentFilter}
              onChange={(e) => setPaymentFilter(e.target.value)}
              className="bg-slate-950 border border-slate-800 rounded-xl px-3 py-2.5 text-xs text-slate-200 focus:outline-none focus:ring-2 focus:ring-amber-500"
            >
              <option value="all">Todos los pagos</option>
              <option value="paid">Al día</option>
              <option value="due_soon">Por vencer</option>
              <option value="overdue">Vencido</option>
              <option value="trial">Prueba</option>
              <option value="exempt">Exento / Staff</option>
            </select>

            <button
              type="button"
              onClick={handleExportCSV}
              className="flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-xs font-bold text-slate-200 transition-colors"
            >
              <Download className="w-3.5 h-3.5 text-emerald-400" />
              <span>Exportar CSV</span>
            </button>
          </div>
        </div>

        <div className="flex items-center justify-between text-[11px] text-slate-400 pt-1">
          <span>Mostrando <strong className="text-white">{filteredUsers.length}</strong> de {enrichedUsers.length} personas registradas</span>
          {(searchTerm || gymFilter !== 'all' || roleFilter !== 'all' || paymentFilter !== 'all') && (
            <button
              type="button"
              onClick={() => {
                setSearchTerm('');
                setGymFilter('all');
                setRoleFilter('all');
                setPaymentFilter('all');
              }}
              className="text-amber-400 hover:text-amber-300 font-bold"
            >
              Limpiar filtros
            </button>
          )}
        </div>
      </div>

      {/* Directorio RRHH */}
      <div className="space-y-2.5">
        {filteredUsers.length === 0 ? (
          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-10 text-center space-y-2">
            <Users className="w-8 h-8 text-slate-600 mx-auto" />
            <p className="text-sm font-bold text-slate-300">No hay usuarios que coincidan con los filtros.</p>
          </div>
        ) : (
          filteredUsers.map(u => {
            const roleMeta = ROLE_LABELS[u.role] || ROLE_LABELS.pending;
            const payMeta = PAYMENT_STATUS_META[u.effectivePaymentStatus] || PAYMENT_STATUS_META.exempt;

            return (
              <div
                key={u.uid}
                className="bg-slate-900 border border-slate-800 hover:border-slate-700 rounded-2xl p-4 transition-all"
              >
                <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                  {/* Identidad + Sedes Multi-Gimnasio */}
                  <div className="flex items-start gap-3 min-w-0 flex-1">
                    <UserAvatar
                      profile={u}
                      name={u.name}
                      email={u.email}
                      color={u.color}
                      size="sm"
                      showCrown={u.role === 'super_admin'}
                    />
                    <div className="min-w-0 flex-1 space-y-1.5">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-sm font-extrabold text-white truncate">{u.name}</span>
                        <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold border whitespace-nowrap ${roleMeta.cls}`}>
                          {roleMeta.label}
                        </span>
                        {u.isCommunityAdmin && u.role !== 'super_admin' && (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-purple-500/20 text-purple-300 border border-purple-500/40 whitespace-nowrap">
                            <Shield className="w-3 h-3" />
                            Admin Comunidad
                          </span>
                        )}
                        {u.isMultiGym && (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-500/15 text-amber-300 border border-amber-500/35 whitespace-nowrap">
                            <Building2 className="w-3 h-3" />
                            {u.memEntries.length} Sedes
                          </span>
                        )}
                        {u.status === 'suspended' && (
                          <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold bg-red-500/20 text-red-300 border border-red-500/40 whitespace-nowrap">
                            Suspendido
                          </span>
                        )}
                      </div>

                      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-slate-400">
                        <span className="font-mono truncate">{u.email || 'Sin correo'}</span>
                        {u.phone && (
                          <span className="inline-flex items-center gap-1 text-slate-300">
                            <Phone className="w-3 h-3 text-emerald-400" />
                            {u.phone}
                          </span>
                        )}
                        {u.title && (
                          <span className="inline-flex items-center gap-1 text-slate-400">
                            <Briefcase className="w-3 h-3" />
                            {u.title}
                          </span>
                        )}
                      </div>

                      {/* Badges de TODAS las sedes */}
                      <div className="flex flex-wrap gap-1.5 pt-0.5">
                        {u.memEntries.length === 0 ? (
                          <span className="text-[10px] text-slate-500 italic">Sin sedes asignadas</span>
                        ) : (
                          u.memEntries.map(m => (
                            <span
                              key={m.gymId}
                              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-slate-950 border border-slate-800 text-[11px] text-slate-200 max-w-full"
                            >
                              <Building2 className="w-3 h-3 text-slate-400 shrink-0" />
                              <span className="font-semibold truncate">{m.gymName}</span>
                              <span className="text-[9px] font-mono uppercase text-amber-400 whitespace-nowrap shrink-0 px-1.5 py-0.5 rounded bg-amber-500/10 border border-amber-500/20">
                                {ROLE_LABELS[m.role]?.label || m.role}
                              </span>
                            </span>
                          ))
                        )}
                      </div>
                    </div>
                  </div>

                  {/* Estado Mensualidad + Acciones RRHH */}
                  <div className="flex flex-col sm:flex-row lg:flex-col xl:flex-row items-start sm:items-center lg:items-end xl:items-center gap-3 pt-2 lg:pt-0 border-t lg:border-t-0 border-slate-800/80 shrink-0">
                    <div className="text-left sm:text-right space-y-0.5 min-w-[140px]">
                      <div className="flex items-center sm:justify-end gap-1.5">
                        <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold border whitespace-nowrap ${payMeta.cls}`}>
                          {payMeta.label}
                        </span>
                        {Number(u.billing?.monthlyFee) > 0 && (
                          <span className="text-xs font-black text-white">
                            {formatMoney(u.billing.monthlyFee, u.billing.currency || 'CLP')}
                          </span>
                        )}
                      </div>
                      <p className="text-[10px] text-slate-400">
                        {u.billing?.planName || 'Sin plan asignado'}
                        {u.billing?.nextDueDate ? ` · Vence ${u.billing.nextDueDate}` : ''}
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-1.5">
                      {(isSuperAdmin || u.role !== 'super_admin') && (
                        <button
                          type="button"
                          onClick={() => openHRModal(u, 'gyms')}
                          className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-amber-500/15 hover:bg-amber-500/25 border border-amber-500/35 text-amber-300 text-xs font-bold transition-colors"
                        >
                          <SlidersHorizontal className="w-3.5 h-3.5" />
                          <span>Sedes & RRHH</span>
                        </button>
                      )}

                      {Number(u.billing?.monthlyFee) > 0 && (
                        <button
                          type="button"
                          onClick={() => handleQuickPayment(u)}
                          className="inline-flex items-center gap-1 px-2.5 py-2 rounded-xl bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/35 text-emerald-300 text-xs font-bold transition-colors"
                          title="Registrar pago de mensualidad hoy (+1 mes)"
                        >
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          <span>Pagar</span>
                        </button>
                      )}

                      {u.phone && (
                        <button
                          type="button"
                          onClick={() => handleSendWhatsAppReminder(u)}
                          className="p-2 rounded-xl bg-slate-800 hover:bg-emerald-600/20 border border-slate-700 hover:border-emerald-500/40 text-emerald-400 transition-colors"
                          title="Enviar recordatorio por WhatsApp"
                        >
                          <MessageCircle className="w-3.5 h-3.5" />
                        </button>
                      )}

                      {u.role !== 'super_admin' && isSuperAdmin && (
                        <button
                          type="button"
                          onClick={() => {
                            if (window.confirm(`¿Eliminar permanentemente la cuenta de ${u.name} (${u.email})?`)) {
                              deleteRegisteredUser(u.uid);
                            }
                          }}
                          className="p-2 rounded-xl bg-slate-800 hover:bg-red-500/20 border border-slate-700 hover:border-red-500/40 text-slate-400 hover:text-red-400 transition-colors"
                          title="Eliminar cuenta"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* Modal Ejecutivo RRHH, Multi-Sede & Mensualidad */}
      {selectedUser && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/80 backdrop-blur-sm">
          <div className="bg-slate-900 border border-slate-700 rounded-3xl w-full max-w-2xl h-[84dvh] sm:h-[680px] max-h-[90dvh] flex flex-col shadow-2xl overflow-hidden">
            {/* Header Modal */}
            <div className="px-5 py-4 border-b border-slate-800 flex items-center justify-between gap-3 bg-slate-950/60 shrink-0">
              <div className="flex items-center gap-3 min-w-0">
                <UserAvatar
                  profile={liveModalUser}
                  name={liveModalUser?.name}
                  email={liveModalUser?.email}
                  color={liveModalUser?.color}
                  size="sm"
                  showCrown={liveModalUser?.role === 'super_admin'}
                />
                <div className="min-w-0">
                  <h3 className="text-base font-black text-white truncate">{liveModalUser?.name}</h3>
                  <p className="text-xs font-mono text-slate-400 truncate">{liveModalUser?.email}</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setSelectedUser(null)}
                className="p-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Pestañas del Modal */}
            <div className="px-4 sm:px-5 pt-3 pb-2.5 border-b border-slate-800 grid grid-cols-3 gap-2 shrink-0 bg-slate-900">
              <button
                type="button"
                onClick={() => setModalTab('gyms')}
                className={`flex flex-col sm:flex-row items-center justify-center gap-1 sm:gap-1.5 py-2 px-2 sm:px-3 rounded-xl text-[11px] sm:text-xs font-bold leading-tight text-center transition-all ${
                  modalTab === 'gyms'
                    ? 'bg-amber-500 text-slate-950'
                    : 'bg-slate-950 text-slate-400 hover:text-white border border-slate-800'
                }`}
              >
                <Building2 className="w-4 h-4 shrink-0" />
                <span className="whitespace-nowrap">Sedes</span>
              </button>
              <button
                type="button"
                onClick={() => setModalTab('billing')}
                className={`flex flex-col sm:flex-row items-center justify-center gap-1 sm:gap-1.5 py-2 px-2 sm:px-3 rounded-xl text-[11px] sm:text-xs font-bold leading-tight text-center transition-all ${
                  modalTab === 'billing'
                    ? 'bg-emerald-500 text-slate-950'
                    : 'bg-slate-950 text-slate-400 hover:text-white border border-slate-800'
                }`}
              >
                <CreditCard className="w-4 h-4 shrink-0" />
                <span className="whitespace-nowrap">Mensualidad</span>
              </button>
              <button
                type="button"
                onClick={() => setModalTab('hr')}
                className={`flex flex-col sm:flex-row items-center justify-center gap-1 sm:gap-1.5 py-2 px-2 sm:px-3 rounded-xl text-[11px] sm:text-xs font-bold leading-tight text-center transition-all ${
                  modalTab === 'hr'
                    ? 'bg-sky-500 text-slate-950'
                    : 'bg-slate-950 text-slate-400 hover:text-white border border-slate-800'
                }`}
              >
                <FileText className="w-4 h-4 shrink-0" />
                <span className="whitespace-nowrap">Ficha RRHH</span>
              </button>
            </div>

            {/* Cuerpo Scrolleable + Footer Fijo */}
            <form onSubmit={handleSaveModal} className="flex-1 min-h-0 flex flex-col">
              <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-4">
              {modalTab === 'gyms' && (
                <div className="space-y-4">
                  {/* Bloque Rol Administrativo de Comunidad (visible de inmediato en Sedes & Roles) */}
                  {liveModalUser?.role === 'super_admin' ? (
                    <div className="p-3.5 rounded-2xl bg-amber-950/25 border border-amber-500/40 flex items-center justify-between gap-3">
                      <div className="flex items-center gap-2.5">
                        <Shield className="w-4 h-4 text-amber-400 shrink-0" />
                        <div>
                          <p className="text-xs font-black text-amber-300">Super Admin (Control Total)</p>
                          <p className="text-[11px] text-slate-400">
                            Cuenta propietaria con acceso global. Abajo puedes activar tus sedes y rol deportivo (Entrenador + Atleta).
                          </p>
                        </div>
                      </div>
                    </div>
                  ) : isSuperAdmin ? (
                    <label className="flex items-start gap-3 p-3.5 rounded-2xl bg-purple-950/25 border border-purple-500/40 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={Boolean(editHR.isCommunityAdmin)}
                        onChange={(e) => setEditHR(prev => ({ ...prev, isCommunityAdmin: e.target.checked }))}
                        className="mt-0.5 rounded border-purple-500/50 bg-slate-900 text-purple-500 focus:ring-purple-500"
                      />
                      <div>
                        <span className="text-xs font-extrabold text-purple-200 block">
                          Admin de Comunidad (Acceso a Admin Suite)
                        </span>
                        <span className="text-[11px] text-slate-400">
                          Independiente de si abajo es Atleta o Entrenador: permite gestionar RRHH, Finanzas, Sedes y Dirección Deportiva.
                        </span>
                      </div>
                    </label>
                  ) : null}

                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <p className="text-xs font-bold text-white">Asignación Multi-Gimnasio (Entrenador / Atleta)</p>
                      <p className="text-[11px] text-slate-400">
                        Activa cada sede, elige su rol (Head Coach, Entrenador, Asistente o Atleta) y marca si también es Atleta para compartir sus PRs.
                      </p>
                    </div>
                    {isSuperAdmin && (
                      <button
                        type="button"
                        onClick={() => setShowNewGymInput(!showNewGymInput)}
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-amber-500/15 hover:bg-amber-500/25 border border-amber-500/35 text-amber-300 text-xs font-bold"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        <span>Nueva Sede</span>
                      </button>
                    )}
                  </div>

                  {showNewGymInput && (
                    <div className="flex gap-2 p-3 rounded-2xl bg-slate-950 border border-amber-500/40">
                      <input
                        type="text"
                        value={newGymInlineName}
                        onChange={(e) => setNewGymInlineName(e.target.value)}
                        placeholder="Nombre del nuevo gimnasio o club..."
                        className="flex-1 bg-slate-900 border border-slate-700 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:ring-2 focus:ring-amber-500"
                      />
                      <button
                        type="button"
                        onClick={handleCreateInlineGym}
                        className="px-3.5 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-black"
                      >
                        Crear
                      </button>
                    </div>
                  )}

                  <div className="space-y-2.5">
                    {allGyms.map(g => {
                      const cfg = editMemberships[g.id] || { enabled: false, role: 'athlete', alsoAthlete: false };
                      const isPrimary = editPrimaryGymId === g.id;

                      return (
                        <div
                          key={g.id}
                          className={`p-3.5 rounded-2xl border transition-all ${
                            cfg.enabled
                              ? 'bg-slate-950 border-amber-500/45'
                              : 'bg-slate-950/40 border-slate-800/80 opacity-80'
                          }`}
                        >
                          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                            <div className="flex items-center gap-3 min-w-0">
                              <button
                                type="button"
                                onClick={() => handleToggleGym(g.id)}
                                className={`w-6 h-6 rounded-lg flex items-center justify-center border transition-all shrink-0 ${
                                  cfg.enabled
                                    ? 'bg-amber-500 border-amber-400 text-slate-950'
                                    : 'bg-slate-900 border-slate-700 text-transparent'
                                }`}
                              >
                                <Check className="w-4 h-4 stroke-[3]" />
                              </button>
                              <div className="min-w-0">
                                <p className="text-xs font-extrabold text-white truncate">{g.name}</p>
                                <p className="text-[10px] font-mono text-slate-500 truncate">ID: {g.id}</p>
                              </div>
                            </div>

                            {cfg.enabled && (
                              <div className="flex flex-wrap items-center gap-2 pl-9 sm:pl-0">
                                <select
                                  value={cfg.role}
                                  onChange={(e) => setEditMemberships(prev => ({
                                    ...prev,
                                    [g.id]: { ...prev[g.id], role: e.target.value }
                                  }))}
                                  className="bg-slate-900 border border-slate-700 rounded-xl px-2.5 py-1.5 text-xs text-white font-semibold focus:outline-none focus:ring-2 focus:ring-amber-500"
                                >
                                  <option value="head_coach">Head Coach</option>
                                  <option value="coach">Entrenador</option>
                                  <option value="assistant">Asistente</option>
                                  <option value="athlete">Atleta</option>
                                  <option value="pending">Pendiente</option>
                                </select>

                                <button
                                  type="button"
                                  onClick={() => setEditPrimaryGymId(g.id)}
                                  className={`px-2.5 py-1.5 rounded-xl text-[10px] font-bold border transition-colors ${
                                    isPrimary
                                      ? 'bg-amber-500/20 text-amber-300 border-amber-500/40'
                                      : 'bg-slate-900 text-slate-400 border-slate-700 hover:text-white'
                                  }`}
                                >
                                  {isPrimary ? 'Sede Principal' : 'Hacer Principal'}
                                </button>
                              </div>
                            )}
                          </div>

                          {cfg.enabled && cfg.role !== 'athlete' && (
                            <label className="mt-2.5 pt-2 border-t border-slate-800/80 pl-9 flex items-center gap-2 cursor-pointer">
                              <input
                                type="checkbox"
                                checked={Boolean(cfg.alsoAthlete)}
                                onChange={(e) => setEditMemberships(prev => ({
                                  ...prev,
                                  [g.id]: { ...prev[g.id], alsoAthlete: e.target.checked }
                                }))}
                                className="rounded border-slate-600 bg-slate-900 text-cyan-500 focus:ring-cyan-500"
                              />
                              <span className="text-[11px] text-slate-300">
                                Mantener también ficha de Atleta en esta sede (para compartir sus PRs)
                              </span>
                            </label>
                          )}
                        </div>
                      );
                    })}
                  </div>

                  {liveModalUser?.athleteGymCount >= 2 && (
                    <div className="p-3.5 rounded-2xl bg-cyan-950/20 border border-cyan-500/30 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
                      <div>
                        <p className="text-xs font-bold text-cyan-300">Sincronización Cross-Gimnasio de PRs</p>
                        <p className="text-[11px] text-slate-400">
                          Este usuario tiene ficha de atleta en {liveModalUser.athleteGymCount} sedes. Puedes unificar todos sus PRs históricos ahora.
                        </p>
                      </div>
                      <button
                        type="button"
                        disabled={syncingPRs}
                        onClick={() => handleSyncPRs(liveModalUser.uid)}
                        className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-cyan-500 hover:bg-cyan-400 text-slate-950 text-xs font-black shrink-0 disabled:opacity-50"
                      >
                        <RefreshCw className={`w-3.5 h-3.5 ${syncingPRs ? 'animate-spin' : ''}`} />
                        <span>{syncingPRs ? 'Sincronizando...' : 'Sincronizar PRs'}</span>
                      </button>
                    </div>
                  )}
                </div>
              )}

              {modalTab === 'billing' && (
                <div className="space-y-4">
                  {/* Selector rápido desde Catálogo Oficial de Planes */}
                  {(financeConfig?.plans || []).length > 0 && (
                    <div className="p-3 rounded-2xl bg-slate-950 border border-slate-800 space-y-2">
                      <label className="block text-[10px] font-bold text-emerald-400 uppercase tracking-wider">
                        Aplicar Plan del Catálogo Oficial
                      </label>
                      <div className="flex flex-wrap gap-1.5">
                        {(financeConfig.plans || []).map(pl => (
                          <button
                            key={pl.id}
                            type="button"
                            onClick={() => {
                              const disc = Number(editBilling.discountPct) || 0;
                              const net = Math.round(pl.price * (1 - disc / 100));
                              setEditBilling(prev => ({
                                ...prev,
                                planName: pl.name,
                                basePrice: pl.price,
                                monthlyFee: net,
                                currency: pl.currency || 'CLP',
                                durationDays: pl.durationDays || 30,
                                paymentStatus: pl.price === 0 ? 'exempt' : (prev.paymentStatus === 'exempt' ? 'paid' : prev.paymentStatus)
                              }));
                            }}
                            className={`px-2.5 py-1.5 rounded-xl text-[11px] font-bold border transition-all ${
                              editBilling.planName === pl.name
                                ? 'bg-emerald-500 text-slate-950 border-emerald-400'
                                : 'bg-slate-900 text-slate-300 border-slate-700 hover:border-emerald-500/50'
                            }`}
                          >
                            {pl.name} · {formatMoney(pl.price, pl.currency || 'CLP')}
                          </button>
                        ))}
                      </div>
                    </div>
                  )}

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-[11px] font-bold text-slate-300 uppercase mb-1">Plan / Tipo de Membresía</label>
                      <input
                        type="text"
                        list="hr-plan-presets"
                        value={editBilling.planName}
                        onChange={(e) => setEditBilling(prev => ({ ...prev, planName: e.target.value }))}
                        placeholder="Ej. Plan Atleta Pro"
                        className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3.5 py-2.5 text-xs text-white focus:outline-none focus:ring-2 focus:ring-emerald-500"
                      />
                      <datalist id="hr-plan-presets">
                        {PLAN_PRESETS.map(p => <option key={p} value={p} />)}
                      </datalist>
                    </div>

                    <div className="grid grid-cols-4 gap-2">
                      <div className="col-span-2">
                        <label className="block text-[11px] font-bold text-slate-300 uppercase mb-1">Monto Neto</label>
                        <input
                          type="number"
                          min="0"
                          step="any"
                          value={editBilling.monthlyFee}
                          onChange={(e) => setEditBilling(prev => ({ ...prev, monthlyFee: e.target.value }))}
                          placeholder="35000"
                          className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2.5 text-xs text-white focus:outline-none focus:ring-2 focus:ring-emerald-500"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] font-bold text-slate-300 uppercase mb-1">Desc. %</label>
                        <input
                          type="number"
                          min="0"
                          max="100"
                          value={editBilling.discountPct ?? 0}
                          onChange={(e) => {
                            const disc = Math.max(0, Math.min(100, Number(e.target.value) || 0));
                            const base = Number(editBilling.basePrice || editBilling.monthlyFee || 0);
                            setEditBilling(prev => ({
                              ...prev,
                              discountPct: disc,
                              basePrice: base,
                              monthlyFee: base > 0 ? Math.round(base * (1 - disc / 100)) : prev.monthlyFee
                            }));
                          }}
                          className="w-full bg-slate-950 border border-slate-700 rounded-xl px-2.5 py-2.5 text-xs text-purple-300 font-bold focus:outline-none focus:ring-2 focus:ring-purple-500"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] font-bold text-slate-300 uppercase mb-1">Mon.</label>
                        <select
                          value={editBilling.currency}
                          onChange={(e) => setEditBilling(prev => ({ ...prev, currency: e.target.value }))}
                          className="w-full bg-slate-950 border border-slate-700 rounded-xl px-1.5 py-2.5 text-xs text-white focus:outline-none focus:ring-2 focus:ring-emerald-500"
                        >
                          <option value="CLP">CLP</option>
                          <option value="USD">USD</option>
                        </select>
                      </div>
                    </div>

                    <div>
                      <label className="block text-[11px] font-bold text-slate-300 uppercase mb-1">Estado de Pago</label>
                      <select
                        value={editBilling.paymentStatus}
                        onChange={(e) => setEditBilling(prev => ({ ...prev, paymentStatus: e.target.value }))}
                        className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3.5 py-2.5 text-xs text-white focus:outline-none focus:ring-2 focus:ring-emerald-500"
                      >
                        <option value="paid">Al día</option>
                        <option value="partial">Abono pendiente</option>
                        <option value="due_soon">Por vencer</option>
                        <option value="overdue">Vencido / Moroso</option>
                        <option value="frozen">Congelado (Freeze)</option>
                        <option value="trial">Periodo de Prueba</option>
                        <option value="exempt">Exento / Staff</option>
                      </select>
                    </div>

                    <div>
                      <label className="block text-[11px] font-bold text-slate-300 uppercase mb-1">Próximo Vencimiento</label>
                      <input
                        type="date"
                        value={editBilling.nextDueDate}
                        onChange={(e) => setEditBilling(prev => ({ ...prev, nextDueDate: e.target.value }))}
                        className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3.5 py-2.5 text-xs text-white focus:outline-none focus:ring-2 focus:ring-emerald-500"
                      />
                    </div>

                    <div>
                      <label className="block text-[11px] font-bold text-slate-300 uppercase mb-1">Medio de Pago Habitual</label>
                      <select
                        value={editBilling.paymentMethod}
                        onChange={(e) => setEditBilling(prev => ({ ...prev, paymentMethod: e.target.value }))}
                        className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3.5 py-2.5 text-xs text-white focus:outline-none focus:ring-2 focus:ring-emerald-500"
                      >
                        {PAYMENT_METHODS.map(m => <option key={m} value={m}>{m}</option>)}
                      </select>
                    </div>

                    <div className="flex items-end">
                      <button
                        type="button"
                        onClick={() => recordUserPayment({
                          uid: liveModalUser.uid,
                          amount: Number(editBilling.monthlyFee) || 0,
                          currency: editBilling.currency,
                          method: editBilling.paymentMethod,
                          planName: editBilling.planName
                        })}
                        className="w-full inline-flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-black transition-colors"
                      >
                        <CheckCircle2 className="w-4 h-4" />
                        <span>Registrar Pago Hoy (+1 mes)</span>
                      </button>
                    </div>
                  </div>

                  {/* Historial de Pagos */}
                  <div className="pt-2 border-t border-slate-800 space-y-2">
                    <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                      Historial de Pagos ({(liveModalUser?.billing?.paymentHistory || []).length})
                    </p>
                    {(liveModalUser?.billing?.paymentHistory || []).length === 0 ? (
                      <p className="text-xs text-slate-500 italic bg-slate-950/60 border border-slate-800 rounded-xl p-3">
                        Sin pagos registrados todavía.
                      </p>
                    ) : (
                      <div className="space-y-1.5 max-h-44 overflow-y-auto">
                        {(liveModalUser.billing.paymentHistory || []).map(p => (
                          <div key={p.id} className="flex items-center justify-between gap-2 bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs">
                            <div>
                              <span className="font-bold text-white">{formatMoney(p.amount, p.currency || 'CLP')}</span>
                              <span className="text-slate-400 ml-2">{p.method}</span>
                              {p.note && <p className="text-[10px] text-slate-500">{p.note}</p>}
                            </div>
                            <span className="font-mono text-[11px] text-emerald-400 shrink-0">{p.date}</span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              )}

              {modalTab === 'hr' && (
                <div className="space-y-3.5">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-[11px] font-bold text-slate-300 uppercase mb-1">Cargo / Título Oficial</label>
                      <input
                        type="text"
                        value={editHR.title}
                        onChange={(e) => setEditHR(prev => ({ ...prev, title: e.target.value }))}
                        placeholder="Ej. Preparador Físico / Atleta Seleccionado"
                        className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3.5 py-2.5 text-xs text-white focus:outline-none focus:ring-2 focus:ring-sky-500"
                      />
                    </div>

                    <div>
                      <label className="block text-[11px] font-bold text-slate-300 uppercase mb-1">Teléfono / WhatsApp</label>
                      <input
                        type="tel"
                        value={editHR.phone}
                        onChange={(e) => setEditHR(prev => ({ ...prev, phone: e.target.value }))}
                        placeholder="+56912345678"
                        className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3.5 py-2.5 text-xs text-white focus:outline-none focus:ring-2 focus:ring-sky-500"
                      />
                    </div>

                    <div>
                      <label className="block text-[11px] font-bold text-slate-300 uppercase mb-1">RUT / DNI / ID Interno</label>
                      <input
                        type="text"
                        value={editHR.rutOrDni}
                        onChange={(e) => setEditHR(prev => ({ ...prev, rutOrDni: e.target.value }))}
                        placeholder="12.345.678-9"
                        className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3.5 py-2.5 text-xs text-white focus:outline-none focus:ring-2 focus:ring-sky-500"
                      />
                    </div>

                    <div>
                      <label className="block text-[11px] font-bold text-slate-300 uppercase mb-1">Estado de Cuenta</label>
                      <select
                        value={editHR.accountStatus}
                        onChange={(e) => setEditHR(prev => ({ ...prev, accountStatus: e.target.value }))}
                        className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3.5 py-2.5 text-xs text-white focus:outline-none focus:ring-2 focus:ring-sky-500"
                      >
                        <option value="active">Activo</option>
                        <option value="suspended">Suspendido (Impago / Temporal)</option>
                        <option value="inactive">Inactivo / Baja</option>
                      </select>
                    </div>
                  </div>

                  {isSuperAdmin && liveModalUser?.role !== 'super_admin' && (
                    <label className="flex items-start gap-3 p-3.5 rounded-2xl bg-purple-950/20 border border-purple-500/35 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={Boolean(editHR.isCommunityAdmin)}
                        onChange={(e) => setEditHR(prev => ({ ...prev, isCommunityAdmin: e.target.checked }))}
                        className="mt-0.5 rounded border-purple-500/50 bg-slate-900 text-purple-500 focus:ring-purple-500"
                      />
                      <div>
                        <span className="text-xs font-extrabold text-purple-200 block">
                          Designar como Admin de Comunidad (Acceso a Admin Suite)
                        </span>
                        <span className="text-[11px] text-slate-400">
                          Independiente de si es Atleta o Entrenador: otorga acceso al panel de gestión (RRHH, Finanzas, Sedes y Dirección Deportiva).
                        </span>
                      </div>
                    </label>
                  )}

                  <div>
                    <label className="block text-[11px] font-bold text-slate-300 uppercase mb-1">Notas Privadas de RRHH / Administración</label>
                    <textarea
                      rows={4}
                      value={editHR.hrNotes}
                      onChange={(e) => setEditHR(prev => ({ ...prev, hrNotes: e.target.value }))}
                      placeholder="Acuerdos comerciales, becas, horarios de sede, observaciones médicas o administrativas..."
                      className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3.5 py-2.5 text-xs text-white focus:outline-none focus:ring-2 focus:ring-sky-500 resize-none"
                    />
                  </div>
                </div>
              )}

              </div>

              {/* Footer Fijo Guardar */}
              <div className="px-4 sm:px-5 py-3.5 border-t border-slate-800 bg-slate-950/80 flex items-center justify-end gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => setSelectedUser(null)}
                  className="px-4 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-bold"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-black shadow-lg disabled:opacity-50"
                >
                  <Save className="w-4 h-4 shrink-0" />
                  <span>{saving ? 'Guardando...' : 'Guardar Ficha y Sedes'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
