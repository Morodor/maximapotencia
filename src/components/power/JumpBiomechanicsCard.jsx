import React from 'react';
import {
  Dumbbell,
  Scale,
  Flame,
  Gauge,
  Zap,
  ArrowUpCircle,
  PlaneTakeoff,
  Timer,
  Activity,
  X
} from 'lucide-react';
import { computeJumpBiomechanics } from '../../utils/videoVbtEngine';

const fmt = (val, decimals = 2) => {
  const num = Number(val);
  if (!Number.isFinite(num)) return '--';
  return num.toLocaleString('es-ES', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals
  });
};

/**
 * Tarjeta biomecánica completa de salto vertical (estilo My Jump 3 / Samozino et al., 2008).
 * Muestra Altura, Fuerza (N y N/kg), Potencia (W y W/kg), Velocidad media y de despegue,
 * Impulso (kg·m/s), Tiempo de vuelo (ms) y, si aplica, Tiempo de contacto y RSI.
 */
export const JumpBiomechanicsCard = ({
  metrics,
  title = 'Salto Vertical',
  athleteName = '',
  dateLabel = '',
  compact = false
}) => {
  if (!metrics) return null;

  return (
    <div className="rounded-2xl bg-slate-950/90 border border-slate-800 p-4 space-y-3">
      {/* Cabecera */}
      <div className="flex items-center justify-between gap-2 text-[11px]">
        <div className="min-w-0">
          <span className="font-black uppercase tracking-wider text-emerald-400 block truncate">
            {title}
          </span>
          {(athleteName || dateLabel) && (
            <span className="text-slate-400 truncate block">
              {athleteName}{athleteName && dateLabel ? ' · ' : ''}{dateLabel}
            </span>
          )}
        </div>
        {metrics.bodyWeightKg > 0 && (
          <span className="px-2 py-0.5 rounded-md bg-slate-900 border border-slate-800 font-mono text-[10px] text-slate-300 shrink-0">
            Peso ref.: {metrics.bodyWeightKg} kg
          </span>
        )}
      </div>

      {/* Hero Altura */}
      <div className={`text-center ${compact ? 'py-1.5' : 'py-2.5'}`}>
        <div className={`${compact ? 'text-4xl' : 'text-5xl'} font-mono font-black text-white tracking-tight leading-none`}>
          {fmt(metrics.heightCm, 1)}
        </div>
        <p className="text-xs font-semibold text-slate-400 mt-1">
          Altura de salto (cm)
        </p>
      </div>

      {/* Bloque 1: Fuerza y Fuerza Relativa */}
      <div className="rounded-xl bg-slate-900/90 border border-slate-800 divide-y divide-slate-800/80">
        <div className="px-3.5 py-2.5 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 text-xs text-slate-300 font-medium">
            <Dumbbell className="w-4 h-4 text-rose-400 shrink-0" />
            <span>Fuerza</span>
          </div>
          <span className="font-mono font-bold text-sm text-white">
            {fmt(metrics.meanForceN, 2)} N
          </span>
        </div>
        <div className="px-3.5 py-2.5 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 text-xs text-slate-300 font-medium">
            <Scale className="w-4 h-4 text-rose-400/80 shrink-0" />
            <span>Fuerza relativa</span>
          </div>
          <span className="font-mono font-bold text-sm text-white">
            {fmt(metrics.relativeForceNkg, 2)} N/kg
          </span>
        </div>
      </div>

      {/* Bloque 2: Potencia y Potencia Relativa */}
      <div className="rounded-xl bg-slate-900/90 border border-slate-800 divide-y divide-slate-800/80">
        <div className="px-3.5 py-2.5 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 text-xs text-slate-300 font-medium">
            <Flame className="w-4 h-4 text-amber-400 shrink-0" />
            <span>Potencia</span>
          </div>
          <div className="text-right">
            <span className="font-mono font-bold text-sm text-white block">
              {fmt(metrics.meanPowerWatts, 2)} W
            </span>
            {metrics.peakPowerWatts > 0 && (
              <span className="font-mono text-[10px] text-slate-500">
                Pico Sayers: {metrics.peakPowerWatts} W
              </span>
            )}
          </div>
        </div>
        <div className="px-3.5 py-2.5 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 text-xs text-slate-300 font-medium">
            <Scale className="w-4 h-4 text-amber-400/80 shrink-0" />
            <span>Potencia relativa</span>
          </div>
          <span className="font-mono font-bold text-sm text-white">
            {fmt(metrics.relativePowerWkg, 2)} W/kg
          </span>
        </div>
      </div>

      {/* Bloque 3: Velocidad media y Velocidad de despegue */}
      <div className="rounded-xl bg-slate-900/90 border border-slate-800 divide-y divide-slate-800/80">
        <div className="px-3.5 py-2.5 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 text-xs text-slate-300 font-medium">
            <Gauge className="w-4 h-4 text-sky-400 shrink-0" />
            <span>Velocidad</span>
          </div>
          <span className="font-mono font-bold text-sm text-white">
            {fmt(metrics.meanVelocity, 2)} m/s
          </span>
        </div>
        <div className="px-3.5 py-2.5 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 text-xs text-slate-300 font-medium">
            <Zap className="w-4 h-4 text-yellow-400 shrink-0" />
            <span>Velocidad de despegue</span>
          </div>
          <span className="font-mono font-bold text-sm text-white">
            {fmt(metrics.takeoffVelocity, 2)} m/s
          </span>
        </div>
      </div>

      {/* Bloque 4: Impulso */}
      <div className="rounded-xl bg-slate-900/90 border border-slate-800 px-3.5 py-2.5 flex items-center justify-between gap-3">
        <div className="flex items-center gap-2.5 text-xs text-slate-300 font-medium">
          <ArrowUpCircle className="w-4 h-4 text-emerald-400 shrink-0" />
          <span>Impulso</span>
        </div>
        <span className="font-mono font-bold text-sm text-white">
          {fmt(metrics.impulse, 2)} kg·m/s
        </span>
      </div>

      {/* Bloque 5: Tiempo de vuelo (+ Contacto / RSI si es Drop Jump) */}
      <div className="rounded-xl bg-slate-900/90 border border-slate-800 divide-y divide-slate-800/80">
        <div className="px-3.5 py-2.5 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 text-xs text-slate-300 font-medium">
            <PlaneTakeoff className="w-4 h-4 text-purple-400 shrink-0" />
            <span>T. de vuelo</span>
          </div>
          <span className="font-mono font-bold text-sm text-white">
            {metrics.flightTimeMs} ms
          </span>
        </div>
        {metrics.contactTimeMs != null && (
          <div className="px-3.5 py-2.5 flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 text-xs text-slate-300 font-medium">
              <Timer className="w-4 h-4 text-indigo-400 shrink-0" />
              <span>T. de contacto</span>
            </div>
            <span className="font-mono font-bold text-sm text-white">
              {metrics.contactTimeMs} ms
            </span>
          </div>
        )}
        {metrics.rsi != null && (
          <div className="px-3.5 py-2.5 flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 text-xs text-slate-300 font-medium">
              <Activity className="w-4 h-4 text-emerald-400 shrink-0" />
              <span>RSI (Reactividad)</span>
            </div>
            <span className="font-mono font-bold text-sm text-emerald-300">
              {fmt(metrics.rsi, 2)}
            </span>
          </div>
        )}
      </div>
    </div>
  );
};

