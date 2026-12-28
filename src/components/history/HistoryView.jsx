import React, { useState, useMemo } from 'react';
import { useApp } from '../../context/AppContext';
import { Filter, Download, Trash2, ArrowLeft, ArrowRight, Sparkles, Activity, HelpCircle, ChevronDown, ChevronUp, Camera } from 'lucide-react';
import { parseLocalDate, toLocalISODate } from '../../utils/dateUtils';
import { getExerciseVbtModel } from '../../utils/videoVbtEngine';
import { VbtTrajectoryModal } from '../power/VbtTrajectoryModal';

export const HistoryView = () => {
  const {
    athletes,
    rmRecords,
    powerRecords,
    wellnessLogs,
    deleteRMRecord,
    deletePowerRecord,
    deleteWellnessLog,
    duplicateRecordsCount,
    purgeDuplicateRecords,
    isSuperAdmin,
    canInviteInActiveGym,
    isFreeSoloPlan,
    linkedAthlete
  } = useApp();

  const isStaffInActiveGym = Boolean(isSuperAdmin || canInviteInActiveGym || isFreeSoloPlan);
  const canEditRecord = (athleteId) => isStaffInActiveGym || Boolean(linkedAthlete && linkedAthlete.id === athleteId);

  const [typeFilter, setTypeFilter] = useState('ALL'); // 'ALL' | '1RM' | 'Potencia' | 'Wellness'
  const [athleteFilter, setAthleteFilter] = useState('');
  const [exerciseFilter, setExerciseFilter] = useState('');
  const [showWellnessHelp, setShowWellnessHelp] = useState(false);
  const [trajectoryModalItem, setTrajectoryModalItem] = useState(null);
  const [purging, setPurging] = useState(false);
  const [page, setPage] = useState(1);
  const itemsPerPage = 12;

  // Deduplicar también logs de Wellness exactos (mismo atleta, fecha, readiness y carga AU)
  const cleanWellnessRecords = useMemo(() => {
    const seen = new Set();
    const list = [];
    for (const w of (wellnessLogs || [])) {
      const athId = w.athleteId || w.userId || '';
      const dStr = w.date ? toLocalISODate(parseLocalDate(w.date)) : '';
      const sleep = Number(w.sleep ?? 4);
      const fatigue = Number(w.fatigue ?? w.energy ?? 4);
      const stress = Number(w.stress ?? 4);
      const doms = Number(w.doms ?? w.soreness ?? 4);
      const mood = w.mood !== undefined && w.mood !== null && Number(w.mood) > 0 ? Number(w.mood) : null;
      const hydration = w.hydration !== undefined && w.hydration !== null && Number(w.hydration) > 0 ? Number(w.hydration) : null;
      const itemCount = 4 + (mood !== null ? 1 : 0) + (hydration !== null ? 1 : 0);
      const sumScore = sleep + fatigue + stress + doms + (mood !== null ? mood : 0) + (hydration !== null ? hydration : 0);
      const readinessPct = Math.round((sumScore / (itemCount * 5)) * 100);
      const sRpe = Number(w.sRpe ?? w.srpe ?? 0);
      const dur = Number(w.durationMin ?? 0);
      const loadAU = Number(w.sessionLoad ?? (sRpe * dur));
      const knee = Number(w.patellarPain ?? w.kneePain ?? 0);
      const shoulder = Number(w.shoulderPain ?? 0);

      const sig = `${athId}|${dStr}|${readinessPct}|${loadAU}|${knee}|${shoulder}`;
      if (seen.has(sig)) continue;
      seen.add(sig);

      const readinessLabel = readinessPct >= 75 ? 'Óptimo' : readinessPct >= 55 ? 'Moderado' : 'Fatiga alta';
      const loadLabel = loadAU >= 850 ? 'Muy exigente' : loadAU >= 600 ? 'Alta' : loadAU >= 300 ? 'Moderada' : 'Ligera';

      const detailParts = [`Readiness ${readinessPct}% (${readinessLabel})`];
      if (loadAU > 0) detailParts.push(`${loadAU} AU · ${loadLabel} (sRPE ${sRpe}x${dur}m)`);
      if (knee > 0) detailParts.push(`Rodilla ${knee}/10`);
      if (shoulder > 0) detailParts.push(`Hombro ${shoulder}/10`);

      const tagsStr = Array.isArray(w.tags) && w.tags.length > 0 ? ` • ${w.tags.join(', ')}` : '';
      const subConcept = `Sueño ${sleep}/5 · Energía ${fatigue}/5 · Calma ${stress}/5 · DOMS ${doms}/5${mood !== null ? ` · Ánimo ${mood}/5` : ''}${hydration !== null ? ` · Hidratación ${hydration}/5` : ''}${tagsStr}`;

      list.push({
        id: w.id,
        type: 'Wellness',
        exercise: 'Check-in Wellness & Carga Interna',
        subtitle: subConcept,
        value: detailParts.join(' • '),
        userId: athId,
        fallbackName: w.athleteName || '',
        date: parseLocalDate(w.date)
      });
    }
    return list;
  }, [wellnessLogs]);

  // Combinar registros (ya deduplicados desde AppContext)
  const allRecords = useMemo(() => {
    return [
      ...(rmRecords || []).map(r => ({
        id: r.id,
        type: '1RM',
        exercise: r.exercise,
        subtitle: r.notes || '',
        value: `${r.weight} kg`,
        userId: r.userId,
        date: parseLocalDate(r.date)
      })),
      ...(powerRecords || []).map(p => {
        const model = getExerciseVbtModel(p.exercise);
        const isDlp = model.usesPeak;
        const primaryVel = isDlp ? (p.peakVelocity || p.velocity) : (p.meanVelocity || p.velocity);
        const parts = [];
        if (p.distance) parts.push(`${p.distance} cm`);
        if (p.load) parts.push(`${p.load} kg`);
        if (primaryVel) parts.push(`${isDlp ? 'VP' : 'VMP'} ${primaryVel} m/s`);
        if (p.romCm) parts.push(`ROM ${p.romCm} cm`);
        return {
          id: p.id,
          type: 'Potencia',
          exercise: p.exercise,
          subtitle: p.comment || p.notes || p.category || '',
          value: parts.join(' • ') || '-',
          userId: p.userId,
          date: parseLocalDate(p.date),
          rawRecord: p
        };
      }),
      ...cleanWellnessRecords
    ].sort((a, b) => b.date - a.date);
  }, [rmRecords, powerRecords, cleanWellnessRecords]);

  // Contadores por tipo
  const counts = useMemo(() => ({
    ALL: allRecords.length,
    '1RM': rmRecords?.length || 0,
    Potencia: powerRecords?.length || 0,
    Wellness: cleanWellnessRecords.length
  }), [allRecords.length, rmRecords, powerRecords, cleanWellnessRecords.length]);

  // Filtrado
  const filteredRecords = allRecords.filter(r => {
    const matchType = typeFilter === 'ALL' || r.type === typeFilter;
    const matchAthlete = !athleteFilter || r.userId === athleteFilter;
    const matchExercise = !exerciseFilter || r.exercise === exerciseFilter;
    return matchType && matchAthlete && matchExercise;
  });

  // Paginación
  const totalPages = Math.ceil(filteredRecords.length / itemsPerPage) || 1;
  const currentPageRecords = filteredRecords.slice((page - 1) * itemsPerPage, page * itemsPerPage);

  // Lista única de ejercicios presentes en los registros
  const recordedExercises = useMemo(
    () => Array.from(new Set(allRecords.filter(r => r.type !== 'Wellness').map(r => r.exercise))).sort(),
    [allRecords]
  );

  const getAthleteName = (id, fallback = '') => {
    const a = athletes.find(x => x.id === id);
    return a ? a.name : (fallback || 'Desconocido');
  };

  const handleExportJSON = () => {
    const dataStr = 'data:text/json;charset=utf-8,' + encodeURIComponent(JSON.stringify(filteredRecords, null, 2));
    const downloadAnchor = document.createElement('a');
    downloadAnchor.setAttribute('href', dataStr);
    downloadAnchor.setAttribute('download', `maxima_potencia_historial_${toLocalISODate(new Date())}.json`);
    document.body.appendChild(downloadAnchor);
    downloadAnchor.click();
    downloadAnchor.remove();
  };

  const handleDelete = async (record) => {
    if (confirm(`¿Estás seguro de eliminar este registro de ${record.exercise}?`)) {
      if (record.type === '1RM') {
        await deleteRMRecord(record.id);
      } else if (record.type === 'Potencia') {
        await deletePowerRecord(record.id);
      } else if (record.type === 'Wellness') {
        await deleteWellnessLog(record.id);
      }
    }
  };

  const handlePurgeDuplicates = async () => {
    if (!confirm(`¿Eliminar definitivamente ${duplicateRecordsCount} copias duplicadas almacenadas en la base de datos de esta sede? Se conservará intacto el registro original de cada marca.`)) {
      return;
    }
    setPurging(true);
    await purgeDuplicateRecords();
    setPurging(false);
  };

  return (
    <div className="space-y-5 animate-in fade-in duration-150">
      {/* Selector rápido por tipo de registro (1RM, Potencia/VBT, Wellness & Carga) */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2 bg-slate-900 border border-slate-800 p-1.5 rounded-2xl">
          {[
            { id: 'ALL', label: 'Todo el Historial' },
            { id: '1RM', label: 'Fuerza 1RM' },
            { id: 'Potencia', label: 'Potencia / VBT' },
            { id: 'Wellness', label: 'Wellness & Carga' }
          ].map(tab => {
            const active = typeFilter === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => {
                  setTypeFilter(tab.id);
                  if (tab.id === 'Wellness') setExerciseFilter('');
                  setPage(1);
                }}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold transition-all ${
                  active
                    ? tab.id === 'Wellness'
                      ? 'bg-emerald-600 text-white shadow'
                      : tab.id === 'Potencia'
                        ? 'bg-amber-500 text-slate-950 shadow'
                        : 'bg-red-600 text-white shadow'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                {tab.id === 'Wellness' && <Activity className="w-3.5 h-3.5" />}
                <span>{tab.label}</span>
                <span className={`text-[10px] px-1.5 py-0.5 rounded-md font-mono ${
                  active ? 'bg-black/25 text-current' : 'bg-slate-800 text-slate-400'
                }`}>
                  {counts[tab.id] || 0}
                </span>
              </button>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {cleanWellnessRecords.length > 0 && (
            <button
              type="button"
              onClick={() => setShowWellnessHelp(prev => !prev)}
              className={`flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold border transition-colors ${
                showWellnessHelp || typeFilter === 'Wellness'
                  ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-300 hover:bg-emerald-500/25'
                  : 'bg-slate-900 border-slate-800 text-slate-300 hover:text-white'
              }`}
            >
              <HelpCircle className="w-4 h-4 text-emerald-400" />
              <span>¿Qué es Readiness, AU y sRPE?</span>
              {showWellnessHelp ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
            </button>
          )}

          {isStaffInActiveGym && duplicateRecordsCount > 0 && (
            <button
              type="button"
              disabled={purging}
              onClick={handlePurgeDuplicates}
              className="flex items-center gap-2 bg-amber-500/15 hover:bg-amber-500/25 border border-amber-500/40 text-amber-300 text-xs font-bold px-3.5 py-2 rounded-xl transition-colors disabled:opacity-50"
              title="Se ocultaron copias duplicadas exactas de la vista; pulsa para borrarlas definitivamente de la nube"
            >
              <Sparkles className="w-4 h-4 text-amber-400" />
              <span>{purging ? 'Limpiando...' : `Limpiar ${duplicateRecordsCount} duplicados en nube`}</span>
            </button>
          )}
        </div>
      </div>

      {/* Guía explicativa rápida para atletas sobre Readiness, sRPE y AU */}
      {(showWellnessHelp || typeFilter === 'Wellness') && (
        <div className="bg-slate-900/90 border border-emerald-500/30 rounded-2xl p-4 sm:p-5 shadow-lg space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h4 className="text-xs sm:text-sm font-extrabold text-emerald-400 uppercase tracking-wider flex items-center gap-2">
              <HelpCircle className="w-4 h-4 shrink-0" />
              <span>Cómo interpretar tus resultados de Wellness y Carga</span>
            </h4>
            {showWellnessHelp && typeFilter !== 'Wellness' && (
              <button
                type="button"
                onClick={() => setShowWellnessHelp(false)}
                className="text-xs text-slate-400 hover:text-white font-semibold"
              >
                Ocultar
              </button>
            )}
          </div>

          <p className="text-xs text-slate-300 leading-relaxed">
            Ejemplo real:{' '}
            <code className="px-2 py-0.5 rounded bg-slate-950 border border-slate-800 text-emerald-300 font-mono font-bold">
              Readiness 80% (Óptimo) • 900 AU · Muy exigente (sRPE 5x180m)
            </code>
          </p>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
            <div className="bg-slate-950/80 border border-slate-800 rounded-xl p-3 space-y-1">
              <p className="font-extrabold text-emerald-400">1. Readiness (Disposición 0–100%)</p>
              <p className="text-slate-300 leading-relaxed">
                Indica qué tan recuperado estás hoy según tu sueño, energía, calma, dolor muscular (DOMS) y ánimo.
              </p>
              <p className="text-[11px] font-mono text-slate-400 pt-0.5">
                75–100% Óptimo · 55–74% Moderado · &lt;55% Fatiga alta
              </p>
            </div>

            <div className="bg-slate-950/80 border border-slate-800 rounded-xl p-3 space-y-1">
              <p className="font-extrabold text-amber-400">2. sRPE (Esfuerzo Percibido 1–10)</p>
              <p className="text-slate-300 leading-relaxed">
                Qué tan intenso sentiste el entrenamiento del <strong>1</strong> (muy suave) al <strong>10</strong> (esfuerzo máximo). En <code className="font-mono text-white">5x180m</code> significa esfuerzo <strong>5/10</strong> durante <strong>180 minutos</strong>.
              </p>
            </div>

            <div className="bg-slate-950/80 border border-slate-800 rounded-xl p-3 space-y-1">
              <p className="font-extrabold text-sky-400">3. AU (Unidades de Carga Interna)</p>
              <p className="text-slate-300 leading-relaxed">
                Se calcula multiplicando <strong>sRPE × Minutos</strong> (<code className="font-mono text-white">5 × 180 = 900 AU</code>). Resume el desgaste total de la sesión.
              </p>
              <p className="text-[11px] font-mono text-slate-400 pt-0.5">
                &lt;300 Ligera · 300–599 Moderada · 600–849 Alta · ≥850 Muy exigente
              </p>
            </div>
          </div>
        </div>
      )}

      {/* Filtros y Exportar */}
      <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 shadow-lg flex flex-col md:flex-row items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-3 w-full md:w-auto">
          <div className="flex items-center gap-2 text-slate-400 text-xs font-semibold uppercase">
            <Filter className="w-4 h-4" />
            <span>Filtros:</span>
          </div>

          <select
            value={athleteFilter}
            onChange={e => {
              setAthleteFilter(e.target.value);
              setPage(1);
            }}
            className="bg-slate-800 border border-slate-700 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:ring-2 focus:ring-red-500"
          >
            <option value="">Todos los Atletas</option>
            {athletes.map(a => (
              <option key={a.id} value={a.id}>{a.name}</option>
            ))}
          </select>

          {typeFilter !== 'Wellness' && (
            <select
              value={exerciseFilter}
              onChange={e => {
                setExerciseFilter(e.target.value);
                setPage(1);
              }}
              className="bg-slate-800 border border-slate-700 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:ring-2 focus:ring-red-500 max-w-[260px]"
            >
              <option value="">Todos los Ejercicios</option>
              {recordedExercises.map(ex => (
                <option key={ex} value={ex}>{ex}</option>
              ))}
            </select>
          )}

          {(athleteFilter || exerciseFilter || typeFilter !== 'ALL') && (
            <button
              onClick={() => {
                setTypeFilter('ALL');
                setAthleteFilter('');
                setExerciseFilter('');
                setPage(1);
              }}
              className="text-xs text-red-400 hover:text-red-300 font-semibold px-2 py-1"
            >
              Limpiar
            </button>
          )}
        </div>

        <button
          onClick={handleExportJSON}
          className="flex items-center gap-2 bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-200 text-xs font-semibold px-4 py-2 rounded-xl transition-colors w-full md:w-auto justify-center"
        >
          <Download className="w-4 h-4 text-emerald-400" />
          <span>Exportar a JSON</span>
        </button>
      </div>

      {/* Tabla del Historial */}
      <div className="bg-slate-900 border border-slate-800 rounded-2xl overflow-hidden shadow-xl">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-800 bg-slate-800/40 text-xs font-semibold text-slate-400 uppercase tracking-wider">
                <th className="py-3.5 px-5">Fecha</th>
                <th className="py-3.5 px-4">Atleta</th>
                <th className="py-3.5 px-4">Ejercicio / Registro</th>
                <th className="py-3.5 px-4 text-center">Tipo</th>
                <th className="py-3.5 px-4 text-right">Resultado</th>
                <th className="py-3.5 px-5 text-right">Acción</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/60 text-sm">
              {currentPageRecords.length === 0 ? (
                <tr>
                  <td colSpan="6" className="text-center py-12 text-slate-500">
                    No se encontraron registros en el historial para los filtros seleccionados.
                  </td>
                </tr>
              ) : (
                currentPageRecords.map((r) => (
                  <tr key={`${r.type}_${r.id}`} className="hover:bg-slate-800/30 transition-colors">
                    <td className="py-3.5 px-5 text-slate-400 text-xs font-mono whitespace-nowrap">
                      {r.date.toLocaleDateString('es-ES', { day: '2-digit', month: 'short', year: 'numeric' })}
                    </td>
                    <td className="py-3.5 px-4 font-semibold text-white">
                      {getAthleteName(r.userId, r.fallbackName)}
                    </td>
                    <td className="py-3.5 px-4 text-slate-200">
                      <div className="font-medium">{r.exercise}</div>
                      {r.subtitle && (
                        <div className="text-[11px] text-slate-400 mt-0.5">{r.subtitle}</div>
                      )}
                    </td>
                    <td className="py-3.5 px-4 text-center">
                      <span className={`text-[10px] font-bold px-2 py-0.5 rounded whitespace-nowrap ${
                        r.type === '1RM'
                          ? 'bg-red-500/10 text-red-400 border border-red-500/20'
                          : r.type === 'Wellness'
                            ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/20'
                            : 'bg-amber-500/10 text-amber-400 border border-amber-500/20'
                      }`}>
                        {r.type}
                      </span>
                    </td>
                    <td className="py-3.5 px-4 text-right font-mono font-bold text-white text-xs sm:text-sm">
                      {r.value}
                    </td>
                    <td className="py-3.5 px-5 text-right">
                      <div className="inline-flex items-center justify-end gap-1.5">
                        {Array.isArray(r.rawRecord?.trajectorySnapshots) && r.rawRecord.trajectorySnapshots.length > 0 && (
                          <button
                            type="button"
                            onClick={() => setTrajectoryModalItem({ record: r.rawRecord, athleteName: getAthleteName(r.userId, r.fallbackName) })}
                            className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-sky-600/20 hover:bg-sky-600/35 border border-sky-500/40 text-sky-300 text-[11px] font-bold transition-colors"
                            title="Ver 3 capturas de trayectoria"
                          >
                            <Camera className="w-3.5 h-3.5" />
                            <span className="hidden sm:inline">3 fotos</span>
                          </button>
                        )}
                        {canEditRecord(r.userId) && (
                          <button
                            onClick={() => handleDelete(r)}
                            className="p-1.5 text-slate-500 hover:text-red-400 rounded-lg hover:bg-slate-800 transition-colors"
                            title="Eliminar registro"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {/* Paginación */}
        {totalPages > 1 && (
          <div className="flex justify-between items-center px-5 py-3 border-t border-slate-800 bg-slate-900/60 text-xs text-slate-400">
            <span>Página {page} de {totalPages}</span>
            <div className="flex gap-2">
              <button
                disabled={page <= 1}
                onClick={() => setPage(page - 1)}
                className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 disabled:opacity-40 disabled:hover:bg-slate-800"
              >
                <ArrowLeft className="w-4 h-4" />
              </button>
              <button
                disabled={page >= totalPages}
                onClick={() => setPage(page + 1)}
                className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 disabled:opacity-40 disabled:hover:bg-slate-800"
              >
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}
      </div>

      {trajectoryModalItem && (
        <VbtTrajectoryModal
          record={trajectoryModalItem.record}
          athleteName={trajectoryModalItem.athleteName}
          onClose={() => setTrajectoryModalItem(null)}
        />
      )}
    </div>
  );
};
