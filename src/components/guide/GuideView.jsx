// src/components/guide/GuideView.jsx
import React, { useState } from 'react';
import {
  HelpCircle,
  FlaskConical,
  BookOpen,
  LayoutDashboard,
  Users,
  Dumbbell,
  TrendingUp,
  Zap,
  Calendar,
  BarChart2,
  Wrench,
  Activity,
  Award,
  Scale,
  AlertTriangle
} from 'lucide-react';

const GUIDE_MODULES = [
  {
    icon: LayoutDashboard,
    color: 'text-red-500',
    bg: 'bg-red-500/10',
    title: 'Dashboard Command Center',
    desc: 'Monitorea rachas activas, adherencia de los últimos 7 y 30 días, alertas de meseta (+45 días sin cargas ≥90% 1RM) y récords recientes.'
  },
  {
    icon: Users,
    color: 'text-sky-400',
    bg: 'bg-sky-500/10',
    title: 'Atletas, Cuadrillas & Categorías IWF',
    desc: 'Gestiona perfiles con sexo, peso corporal, categoría IWF vigente (2026/LA28), edad para coeficiente Meltzer-Faber e informes PDF 8D.'
  },
  {
    icon: Dumbbell,
    color: 'text-orange-400',
    bg: 'bg-orange-500/10',
    title: 'Biblioteca DLP / Hill / Balístico',
    desc: 'Catálogo de ejercicios con clasificación de transferencia neuromuscular, variantes olímpicas, empuje, tracción y saltos.'
  },
  {
    icon: TrendingUp,
    color: 'text-emerald-400',
    bg: 'bg-emerald-500/10',
    title: '1RM & Calculadora de Barra IWF',
    desc: 'Cálculo automático con Brzycki (1993), seguimiento de progresión histórica y carga exacta de discos IWF por lado.'
  },
  {
    icon: Zap,
    color: 'text-amber-400',
    bg: 'bg-amber-500/10',
    title: 'Potencia & VBT Lab',
    desc: 'Registra velocidad media/pico en m/s desde VBT Lab o manualmente, alturas CMJ y calcula fuerza relativa al peso corporal.'
  },
  {
    icon: Calendar,
    color: 'text-indigo-400',
    bg: 'bg-indigo-500/10',
    title: 'Sesiones & Plantillas',
    desc: 'Planifica y registra sesiones diarias con fecha local exacta, RPE, volumen, asistencia y duplicación rápida de microciclos.'
  },
  {
    icon: BarChart2,
    color: 'text-cyan-400',
    bg: 'bg-cyan-500/10',
    title: 'Análisis, Bosco & Radar 8D',
    desc: 'Visualiza perfil Fuerza-Velocidad, saltos de Bosco, progresión 1RM y comparación temporal del Radar 8D (Base, 90d, 180d).'
  },
  {
    icon: Wrench,
    color: 'text-purple-400',
    bg: 'bg-purple-500/10',
    title: 'Utilidades, Logros & Compartir',
    desc: 'Conversor kg/lb, cronómetro EMOM/Tabata, insignias de rendimiento, compartir app y envío de informes PDF por WhatsApp.'
  }
];

const VBT_ZONES = [
  { range: '< 0.50 m/s', zone: 'Fuerza Máxima', stimulus: 'Reclutamiento máximo de unidades motoras y adaptación neural (~85–100% 1RM).', color: 'text-red-400' },
  { range: '0.50 – 0.75 m/s', zone: 'Fuerza – Velocidad', stimulus: 'Desarrollo de fuerza dinámica alta y tasa de desarrollo de fuerza (RFD).', color: 'text-orange-400' },
  { range: '0.75 – 1.00 m/s', zone: 'Potencia Óptima', stimulus: 'Zona de máxima producción de potencia mecánica en levantamientos olímpicos.', color: 'text-amber-400' },
  { range: '1.00 – 1.30 m/s', zone: 'Velocidad – Fuerza', stimulus: 'Transferencia rápida hacia gestos deportivos explosivos y derivados de envión.', color: 'text-emerald-400' },
  { range: '≥ 1.30 m/s', zone: 'Balístico / Velocidad', stimulus: 'Máxima velocidad de ejecución y expresión elástico-reactiva.', color: 'text-sky-400' }
];

