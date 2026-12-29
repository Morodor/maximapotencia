import React, { useState, useMemo } from 'react';
import {
  Percent,
  Disc3,
  Target,
  Calculator,
  Scale,
  Flame,
  Trophy,
  Gauge,
  ArrowLeftRight
} from 'lucide-react';
import { PlateVisualizer } from '../common/PlateVisualizer';
import { PlateInventoryModal, DEFAULT_PLATE_INVENTORIES } from './PlateInventoryModal';

// Tabla científica RPE (Mike Tuchscherer / Helms) — %1RM según [reps][rpe]
const RPE_TABLE = {
  1: { 10: 100, 9.5: 97.8, 9: 95.5, 8.5: 93.9, 8: 92.2, 7.5: 90.7, 7: 89.2, 6.5: 87.8 },
  2: { 10: 95.5, 9.5: 93.9, 9: 92.2, 8.5: 90.7, 8: 89.2, 7.5: 87.8, 7: 86.3, 6.5: 85.0 },
  3: { 10: 92.2, 9.5: 90.7, 9: 89.2, 8.5: 87.8, 8: 86.3, 7.5: 85.0, 7: 83.7, 6.5: 82.4 },
  4: { 10: 89.2, 9.5: 87.8, 9: 86.3, 8.5: 85.0, 8: 83.7, 7.5: 82.4, 7: 81.1, 6.5: 79.9 },
  5: { 10: 86.3, 9.5: 85.0, 9: 83.7, 8.5: 82.4, 8: 81.1, 7.5: 79.9, 7: 78.6, 6.5: 77.4 },
  6: { 10: 83.7, 9.5: 82.4, 9: 81.1, 8.5: 79.9, 8: 78.6, 7.5: 77.4, 7: 76.2, 6.5: 75.1 },
  8: { 10: 78.6, 9.5: 77.4, 9: 76.2, 8.5: 75.1, 8: 73.9, 7.5: 72.3, 7: 70.7, 6.5: 69.4 },
  10: { 10: 73.9, 9.5: 72.3, 9: 70.7, 8.5: 69.4, 8: 68.0, 7.5: 66.7, 7: 65.3, 6.5: 64.0 }
};

function calcSinclair(totalKg, bwKg, sex) {
  if (!totalKg || !bwKg || totalKg <= 0 || bwKg <= 0) return 0;
  // Coeficientes oficiales IWF Sinclair 2021–2024
  const A = sex === 'F' ? 0.787004341 : 0.722762521;
  const b = sex === 'F' ? 153.757 : 193.609;
  if (bwKg >= b) return Math.round(totalKg * 10) / 10;
  const x = Math.log10(bwKg / b);
  const coeff = Math.pow(10, A * x * x);
  return Math.round(totalKg * coeff * 10) / 10;
}

function calcDots(totalKg, bwKg, sex) {
  if (!totalKg || !bwKg || totalKg <= 0 || bwKg <= 0) return 0;
  const bw = Math.max(40, Math.min(sex === 'F' ? 150 : 210, bwKg));
  const c = sex === 'F'
    ? [-57.96288, 13.6175032, -0.1126655495, 0.0005158568, -0.0000010706]
    : [-307.75076, 24.0900756, -0.1918759221, 0.0007391293, -0.000001093];
  const denom = c[0] + c[1] * bw + c[2] * Math.pow(bw, 2) + c[3] * Math.pow(bw, 3) + c[4] * Math.pow(bw, 4);
  if (denom <= 0) return 0;
  return Math.round((totalKg * (500 / denom)) * 10) / 10;
}