/**
 * Extrae o recalcula las métricas biomecánicas de cualquier registro guardado de salto
 * (compatible con registros nuevos y con registros antiguos que solo tenían altura en cm).
 */
export const resolveJumpRecordBiomechanics = (record, athlete = null) => {
  if (!record) return null;
  const bw = Number(record.bodyWeightKg) || Number(athlete?.weight) || 75;
  const hBody = Number(athlete?.height) || null;
  const hCm = Number(record.jumpHeightCm || record.distance || 0);
  const fMs = Number(record.flightTimeMs || 0);
  if (hCm <= 0 && fMs <= 0) return null;

  const computed = computeJumpBiomechanics({
    heightCm: fMs > 0 ? null : hCm,
    flightTimeMs: fMs > 0 ? fMs : null,
    bodyWeightKg: bw,
    heightBodyCm: hBody,
    contactTimeMs: record.contactTimeMs || null
  });
  if (!computed) return null;

  return {
    ...computed,
    meanForceN: Number(record.meanForceN) > 0 ? Number(record.meanForceN) : computed.meanForceN,
    relativeForceNkg: Number(record.relativeForceNkg) > 0 ? Number(record.relativeForceNkg) : computed.relativeForceNkg,
    meanPowerWatts: Number(record.meanPowerWatts) > 0 ? Number(record.meanPowerWatts) : computed.meanPowerWatts,
    relativePowerWkg: Number(record.relativePowerWkg) > 0 ? Number(record.relativePowerWkg) : computed.relativePowerWkg,
    meanVelocity: Number(record.meanVelocity) > 0 ? Number(record.meanVelocity) : computed.meanVelocity,
    takeoffVelocity: Number(record.takeoffVelocity) > 0 ? Number(record.takeoffVelocity) : computed.takeoffVelocity,
    impulse: Number(record.impulse) > 0 ? Number(record.impulse) : computed.impulse,
    peakPowerWatts: Number(record.peakPowerWatts) > 0 ? Number(record.peakPowerWatts) : computed.peakPowerWatts,
    rsi: record.rsi != null ? Number(record.rsi) : computed.rsi
  };
};

/**
 * Modal de tamaño fijo para inspeccionar el perfil biomecánico completo de un registro de salto.
 */
export const JumpDetailModal = ({ record, athlete, onClose }) => {
  if (!record) return null;
  const metrics = resolveJumpRecordBiomechanics(record, athlete);
  if (!metrics) return null;

  const dateLabel = record.date?.toDate
    ? record.date.toDate().toLocaleDateString('es-ES')
    : (record.date || '');

  return (
    <div
      className="fixed inset-0 z-[95] bg-black/80 backdrop-blur-sm flex items-center justify-center p-3 sm:p-4"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md h-[84dvh] sm:h-[640px] max-h-[90dvh] flex flex-col overflow-hidden bg-slate-900 border border-slate-700 rounded-2xl shadow-2xl"
      >
        <div className="shrink-0 px-4 py-3.5 border-b border-slate-800 flex items-center justify-between gap-3">
          <div className="min-w-0">
            <h3 className="text-sm font-black text-white truncate">
              Ficha Biomecánica de Salto
            </h3>
            <p className="text-[11px] text-slate-400 truncate">
              {record.exercise}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition-colors shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto custom-scrollbar p-4 space-y-3">
          <JumpBiomechanicsCard
            metrics={metrics}
            title={record.exercise || 'Salto Vertical'}
            athleteName={athlete?.name || ''}
            dateLabel={dateLabel}
          />
          {(record.comment || record.notes) && (
            <div className="p-3 rounded-xl bg-slate-950/70 border border-slate-800 text-xs text-slate-300">
              <span className="text-[10px] font-bold uppercase text-slate-500 block mb-1">
                Notas del registro
              </span>
              <p className="leading-relaxed">{record.comment || record.notes}</p>
            </div>
          )}
        </div>

        <div className="shrink-0 px-4 py-3 border-t border-slate-800 flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs font-bold text-white transition-colors"
          >
            Cerrar
          </button>
        </div>
      </div>
    </div>
  );
};