const MELTZER_FABER_TABLE = [
  { age: '≤ 17', factor: '1.000', bonus: '0%', note: 'Categoría formativa (sin multiplicador artificial)' },
  { age: '18 – 30', factor: '1.000', bonus: '0%', note: 'Referencia Senior / Pico fisiológico' },
  { age: '35 (M35)', factor: '1.072', bonus: '+7.2%', note: 'Inicio ajuste Masters IWF' },
  { age: '40 (M40)', factor: '1.135', bonus: '+13.5%', note: 'Interpolación anual IWF Masters' },
  { age: '45 (M45)', factor: '1.203', bonus: '+20.3%', note: 'Compensación declive fibras Tipo IIx' },
  { age: '50 (M50)', factor: '1.279', bonus: '+27.9%', note: 'Ajuste competitivo oficial IWF' },
  { age: '55 (M55)', factor: '1.385', bonus: '+38.5%', note: 'Ajuste competitivo oficial IWF' },
  { age: '60 (M60)', factor: '1.514', bonus: '+51.4%', note: 'Ajuste competitivo oficial IWF' },
  { age: '65 (M65)', factor: '1.663', bonus: '+66.3%', note: 'Ajuste competitivo oficial IWF' },
  { age: '70+ (M70)', factor: '1.867', bonus: '+86.7%', note: 'Tope tabla de anclaje Meltzer-Faber' }
];

