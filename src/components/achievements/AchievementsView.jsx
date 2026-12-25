// src/components/achievements/AchievementsView.jsx
import React, { useState, useMemo, useEffect } from 'react';
import { useApp } from '../../context/AppContext';
import { isSameExercise } from '../../utils/vbtAnalysis';
import { toLocalISODate } from '../../utils/dateUtils';
import {
  RANK_TIERS,
  ACHIEVEMENT_CATEGORIES,
  computeAthleteAchievements
} from '../../utils/achievementsEngine';
import { RankCrestSvg, AchievementMedalSvg } from './RankMedalSvg';
import {
  Trophy,
  Award,
  Flame,
  Star,
  Shield,
  Zap,
  Volume2,
  VolumeX,
  Sparkles,
  CheckCircle2,
  Lock,
  Layers
} from 'lucide-react';

const TIER_STYLES = {
  Bronce: 'bg-amber-900/30 text-amber-400 border-amber-700/40',
  Plata: 'bg-slate-700/40 text-slate-200 border-slate-500/40',
  Oro: 'bg-amber-500/20 text-amber-300 border-amber-500/40',
  Élite: 'bg-sky-500/20 text-sky-300 border-sky-400/40'
};

export const AchievementsView = () => {
  const {
    athletes,
    groups,
    getAthleteGroups,
    rmRecords,
    powerRecords,
    sessions,
    setCelebrationEvent,
    celebrationSoundEnabled,
    toggleCelebrationSound
  } = useApp();

  const [selectedAthleteId, setSelectedAthleteId] = useState(athletes[0]?.id || '');
  const [selectedCategory, setSelectedCategory] = useState('all');
  const [showOnlyUnlocked, setShowOnlyUnlocked] = useState(false);
  const [showRankLadder, setShowRankLadder] = useState(false);

  // Leaderboard states
  const [leaderboardMode, setLeaderboardMode] = useState('rank'); // 'rank' | 'absolute' | 'relative'
  const [leaderboardExercise, setLeaderboardExercise] = useState('');
  const [leaderboardGroupFilter, setLeaderboardGroupFilter] = useState('all');
  const [leaderboardPeriod, setLeaderboardPeriod] = useState('90d'); // '90d' | 'year' | 'all'

  const currentAthlete = athletes.find(a => a.id === selectedAthleteId) || athletes[0] || null;

  // Calcular logros y rango para todos los atletas del gimnasio
  const allAthletesAchievements = useMemo(() => {
    const map = new Map();
    athletes.forEach(a => {
      map.set(a.id, computeAthleteAchievements(a, rmRecords, powerRecords, sessions));
    });
    return map;
  }, [athletes, rmRecords, powerRecords, sessions]);

  const currentSummary = currentAthlete
    ? allAthletesAchievements.get(currentAthlete.id)
    : computeAthleteAchievements(null, [], [], []);

  const filteredBadges = useMemo(() => {
    return (currentSummary?.badges || []).filter(b => {
      if (selectedCategory !== 'all' && b.category !== selectedCategory) return false;
      if (showOnlyUnlocked && !b.unlocked) return false;
      return true;
    });
  }, [currentSummary, selectedCategory, showOnlyUnlocked]);

  const leaderboardPool = useMemo(() => {
    return leaderboardGroupFilter === 'all'
      ? athletes
      : athletes.filter(a => getAthleteGroups(a).some(g => g.id === leaderboardGroupFilter));
  }, [athletes, leaderboardGroupFilter, getAthleteGroups]);

  const periodCutoffISO = useMemo(() => {
    if (leaderboardPeriod === 'all') return '';
    const now = new Date();
    if (leaderboardPeriod === '90d') {
      const d = new Date(now);
      d.setDate(d.getDate() - 90);
      return toLocalISODate(d);
    }
    return `${now.getFullYear()}-01-01`;
  }, [leaderboardPeriod]);

  // Solo ejercicios que realmente tienen registros para los atletas del grupo/gimnasio en la ventana seleccionada
  const recordedExercises = useMemo(() => {
    const poolIds = new Set(leaderboardPool.map(a => a.id));
    const exMap = new Map(); // canonicalKey -> { name, athleteIds: Set }

    (rmRecords || []).forEach(r => {
      if (!poolIds.has(r.userId) || !(Number(r.weight) > 0)) return;
      if (periodCutoffISO) {
        const iso = toLocalISODate(r.date);
        if (!iso || iso < periodCutoffISO) return;
      }
      const rawName = String(r.exercise || '').trim();
      if (!rawName) return;

      // Agrupar sinónimos bajo el mismo ejercicio
      let matchedKey = null;
      for (const [k, entry] of exMap.entries()) {
        if (isSameExercise(entry.name, rawName)) {
          matchedKey = k;
          break;
        }
      }
      if (!matchedKey) {
        matchedKey = rawName.toLowerCase();
        exMap.set(matchedKey, { name: rawName, athleteIds: new Set(), isJump: false });
      }
      exMap.get(matchedKey).athleteIds.add(r.userId);
    });

    // Incluir Salto CMJ solo si hay registros reales de CMJ en powerRecords
    const cmjAthletes = new Set();
    (powerRecords || []).forEach(r => {
      if (!poolIds.has(r.userId)) return;
      if (periodCutoffISO) {
        const iso = toLocalISODate(r.date);
        if (!iso || iso < periodCutoffISO) return;
      }
      const cmjVal = Number(r.cmjCm || 0);
      const ex = (r.exercise || '').toLowerCase();
      const isCmj =
        cmjVal > 0 ||
        ((ex.includes('cmj') || ex.includes('contramovimiento')) &&
          !ex.includes('horizontal') && !ex.includes('cajón') && !ex.includes('cajon') &&
          !ex.includes('box') && !ex.includes('drop') && !ex.includes('abalakov') && !/\bsj\b/.test(ex) &&
          Number(r.distance) > 0);
      if (isCmj) cmjAthletes.add(r.userId);
    });

    const list = Array.from(exMap.values()).map(e => ({
      value: e.name,
      label: `${e.name} (${e.athleteIds.size})`,
      count: e.athleteIds.size,
      isJump: false
    }));

    if (cmjAthletes.size > 0) {
      list.push({
        value: 'Salto CMJ',
        label: `Salto CMJ (${cmjAthletes.size})`,
        count: cmjAthletes.size,
        isJump: true
      });
    }

    return list.sort((a, b) => b.count - a.count || a.value.localeCompare(b.value, 'es'));
  }, [leaderboardPool, rmRecords, powerRecords, periodCutoffISO]);

  // Mantener siempre seleccionado un ejercicio existente con registros
  useEffect(() => {
    if (recordedExercises.length === 0) {
      if (leaderboardExercise !== '') setLeaderboardExercise('');
      return;
    }
    const stillValid = recordedExercises.some(e => e.value === leaderboardExercise);
    if (!stillValid) {
      setLeaderboardExercise(recordedExercises[0].value);
    }
  }, [recordedExercises, leaderboardExercise]);

  const getStrict1RM = (athleteId, targetExercise, cutoff = '') => {
    return rmRecords
      .filter(r => {
        if (r.userId !== athleteId || !isSameExercise(r.exercise, targetExercise)) return false;
        if (cutoff) {
          const iso = toLocalISODate(r.date);
          if (!iso || iso < cutoff) return false;
        }
        return true;
      })
      .reduce((max, r) => Math.max(max, Number(r.weight) || 0), 0);
  };

  const getStrictCMJ = (athleteId, cutoff = '') => {
    return powerRecords
      .filter(r => {
        if (r.userId !== athleteId) return false;
        if (cutoff) {
          const iso = toLocalISODate(r.date);
          if (!iso || iso < cutoff) return false;
        }
        if (Number(r.cmjCm) > 0) return true;
        const ex = (r.exercise || '').toLowerCase();
        if (ex.includes('horizontal') || ex.includes('cajón') || ex.includes('cajon') || ex.includes('box') || ex.includes('drop') || ex.includes('abalakov') || /\bsj\b/.test(ex)) {
          return false;
        }
        return ex.includes('cmj') || ex.includes('contramovimiento');
      })
      .reduce((max, r) => Math.max(max, Number(r.cmjCm || r.distance) || 0), 0);
  };

  const leaderboardList = useMemo(() => {
    return leaderboardPool
      .map(a => {
        const ach = allAthletesAchievements.get(a.id);
        const rankObj = ach?.rank?.current || RANK_TIERS[0];

        if (leaderboardMode === 'rank') {
          return {
            athlete: a,
            rank: rankObj,
            value: ach?.xp || 0,
            displayValue: `${ach?.xp || 0} XP`,
            subText: `${rankObj.name} • ${ach?.unlockedCount || 0}/${ach?.totalCount || 0} logros`,
            historicalHigher: null
          };
        }

        if (!leaderboardExercise) {
          return { athlete: a, rank: rankObj, value: 0, displayValue: '0', subText: '', historicalHigher: null };
        }

        const isJump = leaderboardExercise === 'Salto CMJ';
        const raw = isJump
          ? getStrictCMJ(a.id, periodCutoffISO)
          : getStrict1RM(a.id, leaderboardExercise, periodCutoffISO);
        const histRaw = periodCutoffISO
          ? (isJump ? getStrictCMJ(a.id, '') : getStrict1RM(a.id, leaderboardExercise, ''))
          : raw;
        const bw = parseFloat(a.weight) || 0;

        if (leaderboardMode === 'relative' && !isJump) {
          const rel = bw > 0 && raw > 0 ? raw / bw : 0;
          const histRel = bw > 0 && histRaw > 0 ? histRaw / bw : 0;
          return {
            athlete: a,
            rank: rankObj,
            value: rel,
            displayValue: rel > 0 ? `${rel.toFixed(2)}x BW` : '0',
            subText: raw > 0 ? `${raw} kg (${bw} kg BW)` : '',
            historicalHigher: periodCutoffISO && histRel > rel + 0.01 ? `${histRel.toFixed(2)}x BW` : null
          };
        }

        return {
          athlete: a,
          rank: rankObj,
          value: raw,
          displayValue: isJump ? `${raw} cm` : `${raw} kg`,
          subText: !isJump && bw > 0 && raw > 0 ? `${(raw / bw).toFixed(2)}x BW` : '',
          historicalHigher: periodCutoffISO && histRaw > raw + 0.01 ? (isJump ? `${histRaw} cm` : `${histRaw} kg`) : null
        };
      })
      .filter(x => (leaderboardMode === 'rank' ? true : x.value > 0))
      .sort((a, b) => b.value - a.value);
  }, [leaderboardPool, leaderboardMode, leaderboardExercise, periodCutoffISO, allAthletesAchievements, rmRecords, powerRecords]);

  const handleTestCelebration = () => {
    if (!currentAthlete || !currentSummary) return;
    setCelebrationEvent({
      type: 'rankup',
      badgeLabel: 'Vista Previa de Celebración',
      title: `Rango Actual: ${currentSummary.rank.current.name}`,
      athleteName: currentAthlete.name,
      highlight: `${currentSummary.xp} XP`,
      subtitle: `${currentSummary.unlockedCount} de ${currentSummary.totalCount} logros completados`,
      rank: currentSummary.rank.current,
      unlockedBadges: currentSummary.badges.filter(b => b.unlocked).slice(0, 2)
    });
  };

  const activeRank = currentSummary?.rank?.current || RANK_TIERS[0];
  const nextRank = currentSummary?.rank?.next || null;

  return (
    <div className="space-y-6 animate-in fade-in duration-150">
      {/* Cabecera de Rango LoL & Controles del Atleta */}
      <div className="bg-slate-900 border border-slate-800 rounded-3xl p-5 sm:p-6 shadow-xl relative overflow-hidden">
        <div
          className="absolute inset-x-0 top-0 h-1.5"
          style={{ background: activeRank.gradient }}
        />

        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-5">
          {/* Identidad y Emblema de Rango */}
          <div className="flex items-center gap-4 min-w-0">
            <div className="relative flex items-center justify-center shrink-0">
              <div
                className="absolute inset-0 rounded-full blur-xl opacity-35 pointer-events-none"
                style={{ background: activeRank.gradient }}
              />
              <RankCrestSvg rankId={activeRank.id} size={84} className="relative drop-shadow-xl" />
            </div>

            <div className="min-w-0 flex-1 space-y-1.5">
              <div className="flex flex-wrap items-center gap-2">
                <span
                  className="text-xs font-black uppercase tracking-wider px-2.5 py-0.5 rounded-full border"
                  style={{
                    color: activeRank.color,
                    borderColor: `${activeRank.border}66`,
                    backgroundColor: `${activeRank.border}18`
                  }}
                >
                  Rango {activeRank.name}
                </span>
                <span className="text-[11px] font-mono font-bold text-slate-400">
                  {currentSummary.xp} XP • {currentSummary.unlockedCount}/{currentSummary.totalCount} logros
                </span>
                <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-slate-800 text-slate-300 border border-slate-700">
                  Rama {currentSummary.sex === 'F' ? 'Femenina' : 'Masculina'}
                </span>
                {currentSummary.perf?.ageInfo?.bonusPct > 0 && (
                  <span
                    className="text-[10px] font-mono font-bold px-2 py-0.5 rounded-full bg-amber-500/15 text-amber-300 border border-amber-500/30"
                    title="Factor oficial IWF Masters Meltzer-Faber aplicado a logros x BW"
                  >
                    Meltzer-Faber +{currentSummary.perf.ageInfo.bonusPct}%
                  </span>
                )}
              </div>

              <h3 className="text-xl sm:text-2xl font-black text-white truncate">
                {currentAthlete ? currentAthlete.name : 'Sin atleta seleccionado'}
              </h3>

              {/* Barra de Progreso hacia el siguiente Rango */}
              <div className="max-w-md space-y-1">
                <div className="w-full h-2.5 bg-slate-800 rounded-full overflow-hidden border border-slate-700/70">
                  <div
                    className="h-full rounded-full transition-all duration-500"
                    style={{
                      width: `${currentSummary.rank.progressPct}%`,
                      background: activeRank.gradient
                    }}
                  />
                </div>
                <div className="flex items-center justify-between text-[11px] font-mono">
                  <span className="text-slate-400">{activeRank.tagline}</span>
                  {nextRank ? (
                    <span className="text-amber-300 font-bold">
                      Faltan {currentSummary.rank.xpToNext} XP → {nextRank.name}
                    </span>
                  ) : (
                    <span className="text-amber-300 font-black">¡Rango Máximo Alcanzado!</span>
                  )}
                </div>
              </div>
            </div>
          </div>

          {/* Selector de Atleta + Controles de Sonido & Escalera */}
          <div className="flex flex-col sm:flex-row lg:flex-col items-stretch sm:items-center lg:items-end gap-2.5 shrink-0">
            <div className="flex items-center gap-2">
              <span className="text-xs text-slate-400 font-bold shrink-0">Atleta:</span>
              <select
                value={currentAthlete?.id || ''}
                onChange={e => setSelectedAthleteId(e.target.value)}
                className="flex-1 sm:w-52 bg-slate-800 border border-slate-700 rounded-xl px-3 py-2 text-xs text-white font-semibold focus:outline-none focus:ring-2 focus:ring-amber-500"
              >
                {athletes.map(a => (
                  <option key={a.id} value={a.id}>{a.name}</option>
                ))}
              </select>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={toggleCelebrationSound}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold border transition-colors ${
                  celebrationSoundEnabled
                    ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30'
                    : 'bg-slate-800 text-slate-400 border-slate-700'
                }`}
                title="Activar o silenciar sonido al romper PR o subir de rango"
              >
                {celebrationSoundEnabled ? <Volume2 className="w-3.5 h-3.5" /> : <VolumeX className="w-3.5 h-3.5" />}
                <span>{celebrationSoundEnabled ? 'Sonido PR: ON' : 'Sonido PR: OFF'}</span>
              </button>

              <button
                type="button"
                onClick={handleTestCelebration}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold bg-amber-500/15 hover:bg-amber-500/25 text-amber-300 border border-amber-500/30 transition-colors"
                title="Probar efecto de confeti y sonido"
              >
                <Sparkles className="w-3.5 h-3.5" />
                <span>Probar Confeti</span>
              </button>

              <button
                type="button"
                onClick={() => setShowRankLadder(prev => !prev)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 transition-colors"
              >
                <Trophy className="w-3.5 h-3.5 text-amber-400" />
                <span>{showRankLadder ? 'Ocultar Rangos' : 'Ver 10 Rangos'}</span>
              </button>
            </div>
          </div>
        </div>

        {/* Escalera desplegable de los 10 Rangos (Hierro → Retador) */}
        {showRankLadder && (
          <div className="mt-5 pt-4 border-t border-slate-800 grid grid-cols-2 sm:grid-cols-5 gap-2 animate-in fade-in">
            {RANK_TIERS.map((tier, idx) => {
              const reached = currentSummary.xp >= tier.minXp;
              const isCurrent = activeRank.id === tier.id;
              return (
                <div
                  key={tier.id}
                  className={`p-2.5 rounded-xl border text-center transition-all ${
                    isCurrent
                      ? 'bg-slate-800/90 ring-2 ring-amber-400/70'
                      : reached
                      ? 'bg-slate-900/90 border-slate-700'
                      : 'bg-slate-950/60 border-slate-800/80 opacity-55'
                  }`}
                  style={isCurrent ? { borderColor: tier.border } : undefined}
                >
                  <div className="flex justify-center">
                    <RankCrestSvg rankId={tier.id} size={48} className="drop-shadow-md" />
                  </div>
                  <p className="text-xs font-black mt-1" style={{ color: tier.color }}>
                    {tier.name}
                  </p>
                  <p className="text-[10px] font-mono text-slate-400 mt-0.5">{tier.minXp}+ XP</p>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Cuerpo Principal: Logros + Leaderboard */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Columna Izquierda: 26 Logros con Barras de Progreso */}
        <div className="lg:col-span-7 bg-slate-900 border border-slate-800 rounded-2xl p-5 sm:p-6 space-y-5">
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            {ACHIEVEMENT_CATEGORIES.map(cat => {
              const st = cat.id === 'all'
                ? { unlocked: currentSummary.unlockedCount, total: currentSummary.totalCount }
                : currentSummary.categoryStats?.[cat.id];
              const isCatDone = st && st.total > 0 && st.unlocked === st.total;
              return (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => setSelectedCategory(cat.id)}
                  className={`w-full inline-flex items-center justify-center gap-1.5 px-2.5 py-2 rounded-xl text-xs font-bold transition-all whitespace-nowrap border ${
                    selectedCategory === cat.id
                      ? 'bg-red-600 text-white border-red-500 shadow'
                      : isCatDone
                      ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/35 hover:bg-emerald-500/25'
                      : 'bg-slate-800/80 text-slate-400 hover:text-white border-slate-700/70'
                  }`}
                >
                  <span className="truncate">{cat.label}</span>
                  {st && (
                    <span className="text-[10px] font-mono opacity-85 shrink-0">
                      {st.unlocked}/{st.total}
                    </span>
                  )}
                </button>
              );
            })}

            <button
              type="button"
              onClick={() => setShowOnlyUnlocked(prev => !prev)}
              className={`w-full inline-flex items-center justify-center gap-1.5 px-2.5 py-2 rounded-xl text-xs font-bold border whitespace-nowrap transition-all ${
                showOnlyUnlocked
                  ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40 shadow'
                  : 'bg-slate-800/80 text-slate-400 border-slate-700/70 hover:text-white'
              }`}
              title="Filtrar solo logros desbloqueados"
            >
              <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
              <span className="truncate">{showOnlyUnlocked ? 'Desbloqueados' : 'Solo Logrados'}</span>
            </button>
          </div>

          {filteredBadges.length === 0 ? (
            <div className="p-8 rounded-2xl bg-slate-950/60 border border-dashed border-slate-800 text-center text-xs text-slate-500">
              No hay logros que coincidan con este filtro todavía.
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              {filteredBadges.map(b => {
                const Icon =
                  b.category === 'fuerza' ? Shield :
                  b.category === 'olimpicos' ? Trophy :
                  b.category === 'potencia' ? Zap :
                  b.category === 'progresion' ? Flame : Star;

                return (
                  <div
                    key={b.id}
                    className={`p-4 rounded-2xl border flex flex-col justify-between gap-3 transition-all ${
                      b.unlocked
                        ? 'bg-gradient-to-br from-slate-800/90 to-emerald-950/25 border-emerald-500/35 shadow-md'
                        : 'bg-slate-950/60 border-slate-800/80 opacity-85'
                    }`}
                  >
                    <div className="space-y-2">
                      <div className="flex items-start justify-between gap-2">
                        <AchievementMedalSvg
                          category={b.category}
                          tier={b.tier}
                          unlocked={b.unlocked}
                          size={50}
                          className={b.unlocked ? 'drop-shadow-lg' : 'opacity-70'}
                        />

                        <div className="flex items-center gap-1.5 flex-wrap justify-end pt-1">
                          <span className={`text-[9px] font-black uppercase px-2 py-0.5 rounded-full border ${TIER_STYLES[b.tier] || TIER_STYLES.Bronce}`}>
                            {b.tier}
                          </span>
                          <span className="text-[10px] font-mono font-bold px-2 py-0.5 rounded-full bg-slate-800 text-amber-300 border border-slate-700">
                            +{b.xp} XP
                          </span>
                        </div>
                      </div>

                      <div>
                        <h4 className={`text-sm font-bold leading-snug ${b.unlocked ? 'text-white' : 'text-slate-300'}`}>
                          {b.title}
                        </h4>
                        <p className="text-[11px] text-slate-400 mt-0.5 leading-relaxed">
                          {b.desc}
                        </p>
                      </div>
                    </div>

                    {/* Barra de progreso individual */}
                    <div className="space-y-1.5">
                      <div className="w-full h-1.5 bg-slate-800 rounded-full overflow-hidden">
                        <div
                          className={`h-full rounded-full transition-all ${b.unlocked ? 'bg-emerald-400' : 'bg-amber-500/80'}`}
                          style={{ width: `${b.progressPct}%` }}
                        />
                      </div>
                      <div className="flex items-center justify-between text-[10px] font-mono">
                        <span className={b.unlocked ? 'text-emerald-400 font-bold' : 'text-slate-400'}>
                          {b.progressText}
                        </span>
                        <span className={`inline-flex items-center gap-1 font-bold ${b.unlocked ? 'text-emerald-400' : 'text-slate-500'}`}>
                          {b.unlocked ? (
                            <>
                              <CheckCircle2 className="w-3 h-3" />
                              <span>Desbloqueado</span>
                            </>
                          ) : (
                            <>
                              <Lock className="w-3 h-3" />
                              <span>{b.remainingText}</span>
                            </>
                          )}
                        </span>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Columna Derecha: Leaderboard del Equipo */}
        <div className="lg:col-span-5 bg-slate-900 border border-slate-800 rounded-2xl p-5 sm:p-6 space-y-4">
          <div className="space-y-3 pb-4 border-b border-slate-800">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-lg font-bold text-white flex items-center gap-2">
                <Award className="w-5 h-5 text-red-500" />
                <span>Leaderboard del Equipo</span>
              </h3>

              {leaderboardMode !== 'rank' && (
                <div className="inline-flex items-center bg-slate-950 border border-slate-800 rounded-xl p-0.5 gap-0.5">
                  {[
                    { id: '90d', label: '90d' },
                    { id: 'year', label: 'Año' },
                    { id: 'all', label: 'Hist.' }
                  ].map(p => (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => setLeaderboardPeriod(p.id)}
                      className={`px-2 py-1 rounded-lg text-[10px] font-black transition-all ${
                        leaderboardPeriod === p.id
                          ? p.id === 'all'
                            ? 'bg-amber-500 text-slate-950'
                            : 'bg-sky-600 text-white'
                          : 'text-slate-400 hover:text-white'
                      }`}
                    >
                      {p.label}
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* Selector de modo: Rangos / 1RM kg / Relativo x BW */}
            <div className="grid grid-cols-3 gap-1 bg-slate-950 p-1 rounded-xl border border-slate-800">
              {[
                { id: 'rank', label: 'Rangos XP' },
                { id: 'absolute', label: 'Marca (kg)' },
                { id: 'relative', label: 'Relativa (BW)' }
              ].map(m => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => setLeaderboardMode(m.id)}
                  className={`py-1.5 px-2 rounded-lg text-[11px] font-bold transition-all whitespace-nowrap ${
                    leaderboardMode === m.id
                      ? 'bg-red-600 text-white shadow'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  {m.label}
                </button>
              ))}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {groups.length > 0 && (
                <select
                  value={leaderboardGroupFilter}
                  onChange={e => setLeaderboardGroupFilter(e.target.value)}
                  className="bg-slate-800 border border-slate-700 rounded-xl px-3 py-2 text-xs text-white font-semibold focus:outline-none focus:ring-2 focus:ring-red-500"
                >
                  <option value="all">Todas las Cuadrillas</option>
                  {groups.map(g => (
                    <option key={g.id} value={g.id}>{g.name}</option>
                  ))}
                </select>
              )}

              {leaderboardMode !== 'rank' && (
                <select
                  value={leaderboardExercise}
                  onChange={e => setLeaderboardExercise(e.target.value)}
                  disabled={recordedExercises.length === 0}
                  className="bg-slate-800 border border-slate-700 rounded-xl px-3 py-2 text-xs text-white font-semibold focus:outline-none focus:ring-2 focus:ring-red-500 disabled:opacity-60"
                >
                  {recordedExercises.length === 0 ? (
                    <option value="">Sin ejercicios registrados en este período</option>
                  ) : (
                    recordedExercises.map(ex => (
                      <option key={ex.value} value={ex.value}>{ex.label}</option>
                    ))
                  )}
                </select>
              )}
            </div>
          </div>

          <div className="space-y-2.5 max-h-[640px] overflow-y-auto custom-scrollbar pr-1">
            {leaderboardList.length === 0 ? (
              <p className="text-xs text-slate-500 text-center py-10">
                No hay registros para este criterio aún.
              </p>
            ) : (
              leaderboardList.map((item, index) => (
                <button
                  key={item.athlete.id}
                  type="button"
                  onClick={() => setSelectedAthleteId(item.athlete.id)}
                  className={`w-full text-left flex items-center justify-between gap-2 p-3.5 rounded-xl border transition-all ${
                    index === 0
                      ? 'bg-amber-500/10 border-amber-500/35'
                      : index === 1
                      ? 'bg-slate-300/10 border-slate-400/25'
                      : index === 2
                      ? 'bg-amber-700/10 border-amber-700/25'
                      : 'bg-slate-800/40 border-slate-800 hover:border-slate-700'
                  }`}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <span className={`w-6 h-6 rounded-full flex items-center justify-center font-bold text-xs shrink-0 ${
                      index === 0 ? 'bg-amber-400 text-slate-950 font-black' :
                      index === 1 ? 'bg-slate-300 text-slate-950 font-bold' :
                      index === 2 ? 'bg-amber-700 text-white font-bold' :
                      'text-slate-500 bg-slate-900'
                    }`}>
                      {index + 1}
                    </span>

                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <span className="text-sm font-bold text-white truncate">
                          {item.athlete.name}
                        </span>
                        <span
                          className="inline-flex items-center justify-center gap-1 text-[9px] font-black uppercase pl-1 pr-2 py-0.5 rounded-full border shrink-0 whitespace-nowrap"
                          style={{
                            color: item.rank.color,
                            borderColor: `${item.rank.border}55`,
                            backgroundColor: `${item.rank.border}18`
                          }}
                        >
                          <RankCrestSvg rankId={item.rank.id} size={16} />
                          <span>{item.rank.name}</span>
                        </span>
                      </div>
                      {item.subText && (
                        <p className="text-[10px] text-slate-400 font-mono truncate mt-0.5">
                          {item.subText}
                        </p>
                      )}
                    </div>
                  </div>

                  <div className="text-right shrink-0">
                    <span className="font-mono font-black text-sm text-white block">
                      {item.displayValue}
                    </span>
                    {item.historicalHigher && (
                      <span className="text-[10px] font-mono text-slate-400 block" title="Récord histórico máximo (para siempre)">
                        Hist: {item.historicalHigher}
                      </span>
                    )}
                  </div>
                </button>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
