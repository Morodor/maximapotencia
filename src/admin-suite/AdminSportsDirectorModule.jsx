import React, { useEffect, useMemo, useState, useCallback } from 'react';
import { useApp } from '../context/AppContext';
import { DEFAULT_GYM_ID, getGymRefs, getDocs } from '../config/firebase';
import { computeAthletePerformance } from '../utils/athleteMetrics';
import { computeUnilateralAsymmetries } from '../utils/sportsScienceEngine';
import {
  Trophy,
  Building2,
  RefreshCw,
  AlertTriangle,
  HeartPulse,
  Flame,
  Clock,
  Activity,
  TrendingUp,
  Loader2
} from 'lucide-react';

export const AdminSportsDirectorModule = () => {
  const { isSuperAdmin, allowedGyms, registeredGyms } = useApp();
  const [loading, setLoading] = useState(true);
  const [networkRows, setNetworkRows] = useState([]);
  const [gymSummaries, setGymSummaries] = useState([]);
  const [rankMetric, setRankMetric] = useState('overall8d'); // 'overall8d' | 'cmj' | 'squat' | 'clean' | 'snatch'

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
      if (g?.id && !map.has(g.id)) map.set(g.id, { id: g.id, name: g.name || g.id });
    });
    return Array.from(map.values());
  }, [isSuperAdmin, allowedGyms, registeredGyms]);

  const loadNetworkData = useCallback(async () => {
    setLoading(true);
    try {
      const allRows = [];
      const summaries = [];

      for (const gym of allGyms) {
        const refs = getGymRefs(gym.id);
        const [athSnap, rmSnap, pwrSnap] = await Promise.all([
          getDocs(refs.athletesRef),
          getDocs(refs.rmRecordsRef),
          getDocs(refs.powerRecordsRef)
        ]);

        const athList = athSnap.docs.map(d => ({ id: d.id, ...d.data() }));
        const rmList = rmSnap.docs.map(d => ({ id: d.id, ...d.data() }));
        const pwrList = pwrSnap.docs.map(d => ({ id: d.id, ...d.data() }));

        const gymPerfs = [];
        athList.forEach(ath => {
          const perf = computeAthletePerformance(ath, rmList, pwrList);
          const asym = computeUnilateralAsymmetries(ath.id, pwrList);
          const ageMult = perf.ageInfo?.multiplier || 1.0;

          const row = {
            key: `${gym.id}_${ath.id}`,
            uid: ath.uid || '',
            athleteId: ath.id,
            name: ath.name || 'Atleta',
            sex: ath.sex || 'M',
            gymId: gym.id,
            gymName: gym.name,
            overall8d: perf.overallScore || 0,
            bestCMJ: perf.bestCMJ || perf.avgCMJ || 0,
            adjCMJ: Math.round(((perf.bestCMJ || perf.avgCMJ || 0) * ageMult) * 10) / 10,
            relSquat: Math.round(((perf.relBackSquat || 0) * ageMult) * 100) / 100,
            relClean: Math.round(((perf.relClean || 0) * ageMult) * 100) / 100,
            relSnatch: Math.round(((perf.relSnatch || 0) * ageMult) * 100) / 100,
            isPlateaued: Boolean(perf.plateauInfo?.isPlateaued),
            daysSinceHeavy: perf.plateauInfo?.daysSinceHeavyAttempt ?? null,
            maxGainPct: (perf.progressions || []).reduce((m, p) => Math.max(m, Number(p.increasePct) || 0), 0),
            clinicalStatus: ath.clinicalStatus || 'active',
            restrictedCount: (ath.restrictedExercises || []).length,
            maxAsymPct: asym.maxAsymmetryPct || 0,
            asymRisk: asym.overallStatus === 'risk'
          };
          allRows.push(row);
          gymPerfs.push(row);
        });

        const avgOf = (arr) => arr.length > 0 ? Math.round((arr.reduce((s, v) => s + v, 0) / arr.length) * 10) / 10 : 0;
        summaries.push({
          gymId: gym.id,
          gymName: gym.name,
          athletesCount: athList.length,
          avg8D: avgOf(gymPerfs.filter(r => r.overall8d > 0).map(r => r.overall8d)),
          avgCMJ: avgOf(gymPerfs.filter(r => r.bestCMJ > 0).map(r => r.bestCMJ)),
          avgRelSquat: avgOf(gymPerfs.filter(r => r.relSquat > 0).map(r => r.relSquat * 10)) / 10,
          avgRelClean: avgOf(gymPerfs.filter(r => r.relClean > 0).map(r => r.relClean * 10)) / 10,
          plateauCount: gymPerfs.filter(r => r.isPlateaued).length,
          injuredCount: gymPerfs.filter(r => r.clinicalStatus === 'limited' || r.clinicalStatus === 'rehab').length
        });
      }

      setNetworkRows(allRows);
      setGymSummaries(summaries.sort((a, b) => b.avg8D - a.avg8D));
    } catch (e) {
      console.error('Error cargando Dirección Deportiva Multi-Sede:', e);
    } finally {
      setLoading(false);
    }
  }, [allGyms]);

  useEffect(() => {
    loadNetworkData();
  }, [loadNetworkData]);

  // Deduplicar atletas multi-sede en el Top 10 Global por uid (conservando mejor marca)
  const top10Global = useMemo(() => {
    const getScore = (r) => {
      if (rankMetric === 'cmj') return r.adjCMJ;
      if (rankMetric === 'squat') return r.relSquat;
      if (rankMetric === 'clean') return r.relClean;
      if (rankMetric === 'snatch') return r.relSnatch;
      return r.overall8d;
    };

    const byPerson = new Map();
    networkRows.forEach(r => {
      const val = getScore(r);
      if (val <= 0) return;
      const dedupeKey = r.uid ? `uid_${r.uid}` : r.key;
      const prev = byPerson.get(dedupeKey);
      if (!prev || val > getScore(prev)) {
        byPerson.set(dedupeKey, r);
      }
    });

    return Array.from(byPerson.values())
      .sort((a, b) => getScore(b) - getScore(a))
      .slice(0, 10);
  }, [networkRows, rankMetric]);

  const alerts = useMemo(() => {
    const seen = new Set();
    const unique = networkRows.filter(r => {
      const k = r.uid ? `uid_${r.uid}` : r.key;
      if (seen.has(k)) return false;
      seen.add(k);
      return true;
    });

    return {
      plateaued: unique.filter(r => r.isPlateaued).slice(0, 8),
      injured: unique.filter(r => r.clinicalStatus === 'limited' || r.clinicalStatus === 'rehab'),
      asymRisk: unique.filter(r => r.asymRisk),
      onFire: unique.filter(r => r.maxGainPct >= 10).sort((a, b) => b.maxGainPct - a.maxGainPct).slice(0, 6)
    };
  }, [networkRows]);

  const formatRankValue = (r) => {
    if (rankMetric === 'cmj') return `${r.adjCMJ} cm`;
    if (rankMetric === 'squat') return `${r.relSquat}x BW`;
    if (rankMetric === 'clean') return `${r.relClean}x BW`;
    if (rankMetric === 'snatch') return `${r.relSnatch}x BW`;
    return `${r.overall8d} pts`;
  };

  return (
    <div className="space-y-6 animate-in fade-in">
      {/* Header + Actualizar */}
      <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h3 className="text-base font-black text-white flex items-center gap-2">
            <Trophy className="w-5 h-5 text-amber-400 shrink-0" />
            <span>Dirección Deportiva & Scouting Multi-Sede</span>
          </h3>
          <p className="text-xs text-slate-400 mt-0.5">
            Benchmarking global entre tus {allGyms.length} sedes/equipos, Top 10 con Factor Etario Meltzer-Faber y radar de alertas clínicas.
          </p>
        </div>
        <button
          type="button"
          onClick={loadNetworkData}
          disabled={loading}
          className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-black text-xs shrink-0 disabled:opacity-50"
        >
          {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <RefreshCw className="w-4 h-4" />}
          <span>{loading ? 'Analizando Sedes...' : 'Actualizar Red'}</span>
        </button>
      </div>

      {loading ? (
        <div className="bg-slate-900 border border-slate-800 rounded-2xl p-12 text-center space-y-2">
          <Loader2 className="w-7 h-7 animate-spin text-amber-400 mx-auto" />
          <p className="text-xs font-bold text-slate-400">Consolidando métricas deportivas de todas las sedes...</p>
        </div>
      ) : (
        <>
          {/* 1. Comparativa entre Sedes / Equipos */}
          <div className="space-y-3">
            <h4 className="text-xs font-black uppercase tracking-wider text-slate-400 flex items-center gap-2">
              <Building2 className="w-4 h-4 text-sky-400" />
              <span>Comparativa Promedio por Sede / Selección</span>
            </h4>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
              {gymSummaries.map(g => (
                <div key={g.gymId} className="bg-slate-900 border border-slate-800 rounded-2xl p-4 space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <h5 className="text-sm font-extrabold text-white truncate">{g.gymName}</h5>
                    <span className="px-2.5 py-0.5 rounded-full bg-slate-950 border border-slate-800 text-[10px] font-bold text-slate-300 shrink-0">
                      {g.athletesCount} atletas
                    </span>
                  </div>
                  <div className="grid grid-cols-4 gap-2 text-center">
                    <div className="bg-slate-950 border border-slate-800 rounded-xl p-2">
                      <span className="text-[9px] uppercase text-slate-500 block">Radar 8D</span>
                      <span className="text-sm font-black font-mono text-amber-400">{g.avg8D || '--'}</span>
                    </div>
                    <div className="bg-slate-950 border border-slate-800 rounded-xl p-2">
                      <span className="text-[9px] uppercase text-slate-500 block">CMJ Prom</span>
                      <span className="text-sm font-black font-mono text-emerald-400">{g.avgCMJ ? `${g.avgCMJ}cm` : '--'}</span>
                    </div>
                    <div className="bg-slate-950 border border-slate-800 rounded-xl p-2">
                      <span className="text-[9px] uppercase text-slate-500 block">Sentad.</span>
                      <span className="text-sm font-black font-mono text-white">{g.avgRelSquat ? `${g.avgRelSquat}x` : '--'}</span>
                    </div>
                    <div className="bg-slate-950 border border-slate-800 rounded-xl p-2">
                      <span className="text-[9px] uppercase text-slate-500 block">Clean</span>
                      <span className="text-sm font-black font-mono text-sky-400">{g.avgRelClean ? `${g.avgRelClean}x` : '--'}</span>
                    </div>
                  </div>
                  <div className="flex items-center justify-between text-[11px] text-slate-400 pt-1">
                    <span>Estancados (+45d): <strong className={g.plateauCount > 0 ? 'text-amber-400' : 'text-slate-300'}>{g.plateauCount}</strong></span>
                    <span>Limitados / Rehab: <strong className={g.injuredCount > 0 ? 'text-red-400' : 'text-slate-300'}>{g.injuredCount}</strong></span>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* 2. Top 10 Global Multi-Sede */}
          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4 sm:p-5 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <h4 className="text-sm font-black text-white flex items-center gap-2">
                <TrendingUp className="w-4 h-4 text-amber-400" />
                <span>Top 10 Global de la Red (Ajuste Meltzer-Faber)</span>
              </h4>
              <div className="flex flex-wrap gap-1.5">
                {[
                  { id: 'overall8d', label: 'Radar 8D' },
                  { id: 'cmj', label: 'Salto CMJ' },
                  { id: 'squat', label: 'Sentadilla xBW' },
                  { id: 'clean', label: 'Clean xBW' },
                  { id: 'snatch', label: 'Snatch xBW' }
                ].map(m => (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => setRankMetric(m.id)}
                    className={`px-3 py-1.5 rounded-xl text-[11px] font-bold border transition-all ${
                      rankMetric === m.id
                        ? 'bg-amber-500 text-slate-950 border-amber-400'
                        : 'bg-slate-950 text-slate-400 border-slate-800 hover:text-white'
                    }`}
                  >
                    {m.label}
                  </button>
                ))}
              </div>
            </div>

            {top10Global.length === 0 ? (
              <p className="text-xs text-slate-500 italic">Sin marcas suficientes para esta métrica.</p>
            ) : (
              <div className="space-y-1.5">
                {top10Global.map((r, i) => (
                  <div key={r.key} className="flex items-center justify-between gap-3 bg-slate-950 border border-slate-800 rounded-xl px-3.5 py-2.5 text-xs">
                    <div className="flex items-center gap-3 min-w-0">
                      <span className={`w-6 h-6 rounded-lg flex items-center justify-center font-black font-mono text-[11px] shrink-0 ${
                        i === 0 ? 'bg-amber-500 text-slate-950' :
                        i === 1 ? 'bg-slate-300 text-slate-950' :
                        i === 2 ? 'bg-amber-700 text-white' : 'bg-slate-800 text-slate-400'
                      }`}>
                        {i + 1}
                      </span>
                      <div className="min-w-0">
                        <p className="font-extrabold text-white truncate">{r.name}</p>
                        <p className="text-[10px] text-slate-400 truncate">{r.gymName}</p>
                      </div>
                    </div>
                    <span className="font-mono font-black text-sm text-emerald-400 shrink-0">
                      {formatRankValue(r)}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* 3. Radar Global de Alertas Deportivas */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {/* Estancados (+45d) */}
            <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4 space-y-2.5">
              <h4 className="text-xs font-black uppercase tracking-wider text-amber-400 flex items-center gap-1.5">
                <Clock className="w-4 h-4" />
                <span>Estancados +45d sin PR ({alerts.plateaued.length})</span>
              </h4>
              {alerts.plateaued.length === 0 ? (
                <p className="text-xs text-slate-500">Sin alertas de estancamiento en la red.</p>
              ) : (
                <div className="space-y-1.5">
                  {alerts.plateaued.map(a => (
                    <div key={a.key} className="flex items-center justify-between bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs">
                      <span className="font-bold text-white truncate">{a.name} <span className="text-slate-500 font-normal">· {a.gymName}</span></span>
                      <span className="text-[10px] font-mono text-amber-400 shrink-0">{a.daysSinceHeavy ?? '+45'}d</span>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Lesiones & Asimetrías de Riesgo */}
            <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4 space-y-2.5">
              <h4 className="text-xs font-black uppercase tracking-wider text-red-400 flex items-center gap-1.5">
                <HeartPulse className="w-4 h-4" />
                <span>Lesiones / Asimetría ≥15% ({alerts.injured.length + alerts.asymRisk.length})</span>
              </h4>
              {alerts.injured.length === 0 && alerts.asymRisk.length === 0 ? (
                <p className="text-xs text-slate-500">Todo el plantel sin alertas clínicas ni asimetrías críticas.</p>
              ) : (
                <div className="space-y-1.5">
                  {alerts.injured.map(a => (
                    <div key={a.key} className="flex items-center justify-between bg-red-950/20 border border-red-500/30 rounded-xl px-3 py-2 text-xs">
                      <span className="font-bold text-white truncate">{a.name} <span className="text-slate-400 font-normal">· {a.gymName}</span></span>
                      <span className="text-[10px] font-black uppercase text-red-300 shrink-0">{a.clinicalStatus === 'rehab' ? 'Rehab' : 'Limitado'}</span>
                    </div>
                  ))}
                  {alerts.asymRisk.map(a => (
                    <div key={`asym_${a.key}`} className="flex items-center justify-between bg-amber-950/20 border border-amber-500/30 rounded-xl px-3 py-2 text-xs">
                      <span className="font-bold text-white truncate">{a.name} <span className="text-slate-400 font-normal">· {a.gymName}</span></span>
                      <span className="text-[10px] font-black text-amber-300 shrink-0">Asim. {a.maxAsymPct}%</span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* En Racha */}
          {alerts.onFire.length > 0 && (
            <div className="bg-slate-900 border border-emerald-500/30 rounded-2xl p-4 space-y-2.5">
              <h4 className="text-xs font-black uppercase tracking-wider text-emerald-400 flex items-center gap-1.5">
                <Flame className="w-4 h-4" />
                <span>Atletas en Mayor Progresión (+10% sobre base inicial)</span>
              </h4>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
                {alerts.onFire.map(a => (
                  <div key={a.key} className="flex items-center justify-between bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs">
                    <span className="font-bold text-white truncate">{a.name} <span className="text-slate-500 font-normal">· {a.gymName}</span></span>
                    <span className="font-mono font-black text-emerald-400 shrink-0">+{a.maxGainPct}%</span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
};