export const UtilitiesView = () => {
  const [activeTab, setActiveTab] = useState('loads'); // 'loads' | 'rm_rpe' | 'scores' | 'vbt'

  // --- Tab 1: Cargas, Discos y Warm-up Builder ---
  const [percRM, setPercRM] = useState('140');
  const [barWeight, setBarWeight] = useState(20);
  const [targetWeight, setTargetWeight] = useState('100');
  const [warmupTarget, setWarmupTarget] = useState('120');
  const [warmupType, setWarmupType] = useState('strength'); // 'strength' | 'olympic'

  const [userInventory, setUserInventory] = useState(() => {
    try {
      const saved = localStorage.getItem('mp_plate_inventory');
      return saved ? JSON.parse(saved) : DEFAULT_PLATE_INVENTORIES.custom_default;
    } catch {
      return DEFAULT_PLATE_INVENTORIES.custom_default;
    }
  });
  const [isInventoryModalOpen, setIsInventoryModalOpen] = useState(false);

  const handleSaveInventory = (inv) => {
    setUserInventory(inv);
    try {
      localStorage.setItem('mp_plate_inventory', JSON.stringify(inv));
    } catch (e) {
      console.error('Error al guardar inventario de discos:', e);
    }
  };

  // --- Tab 2: 1RM Estimado, RPE/RIR y Conversor kg/lb ---
  const [estWeight, setEstWeight] = useState('100');
  const [estReps, setEstReps] = useState('5');
  const [rpeRM, setRpeRM] = useState('140');
  const [rpeReps, setRpeReps] = useState(3);
  const [rpeTarget, setRpeTarget] = useState(8.5);
  const [convKg, setConvKg] = useState('100');
  const [convLb, setConvLb] = useState('220.5');

  // --- Tab 3: Sinclair & DOTS ---
  const [scoreSex, setScoreSex] = useState('M');
  const [scoreBw, setScoreBw] = useState('85');
  const [olySnatch, setOlySnatch] = useState('95');
  const [olyCleanJerk, setOlyCleanJerk] = useState('120');
  const [plSquat, setPlSquat] = useState('160');
  const [plBench, setPlBench] = useState('110');
  const [plDeadlift, setPlDeadlift] = useState('190');

  const percentages = [100, 95, 90, 85, 80, 75, 70, 65, 60, 55, 50];

  const warmupSteps = useMemo(() => {
    const goal = parseFloat(warmupTarget) || 0;
    if (goal <= barWeight) return [];
    const round25 = (v) => Math.max(barWeight, Math.round(v / 2.5) * 2.5);
    if (warmupType === 'olympic') {
      return [
        { label: 'Barra vacía', pct: 0, reps: '2×3', kg: barWeight },
        { label: 'Aprox. 1', pct: 50, reps: '3', kg: round25(goal * 0.5) },
        { label: 'Aprox. 2', pct: 65, reps: '2', kg: round25(goal * 0.65) },
        { label: 'Aprox. 3', pct: 75, reps: '1', kg: round25(goal * 0.75) },
        { label: 'Aprox. 4', pct: 85, reps: '1', kg: round25(goal * 0.85) },
        { label: 'Aprox. 5', pct: 92, reps: '1', kg: round25(goal * 0.92) },
        { label: 'Serie Objetivo', pct: 100, reps: 'Trabajo', kg: goal, highlight: true }
      ];
    }
    return [
      { label: 'Barra vacía', pct: 0, reps: '8–10', kg: barWeight },
      { label: 'Aprox. 1', pct: 50, reps: '5', kg: round25(goal * 0.5) },
      { label: 'Aprox. 2', pct: 65, reps: '3', kg: round25(goal * 0.65) },
      { label: 'Aprox. 3', pct: 80, reps: '2', kg: round25(goal * 0.8) },
      { label: 'Aprox. 4', pct: 90, reps: '1', kg: round25(goal * 0.9) },
      { label: 'Serie Objetivo', pct: 100, reps: 'Trabajo', kg: goal, highlight: true }
    ];
  }, [warmupTarget, warmupType, barWeight]);

  // 1RM Estimates
  const rmEstimates = useMemo(() => {
    const w = parseFloat(estWeight) || 0;
    const r = Math.max(1, Math.min(20, parseInt(estReps, 10) || 1));
    if (w <= 0) return null;
    if (r === 1) return { epley: w, brzycki: w, lombardi: w, avg: w };
    const epley = w * (1 + r / 30);
    const brzycki = r < 37 ? w * (36 / (37 - r)) : epley;
    const lombardi = w * Math.pow(r, 0.1);
    const avg = (epley + brzycki + lombardi) / 3;
    return {
      epley: Math.round(epley * 10) / 10,
      brzycki: Math.round(brzycki * 10) / 10,
      lombardi: Math.round(lombardi * 10) / 10,
      avg: Math.round(avg * 10) / 10
    };
  }, [estWeight, estReps]);

  const rpePct = RPE_TABLE[rpeReps]?.[rpeTarget] || 85;
  const rpeKg = ((parseFloat(rpeRM) || 0) * (rpePct / 100)).toFixed(1);

  const olyTotal = (parseFloat(olySnatch) || 0) + (parseFloat(olyCleanJerk) || 0);
  const sinclairScore = calcSinclair(olyTotal, parseFloat(scoreBw) || 0, scoreSex);
  const plTotal = (parseFloat(plSquat) || 0) + (parseFloat(plBench) || 0) + (parseFloat(plDeadlift) || 0);
  const dotsScore = calcDots(plTotal, parseFloat(scoreBw) || 0, scoreSex);

  return (
    <div className="space-y-6 animate-in fade-in duration-150">
      {/* Selector de sub-pestañas */}
      <div className="flex flex-wrap gap-2 border-b border-slate-800 pb-3">
        {[
          { id: 'loads', label: 'Porcentajes, Discos y Aprox.', icon: Disc3 },
          { id: 'rm_rpe', label: '1RM, RPE y kg/lb', icon: Calculator },
          { id: 'scores', label: 'Sinclair & DOTS', icon: Trophy },
          { id: 'vbt', label: 'Zonas VBT (DLP / Hill)', icon: Target }
        ].map(t => {
          const Icon = t.icon;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => setActiveTab(t.id)}
              className={`inline-flex items-center gap-1.5 py-2 px-3.5 rounded-xl text-xs sm:text-sm font-bold transition-colors ${
                activeTab === t.id
                  ? 'bg-red-600 text-white shadow'
                  : 'text-slate-400 hover:text-white bg-slate-900 border border-slate-800'
              }`}
            >
              <Icon className="w-4 h-4 shrink-0" />
              <span>{t.label}</span>
            </button>
          );
        })}
      </div>

      {/* ==================== TAB 1: PORCENTAJES, DISCOS Y APROXIMACIÓN ==================== */}
      {activeTab === 'loads' && (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {/* Calculadora de Porcentajes */}
          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6 flex flex-col justify-between shadow-xl">
            <div>
              <div className="flex items-center gap-2.5 text-blue-400 font-bold mb-3">
                <Percent className="w-5 h-5" />
                <h4 className="text-white text-base">Tabla de Porcentajes</h4>
              </div>
              <p className="text-xs text-slate-400 mb-4">Calcula las cargas exactas según tu 1RM.</p>

              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1 uppercase">Tu 1RM (kg)</label>
                <input
                  type="number"
                  value={percRM}
                  onChange={e => setPercRM(e.target.value)}
                  placeholder="140"
                  className="w-full bg-slate-800 border border-slate-700 rounded-xl px-3.5 py-2 text-white font-mono font-bold text-sm focus:outline-none focus:ring-2 focus:ring-red-500"
                />
              </div>

              <div className="mt-4 grid grid-cols-2 gap-2 max-h-60 overflow-y-auto custom-scrollbar pr-1">
                {percentages.map(pct => {
                  const val = parseFloat(percRM) || 0;
                  const kg = (val * (pct / 100)).toFixed(1);
                  return (
                    <div key={pct} className="bg-slate-800/60 p-2 rounded-lg flex justify-between items-center text-xs">
                      <span className="text-slate-400 font-semibold">{pct}%</span>
                      <span className="font-mono font-bold text-white">{kg} kg</span>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Calculadora de Discos */}
          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6 flex flex-col justify-between shadow-xl">
            <div>
              <div className="flex items-center gap-2.5 text-amber-400 font-bold mb-3">
                <Disc3 className="w-5 h-5" />
                <h4 className="text-white text-base">Carga de Discos en Barra</h4>
              </div>
              <p className="text-xs text-slate-400 mb-4">Qué discos colocar por cada lado de la barra.</p>

              <div className="grid grid-cols-2 gap-3 mb-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1 uppercase">Barra</label>
                  <select
                    value={barWeight}
                    onChange={e => setBarWeight(parseFloat(e.target.value))}
                    className="w-full bg-slate-800 border border-slate-700 rounded-xl px-3 py-2 text-white text-xs focus:outline-none focus:ring-2 focus:ring-red-500"
                  >
                    <option value={20}>Olímpica 20 kg</option>
                    <option value={15}>Olímpica 15 kg</option>
                    <option value={10}>Técnica 10 kg</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1 uppercase">Objetivo (kg)</label>
                  <input
                    type="number"
                    value={targetWeight}
                    onChange={e => setTargetWeight(e.target.value)}
                    placeholder="100"
                    className="w-full bg-slate-800 border border-slate-700 rounded-xl px-3 py-2 text-white font-mono text-xs focus:outline-none focus:ring-2 focus:ring-red-500"
                  />
                </div>
              </div>

              <div className="mt-4">
                <PlateVisualizer
                  targetWeight={parseFloat(targetWeight) || 20}
                  barWeight={barWeight}
                  userInventory={userInventory}
                  onOpenInventory={() => setIsInventoryModalOpen(true)}
                />
              </div>
            </div>
          </div>

          {/* Generador de Series de Aproximación (Warm-up Builder) */}
          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6 flex flex-col justify-between shadow-xl">
            <div>
              <div className="flex items-center gap-2.5 text-emerald-400 font-bold mb-3">
                <Flame className="w-5 h-5" />
                <h4 className="text-white text-base">Series de Aproximación</h4>
              </div>
              <p className="text-xs text-slate-400 mb-3">
                Rampa inteligente para llegar a tu carga del día sin generar fatiga previa.
              </p>

              <div className="grid grid-cols-2 gap-2.5 mb-3">
                <div>
                  <label className="block text-[10px] font-bold text-slate-400 uppercase mb-1">Carga del día (kg)</label>
                  <input
                    type="number"
                    value={warmupTarget}
                    onChange={e => setWarmupTarget(e.target.value)}
                    className="w-full bg-slate-800 border border-slate-700 rounded-xl px-3 py-2 text-white font-mono font-bold text-xs"
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-bold text-slate-400 uppercase mb-1">Protocolo</label>
                  <select
                    value={warmupType}
                    onChange={e => setWarmupType(e.target.value)}
                    className="w-full bg-slate-800 border border-slate-700 rounded-xl px-2.5 py-2 text-white text-xs font-bold"
                  >
                    <option value="strength">Fuerza (Sent/Banca)</option>
                    <option value="olympic">Olímpico / MD</option>
                  </select>
                </div>
              </div>

              <div className="space-y-1.5 max-h-56 overflow-y-auto custom-scrollbar pr-1">
                {warmupSteps.map((s, idx) => (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => setTargetWeight(String(s.kg))}
                    className={`w-full flex items-center justify-between px-3 py-2 rounded-xl text-xs border transition-colors ${
                      s.highlight
                        ? 'bg-emerald-950/40 border-emerald-500/40 text-emerald-300 font-black'
                        : 'bg-slate-800/60 border-slate-800 text-slate-200 hover:border-slate-700'
                    }`}
                    title="Toca para cargar en el visualizador de discos"
                  >
                    <span>
                      {s.label} {s.pct > 0 ? <span className="text-slate-400 font-mono">({s.pct}%)</span> : ''}
                    </span>
                    <span className="font-mono font-bold">
                      {s.kg} kg × {s.reps}
                    </span>
                  </button>
                ))}
              </div>
              <p className="text-[10px] text-slate-500 mt-2">
                Toca cualquier serie para ver sus discos en la barra.
              </p>
            </div>
          </div>
        </div>
      )}

      {/* ==================== TAB 2: 1RM ESTIMADO, RPE/RIR Y CONVERSOR KG/LB ==================== */}
      {activeTab === 'rm_rpe' && (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {/* Calculadora de 1RM Estimado */}
          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6 shadow-xl space-y-4">
            <div className="flex items-center gap-2.5 text-red-400 font-bold">
              <Calculator className="w-5 h-5" />
              <h4 className="text-white text-base">Calculadora de 1RM Estimado</h4>
            </div>
            <p className="text-xs text-slate-400">
              Estima tu máximo a partir de una serie submáxima pesada (sin llegar a 1RM directo).
            </p>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-[10px] font-bold text-slate-400 uppercase mb-1">Peso levantado (kg)</label>
                <input
                  type="number"
                  value={estWeight}
                  onChange={e => setEstWeight(e.target.value)}
                  className="w-full bg-slate-800 border border-slate-700 rounded-xl px-3 py-2 text-white font-mono font-bold text-sm"
                />
              </div>
              <div>
                <label className="block text-[10px] font-bold text-slate-400 uppercase mb-1">Repeticiones</label>
                <input
                  type="number"
                  min={1}
                  max={20}
                  value={estReps}
                  onChange={e => setEstReps(e.target.value)}
                  className="w-full bg-slate-800 border border-slate-700 rounded-xl px-3 py-2 text-white font-mono font-bold text-sm"
                />
              </div>
            </div>

            {rmEstimates && (
              <div className="space-y-2 pt-1">
                <div className="p-3.5 rounded-xl bg-red-950/30 border border-red-500/40 text-center">
                  <span className="text-[10px] font-bold uppercase text-red-300 block">1RM Promedio Científico</span>
                  <span className="text-3xl font-mono font-black text-white">{rmEstimates.avg} kg</span>
                </div>
                <div className="grid grid-cols-3 gap-2 text-center text-xs">
                  <div className="p-2 rounded-xl bg-slate-950 border border-slate-800">
                    <span className="text-[10px] text-slate-400 block">Epley</span>
                    <span className="font-mono font-bold text-sky-300">{rmEstimates.epley} kg</span>
                  </div>
                  <div className="p-2 rounded-xl bg-slate-950 border border-slate-800">
                    <span className="text-[10px] text-slate-400 block">Brzycki</span>
                    <span className="font-mono font-bold text-emerald-300">{rmEstimates.brzycki} kg</span>
                  </div>
                  <div className="p-2 rounded-xl bg-slate-950 border border-slate-800">
                    <span className="text-[10px] text-slate-400 block">Lombardi</span>
                    <span className="font-mono font-bold text-amber-300">{rmEstimates.lombardi} kg</span>
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Conversor RPE / RIR -> %1RM y Kilos */}
          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6 shadow-xl space-y-4">
            <div className="flex items-center gap-2.5 text-amber-400 font-bold">
              <Gauge className="w-5 h-5" />
              <h4 className="text-white text-base">Autorregulación RPE / RIR</h4>
            </div>
            <p className="text-xs text-slate-400">
              Convierte esfuerzo percibido (RPE) y repeticiones en reserva (RIR) a %1RM y kilos exactos.
            </p>

            <div className="grid grid-cols-3 gap-2.5">
              <div>
                <label className="block text-[10px] font-bold text-slate-400 uppercase mb-1">1RM (kg)</label>
                <input
                  type="number"
                  value={rpeRM}
                  onChange={e => setRpeRM(e.target.value)}
                  className="w-full bg-slate-800 border border-slate-700 rounded-xl px-2.5 py-2 text-white font-mono font-bold text-xs"
                />
              </div>
              <div>
                <label className="block text-[10px] font-bold text-slate-400 uppercase mb-1">Reps</label>
                <select
                  value={rpeReps}
                  onChange={e => setRpeReps(Number(e.target.value))}
                  className="w-full bg-slate-800 border border-slate-700 rounded-xl px-2 py-2 text-white font-mono font-bold text-xs"
                >
                  {[1, 2, 3, 4, 5, 6, 8, 10].map(r => (
                    <option key={r} value={r}>{r} rep{r > 1 ? 's' : ''}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-[10px] font-bold text-slate-400 uppercase mb-1">RPE (RIR)</label>
                <select
                  value={rpeTarget}
                  onChange={e => setRpeTarget(parseFloat(e.target.value))}
                  className="w-full bg-slate-800 border border-slate-700 rounded-xl px-2 py-2 text-white font-mono font-bold text-xs"
                >
                  {[10, 9.5, 9, 8.5, 8, 7.5, 7, 6.5].map(v => (
                    <option key={v} value={v}>RPE {v} (RIR {(10 - v).toFixed(1).replace('.0', '')})</option>
                  ))}
                </select>
              </div>
            </div>

            <div className="p-4 rounded-xl bg-amber-950/30 border border-amber-500/40 flex items-center justify-between">
              <div>
                <span className="text-[10px] font-bold uppercase text-amber-300 block">Intensidad Equivalente</span>
                <span className="text-2xl font-mono font-black text-amber-400">{rpePct}% 1RM</span>
              </div>
              <div className="text-right">
                <span className="text-[10px] font-bold uppercase text-slate-400 block">Carga Sugerida</span>
                <span className="text-2xl font-mono font-black text-white">{rpeKg} kg</span>
              </div>
            </div>
          </div>

          {/* Conversor Rápido kg <-> lb */}
          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6 shadow-xl space-y-4">
            <div className="flex items-center gap-2.5 text-sky-400 font-bold">
              <ArrowLeftRight className="w-5 h-5" />
              <h4 className="text-white text-base">Conversor Rápido kg / lb</h4>
            </div>
            <p className="text-xs text-slate-400">
              Útil para gimnasios con discos en libras o referencias internacionales (1 kg = 2.20462 lb).
            </p>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-[10px] font-bold text-sky-400 uppercase mb-1">Kilogramos (kg)</label>
                <input
                  type="number"
                  value={convKg}
                  onChange={e => {
                    const val = e.target.value;
                    setConvKg(val);
                    const n = parseFloat(val);
                    setConvLb(Number.isFinite(n) ? (n * 2.20462).toFixed(1) : '');
                  }}
                  className="w-full bg-slate-800 border border-slate-700 rounded-xl px-3 py-2 text-white font-mono font-bold text-sm"
                />
              </div>
              <div>
                <label className="block text-[10px] font-bold text-emerald-400 uppercase mb-1">Libras (lb)</label>
                <input
                  type="number"
                  value={convLb}
                  onChange={e => {
                    const val = e.target.value;
                    setConvLb(val);
                    const n = parseFloat(val);
                    setConvKg(Number.isFinite(n) ? (n / 2.20462).toFixed(1) : '');
                  }}
                  className="w-full bg-slate-800 border border-slate-700 rounded-xl px-3 py-2 text-white font-mono font-bold text-sm"
                />
              </div>
            </div>

            <div className="space-y-2 pt-1">
              <div className="grid grid-cols-4 gap-1.5">
                {[45, 135, 225, 315].map(lb => (
                  <button
                    key={lb}
                    type="button"
                    onClick={() => {
                      setConvLb(String(lb));
                      setConvKg((lb / 2.20462).toFixed(1));
                    }}
                    className="py-1.5 rounded-lg bg-slate-800 hover:bg-emerald-600/25 border border-slate-700/70 hover:border-emerald-500/40 text-[11px] font-mono font-bold text-emerald-300 hover:text-white transition-colors"
                  >
                    {lb} lb
                  </button>
                ))}
              </div>
              <div className="grid grid-cols-4 gap-1.5">
                {[20, 60, 100, 140].map(kg => (
                  <button
                    key={kg}
                    type="button"
                    onClick={() => {
                      setConvKg(String(kg));
                      setConvLb((kg * 2.20462).toFixed(1));
                    }}
                    className="py-1.5 rounded-lg bg-slate-800 hover:bg-sky-600/25 border border-slate-700/70 hover:border-sky-500/40 text-[11px] font-mono font-bold text-sky-300 hover:text-white transition-colors"
                  >
                    {kg} kg
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ==================== TAB 3: SINCLAIR (HALTEROFILIA) & DOTS (POWERLIFTING) ==================== */}
      {activeTab === 'scores' && (
        <div className="space-y-4">
          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4 flex flex-wrap items-center gap-4">
            <div className="flex items-center gap-2 text-amber-400 font-bold text-xs uppercase">
              <Scale className="w-4 h-4" />
              <span>Datos del Atleta:</span>
            </div>
            <div className="flex items-center gap-1.5 bg-slate-950 p-1 rounded-xl border border-slate-800">
              {[
                { id: 'M', label: 'Masculino' },
                { id: 'F', label: 'Femenino' }
              ].map(s => (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => setScoreSex(s.id)}
                  className={`px-3 py-1 rounded-lg text-xs font-bold ${
                    scoreSex === s.id ? 'bg-red-600 text-white' : 'text-slate-400 hover:text-white'
                  }`}
                >
                  {s.label}
                </button>
              ))}
            </div>
            <div className="flex items-center gap-2 text-xs">
              <span className="text-slate-400 font-bold">Peso Corporal (kg):</span>
              <input
                type="number"
                value={scoreBw}
                onChange={e => setScoreBw(e.target.value)}
                className="w-24 bg-slate-800 border border-slate-700 rounded-xl px-3 py-1.5 text-white font-mono font-bold"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6 items-stretch">
            {/* Sinclair Halterofilia */}
            <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6 shadow-xl flex flex-col justify-between gap-4">
              <div className="space-y-4">
                <div className="flex items-center gap-2 text-amber-400 font-bold">
                  <Trophy className="w-5 h-5" />
                  <h4 className="text-white text-base">Puntuación Sinclair (Halterofilia IWF)</h4>
                </div>
                <p className="text-xs text-slate-400 min-h-[32px]">
                  Compara el Total Olímpico (Arranque + Envión) ajustado por peso corporal con los coeficientes oficiales IWF.
                </p>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[10px] font-bold text-slate-400 uppercase mb-1">Arranque (kg)</label>
                    <input
                      type="number"
                      value={olySnatch}
                      onChange={e => setOlySnatch(e.target.value)}
                      className="w-full bg-slate-800 border border-slate-700 rounded-xl px-3 py-2 text-white font-mono font-bold text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] font-bold text-slate-400 uppercase mb-1">Envión (kg)</label>
                    <input
                      type="number"
                      value={olyCleanJerk}
                      onChange={e => setOlyCleanJerk(e.target.value)}
                      className="w-full bg-slate-800 border border-slate-700 rounded-xl px-3 py-2 text-white font-mono font-bold text-sm"
                    />
                  </div>
                </div>
              </div>
              <div className="p-4 rounded-xl bg-amber-950/30 border border-amber-500/40 flex items-center justify-between mt-auto">
                <div>
                  <span className="text-[10px] uppercase font-bold text-slate-400 block">Total Olímpico</span>
                  <span className="text-xl font-mono font-black text-white">{olyTotal} kg</span>
                </div>
                <div className="text-right">
                  <span className="text-[10px] uppercase font-bold text-amber-300 block">Puntos Sinclair</span>
                  <span className="text-3xl font-mono font-black text-amber-400">{sinclairScore}</span>
                </div>
              </div>
            </div>

            {/* DOTS Powerlifting */}
            <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6 shadow-xl flex flex-col justify-between gap-4">
              <div className="space-y-4">
                <div className="flex items-center gap-2 text-sky-400 font-bold">
                  <Trophy className="w-5 h-5" />
                  <h4 className="text-white text-base">Puntuación DOTS (Powerlifting)</h4>
                </div>
                <p className="text-xs text-slate-400 min-h-[32px]">
                  Índice internacional de fuerza relativa para Sentadilla + Press Banca + Peso Muerto.
                </p>
                <div className="grid grid-cols-3 gap-2.5">
                  <div>
                    <label className="block text-[10px] font-bold text-slate-400 uppercase mb-1">Sentadilla</label>
                    <input
                      type="number"
                      value={plSquat}
                      onChange={e => setPlSquat(e.target.value)}
                      className="w-full bg-slate-800 border border-slate-700 rounded-xl px-2.5 py-2 text-white font-mono font-bold text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] font-bold text-slate-400 uppercase mb-1">Banca</label>
                    <input
                      type="number"
                      value={plBench}
                      onChange={e => setPlBench(e.target.value)}
                      className="w-full bg-slate-800 border border-slate-700 rounded-xl px-2.5 py-2 text-white font-mono font-bold text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] font-bold text-slate-400 uppercase mb-1">Peso Muerto</label>
                    <input
                      type="number"
                      value={plDeadlift}
                      onChange={e => setPlDeadlift(e.target.value)}
                      className="w-full bg-slate-800 border border-slate-700 rounded-xl px-2.5 py-2 text-white font-mono font-bold text-sm"
                    />
                  </div>
                </div>
              </div>
              <div className="p-4 rounded-xl bg-sky-950/30 border border-sky-500/40 flex items-center justify-between mt-auto">
                <div>
                  <span className="text-[10px] uppercase font-bold text-slate-400 block">Total 3 Básicos</span>
                  <span className="text-xl font-mono font-black text-white">{plTotal} kg</span>
                </div>
                <div className="text-right">
                  <span className="text-[10px] uppercase font-bold text-sky-300 block">Puntos DOTS</span>
                  <span className="text-3xl font-mono font-black text-sky-400">{dotsScore}</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ==================== TAB 4: PRESCRIPTOR ZONAS VBT ==================== */}
      {activeTab === 'vbt' && (
        <div className="space-y-6">
          {/* Escala DLP (Velocidad Pico VP) */}
          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6 space-y-4">
            <div className="flex items-center gap-2.5 text-amber-400 font-bold">
              <Target className="w-5 h-5" />
              <h4 className="text-white text-base">Zonas DLP / Halterofilia — Velocidad Pico (VP)</h4>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-3">
              {[
                { title: 'Fuerza Máxima / 1RM', range: '< 1.70 m/s', load: '> 90% 1RM', color: 'text-red-400', desc: 'Umbral límite en recepción de Arranque/Cargada.' },
                { title: 'Fuerza-Potencia', range: '1.70 – 2.00 m/s', load: '80 – 90% 1RM', color: 'text-orange-400', desc: 'Cargas competitivas altas DLP.' },
                { title: 'Potencia Máxima', range: '2.00 – 2.35 m/s', load: '70 – 80% 1RM', color: 'text-amber-400', desc: 'Pico de potencia mecánica en el 2do tirón.' },
                { title: 'Velocidad-Potencia', range: '2.35 – 2.75 m/s', load: '55 – 70% 1RM', color: 'text-sky-400', desc: 'Aceleración explosiva y técnica rápida.' },
                { title: 'Balístico / Velocidad', range: '> 2.75 m/s', load: '< 55% 1RM', color: 'text-emerald-400', desc: 'Máxima velocidad de barra y RFD.' }
              ].map(z => (
                <div key={z.title} className="bg-slate-950 border border-slate-800 p-3.5 rounded-xl space-y-1">
                  <span className={`text-[11px] font-black uppercase block ${z.color}`}>{z.title}</span>
                  <span className="text-sm font-mono font-black text-white block">{z.range}</span>
                  <span className="text-[10px] font-bold text-slate-400 block">{z.load}</span>
                  <p className="text-[11px] text-slate-400 leading-snug pt-1">{z.desc}</p>
                </div>
              ))}
            </div>
          </div>

          {/* Escala Ley de Hill (Velocidad Media Propulsiva VMP) */}
          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6 space-y-4">
            <div className="flex items-center gap-2.5 text-sky-400 font-bold">
              <Target className="w-5 h-5" />
              <h4 className="text-white text-base">Zonas Fuerza Tradicional (Ley de Hill) — Velocidad Media (VMP)</h4>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-3">
              {[
                { title: 'Fuerza Máxima', range: '< 0.50 m/s', load: '> 85% 1RM', color: 'text-red-400', desc: 'Tensión mecánica máxima (Sentadilla/Banca).' },
                { title: 'Fuerza-Velocidad', range: '0.50 – 0.75 m/s', load: '70 – 85% 1RM', color: 'text-orange-400', desc: 'Cargas altas con máxima intención.' },
                { title: 'Potencia Máxima', range: '0.75 – 1.00 m/s', load: '50 – 70% 1RM', color: 'text-amber-400', desc: 'Zona óptima de potencia en fuerza.' },
                { title: 'Velocidad-Fuerza', range: '1.00 – 1.30 m/s', load: '35 – 50% 1RM', color: 'text-sky-400', desc: 'Velocidad dominante con carga ligera.' },
                { title: 'Velocidad / Balístico', range: '> 1.30 m/s', load: '< 35% 1RM', color: 'text-emerald-400', desc: 'Máxima tasa de desarrollo de fuerza (RFD).' }
              ].map(z => (
                <div key={z.title} className="bg-slate-950 border border-slate-800 p-3.5 rounded-xl space-y-1">
                  <span className={`text-[11px] font-black uppercase block ${z.color}`}>{z.title}</span>
                  <span className="text-sm font-mono font-black text-white block">{z.range}</span>
                  <span className="text-[10px] font-bold text-slate-400 block">{z.load}</span>
                  <p className="text-[11px] text-slate-400 leading-snug pt-1">{z.desc}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Modal de Inventario de Discos */}
      <PlateInventoryModal
        isOpen={isInventoryModalOpen}
        onClose={() => setIsInventoryModalOpen(false)}
        currentInventory={userInventory}
        onSaveInventory={handleSaveInventory}
      />
    </div>
  );
};
