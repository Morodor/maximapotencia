// src/components/analysis/AnalysisView.jsx
import React, { useState, useMemo, useEffect } from 'react';
import { useApp } from '../../context/AppContext';
import { parseLocalDate } from '../../utils/dateUtils';
import { 
  BarChart2, 
  Activity, 
  TrendingUp, 
  Users, 
  Zap, 
  Target, 
  Award, 
  Sliders, 
  HelpCircle,
  ArrowUpRight,
  Info,
  ChevronDown,
  ChevronUp,
  Brain,
  CheckCircle2,
  AlertTriangle,
  Sparkles,
  Flame,
  Calculator,
  Plus,
  X,
  Dumbbell,
  Camera
} from 'lucide-react';
import { VbtTrajectoryModal } from '../power/VbtTrajectoryModal';
import { VBTChart } from '../charts/VBTChart';
import { AthleteProfileSummary } from './AthleteProfileSummary';
import { ProgressLineChart, PROGRESS_SERIES_COLORS } from '../charts/ProgressLineChart';
import { TeamLeaderboardChart } from '../charts/TeamLeaderboardChart';
import { LoadWellnessMDChart } from '../charts/LoadWellnessMDChart';
import { 
  calculateVBTRegression, 
  getMVTForExercise, 
  getVelocityZone, 
  VELOCITY_ZONES,
  isSameExercise,
  calculateSayersPeakPower,
  calculateHarmanPeakPower,
  calculateElasticityIndex,
  calculateSubmaximal1RM,
  generateScientificDiagnostic
} from '../../utils/vbtAnalysis';
import { computeAthletePerformance } from '../../utils/athleteMetrics';
import { computeUnilateralAsymmetries, computeForceJumpTransferProfile } from '../../utils/sportsScienceEngine';
import { getExerciseVbtModel } from '../../utils/videoVbtEngine';
import { ProFeatureGate } from '../common/ProFeatureGate';
import { ExerciseSearchSelect } from '../common/ExerciseSearchSelect';

// Zonas científicas de Velocidad Pico (VP) para Derivados del Levantamiento Olímpico (DLP)
const DLP_PEAK_VELOCITY_ZONES = [
  { name: 'Fuerza Máxima / 1RM', min: 0.00, max: 1.70, color: '#ef4444', desc: '> 90% 1RM • Umbral 1RM en recepción' },
  { name: 'Fuerza-Potencia', min: 1.70, max: 2.00, color: '#f97316', desc: '80% - 90% 1RM • Cargas altas competitivas DLP' },
  { name: 'Potencia Máxima', min: 2.00, max: 2.35, color: '#eab308', desc: '70% - 80% 1RM • Pico de producción de potencia' },
  { name: 'Velocidad-Fuerza', min: 2.35, max: 2.75, color: '#3b82f6', desc: '55% - 70% 1RM • Alta aceleración y técnica explosiva' },
  { name: 'Velocidad / Balístico', min: 2.75, max: 4.00, color: '#10b981', desc: '< 55% 1RM • Máxima tasa de desarrollo de fuerza (RFD)' }
];

const getZoneFromTable = (vel, zones) => {
  const v = parseFloat(vel);
  if (Number.isNaN(v) || v <= 0) return null;
  return zones.find(z => v >= z.min && v < z.max) || zones[zones.length - 1];
};

