import React, { useState, useMemo, useEffect } from 'react';
import { useApp } from '../../context/AppContext';
import { GymQuickSwitcher } from '../common/GymQuickSwitcher';
import { 
  CalendarPlus, 
  TrendingUp, 
  Zap, 
  Users, 
  ClipboardList, 
  Award, 
  ArrowRight,
  Activity,
  Layers,
  Trophy,
  AlertCircle,
  FileText,
  Eye,
  Share2,
  BarChart3,
  Gauge,
  Cake,
  Dumbbell,
  Clock,
  Flame,
  Scale,
  CheckCircle2,
  Building2,
  Crown,
  Film
} from 'lucide-react';
import { VolumeBarChart } from '../charts/VolumeBarChart';
import { RadarChart } from '../reports/RadarChart';
import { UserAvatar } from '../common/UserAvatar';
import { AthleteProfileModal } from '../athletes/AthleteProfileModal';
import { WellnessClinicalModal } from '../athletes/WellnessClinicalModal';
import { WellnessAthletePicker } from '../athletes/WellnessAthletePicker';
import { AthleteReportModal } from '../reports/AthleteReportModal';
import { GroupReportModal } from '../reports/GroupReportModal';
import { PRShareCardModal } from '../common/PRShareCardModal';
import { YearEndSummaryModal, getYearEndSeasonInfo } from '../common/YearEndSummaryModal';
import { AthleteHomeView } from './AthleteHomeView';
import { computeTeamPerformance } from '../../utils/athleteMetrics';
import { parseLocalDate, toLocalISODate } from '../../utils/dateUtils';

const LEADERBOARD_TABS = [
  { id: 'score', label: 'Índice 8D (Edad)' },
  { id: 'relStrength', label: 'F. Relativa' },
  { id: 'backSquat', label: 'Sent. Post.' },
  { id: 'frontSquat', label: 'Sent. Ant.' },
  { id: 'upperPush', label: 'Empuje Sup.' },
  { id: 'clean', label: 'Clean DLP' },
  { id: 'snatch', label: 'Snatch DLP' },
  { id: 'cmj', label: 'CMJ Prom.' },
  { id: 'vbt', label: 'VBT Pico' }
];

