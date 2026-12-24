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
  AlertTriangle,
  HeartPulse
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
    title: 'Potencia, Video VBT & Saltos',
    desc: 'Registra velocidad media/pico en m/s manualmente o analizando video cuadro a cuadro (barra y saltos CMJ/SJ/Drop Jump) con guardado directo al atleta.'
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
  },
  {
    icon: HeartPulse,
    color: 'text-emerald-400',
    bg: 'bg-emerald-500/10',
    title: 'Wellness, Readiness %, AU & ACWR',
    desc: 'Check-in diario de 15s (sueño, energía, estrés, DOMS, ánimo), dolor EVA 0–10 de rodilla/hombro y control de carga interna (sRPE × min = AU).'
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

const SCIENTIFIC_STUDIES = [
  {
    id: 'gb2010',
    topic: 'vbt',
    topicLabel: 'VBT & Carga-Velocidad',
    authors: 'González-Badillo, J. J. & Sánchez-Medina, L. (2010)',
    journal: 'International Journal of Sports Medicine, 31(5), 347–352',
    title: 'Movement velocity as a measure of loading intensity in resistance training',
    finding: 'Demuestra la relación lineal casi perfecta (R² > 0.97) entre la velocidad media propulsiva y el % 1RM, permitiendo estimar la fuerza máxima diaria sin llegar al fallo.',
    appUse: 'Sustenta los perfiles Carga-Velocidad (F-V), umbrales MVT y objetivos de velocidad en Mesociclos.'
  },
  {
    id: 'pb2017',
    topic: 'vbt',
    topicLabel: 'VBT & Carga-Velocidad',
    authors: 'Pareja-Blanco, F., Rodríguez-Rosell, D., Sánchez-Medina, L. et al. (2017)',
    journal: 'Scandinavian Journal of Medicine & Science in Sports, 27(7), 724–735',
    title: 'Effects of velocity loss during resistance training on athletic performance, strength gains and muscle adaptations',
    finding: 'Detener la serie al 20% de pérdida de velocidad produce mayores ganancias en salto vertical CMJ y sprint con la mitad de fatiga que entrenar al 40% de pérdida.',
    appUse: 'Respalda las zonas de velocidad de potencia/velocidad en VBT y la dosificación sin fatiga excesiva para vóleibol.'
  },
  {
    id: 'jf2014',
    topic: 'vbt',
    topicLabel: 'VBT & Carga-Velocidad',
    authors: 'Jovanović, M. & Flanagan, E. P. (2014)',
    journal: 'Journal of Australian Strength and Conditioning, 22(2), 58–69',
    title: 'Researched applications of velocity based strength training',
    finding: 'Establece las zonas prácticas de velocidad (Fuerza Máxima <0.50 m/s, Fuerza-Velocidad 0.75–1.00 m/s, Velocidad-Fuerza >1.00 m/s) y el perfil individualizado.',
    appUse: 'Define los umbrales de color VBT y las etiquetas de zona en Análisis y Potencia.'
  },
  {
    id: 'bosco1983',
    topic: 'salto',
    topicLabel: 'Salto & Vóleibol',
    authors: 'Bosco, C., Luhtanen, P. & Komi, P. V. (1983)',
    journal: 'European Journal of Applied Physiology, 50(2), 273–282',
    title: 'A simple method for measurement of mechanical power in jumping',
    finding: 'Define la batería de saltos SJ, CMJ y Abalakov y el Índice de Elasticidad (CMJ vs SJ) para cuantificar el ciclo estiramiento-acortamiento (CEA).',
    appUse: 'Fundamenta el módulo Potencia & Salto (Bosco) y el logro Resorte Elástico (≥15%).'
  },
  {
    id: 'sayers1999',
    topic: 'salto',
    topicLabel: 'Salto & Vóleibol',
    authors: 'Sayers, S. P., Harackiewicz, D. V., Harman, E. A. et al. (1999)',
    journal: 'Medicine & Science in Sports & Exercise, 31(4), 572–577',
    title: 'Cross-validation of three jump power equations',
    finding: 'Valida la ecuación P_pico(W) = 60.7 × CMJ(cm) + 45.3 × Masa(kg) − 2055 como estimador preciso de potencia mecánica pico sin plataforma de fuerzas.',
    appUse: 'Calcula la Potencia Pico (W) y Potencia Relativa (W/kg) en Análisis y Logros.'
  },
  {
    id: 'samozino2012',
    topic: 'salto',
    topicLabel: 'Salto & Vóleibol',
    authors: 'Samozino, P., Rejc, E., Di Prampero, P. E. et al. (2012)',
    journal: 'Medicine & Science in Sports & Exercise, 44(2), 313–322',
    title: 'Optimal force-velocity profile in ballistic movements — Altius: Citius or Fortius?',
    finding: 'Demuestra que optimizar el perfil individual Fuerza-Velocidad (corrigiendo déficit de fuerza o déficit de velocidad) mejora el salto vertical significativamente más que entrenar de forma genérica.',
    appUse: 'Sustenta el Diagnóstico de Transferencia Fuerza → Salto (Déficit de Fuerza vs Velocidad vs Equilibrado).'
  },
  {
    id: 'suchomel2015',
    topic: 'dlp',
    topicLabel: 'DLP & Transferencia',
    authors: 'Suchomel, T. J., Comfort, P. & Stone, M. H. (2015)',
    journal: 'Sports Medicine, 45(6), 823–839',
    title: 'Weightlifting pulling derivatives: rationale for implementation and application',
    finding: 'Evidencia que los derivados olímpicos (Hang Power Clean, Jump Shrug, Clean/Snatch Pulls) generan la mayor tasa de desarrollo de fuerza (RFD) y transferencia al salto vertical en deportes de equipo.',
    appUse: 'Justifica la categoría DLP, la inclusión de derivados recibidos en logros olímpicos y su uso para vóleibol.'
  },
  {
    id: 'hori2008',
    topic: 'dlp',
    topicLabel: 'DLP & Transferencia',
    authors: 'Hori, N., Newton, R. U., Andrews, W. A. et al. (2008)',
    journal: 'Journal of Strength and Conditioning Research, 22(1), 54–60',
    title: 'Does performance of hang power clean differentiate performance of jumping, sprinting, and changing of direction?',
    finding: 'Los deportistas con mayor Hang Power Clean relativo al peso corporal saltan significativamente más alto en CMJ y aceleran más rápido.',
    appUse: 'Fundamenta el eje Clean (DLP) del Radar 8D y las metas relativas x BW.'
  },
  {
    id: 'bishop2018',
    topic: 'lesiones',
    topicLabel: 'Asimetrías & Lesiones',
    authors: 'Bishop, C., Turner, A. & Read, P. (2018)',
    journal: 'Journal of Sports Sciences, 36(10), 1135–1144',
    title: 'Effects of inter-limb asymmetries on physical and sports performance: a systematic review',
    finding: 'Asimetrías inter-extremidad ≥10–15% en saltos unilaterales reducen el rendimiento en saltos/cambios de dirección y elevan el riesgo de lesión de rodilla y LCA.',
    appUse: 'Define los umbrales del Detector de Asimetrías Unilaterales (<10% Óptimo, 10–15% Precaución, ≥15% Riesgo).'
  },
  {
    id: 'gabbett2016',
    topic: 'lesiones',
    topicLabel: 'Wellness, Carga & Lesiones',
    authors: 'Gabbett, T. J. (2016)',
    journal: 'British Journal of Sports Medicine, 50(5), 273–280',
    title: 'The training-injury prevention paradox: should athletes be training smarter and harder?',
    finding: 'Establece el Ratio Carga Aguda:Crónica (ACWR 7d/28d): mantenerse en 0.80–1.30 ("Sweet Spot") minimiza lesiones; picos >1.50 multiplican el riesgo lesional.',
    appUse: 'Potencia el semáforo ACWR en el módulo Wellness & Carga Interna (sRPE × duración).'
  },
  {
    id: 'foster2001',
    topic: 'lesiones',
    topicLabel: 'Wellness, Carga & Lesiones',
    authors: 'Foster, C., Florhaug, J. A., Franklin, J. et al. (2001)',
    journal: 'Journal of Strength and Conditioning Research, 15(1), 109–115',
    title: 'A new approach to monitoring exercise training',
    finding: 'Valida el método Session-RPE: multiplicar el esfuerzo percibido global (1–10) por la duración en minutos cuantifica en Unidades Arbitrarias (AU) la carga interna total de fuerza, cancha o salto.',
    appUse: 'Base matemática del indicador AU (ej. sRPE 5 × 180 min = 900 AU) en Sesiones, 1RM e Historial.'
  },
  {
    id: 'hooper1995',
    topic: 'lesiones',
    topicLabel: 'Wellness, Carga & Lesiones',
    authors: 'Hooper, S. L. & Mackinnon, L. T. (1995)',
    journal: 'Sports Medicine, 20(5), 321–327',
    title: 'Monitoring overtraining in athletes: recommendations',
    finding: 'Demuestra que las escalas subjetivas breves de calidad de sueño, fatiga, estrés, dolor muscular tardío (DOMS) y estado de ánimo detectan fatiga acumulada antes de que caiga el rendimiento físico.',
    appUse: 'Sustenta el cálculo porcentual de Readiness (0–100%) en el Check-in Wellness de 15 segundos.'
  },
  {
    id: 'visnes2013',
    topic: 'lesiones',
    topicLabel: 'Asimetrías & Lesiones',
    authors: 'Visnes, H. & Bahr, R. (2013)',
    journal: 'British Journal of Sports Medicine, 47(1), 22–28',
    title: 'Training volume and body composition as risk factors for developing jumper\'s knee among young elite volleyball players',
    finding: 'El volumen elevado de saltos y el dolor rotuliano temprano son los principales predictores de tendinopatía rotuliana (Jumper\'s Knee) en voleibolistas.',
    appUse: 'Respalda el semáforo específico de Tendón Rotuliano y Hombro de Ataque (0–10) y restricciones Return to Play.'
  },
  {
    id: 'runge2004',
    topic: 'edad',
    topicLabel: 'Edad & 1RM',
    authors: 'Runge, M., Rittweger, J., Russo, C. R. et al. (2004) + IWF Masters Meltzer-Faber',
    journal: 'J Musculoskelet Neuronal Interact, 4(4), 392–400 & IWF Official Masters Table',
    title: 'Is muscle power output a key factor in the age-related decline in physical performance?',
    finding: 'La potencia explosiva de salto y la fuerza máxima decaen ~0.9%–1.3% anual tras los 30 años por pérdida de fibras rápidas Tipo IIx; la tabla Meltzer-Faber normaliza el rendimiento competitivo por edad.',
    appUse: 'Respalda el multiplicador etario unificado en Radar 8D y Logros (manteniendo intactos kg, cm y Watts reales).'
  },
  {
    id: 'brzycki1993',
    topic: 'edad',
    topicLabel: 'Edad & 1RM',
    authors: 'Brzycki, M. (1993) & Epley, B. (1985)',
    journal: 'Journal of Physical Education, Recreation & Dance, 64(1), 88–90',
    title: 'Strength testing — Predicting a one-rep max from reps-to-fatigue',
    finding: 'Proporciona estimaciones validadas de 1RM submáximo para series de 2 a 10 repeticiones sin exponer al atleta a levantamientos máximos innecesarios en temporada.',
    appUse: 'Motor de cálculo de 1RM estimado y tabla de porcentajes de carga (50%–95%).'
  }
];

export const GuideView = () => {
  const [activeTab, setActiveTab] = useState('science');
  const [studyFilter, setStudyFilter] = useState('all');

  const filteredStudies = studyFilter === 'all'
    ? SCIENTIFIC_STUDIES
    : SCIENTIFIC_STUDIES.filter(s => s.topic === studyFilter);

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

          {/* 2.5 Guía Práctica para el Atleta: Cómo leer Readiness %, sRPE, AU y ACWR */}
          <div className="bg-slate-900/80 border border-emerald-500/30 rounded-2xl p-5 sm:p-6 space-y-4">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <h3 className="text-base font-black text-white flex items-center gap-2">
                  <HeartPulse className="w-5 h-5 text-emerald-400 shrink-0" />
                  <span>Guía para el Atleta: Cómo leer Readiness (%), sRPE, Carga (AU) y ACWR</span>
                </h3>
                <p className="text-xs text-slate-400 mt-1 leading-relaxed">
                  Traducción simple de los indicadores que aparecen en tu <strong className="text-slate-200">Check-in Wellness</strong> y en la pestaña <strong className="text-slate-200">Historial</strong>.
                </p>
              </div>
              <code className="text-[11px] font-mono font-bold px-3 py-1.5 rounded-xl bg-slate-950 text-emerald-300 border border-emerald-500/30">
                Ejemplo: Readiness 80% • 900 AU (sRPE 5x180m)
              </code>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
              <div className="bg-slate-950/80 border border-slate-800 rounded-xl p-4 space-y-1.5">
                <p className="font-black text-emerald-400 uppercase tracking-wider text-[11px]">1. Readiness (Disposición %)</p>
                <p className="text-slate-300 leading-relaxed">
                  Suma tus 5 respuestas diarias de 1 a 5 (<strong>Sueño, Energía, Calma, Frescura DOMS y Ánimo</strong>) y las expresa de 0% a 100%. Un <strong>80%</strong> significa que tu cuerpo está bien recuperado para entrenar fuerte.
                </p>
                <p className="text-[11px] font-mono text-slate-400 pt-1">
                  75–100% Óptimo (Verde) · 55–74% Moderado (Amarillo) · &lt;55% Fatiga alta (Rojo)
                </p>
              </div>

              <div className="bg-slate-950/80 border border-slate-800 rounded-xl p-4 space-y-1.5">
                <p className="font-black text-amber-400 uppercase tracking-wider text-[11px]">2. sRPE (Esfuerzo 1 a 10)</p>
                <p className="text-slate-300 leading-relaxed">
                  Sigla de <em>Session Rating of Perceived Exertion</em> (Foster, 2001): qué tan dura sentiste toda la sesión del <strong>1</strong> (muy suave) al <strong>10</strong> (esfuerzo máximo). En <code className="font-mono text-white">sRPE 5x180m</code> registraste intensidad <strong>5/10</strong> durante <strong>180 minutos</strong>.
                </p>
              </div>

              <div className="bg-slate-950/80 border border-slate-800 rounded-xl p-4 space-y-1.5">
                <p className="font-black text-sky-400 uppercase tracking-wider text-[11px]">3. AU (Unidades de Carga)</p>
                <p className="text-slate-300 leading-relaxed">
                  Sigla de <em>Arbitrary Units</em> (Unidades Arbitrarias): se obtiene multiplicando <strong>sRPE × Minutos</strong> (<code className="font-mono text-white">5 × 180 = 900 AU</code>). Permite comparar en un solo número sesiones cortas muy intensas con entrenamientos largos de cancha.
                </p>
                <p className="text-[11px] font-mono text-slate-400 pt-1">
                  &lt;300 Ligera · 300–599 Moderada · 600–849 Alta · ≥850 Muy exigente
                </p>
              </div>

              <div className="bg-slate-950/80 border border-slate-800 rounded-xl p-4 space-y-1.5">
                <p className="font-black text-red-400 uppercase tracking-wider text-[11px]">4. ACWR y Dolor EVA (0–10)</p>
                <p className="text-slate-300 leading-relaxed">
                  <strong>ACWR</strong> divide tu carga de la última semana entre tu promedio de 4 semanas (zona segura: <strong>0.80–1.30</strong>; riesgo de lesión: <strong>&gt;1.50</strong>). En rodilla/hombro, <strong>0 = sin dolor</strong> y <strong>10 = dolor máximo</strong>.
                </p>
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

          {/* 4. Biblioteca de Estudios Científicos Peer-Reviewed */}
          <div className="bg-slate-900/80 border border-slate-800/80 rounded-2xl p-5 sm:p-6 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h3 className="text-base font-black text-white flex items-center gap-2">
                  <BookOpen className="w-5 h-5 text-emerald-400 shrink-0" />
                  <span>Biblioteca de Evidencia Científica ({SCIENTIFIC_STUDIES.length} Estudios)</span>
                </h3>
                <p className="text-xs text-slate-400 mt-0.5">
                  Literatura revisada por pares que respalda cada métrica, alerta y prescripción de entrenamiento de Máxima Potencia.
                </p>
              </div>

              <div className="flex flex-wrap gap-1.5">
                {[
                  { id: 'all', label: 'Todos' },
                  { id: 'vbt', label: 'VBT' },
                  { id: 'salto', label: 'Salto & Vóleibol' },
                  { id: 'dlp', label: 'DLP' },
                  { id: 'lesiones', label: 'Asimetrías & Lesiones' },
                  { id: 'edad', label: 'Edad & 1RM' }
                ].map(f => (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => setStudyFilter(f.id)}
                    className={`px-2.5 py-1 rounded-xl text-[11px] font-bold border transition-all ${
                      studyFilter === f.id
                        ? 'bg-emerald-500 text-slate-950 border-emerald-400'
                        : 'bg-slate-950 text-slate-400 border-slate-800 hover:text-white'
                    }`}
                  >
                    {f.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {filteredStudies.map(st => (
                <div key={st.id} className="bg-slate-950/80 border border-slate-800 rounded-xl p-4 space-y-2 flex flex-col justify-between">
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between gap-2 flex-wrap">
                      <span className="text-[10px] font-black uppercase tracking-wider px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-300 border border-emerald-500/30">
                        {st.topicLabel}
                      </span>
                      <span className="text-[10px] font-mono text-slate-500 truncate">{st.journal}</span>
                    </div>
                    <p className="text-xs font-extrabold text-white leading-snug">{st.authors}</p>
                    <p className="text-[11px] italic text-slate-400 leading-snug">&ldquo;{st.title}&rdquo;</p>
                    <p className="text-xs text-slate-300 leading-relaxed pt-1">{st.finding}</p>
                  </div>
                  <div className="pt-2 border-t border-slate-800/80 text-[11px] text-amber-300 font-semibold">
                    Aplicación en la app: <span className="text-slate-300 font-normal">{st.appUse}</span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
