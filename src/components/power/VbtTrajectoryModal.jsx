// src/components/power/VbtTrajectoryModal.jsx
import React, { useState } from 'react';
import {
  X,
  Activity,
  MessageSquare,
  Download,
  Camera,
  Dumbbell,
  Zap,
  Calendar,
  LayoutGrid,
  Info,
  Ruler,
  Percent,
  Gauge
} from 'lucide-react';
import { getExerciseVbtModel } from '../../utils/videoVbtEngine';
import { saveImageUniversal } from '../../utils/nativeShare';

export const VbtTrajectoryModal = ({ record, athleteName, onClose }) => {
  const snapshots = Array.isArray(record?.trajectorySnapshots) ? record.trajectorySnapshots : [];
  const [activeTab, setActiveTab] = useState(snapshots.length > 0 ? 'grid' : 'detail'); // 'grid' | 'detail' | 'start' | 'peak' | 'catch'

  if (!record) return null;

  const activeSnap = snapshots.find(s => s.key === activeTab) || snapshots[0] || null;
  const vbtModel = getExerciseVbtModel(record.exercise);
  const isDlp = record.velocityMetric ? record.velocityMetric === 'VP' : vbtModel.usesPeak;
  const vpVal = Number(record.peakVelocity) || (isDlp ? Number(record.velocity) || 0 : 0);
  const vmpVal = Number(record.meanVelocity) || (!isDlp ? Number(record.velocity) || 0 : 0);
  const primaryVel = isDlp ? (vpVal || vmpVal) : (vmpVal || vpVal);
  const formattedDate = record.date?.toDate
    ? record.date.toDate().toLocaleDateString('es-ES')
    : (record.date || '--');

  const handleDownloadImage = async (snap) => {
    if (!snap?.imageDataUrl) return;
    const safeEx = String(record.exercise || 'vbt').replace(/[^a-zA-Z0-9_-]+/g, '_').slice(0, 32);
    await saveImageUniversal({
      dataUrl: snap.imageDataUrl,
      filename: `VBT_${safeEx}_${snap.key}.jpg`,
      title: `Trayectoria VBT · ${record.exercise || 'VBT'}`
    });
  };

  return (
    <div
      className="fixed inset-0 z-[90] bg-black/80 backdrop-blur-sm flex items-center justify-center p-3 sm:p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-3xl h-[84dvh] sm:h-[680px] max-h-[90dvh] flex flex-col overflow-hidden bg-slate-900 border border-slate-700 rounded-2xl shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Cabecera fija */}
        <div className="shrink-0 px-4 sm:px-5 py-3.5 border-b border-slate-800 bg-slate-950/80 flex items-start justify-between gap-3">
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <Activity className="w-4 h-4 text-sky-400 shrink-0" />
              <h3 className="text-sm sm:text-base font-black text-white truncate">
                Trayectoria VBT · {record.exercise || 'Levantamiento'}
              </h3>
            </div>
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 mt-1 text-[11px] text-slate-400">
              {athleteName && (
                <span className="font-bold text-slate-200">{athleteName}</span>
              )}
              <span className="inline-flex items-center gap-1">
                <Calendar className="w-3 h-3 text-slate-500" />
                {formattedDate}
              </span>
              {record.load > 0 && (
                <span className="inline-flex items-center gap-1 font-mono text-amber-300 font-bold">
                  <Dumbbell className="w-3 h-3" />
                  {record.load} kg
                </span>
              )}
              {primaryVel > 0 && (
                <span className="inline-flex items-center gap-1 font-mono text-emerald-400 font-bold">
                  <Zap className="w-3 h-3" />
                  {isDlp ? 'VP' : 'VMP'} {primaryVel} m/s
                </span>
              )}
              {record.romCm > 0 && (
                <span className="font-mono text-sky-300 font-semibold">
                  ROM {record.romCm} cm
                </span>
              )}
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white transition-colors shrink-0"
            title="Cerrar"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Barra de pestañas fija */}
        <div className="shrink-0 px-4 sm:px-5 py-2.5 border-b border-slate-800 bg-slate-900/90 flex items-center gap-1.5 overflow-x-auto">
          {snapshots.length > 0 && (
            <button
              type="button"
              onClick={() => setActiveTab('grid')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold whitespace-nowrap transition-all ${
                activeTab === 'grid'
                  ? 'bg-sky-600 text-white shadow'
                  : 'bg-slate-800/70 text-slate-300 hover:text-white hover:bg-slate-800'
              }`}
            >
              <LayoutGrid className="w-3.5 h-3.5" />
              <span>3 Fases</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => setActiveTab('detail')}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold whitespace-nowrap transition-all ${
              activeTab === 'detail'
                ? 'bg-emerald-600 text-white shadow'
                : 'bg-slate-800/70 text-slate-300 hover:text-white hover:bg-slate-800'
            }`}
          >
            <Info className="w-3.5 h-3.5" />
            <span>Detalle y Guía</span>
          </button>

          {snapshots.map((snap, idx) => (
            <button
              key={snap.key || idx}
              type="button"
              onClick={() => setActiveTab(snap.key)}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold whitespace-nowrap transition-all ${
                activeTab === snap.key
                  ? 'bg-amber-500 text-slate-950 shadow'
                  : 'bg-slate-800/70 text-slate-300 hover:text-white hover:bg-slate-800'
              }`}
            >
              <Camera className="w-3.5 h-3.5" />
              <span>{idx + 1}. {snap.shortLabel || snap.label}</span>
            </button>
          ))}
        </div>

        {/* Contenido scrollable */}
        <div className="flex-1 overflow-y-auto custom-scrollbar p-4 sm:p-5 space-y-4">
          {activeTab === 'detail' ? (
            <div className="space-y-3">
              {/* Modelo aplicado */}
              <div className="p-3.5 rounded-xl bg-slate-950 border border-slate-800 flex flex-wrap items-center justify-between gap-2">
                <div>
                  <span className="text-[10px] font-black uppercase tracking-wider text-sky-400 block">
                    Modelo Biomecánico Aplicado
                  </span>
                  <p className="text-xs font-bold text-white mt-0.5">
                    {isDlp
                      ? 'Derivado Olímpico (DLP) — Prioriza Velocidad Pico (VP)'
                      : 'Fuerza Tradicional (Ley de Hill) — Prioriza Velocidad Media Propulsiva (VMP)'}
                  </p>
                </div>
                <span className={`px-2.5 py-1 rounded-lg text-[10px] font-black border ${
                  isDlp
                    ? 'bg-amber-500/15 border-amber-500/40 text-amber-300'
                    : 'bg-sky-500/15 border-sky-500/40 text-sky-300'
                }`}>
                  {isDlp ? 'Escala VP (Pico)' : 'Escala VMP (Media)'}
                </span>
              </div>

              {/* Explicación de cada métrica del registro */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="p-3.5 rounded-xl bg-slate-950 border border-slate-800 space-y-1">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-black text-amber-400 inline-flex items-center gap-1.5">
                      <Zap className="w-3.5 h-3.5" />
                      <span>VP — Velocidad Pico</span>
                    </span>
                    <span className="text-sm font-mono font-black text-white">
                      {vpVal > 0 ? `${vpVal} m/s` : '--'}
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-400 leading-relaxed">
                    Velocidad máxima instantánea que alcanzó la barra en el momento de mayor potencia. Es la métrica clave en Arranque, Cargada, Envión y tirones olímpicos.
                  </p>
                </div>

                <div className="p-3.5 rounded-xl bg-slate-950 border border-slate-800 space-y-1">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-black text-sky-400 inline-flex items-center gap-1.5">
                      <Gauge className="w-3.5 h-3.5" />
                      <span>VMP — Velocidad Media Propulsiva</span>
                    </span>
                    <span className="text-sm font-mono font-black text-white">
                      {vmpVal > 0 ? `${vmpVal} m/s` : '--'}
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-400 leading-relaxed">
                    Velocidad promedio durante toda la subida de la barra. Es la métrica principal para regular cargas en Sentadilla, Press Banca y Peso Muerto.
                  </p>
                </div>

                <div className="p-3.5 rounded-xl bg-slate-950 border border-slate-800 space-y-1">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-black text-emerald-400 inline-flex items-center gap-1.5">
                      <Ruler className="w-3.5 h-3.5" />
                      <span>ROM — Rango de Movimiento</span>
                    </span>
                    <span className="text-sm font-mono font-black text-white">
                      {record.romCm ? `${record.romCm} cm` : '--'}
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-400 leading-relaxed">
                    <strong>Range of Movement (Recorrido vertical)</strong>: distancia total en centímetros que subió la barra desde el inicio hasta el punto más alto del levantamiento.
                  </p>
                </div>

                <div className="p-3.5 rounded-xl bg-slate-950 border border-slate-800 space-y-1">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-black text-purple-400 inline-flex items-center gap-1.5">
                      <Percent className="w-3.5 h-3.5" />
                      <span>%1RM Estimado</span>
                    </span>
                    <span className="text-sm font-mono font-black text-white">
                      {record.estimated1RMPct ? `${record.estimated1RMPct}%` : '--'}
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-400 leading-relaxed">
                    Porcentaje estimado de tu fuerza máxima (1RM) calculado automáticamente según la velocidad de la barra, sin necesidad de llegar al fallo.
                  </p>
                </div>
              </div>

              {(record.reps > 0 || record.velocityLossPct > 0) && (
                <div className="p-3.5 rounded-xl bg-slate-950 border border-slate-800 flex flex-wrap items-center justify-between gap-3 text-xs">
                  {record.reps > 0 && (
                    <div>
                      <span className="text-[10px] uppercase font-bold text-slate-400 block">Repeticiones Analizadas</span>
                      <span className="font-mono font-black text-white">{record.reps} rep(s)</span>
                    </div>
                  )}
                  {record.velocityLossPct > 0 && (
                    <div>
                      <span className="text-[10px] uppercase font-bold text-slate-400 block">Pérdida de Velocidad (Fatiga)</span>
                      <span className="font-mono font-black text-amber-300">-{record.velocityLossPct}%</span>
                    </div>
                  )}
                </div>
              )}
            </div>
          ) : snapshots.length === 0 ? (
            <div className="py-12 text-center text-xs text-slate-400">
              Este registro no contiene capturas de trayectoria guardadas.
            </div>
          ) : activeTab === 'grid' ? (
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              {snapshots.map((snap, idx) => (
                <div
                  key={snap.key || idx}
                  className="bg-slate-950 border border-slate-800 rounded-xl overflow-hidden flex flex-col group"
                >
                  <button
                    type="button"
                    onClick={() => setActiveTab(snap.key)}
                    className="relative bg-black aspect-[3/4] sm:aspect-[4/5] w-full overflow-hidden"
                    title="Tocar para ampliar"
                  >
                    <img
                      src={snap.imageDataUrl}
                      alt={snap.label}
                      className="w-full h-full object-contain group-hover:scale-[1.02] transition-transform"
                    />
                    <span className="absolute top-2 left-2 px-2 py-0.5 rounded-md bg-slate-950/85 border border-sky-500/40 text-[10px] font-black text-sky-300">
                      {idx + 1}. {snap.shortLabel || snap.label}
                    </span>
                    {snap.velocity != null && (
                      <span className="absolute bottom-2 right-2 px-2 py-0.5 rounded-md bg-slate-950/85 border border-emerald-500/40 text-[10px] font-mono font-black text-emerald-300">
                        {Number(snap.velocity).toFixed(2)} m/s
                      </span>
                    )}
                  </button>
                  <div className="p-2.5 flex items-center justify-between gap-2 text-[11px]">
                    <div className="min-w-0">
                      <p className="font-bold text-white truncate">{snap.label}</p>
                      <p className="text-[10px] text-slate-400 font-mono">
                        t = {Number(snap.timeSec || 0).toFixed(2)}s
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleDownloadImage(snap)}
                      className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white shrink-0"
                      title="Descargar imagen"
                    >
                      <Download className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          ) : activeSnap ? (
            <div className="space-y-3">
              <div className="relative rounded-xl overflow-hidden bg-black border border-slate-800 flex items-center justify-center max-h-[400px]">
                <img
                  src={activeSnap.imageDataUrl}
                  alt={activeSnap.label}
                  className="max-h-[400px] w-auto object-contain"
                />
              </div>
              <div className="flex flex-wrap items-center justify-between gap-2 bg-slate-950 border border-slate-800 rounded-xl px-3.5 py-2.5 text-xs">
                <div>
                  <p className="font-black text-white">{activeSnap.label}</p>
                  <p className="text-[11px] text-slate-400 font-mono">
                    Instante: {Number(activeSnap.timeSec || 0).toFixed(2)}s
                    {activeSnap.velocity != null ? ` · Velocidad vertical: ${Number(activeSnap.velocity).toFixed(2)} m/s` : ''}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => handleDownloadImage(activeSnap)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-sky-600 hover:bg-sky-500 text-white text-xs font-bold"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Descargar Foto</span>
                </button>
              </div>
            </div>
          ) : null}

          {/* Resumen técnico + Comentario */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            <div className="p-2.5 rounded-xl bg-slate-950 border border-slate-800">
              <span className="text-[10px] uppercase font-bold text-slate-400 block">Vel. Pico (VP)</span>
              <span className="text-sm font-mono font-black text-amber-400">
                {record.peakVelocity ? `${record.peakVelocity} m/s` : '--'}
              </span>
            </div>
            <div className="p-2.5 rounded-xl bg-slate-950 border border-slate-800">
              <span className="text-[10px] uppercase font-bold text-slate-400 block">Vel. Media (VMP)</span>
              <span className="text-sm font-mono font-black text-sky-400">
                {record.meanVelocity ? `${record.meanVelocity} m/s` : '--'}
              </span>
            </div>
            <div className="p-2.5 rounded-xl bg-slate-950 border border-slate-800">
              <span className="text-[10px] uppercase font-bold text-slate-400 block">ROM</span>
              <span className="text-sm font-mono font-black text-emerald-400">
                {record.romCm ? `${record.romCm} cm` : '--'}
              </span>
            </div>
            <div className="p-2.5 rounded-xl bg-slate-950 border border-slate-800">
              <span className="text-[10px] uppercase font-bold text-slate-400 block">%1RM Est.</span>
              <span className="text-sm font-mono font-black text-purple-400">
                {record.estimated1RMPct ? `${record.estimated1RMPct}%` : '--'}
              </span>
            </div>
          </div>

          {(record.comment || record.notes) && (
            <div className="p-3.5 rounded-xl bg-slate-950 border border-slate-800 space-y-1.5">
              <div className="flex items-center gap-1.5 text-[11px] font-black uppercase tracking-wider text-sky-400">
                <MessageSquare className="w-3.5 h-3.5" />
                <span>Comentario Técnico</span>
              </div>
              {record.comment && (
                <p className="text-xs text-white leading-relaxed whitespace-pre-wrap">
                  {record.comment}
                </p>
              )}
              {record.notes && record.notes !== record.comment && (
                <p className="text-[11px] text-slate-400 leading-relaxed">
                  {record.notes}
                </p>
              )}
            </div>
          )}
        </div>

        {/* Pie fijo */}
        <div className="shrink-0 px-4 sm:px-5 py-3 border-t border-slate-800 bg-slate-950/80 flex items-center justify-between gap-2">
          <span className="text-[11px] text-slate-400">
            Trayectoria: cian (ascenso) · ámbar (descenso/recepción)
          </span>
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-white text-xs font-bold transition-colors"
          >
            Cerrar
          </button>
        </div>
      </div>
    </div>
  );
};