export const AnalysisView = () => {
  const { athletes, groups, getAthleteGroups, rmRecords, powerRecords, wellnessLogs = [], sessions = [], exercises, isFreeSoloPlan } = useApp();

  const [selectedProfile, setSelectedProfile] = useState('resumen-atleta'); // 'resumen-atleta' | 'carga-velocidad' | 'salto-potencia' | 'progreso-historico' | 'carga-wellness-md' | 'comparacion-records'
  const [selectedAthleteId, setSelectedAthleteId] = useState(athletes[0]?.id || '');
  const [selectedExercise, setSelectedExercise] = useState('Sentadilla (Squat)');
  const [customMVT, setCustomMVT] = useState('');
  const [targetVelocity, setTargetVelocity] = useState('0.80');
  const [vbtMetricOverride, setVbtMetricOverride] = useState('auto'); // 'auto' | 'vp' | 'vmp'
  const [leaderboardGroupFilter, setLeaderboardGroupFilter] = useState('all');
  const [showFormulas, setShowFormulas] = useState(false);
  const [trajectoryModalRecord, setTrajectoryModalRecord] = useState(null);

  // Modo de comparación en Progresión 1RM ('single' | 'exercises' | 'athletes')
  const [rmCompareMode, setRmCompareMode] = useState('single');
  const [compareExercises, setCompareExercises] = useState([
    'Sentadilla (Squat)',
    'Sentadilla Anterior (Front Squat)'
  ]);

  const activeAthleteForScience = useMemo(
    () => athletes.find(a => a.id === selectedAthleteId) || athletes[0] || null,
    [athletes, selectedAthleteId]
  );

  const sciencePerf = useMemo(
    () => (activeAthleteForScience ? computeAthletePerformance(activeAthleteForScience, rmRecords, powerRecords) : null),
    [activeAthleteForScience, rmRecords, powerRecords]
  );

  const transferProfile = useMemo(
    () => (sciencePerf ? computeForceJumpTransferProfile(sciencePerf, activeAthleteForScience) : null),
    [sciencePerf, activeAthleteForScience]
  );

  const unilateralAsymmetries = useMemo(
    () => (activeAthleteForScience ? computeUnilateralAsymmetries(activeAthleteForScience.id, powerRecords) : { items: [], hasData: false }),
    [activeAthleteForScience, powerRecords]
  );
  const [compareExerciseToAdd, setCompareExerciseToAdd] = useState('');
  const [compareAthleteIds, setCompareAthleteIds] = useState(() => athletes.slice(0, 2).map(a => a.id));

  useEffect(() => {
    if (athletes.length > 0 && compareAthleteIds.length === 0) {
      setCompareAthleteIds(athletes.slice(0, Math.min(2, athletes.length)).map(a => a.id));
    }
  }, [athletes, compareAthleteIds.length]);

  // Lista de todos los ejercicios únicos (incluye ejercicios personalizados presentes en historiales)
  const allExercises = useMemo(() => {
    const baseList = Object.values(exercises).flat().map(e => e.name);
    const extraFromRecords = [];
    [...(rmRecords || []), ...(powerRecords || [])].forEach(rec => {
      const name = (rec?.exercise || '').trim();
      if (!name) return;
      const alreadyCovered = [...baseList, ...extraFromRecords].some(existing => isSameExercise(existing, name));
      if (!alreadyCovered) extraFromRecords.push(name);
    });
    return Array.from(new Set([...baseList, ...extraFromRecords])).sort();
  }, [exercises, rmRecords, powerRecords]);

  const selectedAthlete = athletes.find(a => a.id === selectedAthleteId);
  const athleteWeight = selectedAthlete?.weight || 75;

  // Modelo VBT científico (DLP -> Velocidad Pico VP; Ley de Hill -> Velocidad Media VMP)
  const selectedVbtModel = useMemo(() => getExerciseVbtModel(selectedExercise), [selectedExercise]);
  const activeVbtMetric = vbtMetricOverride === 'auto'
    ? (selectedVbtModel.usesPeak ? 'vp' : 'vmp')
    : vbtMetricOverride;
  const isUsingPeakVelocity = activeVbtMetric === 'vp';
  const activeVelocityZones = isUsingPeakVelocity ? DLP_PEAK_VELOCITY_ZONES : VELOCITY_ZONES;

  // Ajustar velocidad objetivo inicial del simulador al cambiar entre VP (DLP) y VMP (Hill)
  useEffect(() => {
    const cur = parseFloat(targetVelocity);
    if (isUsingPeakVelocity && (!cur || cur < 1.4)) {
      setTargetVelocity('2.15');
    } else if (!isUsingPeakVelocity && (!cur || cur > 1.6)) {
      setTargetVelocity('0.80');
    }
  }, [isUsingPeakVelocity]);

  // MVT científico recomendado o personalizado por el usuario (usa VP para DLP y VMP para Hill)
  const effectiveMVT = useMemo(() => {
    const custom = parseFloat(customMVT);
    if (!isNaN(custom) && custom > 0) return custom;
    return isUsingPeakVelocity ? selectedVbtModel.mvt : getMVTForExercise(selectedExercise);
  }, [selectedExercise, customMVT, selectedVbtModel, isUsingPeakVelocity]);

  // Ejercicios con mediciones reales de Potencia/Velocidad (VBT) para el atleta seleccionado (incluye registros aunque tengan carga 0)
  const athleteVbtExercises = useMemo(() => {
    const map = new Map();
    (powerRecords || []).forEach(p => {
      if (selectedAthleteId && p.userId !== selectedAthleteId) return;
      const exName = String(p.exercise || '').trim();
      if (!exName) return;
      const hasVel = Number(p.peakVelocity || p.meanVelocity || p.velocity) > 0;
      if (!hasVel) return;
      let matchedKey = null;
      for (const [k, item] of map.entries()) {
        if (isSameExercise(item.name, exName)) {
          matchedKey = k;
          break;
        }
      }
      if (!matchedKey) {
        matchedKey = exName.toLowerCase();
        map.set(matchedKey, { name: exName, count: 0 });
      }
      map.get(matchedKey).count += 1;
    });
    return Array.from(map.values()).sort((a, b) => b.count - a.count || a.name.localeCompare(b.name, 'es'));
  }, [powerRecords, selectedAthleteId]);

  // Lista completa de mediciones de velocidad de barra del atleta (para tabla visible incluso con 1 sola medición)
  const athleteAllVelocityRecords = useMemo(() => {
    return (powerRecords || [])
      .filter(p => {
        const matchUser = !selectedAthleteId || p.userId === selectedAthleteId;
        const hasVel = Number(p.peakVelocity || p.meanVelocity || p.velocity) > 0;
        return matchUser && hasVel;
      })
      .map(p => {
        const m = getExerciseVbtModel(p.exercise);
        const vp = Number(p.peakVelocity) || (m.usesPeak ? Number(p.velocity) || 0 : 0);
        const vmp = Number(p.meanVelocity) || (!m.usesPeak ? Number(p.velocity) || 0 : 0);
        const primaryVel = m.usesPeak ? (vp || vmp) : (vmp || vp);
        return {
          ...p,
          isDlp: m.usesPeak,
          vp,
          vmp,
          primaryVel,
          loadNum: parseFloat(p.load || p.weight) || 0
        };
      })
      .sort((a, b) => parseLocalDate(b.date) - parseLocalDate(a.date));
  }, [powerRecords, selectedAthleteId]);

  // Ejercicios con registros reales de RM (del atleta seleccionado o de todo el equipo en comparaciones grupales)
  const useTeamScopeForRm = !selectedAthleteId || selectedProfile === 'comparacion-records' || (selectedProfile === 'progreso-historico' && rmCompareMode === 'athletes');
  const recordedRmExercises = useMemo(() => {
    const map = new Map();
    (rmRecords || []).forEach(r => {
      if (!useTeamScopeForRm && r.userId !== selectedAthleteId) return;
      const exName = String(r.exercise || '').trim();
      if (!exName) return;
      let matchedKey = null;
      for (const [k, item] of map.entries()) {
        if (isSameExercise(item.name, exName)) {
          matchedKey = k;
          break;
        }
      }
      if (!matchedKey) {
        matchedKey = exName.toLowerCase();
        map.set(matchedKey, { name: exName, count: 0 });
      }
      map.get(matchedKey).count += 1;
    });
    return Array.from(map.values()).sort((a, b) => b.count - a.count || a.name.localeCompare(b.name, 'es'));
  }, [rmRecords, selectedAthleteId, useTeamScopeForRm]);

  // Lista de ejercicios disponibles según la pestaña activa (solo con registros reales)
  const extraRmExercisesForVbt = useMemo(() => {
    return recordedRmExercises.filter(
      rmEx => !athleteVbtExercises.some(vbtEx => isSameExercise(vbtEx.name, rmEx.name))
    );
  }, [recordedRmExercises, athleteVbtExercises]);

  const selectableExercises = useMemo(() => {
    if (selectedProfile === 'carga-velocidad') {
      return [...athleteVbtExercises, ...extraRmExercisesForVbt];
    }
    return recordedRmExercises;
  }, [selectedProfile, athleteVbtExercises, extraRmExercisesForVbt, recordedRmExercises]);

  // Mantener selectedExercise sincronizado con un ejercicio que realmente tenga registros
  useEffect(() => {
    if (selectedProfile === 'salto-potencia' || selectableExercises.length === 0) return;
    const exists = selectableExercises.some(e => isSameExercise(e.name, selectedExercise));
    if (!exists) {
      setSelectedExercise(selectableExercises[0].name);
      setCustomMVT('');
    }
  }, [selectedProfile, selectedAthleteId, selectableExercises]);

  // Sincronizar compareExercises con ejercicios que tengan RM reales del atleta
  useEffect(() => {
    if (recordedRmExercises.length === 0) return;
    setCompareExercises(prev => {
      const valid = prev.filter(ex => recordedRmExercises.some(r => isSameExercise(r.name, ex)));
      if (valid.length >= 1) return valid;
      return recordedRmExercises.slice(0, Math.min(2, recordedRmExercises.length)).map(r => r.name);
    });
  }, [recordedRmExercises]);

  // Historial del ejercicio seleccionado para el atleta (con coincidencia estricta y fecha local)
  const athleteHistory = useMemo(() => {
    return rmRecords
      .filter(r => (!selectedAthleteId || r.userId === selectedAthleteId) && isSameExercise(r.exercise, selectedExercise))
      .sort((a, b) => parseLocalDate(a.date) - parseLocalDate(b.date));
  }, [rmRecords, selectedAthleteId, selectedExercise]);

  // Series comparativas para 2+ ejercicios en el mismo atleta
  const multiExerciseSeries = useMemo(() => {
    return compareExercises.map((exName, idx) => {
      const recs = rmRecords
        .filter(r => (!selectedAthleteId || r.userId === selectedAthleteId) && isSameExercise(r.exercise, exName))
        .sort((a, b) => parseLocalDate(a.date) - parseLocalDate(b.date));
      const maxWeight = recs.length > 0 ? Math.max(...recs.map(r => Number(r.weight) || 0)) : 0;
      const firstWeight = recs.length > 0 ? (Number(recs[0].weight) || 0) : 0;
      const latestWeight = recs.length > 0 ? (Number(recs[recs.length - 1].weight) || 0) : 0;
      return {
        id: exName,
        label: exName,
        color: PROGRESS_SERIES_COLORS[idx % PROGRESS_SERIES_COLORS.length],
        records: recs,
        maxWeight,
        firstWeight,
        latestWeight,
        gain: recs.length > 0 ? (maxWeight - firstWeight) : 0
      };
    });
  }, [compareExercises, rmRecords, selectedAthleteId]);

  // Series comparativas para 2+ atletas en el mismo ejercicio
  const multiAthleteSeries = useMemo(() => {
    return compareAthleteIds
      .map((athId, idx) => {
        const ath = athletes.find(a => a.id === athId);
        if (!ath) return null;
        const recs = rmRecords
          .filter(r => r.userId === athId && isSameExercise(r.exercise, selectedExercise))
          .sort((a, b) => parseLocalDate(a.date) - parseLocalDate(b.date));
        const maxWeight = recs.length > 0 ? Math.max(...recs.map(r => Number(r.weight) || 0)) : 0;
        const firstWeight = recs.length > 0 ? (Number(recs[0].weight) || 0) : 0;
        const latestWeight = recs.length > 0 ? (Number(recs[recs.length - 1].weight) || 0) : 0;
        return {
          id: ath.id,
          label: ath.name,
          color: PROGRESS_SERIES_COLORS[idx % PROGRESS_SERIES_COLORS.length],
          records: recs,
          maxWeight,
          firstWeight,
          latestWeight,
          gain: recs.length > 0 ? (maxWeight - firstWeight) : 0,
          bw: parseFloat(ath.weight) || 0
        };
      })
      .filter(Boolean);
  }, [compareAthleteIds, athletes, rmRecords, selectedExercise]);

  // 1RM Real histórico registrado
  const real1RM = useMemo(() => {
    if (athleteHistory.length === 0) return null;
    return Math.max(...athleteHistory.map(h => h.weight || 0));
  }, [athleteHistory]);

  // Puntos VBT medidos para el atleta y ejercicio según métrica activa (VP o VMP)
  const vbtPoints = useMemo(() => {
    return powerRecords
      .filter(p => {
        const matchUser = !selectedAthleteId || p.userId === selectedAthleteId;
        const matchExercise = !selectedExercise || isSameExercise(p.exercise, selectedExercise);
        const velVal = isUsingPeakVelocity ? (p.peakVelocity || p.velocity) : (p.meanVelocity || p.velocity);
        const hasLoadVel = (p.load || p.weight) && velVal;
        return matchUser && matchExercise && hasLoadVel;
      })
      .map(p => ({
        id: p.id,
        load: parseFloat(p.load || p.weight),
        velocity: parseFloat(isUsingPeakVelocity ? (p.peakVelocity || p.velocity) : (p.meanVelocity || p.velocity)),
        date: p.date,
        rawRecord: p
      }))
      .sort((a, b) => a.load - b.load);
  }, [powerRecords, selectedAthleteId, selectedExercise, isUsingPeakVelocity]);

  // Cálculo de Regresión Lineal VBT
  const regression = useMemo(() => {
    return calculateVBTRegression(vbtPoints, effectiveMVT);
  }, [vbtPoints, effectiveMVT]);

  // Diagnóstico Científico Automatizado (AI Coach)
  const diagnostic = useMemo(() => {
    return generateScientificDiagnostic({
      regression,
      real1RM,
      athlete: selectedAthlete,
      exerciseName: selectedExercise
    });
  }, [regression, real1RM, selectedAthlete, selectedExercise]);

  // Carga recomendada para una velocidad objetivo (Simulador VBT)
  const simulatedLoad = useMemo(() => {
    if (!regression.valid || regression.slope >= 0) return null;
    const targetV = parseFloat(targetVelocity);
    if (isNaN(targetV) || targetV <= 0) return null;
    // V = slope * L + intercept  =>  L = (V - intercept) / slope
    const load = (targetV - regression.intercept) / regression.slope;
    return load > 0 ? Math.round(load * 10) / 10 : null;
  }, [regression, targetVelocity]);

  // ---------------- DATOS DE SALTOS Y POTENCIA ----------------
  const jumpRecords = useMemo(() => {
    return powerRecords
      .filter(p => {
        const matchUser = !selectedAthleteId || p.userId === selectedAthleteId;
        if (!matchUser) return false;
        const hasStructuredJump =
          p.recordType === 'jump' ||
          Number(p.cmjCm) > 0 ||
          Number(p.sjCm) > 0 ||
          Number(p.abalakovCm) > 0 ||
          Number(p.dropJumpHeightCm) > 0;
        if (hasStructuredJump) return true;
        const ex = (p.exercise || '').toLowerCase();
        const isJump = ex.includes('salto') ||
                       ex.includes('cmj') ||
                       /\bsj\b/.test(ex) ||
                       ex.includes('squat jump') ||
                       ex.includes('abalakov') ||
                       ex.includes('drop jump') ||
                       ex.includes('box jump');
        return isJump && (p.distance || p.load || p.velocity);
      })
      .sort((a, b) => parseLocalDate(b.date) - parseLocalDate(a.date));
  }, [powerRecords, selectedAthleteId]);

  const bestCMJ = useMemo(() => {
    return jumpRecords.reduce((max, j) => {
      if (Number(j.cmjCm) > 0) return Math.max(max, Number(j.cmjCm));
      const ex = (j.exercise || '').toLowerCase();
      if (ex.includes('horizontal') || ex.includes('cajón') || ex.includes('cajon') || ex.includes('box') || ex.includes('drop') || ex.includes('abalakov') || /\bsj\b/.test(ex) || ex.includes('squat jump')) {
        return max;
      }
      if (ex.includes('cmj') || ex.includes('contramovimiento')) {
        return Math.max(max, Number(j.distance) || 0);
      }
      return max;
    }, 0);
  }, [jumpRecords]);

  const bestSJ = useMemo(() => {
    return jumpRecords.reduce((max, j) => {
      if (Number(j.sjCm) > 0) return Math.max(max, Number(j.sjCm));
      const ex = (j.exercise || '').toLowerCase();
      if (ex.includes('cmj') || ex.includes('horizontal') || ex.includes('box') || ex.includes('cajon') || ex.includes('cajón')) {
        return max;
      }
      if (/\bsj\b/.test(ex) || ex.includes('squat jump')) {
        return Math.max(max, Number(j.distance) || 0);
      }
      return max;
    }, 0);
  }, [jumpRecords]);

  const sayersPower = useMemo(() => calculateSayersPeakPower(bestCMJ, athleteWeight), [bestCMJ, athleteWeight]);
  const harmanPower = useMemo(() => calculateHarmanPeakPower(bestCMJ, athleteWeight), [bestCMJ, athleteWeight]);
  const relSayersPower = athleteWeight > 0 && sayersPower > 0 ? (sayersPower / athleteWeight).toFixed(1) : '-';
  const elasticityIndex = useMemo(() => calculateElasticityIndex(bestCMJ, bestSJ), [bestCMJ, bestSJ]);

  if (isFreeSoloPlan) {
    return (
      <ProFeatureGate
        title="Centro de Análisis Avanzado 8D & Perfil F-V"
        description="El análisis biomecánico completo, comparativas multi-ejercicio, perfil de transferencia Fuerza-Salto y detector de asimetrías unilaterales están disponibles para atletas vinculados a un club."
        features={[
          'Perfil Carga-Velocidad (VBT) y zonas de potencia',
          'Diagnóstico de Transferencia Fuerza a Salto (Ley de Hill)',
          'Detector Automático de Asimetrías Unilaterales (Izq vs Der)',
          'Comparador histórico de progresión 1RM y Rankings'
        ]}
      />
    );
  }

  return (
    <div className="space-y-6 animate-in fade-in duration-150">
      <div className="bg-slate-900 border border-slate-800 rounded-3xl p-6 lg:p-8 space-y-6 shadow-xl">
        
        {/* Cabecera del Centro de Análisis */}
        <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 pb-6 border-b border-slate-800">
          <div>
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-2xl bg-gradient-to-br from-red-600 to-amber-600 flex items-center justify-center text-white shadow-lg shadow-red-950/40">
                <BarChart2 className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-xl font-bold text-white tracking-tight">Centro de Análisis y VBT Científico</h3>
                <p className="text-xs text-slate-400">
                  Modelos de regresión lineal, estimación de 1RM sin fatiga y biomecánica neuromuscular.
                </p>
              </div>
            </div>
          </div>

          {/* Selector de Pestaña Principal (6 pestañas simétricas 2×3 / 3×2) */}
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5 p-1.5 bg-slate-950 rounded-2xl border border-slate-800 w-full xl:w-auto xl:min-w-[560px]">
            {[
              { id: 'resumen-atleta', name: 'Resumen del Atleta', icon: Award },
              { id: 'carga-velocidad', name: 'Velocidad Barra (VBT)', icon: Activity },
              { id: 'salto-potencia', name: 'Saltos & Pliometría', icon: Zap },
              { id: 'progreso-historico', name: 'Progresión 1RM', icon: TrendingUp },
              { id: 'carga-wellness-md', name: 'Carga · Wellness · MD', icon: Flame },
              { id: 'comparacion-records', name: 'Ranking de Equipo', icon: Users },
            ].map(tab => {
              const Icon = tab.icon;
              const isActive = selectedProfile === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setSelectedProfile(tab.id)}
                  className={`w-full flex items-center justify-center gap-2 px-3 py-2.5 rounded-xl text-xs font-bold transition-all ${
                    isActive
                      ? 'bg-red-600 text-white shadow-md'
                      : 'text-slate-400 hover:text-white hover:bg-slate-800/60'
                  }`}
                >
                  <Icon className="w-4 h-4 shrink-0" />
                  <span className="truncate">{tab.name}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Barra de Filtros Simplificada y Contextual */}
        {(() => {
          const showAthleteSelect = selectedProfile !== 'comparacion-records' && !(selectedProfile === 'progreso-historico' && rmCompareMode === 'athletes');
          const showExerciseSelect = selectedProfile !== 'resumen-atleta' && selectedProfile !== 'salto-potencia' && !(selectedProfile === 'progreso-historico' && rmCompareMode === 'exercises');
          const showMvtInput = selectedProfile === 'carga-velocidad';
          const colCount = [showAthleteSelect, showExerciseSelect, showMvtInput].filter(Boolean).length;

          return (
            <div className={`grid grid-cols-1 ${colCount === 2 ? 'sm:grid-cols-2' : colCount >= 3 ? 'sm:grid-cols-2 lg:grid-cols-3' : ''} gap-3 p-3.5 bg-slate-950/60 rounded-2xl border border-slate-800/80`}>
              {showAthleteSelect && (
                <div>
                  <label className="block text-[11px] font-bold text-slate-400 mb-1 uppercase tracking-wider">
                    Atleta
                  </label>
                  <select
                    value={selectedAthleteId}
                    onChange={e => setSelectedAthleteId(e.target.value)}
                    className="w-full bg-slate-800 border border-slate-700 rounded-xl px-3.5 py-2 text-white text-xs font-semibold focus:outline-none focus:ring-2 focus:ring-red-500"
                  >
                    <option value="">Todos los Atletas (Equipo)</option>
                    {athletes.map(a => (
                      <option key={a.id} value={a.id}>{a.name}</option>
                    ))}
                  </select>
                </div>
              )}

              {showExerciseSelect && (
                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="block text-[11px] font-bold text-slate-400 uppercase tracking-wider">
                      {selectedProfile === 'carga-velocidad' ? 'Ejercicio (VBT / 1RM)' : 'Ejercicio con 1RM'}
                    </label>
                    <span className="text-[10px] text-slate-500 font-mono">
                      {selectableExercises.length} con datos
                    </span>
                  </div>
                  {selectableExercises.length > 0 ? (
                    <select
                      value={selectableExercises.find(e => isSameExercise(e.name, selectedExercise))?.name || selectableExercises[0].name}
                      onChange={(e) => {
                        setSelectedExercise(e.target.value);
                        setCustomMVT('');
                      }}
                      className="w-full bg-slate-800 border border-slate-700 rounded-xl px-3.5 py-2 text-white text-xs font-semibold focus:outline-none focus:ring-2 focus:ring-red-500"
                    >
                      {selectedProfile === 'carga-velocidad' ? (
                        <>
                          {athleteVbtExercises.length > 0 && (
                            <optgroup label="Con datos de Velocidad (VBT)">
                              {athleteVbtExercises.map(ex => (
                                <option key={`vbt_${ex.name}`} value={ex.name}>
                                  {ex.name} ({ex.count} VBT)
                                </option>
                              ))}
                            </optgroup>
                          )}
                          {extraRmExercisesForVbt.length > 0 && (
                            <optgroup label="Otros ejercicios con 1RM registrado">
                              {extraRmExercisesForVbt.map(ex => (
                                <option key={`rm_${ex.name}`} value={ex.name}>
                                  {ex.name} ({ex.count} RM)
                                </option>
                              ))}
                            </optgroup>
                          )}
                        </>
                      ) : (
                        selectableExercises.map(ex => (
                          <option key={ex.name} value={ex.name}>
                            {ex.name} ({ex.count})
                          </option>
                        ))
                      )}
                    </select>
                  ) : (
                    <div className="w-full bg-slate-900/80 border border-slate-800 rounded-xl px-3.5 py-2 text-slate-500 text-xs italic">
                      Sin registros de {selectedProfile === 'carga-velocidad' ? 'velocidad ni 1RM' : '1RM'} todavía
                    </div>
                  )}
                </div>
              )}

              {showMvtInput && (
                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="block text-[11px] font-bold text-slate-400 uppercase tracking-wider">
                      Umbral 1RM ({selectedVbtModel.usesPeak ? 'VP' : 'MVT'})
                    </label>
                    <span className="text-[10px] text-slate-500 font-mono">
                      Ref: {selectedVbtModel.usesPeak ? selectedVbtModel.mvt : getMVTForExercise(selectedExercise)} m/s
                    </span>
                  </div>
                  <input
                    type="number"
                    step="0.01"
                    min="0.10"
                    max="2.50"
                    placeholder={`${selectedVbtModel.usesPeak ? selectedVbtModel.mvt : getMVTForExercise(selectedExercise)} m/s`}
                    value={customMVT}
                    onChange={e => setCustomMVT(e.target.value)}
                    className="w-full bg-slate-800 border border-slate-700 rounded-xl px-3.5 py-2 text-white text-xs font-mono font-bold focus:outline-none focus:ring-2 focus:ring-red-500"
                  />
                </div>
              )}
            </div>
          );
        })()}

        {/* ---------------- PESTAÑA 0: RESUMEN DEL ATLETA / EQUIPO (RADAR 8D, SEMÁFORO F-V, RATIOS, FICHA PNG) ---------------- */}
        {selectedProfile === 'resumen-atleta' && (
          <AthleteProfileSummary
            athlete={selectedAthlete || null}
            athletes={athletes}
            rmRecords={rmRecords}
            powerRecords={powerRecords}
            wellnessLogs={wellnessLogs}
            sessions={sessions}
          />
        )}

        {/* ---------------- PESTAÑA 1: VBT CIENTÍFICO ---------------- */}
        {selectedProfile === 'carga-velocidad' && (
          <div className="space-y-6">
            
            {/* KPI Cards VBT */}
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
              {/* 1RM Estimado por Velocidad */}
              <div className="bg-slate-800/80 p-4 rounded-2xl border border-slate-700/70 shadow-sm relative overflow-hidden">
                <div className="flex items-center justify-between mb-2">
                  <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">1RM Estimado (VBT)</span>
                  <Zap className="w-4 h-4 text-emerald-400" />
                </div>
                <div className="text-2xl lg:text-3xl font-black font-mono text-emerald-400">
                  {regression.valid && regression.estimated1RM ? `${regression.estimated1RM} kg` : '--'}
                </div>
                <div className="mt-2 text-[11px] text-slate-400">
                  {real1RM && regression.estimated1RM ? (
                    <span className={regression.estimated1RM >= real1RM ? 'text-emerald-400 font-semibold' : 'text-amber-400 font-semibold'}>
                      {regression.estimated1RM >= real1RM ? '▲ +' : '▼ '}
                      {(regression.estimated1RM - real1RM).toFixed(1)} kg vs. 1RM registrado ({real1RM} kg)
                    </span>
                  ) : (
                    <span>A velocidad MVT ({effectiveMVT} m/s)</span>
                  )}
                </div>
              </div>

              {/* Ajuste R² (Bondad de Ajuste) */}
              <div className="bg-slate-800/80 p-4 rounded-2xl border border-slate-700/70 shadow-sm">
                <div className="flex items-center justify-between mb-2">
                  <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">Calidad Perfil (R²)</span>
                  <Award className="w-4 h-4 text-sky-400" />
                </div>
                <div className="text-2xl lg:text-3xl font-black font-mono text-white flex items-baseline gap-1.5">
                  <span>{regression.valid ? `${regression.r2Percentage}%` : '--'}</span>
                  {regression.valid && (
                    <span className="text-xs text-slate-400 font-normal">({regression.r2})</span>
                  )}
                </div>
                <p className="mt-2 text-[11px] font-medium text-slate-400 truncate">
                  {regression.valid ? regression.quality : 'Requiere al menos 2 cargas'}
                </p>
              </div>

              {/* Pendiente de la Recta */}
              <div className="bg-slate-800/80 p-4 rounded-2xl border border-slate-700/70 shadow-sm">
                <div className="flex items-center justify-between mb-2">
                  <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">Pendiente (m)</span>
                  <TrendingUp className="w-4 h-4 text-red-400" />
                </div>
                <div className="text-2xl lg:text-3xl font-black font-mono text-white">
                  {regression.valid ? `${regression.slope}` : '--'}
                </div>
                <p className="mt-2 text-[11px] text-slate-400">Caída de velocidad por cada kg</p>
              </div>

              {/* Series Medidas */}
              <div className="bg-slate-800/80 p-4 rounded-2xl border border-slate-700/70 shadow-sm">
                <div className="flex items-center justify-between mb-2">
                  <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">Series VBT Validadas</span>
                  <Activity className="w-4 h-4 text-amber-400" />
                </div>
                <div className="text-2xl lg:text-3xl font-black font-mono text-white">
                  {vbtPoints.length}
                </div>
                <p className="mt-2 text-[11px] text-slate-400">Puntos en la curva actual</p>
              </div>
            </div>

            {/* Tabla completa de Mediciones de Velocidad de Barra (visible incluso con 1 registro) */}
            {athleteAllVelocityRecords.length > 0 && (
              <div className="bg-slate-950/70 border border-slate-800 rounded-2xl p-4 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h4 className="text-xs sm:text-sm font-black text-white flex items-center gap-2">
                    <Zap className="w-4 h-4 text-amber-400 shrink-0" />
                    <span>Registros de Velocidad de Barra ({athleteAllVelocityRecords.length})</span>
                  </h4>
                  <span className="text-[10px] text-slate-400">
                    DLP prioriza <strong className="text-amber-300">VP</strong> · Ley de Hill prioriza <strong className="text-sky-300">VMP</strong> · Toca un ejercicio para graficarlo
                  </span>
                </div>
                <div className="overflow-x-auto max-h-60 custom-scrollbar">
                  <table className="w-full text-xs text-left">
                    <thead>
                      <tr className="text-[10px] uppercase text-slate-400 border-b border-slate-800">
                        <th className="py-1.5 pr-2">Fecha</th>
                        <th className="py-1.5 px-2">Ejercicio</th>
                        <th className="py-1.5 px-2">Carga</th>
                        <th className="py-1.5 px-2 text-amber-300" title="Velocidad Pico (máxima instantánea)">VP (Pico)</th>
                        <th className="py-1.5 px-2 text-sky-300" title="Velocidad Media Propulsiva">VMP (Media)</th>
                        <th className="py-1.5 px-2" title="Range of Movement (recorrido vertical de la barra en cm)">ROM (Recorrido)</th>
                        <th className="py-1.5 px-2">%1RM</th>
                        <th className="py-1.5 pl-2 text-right">Detalle</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-800/70">
                      {athleteAllVelocityRecords.slice(0, 20).map(rec => {
                        const isCurEx = isSameExercise(rec.exercise, selectedExercise);
                        const hasPhotos = Array.isArray(rec.trajectorySnapshots) && rec.trajectorySnapshots.length > 0;
                        return (
                          <tr
                            key={rec.id}
                            onClick={() => {
                              setSelectedExercise(rec.exercise);
                              setCustomMVT('');
                            }}
                            className={`cursor-pointer transition-colors ${
                              isCurEx ? 'bg-amber-500/10 text-white' : 'text-slate-300 hover:bg-slate-800/50'
                            }`}
                          >
                            <td className="py-1.5 pr-2 font-mono text-[11px] text-slate-400 whitespace-nowrap">
                              {parseLocalDate(rec.date).toLocaleDateString('es-ES', { day: '2-digit', month: '2-digit' })}
                            </td>
                            <td className="py-1.5 px-2 font-bold truncate max-w-[190px]" title={rec.exercise}>
                              {rec.exercise}
                            </td>
                            <td className="py-1.5 px-2 font-mono whitespace-nowrap">
                              {rec.loadNum > 0 ? `${rec.loadNum} kg` : '--'}
                            </td>
                            <td className={`py-1.5 px-2 font-mono whitespace-nowrap ${rec.isDlp ? 'font-black text-amber-400' : 'text-slate-400'}`}>
                              {rec.vp > 0 ? `${rec.vp} m/s` : '--'}
                            </td>
                            <td className={`py-1.5 px-2 font-mono whitespace-nowrap ${!rec.isDlp ? 'font-black text-sky-400' : 'text-slate-400'}`}>
                              {rec.vmp > 0 ? `${rec.vmp} m/s` : '--'}
                            </td>
                            <td className="py-1.5 px-2 font-mono text-slate-300 whitespace-nowrap">
                              {rec.romCm ? `${rec.romCm} cm` : '--'}
                            </td>
                            <td className="py-1.5 px-2 font-mono text-purple-300 whitespace-nowrap">
                              {rec.estimated1RMPct ? `${rec.estimated1RMPct}%` : '--'}
                            </td>
                            <td className="py-1.5 pl-2 text-right whitespace-nowrap">
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  setTrajectoryModalRecord(rec);
                                }}
                                className={`inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[10px] font-bold border transition-colors ${
                                  hasPhotos
                                    ? 'bg-sky-600/20 hover:bg-sky-600/35 border-sky-500/40 text-sky-300'
                                    : 'bg-slate-800 hover:bg-slate-700 border-slate-700 text-slate-200'
                                }`}
                                title="Ver explicación detallada de VP, VMP, ROM, %1RM y trayectoria"
                              >
                                {hasPhotos ? <Camera className="w-3 h-3" /> : <Info className="w-3 h-3 text-sky-400" />}
                                <span>{hasPhotos ? 'Detalle · 3 fotos' : 'Ver detalle'}</span>
                              </button>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            {/* 🧠 Tarjeta de Diagnóstico Científico & Recomendaciones (Coach Intelligence) */}
            <div className="bg-gradient-to-br from-slate-900 to-slate-950 border border-slate-800 rounded-3xl p-6 shadow-xl relative overflow-hidden">
              <div className="flex items-center justify-between gap-4 mb-4">
                <div className="flex items-center gap-2.5">
                  <div className="w-8 h-8 rounded-xl bg-red-500/10 border border-red-500/20 text-red-400 flex items-center justify-center font-bold">
                    <Brain className="w-4 h-4" />
                  </div>
                  <div>
                    <h4 className="text-sm font-bold text-white flex items-center gap-2">
                      <span>Diagnóstico Biomecánico & Prescripción Científica</span>
                      <span 
                        className="text-[10px] font-mono font-bold px-2 py-0.5 rounded-full border"
                        style={{ color: diagnostic.color, borderColor: `${diagnostic.color}40`, backgroundColor: `${diagnostic.color}15` }}
                      >
                        {diagnostic.headline}
                      </span>
                    </h4>
                    <p className="text-[11px] text-slate-400">
                      Evaluación heurística basada en la pendiente de la recta, R² y estado de fatiga diaria.
                    </p>
                  </div>
                </div>
              </div>

              {diagnostic.hasData ? (
                <div className="space-y-3.5 text-xs">
                  {/* Comentario de Pendiente */}
                  <div className="p-3.5 rounded-2xl bg-slate-900/80 border border-slate-800/80">
                    <span className="text-[11px] font-bold text-slate-300 block mb-1">
                      📊 Análisis del Perfil Fuerza-Velocidad:
                    </span>
                    <p className="text-slate-300 leading-relaxed">
                      {diagnostic.profileComment}
                    </p>
                  </div>

                  {/* Comentario de R² y Consistencia */}
                  <div className="p-3.5 rounded-2xl bg-slate-900/80 border border-slate-800/80">
                    <span className="text-[11px] font-bold text-slate-300 block mb-1">
                      🎯 Calidad Metrológica del Test:
                    </span>
                    <p className="text-slate-300 leading-relaxed">
                      {diagnostic.r2Comment}
                    </p>
                  </div>

                  {/* Estado de Preparación / Fatiga */}
                  {diagnostic.readinessComment && (
                    <div className="p-3.5 rounded-2xl bg-slate-900/80 border border-slate-800/80">
                      <span className="text-[11px] font-bold text-slate-300 block mb-1">
                        ⚡ Estado Diario de Recuperación / Fatiga:
                      </span>
                      <p className="text-slate-300 leading-relaxed">
                        {diagnostic.readinessComment}
                      </p>
                    </div>
                  )}

                  {/* Recomendaciones de Prescripción */}
                  {diagnostic.recommendations && diagnostic.recommendations.length > 0 && (
                    <div className="p-3.5 rounded-2xl bg-red-500/5 border border-red-500/20">
                      <span className="text-[11px] font-bold text-red-400 flex items-center gap-1.5 mb-2">
                        <Flame className="w-3.5 h-3.5" />
                        <span>Prescripción Recomendada para la Próxima Sesión:</span>
                      </span>
                      <ul className="space-y-1.5 list-disc list-inside text-slate-300">
                        {diagnostic.recommendations.map((rec, i) => (
                          <li key={i} className="leading-relaxed">{rec}</li>
                        ))}
                      </ul>
                    </div>
                  )}
                </div>
              ) : (
                <div className="p-4 rounded-2xl bg-slate-950/60 border border-dashed border-slate-800 text-center text-xs text-slate-500">
                  {diagnostic.summary}
                </div>
              )}
            </div>

            {/* Gráfico Interactivo VBT */}
            <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6">
              <div className="flex items-center justify-between mb-4">
                <div>
                  <h4 className="text-base font-bold text-white flex items-center gap-2">
                    <Activity className="w-4 h-4 text-red-500" />
                    <span>Curva Carga-Velocidad y Recta de Regresión Lineal</span>
                  </h4>
                  <p className="text-xs text-slate-400 mt-0.5">
                    {selectedAthlete ? selectedAthlete.name : 'Equipo'} • {selectedExercise}
                  </p>
                </div>
                {regression.valid && (
                  <span className="hidden sm:inline-block px-3 py-1 rounded-full bg-slate-800 border border-slate-700 text-xs font-mono font-semibold text-slate-300">
                    Ecuación: V = {regression.slope} · Carga + {regression.intercept}
                  </span>
                )}
              </div>

              <VBTChart regressionData={regression} exerciseName={selectedExercise} />
            </div>

            {/* 📐 Fórmulas Matemáticas y Fundamento Científico (Desplegable Didáctico) */}
            <div className="bg-slate-950/70 border border-slate-800 rounded-2xl overflow-hidden">
              <button
                onClick={() => setShowFormulas(!showFormulas)}
                className="w-full px-5 py-3.5 flex items-center justify-between text-left hover:bg-slate-900/60 transition-colors"
              >
                <div className="flex items-center gap-2 text-xs font-bold text-white uppercase tracking-wider">
                  <Calculator className="w-4 h-4 text-amber-400" />
                  <span>Fórmulas Matemáticas y Fundamento Científico Utilizado</span>
                </div>
                <div className="flex items-center gap-2 text-xs text-slate-400 font-semibold">
                  <span>{showFormulas ? 'Ocultar' : 'Ver Fórmulas y Cálculos'}</span>
                  {showFormulas ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
                </div>
              </button>

              {showFormulas && (
                <div className="p-5 border-t border-slate-800 space-y-4 text-xs text-slate-300 bg-slate-950/90">
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {/* Fórmula 1: Regresión Lineal */}
                    <div className="p-3.5 rounded-xl bg-slate-900 border border-slate-800 space-y-1.5">
                      <p className="font-bold text-white text-xs flex items-center gap-1.5">
                        <span className="w-2 h-2 rounded-full bg-sky-400"></span>
                        1. Modelo Lineal Carga-Velocidad (González-Badillo, 2010):
                      </p>
                      <div className="p-2.5 rounded-lg bg-black/40 font-mono text-sky-400 text-center font-bold text-sm">
                        V = m · L + c
                      </div>
                      <p className="text-[11px] text-slate-400 leading-relaxed">
                        Donde <strong>V</strong> es la velocidad media concéntrica (m/s), <strong>L</strong> es la carga (kg), <strong>m</strong> es la pendiente ({regression.slope || 'm'}) y <strong>c</strong> la velocidad a carga cero ({regression.intercept || 'c'} m/s).
                      </p>
                    </div>

                    {/* Fórmula 2: Estimación de 1RM */}
                    <div className="p-3.5 rounded-xl bg-slate-900 border border-slate-800 space-y-1.5">
                      <p className="font-bold text-white text-xs flex items-center gap-1.5">
                        <span className="w-2 h-2 rounded-full bg-emerald-400"></span>
                        2. Estimación de 1RM por Umbral Mínimo (MVT):
                      </p>
                      <div className="p-2.5 rounded-lg bg-black/40 font-mono text-emerald-400 text-center font-bold text-sm">
                        1RM = (MVT - c) / m
                      </div>
                      <p className="text-[11px] text-slate-400 leading-relaxed">
                        Para <strong>{selectedExercise}</strong>, el MVT estándar es <strong>{effectiveMVT} m/s</strong>. Sustituyendo: 
                        {regression.valid && regression.estimated1RM ? (
                          <span className="font-mono text-emerald-300 ml-1">
                            ({effectiveMVT} - {regression.intercept}) / ({regression.slope}) = <strong>{regression.estimated1RM} kg</strong>
                          </span>
                        ) : (
                          ' (Se calcula automáticamente al registrar al menos 2 cargas distintas).'
                        )}
                      </p>
                    </div>
                  </div>

                  {/* Coeficiente R² */}
                  <div className="p-3 rounded-xl bg-slate-900 border border-slate-800 text-[11px] text-slate-400">
                    <strong className="text-white">Coeficiente de Determinación (R² = {regression.r2 || '0'}):</strong> Representa el porcentaje de variabilidad de la velocidad explicado por la carga. En la ciencia deportiva, valores de R² ≥ 0.95 se consideran estándar de oro de confiabilidad.
                  </div>
                </div>
              )}
            </div>

            {/* Simulador de Cargas por Zona VBT */}
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
              {/* Calculadora Inversa: ¿Cuánto peso poner para entrenar a X velocidad? */}
              <div className="bg-slate-950/80 border border-slate-800 rounded-2xl p-5 flex flex-col justify-between">
                <div>
                  <div className="flex items-center gap-2 text-amber-400 font-bold mb-2 text-sm">
                    <Target className="w-4 h-4" />
                    <span>Simulador de Prescripción VBT</span>
                  </div>
                  <p className="text-xs text-slate-400 mb-4">
                    Introduce la velocidad deseada de la serie para calcular el peso exacto a colocar hoy en la barra.
                  </p>

                  <div className="space-y-3">
                    {/* Selector explícito de tipo de velocidad: Pico (VP) vs Media Propulsiva (VMP) */}
                    <div>
                      <span className="block text-[10px] font-bold text-slate-400 mb-1 uppercase">
                        Tipo de Velocidad
                      </span>
                      <div className="grid grid-cols-2 gap-1 bg-slate-900 p-1 rounded-xl border border-slate-800">
                        <button
                          type="button"
                          onClick={() => setVbtMetricOverride('vp')}
                          className={`py-1.5 px-2 rounded-lg text-[11px] font-black transition-all ${
                            isUsingPeakVelocity
                              ? 'bg-amber-500 text-slate-950 shadow'
                              : 'text-slate-400 hover:text-white'
                          }`}
                        >
                          VP (Pico · DLP)
                        </button>
                        <button
                          type="button"
                          onClick={() => setVbtMetricOverride('vmp')}
                          className={`py-1.5 px-2 rounded-lg text-[11px] font-black transition-all ${
                            !isUsingPeakVelocity
                              ? 'bg-sky-600 text-white shadow'
                              : 'text-slate-400 hover:text-white'
                          }`}
                        >
                          VMP (Media · Hill)
                        </button>
                      </div>
                    </div>

                    <div>
                      <label className="block text-[11px] font-semibold text-slate-300 mb-1 uppercase">
                        {isUsingPeakVelocity ? 'Velocidad Pico Objetivo — VP (m/s)' : 'Velocidad Media Objetivo — VMP (m/s)'}
                      </label>
                      <input
                        type="number"
                        step="0.05"
                        min="0.2"
                        max={isUsingPeakVelocity ? '4.0' : '2.5'}
                        value={targetVelocity}
                        onChange={e => setTargetVelocity(e.target.value)}
                        className="w-full bg-slate-900 border border-slate-700 rounded-xl px-3 py-2 text-white font-mono font-bold text-sm focus:outline-none focus:ring-2 focus:ring-amber-500"
                      />
                    </div>

                    <div className="bg-slate-900 p-4 rounded-xl border border-slate-800 text-center">
                      <span className="text-[11px] text-slate-400 font-medium block">Carga Teórica Recomendada:</span>
                      <div className="text-3xl font-black font-mono text-amber-400 mt-1">
                        {simulatedLoad ? `${simulatedLoad} kg` : '--'}
                      </div>
                      {simulatedLoad && regression.estimated1RM && (
                        <span className="text-[11px] text-slate-500 block mt-1">
                          (~{Math.round((simulatedLoad / regression.estimated1RM) * 100)}% del 1RM diario)
                        </span>
                      )}
                    </div>
                  </div>
                </div>

                <div className="mt-4 pt-3 border-t border-slate-800/80 text-[11px] text-slate-500 italic flex items-center gap-1.5">
                  <Sparkles className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                  <span>Autoregula el entrenamiento según el estado neuro-muscular del atleta hoy.</span>
                </div>
              </div>

              {/* Guía Científica de Zonas de Velocidad (calibrada a VP o VMP según selección) */}
              <div className="lg:col-span-2 bg-slate-950/80 border border-slate-800 rounded-2xl p-5">
                <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
                  <h5 className="text-xs font-bold uppercase tracking-wider text-slate-300 flex items-center gap-2">
                    <Info className="w-3.5 h-3.5 text-blue-400" />
                    <span>
                      Zonas de Velocidad ({isUsingPeakVelocity ? 'VP · Pico DLP' : 'VMP · Media Propulsiva'})
                    </span>
                  </h5>
                  <span className={`text-[10px] font-black px-2 py-0.5 rounded-full border ${
                    isUsingPeakVelocity
                      ? 'bg-amber-500/15 border-amber-500/40 text-amber-300'
                      : 'bg-sky-500/15 border-sky-500/40 text-sky-300'
                  }`}>
                    {isUsingPeakVelocity ? 'Escala DLP / Olímpico' : 'Escala Ley de Hill'}
                  </span>
                </div>

                <div className="space-y-2">
                  {activeVelocityZones.map(z => {
                    const isSelected = parseFloat(targetVelocity) >= z.min && parseFloat(targetVelocity) < z.max;
                    return (
                      <div
                        key={z.name}
                        onClick={() => setTargetVelocity(((z.min + z.max) / 2).toFixed(2))}
                        className={`p-2.5 rounded-xl border cursor-pointer transition-all flex items-center justify-between text-xs ${
                          isSelected
                            ? 'bg-slate-800 border-amber-500/60 ring-1 ring-amber-500/40'
                            : 'bg-slate-900/60 border-slate-800 hover:bg-slate-800/60'
                        }`}
                      >
                        <div className="flex items-center gap-2.5">
                          <span className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: z.color }} />
                          <span className="font-bold text-white">{z.name}</span>
                          <span className="text-slate-400 text-[11px] hidden sm:inline">• {z.desc}</span>
                        </div>
                        <span className="font-mono font-bold text-slate-300 ml-2 whitespace-nowrap">
                          {z.min.toFixed(2)} - {z.max.toFixed(2)} m/s
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* Tabla Detallada de Mediciones Registradas */}
            {vbtPoints.length > 0 && (
              <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5">
                <h5 className="text-xs font-bold uppercase tracking-wider text-slate-400 mb-3">
                  Series Registradas en el Perfil Actual ({isUsingPeakVelocity ? 'Velocidad Pico — VP' : 'Velocidad Media Propulsiva — VMP'})
                </h5>
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead>
                      <tr className="border-b border-slate-800 text-slate-400 font-semibold">
                        <th className="py-2 px-3">#</th>
                        <th className="py-2 px-3">Carga (kg)</th>
                        <th className="py-2 px-3">
                          {isUsingPeakVelocity ? 'Vel. Pico — VP (m/s)' : 'Vel. Media — VMP (m/s)'}
                        </th>
                        <th className="py-2 px-3">Zona Estimada</th>
                        <th className="py-2 px-3">Fecha</th>
                        <th className="py-2 px-3 text-right">Trayectoria</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-800/60">
                      {vbtPoints.map((p, idx) => {
                        const zone = getZoneFromTable(p.velocity, activeVelocityZones);
                        const hasPhotos = Array.isArray(p.rawRecord?.trajectorySnapshots) && p.rawRecord.trajectorySnapshots.length > 0;
                        return (
                          <tr key={p.id} className="hover:bg-slate-800/40">
                            <td className="py-2 px-3 text-slate-500 font-mono">#{idx + 1}</td>
                            <td className="py-2 px-3 font-bold font-mono text-white">{p.load} kg</td>
                            <td className="py-2 px-3 font-bold font-mono text-emerald-400">{p.velocity} m/s</td>
                            <td className="py-2 px-3">
                              {zone && (
                                <span 
                                  className="px-2 py-0.5 rounded-md text-[10px] font-semibold border"
                                  style={{ color: zone.color, borderColor: `${zone.color}40`, backgroundColor: `${zone.color}15` }}
                                >
                                  {zone.name}
                                </span>
                              )}
                            </td>
                            <td className="py-2 px-3 text-slate-400">
                              <div>{p.date?.toDate ? p.date.toDate().toLocaleDateString('es-ES') : (p.date || '--')}</div>
                              {p.rawRecord?.comment && (
                                <div className="text-[10px] text-sky-300/90 italic truncate max-w-[180px]" title={p.rawRecord.comment}>
                                  “{p.rawRecord.comment}”
                                </div>
                              )}
                            </td>
                            <td className="py-2 px-3 text-right">
                              {hasPhotos ? (
                                <button
                                  type="button"
                                  onClick={() => setTrajectoryModalRecord(p.rawRecord)}
                                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-sky-600/20 hover:bg-sky-600/35 border border-sky-500/40 text-sky-300 text-[11px] font-bold transition-colors"
                                >
                                  <Camera className="w-3.5 h-3.5" />
                                  <span>3 fotos</span>
                                </button>
                              ) : (
                                <span className="text-[10px] text-slate-600">Solo datos</span>
                              )}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </div>
        )}

        {/* ---------------- PESTAÑA 2: POTENCIA & SALTO VERTICAL (BOSCO / SAYERS) ---------------- */}
        {selectedProfile === 'salto-potencia' && (
          <div className="space-y-6">
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
              {/* Altura Máxima CMJ */}
              <div className="bg-slate-800/80 p-4 rounded-2xl border border-slate-700/70 shadow-sm">
                <div className="flex items-center justify-between mb-2">
                  <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">Mejor Salto CMJ</span>
                  <Zap className="w-4 h-4 text-amber-400" />
                </div>
                <div className="text-2xl lg:text-3xl font-black font-mono text-amber-400">
                  {bestCMJ > 0 ? `${bestCMJ} cm` : '--'}
                </div>
                <p className="mt-2 text-[11px] text-slate-400">Contramovimiento (CEA)</p>
              </div>

              {/* Potencia Pico Sayers */}
              <div className="bg-slate-800/80 p-4 rounded-2xl border border-slate-700/70 shadow-sm">
                <div className="flex items-center justify-between mb-2">
                  <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">Potencia Pico (Sayers)</span>
                  <Flame className="w-4 h-4 text-red-400" />
                </div>
                <div className="text-2xl lg:text-3xl font-black font-mono text-white">
                  {sayersPower > 0 ? `${sayersPower} W` : '--'}
                </div>
                <p className="mt-2 text-[11px] text-slate-400">Fórmula Sayers et al. (1999)</p>
              </div>

              {/* Potencia Relativa */}
              <div className="bg-slate-800/80 p-4 rounded-2xl border border-slate-700/70 shadow-sm">
                <div className="flex items-center justify-between mb-2">
                  <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">Potencia Relativa</span>
                  <TrendingUp className="w-4 h-4 text-emerald-400" />
                </div>
                <div className="text-2xl lg:text-3xl font-black font-mono text-emerald-400">
                  {relSayersPower !== '-' ? `${relSayersPower} W/kg` : '--'}
                </div>
                <p className="mt-2 text-[11px] text-slate-400">Vatios / Peso ({athleteWeight} kg)</p>
              </div>

              {/* Índice de Elasticidad (IE) */}
              <div className="bg-slate-800/80 p-4 rounded-2xl border border-slate-700/70 shadow-sm">
                <div className="flex items-center justify-between mb-2">
                  <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">Índice Elástico (IE)</span>
                  <Activity className="w-4 h-4 text-sky-400" />
                </div>
                <div className="text-2xl lg:text-3xl font-black font-mono text-sky-400">
                  {elasticityIndex !== null ? `${elasticityIndex}%` : '--'}
                </div>
                <p className="mt-2 text-[11px] text-slate-400">Aprovechamiento CEA (Bosco)</p>
              </div>
            </div>

            {/* Diagnóstico Biomecánico de Saltos */}
            <div className="bg-gradient-to-br from-slate-900 to-slate-950 border border-slate-800 rounded-3xl p-6 shadow-xl space-y-4">
              <h4 className="text-sm font-bold text-white flex items-center gap-2">
                <Brain className="w-4 h-4 text-amber-400" />
                <span>Análisis Neuromuscular de Potencia & Pliometría</span>
              </h4>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
                {/* Evaluación CEA */}
                <div className="p-4 rounded-2xl bg-slate-900/80 border border-slate-800">
                  <span className="text-xs font-bold text-slate-200 flex items-center gap-1.5 mb-1">
                    <Activity className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                    <span>Ciclo Estiramiento-Acortamiento (CEA):</span>
                  </span>
                  {elasticityIndex !== null ? (
                    <p className="text-slate-300 leading-relaxed">
                      {elasticityIndex >= 15 ? (
                        <span className="text-emerald-400 font-semibold">
                          Excelente reutilización de energía elástica (+{elasticityIndex}% respecto a Squat Jump). El atleta posee tendones reactivos y buena tasa de desarrollo de fuerza (RFD).
                        </span>
                      ) : elasticityIndex >= 10 ? (
                        <span className="text-sky-400 font-semibold">
                          Aprovechamiento elástico adecuado (+{elasticityIndex}%). Balance armónico entre fuerza contráctil y rebote.
                        </span>
                      ) : (
                        <span className="text-amber-400 font-semibold">
                          Déficit reactivo ({elasticityIndex}%). La ganancia elástica con contramovimiento es reducida. Se recomienda trabajo pliométrico (Drop Jumps y saltos al cajón reactivos).
                        </span>
                      )}
                    </p>
                  ) : (
                    <p className="text-slate-400 italic">
                      Registra al menos un salto CMJ y un salto SJ (Squat Jump a 90° sin contramovimiento) para calcular el Índice Elástico de Bosco.
                    </p>
                  )}
                </div>

                {/* Comparativa de Modelos de Potencia */}
                <div className="p-4 rounded-2xl bg-slate-900/80 border border-slate-800">
                  <span className="text-xs font-bold text-slate-200 flex items-center gap-1.5 mb-1">
                    <Zap className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                    <span>Comparativa Sayers vs. Harman (Watts):</span>
                  </span>
                  <div className="space-y-1.5 text-[11px] text-slate-300">
                    <p>• Sayers (1999): <strong className="text-white">{sayersPower} W</strong> ({relSayersPower} W/kg)</p>
                    <p>• Harman (1991): <strong className="text-white">{harmanPower} W</strong> ({(harmanPower / athleteWeight).toFixed(1)} W/kg)</p>
                    <p className="text-slate-500 text-[10px] pt-1">
                      Sayers es el estándar más citado internacionalmente en halterofilia y deportes de equipo.
                    </p>
                  </div>
                </div>
              </div>
            </div>

            {/* Historial de Evaluaciones de Salto */}
            {jumpRecords.length > 0 && (
              <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5">
                <h5 className="text-xs font-bold uppercase tracking-wider text-slate-400 mb-3">
                  Historial de Saltos Registrados
                </h5>
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead>
                      <tr className="border-b border-slate-800 text-slate-400 font-semibold">
                        <th className="py-2.5 px-3">Ejercicio</th>
                        <th className="py-2.5 px-3 text-center">Altura (cm)</th>
                        <th className="py-2.5 px-3 text-center">Potencia (W)</th>
                        <th className="py-2.5 px-3 text-center">W / kg</th>
                        <th className="py-2.5 px-3 text-right">Fecha</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-800/60">
                      {jumpRecords.map((j, idx) => {
                        const h = j.distance || 0;
                        const w = calculateSayersPeakPower(h, athleteWeight);
                        return (
                          <tr key={idx} className="hover:bg-slate-800/40">
                            <td className="py-2.5 px-3 font-bold text-white">{j.exercise}</td>
                            <td className="py-2.5 px-3 text-center font-mono font-bold text-amber-400">{h} cm</td>
                            <td className="py-2.5 px-3 text-center font-mono text-white">{w} W</td>
                            <td className="py-2.5 px-3 text-center font-mono text-emerald-400">
                              {(w / athleteWeight).toFixed(1)} W/kg
                            </td>
                            <td className="py-2.5 px-3 text-right text-slate-400">
                              {j.date?.toDate ? j.date.toDate().toLocaleDateString('es-ES') : (j.date || '--')}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            {/* Diagnóstico de Transferencia Fuerza → Salto (Perfil F-V Aplicado) */}
            {transferProfile && (
              <div className="bg-slate-800/70 border border-slate-700/80 rounded-2xl p-5 space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <Target className="w-4 h-4 text-amber-400 shrink-0" />
                    <h4 className="text-sm font-black text-white">
                      Diagnóstico de Transferencia Fuerza → Salto (Perfil F-V Aplicado)
                    </h4>
                  </div>
                  <span className={`inline-flex items-center px-3 py-1 rounded-full text-xs font-black border whitespace-nowrap self-start sm:self-auto ${
                    transferProfile.status === 'balanced'
                      ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/40'
                      : transferProfile.status === 'force_deficit'
                      ? 'bg-amber-500/15 text-amber-300 border-amber-500/40'
                      : transferProfile.status === 'velocity_deficit'
                      ? 'bg-sky-500/15 text-sky-300 border-sky-500/40'
                      : 'bg-slate-900 text-slate-400 border-slate-700'
                  }`}>
                    {transferProfile.label}
                  </span>
                </div>

                <p className="text-xs text-slate-300 leading-relaxed">{transferProfile.summary}</p>

                {transferProfile.status !== 'insufficient_data' && (
                  <>
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                      <div className="bg-slate-900/90 border border-slate-800 rounded-xl p-3 space-y-1.5">
                        <div className="flex items-center justify-between text-[11px]">
                          <span className="text-slate-400 font-bold uppercase">Base Fuerza (Sentadilla)</span>
                          <span className="font-mono font-black text-white">{transferProfile.forceScore}%</span>
                        </div>
                        <div className="h-2 rounded-full bg-slate-950 overflow-hidden">
                          <div className="h-full bg-amber-500 rounded-full" style={{ width: `${Math.min(100, transferProfile.forceScore)}%` }} />
                        </div>
                        <p className="text-[10px] text-slate-500">{transferProfile.relSquat}x BW (ajustado edad)</p>
                      </div>

                      <div className="bg-slate-900/90 border border-slate-800 rounded-xl p-3 space-y-1.5">
                        <div className="flex items-center justify-between text-[11px]">
                          <span className="text-slate-400 font-bold uppercase">Salto Vertical (CMJ)</span>
                          <span className="font-mono font-black text-emerald-400">{transferProfile.jumpScore}%</span>
                        </div>
                        <div className="h-2 rounded-full bg-slate-950 overflow-hidden">
                          <div className="h-full bg-emerald-500 rounded-full" style={{ width: `${Math.min(100, transferProfile.jumpScore)}%` }} />
                        </div>
                        <p className="text-[10px] text-slate-500">{transferProfile.adjCMJ} cm (ajustado edad)</p>
                      </div>

                      <div className="bg-slate-900/90 border border-slate-800 rounded-xl p-3 space-y-1.5">
                        <div className="flex items-center justify-between text-[11px]">
                          <span className="text-slate-400 font-bold uppercase">Potencia DLP (Clean)</span>
                          <span className="font-mono font-black text-sky-400">
                            {transferProfile.dlpScore !== null ? `${transferProfile.dlpScore}%` : 'N/R'}
                          </span>
                        </div>
                        <div className="h-2 rounded-full bg-slate-950 overflow-hidden">
                          <div className="h-full bg-sky-500 rounded-full" style={{ width: `${Math.min(100, transferProfile.dlpScore || 0)}%` }} />
                        </div>
                        <p className="text-[10px] text-slate-500">
                          {transferProfile.relClean > 0 ? `${transferProfile.relClean}x BW` : 'Sin registro Clean DLP'}
                        </p>
                      </div>
                    </div>

                    <div className="bg-slate-950/70 border border-slate-800 rounded-xl p-3.5 space-y-1.5">
                      <p className="text-[10px] font-black uppercase tracking-wider text-amber-400">Prescripción Aplicada</p>
                      {transferProfile.recommendations.map((rec, i) => (
                        <p key={i} className="text-xs text-slate-300 leading-relaxed">• {rec}</p>
                      ))}
                    </div>
                  </>
                )}
              </div>
            )}

            {/* Detector Automático de Asimetrías Unilaterales (Izq vs Der) */}
            <div className="bg-slate-800/70 border border-slate-700/80 rounded-2xl p-5 space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <AlertTriangle className={`w-4 h-4 shrink-0 ${
                    unilateralAsymmetries.overallStatus === 'risk'
                      ? 'text-red-400'
                      : unilateralAsymmetries.overallStatus === 'caution'
                      ? 'text-amber-400'
                      : 'text-emerald-400'
                  }`} />
                  <h4 className="text-sm font-black text-white">
                    Detector de Asimetrías Unilaterales (Izquierda vs Derecha)
                  </h4>
                </div>
                {unilateralAsymmetries.hasData && (
                  <span className={`inline-flex items-center px-3 py-1 rounded-full text-xs font-black border whitespace-nowrap self-start sm:self-auto ${
                    unilateralAsymmetries.overallStatus === 'risk'
                      ? 'bg-red-500/15 text-red-300 border-red-500/40'
                      : unilateralAsymmetries.overallStatus === 'caution'
                      ? 'bg-amber-500/15 text-amber-300 border-amber-500/40'
                      : 'bg-emerald-500/15 text-emerald-300 border-emerald-500/40'
                  }`}>
                    Máx. {unilateralAsymmetries.maxAsymmetryPct}%
                  </span>
                )}
              </div>

              {!unilateralAsymmetries.hasData ? (
                <p className="text-xs text-slate-400 bg-slate-900/70 border border-slate-800 rounded-xl p-3.5">
                  Registra pruebas unilaterales (<strong className="text-slate-200">Salto CMJ Pierna Derecha / Izquierda</strong>, <strong className="text-slate-200">Salto Horizontal Derecha / Izquierda</strong> o <strong className="text-slate-200">Lanzamiento Rotacional Derecha / Izquierda</strong>) en el módulo Potencia para activar la alerta científica de asimetría (&lt;10% Óptimo | 10–15% Precaución | ≥15% Riesgo).
                </p>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  {unilateralAsymmetries.items.map(item => (
                    <div
                      key={item.id}
                      className={`p-4 rounded-xl border space-y-2.5 ${
                        item.status === 'risk'
                          ? 'bg-red-950/20 border-red-500/40'
                          : item.status === 'caution'
                          ? 'bg-amber-950/20 border-amber-500/40'
                          : 'bg-slate-900/90 border-slate-800'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-extrabold text-white">{item.label}</span>
                        <span className={`px-2 py-0.5 rounded-full text-[10px] font-black border whitespace-nowrap ${
                          item.status === 'risk'
                            ? 'bg-red-500/20 text-red-300 border-red-500/40'
                            : item.status === 'caution'
                            ? 'bg-amber-500/20 text-amber-300 border-amber-500/40'
                            : 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40'
                        }`}>
                          {item.asymmetryPct}% · {item.statusLabel}
                        </span>
                      </div>
                      <div className="grid grid-cols-2 gap-2 text-xs">
                        <div className="bg-slate-950/80 border border-slate-800 rounded-lg p-2 text-center">
                          <span className="text-[10px] text-slate-400 block">Izquierda</span>
                          <span className="font-mono font-black text-white">{item.bestLeft} {item.unit}</span>
                        </div>
                        <div className="bg-slate-950/80 border border-slate-800 rounded-lg p-2 text-center">
                          <span className="text-[10px] text-slate-400 block">Derecha</span>
                          <span className="font-mono font-black text-white">{item.bestRight} {item.unit}</span>
                        </div>
                      </div>
                      <p className="text-[11px] text-slate-300 leading-relaxed">{item.recommendation}</p>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Historial de Saltos y Pruebas Balísticas registradas para el atleta */}
            {(() => {
              const jumpAndBallisticLogs = (powerRecords || [])
                .filter(p => {
                  const matchUser = !selectedAthleteId || p.userId === selectedAthleteId;
                  if (!matchUser) return false;
                  const isJumpOrBallistic =
                    p.recordType === 'jump' ||
                    Number(p.cmjCm) > 0 ||
                    Number(p.sjCm) > 0 ||
                    Number(p.abalakovCm) > 0 ||
                    Number(p.dropJumpHeightCm) > 0 ||
                    Number(p.distance) > 0;
                  return isJumpOrBallistic;
                })
                .sort((a, b) => parseLocalDate(b.date) - parseLocalDate(a.date));

              if (jumpAndBallisticLogs.length === 0) return null;

              return (
                <div className="bg-slate-950/70 border border-slate-800 rounded-2xl p-4 sm:p-5 space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <h4 className="text-xs sm:text-sm font-black text-white flex items-center gap-2">
                      <ArrowUpRight className="w-4 h-4 text-emerald-400 shrink-0" />
                      <span>Ejercicios de Salto y Balísticos Registrados ({jumpAndBallisticLogs.length})</span>
                    </h4>
                  </div>
                  <div className="overflow-x-auto max-h-64 custom-scrollbar">
                    <table className="w-full text-xs text-left">
                      <thead>
                        <tr className="text-[10px] uppercase text-slate-400 border-b border-slate-800">
                          <th className="py-1.5 pr-2">Fecha</th>
                          <th className="py-1.5 px-2">Prueba / Ejercicio</th>
                          <th className="py-1.5 px-2 text-emerald-400">Altura / Distancia</th>
                          <th className="py-1.5 px-2">Detalle</th>
                          <th className="py-1.5 pl-2 text-right">Fotos</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-800/70">
                        {jumpAndBallisticLogs.slice(0, 25).map(j => {
                          const extras = [];
                          if (j.cmjCm) extras.push(`CMJ ${j.cmjCm} cm`);
                          if (j.sjCm) extras.push(`SJ ${j.sjCm} cm`);
                          if (j.abalakovCm) extras.push(`Abalakov ${j.abalakovCm} cm`);
                          if (j.dropJumpHeightCm) extras.push(`DJ ${j.dropJumpHeightCm} cm`);
                          if (j.contactTimeMs) extras.push(`Contacto ${j.contactTimeMs} ms`);
                          if (j.rsi) extras.push(`RSI ${j.rsi}`);
                          if (j.flightTimeMs) extras.push(`Vuelo ${j.flightTimeMs} ms`);
                          if (j.peakPowerWatts) extras.push(`${j.peakPowerWatts} W`);
                          if (j.load) extras.push(`Carga ${j.load} kg`);
                          const mainVal = j.distance || j.cmjCm || j.sjCm || j.abalakovCm || j.dropJumpHeightCm || 0;
                          const hasPhotos = Array.isArray(j.trajectorySnapshots) && j.trajectorySnapshots.length > 0;
                          return (
                            <tr key={j.id} className="text-slate-300 hover:bg-slate-800/40">
                              <td className="py-1.5 pr-2 font-mono text-[11px] text-slate-400 whitespace-nowrap">
                                {parseLocalDate(j.date).toLocaleDateString('es-ES', { day: '2-digit', month: '2-digit', year: '2-digit' })}
                              </td>
                              <td className="py-1.5 px-2 font-bold text-white">{j.exercise}</td>
                              <td className="py-1.5 px-2 font-mono font-black text-emerald-400 whitespace-nowrap">
                                {mainVal > 0 ? `${mainVal} cm` : '--'}
                              </td>
                              <td className="py-1.5 px-2 text-[11px] text-slate-400">
                                {extras.join(' · ') || j.notes || '--'}
                              </td>
                              <td className="py-1.5 pl-2 text-right whitespace-nowrap">
                                {hasPhotos ? (
                                  <button
                                    type="button"
                                    onClick={() => setTrajectoryModalRecord(j)}
                                    className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-sky-600/20 hover:bg-sky-600/35 border border-sky-500/40 text-sky-300 text-[10px] font-bold"
                                  >
                                    <Camera className="w-3 h-3" />
                                    <span>3 fotos</span>
                                  </button>
                                ) : (
                                  <span className="text-[10px] text-slate-600">--</span>
                                )}
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </div>
              );
            })()}
          </div>
        )}

        {/* ---------------- PESTAÑA 3: PROGRESIÓN TEMPORAL 1RM ---------------- */}
        {selectedProfile === 'progreso-historico' && (
          <div className="space-y-6">
            {/* Selector Simplificado de Comparación 1RM */}
            <div className="bg-slate-950/70 border border-slate-800 rounded-2xl p-3 sm:p-4 space-y-3">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                <span className="text-xs font-bold uppercase tracking-wider text-slate-300 flex items-center gap-1.5">
                  <TrendingUp className="w-3.5 h-3.5 text-red-400" />
                  <span>Vista de Progresión 1RM</span>
                </span>

                <div className="grid grid-cols-3 gap-1 bg-slate-900 p-1 rounded-xl border border-slate-800 shrink-0">
                  {[
                    { id: 'single', label: 'Individual' },
                    { id: 'exercises', label: 'Comparar Ejercicios' },
                    { id: 'athletes', label: 'Comparar Atletas' }
                  ].map(m => (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => setRmCompareMode(m.id)}
                      className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all whitespace-nowrap ${
                        rmCompareMode === m.id
                          ? 'bg-red-600 text-white shadow'
                          : 'text-slate-400 hover:text-white'
                      }`}
                    >
                      {m.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Comparar Ejercicios: chips directos solo de ejercicios con 1RM registrado */}
              {rmCompareMode === 'exercises' && (
                <div className="pt-2.5 border-t border-slate-800/80 space-y-2">
                  <div className="flex items-center justify-between gap-2 text-[11px]">
                    <span className="font-bold text-slate-400">
                      Toca los ejercicios con 1RM de <strong className="text-white">{selectedAthlete?.name || 'Equipo'}</strong> para comparar ({compareExercises.length} activos):
                    </span>
                    {recordedRmExercises.length > 1 && (
                      <button
                        type="button"
                        onClick={() => setCompareExercises(recordedRmExercises.slice(0, Math.min(4, recordedRmExercises.length)).map(r => r.name))}
                        className="text-sky-400 hover:text-sky-300 font-bold whitespace-nowrap"
                      >
                        Top 4
                      </button>
                    )}
                  </div>

                  {recordedRmExercises.length === 0 ? (
                    <p className="text-xs text-slate-500 italic">Este atleta aún no tiene registros de 1RM para comparar.</p>
                  ) : (
                    <div className="flex flex-wrap gap-1.5">
                      {recordedRmExercises.map(ex => {
                        const activeIdx = compareExercises.findIndex(sel => isSameExercise(sel, ex.name));
                        const isActive = activeIdx !== -1;
                        const c = isActive ? PROGRESS_SERIES_COLORS[activeIdx % PROGRESS_SERIES_COLORS.length] : null;
                        return (
                          <button
                            key={ex.name}
                            type="button"
                            onClick={() => {
                              setCompareExercises(prev => {
                                if (prev.some(sel => isSameExercise(sel, ex.name))) {
                                  return prev.length > 1 ? prev.filter(sel => !isSameExercise(sel, ex.name)) : prev;
                                }
                                return [...prev, ex.name];
                              });
                            }}
                            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold border transition-all ${
                              isActive
                                ? 'bg-slate-800 text-white shadow-sm'
                                : 'bg-slate-900/60 border-slate-800 text-slate-400 hover:text-white hover:border-slate-700'
                            }`}
                            style={isActive ? { borderColor: c } : undefined}
                          >
                            <span
                              className="w-2 h-2 rounded-full shrink-0"
                              style={{ backgroundColor: isActive ? c : '#475569' }}
                            />
                            <span>{ex.name}</span>
                            <span className="text-[10px] font-mono opacity-70">({ex.count})</span>
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>
              )}

              {/* Comparar Atletas: ordenados priorizando quienes tienen registros en el ejercicio */}
              {rmCompareMode === 'athletes' && (
                <div className="pt-2.5 border-t border-slate-800/80 space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
                    <span className="font-bold text-slate-400 flex items-center gap-1.5">
                      <Users className="w-3.5 h-3.5 text-sky-400" />
                      <span>Atletas en <strong className="text-white">{selectedExercise}</strong> ({compareAthleteIds.length} seleccionados):</span>
                    </span>
                    <div className="flex items-center gap-2 font-bold">
                      <button
                        type="button"
                        onClick={() => {
                          const withData = athletes.filter(a => rmRecords.some(r => r.userId === a.id && isSameExercise(r.exercise, selectedExercise)));
                          setCompareAthleteIds((withData.length > 0 ? withData : athletes).slice(0, 6).map(a => a.id));
                        }}
                        className="text-sky-400 hover:text-sky-300"
                      >
                        Con datos
                      </button>
                      <span className="text-slate-600">|</span>
                      <button
                        type="button"
                        onClick={() => setCompareAthleteIds(athletes.slice(0, 1).map(a => a.id))}
                        className="text-slate-400 hover:text-slate-200"
                      >
                        Limpiar
                      </button>
                    </div>
                  </div>

                  <div className="flex flex-wrap gap-1.5">
                    {[...athletes]
                      .map(ath => ({
                        ath,
                        count: rmRecords.filter(r => r.userId === ath.id && isSameExercise(r.exercise, selectedExercise)).length
                      }))
                      .sort((a, b) => b.count - a.count || a.ath.name.localeCompare(b.ath.name, 'es'))
                      .map(({ ath, count }) => {
                        const activeIdx = compareAthleteIds.indexOf(ath.id);
                        const isActive = activeIdx !== -1;
                        const c = isActive ? PROGRESS_SERIES_COLORS[activeIdx % PROGRESS_SERIES_COLORS.length] : null;
                        return (
                          <button
                            key={ath.id}
                            type="button"
                            onClick={() => {
                              setCompareAthleteIds(prev => {
                                if (prev.includes(ath.id)) {
                                  return prev.length > 1 ? prev.filter(id => id !== ath.id) : prev;
                                }
                                return [...prev, ath.id];
                              });
                            }}
                            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold border transition-all ${
                              isActive
                                ? 'bg-slate-800 text-white shadow-sm'
                                : count > 0
                                  ? 'bg-slate-900/60 border-slate-800 text-slate-300 hover:text-white hover:border-slate-700'
                                  : 'bg-slate-950/50 border-slate-800/60 text-slate-500 hover:text-slate-300'
                            }`}
                            style={isActive ? { borderColor: c } : undefined}
                          >
                            <span
                              className="w-2 h-2 rounded-full shrink-0"
                              style={{ backgroundColor: isActive ? c : '#475569' }}
                            />
                            <span>{ath.name}</span>
                            {count > 0 && <span className="text-[10px] font-mono opacity-70">({count})</span>}
                          </button>
                        );
                      })}
                  </div>
                </div>
              )}
            </div>

            {/* KPI Cards según el modo activo */}
            {rmCompareMode === 'single' && athleteHistory.length > 0 && (
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
                <div className="bg-slate-800 p-4 rounded-2xl border border-slate-700/60 text-center">
                  <span className="text-[10px] text-slate-400 font-bold uppercase block tracking-wider">Primer Test</span>
                  <span className="text-2xl font-black font-mono text-white mt-1 block">
                    {athleteHistory[0].weight} kg
                  </span>
                </div>
                <div className="bg-slate-800 p-4 rounded-2xl border border-slate-700/60 text-center">
                  <span className="text-[10px] text-slate-400 font-bold uppercase block tracking-wider">Máximo Histórico</span>
                  <span className="text-2xl font-black font-mono text-emerald-400 mt-1 block">
                    {real1RM} kg
                  </span>
                </div>
                <div className="bg-slate-800 p-4 rounded-2xl border border-slate-700/60 text-center">
                  <span className="text-[10px] text-slate-400 font-bold uppercase block tracking-wider">Total Tests</span>
                  <span className="text-2xl font-black font-mono text-white mt-1 block">
                    {athleteHistory.length}
                  </span>
                </div>
                <div className="bg-slate-800 p-4 rounded-2xl border border-slate-700/60 text-center">
                  <span className="text-[10px] text-slate-400 font-bold uppercase block tracking-wider">Ganancia Neta</span>
                  <span className="text-2xl font-black font-mono text-red-400 mt-1 block">
                    +{(real1RM - athleteHistory[0].weight).toFixed(1)} kg
                  </span>
                </div>
              </div>
            )}

            {rmCompareMode === 'exercises' && (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                {multiExerciseSeries.map(s => (
                  <div
                    key={s.id}
                    className="bg-slate-800/80 border rounded-2xl p-4 flex items-center justify-between gap-3"
                    style={{ borderColor: `${s.color}55` }}
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="w-2.5 h-2.5 rounded-full shrink-0" style={{ backgroundColor: s.color }} />
                        <p className="text-xs font-bold text-white truncate">{s.label}</p>
                      </div>
                      <p className="text-[11px] text-slate-400 mt-1 font-mono">
                        {s.records.length > 0
                          ? `Inicial: ${s.firstWeight} kg • ${s.records.length} test(s)`
                          : 'Sin marcas registradas'}
                      </p>
                    </div>
                    <div className="text-right shrink-0">
                      <span className="text-lg font-black font-mono text-white block">
                        {s.maxWeight > 0 ? `${s.maxWeight} kg` : '-'}
                      </span>
                      {s.gain > 0 && (
                        <span className="text-[10px] font-mono font-bold text-emerald-400">
                          +{s.gain.toFixed(1)} kg
                        </span>
                      )}
                    </div>
                  </div>
                ))}
                {multiExerciseSeries.length === 2 &&
                  multiExerciseSeries[0].maxWeight > 0 &&
                  multiExerciseSeries[1].maxWeight > 0 && (
                    <div className="bg-slate-900 border border-amber-500/30 rounded-2xl p-4 flex items-center justify-between gap-3">
                      <div className="min-w-0">
                        <span className="text-[10px] font-black uppercase tracking-wider text-amber-400 block">
                          Ratio Comparativo (2° / 1°)
                        </span>
                        <p className="text-xs text-slate-300 truncate mt-0.5">
                          {multiExerciseSeries[1].label} vs {multiExerciseSeries[0].label}
                        </p>
                      </div>
                      <span className="text-xl font-black font-mono text-amber-300 shrink-0">
                        {Math.round((multiExerciseSeries[1].maxWeight / multiExerciseSeries[0].maxWeight) * 100)}%
                      </span>
                    </div>
                  )}
              </div>
            )}

            {rmCompareMode === 'athletes' && (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                {multiAthleteSeries.map(s => (
                  <div
                    key={s.id}
                    className="bg-slate-800/80 border rounded-2xl p-4 flex items-center justify-between gap-3"
                    style={{ borderColor: `${s.color}55` }}
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="w-2.5 h-2.5 rounded-full shrink-0" style={{ backgroundColor: s.color }} />
                        <p className="text-xs font-bold text-white truncate">{s.label}</p>
                      </div>
                      <p className="text-[11px] text-slate-400 mt-1 font-mono">
                        {s.records.length > 0
                          ? `${s.records.length} test(s)${s.bw > 0 ? ` • ${(s.maxWeight / s.bw).toFixed(2)}x BW` : ''}`
                          : 'Sin marcas en este ejercicio'}
                      </p>
                    </div>
                    <div className="text-right shrink-0">
                      <span className="text-lg font-black font-mono text-white block">
                        {s.maxWeight > 0 ? `${s.maxWeight} kg` : '-'}
                      </span>
                      {s.gain > 0 && (
                        <span className="text-[10px] font-mono font-bold text-emerald-400">
                          +{s.gain.toFixed(1)} kg
                        </span>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}

            {/* Gráfico de Líneas Interactivo (Individual o Multi-Curva) */}
            <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6">
              <h4 className="text-base font-bold text-white mb-4 flex items-center gap-2">
                <TrendingUp className="w-4 h-4 text-red-500" />
                <span>
                  {rmCompareMode === 'exercises'
                    ? `Comparación de Ejercicios — ${selectedAthlete?.name || 'Todos los Atletas'}`
                    : rmCompareMode === 'athletes'
                    ? `Comparación entre Atletas — ${selectedExercise}`
                    : `Evolución Histórica de Carga Máxima (1RM) — ${selectedExercise}`}
                </span>
              </h4>

              {rmCompareMode === 'single' ? (
                <ProgressLineChart records={athleteHistory} exerciseName={selectedExercise} />
              ) : rmCompareMode === 'exercises' ? (
                <ProgressLineChart series={multiExerciseSeries} />
              ) : (
                <ProgressLineChart series={multiAthleteSeries} />
              )}
            </div>

            {/* Tabla Cronológica (Solo Individual) */}
            {rmCompareMode === 'single' && athleteHistory.length > 0 && (
              <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5">
                <h5 className="text-xs font-bold uppercase tracking-wider text-slate-400 mb-3">
                  Cronología de Evaluaciones ({selectedExercise})
                </h5>
                <div className="space-y-2">
                  {athleteHistory.map((h, i) => (
                    <div key={h.id} className="flex justify-between items-center text-xs p-2.5 rounded-xl bg-slate-800/40 border border-slate-800 hover:bg-slate-800/80 transition-colors">
                      <span className="text-slate-300 font-medium">
                        Evaluación #{i + 1} • {parseLocalDate(h.date).toLocaleDateString('es-ES')}
                      </span>
                      <span className="font-bold font-mono text-base text-white">{h.weight} kg</span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}

        {/* ---------------- PESTAÑA 4: RANKING DEL EQUIPO ---------------- */}
        {selectedProfile === 'comparacion-records' && (() => {
          const leaderboardAthletes = leaderboardGroupFilter === 'all'
            ? athletes
            : athletes.filter(a => {
                const gList = getAthleteGroups(a);
                return gList.some(g => g.id === leaderboardGroupFilter);
              });

          return (
            <div className="space-y-6">
              <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
                  <h4 className="text-base font-bold text-white flex items-center gap-2">
                    <Users className="w-4 h-4 text-blue-400" />
                    <span>Leaderboard del Equipo en {selectedExercise}</span>
                  </h4>
                  <span className="text-xs text-slate-400 font-medium">
                    {leaderboardAthletes.length} de {athletes.length} Atletas
                  </span>
                </div>

                {/* Filtro por Cuadrilla / Grupo */}
                {groups.length > 0 && (
                  <div className="flex items-center gap-1.5 overflow-x-auto custom-scrollbar mb-5 pb-1">
                    <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider shrink-0">
                      Cuadrilla:
                    </span>
                    <button
                      onClick={() => setLeaderboardGroupFilter('all')}
                      className={`px-3 py-1 rounded-xl text-xs font-bold transition-all shrink-0 ${
                        leaderboardGroupFilter === 'all'
                          ? 'bg-red-600 text-white shadow-xs'
                          : 'bg-slate-800 text-slate-400 hover:text-white'
                      }`}
                    >
                      Todas ({athletes.length})
                    </button>
                    {groups.map(g => {
                      const isSel = leaderboardGroupFilter === g.id;
                      const count = athletes.filter(a => {
                        const gList = getAthleteGroups(a);
                        return gList.some(grp => grp.id === g.id);
                      }).length;

                      return (
                        <button
                          key={g.id}
                          onClick={() => setLeaderboardGroupFilter(g.id)}
                          className={`px-3 py-1 rounded-xl text-xs font-bold transition-all shrink-0 border ${
                            isSel ? 'text-white' : 'opacity-80 hover:opacity-100'
                          }`}
                          style={{
                            backgroundColor: isSel ? g.color : 'rgba(30, 41, 59, 0.6)',
                            borderColor: isSel ? g.color : 'rgba(51, 65, 85, 0.6)',
                            color: isSel ? '#ffffff' : g.color
                          }}
                        >
                          {g.name} ({count})
                        </button>
                      );
                    })}
                  </div>
                )}

                <TeamLeaderboardChart 
                  athletes={leaderboardAthletes} 
                  rmRecords={rmRecords} 
                  exerciseName={selectedExercise} 
                />
              </div>
            </div>
          );
        })()}

        {selectedProfile === 'carga-wellness-md' && (
          <LoadWellnessMDChart
            athlete={selectedAthlete || null}
            exerciseName={selectedExercise}
            rmRecords={rmRecords}
            wellnessLogs={wellnessLogs}
            sessions={sessions}
          />
        )}

      </div>

      {/* Modal de 3 capturas de trayectoria VBT + comentario */}
      {trajectoryModalRecord && (
        <VbtTrajectoryModal
          record={trajectoryModalRecord}
          athleteName={athletes.find(a => a.id === trajectoryModalRecord.userId)?.name || selectedAthlete?.name}
          onClose={() => setTrajectoryModalRecord(null)}
        />
      )}
    </div>
  );
};
