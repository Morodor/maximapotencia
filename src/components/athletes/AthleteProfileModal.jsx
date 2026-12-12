import React, { useState, useMemo, useEffect } from 'react';
import { useApp } from '../../context/AppContext';
import {
  X,
  Award,
  Scale,
  Ruler,
  Cake,
  History,
  Activity,
  FileText,
  Share2,
  Sparkles,
  GitCompare,
  AlertCircle,
  CheckCircle2,
  TrendingUp
} from 'lucide-react';
import { AthleteReportModal } from '../reports/AthleteReportModal';
import { RadarChart } from '../reports/RadarChart';
import { UserAvatar } from '../common/UserAvatar';
import { PRShareCardModal } from '../common/PRShareCardModal';
import { computeAthletePerformance } from '../../utils/athleteMetrics';

export const AthleteProfileModal = ({ athlete, isOpen, onClose, onGoToHistory }) => {
  const {
    athletes,
    rmRecords,
    powerRecords,
    getAthleteGroups,
    setCurrentPanel,
    recordAthleteWeighIn,
    updateAthlete
  } = useApp();

  const liveAthlete = useMemo(
    () => (athlete ? athletes.find(a => a.id === athlete.id) || athlete : null),
    [athletes, athlete]
  );

  const [isReportOpen, setIsReportOpen] = useState(false);
  const [sharePRData, setSharePRData] = useState(null);
  const [compareMode, setCompareMode] = useState('auto'); // 'auto' | 'initial' | 'd90' | 'd180' | 'none'
  const [showWeighInForm, setShowWeighInForm] = useState(false);
  const [weighInput, setWeighInput] = useState('');
  const [weighDateInput, setWeighDateInput] = useState(() => new Date().toISOString().split('T')[0]);
  const [sexInput, setSexInput] = useState('M');

  useEffect(() => {
    if (liveAthlete) {
      setWeighInput(liveAthlete.weight ? String(liveAthlete.weight) : '');
      setSexInput(liveAthlete.sex || 'M');
      setWeighDateInput(new Date().toISOString().split('T')[0]);
      setShowWeighInForm(false);
      setCompareMode('auto');
    }
  }, [liveAthlete?.id]);

  const perf = useMemo(
    () => (liveAthlete ? computeAthletePerformance(liveAthlete, rmRecords, powerRecords) : null),
    [liveAthlete, rmRecords, powerRecords]
  );

  const uniquePRs = useMemo(() => {
    if (!liveAthlete) return {};
    const map = {};
    rmRecords.filter(r => r.userId === liveAthlete.id).forEach(r => {
      if (!map[r.exercise] || r.weight > map[r.exercise].value) {
        map[r.exercise] = { value: r.weight, unit: 'kg', date: r.date };
      }
    });
    powerRecords.filter(r => r.userId === liveAthlete.id).forEach(r => {
      const val = r.distance || r.velocity || r.load || 0;
      const unit = r.distance ? 'cm' : r.velocity ? 'm/s' : 'kg';
      if (val > 0 && (!map[r.exercise] || val > map[r.exercise].value)) {
        map[r.exercise] = { value: val, unit, date: r.date };
      }
    });
    return map;
  }, [liveAthlete, rmRecords, powerRecords]);

  if (!isOpen || !liveAthlete || !perf) return null;

  const athleteGroups = getAthleteGroups(liveAthlete);

  // Resolver snapshot comparativo activo ("Antes vs Ahora")
  const resolvedCompareKey = (() => {
    if (compareMode !== 'auto') return compareMode;
    if (perf.radarSnapshots?.d90?.hasData) return 'd90';
    if (perf.radarSnapshots?.initial?.hasData) return 'initial';
    if (perf.radarSnapshots?.d180?.hasData) return 'd180';
    return 'none';
  })();

  const activeComparison =
    resolvedCompareKey !== 'none' && perf.radarSnapshots?.[resolvedCompareKey]?.hasData
      ? perf.radarSnapshots[resolvedCompareKey]
      : null;

  const handleQuickWeighIn = async (e) => {
    e.preventDefault();
    const ok = await recordAthleteWeighIn(liveAthlete.id, weighInput, weighDateInput, sexInput);
    if (ok) {
      setShowWeighInForm(false);
    }
  };

  const handleToggleSex = async (nextSex) => {
    setSexInput(nextSex);
    await updateAthlete(liveAthlete.id, { sex: nextSex });
  };

  // Datos para el gráfico dual SVG (Peso Corporal vs Fuerza Relativa)
  const timelinePoints = (perf.weightTimeline || []).slice(-8);

  return (
    <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4">
      <div className="bg-slate-900 border border-slate-800 rounded-3xl p-5 sm:p-7 w-full max-w-4xl h-[88dvh] sm:h-[760px] max-h-[92dvh] shadow-2xl relative overflow-y-auto custom-scrollbar animate-in fade-in zoom-in-95 duration-150">
        <button
          type="button"
          onClick={onClose}
          className="absolute top-5 right-5 text-slate-400 hover:text-white p-2 rounded-full hover:bg-slate-800 transition-colors"
        >
          <X className="w-5 h-5" />
        </button>

        {/* Header del Perfil */}
        <div className="flex flex-col sm:flex-row items-center justify-between gap-5 pb-5 border-b border-slate-800 text-center sm:text-left pr-8">
          <div className="flex flex-col sm:flex-row items-center gap-5">
            <UserAvatar
              profile={liveAthlete}
              size="xl"
              className="rounded-full ring-2 ring-red-500/40"
            />
            <div>
              <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2">
                <h3 className="text-2xl font-extrabold text-white">{liveAthlete.name}</h3>
                {perf.overallScore > 0 && (
                  <span className="text-xs font-black font-mono px-2.5 py-0.5 rounded-full bg-red-600/20 text-red-300 border border-red-500/30">
                    Índice {perf.overallScore}/100
                  </span>
                )}
                {perf.iwfCategory.code !== 'Sin peso' && (
                  <span className="text-xs font-black px-2.5 py-0.5 rounded-full bg-sky-500/15 text-sky-300 border border-sky-500/30">
                    🏋️ {perf.iwfCategory.fullLabel}{perf.iwfCategory.isOlympic ? ' • LA28' : ''}
                  </span>
                )}
              </div>
              {liveAthlete.nickname && (
                <p className="text-red-400 font-medium text-sm">"{liveAthlete.nickname}"</p>
              )}

              {athleteGroups.length > 0 && (
                <div className="flex flex-wrap items-center justify-center sm:justify-start gap-1.5 mt-2">
                  {athleteGroups.map(g => (
                    <span
                      key={g.id}
                      className="text-[10px] font-bold px-2 py-0.5 rounded-full border shadow-xs"
                      style={{
                        backgroundColor: `${g.color}15`,
                        color: g.color,
                        borderColor: `${g.color}40`
                      }}
                    >
                      ● {g.name}
                    </span>
                  ))}
                </div>
              )}

              <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2.5 mt-3 text-xs text-slate-300 font-medium">
                {perf.ageInfo.age !== null && (
                  <span className="flex items-center gap-1 bg-slate-800 px-2.5 py-1 rounded-lg border border-slate-700">
                    <Cake className="w-3.5 h-3.5 text-amber-400" />
                    <span>{perf.ageInfo.age} años</span>
                    {perf.ageInfo.bonusPct > 0 && (
                      <span className="text-[10px] text-amber-400 font-bold ml-1">
                        (+{perf.ageInfo.bonusPct}% edad)
                      </span>
                    )}
                  </span>
                )}
                <button
                  type="button"
                  onClick={() => setShowWeighInForm(!showWeighInForm)}
                  className="flex items-center gap-1 bg-slate-800 hover:bg-slate-700 px-2.5 py-1 rounded-lg border border-slate-700 transition-colors"
                  title="Registrar o actualizar peso corporal"
                >
                  <Scale className="w-3.5 h-3.5 text-blue-400" />
                  <span>{liveAthlete.weight ? `${liveAthlete.weight} kg` : 'Sin peso'}</span>
                </button>
                {liveAthlete.height && (
                  <span className="flex items-center gap-1 bg-slate-800 px-2.5 py-1 rounded-lg border border-slate-700">
                    <Ruler className="w-3.5 h-3.5 text-emerald-400" /> {liveAthlete.height} cm
                  </span>
                )}
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setIsReportOpen(true)}
              className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-gradient-to-r from-red-600 to-amber-600 hover:from-red-500 hover:to-amber-500 text-white font-bold text-xs shadow-md shadow-red-950/40 transition-all"
            >
              <FileText className="w-3.5 h-3.5" />
              <span>Informe Oficial PDF</span>
            </button>
            <button
              type="button"
              onClick={() => {
                onClose();
                setCurrentPanel('analysis');
              }}
              className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-red-600/15 hover:bg-red-600/25 text-red-400 border border-red-500/30 text-xs font-semibold transition-colors"
            >
              <Activity className="w-3.5 h-3.5" />
              <span>VBT →</span>
            </button>
            {onGoToHistory && (
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onGoToHistory(liveAthlete.id);
                }}
                className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 border border-slate-700 text-xs font-semibold transition-colors"
              >
                <History className="w-3.5 h-3.5" />
                <span>Historial</span>
              </button>
            )}
          </div>
        </div>

        {/* Banner de Solicitud Mensual de Pesaje (>=30 días o sin fecha reciente) */}
        {(perf.weighInStatus.needsMonthlyWeighIn || showWeighInForm) && (
          <div className={`mt-5 p-4 rounded-2xl border transition-all ${
            perf.weighInStatus.needsMonthlyWeighIn
              ? 'bg-amber-500/10 border-amber-500/40'
              : 'bg-slate-800/70 border-slate-700'
          }`}>
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
              <div className="flex items-start gap-2.5">
                <AlertCircle className={`w-4 h-4 shrink-0 mt-0.5 ${perf.weighInStatus.needsMonthlyWeighIn ? 'text-amber-400' : 'text-sky-400'}`} />
                <div>
                  <p className="text-xs font-extrabold text-white">
                    {perf.weighInStatus.needsMonthlyWeighIn
                      ? 'Control Mensual de Peso Corporal Requerido'
                      : 'Registrar Nuevo Control de Peso Corporal'}
                  </p>
                  <p className="text-[11px] text-slate-300 mt-0.5">
                    {perf.weighInStatus.daysSinceWeighIn !== null
                      ? `Último pesaje registrado hace ${perf.weighInStatus.daysSinceWeighIn} días.`
                      : 'Aún no se registra una fecha de pesaje mensual.'}{' '}
                    Actualiza el peso para mantener exactas todas las fórmulas de Fuerza Relativa (x BW) y su categoría IWF.
                  </p>
                </div>
              </div>

              <form onSubmit={handleQuickWeighIn} className="flex flex-wrap items-center gap-2 shrink-0">
                <input
                  type="number"
                  step="0.1"
                  required
                  value={weighInput}
                  onChange={e => setWeighInput(e.target.value)}
                  placeholder="Peso (kg)"
                  className="w-24 bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-xs font-mono font-bold text-white focus:outline-none focus:ring-2 focus:ring-amber-400"
                />
                <select
                  value={sexInput}
                  onChange={e => setSexInput(e.target.value)}
                  className="bg-slate-950 border border-slate-700 rounded-xl px-2.5 py-2 text-xs font-bold text-white"
                  title="Rama Oficial IWF"
                >
                  <option value="M">M (IWF)</option>
                  <option value="F">F (IWF)</option>
                </select>
                <input
                  type="date"
                  value={weighDateInput}
                  onChange={e => setWeighDateInput(e.target.value)}
                  className="bg-slate-950 border border-slate-700 rounded-xl px-2.5 py-2 text-xs text-white"
                />
                <button
                  type="submit"
                  className="px-3.5 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-black text-xs shadow transition-all active:scale-95"
                >
                  Guardar Peso
                </button>
              </form>
            </div>
          </div>
        )}

        {/* Radar 8D Comparativo ("Antes vs Ahora") + Los 8 Pilares Oficiales */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 my-6 items-center">
          <div className="lg:col-span-5 bg-slate-800/40 border border-slate-800 rounded-2xl p-4 flex flex-col items-center">
            <div className="w-full flex flex-col items-center gap-2 mb-1">
              <div className="flex items-center gap-1.5 text-[11px] font-extrabold uppercase tracking-wider text-slate-300">
                <GitCompare className="w-3.5 h-3.5 text-red-400" />
                <span>Radar 8D: Antes vs Ahora</span>
              </div>

              {/* Selector de polígono comparativo */}
              <div className="flex flex-wrap items-center justify-center gap-1 bg-slate-950/80 p-1 rounded-xl border border-slate-800 text-[10px]">
                {[
                  { id: 'initial', label: 'Base Inicial', enabled: perf.radarSnapshots?.initial?.hasData },
                  { id: 'd90', label: 'Hace 90d', enabled: perf.radarSnapshots?.d90?.hasData },
                  { id: 'd180', label: 'Hace 180d', enabled: perf.radarSnapshots?.d180?.hasData },
                  { id: 'none', label: 'Solo Actual', enabled: true }
                ].map(opt => {
                  const isActive = resolvedCompareKey === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      disabled={!opt.enabled}
                      onClick={() => setCompareMode(opt.id)}
                      className={`px-2 py-1 rounded-lg font-bold transition-all ${
                        isActive
                          ? 'bg-red-600 text-white shadow-xs'
                          : opt.enabled
                            ? 'text-slate-400 hover:text-white'
                            : 'text-slate-600 cursor-not-allowed opacity-50'
                      }`}
                    >
                      {opt.label}
                    </button>
                  );
                })}
              </div>
            </div>

            <RadarChart
              data={perf.radarData}
              comparisonData={activeComparison}
              theme="dark"
              size={265}
            />
          </div>

          <div className="lg:col-span-7 space-y-3">
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
              {[
                { key: 'backSquat', title: 'Sent. Posterior', val: perf.bestBackSquat > 0 ? `${perf.bestBackSquat} kg` : 'N/R', sub: perf.relBackSquat !== '-' ? `${perf.relBackSquat}x BW` : '1RM', color: 'text-white', labelColor: 'text-slate-400' },
                { key: 'frontSquat', title: 'Sent. Anterior', val: perf.bestFrontSquat > 0 ? `${perf.bestFrontSquat} kg` : 'N/R', sub: perf.relFrontSquat !== '-' ? `${perf.relFrontSquat}x BW` : '1RM', color: 'text-white', labelColor: 'text-slate-400' },
                { key: 'upperPush', title: 'Empuje Sup.', val: perf.bestUpperPush > 0 ? `${perf.bestUpperPush} kg` : 'N/R', sub: perf.relUpperPush !== '-' ? `${perf.relUpperPush}x BW` : 'Banca / Jerk', color: 'text-orange-400', labelColor: 'text-orange-400' },
                { key: 'clean', title: 'Clean (DLP)', val: perf.bestClean > 0 ? `${perf.bestClean} kg` : 'N/R', sub: perf.cleanCount > 0 ? `${perf.cleanCount} reg. DLP` : 'Cargadas', color: 'text-emerald-400', labelColor: 'text-emerald-400' },
                { key: 'snatch', title: 'Snatch (DLP)', val: perf.bestSnatch > 0 ? `${perf.bestSnatch} kg` : 'N/R', sub: perf.snatchCount > 0 ? `${perf.snatchCount} reg. DLP` : 'Arranques', color: 'text-red-400', labelColor: 'text-red-400' },
                { key: 'cmj', title: 'CMJ Promedio', val: perf.avgCMJ > 0 ? `${perf.avgCMJ} cm` : 'N/R', sub: perf.bestCMJ > 0 ? `Pico: ${perf.bestCMJ}` : 'Vertical', color: 'text-amber-400', labelColor: 'text-amber-400' },
                { key: 'relStrength', title: 'F. Relativa', val: perf.avgRelStrength > 0 ? `${perf.avgRelStrengthStr}x` : 'N/R', sub: 'Media global', color: 'text-sky-400', labelColor: 'text-sky-400' },
                { key: 'vbt', title: 'VBT Pico/Med', val: perf.peakVelocity > 0 ? `${perf.peakVelocity}/${perf.avgVelocity}` : 'N/R', sub: `${perf.vbtCount} series m/s`, color: 'text-white', labelColor: 'text-purple-400' }
              ].map((card, idx) => {
                const prevAxis = activeComparison?.axes?.[idx];
                const currAxis = perf.radarData.axes[idx];
                const deltaScore = prevAxis && currAxis.raw !== 'N/R' && prevAxis.raw !== 'N/R'
                  ? currAxis.score - prevAxis.score
                  : 0;

                return (
                  <div key={card.key} className="bg-slate-800/70 border border-slate-700/50 p-3 rounded-2xl">
                    <div className="flex items-center justify-between gap-1">
                      <span className={`text-[10px] font-bold uppercase block truncate ${card.labelColor}`}>
                        {card.title}
                      </span>
                      {deltaScore !== 0 && (
                        <span className={`text-[9px] font-mono font-black px-1 rounded ${
                          deltaScore > 0 ? 'bg-emerald-500/15 text-emerald-400' : 'bg-amber-500/15 text-amber-400'
                        }`}>
                          {deltaScore > 0 ? `+${deltaScore}p` : `${deltaScore}p`}
                        </span>
                      )}
                    </div>
                    <p className={`text-base font-black font-mono mt-0.5 ${card.color}`}>
                      {card.val}
                    </p>
                    <p className="text-[10px] text-slate-400 font-mono truncate">{card.sub}</p>
                  </div>
                );
              })}
            </div>

            {/* Estado de Intensidad / Plateau individual */}
            {perf.plateauInfo.isPlateaued && (
              <div className="p-3 rounded-xl bg-red-500/10 border border-red-500/30 flex items-center justify-between gap-2 text-xs">
                <span className="text-red-300 font-semibold">
                  ⚠️ Alerta Plateau: lleva <strong>{perf.plateauInfo.daysSinceHeavyAttempt ?? '+45'} días</strong> sin intentos ≥90% 1RM
                  {perf.plateauInfo.lastHeavyExercise ? ` (último: ${perf.plateauInfo.lastHeavyExercise} ${perf.plateauInfo.lastHeavyWeight} kg)` : ''}.
                </span>
              </div>
            )}
          </div>
        </div>

        {/* Sección: Evolución de Peso Corporal, Categoría Oficial IWF & Fuerza Relativa (x BW) */}
        <div className="mb-6 bg-slate-800/40 border border-slate-800 rounded-2xl p-4 sm:p-5 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-800">
            <div>
              <h4 className="text-xs sm:text-sm font-extrabold uppercase tracking-wider text-white flex items-center gap-2">
                <Scale className="w-4 h-4 text-sky-400" />
                <span>Curva de Peso Corporal, Categoría IWF & Fuerza Relativa</span>
              </h4>
              <p className="text-[11px] text-slate-400 mt-0.5">
                {perf.iwfCategory.code !== 'Sin peso'
                  ? `División actual: ${perf.iwfCategory.fullLabel}${perf.iwfCategory.marginToLimit !== null ? ` (margen de ${perf.iwfCategory.marginToLimit} kg hasta el límite de ${perf.iwfCategory.limit} kg)` : ' (Categoría Superpesada)'}`
                  : 'Registra el peso corporal mensual para asignar categoría oficial IWF y calcular Fuerza Relativa.'}
              </p>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <div className="flex items-center bg-slate-900 border border-slate-700 rounded-xl p-0.5 text-[10px] font-bold">
                <button
                  type="button"
                  onClick={() => handleToggleSex('M')}
                  className={`px-2.5 py-1 rounded-lg transition-all ${
                    (liveAthlete.sex || 'M') === 'M' ? 'bg-sky-600 text-white' : 'text-slate-400 hover:text-white'
                  }`}
                >
                  ♂ Masc.
                </button>
                <button
                  type="button"
                  onClick={() => handleToggleSex('F')}
                  className={`px-2.5 py-1 rounded-lg transition-all ${
                    liveAthlete.sex === 'F' ? 'bg-pink-600 text-white' : 'text-slate-400 hover:text-white'
                  }`}
                >
                  ♀ Fem.
                </button>
              </div>

              <button
                type="button"
                onClick={() => setShowWeighInForm(!showWeighInForm)}
                className="px-3 py-1.5 rounded-xl bg-sky-600/20 hover:bg-sky-600/30 text-sky-300 border border-sky-500/30 text-xs font-bold transition-all"
              >
                + Pesaje Mensual
              </button>
            </div>
          </div>

          {/* Diagnóstico de Evolución Peso vs Fuerza Relativa */}
          {perf.weightEvolutionSummary && (
            <div className={`p-3 rounded-xl border text-xs flex items-center gap-2.5 ${
              perf.weightEvolutionSummary.improvedRel
                ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-300'
                : 'bg-slate-900/70 border-slate-700 text-slate-300'
            }`}>
              {perf.weightEvolutionSummary.improvedRel ? (
                <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
              ) : (
                <TrendingUp className="w-4 h-4 text-sky-400 shrink-0" />
              )}
              <span className="font-semibold">{perf.weightEvolutionSummary.insight}</span>
            </div>
          )}

          {/* Gráfico SVG Dual: Peso Corporal (kg) vs Fuerza Relativa (x BW) */}
          {timelinePoints.length === 0 ? (
            <p className="text-xs text-slate-500 text-center py-4">
              Aún no hay pesajes registrados. Usa el botón "+ Pesaje Mensual" para iniciar la curva.
            </p>
          ) : timelinePoints.length === 1 ? (
            <div className="flex flex-col sm:flex-row items-center justify-between gap-3 bg-slate-900/60 border border-slate-800 rounded-xl p-3.5 text-xs">
              <div className="flex items-center gap-3">
                <span className="px-2.5 py-1 rounded-lg bg-sky-500/15 text-sky-300 font-mono font-bold">
                  {timelinePoints[0].weight} kg ({timelinePoints[0].iwfCode})
                </span>
                <span className="px-2.5 py-1 rounded-lg bg-emerald-500/15 text-emerald-300 font-mono font-bold">
                  F. Relativa: {timelinePoints[0].relStrength > 0 ? `${timelinePoints[0].relStrength.toFixed(2)}x BW` : '-'}
                </span>
              </div>
              <span className="text-[11px] text-slate-400">
                1 pesaje registrado ({timelinePoints[0].date}). Con el próximo control mensual verás la curva comparativa.
              </span>
            </div>
          ) : (
            (() => {
              const svgW = 560;
              const svgH = 148;
              const padX = 42;
              const padTop = 22;
              const padBot = 36;
              const plotW = svgW - padX * 2;
              const plotH = svgH - padTop - padBot;

              const weights = timelinePoints.map(p => p.weight);
              const rels = timelinePoints.map(p => p.relStrength || 0);
              const minW = Math.min(...weights) - 1.5;
              const maxW = Math.max(...weights) + 1.5;
              const minR = Math.max(0, Math.min(...rels) - 0.08);
              const maxR = Math.max(...rels, 0.5) + 0.08;

              const getX = (idx) => padX + (idx / (timelinePoints.length - 1)) * plotW;
              const getYW = (w) => padTop + plotH - ((w - minW) / Math.max(0.5, maxW - minW)) * plotH;
              const getYR = (r) => padTop + plotH - ((r - minR) / Math.max(0.05, maxR - minR)) * plotH;

              const weightPath = timelinePoints.map((p, i) => `${getX(i)},${getYW(p.weight)}`).join(' ');
              const relPath = timelinePoints.map((p, i) => `${getX(i)},${getYR(p.relStrength || 0)}`).join(' ');

              return (
                <div className="space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
                    <div className="flex items-center gap-4">
                      <span className="flex items-center gap-1.5 font-bold text-sky-400">
                        <span className="w-2.5 h-2.5 rounded-full bg-sky-400 inline-block" />
                        <span>Peso Corporal (kg)</span>
                      </span>
                      <span className="flex items-center gap-1.5 font-bold text-emerald-400">
                        <span className="w-2.5 h-2.5 rounded-full bg-emerald-400 inline-block" />
                        <span>Fuerza Relativa Media (x BW)</span>
                      </span>
                    </div>
                    <span className="text-slate-500 font-mono text-[10px]">
                      {timelinePoints.length} controles registrados
                    </span>
                  </div>

                  <svg viewBox={`0 0 ${svgW} ${svgH}`} className="w-full h-auto bg-slate-950/60 rounded-xl border border-slate-800/80 p-1">
                    {/* Guías horizontales */}
                    {[0, 0.5, 1].map((g, gi) => {
                      const gy = padTop + g * plotH;
                      return (
                        <line
                          key={gi}
                          x1={padX - 10}
                          y1={gy}
                          x2={svgW - padX + 10}
                          y2={gy}
                          stroke="#1e293b"
                          strokeDasharray="3 3"
                          strokeWidth="1"
                        />
                      );
                    })}

                    {/* Línea Fuerza Relativa (Esmeralda) */}
                    <polyline
                      fill="none"
                      stroke="#10b981"
                      strokeWidth="2.2"
                      strokeDasharray="4 2"
                      points={relPath}
                    />

                    {/* Línea Peso Corporal (Celeste) */}
                    <polyline
                      fill="none"
                      stroke="#38bdf8"
                      strokeWidth="2.5"
                      points={weightPath}
                    />

                    {/* Nodos y etiquetas */}
                    {timelinePoints.map((pt, idx) => {
                      const x = getX(idx);
                      const yW = getYW(pt.weight);
                      const yR = getYR(pt.relStrength || 0);
                      const shortDate = pt.date === 'Base'
                        ? 'Base'
                        : pt.date.slice(5).split('-').reverse().join('/');

                      return (
                        <g key={idx}>
                          <circle cx={x} cy={yR} r="3.5" fill="#10b981" stroke="#0f172a" strokeWidth="1.5" />
                          <text
                            x={x}
                            y={Math.min(svgH - padBot - 2, yR + 12)}
                            textAnchor="middle"
                            fill="#34d399"
                            fontSize="8.8"
                            fontWeight="700"
                            className="font-mono"
                          >
                            {pt.relStrength > 0 ? `${pt.relStrength.toFixed(2)}x` : ''}
                          </text>

                          <circle cx={x} cy={yW} r="4" fill="#38bdf8" stroke="#0f172a" strokeWidth="1.5" />
                          <text
                            x={x}
                            y={Math.max(12, yW - 7)}
                            textAnchor="middle"
                            fill="#e0f2fe"
                            fontSize="9.2"
                            fontWeight="800"
                            className="font-mono"
                          >
                            {pt.weight}kg
                          </text>

                          <text
                            x={x}
                            y={svgH - 17}
                            textAnchor="middle"
                            fill="#94a3b8"
                            fontSize="8.5"
                            fontWeight="600"
                          >
                            {shortDate}
                          </text>
                          <text
                            x={x}
                            y={svgH - 6}
                            textAnchor="middle"
                            fill="#64748b"
                            fontSize="7.8"
                            fontWeight="700"
                          >
                            {pt.iwfCode}
                          </text>
                        </g>
                      );
                    })}
                  </svg>
                </div>
              );
            })()
          )}
        </div>

        {/* Sugerencia Automática con Factor Edad, IWF y Plateau */}
        <div className="mb-6 bg-slate-800/50 border border-slate-700/60 rounded-2xl p-4">
          <div className="flex items-center gap-2 text-xs font-extrabold uppercase tracking-wider text-amber-400 mb-1.5">
            <Sparkles className="w-4 h-4" />
            <span>Diagnóstico & Sugerencia según Edad, Categoría IWF y Perfil</span>
          </div>
          <p className="text-xs text-slate-300 leading-relaxed">
            {perf.autoCoachSuggestion}
          </p>
        </div>

        {/* Récords Personales (PRs) */}
        <div>
          <h4 className="text-sm font-bold text-white flex items-center gap-2 mb-3">
            <Award className="w-4 h-4 text-red-500" />
            <span>Mejores Marcas por Ejercicio (PRs)</span>
          </h4>

          {Object.keys(uniquePRs).length === 0 ? (
            <p className="text-xs text-slate-500 text-center py-6">Este atleta aún no tiene registros de 1RM o potencia.</p>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2.5">
              {Object.entries(uniquePRs).map(([exercise, data]) => (
                <div key={exercise} className="bg-slate-800/60 border border-slate-700/40 p-3 rounded-xl flex justify-between items-center gap-2">
                  <span className="text-xs text-slate-300 font-medium truncate">{exercise}</span>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <span className="text-sm font-bold font-mono text-white">
                      {data.value} {data.unit}
                    </span>
                    <button
                      type="button"
                      onClick={() => setSharePRData({
                        athlete: liveAthlete,
                        athleteName: liveAthlete.name,
                        exercise,
                        value: data.value,
                        unit: data.unit,
                        date: data.date
                      })}
                      title="Compartir Tarjeta de PR"
                      className="p-1.5 rounded-lg text-amber-400 hover:text-amber-300 hover:bg-amber-500/15 transition-colors"
                    >
                      <Share2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Modal de Ficha Técnica & Reporte Oficial */}
      <AthleteReportModal
        athlete={liveAthlete}
        isOpen={isReportOpen}
        onClose={() => setIsReportOpen(false)}
      />

      {/* Modal de Tarjeta Compartible de PR */}
      <PRShareCardModal
        isOpen={!!sharePRData}
        onClose={() => setSharePRData(null)}
        prData={sharePRData}
      />
    </div>
  );
};
