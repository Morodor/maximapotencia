import React, { useMemo, useState, useEffect } from 'react';
import { useApp } from '../context/AppContext';
import { DEFAULT_GYM_ID } from '../config/firebase';
import { UserAvatar } from '../components/common/UserAvatar';
import { generatePaymentReceiptPDF } from './receiptPdfGenerator';
import {
  DollarSign,
  CreditCard,
  CheckCircle2,
  AlertTriangle,
  Clock,
  Download,
  MessageCircle,
  Search,
  Calendar,
  Snowflake,
  FileText,
  Settings,
  Plus,
  Trash2,
  X,
  Building2,
  Ban,
  Save,
  Percent,
  BarChart3
} from 'lucide-react';

const STATUS_META = {
  paid: { label: 'Al día', cls: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/35' },
  partial: { label: 'Abono pendiente', cls: 'bg-orange-500/15 text-orange-300 border-orange-500/35' },
  due_soon: { label: 'Por vencer', cls: 'bg-amber-500/15 text-amber-300 border-amber-500/35' },
  overdue: { label: 'Vencido', cls: 'bg-red-500/15 text-red-300 border-red-500/35' },
  frozen: { label: 'Congelado', cls: 'bg-cyan-500/15 text-cyan-300 border-cyan-500/35' },
  trial: { label: 'Prueba', cls: 'bg-sky-500/15 text-sky-300 border-sky-500/35' },
  exempt: { label: 'Exento / Staff', cls: 'bg-slate-700/50 text-slate-300 border-slate-600/60' }
};

const PAYMENT_METHODS = ['Transferencia', 'Efectivo', 'Tarjeta / Link', 'MercadoPago', 'Otro'];

const formatMoney = (amount = 0, currency = 'CLP') => {
  const n = Number(amount) || 0;
  if (currency === 'USD') return `US$${n.toLocaleString('es-CL', { maximumFractionDigits: 2 })}`;
  return `$${Math.round(n).toLocaleString('es-CL')}`;
};

const getEffectiveStatus = (billing = {}, role = 'pending', defaultGraceDays = 5) => {
  if (billing?.paymentStatus === 'exempt') return 'exempt';
  if (billing?.paymentStatus === 'trial') return 'trial';
  if (billing?.paymentStatus === 'frozen') {
    if (billing.frozenUntil && /^\d{4}-\d{2}-\d{2}$/.test(billing.frozenUntil)) {
      const todayStr = new Date().toISOString().slice(0, 10);
      if (billing.frozenUntil >= todayStr) return 'frozen';
    } else {
      return 'frozen';
    }
  }
  if (Number(billing?.pendingBalance) > 0) return 'partial';
  if (role === 'super_admin' && !billing?.monthlyFee && !billing?.paymentStatus) return 'exempt';
  if (!billing?.paymentStatus && !billing?.monthlyFee) return 'exempt';

  const status = billing.paymentStatus || 'paid';
  if (billing.nextDueDate && /^\d{4}-\d{2}-\d{2}$/.test(billing.nextDueDate)) {
    const today = new Date();
    const todayMid = new Date(today.getFullYear(), today.getMonth(), today.getDate());
    const [y, m, d] = billing.nextDueDate.split('-').map(Number);
    const diffDays = Math.round((new Date(y, m - 1, d) - todayMid) / (1000 * 60 * 60 * 24));
    const grace = Number(billing.graceDays ?? defaultGraceDays) || 0;
    if (diffDays < -grace) return 'overdue';
    if (diffDays < 0) return 'due_soon'; // en días de gracia
    if (diffDays <= 5 && status === 'paid') return 'due_soon';
  }
  return status;
};

const buildPaymentDataText = (paymentConfig = {}) => {
  const parts = [];
  if (paymentConfig.bankName || paymentConfig.accountNumber) {
    parts.push(
      `Datos transferencia: ${[
        paymentConfig.bankName,
        paymentConfig.accountType,
        paymentConfig.accountNumber ? `N° ${paymentConfig.accountNumber}` : '',
        paymentConfig.accountHolder ? `Titular: ${paymentConfig.accountHolder}` : '',
        paymentConfig.rut ? `RUT: ${paymentConfig.rut}` : '',
        paymentConfig.email ? `Correo: ${paymentConfig.email}` : ''
      ].filter(Boolean).join(' · ')}.`
    );
  }
  if (paymentConfig.paymentLink) {
    parts.push(`Link de pago: ${paymentConfig.paymentLink}`);
  }
  return parts.join(' ');
};

const renderTemplate = (tpl = '', vars = {}) =>
  Object.entries(vars).reduce(
    (acc, [k, v]) => acc.replace(new RegExp(`\\{${k}\\}`, 'g'), v ?? ''),
    tpl
  );

export const AdminBillingModule = ({ onOpenUsers }) => {
  const {
    isSuperAdmin,
    allowedGyms,
    registeredUsers,
    registeredGyms,
    financeConfig,
    saveFinanceConfig,
    recordUserPayment,
    voidUserPayment,
    freezeUserPlan,
    showNotification
  } = useApp();

  const [subTab, setSubTab] = useState('accounts'); // 'accounts' | 'cashflow' | 'plans' | 'settings'
  const [statusFilter, setStatusFilter] = useState('all');
  const [gymFilter, setGymFilter] = useState('all');
  const [search, setSearch] = useState('');

  // Modal de Pago / Abono Parcial
  const [payModalUser, setPayModalUser] = useState(null);
  const [payAmount, setPayAmount] = useState('');
  const [payMethod, setPayMethod] = useState('Transferencia');
  const [payDuration, setPayDuration] = useState(30);
  const [payIsPartial, setPayIsPartial] = useState(false);
  const [payNote, setPayNote] = useState('');
  const [paySaving, setPaySaving] = useState(false);
  const [lastReceipt, setLastReceipt] = useState(null);

  // Modal de Freeze (Congelamiento)
  const [freezeModalUser, setFreezeModalUser] = useState(null);
  const [freezeDays, setFreezeDays] = useState(15);
  const [freezeReason, setFreezeReason] = useState('Lesión / Recuperación');
  const [freezeSaving, setFreezeSaving] = useState(false);

  // Estado editable Catálogo de Planes
  const [plansDraft, setPlansDraft] = useState(financeConfig?.plans || []);
  const [newPlan, setNewPlan] = useState({ name: '', price: '', currency: 'CLP', durationDays: 30, graceDays: 5, description: '' });

  // Estado editable Datos de Cobro & Plantillas
  const [payCfgDraft, setPayCfgDraft] = useState(financeConfig?.paymentConfig || {});
  const [tplDraft, setTplDraft] = useState(financeConfig?.whatsappTemplates || {});

  useEffect(() => {
    setPlansDraft(financeConfig?.plans || []);
    setPayCfgDraft(financeConfig?.paymentConfig || {});
    setTplDraft(financeConfig?.whatsappTemplates || {});
  }, [financeConfig]);

  const allGyms = useMemo(() => {
    if (!isSuperAdmin) {
      return (allowedGyms || []).map(g => ({ id: g.id, name: g.name || g.id }));
    }
    const map = new Map();
    const defReg = (registeredGyms || []).find(g => g.id === DEFAULT_GYM_ID);
    map.set(DEFAULT_GYM_ID, { id: DEFAULT_GYM_ID, name: defReg?.name || 'Gimnasio Principal (Máxima Potencia)' });
    (registeredGyms || []).forEach(g => {
      if (g?.id && !map.has(g.id)) map.set(g.id, { id: g.id, name: g.name || g.id });
    });
    return Array.from(map.values());
  }, [isSuperAdmin, allowedGyms, registeredGyms]);

  const defaultGrace = Number(financeConfig?.paymentConfig?.graceDaysDefault ?? 5);

  const accounts = useMemo(() => {
    const allowedSet = isSuperAdmin ? null : new Set(allGyms.map(g => g.id));
    return (registeredUsers || [])
      .filter(u => {
        if (!allowedSet) return true;
        const gIds = Object.keys(u.gymMemberships || {});
        return gIds.some(id => allowedSet.has(id)) || allowedSet.has(u.assignedGymId);
      })
      .map(u => {
      const uid = u.uid || u.id;
      const billing = u.billing || {};
      const status = getEffectiveStatus(billing, u.role, defaultGrace);
      const primaryGymId = u.assignedGymId || DEFAULT_GYM_ID;
      const primaryGymName = allGyms.find(g => g.id === primaryGymId)?.name || u.assignedGymName || 'Gimnasio Principal';
      const memGymIds = Object.keys(u.gymMemberships || {});
      return {
        ...u,
        uid,
        name: u.displayName || u.name || u.email?.split('@')[0] || 'Usuario',
        billing,
        effectiveStatus: status,
        primaryGymId,
        primaryGymName,
        allGymIds: memGymIds.length > 0 ? memGymIds : [primaryGymId]
      };
    }).sort((a, b) => {
      const order = { overdue: 0, partial: 1, due_soon: 2, paid: 3, frozen: 4, trial: 5, exempt: 6 };
      return (order[a.effectiveStatus] ?? 7) - (order[b.effectiveStatus] ?? 7) || a.name.localeCompare(b.name);
    });
  }, [registeredUsers, allGyms, defaultGrace]);

  const currentMonthPrefix = new Date().toISOString().slice(0, 7);

  const summary = useMemo(() => {
    const projectedCLP = accounts
      .filter(a => (a.billing.currency || 'CLP') === 'CLP' && Number(a.billing.monthlyFee) > 0 && a.status !== 'inactive' && a.effectiveStatus !== 'exempt')
      .reduce((s, a) => s + Number(a.billing.monthlyFee), 0);

    const overdueCLP = accounts
      .filter(a => (a.billing.currency || 'CLP') === 'CLP' && a.effectiveStatus === 'overdue' && Number(a.billing.monthlyFee) > 0)
      .reduce((s, a) => s + Number(a.billing.monthlyFee), 0);

    const pendingPartialCLP = accounts
      .filter(a => (a.billing.currency || 'CLP') === 'CLP' && Number(a.billing.pendingBalance) > 0)
      .reduce((s, a) => s + Number(a.billing.pendingBalance), 0);

    const allPayments = [];
    accounts.forEach(a => {
      (a.billing.paymentHistory || []).forEach(p => {
        allPayments.push({
          ...p,
          uid: a.uid,
          userName: a.name,
          userEmail: a.email || '',
          userRut: a.rutOrDni || '',
          userPhone: a.phone || '',
          gymId: p.gymId || a.primaryGymId,
          gymName: p.gymName || a.primaryGymName
        });
      });
    });
    allPayments.sort((a, b) => String(b.date || '').localeCompare(String(a.date || '')));

    const validThisMonth = allPayments.filter(
      p => !p.voided && (p.currency || 'CLP') === 'CLP' && String(p.date || '').startsWith(currentMonthPrefix)
    );
    const collectedThisMonthCLP = validThisMonth.reduce((s, p) => s + (Number(p.amount) || 0), 0);
    const collectionRatePct = projectedCLP > 0 ? Math.min(100, Math.round((collectedThisMonthCLP / projectedCLP) * 100)) : 0;

    // Cierre por Sede (este mes)
    const byGymMap = {};
    allGyms.forEach(g => { byGymMap[g.id] = { gymId: g.id, gymName: g.name, total: 0, count: 0 }; });
    validThisMonth.forEach(p => {
      const gId = p.gymId || DEFAULT_GYM_ID;
      if (!byGymMap[gId]) byGymMap[gId] = { gymId: gId, gymName: p.gymName || gId, total: 0, count: 0 };
      byGymMap[gId].total += Number(p.amount) || 0;
      byGymMap[gId].count += 1;
    });
    const byGym = Object.values(byGymMap).sort((a, b) => b.total - a.total);

    // Cierre por Medio de Pago (este mes)
    const byMethodMap = {};
    PAYMENT_METHODS.forEach(m => { byMethodMap[m] = { method: m, total: 0, count: 0 }; });
    validThisMonth.forEach(p => {
      const m = p.method || 'Otro';
      if (!byMethodMap[m]) byMethodMap[m] = { method: m, total: 0, count: 0 };
      byMethodMap[m].total += Number(p.amount) || 0;
      byMethodMap[m].count += 1;
    });
    const byMethod = Object.values(byMethodMap).sort((a, b) => b.total - a.total);

    return {
      projectedCLP,
      overdueCLP,
      pendingPartialCLP,
      collectedThisMonthCLP,
      collectionRatePct,
      overdueCount: accounts.filter(a => a.effectiveStatus === 'overdue').length,
      partialCount: accounts.filter(a => a.effectiveStatus === 'partial').length,
      dueSoonCount: accounts.filter(a => a.effectiveStatus === 'due_soon').length,
      frozenCount: accounts.filter(a => a.effectiveStatus === 'frozen').length,
      paidCount: accounts.filter(a => a.effectiveStatus === 'paid').length,
      byGym,
      byMethod,
      recentPayments: allPayments.slice(0, 40)
    };
  }, [accounts, allGyms, currentMonthPrefix]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return accounts.filter(a => {
      if (statusFilter !== 'all' && a.effectiveStatus !== statusFilter) return false;
      if (gymFilter !== 'all' && !a.allGymIds.includes(gymFilter)) return false;
      if (q) {
        const hit =
          a.name.toLowerCase().includes(q) ||
          (a.email || '').toLowerCase().includes(q) ||
          (a.billing.planName || '').toLowerCase().includes(q) ||
          a.primaryGymName.toLowerCase().includes(q);
        if (!hit) return false;
      }
      return true;
    });
  }, [accounts, statusFilter, gymFilter, search]);

  const openPayModal = (u) => {
    setPayModalUser(u);
    setLastReceipt(null);
    const pending = Number(u.billing?.pendingBalance) || 0;
    const fee = pending > 0 ? pending : (Number(u.billing?.monthlyFee) || 0);
    setPayAmount(fee > 0 ? String(fee) : '');
    setPayMethod(u.billing?.paymentMethod || 'Transferencia');
    setPayDuration(Number(u.billing?.durationDays) || 30);
    setPayIsPartial(false);
    setPayNote('');
  };

  const handleConfirmPayment = async (e) => {
    e.preventDefault();
    if (!payModalUser) return;
    setPaySaving(true);
    const expected = Number(payModalUser.billing?.pendingBalance) > 0
      ? Number(payModalUser.billing.pendingBalance)
      : Number(payModalUser.billing?.monthlyFee || payAmount || 0);

    const receipt = await recordUserPayment({
      uid: payModalUser.uid,
      amount: Number(payAmount) || 0,
      currency: payModalUser.billing?.currency || 'CLP',
      method: payMethod,
      durationDays: Number(payDuration) || 30,
      isPartial: payIsPartial,
      expectedAmount: expected,
      planName: payModalUser.billing?.planName || 'Mensualidad Estándar',
      gymId: payModalUser.primaryGymId,
      note: payNote.trim()
    });
    setPaySaving(false);
    if (receipt) {
      setLastReceipt(receipt);
    }
  };

  const handleConfirmFreeze = async (e) => {
    e.preventDefault();
    if (!freezeModalUser) return;
    setFreezeSaving(true);
    const ok = await freezeUserPlan({
      uid: freezeModalUser.uid,
      days: Number(freezeDays) || 15,
      reason: freezeReason.trim()
    });
    setFreezeSaving(false);
    if (ok) setFreezeModalUser(null);
  };

  const handleWhatsAppReminder = (u) => {
    const cleanPhone = (u.phone || '').replace(/[^\d+]/g, '').replace(/^\+/, '');
    if (!cleanPhone) {
      showNotification('Agrega el teléfono en RRHH & Usuarios para enviar WhatsApp.', true);
      return;
    }
    const tpl = u.effectiveStatus === 'overdue'
      ? (financeConfig?.whatsappTemplates?.reminderOverdue || '')
      : (financeConfig?.whatsappTemplates?.reminderSoon || '');
    const amountDue = Number(u.billing?.pendingBalance) > 0
      ? formatMoney(u.billing.pendingBalance, u.billing.currency || 'CLP')
      : formatMoney(u.billing?.monthlyFee || 0, u.billing?.currency || 'CLP');
    const msg = renderTemplate(tpl, {
      nombre: u.name,
      plan: u.billing?.planName || 'mensualidad',
      monto: amountDue,
      vencimiento: u.billing?.nextDueDate || 'próximamente',
      datos_pago: buildPaymentDataText(financeConfig?.paymentConfig)
    });
    window.open(`https://wa.me/${cleanPhone}?text=${encodeURIComponent(msg)}`, '_blank', 'noopener,noreferrer');
  };

  const handleWhatsAppReceipt = (rec) => {
    const cleanPhone = (rec.userPhone || '').replace(/[^\d+]/g, '').replace(/^\+/, '');
    if (!cleanPhone) {
      showNotification('Este usuario no tiene teléfono registrado para WhatsApp.', true);
      return;
    }
    const tpl = financeConfig?.whatsappTemplates?.receipt || 'Hola {nombre}, confirmamos tu pago de {monto} ({plan}, Folio {folio}). Próximo vencimiento: {vencimiento}.';
    const msg = renderTemplate(tpl, {
      nombre: rec.userName || 'Atleta',
      plan: rec.planName || 'mensualidad',
      monto: formatMoney(rec.amount, rec.currency || 'CLP'),
      folio: rec.folio || 'MP',
      vencimiento: rec.nextDueDate || '-'
    });
    window.open(`https://wa.me/${cleanPhone}?text=${encodeURIComponent(msg)}`, '_blank', 'noopener,noreferrer');
  };

  const handleAddPlan = async (e) => {
    e.preventDefault();
    if (!newPlan.name.trim()) return;
    const created = {
      id: `plan_${Date.now().toString(36)}`,
      name: newPlan.name.trim(),
      price: Number(newPlan.price) || 0,
      currency: newPlan.currency || 'CLP',
      durationDays: Number(newPlan.durationDays) || 30,
      graceDays: Number(newPlan.graceDays) || 5,
      description: newPlan.description.trim()
    };
    const next = [...plansDraft, created];
    setPlansDraft(next);
    await saveFinanceConfig({ plans: next });
    setNewPlan({ name: '', price: '', currency: 'CLP', durationDays: 30, graceDays: 5, description: '' });
  };

  const handleDeletePlan = async (id) => {
    const next = plansDraft.filter(p => p.id !== id);
    setPlansDraft(next);
    await saveFinanceConfig({ plans: next });
  };

  const handleSaveSettings = async (e) => {
    e.preventDefault();
    await saveFinanceConfig({
      paymentConfig: payCfgDraft,
      whatsappTemplates: tplDraft
    });
  };

  const handleExportFinanceCSV = () => {
    const headers = ['Nombre', 'Email', 'Telefono', 'Sede', 'Plan', 'Descuento_%', 'Monto', 'Saldo_Pendiente', 'Moneda', 'Estado', 'Ultimo_Pago', 'Proximo_Vencimiento', 'Medio_Pago'];
    const rows = filtered.map(u => [
      `"${(u.name || '').replace(/"/g, '""')}"`,
      `"${(u.email || '').replace(/"/g, '""')}"`,
      `"${(u.phone || '').replace(/"/g, '""')}"`,
      `"${(u.primaryGymName || '').replace(/"/g, '""')}"`,
      `"${(u.billing.planName || '').replace(/"/g, '""')}"`,
      Number(u.billing.discountPct) || 0,
      Number(u.billing.monthlyFee) || 0,
      Number(u.billing.pendingBalance) || 0,
      u.billing.currency || 'CLP',
      STATUS_META[u.effectiveStatus]?.label || u.effectiveStatus,
      u.billing.lastPaymentDate || '',
      u.billing.nextDueDate || '',
      `"${(u.billing.paymentMethod || '').replace(/"/g, '""')}"`
    ]);
    const csv = '\uFEFF' + [headers.join(','), ...rows.map(r => r.join(','))].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `MaximaPotencia_Finanzas_${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    showNotification('Reporte financiero CSV exportado.');
  };

  const maxGymTotal = Math.max(1, ...summary.byGym.map(g => g.total));

  return (
    <div className="space-y-5 animate-in fade-in">
      {/* Sub-navegación interna de Finanzas Pro */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 bg-slate-900 border border-slate-800 p-2 rounded-2xl">
        {[
          { id: 'accounts', label: 'Cobros & Cuentas', icon: CreditCard },
          { id: 'cashflow', label: 'Cierre de Caja', icon: BarChart3 },
          { id: 'plans', label: 'Catálogo Planes', icon: Percent },
          { id: 'settings', label: 'Cobro & Plantillas', icon: Settings }
        ].map(t => {
          const Icon = t.icon;
          const act = subTab === t.id;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => setSubTab(t.id)}
              className={`flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-xl text-xs font-bold transition-all ${
                act
                  ? 'bg-emerald-500 text-slate-950 shadow-md'
                  : 'text-slate-400 hover:text-white hover:bg-slate-800/70'
              }`}
            >
              <Icon className="w-3.5 h-3.5 shrink-0" />
              <span className="truncate">{t.label}</span>
            </button>
          );
        })}
      </div>

      {/* KPIs Financieros Ejecutivos */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4 space-y-1">
          <div className="flex items-center justify-between text-slate-400">
            <span className="text-[11px] font-bold uppercase tracking-wider">Recaudado Mes</span>
            <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
          </div>
          <p className="text-2xl font-black text-emerald-400">{formatMoney(summary.collectedThisMonthCLP, 'CLP')}</p>
          <p className="text-[11px] text-slate-400">
            Tasa cobranza: <strong className="text-white">{summary.collectionRatePct}%</strong> ({currentMonthPrefix})
          </p>
        </div>

        <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4 space-y-1">
          <div className="flex items-center justify-between text-slate-400">
            <span className="text-[11px] font-bold uppercase tracking-wider">MRR Proyectado</span>
            <DollarSign className="w-4 h-4 text-sky-400 shrink-0" />
          </div>
          <p className="text-2xl font-black text-white">{formatMoney(summary.projectedCLP, 'CLP')}</p>
          <p className="text-[11px] text-slate-400">{summary.paidCount} al día · {summary.frozenCount} congelados</p>
        </div>

        <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4 space-y-1">
          <div className="flex items-center justify-between text-slate-400">
            <span className="text-[11px] font-bold uppercase tracking-wider">Por Vencer / Abonos</span>
            <Clock className="w-4 h-4 text-amber-400 shrink-0" />
          </div>
          <p className="text-2xl font-black text-amber-300">{summary.dueSoonCount + summary.partialCount}</p>
          <p className="text-[11px] text-slate-400">
            {summary.dueSoonCount} por vencer · {summary.partialCount} abonos ({formatMoney(summary.pendingPartialCLP, 'CLP')})
          </p>
        </div>

        <div className={`border rounded-2xl p-4 space-y-1 ${summary.overdueCount > 0 ? 'bg-red-950/20 border-red-500/40' : 'bg-slate-900 border-slate-800'}`}>
          <div className="flex items-center justify-between text-slate-400">
            <span className="text-[11px] font-bold uppercase tracking-wider">Saldo Vencido</span>
            <AlertTriangle className={`w-4 h-4 shrink-0 ${summary.overdueCount > 0 ? 'text-red-400' : 'text-slate-500'}`} />
          </div>
          <p className={`text-2xl font-black ${summary.overdueCount > 0 ? 'text-red-400' : 'text-white'}`}>
            {formatMoney(summary.overdueCLP, 'CLP')}
          </p>
          <p className="text-[11px] text-slate-400">{summary.overdueCount} vencidos (+{defaultGrace}d gracia)</p>
        </div>
      </div>

      {/* ==================== SUB-TAB 1: COBROS & CUENTAS ==================== */}
      {subTab === 'accounts' && (
        <div className="space-y-4">
          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4 flex flex-col lg:flex-row gap-2.5">
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Buscar por nombre, correo, sede o plan..."
                className="w-full bg-slate-950 border border-slate-800 rounded-xl pl-10 pr-4 py-2.5 text-xs text-white focus:outline-none focus:ring-2 focus:ring-emerald-500"
              />
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
              <select
                value={gymFilter}
                onChange={(e) => setGymFilter(e.target.value)}
                className="bg-slate-950 border border-slate-800 rounded-xl px-3 py-2.5 text-xs text-slate-200 focus:outline-none focus:ring-2 focus:ring-emerald-500"
              >
                <option value="all">Todas las sedes</option>
                {allGyms.map(g => <option key={g.id} value={g.id}>{g.name}</option>)}
              </select>

              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                className="bg-slate-950 border border-slate-800 rounded-xl px-3 py-2.5 text-xs text-slate-200 focus:outline-none focus:ring-2 focus:ring-emerald-500"
              >
                <option value="all">Todos ({accounts.length})</option>
                <option value="overdue">Vencidos ({summary.overdueCount})</option>
                <option value="partial">Abono pendiente ({summary.partialCount})</option>
                <option value="due_soon">Por vencer ({summary.dueSoonCount})</option>
                <option value="paid">Al día ({summary.paidCount})</option>
                <option value="frozen">Congelados ({summary.frozenCount})</option>
                <option value="trial">Prueba</option>
                <option value="exempt">Exento / Staff</option>
              </select>

              <button
                type="button"
                onClick={handleExportFinanceCSV}
                className="col-span-2 sm:col-span-1 inline-flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-xs font-bold text-slate-200"
              >
                <Download className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                <span>CSV</span>
              </button>
            </div>
          </div>

          <div className="space-y-2.5">
            {filtered.map(u => {
              const meta = STATUS_META[u.effectiveStatus] || STATUS_META.exempt;
              const pendingBal = Number(u.billing.pendingBalance) || 0;
              const discountPct = Number(u.billing.discountPct) || 0;

              return (
                <div key={u.uid} className="bg-slate-900 border border-slate-800 rounded-2xl p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
                  <div className="flex items-start gap-3 min-w-0">
                    <UserAvatar profile={u} name={u.name} email={u.email} color={u.color} size="sm" showCrown={u.role === 'super_admin'} />
                    <div className="min-w-0 space-y-1">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="text-sm font-extrabold text-white truncate">{u.name}</span>
                        <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold border whitespace-nowrap ${meta.cls}`}>
                          {meta.label}
                        </span>
                        {discountPct > 0 && (
                          <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold bg-purple-500/15 text-purple-300 border border-purple-500/35 whitespace-nowrap">
                            -{discountPct}% desc.
                          </span>
                        )}
                      </div>
                      <p className="text-[11px] text-slate-400">
                        <span className="text-slate-300 font-semibold">{u.billing.planName || 'Sin plan'}</span>
                        {' · '}{u.primaryGymName}
                        {u.billing.nextDueDate ? ` · Vence ${u.billing.nextDueDate}` : ''}
                        {u.effectiveStatus === 'frozen' && u.billing.frozenUntil ? ` · Congelado hasta ${u.billing.frozenUntil}` : ''}
                      </p>
                      {pendingBal > 0 && (
                        <p className="text-[11px] font-bold text-orange-400">
                          Saldo pendiente por abonar: {formatMoney(pendingBal, u.billing.currency || 'CLP')}
                        </p>
                      )}
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    <span className="text-sm font-black text-white mr-1">
                      {Number(u.billing.monthlyFee) > 0
                        ? formatMoney(u.billing.monthlyFee, u.billing.currency || 'CLP')
                        : 'Exento'}
                    </span>

                    <button
                      type="button"
                      onClick={() => openPayModal(u)}
                      className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold"
                    >
                      <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                      <span>{pendingBal > 0 ? 'Abonar Saldo' : 'Cobrar / Abonar'}</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        setFreezeModalUser(u);
                        setFreezeDays(15);
                        setFreezeReason('Lesión / Vacaciones');
                      }}
                      className="inline-flex items-center gap-1 px-2.5 py-2 rounded-xl bg-cyan-500/15 hover:bg-cyan-500/25 border border-cyan-500/35 text-cyan-300 text-xs font-bold"
                      title="Congelar plan (Freeze)"
                    >
                      <Snowflake className="w-3.5 h-3.5 shrink-0" />
                      <span className="hidden sm:inline">Freeze</span>
                    </button>

                    {u.phone && (
                      <button
                        type="button"
                        onClick={() => handleWhatsAppReminder(u)}
                        className="p-2 rounded-xl bg-slate-800 hover:bg-emerald-600/20 border border-slate-700 text-emerald-400"
                        title="Recordatorio WhatsApp con datos de cobro"
                      >
                        <MessageCircle className="w-4 h-4" />
                      </button>
                    )}

                    {onOpenUsers && (
                      <button
                        type="button"
                        onClick={onOpenUsers}
                        className="px-2.5 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-bold"
                      >
                        Plan
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* ==================== SUB-TAB 2: CIERRE DE CAJA & SEDES ==================== */}
      {subTab === 'cashflow' && (
        <div className="space-y-5">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {/* Recaudación por Sede */}
            <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 space-y-3.5">
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-black uppercase tracking-wider text-amber-400 flex items-center gap-2">
                  <Building2 className="w-4 h-4" />
                  <span>Recaudación por Sede ({currentMonthPrefix})</span>
                </h3>
              </div>
              <div className="space-y-3">
                {summary.byGym.map(g => {
                  const pct = Math.round((g.total / maxGymTotal) * 100);
                  return (
                    <div key={g.gymId} className="space-y-1">
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-bold text-slate-200 truncate">{g.gymName}</span>
                        <span className="font-black text-emerald-400 shrink-0">
                          {formatMoney(g.total, 'CLP')} <span className="text-[10px] text-slate-500 font-normal">({g.count})</span>
                        </span>
                      </div>
                      <div className="h-2 rounded-full bg-slate-950 overflow-hidden border border-slate-800">
                        <div
                          className="h-full rounded-full bg-gradient-to-r from-emerald-500 to-teal-400 transition-all"
                          style={{ width: `${g.total > 0 ? Math.max(6, pct) : 0}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Cierre por Medio de Pago */}
            <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 space-y-3.5">
              <h3 className="text-xs font-black uppercase tracking-wider text-sky-400 flex items-center gap-2">
                <CreditCard className="w-4 h-4" />
                <span>Cierre por Medio de Pago ({currentMonthPrefix})</span>
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {summary.byMethod.map(m => (
                  <div key={m.method} className="bg-slate-950 border border-slate-800 rounded-xl p-3 flex items-center justify-between gap-2">
                    <div>
                      <p className="text-xs font-bold text-white">{m.method}</p>
                      <p className="text-[10px] text-slate-500">{m.count} movimiento(s)</p>
                    </div>
                    <p className="text-sm font-black text-emerald-400">{formatMoney(m.total, 'CLP')}</p>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Historial Global de Pagos con PDF y Anulación */}
          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4 sm:p-5 space-y-3">
            <div className="flex items-center gap-2">
              <Calendar className="w-4 h-4 text-emerald-400" />
              <h3 className="text-xs font-black uppercase tracking-wider text-slate-300">
                Historial Global de Movimientos ({summary.recentPayments.length})
              </h3>
            </div>
            {summary.recentPayments.length === 0 ? (
              <p className="text-xs text-slate-500 italic">Aún no hay pagos registrados.</p>
            ) : (
              <div className="space-y-2">
                {summary.recentPayments.map((p, idx) => (
                  <div
                    key={`${p.id}_${idx}`}
                    className={`flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-slate-950 border rounded-xl px-3.5 py-2.5 text-xs ${
                      p.voided ? 'border-red-900/50 opacity-55' : 'border-slate-800'
                    }`}
                  >
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-mono text-[10px] text-amber-400 font-bold">{p.folio || 'RECIBO'}</span>
                        <span className="font-bold text-white truncate">{p.userName}</span>
                        {p.isPartial && !p.voided && (
                          <span className="px-1.5 py-0.5 rounded bg-orange-500/20 text-orange-300 text-[9px] font-bold">ABONO</span>
                        )}
                        {p.voided && (
                          <span className="px-1.5 py-0.5 rounded bg-red-500/20 text-red-300 text-[9px] font-bold">ANULADO</span>
                        )}
                      </div>
                      <p className="text-[11px] text-slate-400 truncate">
                        {p.gymName} · {p.method} · {p.note || p.planName}
                      </p>
                    </div>

                    <div className="flex items-center justify-between sm:justify-end gap-2 shrink-0">
                      <div className="text-right mr-1">
                        <p className={`font-black ${p.voided ? 'line-through text-slate-500' : 'text-emerald-400'}`}>
                          {formatMoney(p.amount, p.currency || 'CLP')}
                        </p>
                        <p className="font-mono text-[10px] text-slate-500">{p.date}</p>
                      </div>

                      {!p.voided && (
                        <>
                          <button
                            type="button"
                            onClick={() => generatePaymentReceiptPDF(p)}
                            className="p-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-sky-400"
                            title="Descargar Comprobante PDF"
                          >
                            <FileText className="w-3.5 h-3.5" />
                          </button>
                          {p.userPhone && (
                            <button
                              type="button"
                              onClick={() => handleWhatsAppReceipt(p)}
                              className="p-2 rounded-lg bg-slate-800 hover:bg-emerald-600/20 text-emerald-400"
                              title="Enviar Recibo por WhatsApp"
                            >
                              <MessageCircle className="w-3.5 h-3.5" />
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => {
                              if (window.confirm(`¿Anular el pago ${p.folio || ''} de ${p.userName} por ${formatMoney(p.amount, p.currency)}? Se excluirá de la caja del mes.`)) {
                                voidUserPayment({ uid: p.uid, paymentId: p.id });
                              }
                            }}
                            className="p-2 rounded-lg bg-slate-800 hover:bg-red-500/20 text-slate-400 hover:text-red-400"
                            title="Anular pago"
                          >
                            <Ban className="w-3.5 h-3.5" />
                          </button>
                        </>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* ==================== SUB-TAB 3: CATÁLOGO DE PLANES ==================== */}
      {subTab === 'plans' && (
        <div className="space-y-4">
          <form onSubmit={handleAddPlan} className="bg-slate-900 border border-slate-800 rounded-2xl p-4 sm:p-5 space-y-3">
            <h3 className="text-xs font-black uppercase tracking-wider text-amber-400 flex items-center gap-2">
              <Plus className="w-4 h-4" />
              <span>Crear Nuevo Plan / Tarifa Oficial</span>
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              <input
                type="text"
                required
                value={newPlan.name}
                onChange={e => setNewPlan(p => ({ ...p, name: e.target.value }))}
                placeholder="Nombre (Ej. Trimestral Full)"
                className="bg-slate-950 border border-slate-700 rounded-xl px-3.5 py-2.5 text-xs text-white focus:outline-none focus:ring-2 focus:ring-amber-500"
              />
              <div className="flex gap-1.5">
                <input
                  type="number"
                  min="0"
                  value={newPlan.price}
                  onChange={e => setNewPlan(p => ({ ...p, price: e.target.value }))}
                  placeholder="Precio (45000)"
                  className="flex-1 bg-slate-950 border border-slate-700 rounded-xl px-3 py-2.5 text-xs text-white focus:outline-none focus:ring-2 focus:ring-amber-500"
                />
                <select
                  value={newPlan.currency}
                  onChange={e => setNewPlan(p => ({ ...p, currency: e.target.value }))}
                  className="bg-slate-950 border border-slate-700 rounded-xl px-2 py-2.5 text-xs text-white"
                >
                  <option value="CLP">CLP</option>
                  <option value="USD">USD</option>
                </select>
              </div>
              <select
                value={newPlan.durationDays}
                onChange={e => setNewPlan(p => ({ ...p, durationDays: Number(e.target.value) }))}
                className="bg-slate-950 border border-slate-700 rounded-xl px-3 py-2.5 text-xs text-white"
              >
                <option value={30}>Mensual (30 días)</option>
                <option value={90}>Trimestral (90 días)</option>
                <option value={180}>Semestral (180 días)</option>
                <option value={365}>Anual (365 días)</option>
              </select>
              <button
                type="submit"
                className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-black"
              >
                <Plus className="w-4 h-4" />
                <span>Guardar Plan</span>
              </button>
            </div>
            <input
              type="text"
              value={newPlan.description}
              onChange={e => setNewPlan(p => ({ ...p, description: e.target.value }))}
              placeholder="Descripción breve del plan (opcional)..."
              className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3.5 py-2 text-xs text-white focus:outline-none focus:ring-2 focus:ring-amber-500"
            />
          </form>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {plansDraft.map(plan => (
              <div key={plan.id} className="bg-slate-900 border border-slate-800 rounded-2xl p-4 flex items-start justify-between gap-3">
                <div className="space-y-1">
                  <div className="flex items-center gap-2 flex-wrap">
                    <h4 className="text-sm font-extrabold text-white">{plan.name}</h4>
                    <span className="px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-300 border border-emerald-500/30 text-[10px] font-black">
                      {formatMoney(plan.price, plan.currency || 'CLP')}
                    </span>
                    <span className="px-2 py-0.5 rounded-full bg-slate-800 text-slate-300 text-[10px] font-bold">
                      {plan.durationDays || 30} días
                    </span>
                  </div>
                  {plan.description && <p className="text-xs text-slate-400">{plan.description}</p>}
                </div>
                <button
                  type="button"
                  onClick={() => handleDeletePlan(plan.id)}
                  className="p-2 rounded-xl bg-slate-800 hover:bg-red-500/20 text-slate-400 hover:text-red-400 shrink-0"
                  title="Eliminar plan"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* ==================== SUB-TAB 4: DATOS DE COBRO & PLANTILLAS ==================== */}
      {subTab === 'settings' && (
        <form onSubmit={handleSaveSettings} className="space-y-4">
          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 space-y-3.5">
            <h3 className="text-xs font-black uppercase tracking-wider text-emerald-400">
              Datos Bancarios de Transferencia & Link de Pago (MercadoPago / Flow / Webpay)
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              <div>
                <label className="block text-[10px] font-bold text-slate-400 uppercase mb-1">Banco</label>
                <input type="text" value={payCfgDraft.bankName || ''} onChange={e => setPayCfgDraft(p => ({ ...p, bankName: e.target.value }))} placeholder="Ej. BancoEstado / Santander" className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-xs text-white" />
              </div>
              <div>
                <label className="block text-[10px] font-bold text-slate-400 uppercase mb-1">Tipo de Cuenta</label>
                <input type="text" value={payCfgDraft.accountType || ''} onChange={e => setPayCfgDraft(p => ({ ...p, accountType: e.target.value }))} placeholder="Cuenta Corriente / Vista" className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-xs text-white" />
              </div>
              <div>
                <label className="block text-[10px] font-bold text-slate-400 uppercase mb-1">Número de Cuenta</label>
                <input type="text" value={payCfgDraft.accountNumber || ''} onChange={e => setPayCfgDraft(p => ({ ...p, accountNumber: e.target.value }))} placeholder="00-000-00000-0" className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-xs text-white" />
              </div>
              <div>
                <label className="block text-[10px] font-bold text-slate-400 uppercase mb-1">Titular</label>
                <input type="text" value={payCfgDraft.accountHolder || ''} onChange={e => setPayCfgDraft(p => ({ ...p, accountHolder: e.target.value }))} placeholder="Nombre / Razón Social" className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-xs text-white" />
              </div>
              <div>
                <label className="block text-[10px] font-bold text-slate-400 uppercase mb-1">RUT</label>
                <input type="text" value={payCfgDraft.rut || ''} onChange={e => setPayCfgDraft(p => ({ ...p, rut: e.target.value }))} placeholder="12.345.678-9" className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-xs text-white" />
              </div>
              <div>
                <label className="block text-[10px] font-bold text-slate-400 uppercase mb-1">Correo de Comprobantes</label>
                <input type="email" value={payCfgDraft.email || ''} onChange={e => setPayCfgDraft(p => ({ ...p, email: e.target.value }))} placeholder="pagos@maximapotencia.cl" className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-xs text-white" />
              </div>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="sm:col-span-2">
                <label className="block text-[10px] font-bold text-slate-400 uppercase mb-1">Link de Pago Online (MercadoPago / Flow / Webpay)</label>
                <input type="url" value={payCfgDraft.paymentLink || ''} onChange={e => setPayCfgDraft(p => ({ ...p, paymentLink: e.target.value }))} placeholder="https://mpago.la/..." className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-xs text-white" />
              </div>
              <div>
                <label className="block text-[10px] font-bold text-slate-400 uppercase mb-1">Días de Gracia Morosidad</label>
                <input type="number" min="0" max="30" value={payCfgDraft.graceDaysDefault ?? 5} onChange={e => setPayCfgDraft(p => ({ ...p, graceDaysDefault: Number(e.target.value) }))} className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-xs text-white" />
              </div>
            </div>
          </div>

          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 space-y-3.5">
            <div>
              <h3 className="text-xs font-black uppercase tracking-wider text-sky-400">Plantillas Automáticas de WhatsApp</h3>
              <p className="text-[11px] text-slate-400 mt-0.5">
                Variables disponibles: <code className="text-amber-300">{'{nombre}'}</code>, <code className="text-amber-300">{'{plan}'}</code>, <code className="text-amber-300">{'{monto}'}</code>, <code className="text-amber-300">{'{vencimiento}'}</code>, <code className="text-amber-300">{'{folio}'}</code>, <code className="text-amber-300">{'{datos_pago}'}</code>
              </p>
            </div>
            <div>
              <label className="block text-[10px] font-bold text-slate-400 uppercase mb-1">Recordatorio Preventivo (Por vencer)</label>
              <textarea rows={2} value={tplDraft.reminderSoon || ''} onChange={e => setTplDraft(p => ({ ...p, reminderSoon: e.target.value }))} className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-xs text-white resize-none" />
            </div>
            <div>
              <label className="block text-[10px] font-bold text-slate-400 uppercase mb-1">Aviso de Vencimiento / Morosidad</label>
              <textarea rows={2} value={tplDraft.reminderOverdue || ''} onChange={e => setTplDraft(p => ({ ...p, reminderOverdue: e.target.value }))} className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-xs text-white resize-none" />
            </div>
            <div>
              <label className="block text-[10px] font-bold text-slate-400 uppercase mb-1">Confirmación de Pago / Recibo</label>
              <textarea rows={2} value={tplDraft.receipt || ''} onChange={e => setTplDraft(p => ({ ...p, receipt: e.target.value }))} className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-xs text-white resize-none" />
            </div>
            <div className="flex justify-end">
              <button type="submit" className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs font-black">
                <Save className="w-4 h-4" />
                <span>Guardar Configuración Financiera</span>
              </button>
            </div>
          </div>
        </form>
      )}

      {/* ==================== MODAL COBRO / ABONO + COMPROBANTE PDF ==================== */}
      {payModalUser && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm">
          <div className="bg-slate-900 border border-slate-700 rounded-3xl w-full max-w-md overflow-hidden shadow-2xl">
            <div className="px-5 py-4 border-b border-slate-800 flex items-center justify-between bg-slate-950/70">
              <div>
                <h3 className="text-sm font-black text-white">Registrar Cobro / Abono</h3>
                <p className="text-xs text-slate-400">{payModalUser.name}</p>
              </div>
              <button type="button" onClick={() => setPayModalUser(null)} className="p-1.5 rounded-xl bg-slate-800 text-slate-300">
                <X className="w-4 h-4" />
              </button>
            </div>

            {lastReceipt ? (
              <div className="p-5 space-y-4 text-center">
                <div className="w-12 h-12 rounded-2xl bg-emerald-500/20 border border-emerald-500/40 text-emerald-400 flex items-center justify-center mx-auto">
                  <CheckCircle2 className="w-6 h-6" />
                </div>
                <div>
                  <p className="text-xs font-mono font-bold text-amber-400">{lastReceipt.folio}</p>
                  <h4 className="text-base font-black text-white mt-0.5">Pago Registrado con Éxito</h4>
                  <p className="text-xs text-slate-400 mt-1">
                    {formatMoney(lastReceipt.amount, lastReceipt.currency)} · {lastReceipt.method} · Próximo vencimiento: <strong className="text-white">{lastReceipt.nextDueDate}</strong>
                  </p>
                </div>
                <div className="grid grid-cols-2 gap-2.5 pt-2">
                  <button
                    type="button"
                    onClick={() => generatePaymentReceiptPDF(lastReceipt, { share: true })}
                    className="inline-flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-xl bg-sky-600 hover:bg-sky-500 text-white text-xs font-bold"
                  >
                    <FileText className="w-4 h-4" />
                    <span>Comprobante PDF</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleWhatsAppReceipt(lastReceipt)}
                    className="inline-flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold"
                  >
                    <MessageCircle className="w-4 h-4" />
                    <span>Enviar WhatsApp</span>
                  </button>
                </div>
                <button
                  type="button"
                  onClick={() => setPayModalUser(null)}
                  className="w-full py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-bold"
                >
                  Cerrar
                </button>
              </div>
            ) : (
              <form onSubmit={handleConfirmPayment} className="p-5 space-y-3.5">
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[10px] font-bold text-slate-400 uppercase mb-1">Monto Recibido</label>
                    <input
                      type="number"
                      required
                      min="0"
                      value={payAmount}
                      onChange={e => setPayAmount(e.target.value)}
                      className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2.5 text-sm font-bold text-white"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] font-bold text-slate-400 uppercase mb-1">Medio de Pago</label>
                    <select
                      value={payMethod}
                      onChange={e => setPayMethod(e.target.value)}
                      className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2.5 text-xs text-white"
                    >
                      {PAYMENT_METHODS.map(m => <option key={m} value={m}>{m}</option>)}
                    </select>
                  </div>
                </div>

                <div>
                  <label className="block text-[10px] font-bold text-slate-400 uppercase mb-1">Duración Cubierta</label>
                  <select
                    value={payDuration}
                    onChange={e => setPayDuration(Number(e.target.value))}
                    className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2.5 text-xs text-white"
                  >
                    <option value={30}>1 Mes (30 días)</option>
                    <option value={90}>Trimestre (90 días)</option>
                    <option value={180}>Semestre (180 días)</option>
                    <option value={365}>Año (365 días)</option>
                  </select>
                </div>

                <label className="flex items-center gap-2 p-3 rounded-xl bg-slate-950 border border-slate-800 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={payIsPartial}
                    onChange={e => setPayIsPartial(e.target.checked)}
                    className="rounded border-slate-600 bg-slate-900 text-orange-500"
                  />
                  <span className="text-xs text-slate-300">
                    Registrar como <strong className="text-orange-300">Abono Parcial</strong> (dejar diferencia como saldo pendiente)
                  </span>
                </label>

                <div>
                  <label className="block text-[10px] font-bold text-slate-400 uppercase mb-1">Observación (Opcional)</label>
                  <input
                    type="text"
                    value={payNote}
                    onChange={e => setPayNote(e.target.value)}
                    placeholder="Ej. Transferencia BancoEstado comprobante #4821"
                    className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-xs text-white"
                  />
                </div>

                <div className="flex justify-end gap-2 pt-2">
                  <button type="button" onClick={() => setPayModalUser(null)} className="px-4 py-2.5 rounded-xl bg-slate-800 text-slate-300 text-xs font-bold">
                    Cancelar
                  </button>
                  <button type="submit" disabled={paySaving} className="px-5 py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs font-black disabled:opacity-50">
                    {paySaving ? 'Guardando...' : 'Confirmar Pago'}
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}

      {/* ==================== MODAL FREEZE (CONGELAMIENTO DE PLAN) ==================== */}
      {freezeModalUser && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm">
          <div className="bg-slate-900 border border-cyan-500/40 rounded-3xl w-full max-w-md overflow-hidden shadow-2xl">
            <div className="px-5 py-4 border-b border-slate-800 flex items-center justify-between bg-slate-950/70">
              <div className="flex items-center gap-2">
                <Snowflake className="w-4 h-4 text-cyan-400" />
                <div>
                  <h3 className="text-sm font-black text-white">Congelar Plan (Freeze)</h3>
                  <p className="text-xs text-slate-400">{freezeModalUser.name}</p>
                </div>
              </div>
              <button type="button" onClick={() => setFreezeModalUser(null)} className="p-1.5 rounded-xl bg-slate-800 text-slate-300">
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleConfirmFreeze} className="p-5 space-y-3.5">
              <p className="text-xs text-slate-400">
                Pausa la membresía por lesión o viaje y extiende automáticamente la fecha de vencimiento los mismos días.
              </p>
              <div>
                <label className="block text-[10px] font-bold text-slate-400 uppercase mb-1">Días a Congelar</label>
                <div className="grid grid-cols-4 gap-2 mb-2">
                  {[7, 15, 30, 45].map(d => (
                    <button
                      key={d}
                      type="button"
                      onClick={() => setFreezeDays(d)}
                      className={`py-2 rounded-xl text-xs font-bold border ${
                        Number(freezeDays) === d
                          ? 'bg-cyan-500 text-slate-950 border-cyan-400'
                          : 'bg-slate-950 text-slate-300 border-slate-800'
                      }`}
                    >
                      {d} días
                    </button>
                  ))}
                </div>
                <input
                  type="number"
                  min="1"
                  max="180"
                  value={freezeDays}
                  onChange={e => setFreezeDays(Number(e.target.value))}
                  className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-xs text-white"
                />
              </div>
              <div>
                <label className="block text-[10px] font-bold text-slate-400 uppercase mb-1">Motivo</label>
                <input
                  type="text"
                  value={freezeReason}
                  onChange={e => setFreezeReason(e.target.value)}
                  placeholder="Lesión, vacaciones, viaje laboral..."
                  className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-xs text-white"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button type="button" onClick={() => setFreezeModalUser(null)} className="px-4 py-2.5 rounded-xl bg-slate-800 text-slate-300 text-xs font-bold">
                  Cancelar
                </button>
                <button type="submit" disabled={freezeSaving} className="px-5 py-2.5 rounded-xl bg-cyan-500 hover:bg-cyan-400 text-slate-950 text-xs font-black disabled:opacity-50">
                  {freezeSaving ? 'Aplicando...' : `Congelar ${freezeDays} días`}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