export const GuideView = () => {
  const [activeTab, setActiveTab] = useState('science');

  return (
    <div className="space-y-6 animate-fade-in pb-12">
      {/* Cabecera */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-black text-white flex items-center gap-2.5">
            {activeTab === 'science' ? (
              <FlaskConical className="w-7 h-7 text-emerald-400" />
            ) : (
              <HelpCircle className="w-7 h-7 text-red-500" />
            )}
            <span>Guía & Fundamentos Científicos</span>
          </h2>
          <p className="text-slate-400 text-sm mt-1">
            Manual operativo del sistema y respaldo metodológico de cada métrica y fórmula.
          </p>
        </div>

        {/* Selector de Pestaña */}
        <div className="grid grid-cols-2 bg-slate-900/90 border border-slate-800 p-1 rounded-2xl shrink-0">
          <button
            type="button"
            onClick={() => setActiveTab('science')}
            className={`flex items-center justify-center gap-2 px-4 py-2 rounded-xl text-xs font-bold transition-all whitespace-nowrap ${
              activeTab === 'science'
                ? 'bg-emerald-600 text-white shadow-lg shadow-emerald-950/40'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            <FlaskConical className="w-4 h-4 shrink-0" />
            <span>Ciencia & Fórmulas</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('guide')}
            className={`flex items-center justify-center gap-2 px-4 py-2 rounded-xl text-xs font-bold transition-all whitespace-nowrap ${
              activeTab === 'guide'
                ? 'bg-red-600 text-white shadow-lg shadow-red-950/40'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            <BookOpen className="w-4 h-4 shrink-0" />
            <span>Manual de Uso</span>
          </button>
        </div>
      </div>

      {activeTab === 'guide' ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
          {GUIDE_MODULES.map((mod, idx) => {
            const Icon = mod.icon;
            return (
              <div
                key={idx}
                className="bg-slate-900/80 border border-slate-800/80 rounded-2xl p-5 hover:border-slate-700 transition-colors"
              >
                <div className={`w-10 h-10 rounded-xl ${mod.bg} flex items-center justify-center mb-3`}>
                  <Icon className={`w-5 h-5 ${mod.color}`} />
                </div>
                <h3 className="text-sm font-bold text-white mb-1.5">{mod.title}</h3>
                <p className="text-xs text-slate-400 leading-relaxed">{mod.desc}</p>
              </div>
            );
          })}
        </div>
      ) : (
        <div className="space-y-6">
          {/* 1. Factor Edad Meltzer-Faber */}
          <div className="bg-slate-900/80 border border-slate-800/80 rounded-2xl p-5 sm:p-6 space-y-4">
            <div className="flex items-start justify-between gap-3 flex-wrap">
              <div>
                <h3 className="text-base font-black text-white flex items-center gap-2">
                  <Award className="w-5 h-5 text-amber-400 shrink-0" />
                  <span>Ajuste por Edad Oficial IWF Masters (Coeficiente Meltzer-Faber)</span>
                </h3>
                <p className="text-xs text-slate-400 mt-1 leading-relaxed">
                  El índice 8D y las comparativas de rendimiento no usan bonificaciones arbitrarias: aplican la tabla oficial{' '}
                  <strong className="text-slate-200">Meltzer-Faber de la Federación Internacional de Halterofilia (IWF Masters)</strong>{' '}
                  con interpolación lineal año a año desde los 30 años.
                </p>
              </div>
              <span className="text-[11px] font-mono font-bold px-3 py-1 rounded-full bg-amber-500/10 text-amber-400 border border-amber-500/20">
                IWF Masters Standard
              </span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
              <div className="bg-slate-950/70 border border-slate-800/80 rounded-xl p-4 space-y-2">
                <p className="font-bold text-emerald-400 uppercase tracking-wider text-[11px]">Base Fisiológica (Fuerza, Saltos & Potencia)</p>
                <p className="text-slate-300 leading-relaxed">
                  A partir de los 30 años ocurre una reducción gradual de masa muscular rápida (fibras Tipo IIx), reclutamiento neural máximo y tasa de desarrollo de fuerza (RFD), afectando tanto la fuerza máxima como la potencia de salto vertical (~0.9%–1.2% anual según <strong className="text-white">Bosco & Komi, 1980</strong>; <strong className="text-white">Runge et al., 2004</strong>; <strong className="text-white">WMA Masters</strong>). Por coherencia, el coeficiente unificado Meltzer-Faber normaliza el Radar 8D y los logros de fuerza, halterofilia, salto CMJ, potencia Sayers (W/kg) y velocidad VBT, manteniendo intactos los valores físicos brutos (kg, cm, W, m/s e Índice de Elasticidad).
                </p>
              </div>
              <div className="bg-slate-950/70 border border-slate-800/80 rounded-xl p-4 space-y-2">
                <p className="font-bold text-sky-400 uppercase tracking-wider text-[11px]">Menores de 18 años (Juveniles)</p>
                <p className="text-slate-300 leading-relaxed">
                  En atletas menores de 18 años se mantiene el factor neutro <code className="text-white font-mono">1.000 (0%)</code>. En etapas formativas la prioridad es la eficiencia técnica, la fuerza relativa y la progresión segura, sin inflar artificialmente los puntajes de potencia absoluta.
                </p>
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
              {MELTZER_FABER_TABLE.map((row) => (
                <div key={row.age} className="bg-slate-950/80 border border-slate-800 rounded-xl p-2.5">
                  <div className="flex items-center justify-between gap-1">
                    <span className="text-xs font-black text-white">{row.age}</span>
                    <span className="text-[11px] font-mono font-bold text-amber-400">{row.bonus}</span>
                  </div>
                  <p className="text-[11px] font-mono text-emerald-400 mt-0.5">Factor {row.factor}</p>
                  <p className="text-[10px] text-slate-500 mt-1 leading-tight">{row.note}</p>
                </div>
              ))}
            </div>
          </div>

          {/* 2. VBT + Brzycki + Bosco */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* VBT */}
            <div className="bg-slate-900/80 border border-slate-800/80 rounded-2xl p-5 sm:p-6 space-y-4">
              <h3 className="text-base font-black text-white flex items-center gap-2">
                <Zap className="w-5 h-5 text-red-500 shrink-0" />
                <span>Entrenamiento Basado en Velocidad (VBT)</span>
              </h3>
              <p className="text-xs text-slate-400 leading-relaxed">
                Basado en <strong className="text-slate-200">González-Badillo & Sánchez-Medina (2010)</strong> y{' '}
                <strong className="text-slate-200">Weakley et al. (2021)</strong>: la velocidad media propulsiva de la barra predice con alta precisión el porcentaje real de 1RM diario y la fatiga neuromuscular aguda.
              </p>
              <div className="space-y-2">
                {VBT_ZONES.map((z) => (
                  <div key={z.zone} className="bg-slate-950/70 border border-slate-800/80 rounded-xl p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-1.5">
                    <div>
                      <span className={`text-xs font-black ${z.color}`}>{z.zone}</span>
                      <p className="text-[11px] text-slate-400">{z.stimulus}</p>
                    </div>
                    <span className="text-xs font-mono font-bold text-white bg-slate-900 px-2.5 py-1 rounded-lg border border-slate-800 shrink-0 self-start sm:self-center">
                      {z.range}
                    </span>
                  </div>
                ))}
              </div>
            </div>

            {/* Brzycki + Bosco + Plateau */}
            <div className="space-y-6">
              <div className="bg-slate-900/80 border border-slate-800/80 rounded-2xl p-5 sm:p-6 space-y-3">
                <h3 className="text-base font-black text-white flex items-center gap-2">
                  <TrendingUp className="w-5 h-5 text-emerald-400 shrink-0" />
                  <span>Estimación de 1RM — Fórmula de Brzycki (1993)</span>
                </h3>
                <div className="bg-slate-950 border border-slate-800 rounded-xl p-3 font-mono text-xs text-emerald-400 text-center">
                  1RM = Peso / (1.0278 − 0.0278 × Repeticiones)
                </div>
                <p className="text-xs text-slate-400 leading-relaxed">
                  Validada para rangos de <strong className="text-slate-200">1 a 10 repeticiones al fallo técnico</strong> en ejercicios multiarticulares (sentadilla, press, tirones). A partir de 11+ repeticiones la fatiga metabólica reduce la precisión predictiva de cualquier ecuación lineal.
                </p>
              </div>

              <div className="bg-slate-900/80 border border-slate-800/80 rounded-2xl p-5 sm:p-6 space-y-3">
                <h3 className="text-base font-black text-white flex items-center gap-2">
                  <Activity className="w-5 h-5 text-amber-400 shrink-0" />
                  <span>Test de Bosco (CMJ, 1983) & Detector de Meseta (+45d)</span>
                </h3>
                <p className="text-xs text-slate-400 leading-relaxed">
                  El <strong className="text-slate-200">Countermovement Jump (CMJ)</strong> mide el ciclo estiramiento-acortamiento (CEA) y actúa como marcador objetivo de disponibilidad neuromuscular (readiness). Una caída sostenida del CMJ promedio anticipa sobreentrenamiento antes de que caiga el 1RM.
                </p>
                <div className="bg-amber-500/10 border border-amber-500/20 rounded-xl p-3 flex items-start gap-2.5">
                  <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
                  <p className="text-[11px] text-slate-300 leading-relaxed">
                    <strong className="text-amber-400">Alerta de Plateau (+45 días):</strong> detecta atletas activos que llevan más de 45 días sin registrar un nuevo récord ni estímulos pesados (≥90% de su 1RM actual), evitando estancamientos silenciosos en el microciclo.
                  </p>
                </div>
              </div>
            </div>
          </div>

          {/* 3. Categorías IWF + Radar 8D */}
          <div className="bg-slate-900/80 border border-slate-800/80 rounded-2xl p-5 sm:p-6 space-y-4">
            <h3 className="text-base font-black text-white flex items-center gap-2">
              <Scale className="w-5 h-5 text-sky-400 shrink-0" />
              <span>Categorías Oficiales IWF (Vigentes 2026 / Ciclo LA28) & Radar 8D</span>
            </h3>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
              <div className="bg-slate-950/70 border border-slate-800/80 rounded-xl p-4 space-y-2">
                <p className="font-bold text-sky-400 uppercase tracking-wider text-[11px]">Masculino (* Olímpicas LA28)</p>
                <p className="font-mono text-slate-200">60 kg • 65* kg • 70 kg • 75* kg • 85* kg • 95* kg • 110* kg • +110* kg</p>
                <p className="font-bold text-pink-400 uppercase tracking-wider text-[11px] pt-2">Femenino (* Olímpicas LA28)</p>
                <p className="font-mono text-slate-200">49 kg • 53* kg • 57 kg • 61* kg • 69* kg • 77* kg • 86* kg • +86* kg</p>
              </div>
              <div className="bg-slate-950/70 border border-slate-800/80 rounded-xl p-4 space-y-2">
                <p className="font-bold text-red-400 uppercase tracking-wider text-[11px]">Arquitectura del Radar 8D (0 – 100 pts)</p>
                <p className="text-slate-300 leading-relaxed">
                  Evalúa de forma balanceada 8 dimensiones independientes: <strong className="text-white">Sentadilla Posterior</strong>, <strong className="text-white">Sentadilla Anterior</strong>, <strong className="text-white">Empuje Superior</strong>, <strong className="text-white">Cargada (Clean)</strong>, <strong className="text-white">Arranque (Snatch)</strong>, <strong className="text-white">CMJ Promedio</strong>, <strong className="text-white">Fuerza Relativa (kg/kg)</strong> y <strong className="text-white">Velocidad VBT</strong>, ponderando la carga por el coeficiente etario Meltzer-Faber.
                </p>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