export const DashboardView = () => {
  const { 
    setCurrentPanel, 
    athletes, 
    groups,
    getAthleteGroups,
    rmRecords, 
    powerRecords, 
    sessions,
    wellnessLogs = [],
    isSuperAdmin,
    isCommunityAdmin,
    isHeadCoach,
    currentCoach,
    currentUserProfile,
    isViewingAsAthlete,
    allowedGyms = [],
    activeGymId,
    switchGym,
    hasAccessToAthlete,
    hasAccessToGroup,
    linkedAthlete,
    isFreeSoloPlan,
    canInviteInActiveGym,
    setIsJoinModalOpen,
    showNotification
  } = useApp();

  const [selectedGroupFilter, setSelectedGroupFilter] = useState('all');
  const [analyticsTab, setAnalyticsTab] = useState('radar'); // 'radar' | 'volume' | 'zones'
  const [leaderboardMetric, setLeaderboardMetric] = useState('score');
  const [rankingPeriod, setRankingPeriod] = useState('90d'); // '90d' | 'year' | 'all'
  const [monitorTab, setMonitorTab] = useState('plateau'); // 'plateau' | 'weighin' | 'inactive'
  const [isYearEndModalOpen, setIsYearEndModalOpen] = useState(false);
  const [forceFullDashboard, setForceFullDashboard] = useState(false);

  const staffRoles = ['super_admin', 'admin', 'head_coach', 'coach'];
  const activeMembershipRole = currentUserProfile?.gymMemberships?.[activeGymId]?.role;
  const hasAnyCoachMembership = Object.values(currentUserProfile?.gymMemberships || {}).some(
    m => staffRoles.includes(m?.role)
  );
  const isStaffOrCoach = Boolean(
    isSuperAdmin ||
    isCommunityAdmin ||
    isHeadCoach ||
    canInviteInActiveGym ||
    staffRoles.includes(currentUserProfile?.role) ||
    staffRoles.includes(activeMembershipRole) ||
    staffRoles.includes(currentCoach?.role) ||
    hasAnyCoachMembership
  );

  // Solo mostrar la vista simple de Atleta si se activó "Ver como Atleta" o si el perfil ya cargó y confirma que NO es staff/entrenador.
  // Esto evita el parpadeo inicial de vista atleta al ingresar como Super Admin o Entrenador de gimnasio.
  const isAthleteModeDefault = Boolean(
    linkedAthlete && (
      isViewingAsAthlete ||
      (Boolean(currentUserProfile) && !isStaffOrCoach)
    )
  );

  const yearEndSeason = useMemo(() => getYearEndSeasonInfo(), []);
  const activeGymName = useMemo(() => {
    const g = (allowedGyms || []).find(x => x.id === activeGymId);
    return g?.name || 'Máxima Potencia';
  }, [allowedGyms, activeGymId]);

  useEffect(() => {
    setSelectedGroupFilter('all');
  }, [activeGymId]);

  // Modales directos desde el Command Center
  const [profileAthlete, setProfileAthlete] = useState(null);
  const [wellnessAthlete, setWellnessAthlete] = useState(null);
  const [isWellnessPickerOpen, setIsWellnessPickerOpen] = useState(false);
  const [reportAthlete, setReportAthlete] = useState(null);
  const [reportGroup, setReportGroup] = useState(null);
  const [sharePRData, setSharePRData] = useState(null);

  const accessibleAthletes = useMemo(
    () => athletes.filter(a => hasAccessToAthlete(a)),
    [athletes, hasAccessToAthlete]
  );

  const accessibleGroups = useMemo(
    () => groups.filter(g => hasAccessToGroup(g.id)),
    [groups, hasAccessToGroup]
  );

  // Filtrado por Cuadrilla (respetando aislamiento por permisos)
  const filteredAthletes = useMemo(() => {
    if (selectedGroupFilter === 'all') return accessibleAthletes;
    return accessibleAthletes.filter(a => {
      const gList = getAthleteGroups(a);
      return gList.some(g => g.id === selectedGroupFilter);
    });
  }, [accessibleAthletes, selectedGroupFilter, getAthleteGroups]);

  const filteredAthleteIds = useMemo(() => new Set(filteredAthletes.map(a => a.id)), [filteredAthletes]);

  const filteredRMRecords = useMemo(() => {
    return rmRecords.filter(r => filteredAthleteIds.has(r.userId));
  }, [rmRecords, filteredAthleteIds]);

  const filteredPowerRecords = useMemo(() => {
    return powerRecords.filter(p => filteredAthleteIds.has(p.userId));
  }, [powerRecords, filteredAthleteIds]);

  // Semáforo de Adherencia (30 días) + Alertas de Wellness / Dolor por Atleta
  const adherenceMonitor = useMemo(() => {
    const todayISO = toLocalISODate(new Date());
    const cutoffDate = new Date();
    cutoffDate.setDate(cutoffDate.getDate() - 30);
    const cutoffISO = toLocalISODate(cutoffDate);

    const recentSessions = (sessions || []).filter(s => {
      const d = toLocalISODate(s.date);
      return d && d >= cutoffISO && d <= todayISO;
    });

    const rows = filteredAthletes.map(ath => {
      const athSessions = recentSessions.filter(s => {
        const ids = Array.isArray(s.attendees) && s.attendees.length > 0 ? s.attendees : [];
        return ids.length === 0 || ids.includes(ath.id);
      });

      let completed = 0;
      let justified = 0;
      let overdue = 0;

      athSessions.forEach(s => {
        const comp = s.completions && s.completions[ath.id];
        if (comp?.completed || comp?.status === 'completed') {
          completed += 1;
        } else if (comp?.justified || comp?.status === 'justified') {
          justified += 1;
        } else {
          const sDate = toLocalISODate(s.date);
          if (sDate && sDate < todayISO) overdue += 1;
        }
      });

      const effectiveTotal = Math.max(0, athSessions.length - justified);
      const adherencePct = effectiveTotal > 0 ? Math.round((completed / effectiveTotal) * 100) : null;

      // Último Wellness registrado
      const athWellness = (wellnessLogs || [])
        .filter(w => w.athleteId === ath.id)
        .sort((a, b) => toLocalISODate(b.date).localeCompare(toLocalISODate(a.date)));
      const lastW = athWellness[0] || null;
      let readinessPct = null;
      let kneePain = 0;
      let shoulderPain = 0;
      if (lastW) {
        const vals = [lastW.sleep, lastW.fatigue, lastW.stress, lastW.doms, lastW.mood, lastW.hydration]
          .map(v => Number(v))
          .filter(v => !Number.isNaN(v) && v > 0);
        if (vals.length > 0) {
          readinessPct = Math.round((vals.reduce((a, b) => a + b, 0) / (vals.length * 5)) * 100);
        }
        kneePain = Number(lastW.patellarPain || 0);
        shoulderPain = Number(lastW.shoulderPain || 0);
      }

      const hasPainAlert = kneePain >= 4 || shoulderPain >= 4;
      let level = 'green';
      if (hasPainAlert || overdue >= 3 || (adherencePct !== null && adherencePct < 50)) {
        level = 'red';
      } else if (overdue >= 1 || (adherencePct !== null && adherencePct < 80) || (readinessPct !== null && readinessPct < 60)) {
        level = 'amber';
      }

      return {
        athlete: ath,
        total: athSessions.length,
        completed,
        justified,
        overdue,
        adherencePct,
        readinessPct,
        kneePain,
        shoulderPain,
        hasPainAlert,
        level
      };
    });

    const rankOrder = { red: 0, amber: 1, green: 2 };
    rows.sort((a, b) => {
      if (rankOrder[a.level] !== rankOrder[b.level]) return rankOrder[a.level] - rankOrder[b.level];
      return (a.adherencePct ?? 101) - (b.adherencePct ?? 101);
    });

    return {
      rows,
      redCount: rows.filter(r => r.level === 'red').length,
      amberCount: rows.filter(r => r.level === 'amber').length,
      greenCount: rows.filter(r => r.level === 'green').length
    };
  }, [filteredAthletes, sessions, wellnessLogs]);

  const filteredSessions = useMemo(() => {
    if (selectedGroupFilter === 'all' && accessibleAthletes.length === athletes.length) return sessions;
    return sessions.filter(s => s.attendees?.some(id => filteredAthleteIds.has(id)));
  }, [sessions, selectedGroupFilter, filteredAthleteIds, accessibleAthletes.length, athletes.length]);

  const activeGroup = accessibleGroups.find(g => g.id === selectedGroupFilter);

  // Motor analítico 8D de equipo (Histórico completo — los RM quedan establecidos para siempre)
  const teamStats = useMemo(
    () => computeTeamPerformance(
      filteredAthletes,
      filteredRMRecords,
      filteredPowerRecords,
      filteredSessions,
      selectedGroupFilter === 'all' ? accessibleGroups : (activeGroup ? [activeGroup] : [])
    ),
    [filteredAthletes, filteredRMRecords, filteredPowerRecords, filteredSessions, selectedGroupFilter, accessibleGroups, activeGroup]
  );

  // Motor analítico del Ranking según ventana seleccionada: Vigente (90d) | Este Año | Histórico (Para siempre)
  const rankingStats = useMemo(() => {
    if (rankingPeriod === 'all') return teamStats;
    const now = new Date();
    let cutoffISO = '';
    if (rankingPeriod === '90d') {
      const d = new Date(now);
      d.setDate(d.getDate() - 90);
      cutoffISO = toLocalISODate(d);
    } else if (rankingPeriod === 'year') {
      cutoffISO = `${now.getFullYear()}-01-01`;
    }
    const periodRMs = filteredRMRecords.filter(r => {
      const iso = toLocalISODate(r.date);
      return iso && iso >= cutoffISO;
    });
    const periodPower = filteredPowerRecords.filter(p => {
      const iso = toLocalISODate(p.date);
      return iso && iso >= cutoffISO;
    });
    return computeTeamPerformance(
      filteredAthletes,
      periodRMs,
      periodPower,
      filteredSessions,
      selectedGroupFilter === 'all' ? accessibleGroups : (activeGroup ? [activeGroup] : [])
    );
  }, [rankingPeriod, teamStats, filteredAthletes, filteredRMRecords, filteredPowerRecords, filteredSessions, selectedGroupFilter, accessibleGroups, activeGroup]);

  // Panorama completo de asistencia de las cuadrillas permitidas
  const allSquadsAttendance = useMemo(
    () => computeTeamPerformance(accessibleAthletes, rmRecords, powerRecords, sessions, accessibleGroups).squadAttendance,
    [accessibleAthletes, rmRecords, powerRecords, sessions, accessibleGroups]
  );

  // Leaderboard dinámico según métrica y ventana temporal (separando marca vigente de récord histórico)
  const leaderboardEntries = useMemo(() => {
    const allTimeByAthId = new Map(
      teamStats.athleteMetricsList.map(item => [item.athlete.id, item.metrics])
    );

    const extractMetric = (metrics) => {
      switch (leaderboardMetric) {
        case 'score':
          return {
            val: metrics.overallScore,
            display: `${metrics.overallScore}`,
            unit: 'pts',
            exerciseName: 'Índice Global 8D',
            sub: metrics.ageInfo.bonusPct > 0
              ? `${metrics.ageInfo.age}a (+${metrics.ageInfo.bonusPct}% edad)`
              : metrics.ageInfo.age ? `${metrics.ageInfo.age} años` : 'Sin edad'
          };
        case 'relStrength':
          return {
            val: metrics.avgRelStrength,
            display: metrics.avgRelStrengthStr,
            unit: 'x BW',
            exerciseName: 'Fuerza Relativa Media',
            sub: metrics.weight > 0 ? `Peso: ${metrics.weight} kg` : ''
          };
        case 'backSquat':
          return {
            val: metrics.bestBackSquat,
            display: `${metrics.bestBackSquat}`,
            unit: 'kg',
            exerciseName: 'Sentadilla Posterior',
            sub: metrics.relBackSquat !== '-' ? `${metrics.relBackSquat}x BW` : ''
          };
        case 'frontSquat':
          return {
            val: metrics.bestFrontSquat,
            display: `${metrics.bestFrontSquat}`,
            unit: 'kg',
            exerciseName: 'Sentadilla Anterior',
            sub: metrics.relFrontSquat !== '-' ? `${metrics.relFrontSquat}x BW` : ''
          };
        case 'upperPush':
          return {
            val: metrics.bestUpperPush,
            display: `${metrics.bestUpperPush}`,
            unit: 'kg',
            exerciseName: metrics.upperPushSource || 'Empuje Tren Superior',
            sub: metrics.relUpperPush !== '-' ? `${metrics.relUpperPush}x BW` : ''
          };
        case 'clean':
          return {
            val: metrics.bestClean,
            display: `${metrics.bestClean}`,
            unit: 'kg',
            exerciseName: metrics.cleanSource || 'Clean (DLP)',
            sub: metrics.relClean !== '-' ? `${metrics.relClean}x BW` : `${metrics.cleanCount} DLP`
          };
        case 'snatch':
          return {
            val: metrics.bestSnatch,
            display: `${metrics.bestSnatch}`,
            unit: 'kg',
            exerciseName: metrics.snatchSource || 'Snatch (DLP)',
            sub: metrics.relSnatch !== '-' ? `${metrics.relSnatch}x BW` : `${metrics.snatchCount} DLP`
          };
        case 'cmj':
          return {
            val: metrics.avgCMJ,
            display: `${metrics.avgCMJ}`,
            unit: 'cm',
            exerciseName: 'Salto CMJ Promedio',
            sub: metrics.bestCMJ > 0 ? `Pico: ${metrics.bestCMJ} cm` : ''
          };
        case 'vbt':
          return {
            val: metrics.peakVelocity,
            display: `${metrics.peakVelocity}`,
            unit: 'm/s',
            exerciseName: 'Velocidad VBT',
            sub: metrics.avgVelocity > 0 ? `Media: ${metrics.avgVelocity} m/s` : ''
          };
        default:
          return { val: 0, display: '-', unit: '', exerciseName: '', sub: '' };
      }
    };

    const mapped = rankingStats.athleteMetricsList.map(({ athlete, metrics }) => {
      const current = extractMetric(metrics);
      const histMetrics = allTimeByAthId.get(athlete.id);
      const hist = histMetrics ? extractMetric(histMetrics) : null;
      const historicalHigher =
        rankingPeriod !== 'all' && hist && hist.val > current.val + 0.01
          ? `${hist.display} ${hist.unit}`
          : null;

      return { athlete, metrics, ...current, historicalHigher };
    });

    return mapped
      .filter(item => item.val > 0)
      .sort((a, b) => b.val - a.val);
  }, [rankingStats, teamStats.athleteMetricsList, leaderboardMetric, rankingPeriod]);

  // Última sesión (Pizarra Workout Preview estilo TrainHeroic)
  const latestSession = useMemo(() => {
    if (filteredSessions.length === 0) return null;
    return [...filteredSessions].sort((a, b) => {
      const da = parseLocalDate(a.date);
      const db = parseLocalDate(b.date);
      return db - da;
    })[0];
  }, [filteredSessions]);

  // Feed reciente con objetos de atleta reales
  const recentFeed = useMemo(() => {
    return [
      ...filteredRMRecords.map(r => ({
        id: `rm_${r.id}`,
        type: '1RM',
        exercise: r.exercise,
        valueNum: r.weight,
        valueStr: `${r.weight} kg`,
        unit: 'kg',
        athlete: athletes.find(a => a.id === r.userId) || null,
        date: parseLocalDate(r.date)
      })),
      ...filteredPowerRecords.map(p => ({
        id: `pwr_${p.id}`,
        type: p.velocity ? 'VBT' : 'Salto',
        exercise: p.exercise,
        valueNum: p.distance || p.velocity || p.load || 0,
        valueStr: p.distance ? `${p.distance} cm` : p.velocity ? `${p.velocity} m/s` : `${p.load} kg`,
        unit: p.distance ? 'cm' : p.velocity ? 'm/s' : 'kg',
        athlete: athletes.find(a => a.id === p.userId) || null,
        date: parseLocalDate(p.date)
      }))
    ]
      .sort((a, b) => b.date - a.date)
      .slice(0, 6);
  }, [filteredRMRecords, filteredPowerRecords, athletes]);

  if (isAthleteModeDefault && !forceFullDashboard) {
    return (
      <AthleteHomeView
        onSwitchToFullDashboard={() => setForceFullDashboard(true)}
        rankingProps={{
          rankingPeriod,
          setRankingPeriod,
          leaderboardMetric,
          setLeaderboardMetric,
          leaderboardEntries,
          tabs: LEADERBOARD_TABS
        }}
      />
    );
  }

  return (
    <div className="space-y-6 animate-in fade-in duration-200">
      {isAthleteModeDefault && forceFullDashboard && (
        <div className="flex justify-end">
          <button
            type="button"
            onClick={() => setForceFullDashboard(false)}
            className="px-3.5 py-2 rounded-xl bg-red-600/15 hover:bg-red-600/25 border border-red-500/35 text-xs font-black text-red-300 flex items-center gap-1.5 transition-colors cursor-pointer"
          >
            <Flame className="w-3.5 h-3.5" />
            <span>Volver a Modo Entreno Limpio</span>
          </button>
        </div>
      )}
      {/* 1. COMMAND BAR SUPERIOR: Filtro de Cuadrilla + Acciones Rápidas Compactas */}
      <section className="bg-slate-900 border border-slate-800 rounded-2xl p-4 sm:p-5 shadow-xl space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div>
            <div className="flex items-center gap-2">
              <span className="inline-flex items-center gap-1 text-[10px] font-black uppercase tracking-wider px-2.5 py-0.5 rounded-full bg-red-600/20 text-red-400 border border-red-500/30">
                <Gauge className="w-3 h-3" />
                <span>Performance Command Center</span>
              </span>
              {teamStats.avgAge > 0 && (
                <span className="text-[11px] font-mono text-slate-400 flex items-center gap-1">
                  <Cake className="w-3 h-3 text-amber-400" />
                  Edad media: {teamStats.avgAge} años
                </span>
              )}
            </div>
            <h2 className="text-lg sm:text-xl font-extrabold text-white mt-1">
              {selectedGroupFilter === 'all' ? 'Panorama Global del Equipo' : `Cuadrilla: ${activeGroup?.name}`}
            </h2>
          </div>

          {/* Botones de Acción Rápida Compactos */}
          <div className="grid grid-cols-2 sm:flex sm:flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setCurrentPanel('sessions')}
              className="flex items-center justify-center gap-1.5 bg-red-600 hover:bg-red-500 text-white font-bold text-xs px-3.5 py-2.5 rounded-xl shadow-md shadow-red-950/40 transition-all active:scale-95 whitespace-nowrap"
            >
              <CalendarPlus className="w-4 h-4 shrink-0" />
              <span>+ Sesión</span>
            </button>

            <button
              type="button"
              onClick={() => setCurrentPanel('1rm')}
              className="flex items-center justify-center gap-1.5 bg-slate-800 hover:bg-slate-700 text-white border border-slate-700 font-bold text-xs px-3.5 py-2.5 rounded-xl transition-all active:scale-95 whitespace-nowrap"
            >
              <TrendingUp className="w-4 h-4 text-emerald-400 shrink-0" />
              <span>+ 1RM</span>
            </button>

            <button
              type="button"
              onClick={() => setCurrentPanel('power')}
              className="flex items-center justify-center gap-1.5 bg-slate-800 hover:bg-slate-700 text-white border border-slate-700 font-bold text-xs px-3.5 py-2.5 rounded-xl transition-all active:scale-95 whitespace-nowrap"
            >
              <Zap className="w-4 h-4 text-amber-400 shrink-0" />
              <span>+ VBT / CMJ</span>
            </button>

            <button
              type="button"
              onClick={() => {
                if (isFreeSoloPlan) {
                  setIsJoinModalOpen(true);
                  return;
                }
                const isStaff = Boolean(isSuperAdmin || canInviteInActiveGym);

                // Atleta (no entrenador): solo puede hacer SU propio check-in
                if (!isStaff) {
                  if (!linkedAthlete) {
                    showNotification('Tu cuenta aún no está vinculada a una ficha de atleta en esta sede.', true);
                    return;
                  }
                  setWellnessAthlete(linkedAthlete);
                  return;
                }

                // Entrenador / admin: elige a qué atleta (respeta la cuadrilla seleccionada en Vista)
                if (filteredAthletes.length === 0) {
                  showNotification('No hay atletas en esta vista para hacer el Check-in Wellness.', true);
                  return;
                }
                if (filteredAthletes.length === 1) {
                  setWellnessAthlete(filteredAthletes[0]);
                  return;
                }
                setIsWellnessPickerOpen(true);
              }}
              className="flex items-center justify-center gap-1.5 bg-emerald-600/15 hover:bg-emerald-600/25 text-emerald-300 border border-emerald-500/40 font-bold text-xs px-3.5 py-2.5 rounded-xl transition-all active:scale-95 whitespace-nowrap"
              title="Check-in rápido de Wellness, Rodilla/Hombro y ACWR (15s)"
            >
              <Activity className="w-4 h-4 text-emerald-400 shrink-0" />
              <span>Check-in Wellness</span>
            </button>

            {selectedGroupFilter !== 'all' && activeGroup && (
              <button
                type="button"
                onClick={() => setReportGroup(activeGroup)}
                className="col-span-2 sm:col-span-1 flex items-center justify-center gap-1.5 bg-amber-500/15 hover:bg-amber-500/25 text-amber-300 border border-amber-500/30 font-bold text-xs px-3.5 py-2.5 rounded-xl transition-all whitespace-nowrap"
              >
                <FileText className="w-3.5 h-3.5" />
                <span>PDF Cuadrilla</span>
              </button>
            )}
          </div>
        </div>

        {/* Banner Estacional Automático de Fin de Año (15 Dic – 15 Ene de cada año) */}
        {yearEndSeason.isActive && accessibleAthletes.length > 0 && (
          <div className="p-3.5 sm:p-4 rounded-2xl bg-gradient-to-r from-amber-500/15 via-slate-900 to-sky-500/15 border border-amber-500/45 flex flex-wrap items-center justify-between gap-3 shadow-lg">
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-10 h-10 rounded-lg bg-red-600/20 border border-red-500/40 text-red-400 flex items-center justify-center shrink-0">
                <Film className="w-5 h-5" />
              </div>
              <div className="min-w-0">
                <p className="text-xs sm:text-sm font-black text-white">
                  ¡Tu Resumen de Fin de Año {yearEndSeason.summaryYear} ya está disponible!
                </p>
                <p className="text-[11px] text-slate-300">
                  Revive tus sesiones, mejores PRs y logros del año en un video animado listo para compartir.
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setIsYearEndModalOpen(true)}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-black text-xs shadow-lg transition-all active:scale-95 shrink-0"
            >
              <Film className="w-4 h-4 shrink-0" />
              <span>Descarga tu Resumen del AÑO</span>
            </button>
          </div>
        )}

        {/* Selector de Cuadrilla */}
        {groups.length > 0 && (
          <div className="flex items-center gap-2 overflow-x-auto custom-scrollbar pt-3 border-t border-slate-800/80">
            <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider shrink-0 flex items-center gap-1">
              <Layers className="w-3.5 h-3.5 text-red-500" />
              <span>Vista:</span>
            </span>

            <button
              type="button"
              onClick={() => setSelectedGroupFilter('all')}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all shrink-0 ${
                selectedGroupFilter === 'all'
                  ? 'bg-red-600 text-white shadow'
                  : 'bg-slate-800/80 border border-slate-700/70 text-slate-300 hover:text-white'
              }`}
            >
              Todos ({athletes.length})
            </button>

            {groups.map(grp => {
              const isSelected = selectedGroupFilter === grp.id;
              const count = athletes.filter(a => 
                (a.groupIds && a.groupIds.includes(grp.id)) || 
                (grp.athleteIds && grp.athleteIds.includes(a.id))
              ).length;

              return (
                <button
                  key={grp.id}
                  type="button"
                  onClick={() => setSelectedGroupFilter(grp.id)}
                  className="px-3 py-1.5 rounded-xl text-xs font-bold transition-all shrink-0 flex items-center gap-1.5 border"
                  style={{
                    backgroundColor: isSelected ? grp.color : 'rgba(30, 41, 59, 0.7)',
                    borderColor: isSelected ? grp.color : 'rgba(51, 65, 85, 0.7)',
                    color: isSelected ? '#ffffff' : (grp.color || '#cbd5e1')
                  }}
                >
                  <span className="w-2 h-2 rounded-full shrink-0" style={{ backgroundColor: isSelected ? '#ffffff' : grp.color }} />
                  <span>{grp.name}</span>
                  <span className="text-[10px] font-mono opacity-85">({count})</span>
                </button>
              );
            })}
          </div>
        )}
      </section>

      {/* 2. LOS 6 KPIs PROFESIONALES DE RENDIMIENTO REAL */}
      <section className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-3">
        <div className="bg-slate-900 border border-slate-800 p-4 rounded-2xl flex flex-col justify-between">
          <div className="flex items-center justify-between text-slate-400 mb-1">
            <span className="text-[10px] font-extrabold uppercase tracking-wider">Fuerza Relativa</span>
            <Award className="w-4 h-4 text-sky-400" />
          </div>
          <p className="text-2xl font-black font-mono text-sky-400">
            {teamStats.avgRelStrength > 0 ? `${teamStats.avgRelStrength}x` : '-'}
          </p>
          <p className="text-[11px] text-slate-500 mt-1 truncate">
            Promedio global BW ({filteredAthletes.length} atl.)
          </p>
        </div>

        <div className="bg-slate-900 border border-slate-800 p-4 rounded-2xl flex flex-col justify-between">
          <div className="flex items-center justify-between text-slate-400 mb-1">
            <span className="text-[10px] font-extrabold uppercase tracking-wider">Sentadillas</span>
            <Dumbbell className="w-4 h-4 text-red-400" />
          </div>
          <div className="flex items-baseline gap-1.5">
            <span className="text-xl font-black font-mono text-white">
              {teamStats.avgBackSquat > 0 ? `${teamStats.avgBackSquat}` : '-'}
            </span>
            <span className="text-xs font-mono text-slate-400">
              / {teamStats.avgFrontSquat > 0 ? `${teamStats.avgFrontSquat} kg` : '- kg'}
            </span>
          </div>
          <p className="text-[11px] text-slate-500 mt-1 truncate">
            Post. / Ant. • Empuje: {teamStats.avgUpperPush > 0 ? `${teamStats.avgUpperPush} kg` : '-'}
          </p>
        </div>

        <div className="bg-slate-900 border border-slate-800 p-4 rounded-2xl flex flex-col justify-between">
          <div className="flex items-center justify-between text-slate-400 mb-1">
            <span className="text-[10px] font-extrabold uppercase tracking-wider">Clean / Snatch</span>
            <Trophy className="w-4 h-4 text-emerald-400" />
          </div>
          <div className="flex items-baseline gap-1.5">
            <span className="text-xl font-black font-mono text-emerald-400">
              {teamStats.avgClean > 0 ? `${teamStats.avgClean}` : '-'}
            </span>
            <span className="text-xs font-mono text-red-400 font-bold">
              / {teamStats.avgSnatch > 0 ? `${teamStats.avgSnatch} kg` : '- kg'}
            </span>
          </div>
          <p className="text-[11px] text-slate-500 mt-1 truncate">Media incl. todos los DLP</p>
        </div>

        <div className="bg-slate-900 border border-slate-800 p-4 rounded-2xl flex flex-col justify-between">
          <div className="flex items-center justify-between text-slate-400 mb-1">
            <span className="text-[10px] font-extrabold uppercase tracking-wider">CMJ Promedio</span>
            <Zap className="w-4 h-4 text-amber-400" />
          </div>
          <p className="text-2xl font-black font-mono text-amber-400">
            {teamStats.avgCMJ > 0 ? `${teamStats.avgCMJ} cm` : '-'}
          </p>
          <p className="text-[11px] text-slate-500 mt-1 truncate">
            {teamStats.peakCMJ > 0 ? `Récord pico: ${teamStats.peakCMJ} cm` : 'Potencia vertical'}
          </p>
        </div>

        <div className="bg-slate-900 border border-slate-800 p-4 rounded-2xl flex flex-col justify-between">
          <div className="flex items-center justify-between text-slate-400 mb-1">
            <span className="text-[10px] font-extrabold uppercase tracking-wider">VBT Pico / Media</span>
            <Activity className="w-4 h-4 text-purple-400" />
          </div>
          <p className="text-xl font-black font-mono text-white">
            {teamStats.peakVelocity > 0 ? `${teamStats.peakVelocity} / ${teamStats.avgVelocity}` : '-'}
          </p>
          <p className="text-[11px] text-slate-500 mt-1 truncate">
            {teamStats.vbtTotalCount} series medidas (m/s)
          </p>
        </div>

        <div className="bg-slate-900 border border-slate-800 p-4 rounded-2xl flex flex-col justify-between">
          <div className="flex items-center justify-between text-slate-400 mb-1">
            <span className="text-[10px] font-extrabold uppercase tracking-wider">Asistencia & Racha</span>
            <Flame className="w-4 h-4 text-orange-400" />
          </div>
          <div className="flex items-baseline gap-2">
            <span className="text-2xl font-black font-mono text-emerald-400">
              {teamStats.sessionsLast30d > 0 ? `${teamStats.globalAttendancePct}%` : `${teamStats.sessionsLast7d}`}
            </span>
            <span className="text-xs text-orange-400 font-bold font-mono">
              {teamStats.weeklyStreak > 0 ? `🔥 ${teamStats.weeklyStreak} sem.` : `${teamStats.sessionsLast30d} ses.`}
            </span>
          </div>
          <p className="text-[11px] text-slate-500 mt-1 truncate">
            {teamStats.sessionsLast30d} ses. (30d) • {teamStats.plateauAthletes.length} plateau
          </p>
        </div>
      </section>

      {/* 3. NÚCLEO ANALÍTICO: (Izquierda) Radar 7D / Volumen / Zonas VBT  +  (Derecha) Leaderboard en Vivo */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Laboratorio Analítico con Pestañas (Output Sports / VALD Style) */}
        <div className="lg:col-span-6 bg-slate-900 border border-slate-800 rounded-3xl p-5 sm:p-6 shadow-xl flex flex-col justify-between">
          <div>
            <div className="flex flex-wrap items-center justify-between gap-2 pb-4 border-b border-slate-800">
              <div>
                <h3 className="text-base sm:text-lg font-bold text-white flex items-center gap-2">
                  <BarChart3 className="w-5 h-5 text-red-500" />
                  <span>Laboratorio de Rendimiento</span>
                </h3>
                <p className="text-xs text-slate-400">
                  {analyticsTab === 'radar'
                    ? 'Perfil octagonal 8D promedio del grupo (puntajes ajustados por edad)'
                    : analyticsTab === 'volume'
                      ? 'Tonelaje semanal estimado de sesiones, bloques %1RM y tests'
                      : 'Distribución neuromuscular según zonas de velocidad VBT'}
                </p>
              </div>

              <div className="flex items-center bg-slate-950 border border-slate-800 p-1 rounded-xl text-xs">
                {[
                  { id: 'radar', label: 'Radar 8D' },
                  { id: 'volume', label: 'Volumen' },
                  { id: 'zones', label: 'Zonas VBT' }
                ].map(tab => (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setAnalyticsTab(tab.id)}
                    className={`px-2.5 py-1 rounded-lg font-bold transition-all ${
                      analyticsTab === tab.id
                        ? 'bg-red-600 text-white shadow'
                        : 'text-slate-400 hover:text-white'
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="pt-5">
              {analyticsTab === 'radar' && (
                <div className="flex flex-col items-center">
                  <RadarChart data={teamStats.teamRadarData} theme="dark" size={290} />
                </div>
              )}

              {analyticsTab === 'volume' && (
                <VolumeBarChart
                  sessions={filteredSessions}
                  rmRecords={filteredRMRecords}
                  powerRecords={filteredPowerRecords}
                />
              )}

              {analyticsTab === 'zones' && (
                <div className="space-y-3 py-2">
                  {teamStats.vbtTotalCount === 0 ? (
                    <div className="text-center py-12 text-xs text-slate-500">
                      Aún no hay series con velocidad (m/s) registradas para graficar zonas VBT.
                    </div>
                  ) : (
                    teamStats.vbtZoneDistribution.map((z) => (
                      <div key={z.name} className="space-y-1">
                        <div className="flex items-center justify-between text-xs">
                          <span className="font-bold text-white flex items-center gap-2">
                            <span className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: z.color }} />
                            <span>{z.name}</span>
                            <span className="text-[10px] text-slate-500 font-mono">({z.min}-{z.max} m/s)</span>
                          </span>
                          <span className="font-mono font-bold text-slate-300">
                            {z.count} series ({z.pct}%)
                          </span>
                        </div>
                        <div className="w-full h-2.5 bg-slate-800 rounded-full overflow-hidden">
                          <div
                            className="h-full rounded-full transition-all duration-500"
                            style={{ width: `${Math.max(z.count > 0 ? 6 : 0, z.pct)}%`, backgroundColor: z.color }}
                          />
                        </div>
                      </div>
                    ))
                  )}
                </div>
              )}
            </div>
          </div>

          <div className="pt-4 mt-4 border-t border-slate-800/80 flex items-center justify-between text-xs">
            <span className="text-slate-500">
              Clean y Snatch incluyen todas sus variantes DLP
            </span>
            <button
              type="button"
              onClick={() => setCurrentPanel('analysis')}
              className="font-bold text-red-400 hover:text-red-300 flex items-center gap-1"
            >
              <span>Ir a Laboratorio VBT</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        {/* Leaderboard Interactivo en Vivo (TrainHeroic / TeamBuildr Style) */}
        <div className="lg:col-span-6 bg-slate-900 border border-slate-800 rounded-3xl p-5 sm:p-6 shadow-xl flex flex-col justify-between">
          <div>
            <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-800">
              <div>
                <h3 className="text-base sm:text-lg font-bold text-white flex items-center gap-2">
                  <Trophy className="w-5 h-5 text-amber-400" />
                  <span>Ranking & Leaderboard en Vivo</span>
                </h3>
                <p className="text-xs text-slate-400">
                  {rankingPeriod === '90d'
                    ? 'Marcas vigentes (últimos 90 días) · Tus récords históricos se conservan para siempre'
                    : rankingPeriod === 'year'
                      ? `Mejores marcas del año ${new Date().getFullYear()} · Récords históricos preservados`
                      : 'Salón de la Fama — Récords históricos máximos de todos los tiempos'}
                </p>
              </div>

              {/* Selector de Ventana: Vigente (90d) vs Este Año vs Histórico (ancho uniforme sin truncar) */}
              <div className="grid grid-cols-3 bg-slate-950 border border-slate-800 rounded-xl p-1 gap-1 w-full sm:w-[305px] shrink-0">
                {[
                  { id: '90d', label: 'Vigente (90d)' },
                  { id: 'year', label: 'Este Año' },
                  { id: 'all', label: 'Histórico' }
                ].map(opt => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setRankingPeriod(opt.id)}
                    className={`h-7 px-2 rounded-lg text-[10px] font-black text-center whitespace-nowrap transition-all cursor-pointer ${
                      rankingPeriod === opt.id
                        ? opt.id === 'all'
                          ? 'bg-amber-500 text-slate-950 shadow'
                          : 'bg-red-600 text-white shadow'
                        : 'text-slate-400 hover:text-white'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Selector de prueba del Leaderboard (grilla uniforme 3×3 sin scroll horizontal ni saltos) */}
            <div className="grid grid-cols-3 gap-1.5 py-3">
              {LEADERBOARD_TABS.map(tab => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setLeaderboardMetric(tab.id)}
                  className={`h-8 px-2 rounded-lg text-[11px] font-bold text-center truncate border transition-all ${
                    leaderboardMetric === tab.id
                      ? 'bg-amber-500 text-slate-950 border-amber-400 shadow'
                      : 'bg-slate-800/70 text-slate-300 border-slate-700/70 hover:text-white hover:border-slate-600'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            {/* Lista de altura fija para evitar saltos/parpadeos al cambiar de categoría */}
            <div className="h-[340px] overflow-y-auto custom-scrollbar pr-1 space-y-2 mt-1">
              {leaderboardEntries.length === 0 ? (
                <div className="h-full flex items-center justify-center text-xs text-slate-500">
                  Sin marcas registradas en esta categoría todavía.
                </div>
              ) : (
                leaderboardEntries.map((entry, idx) => (
                  <div
                    key={entry.athlete.id}
                    onClick={() => setProfileAthlete(entry.athlete)}
                    className="group min-h-[64px] px-3 py-2.5 rounded-xl bg-slate-800/50 hover:bg-slate-800 border border-slate-700/40 hover:border-slate-600 transition-all flex items-center justify-between gap-3 cursor-pointer"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <span
                        className={`w-6 h-6 rounded-full flex items-center justify-center font-black font-mono text-[11px] shrink-0 ${
                          idx === 0
                            ? 'bg-amber-500/20 text-amber-400 border border-amber-500/50'
                            : idx === 1
                            ? 'bg-slate-400/20 text-slate-200 border border-slate-400/40'
                            : idx === 2
                            ? 'bg-orange-500/20 text-orange-400 border border-orange-500/40'
                            : 'text-slate-500'
                        }`}
                      >
                        {idx + 1}
                      </span>
                      <UserAvatar profile={entry.athlete} size="sm" className="rounded-full" />
                      <div className="min-w-0">
                        <p className="text-sm font-bold text-white truncate group-hover:text-red-400 transition-colors">
                          {entry.athlete.name}
                        </p>
                        <p className="text-[11px] text-slate-400 truncate">
                          {entry.exerciseName}{entry.sub ? ` • ${entry.sub}` : ''}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <div className="text-right">
                        <div>
                          <span className="text-base font-black font-mono text-amber-400">
                            {entry.display}
                          </span>
                          <span className="text-[11px] font-bold text-slate-400 ml-1">{entry.unit}</span>
                        </div>
                        {entry.historicalHigher && (
                          <span className="block text-[10px] font-mono text-slate-400" title="Récord histórico máximo (para siempre)">
                            Hist: {entry.historicalHigher}
                          </span>
                        )}
                      </div>

                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setReportAthlete(entry.athlete);
                        }}
                        title="Abrir Informe Oficial PDF 8D"
                        className="p-1.5 rounded-lg text-slate-400 hover:text-emerald-400 hover:bg-slate-700/70 transition-colors"
                      >
                        <FileText className="w-4 h-4" />
                      </button>

                      {leaderboardMetric !== 'score' && leaderboardMetric !== 'relStrength' && (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setSharePRData({
                              athlete: entry.athlete,
                              athleteName: entry.athlete.name,
                              exercise: entry.exerciseName,
                              value: entry.display,
                              unit: entry.unit
                            });
                          }}
                          title="Compartir Tarjeta de PR"
                          className="p-1.5 rounded-lg text-slate-400 hover:text-amber-400 hover:bg-slate-700/70 transition-colors"
                        >
                          <Share2 className="w-4 h-4" />
                        </button>
                      )}
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>

          <div className="pt-4 mt-4 border-t border-slate-800/80 flex items-center justify-between text-xs">
            <span className="text-slate-500">
              Bonificación automática Master (+5% a +42%) aplicada al Índice 8D
            </span>
            <button
              type="button"
              onClick={() => setCurrentPanel('athletes')}
              className="font-bold text-blue-400 hover:text-blue-300 flex items-center gap-1"
            >
              <span>Ver Atletas</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </section>

      {/* 4. CONTROL DE ASISTENCIA MENSUAL POR CUADRILLA, RACHA ACTIVA & DETECTOR DE ESTANCAMIENTO (PLATEAU +45D) */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Panel Izquierdo: % de Asistencia Real por Cuadrilla (30 días) y Racha */}
        <div className="lg:col-span-6 bg-slate-900 border border-slate-800 rounded-3xl p-5 sm:p-6 shadow-xl flex flex-col justify-between">
          <div>
            <div className="flex flex-wrap items-center justify-between gap-2 pb-3 mb-4 border-b border-slate-800">
              <div>
                <h3 className="text-base sm:text-lg font-bold text-white flex items-center gap-2">
                  <Flame className="w-5 h-5 text-orange-400" />
                  <span>Asistencia Mensual & Racha por Cuadrilla</span>
                </h3>
                <p className="text-xs text-slate-400">
                  Porcentaje de asistencia real a las sesiones de los últimos 30 días y semanas consecutivas activas
                </p>
              </div>
              <span className="text-xs font-mono font-black px-3 py-1 rounded-full bg-orange-500/15 text-orange-300 border border-orange-500/30">
                🔥 Racha Equipo: {teamStats.weeklyStreak} {teamStats.weeklyStreak === 1 ? 'semana' : 'semanas'}
              </span>
            </div>

            {allSquadsAttendance.length === 0 ? (
              <div className="py-8 text-center space-y-2">
                <p className="text-xs text-slate-400">
                  Asistencia general del plantel (30d): <strong className="text-emerald-400 font-mono">{teamStats.globalAttendancePct}%</strong> ({teamStats.sessionsLast30d} sesiones).
                </p>
                <p className="text-[11px] text-slate-500">
                  Crea cuadrillas en la vista Atletas para desglosar el % de asistencia por grupo.
                </p>
              </div>
            ) : (
              <div className="space-y-3">
                {allSquadsAttendance.map((sq) => {
                  const barColor = sq.attendancePct >= 80
                    ? '#10b981'
                    : sq.attendancePct >= 50
                      ? '#f59e0b'
                      : sq.sessionsCount === 0
                        ? '#475569'
                        : '#ef4444';

                  return (
                    <div
                      key={sq.groupId}
                      onClick={() => setSelectedGroupFilter(selectedGroupFilter === sq.groupId ? 'all' : sq.groupId)}
                      className={`p-3 rounded-2xl border transition-all cursor-pointer ${
                        selectedGroupFilter === sq.groupId
                          ? 'bg-slate-800 border-slate-600 shadow'
                          : 'bg-slate-800/40 border-slate-800 hover:border-slate-700'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2 text-xs mb-1.5">
                        <div className="flex items-center gap-2 min-w-0">
                          <span className="w-3 h-3 rounded-full shrink-0" style={{ backgroundColor: sq.color }} />
                          <span className="font-bold text-white truncate">{sq.name}</span>
                          <span className="text-[10px] font-mono text-slate-400 shrink-0">
                            ({sq.memberCount} atl. • {sq.sessionsCount} ses. mes)
                          </span>
                        </div>

                        <div className="flex items-center gap-2 shrink-0">
                          {sq.streakWeeks > 0 && (
                            <span className="text-[10px] font-mono font-bold px-2 py-0.5 rounded-full bg-orange-500/15 text-orange-300 border border-orange-500/25">
                              🔥 {sq.streakWeeks} sem
                            </span>
                          )}
                          <span className="font-mono font-black text-sm" style={{ color: barColor }}>
                            {sq.sessionsCount > 0 ? `${sq.attendancePct}%` : 'Sin ses.'}
                          </span>
                        </div>
                      </div>

                      <div className="w-full h-2.5 bg-slate-950 rounded-full overflow-hidden">
                        <div
                          className="h-full rounded-full transition-all duration-500"
                          style={{
                            width: `${sq.sessionsCount > 0 ? Math.max(5, sq.attendancePct) : 0}%`,
                            backgroundColor: barColor
                          }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          <div className="pt-4 mt-4 border-t border-slate-800/80 flex items-center justify-between text-xs">
            <span className="text-slate-500">
              Toca una cuadrilla para filtrar el Dashboard
            </span>
            <button
              type="button"
              onClick={() => setCurrentPanel('sessions')}
              className="font-bold text-emerald-400 hover:text-emerald-300 flex items-center gap-1"
            >
              <span>Registrar Asistencia en Sesión</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        {/* Panel Derecho: Detector de Estancamiento (Plateau +45d <90% 1RM), Pesaje Mensual (+30d) e Inactividad */}
        <div className="lg:col-span-6 bg-slate-900 border border-slate-800 rounded-3xl p-5 sm:p-6 shadow-xl flex flex-col justify-between">
          <div>
            <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-800">
              <div>
                <h3 className="text-base sm:text-lg font-bold text-white flex items-center gap-2">
                  <AlertCircle className="w-5 h-5 text-red-400" />
                  <span>Detector de Estancamiento & Control Mensual</span>
                </h3>
                <p className="text-xs text-slate-400">
                  Atletas con +45 días sin intentos ≥90% 1RM, pesaje mensual pendiente o inactividad
                </p>
              </div>
            </div>

            {/* Pestañas del Monitor */}
            <div className="grid grid-cols-3 gap-1.5 p-1 my-3 bg-slate-950 rounded-xl border border-slate-800 text-[11px]">
              <button
                type="button"
                onClick={() => setMonitorTab('plateau')}
                className={`py-2 px-2 rounded-lg font-bold transition-all truncate ${
                  monitorTab === 'plateau'
                    ? 'bg-red-600 text-white shadow'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                Plateau +45d ({teamStats.plateauAthletes.length})
              </button>
              <button
                type="button"
                onClick={() => setMonitorTab('weighin')}
                className={`py-2 px-2 rounded-lg font-bold transition-all truncate ${
                  monitorTab === 'weighin'
                    ? 'bg-amber-500 text-slate-950 shadow'
                    : 'text-amber-400/85 hover:text-amber-300'
                }`}
              >
                Pesaje 30d ({teamStats.weighInDueAthletes.length})
              </button>
              <button
                type="button"
                onClick={() => setMonitorTab('inactive')}
                className={`py-2 px-2 rounded-lg font-bold transition-all truncate ${
                  monitorTab === 'inactive'
                    ? 'bg-slate-700 text-white shadow'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                Inactivos 14d ({teamStats.inactiveAthletes.length})
              </button>
            </div>

            {/* Contenido Pestaña 1: Plateau +45d sin intento >= 90% 1RM */}
            {monitorTab === 'plateau' && (
              teamStats.plateauAthletes.length === 0 ? (
                <div className="py-10 text-center space-y-1.5">
                  <CheckCircle2 className="w-7 h-7 text-emerald-400 mx-auto" />
                  <p className="text-xs font-bold text-emerald-400">¡Cero estancamiento detectado!</p>
                  <p className="text-[11px] text-slate-500">
                    Todos los atletas evaluados registran tests o intentos ≥90% 1RM en los últimos 45 días.
                  </p>
                </div>
              ) : (
                <div className="space-y-2">
                  {teamStats.plateauAthletes.slice(0, 5).map(({ athlete, metrics }) => (
                    <div
                      key={athlete.id}
                      onClick={() => setProfileAthlete(athlete)}
                      className="p-3 rounded-2xl bg-slate-800/50 hover:bg-slate-800 border border-red-500/25 flex items-center justify-between gap-2 cursor-pointer transition-colors"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <UserAvatar profile={athlete} size="sm" className="rounded-full" />
                        <div className="min-w-0">
                          <p className="text-xs font-bold text-white truncate">{athlete.name}</p>
                          <p className="text-[11px] text-red-400 truncate">
                            {metrics.plateauInfo.daysSinceHeavyAttempt !== null
                              ? `${metrics.plateauInfo.daysSinceHeavyAttempt} días sin ≥90% 1RM`
                              : '+45 días sin registro pesado'}
                            {metrics.plateauInfo.lastHeavyExercise
                              ? ` • Últ: ${metrics.plateauInfo.lastHeavyExercise} (${metrics.plateauInfo.lastHeavyWeight}kg)`
                              : ''}
                          </p>
                        </div>
                      </div>
                      <span className="text-[10px] font-bold px-2.5 py-1 rounded-lg bg-red-500/15 text-red-300 border border-red-500/30 shrink-0">
                        Ver 8D →
                      </span>
                    </div>
                  ))}
                </div>
              )
            )}

            {/* Contenido Pestaña 2: Solicitud de Pesaje Mensual (+30 días) */}
            {monitorTab === 'weighin' && (
              teamStats.weighInDueAthletes.length === 0 ? (
                <div className="py-10 text-center space-y-1.5">
                  <CheckCircle2 className="w-7 h-7 text-emerald-400 mx-auto" />
                  <p className="text-xs font-bold text-emerald-400">¡Pesajes mensuales al día!</p>
                  <p className="text-[11px] text-slate-500">
                    Todo el plantel tiene su peso corporal y categoría IWF actualizados en los últimos 30 días.
                  </p>
                </div>
              ) : (
                <div className="space-y-2">
                  {teamStats.weighInDueAthletes.slice(0, 5).map(({ athlete, metrics }) => (
                    <div
                      key={athlete.id}
                      onClick={() => setProfileAthlete(athlete)}
                      className="p-3 rounded-2xl bg-slate-800/50 hover:bg-slate-800 border border-amber-500/25 flex items-center justify-between gap-2 cursor-pointer transition-colors"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <UserAvatar profile={athlete} size="sm" className="rounded-full" />
                        <div className="min-w-0">
                          <p className="text-xs font-bold text-white truncate">
                            {athlete.name}
                            {metrics.weight > 0 ? ` (${metrics.weight} kg)` : ''}
                          </p>
                          <p className="text-[11px] text-amber-400 flex items-center gap-1 truncate">
                            <Scale className="w-3 h-3 shrink-0" />
                            <span>
                              {metrics.weighInStatus.daysSinceWeighIn !== null
                                ? `Hace ${metrics.weighInStatus.daysSinceWeighIn} días del último pesaje`
                                : 'Solicitar pesaje mensual para Fuerza Relativa'}
                            </span>
                          </p>
                        </div>
                      </div>
                      <span className="text-[10px] font-bold px-2.5 py-1 rounded-lg bg-amber-500/20 text-amber-300 border border-amber-500/30 shrink-0">
                        Pesar →
                      </span>
                    </div>
                  ))}
                </div>
              )
            )}

            {/* Contenido Pestaña 3: Inactivos +14d */}
            {monitorTab === 'inactive' && (
              teamStats.inactiveAthletes.length === 0 ? (
                <div className="py-10 text-center space-y-1.5">
                  <CheckCircle2 className="w-7 h-7 text-emerald-400 mx-auto" />
                  <p className="text-xs font-bold text-emerald-400">¡Todo el plantel está activo!</p>
                  <p className="text-[11px] text-slate-500">Todos registran mediciones en los últimos 14 días.</p>
                </div>
              ) : (
                <div className="space-y-2">
                  {teamStats.inactiveAthletes.slice(0, 5).map(({ athlete, metrics }) => (
                    <div
                      key={athlete.id}
                      onClick={() => setProfileAthlete(athlete)}
                      className="p-3 rounded-2xl bg-slate-800/50 hover:bg-slate-800 border border-slate-700/50 flex items-center justify-between gap-2 cursor-pointer transition-colors"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <UserAvatar profile={athlete} size="sm" className="rounded-full" />
                        <div className="min-w-0">
                          <p className="text-xs font-bold text-white truncate">{athlete.name}</p>
                          <p className="text-[11px] text-slate-400 flex items-center gap-1">
                            <Clock className="w-3 h-3 text-amber-400" />
                            <span>
                              {metrics.daysSinceLastRecord === null
                                ? 'Sin evaluaciones aún'
                                : `Hace ${metrics.daysSinceLastRecord} días sin registros`}
                            </span>
                          </p>
                        </div>
                      </div>
                      <Eye className="w-4 h-4 text-slate-400 shrink-0" />
                    </div>
                  ))}
                </div>
              )
            )}
          </div>

          <div className="pt-4 mt-4 border-t border-slate-800/80 flex items-center justify-between text-xs">
            <span className="text-slate-500">
              Toca un atleta para abrir su ficha o registrar su peso del mes
            </span>
            <button
              type="button"
              onClick={() => setCurrentPanel('1rm')}
              className="font-bold text-red-400 hover:text-red-300 flex items-center gap-1"
            >
              <span>Tomar Test 1RM</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </section>

      {/* 4.5 SEMÁFORO DE ADHERENCIA & ALERTAS DE WELLNESS (ÚLTIMOS 30 DÍAS) */}
      {adherenceMonitor.rows.length > 0 && (
        <section className="bg-slate-900 border border-slate-800 rounded-3xl p-5 sm:p-6 shadow-xl space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-slate-800">
            <div>
              <h3 className="text-base sm:text-lg font-bold text-white flex items-center gap-2">
                <Activity className="w-5 h-5 text-emerald-400" />
                <span>Semáforo de Adherencia & Bienestar (30 días)</span>
              </h3>
              <p className="text-xs text-slate-400">
                Cumplimiento real de sesiones (excluyendo justificadas), atrasos y alertas de dolor articular
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2 text-[11px] font-extrabold">
              <span className="px-2.5 py-1 rounded-full bg-emerald-500/15 border border-emerald-500/40 text-emerald-300">
                Óptimo: {adherenceMonitor.greenCount}
              </span>
              <span className="px-2.5 py-1 rounded-full bg-amber-500/15 border border-amber-500/40 text-amber-300">
                Atención: {adherenceMonitor.amberCount}
              </span>
              <span className="px-2.5 py-1 rounded-full bg-red-500/15 border border-red-500/40 text-red-300">
                Alerta / Dolor: {adherenceMonitor.redCount}
              </span>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5 max-h-[340px] overflow-y-auto custom-scrollbar pr-1">
            {adherenceMonitor.rows.map(item => {
              const borderClass =
                item.level === 'red'
                  ? 'border-red-500/45 bg-red-950/15'
                  : item.level === 'amber'
                    ? 'border-amber-500/40 bg-amber-950/15'
                    : 'border-slate-800 bg-slate-950/60';
              const dotClass =
                item.level === 'red'
                  ? 'bg-red-500'
                  : item.level === 'amber'
                    ? 'bg-amber-400'
                    : 'bg-emerald-400';

              return (
                <div
                  key={item.athlete.id}
                  onClick={() => setWellnessAthlete(item.athlete)}
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') setWellnessAthlete(item.athlete); }}
                  className={`p-3 rounded-2xl border transition-all hover:border-slate-600 cursor-pointer flex flex-col justify-between gap-2 ${borderClass}`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      <span className={`w-2.5 h-2.5 rounded-full shrink-0 ${dotClass}`} />
                      <UserAvatar user={item.athlete} size="sm" />
                      <span className="text-xs font-extrabold text-white truncate">{item.athlete.name}</span>
                    </div>
                    <span className={`text-xs font-mono font-black shrink-0 ${
                      item.adherencePct === null
                        ? 'text-slate-500'
                        : item.adherencePct >= 80
                          ? 'text-emerald-400'
                          : item.adherencePct >= 50
                            ? 'text-amber-400'
                            : 'text-red-400'
                    }`}>
                      {item.adherencePct !== null ? `${item.adherencePct}%` : 'S/D'}
                    </span>
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5 text-[10px] font-bold">
                    <span className="px-2 py-0.5 rounded-md bg-slate-900 border border-slate-800 text-slate-300">
                      {item.completed} hechas
                    </span>
                    {item.justified > 0 && (
                      <span className="px-2 py-0.5 rounded-md bg-sky-500/15 border border-sky-500/30 text-sky-300">
                        {item.justified} just.
                      </span>
                    )}
                    {item.overdue > 0 && (
                      <span className="px-2 py-0.5 rounded-md bg-red-500/15 border border-red-500/35 text-red-300">
                        {item.overdue} atrasada(s)
                      </span>
                    )}
                    {item.readinessPct !== null && (
                      <span className={`px-2 py-0.5 rounded-md border ml-auto ${
                        item.readinessPct >= 75
                          ? 'bg-emerald-500/15 border-emerald-500/30 text-emerald-300'
                          : item.readinessPct >= 60
                            ? 'bg-amber-500/15 border-amber-500/30 text-amber-300'
                            : 'bg-red-500/15 border-red-500/30 text-red-300'
                      }`}>
                        W {item.readinessPct}%
                      </span>
                    )}
                  </div>

                  {item.hasPainAlert && (
                    <div className="text-[10px] font-black text-red-300 flex items-center gap-1.5 pt-1 border-t border-red-500/20">
                      <AlertCircle className="w-3.5 h-3.5 shrink-0 text-red-400" />
                      <span>
                        Alerta dolor:
                        {item.kneePain >= 4 ? ` Rodilla ${item.kneePain}/10` : ''}
                        {item.shoulderPain >= 4 ? ` Hombro ${item.shoulderPain}/10` : ''}
                      </span>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* 5. FILA OPERATIVA DE PISO: Pizarra Última Sesión + Feed en Vivo */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Pizarra de Entrenamiento (Workout Whiteboard) */}
        <div className="lg:col-span-6 bg-slate-900 border border-slate-800 rounded-2xl p-5 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between pb-3 mb-3 border-b border-slate-800">
              <h3 className="text-sm font-extrabold uppercase tracking-wider text-white flex items-center gap-2">
                <ClipboardList className="w-4 h-4 text-emerald-400" />
                <span>Pizarra Última Sesión</span>
              </h3>
              <button
                type="button"
                onClick={() => setCurrentPanel('sessions')}
                className="text-xs font-bold text-emerald-400 hover:text-emerald-300"
              >
                Sesiones →
              </button>
            </div>

            {!latestSession ? (
              <div className="text-center py-8 text-xs text-slate-500">
                No hay sesiones registradas todavía.
              </div>
            ) : (
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <p className="font-bold text-base text-white truncate">
                    {latestSession.title || 'Sesión de Equipo'}
                  </p>
                  <span className="text-[11px] font-mono text-red-400 bg-red-500/10 border border-red-500/20 px-2 py-0.5 rounded-lg shrink-0">
                    {parseLocalDate(latestSession.date, new Date())
                      .toLocaleDateString('es-ES', { day: '2-digit', month: 'short' })}
                  </span>
                </div>

                <p className="text-xs text-slate-400 flex items-center gap-1.5">
                  <Users className="w-3.5 h-3.5 text-blue-400" />
                  <span>{latestSession.attendees?.length || 0} atletas convocados</span>
                </p>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1">
                  {(latestSession.blocks || []).slice(0, 4).map((b, i) => {
                    const exNames = (Array.isArray(b.exercises) ? b.exercises : [])
                      .map(ex => typeof ex === 'string' ? ex : (ex?.name || ''))
                      .filter(Boolean);
                    return (
                      <div key={i} className="p-2.5 rounded-xl bg-slate-800/60 border border-slate-700/50 text-xs">
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-bold text-red-400">Bloque #{i + 1}</span>
                          {b.percentage && (
                            <span className="text-[10px] font-mono font-bold text-amber-300 bg-amber-500/15 px-1.5 py-0.5 rounded">
                              @{b.percentage}% 1RM
                            </span>
                          )}
                        </div>
                        <p className="text-slate-200 font-semibold mt-0.5 truncate">
                          {exNames.join(' + ') || 'Ejercicios'}
                        </p>
                        {b.notes && <p className="text-[11px] text-slate-400 italic truncate mt-0.5">{b.notes}</p>}
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Feed en Vivo de Últimas Marcas */}
        <div className="lg:col-span-6 bg-slate-900 border border-slate-800 rounded-2xl p-5 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between pb-3 mb-3 border-b border-slate-800">
              <h3 className="text-sm font-extrabold uppercase tracking-wider text-white flex items-center gap-2">
                <Activity className="w-4 h-4 text-red-500" />
                <span>Marcas Recientes</span>
              </h3>
              <button
                type="button"
                onClick={() => setCurrentPanel('history')}
                className="text-xs font-bold text-red-400 hover:text-red-300"
              >
                Historial →
              </button>
            </div>

            {recentFeed.length === 0 ? (
              <div className="text-center py-8 text-xs text-slate-500">
                Sin marcas recientes registradas.
              </div>
            ) : (
              <div className="space-y-2">
                {recentFeed.map((item) => (
                  <div
                    key={item.id}
                    className="p-2.5 rounded-xl bg-slate-800/40 border border-slate-800 flex items-center justify-between gap-2"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span className={`text-[9px] font-black px-1.5 py-0.5 rounded uppercase shrink-0 ${
                        item.type === '1RM'
                          ? 'bg-red-500/15 text-red-400 border border-red-500/30'
                          : item.type === 'VBT'
                            ? 'bg-purple-500/15 text-purple-300 border border-purple-500/30'
                            : 'bg-amber-500/15 text-amber-300 border border-amber-500/30'
                      }`}>
                        {item.type}
                      </span>
                      <div className="min-w-0">
                        <p className="text-xs font-bold text-white truncate">{item.exercise}</p>
                        <p className="text-[10px] text-slate-400 truncate">
                          {item.athlete?.name || 'Atleta'} • {item.date.toLocaleDateString('es-ES', { day: '2-digit', month: 'short' })}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      <span className="text-xs font-black font-mono text-white">{item.valueStr}</span>
                      <button
                        type="button"
                        onClick={() => setSharePRData({
                          athlete: item.athlete,
                          athleteName: item.athlete?.name || 'Atleta',
                          exercise: item.exercise,
                          value: item.valueNum,
                          unit: item.unit,
                          date: item.date
                        })}
                        className="p-1 text-slate-400 hover:text-amber-400 transition-colors"
                        title="Compartir marca"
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
      </section>

      {/* Modales integrados sin salir del Dashboard */}
      <AthleteProfileModal
        athlete={profileAthlete}
        isOpen={!!profileAthlete}
        onClose={() => setProfileAthlete(null)}
        onGoToHistory={() => setCurrentPanel('history')}
      />

      <AthleteReportModal
        athlete={reportAthlete}
        isOpen={!!reportAthlete}
        onClose={() => setReportAthlete(null)}
      />

      <GroupReportModal
        group={reportGroup}
        isOpen={!!reportGroup}
        onClose={() => setReportGroup(null)}
      />

      <PRShareCardModal
        isOpen={!!sharePRData}
        onClose={() => setSharePRData(null)}
        prData={sharePRData}
      />

      <WellnessAthletePicker
        isOpen={isWellnessPickerOpen}
        onClose={() => setIsWellnessPickerOpen(false)}
        athletes={filteredAthletes}
        scopeLabel={selectedGroupFilter === 'all' ? 'Todos los atletas' : `Cuadrilla: ${activeGroup?.name || ''}`}
        onPick={(ath) => {
          setIsWellnessPickerOpen(false);
          setWellnessAthlete(ath);
        }}
      />

      <WellnessClinicalModal
        athlete={wellnessAthlete}
        isOpen={!!wellnessAthlete}
        onClose={() => setWellnessAthlete(null)}
      />

      <YearEndSummaryModal
        isOpen={isYearEndModalOpen}
        onClose={() => setIsYearEndModalOpen(false)}
        athletes={accessibleAthletes}
        groups={accessibleGroups}
        getAthleteGroups={getAthleteGroups}
        defaultAthleteId={linkedAthlete?.id || accessibleAthletes[0]?.id}
        gymName={activeGymName}
        rmRecords={rmRecords}
        powerRecords={powerRecords}
        sessions={sessions}
        wellnessLogs={wellnessLogs}
        canPickAnyAthlete={isSuperAdmin || canInviteInActiveGym}
      />
    </div>
  );
};
