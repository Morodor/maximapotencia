import React, { useMemo, useState } from 'react';
import { useApp } from '../context/AppContext';
import { UserAvatar } from '../components/common/UserAvatar';
import {
  DollarSign,
  CreditCard,
  CheckCircle2,
  AlertTriangle,
  Clock,
  Download,
  MessageCircle,
  Search,
  Calendar
} from 'lucide-react';

const STATUS_META = {
  paid: { label: 'Al día', cls: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/35' },
  due_soon: { label: 'Por vencer', cls: 'bg-amber-500/15 text-amber-300 border-amber-500/35' },
  overdue: { label: 'Vencido', cls: 'bg-red-500/15 text-red-300 border-red-500/35' },
  trial: { label: 'Prueba', cls: 'bg-sky-500/15 text-sky-300 border-sky-500/35' },
  exempt: { label: 'Exento / Staff', cls: 'bg-slate-700/50 text-slate-300 border-slate-600/60' }
};

const formatMoney = (amount = 0, currency = 'CLP') => {
  const n = Number(amount) || 0;
  if (currency === 'USD') return `US$${n.toLocaleString('es-CL', { maximumFractionDigits: 2 })}`;
  return `$${Math.round(n).toLocaleString('es-CL')}`;
};

const getEffectiveStatus = (billing = {}, role = 'pending') => {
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

export const AdminBillingModule = ({ onOpenUsers }) => {
  const { registeredUsers, recordUserPayment, showNotification } = useApp();
  const [statusFilter, setStatusFilter] = useState('all');
  const [search, setSearch] = useState('');

  const accounts = useMemo(() => {
    return (registeredUsers || []).map(u => {
      const uid = u.uid || u.id;
      const billing = u.billing || {};
      const status = getEffectiveStatus(billing, u.role);
      return {
        ...u,
        uid,
        name: u.displayName || u.name || u.email?.split('@')[0] || 'Usuario',
        billing,
        effectiveStatus: status
      };
    }).sort((a, b) => {
      const order = { overdue: 0, due_soon: 1, paid: 2, trial: 3, exempt: 4 };
      return (order[a.effectiveStatus] ?? 5) - (order[b.effectiveStatus] ?? 5) || a.name.localeCompare(b.name);
    });
  }, [registeredUsers]);

  const currentMonthPrefix = new Date().toISOString().slice(0, 7);

  const summary = useMemo(() => {
    const projectedCLP = accounts
      .filter(a => (a.billing.currency || 'CLP') === 'CLP' && Number(a.billing.monthlyFee) > 0 && a.status !== 'inactive')
      .reduce((s, a) => s + Number(a.billing.monthlyFee), 0);

    const overdueCLP = accounts
      .filter(a => (a.billing.currency || 'CLP') === 'CLP' && a.effectiveStatus === 'overdue' && Number(a.billing.monthlyFee) > 0)
      .reduce((s, a) => s + Number(a.billing.monthlyFee), 0);

    const allPayments = [];
    accounts.forEach(a => {
      (a.billing.paymentHistory || []).forEach(p => {
        allPayments.push({ ...p, userName: a.name, userEmail: a.email });
      });
    });
    allPayments.sort((a, b) => String(b.date || '').localeCompare(String(a.date || '')));

    const collectedThisMonthCLP = allPayments
      .filter(p => (p.currency || 'CLP') === 'CLP' && String(p.date || '').startsWith(currentMonthPrefix))
      .reduce((s, p) => s + (Number(p.amount) || 0), 0);

    return {
      projectedCLP,
      overdueCLP,
      collectedThisMonthCLP,
      overdueCount: accounts.filter(a => a.effectiveStatus === 'overdue').length,
      dueSoonCount: accounts.filter(a => a.effectiveStatus === 'due_soon').length,
      paidCount: accounts.filter(a => a.effectiveStatus === 'paid').length,
      recentPayments: allPayments.slice(0, 15)
    };
  }, [accounts, currentMonthPrefix]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return accounts.filter(a => {
      if (statusFilter !== 'all' && a.effectiveStatus !== statusFilter) return false;
      if (q) {
        const hit =
          a.name.toLowerCase().includes(q) ||
          (a.email || '').toLowerCase().includes(q) ||
          (a.billing.planName || '').toLowerCase().includes(q);
        if (!hit) return false;
      }
      return true;
    });
  }, [accounts, statusFilter, search]);

  const handleWhatsApp = (u) => {
    const cleanPhone = (u.phone || '').replace(/[^\d+]/g, '').replace(/^\+/, '');
    if (!cleanPhone) {
      showNotification('Agrega el teléfono en RRHH & Usuarios para enviar WhatsApp.', true);
      return;
    }
    const feeTxt = u.billing?.monthlyFee ? formatMoney(u.billing.monthlyFee, u.billing.currency || 'CLP') : '';
    const dueTxt = u.billing?.nextDueDate ? ` (vencimiento: ${u.billing.nextDueDate})` : '';
    const msg = `Hola ${u.name}, te escribimos desde Máxima Potencia respecto a tu ${u.billing?.planName || 'mensualidad'}${feeTxt ? ` por ${feeTxt}` : ''}${dueTxt}. Quedamos atentos a tu comprobante.`;
    window.open(`https://wa.me/${cleanPhone}?text=${encodeURIComponent(msg)}`, '_blank', 'noopener,noreferrer');
  };

  const handleExportFinanceCSV = () => {
    const headers = ['Nombre', 'Email', 'Telefono', 'Plan', 'Monto', 'Moneda', 'Estado', 'Ultimo_Pago', 'Proximo_Vencimiento', 'Medio_Pago'];
    const rows = filtered.map(u => [
      `"${(u.name || '').replace(/"/g, '""')}"`,
      `"${(u.email || '').replace(/"/g, '""')}"`,
      `"${(u.phone || '').replace(/"/g, '""')}"`,
      `"${(u.billing.planName || '').replace(/"/g, '""')}"`,
      Number(u.billing.monthlyFee) || 0,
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

  return (
    <div className="space-y-5 animate-in fade-in">
      {/* KPIs Financieros */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4 space-y-1">
          <div className="flex items-center justify-between text-slate-400">
            <span className="text-[11px] font-bold uppercase tracking-wider">Recaudado Mes</span>
            <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
          </div>
          <p className="text-2xl font-black text-emerald-400">{formatMoney(summary.collectedThisMonthCLP, 'CLP')}</p>
          <p className="text-[11px] text-slate-400">Mes {currentMonthPrefix}</p>
        </div>

        <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4 space-y-1">
          <div className="flex items-center justify-between text-slate-400">
            <span className="text-[11px] font-bold uppercase tracking-wider">Proyectado Mensual</span>
            <DollarSign className="w-4 h-4 text-sky-400 shrink-0" />
          </div>
          <p className="text-2xl font-black text-white">{formatMoney(summary.projectedCLP, 'CLP')}</p>
          <p className="text-[11px] text-slate-400">{summary.paidCount} cuentas al día</p>
        </div>

        <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4 space-y-1">
          <div className="flex items-center justify-between text-slate-400">
            <span className="text-[11px] font-bold uppercase tracking-wider">Por Vencer (≤5d)</span>
            <Clock className="w-4 h-4 text-amber-400 shrink-0" />
          </div>
          <p className="text-2xl font-black text-amber-300">{summary.dueSoonCount}</p>
          <p className="text-[11px] text-slate-400">Cuentas próximas a cobro</p>
        </div>

        <div className={`border rounded-2xl p-4 space-y-1 ${summary.overdueCount > 0 ? 'bg-red-950/20 border-red-500/40' : 'bg-slate-900 border-slate-800'}`}>
          <div className="flex items-center justify-between text-slate-400">
            <span className="text-[11px] font-bold uppercase tracking-wider">Saldo Vencido</span>
            <AlertTriangle className={`w-4 h-4 shrink-0 ${summary.overdueCount > 0 ? 'text-red-400' : 'text-slate-500'}`} />
          </div>
          <p className={`text-2xl font-black ${summary.overdueCount > 0 ? 'text-red-400' : 'text-white'}`}>
            {formatMoney(summary.overdueCLP, 'CLP')}
          </p>
          <p className="text-[11px] text-slate-400">{summary.overdueCount} cuenta(s) vencidas</p>
        </div>
      </div>

      {/* Filtros Financieros */}
      <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4 flex flex-col sm:flex-row gap-2.5">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Buscar por nombre, correo o plan..."
            className="w-full bg-slate-950 border border-slate-800 rounded-xl pl-10 pr-4 py-2.5 text-xs text-white focus:outline-none focus:ring-2 focus:ring-emerald-500"
          />
        </div>
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="bg-slate-950 border border-slate-800 rounded-xl px-3 py-2.5 text-xs text-slate-200 focus:outline-none focus:ring-2 focus:ring-emerald-500"
        >
          <option value="all">Todos los estados ({accounts.length})</option>
          <option value="overdue">Vencidos ({summary.overdueCount})</option>
          <option value="due_soon">Por vencer ({summary.dueSoonCount})</option>
          <option value="paid">Al día ({summary.paidCount})</option>
          <option value="trial">Prueba</option>
          <option value="exempt">Exento / Staff</option>
        </select>
        <button
          type="button"
          onClick={handleExportFinanceCSV}
          className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-xs font-bold text-slate-200 shrink-0"
        >
          <Download className="w-3.5 h-3.5 text-emerald-400" />
          <span>Exportar CSV</span>
        </button>
      </div>

      {/* Lista de Cuentas y Cobros */}
      <div className="space-y-2.5">
        {filtered.map(u => {
          const meta = STATUS_META[u.effectiveStatus] || STATUS_META.exempt;
          return (
            <div key={u.uid} className="bg-slate-900 border border-slate-800 rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <UserAvatar profile={u} name={u.name} email={u.email} color={u.color} size="sm" showCrown={u.role === 'super_admin'} />
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-sm font-extrabold text-white truncate">{u.name}</span>
                    <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold border whitespace-nowrap ${meta.cls}`}>
                      {meta.label}
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-400 truncate">
                    {u.billing.planName || 'Sin plan configurado'}
                    {u.billing.nextDueDate ? ` · Vence ${u.billing.nextDueDate}` : ''}
                    {u.billing.lastPaymentDate ? ` · Últ. pago ${u.billing.lastPaymentDate}` : ''}
                  </p>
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
                  onClick={() => recordUserPayment({
                    uid: u.uid,
                    amount: Number(u.billing.monthlyFee) || 0,
                    currency: u.billing.currency || 'CLP',
                    method: u.billing.paymentMethod || 'Transferencia',
                    planName: u.billing.planName || 'Mensualidad Estándar'
                  })}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold"
                >
                  <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                  <span>Registrar Pago</span>
                </button>

                {u.phone && (
                  <button
                    type="button"
                    onClick={() => handleWhatsApp(u)}
                    className="p-2 rounded-xl bg-slate-800 hover:bg-emerald-600/20 border border-slate-700 text-emerald-400"
                    title="Recordatorio WhatsApp"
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
                    Editar Plan
                  </button>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {/* Últimos Pagos Registrados */}
      <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4 sm:p-5 space-y-3">
        <div className="flex items-center gap-2">
          <Calendar className="w-4 h-4 text-emerald-400" />
          <h3 className="text-xs font-black uppercase tracking-wider text-slate-300">
            Últimos Pagos Registrados ({summary.recentPayments.length})
          </h3>
        </div>
        {summary.recentPayments.length === 0 ? (
          <p className="text-xs text-slate-500 italic">Aún no hay pagos registrados en el historial.</p>
        ) : (
          <div className="space-y-2">
            {summary.recentPayments.map((p, idx) => (
              <div key={`${p.id}_${idx}`} className="flex items-center justify-between gap-3 bg-slate-950 border border-slate-800 rounded-xl px-3.5 py-2.5 text-xs">
                <div className="min-w-0">
                  <p className="font-bold text-white truncate">{p.userName}</p>
                  <p className="text-[11px] text-slate-400 truncate">{p.method} · {p.note || 'Mensualidad'}</p>
                </div>
                <div className="text-right shrink-0">
                  <p className="font-black text-emerald-400">{formatMoney(p.amount, p.currency || 'CLP')}</p>
                  <p className="font-mono text-[10px] text-slate-500">{p.date}</p>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
