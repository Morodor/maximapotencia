import React, { useState, useMemo } from 'react';
import { useApp } from '../../context/AppContext';
import { X, Award, Scale, Ruler, Cake, History, Activity, FileText, Share2, Sparkles } from 'lucide-react';
import { AthleteReportModal } from '../reports/AthleteReportModal';
import { RadarChart } from '../reports/RadarChart';
import { UserAvatar } from '../common/UserAvatar';
import { PRShareCardModal } from '../common/PRShareCardModal';
import { computeAthletePerformance } from '../../utils/athleteMetrics';

export const AthleteProfileModal = ({ athlete, isOpen, onClose, onGoToHistory }) => {
  const { rmRecords, powerRecords, getAthleteGroups, setCurrentPanel } = useApp();
  const [isReportOpen, setIsReportOpen] = useState(false);
  const [sharePRData, setSharePRData] = useState(null);

  const perf = useMemo(
    () => (athlete ? computeAthletePerformance(athlete, rmRecords, powerRecords) : null),
    [athlete, rmRecords, powerRecords]
  );

  // Agrupar mejores PRs únicos por ejercicio
  const uniquePRs = useMemo(() => {
    if (!athlete) return {};
    const map = {};
    rmRecords.filter(r => r.userId === athlete.id).forEach(r => {
      if (!map[r.exercise] || r.weight > map[r.exercise].value) {
        map[r.exercise] = { value: r.weight, unit: 'kg', date: r.date };
      }
    });
    powerRecords.filter(r => r.userId === athlete.id).forEach(r => {
      const val = r.distance || r.velocity || r.load || 0;
      const unit = r.distance ? 'cm' : r.velocity ? 'm/s' : 'kg';
      if (val > 0 && (!map[r.exercise] || val > map[r.exercise].value)) {
        map[r.exercise] = { value: val, unit, date: r.date };
      }
    });
    return map;
  }, [athlete, rmRecords, powerRecords]);

  if (!isOpen || !athlete || !perf) return null;

  const athleteGroups = getAthleteGroups(athlete);

  return (
    <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="bg-slate-900 border border-slate-800 rounded-3xl p-5 sm:p-7 w-full max-w-4xl shadow-2xl relative max-h-[92vh] overflow-y-auto custom-scrollbar animate-in fade-in zoom-in-95 duration-150">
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
              profile={athlete}
              size="xl"
              className="rounded-full ring-2 ring-red-500/40"
            />
            <div>
              <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2">
                <h3 className="text-2xl font-extrabold text-white">{athlete.name}</h3>
                {perf.overallScore > 0 && (
                  <span className="text-xs font-black font-mono px-2.5 py-0.5 rounded-full bg-red-600/20 text-red-300 border border-red-500/30">
                    Índice {perf.overallScore}/100
                  </span>
                )}
              </div>
              {athlete.nickname && (
                <p className="text-red-400 font-medium text-sm">"{athlete.nickname}"</p>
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

              <div className="flex flex-wrap items-center justify-center sm:justify-start gap-3.5 mt-3 text-xs text-slate-300 font-medium">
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
                {athlete.weight && (
                  <span className="flex items-center gap-1 bg-slate-800 px-2.5 py-1 rounded-lg border border-slate-700">
                    <Scale className="w-3.5 h-3.5 text-blue-400" /> {athlete.weight} kg
                  </span>
                )}
                {athlete.height && (
                  <span className="flex items-center gap-1 bg-slate-800 px-2.5 py-1 rounded-lg border border-slate-700">
                    <Ruler className="w-3.5 h-3.5 text-emerald-400" /> {athlete.height} cm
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
                  onGoToHistory(athlete.id);
                }}
                className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 border border-slate-700 text-xs font-semibold transition-colors"
              >
                <History className="w-3.5 h-3.5" />
                <span>Historial</span>
              </button>
            )}
          </div>
        </div>

        {/* Radar 8D + Los 8 Pilares Oficiales (Cuadrícula Par Simétrica) */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 my-6 items-center">
          <div className="lg:col-span-5 bg-slate-800/40 border border-slate-800 rounded-2xl p-4 flex flex-col items-center">
            <span className="text-[11px] font-extrabold uppercase tracking-wider text-slate-400 mb-1">
              Radar 8D de Rendimiento
            </span>
            <RadarChart data={perf.radarData} theme="dark" size={265} />
          </div>

          <div className="lg:col-span-7 grid grid-cols-2 sm:grid-cols-4 gap-2.5">
            <div className="bg-slate-800/70 border border-slate-700/50 p-3 rounded-2xl">
              <span className="text-[10px] font-bold text-slate-400 uppercase block truncate">Sent. Posterior</span>
              <p className="text-base font-black text-white font-mono mt-0.5">
                {perf.bestBackSquat > 0 ? `${perf.bestBackSquat} kg` : 'N/R'}
              </p>
              <p className="text-[10px] text-slate-500 font-mono">{perf.relBackSquat !== '-' ? `${perf.relBackSquat}x BW` : '1RM'}</p>
            </div>

            <div className="bg-slate-800/70 border border-slate-700/50 p-3 rounded-2xl">
              <span className="text-[10px] font-bold text-slate-400 uppercase block truncate">Sent. Anterior</span>
              <p className="text-base font-black text-white font-mono mt-0.5">
                {perf.bestFrontSquat > 0 ? `${perf.bestFrontSquat} kg` : 'N/R'}
              </p>
              <p className="text-[10px] text-slate-500 font-mono">{perf.relFrontSquat !== '-' ? `${perf.relFrontSquat}x BW` : '1RM'}</p>
            </div>

            <div className="bg-slate-800/70 border border-slate-700/50 p-3 rounded-2xl">
              <span className="text-[10px] font-bold text-orange-400 uppercase block truncate">Empuje Sup.</span>
              <p className="text-base font-black text-orange-400 font-mono mt-0.5">
                {perf.bestUpperPush > 0 ? `${perf.bestUpperPush} kg` : 'N/R'}
              </p>
              <p className="text-[10px] text-slate-400 truncate" title={perf.upperPushSource}>
                {perf.relUpperPush !== '-' ? `${perf.relUpperPush}x BW` : 'Banca / Jerk'}
              </p>
            </div>

            <div className="bg-slate-800/70 border border-slate-700/50 p-3 rounded-2xl">
              <span className="text-[10px] font-bold text-emerald-400 uppercase block truncate">Clean (DLP)</span>
              <p className="text-base font-black text-emerald-400 font-mono mt-0.5">
                {perf.bestClean > 0 ? `${perf.bestClean} kg` : 'N/R'}
              </p>
              <p className="text-[10px] text-slate-400 truncate" title={perf.cleanSource}>
                {perf.cleanCount > 0 ? `${perf.cleanCount} reg. DLP` : 'Cargadas'}
              </p>
            </div>

            <div className="bg-slate-800/70 border border-slate-700/50 p-3 rounded-2xl">
              <span className="text-[10px] font-bold text-red-400 uppercase block truncate">Snatch (DLP)</span>
              <p className="text-base font-black text-red-400 font-mono mt-0.5">
                {perf.bestSnatch > 0 ? `${perf.bestSnatch} kg` : 'N/R'}
              </p>
              <p className="text-[10px] text-slate-400 truncate" title={perf.snatchSource}>
                {perf.snatchCount > 0 ? `${perf.snatchCount} reg. DLP` : 'Arranques'}
              </p>
            </div>

            <div className="bg-slate-800/70 border border-slate-700/50 p-3 rounded-2xl">
              <span className="text-[10px] font-bold text-amber-400 uppercase block truncate">CMJ Promedio</span>
              <p className="text-base font-black text-amber-400 font-mono mt-0.5">
                {perf.avgCMJ > 0 ? `${perf.avgCMJ} cm` : 'N/R'}
              </p>
              <p className="text-[10px] text-slate-500 font-mono">
                {perf.bestCMJ > 0 ? `Pico: ${perf.bestCMJ}` : 'Vertical'}
              </p>
            </div>

            <div className="bg-slate-800/70 border border-slate-700/50 p-3 rounded-2xl">
              <span className="text-[10px] font-bold text-sky-400 uppercase block truncate">F. Relativa</span>
              <p className="text-base font-black text-sky-400 font-mono mt-0.5">
                {perf.avgRelStrength > 0 ? `${perf.avgRelStrengthStr}x` : 'N/R'}
              </p>
              <p className="text-[10px] text-slate-500 truncate">Media global</p>
            </div>

            <div className="bg-slate-800/70 border border-slate-700/50 p-3 rounded-2xl">
              <span className="text-[10px] font-bold text-purple-400 uppercase block truncate">VBT Pico/Med</span>
              <p className="text-base font-black text-white font-mono mt-0.5">
                {perf.peakVelocity > 0 ? `${perf.peakVelocity}/${perf.avgVelocity}` : 'N/R'}
              </p>
              <p className="text-[10px] text-slate-500 font-mono">{perf.vbtCount} series m/s</p>
            </div>
          </div>
        </div>

        {/* Sugerencia Automática con Factor Edad */}
        <div className="mb-6 bg-slate-800/50 border border-slate-700/60 rounded-2xl p-4">
          <div className="flex items-center gap-2 text-xs font-extrabold uppercase tracking-wider text-amber-400 mb-1.5">
            <Sparkles className="w-4 h-4" />
            <span>Diagnóstico & Sugerencia según Edad y Perfil</span>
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
                  <div className="flex items-center gap-1.5 flex-shrink-0">
                    <span className="text-sm font-bold font-mono text-white">
                      {data.value} {data.unit}
                    </span>
                    <button
                      type="button"
                      onClick={() => setSharePRData({
                        athlete,
                        athleteName: athlete.name,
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
        athlete={athlete}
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
