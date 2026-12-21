// src/components/reports/AthleteReportModal.jsx
import React, { useState, useRef, useMemo, useEffect } from 'react';
import { useApp } from '../../context/AppContext';
import { RadarChart } from './RadarChart';
import { generateAthletePdfReport, shareReportNative, sharePdfReport } from '../../utils/pdfGenerator';
import { generateAthleteWhatsAppReport, openWhatsApp } from '../../utils/whatsappFormatter';
import { UserAvatar } from '../common/UserAvatar';
import { computeAthletePerformance } from '../../utils/athleteMetrics';
import { computeUnilateralAsymmetries, computeForceJumpTransferProfile } from '../../utils/sportsScienceEngine';
import { toLocalISODate, parseLocalDate } from '../../utils/dateUtils';
import { 
  X, 
  Download, 
  Share2, 
  Printer, 
  Send, 
  Sun, 
  Moon, 
  Award, 
  Zap, 
  TrendingUp, 
  Edit3,
  Phone,
  RotateCcw
} from 'lucide-react';

export const AthleteReportModal = ({ athlete, isOpen, onClose }) => {
  const { athletes, rmRecords, powerRecords, sessions = [], wellnessLogs = [], getAthleteGroups, currentCoach, showNotification, activeGymId, registeredGyms, profile } = useApp();
  const reportRef = useRef(null);
  const notesRef = useRef(null);

  const liveAthlete = useMemo(
    () => (athlete ? athletes.find(a => a.id === athlete.id) || athlete : null),
    [athletes, athlete]
  );

  const [pdfTheme, setPdfTheme] = useState('light');
  const [isExporting, setIsExporting] = useState(false);
  const [isSendingWa, setIsSendingWa] = useState(false);
  const [coachNotes, setCoachNotes] = useState('');
  const [athletePhone, setAthletePhone] = useState(athlete?.phone || '');
  const [compareMode, setCompareMode] = useState('auto');

  const perf = useMemo(
    () => (liveAthlete ? computeAthletePerformance(liveAthlete, rmRecords, powerRecords) : null),
    [liveAthlete, rmRecords, powerRecords]
  );

  const transferProfile = useMemo(
    () => (perf && liveAthlete ? computeForceJumpTransferProfile(perf, liveAthlete) : null),
    [perf, liveAthlete]
  );

  const unilateralAsym = useMemo(
    () => (liveAthlete ? computeUnilateralAsymmetries(liveAthlete.id, powerRecords) : { items: [], hasData: false }),
    [liveAthlete, powerRecords]
  );

  // Adherencia (30d), Wellness promedio, Lesiones activas y última evaluación de Saltos
  const clinicalSummary = useMemo(() => {
    if (!liveAthlete) return null;
    const todayISO = toLocalISODate(new Date());
    const cutoff = new Date();
    cutoff.setDate(cutoff.getDate() - 30);
    const cutoffISO = toLocalISODate(cutoff);

    const athSessions = (sessions || []).filter(s => {
      const d = toLocalISODate(s.date);
      if (!d || d < cutoffISO || d > todayISO) return false;
      const ids = Array.isArray(s.attendees) ? s.attendees : [];
      return ids.length === 0 || ids.includes(liveAthlete.id);
    });

    let completed = 0;
    let justified = 0;
    let overdue = 0;
    athSessions.forEach(s => {
      const c = s.completions && s.completions[liveAthlete.id];
      if (c?.completed || c?.status === 'completed') completed += 1;
      else if (c?.justified || c?.status === 'justified') justified += 1;
      else if (toLocalISODate(s.date) < todayISO) overdue += 1;
    });
    const effTotal = Math.max(0, athSessions.length - justified);
    const adherencePct = effTotal > 0 ? Math.round((completed / effTotal) * 100) : null;

    const athW = (wellnessLogs || [])
      .filter(w => w.athleteId === liveAthlete.id && toLocalISODate(w.date) >= cutoffISO)
      .sort((a, b) => toLocalISODate(b.date).localeCompare(toLocalISODate(a.date)));
    const readinessVals = athW.map(w => {
      const arr = [w.sleep, w.fatigue, w.stress, w.doms, w.mood, w.hydration]
        .map(v => Number(v))
        .filter(v => !Number.isNaN(v) && v > 0);
      return arr.length > 0 ? (arr.reduce((x, y) => x + y, 0) / (arr.length * 5)) * 100 : null;
    }).filter(v => v !== null);
    const avgWellnessPct = readinessVals.length > 0
      ? Math.round(readinessVals.reduce((x, y) => x + y, 0) / readinessVals.length)
      : null;

    const activeInjuries = (liveAthlete.injuries || []).filter(i => i && i.status !== 'resolved');
    const latestJump = (powerRecords || [])
      .filter(p => p.recordType === 'jump' && p.userId === liveAthlete.id)
      .sort((a, b) => parseLocalDate(b.date) - parseLocalDate(a.date))[0] || null;

    return {
      completed,
      justified,
      overdue,
      adherencePct,
      avgWellnessPct,
      wellnessCount: athW.length,
      activeInjuries,
      latestJump
    };
  }, [liveAthlete, sessions, wellnessLogs, powerRecords]);

  useEffect(() => {
    setAthletePhone(liveAthlete?.phone || '');
    setCompareMode('auto');
  }, [liveAthlete?.id, liveAthlete?.phone]);

  // Inicializar diagnóstico y sugerencia automática considerando la edad y perfil del atleta
  useEffect(() => {
    if (perf?.autoCoachSuggestion) {
      setCoachNotes(perf.autoCoachSuggestion);
    }
  }, [liveAthlete?.id, perf?.autoCoachSuggestion]);

  useEffect(() => {
    const el = notesRef.current;
    if (el) {
      el.style.height = 'auto';
      el.style.height = `${el.scrollHeight}px`;
    }
  }, [coachNotes, isOpen]);

  if (!isOpen || !liveAthlete || !perf) return null;

  const athleteGroups = getAthleteGroups(liveAthlete);
  const activeGymObj = registeredGyms?.find(g => g.id === activeGymId);
  const gymName = activeGymObj?.name || profile?.gymName || 'Máxima Potencia Club';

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

  const handleDownloadPdf = async () => {
    setIsExporting(true);
    try {
      await generateAthletePdfReport({
        athlete: liveAthlete,
        athleteGroups,
        currentCoach,
        gymName,
        perf,
        comparisonData: activeComparison,
        coachNotes,
        theme: pdfTheme
      });
      showNotification?.('Informe PDF (A4) descargado correctamente.');
    } catch (err) {
      console.error('Error al generar PDF:', err);
      showNotification?.('Error al generar el documento PDF.', true);
    } finally {
      setIsExporting(false);
    }
  };

  const handleSendWhatsApp = async () => {
    setIsSendingWa(true);
    try {
      const text = generateAthleteWhatsAppReport({
        athlete: liveAthlete,
        coachName: currentCoach?.name || 'Head Coach',
        coachTitle: currentCoach?.title || 'Máxima Potencia',
        perf,
        coachNotes,
        groups: athleteGroups
      });
      const { doc, filename } = await generateAthletePdfReport({
        athlete: liveAthlete,
        athleteGroups,
        currentCoach,
        gymName,
        perf,
        comparisonData: activeComparison,
        coachNotes,
        theme: pdfTheme,
        returnDoc: true
      });
      const result = await sharePdfReport({
        doc,
        filename,
        title: `Informe Técnico: ${liveAthlete.name}`,
        text,
        phone: athletePhone,
        preferWhatsApp: true
      });
      if (result.method === 'fallback-download') {
        showNotification?.('PDF descargado. Adjúntalo en la ventana de WhatsApp abierta.');
      }
    } catch (err) {
      console.error('Error al compartir PDF por WhatsApp:', err);
      showNotification?.('No se pudo adjuntar el PDF. Abriendo WhatsApp con resumen...', true);
      const text = generateAthleteWhatsAppReport({
        athlete: liveAthlete,
        coachName: currentCoach?.name || 'Head Coach',
        coachTitle: currentCoach?.title || 'Máxima Potencia',
        perf,
        coachNotes,
        groups: athleteGroups
      });
      openWhatsApp({ phone: athletePhone, text });
    } finally {
      setIsSendingWa(false);
    }
  };

  const handleNativeShare = async () => {
    const text = generateAthleteWhatsAppReport({
      athlete,
      coachName: currentCoach?.name || 'Head Coach',
      coachTitle: currentCoach?.title || 'Máxima Potencia',
      perf,
      coachNotes,
      groups: athleteGroups
    });
    await shareReportNative({
      title: `Ficha Técnica: ${athlete.name}`,
      text
    });
  };

  const isDark = pdfTheme === 'dark';

  const paperColors = isDark
    ? {
        bg: '#0b0f19',
        cardBg: '#121928',
        altBg: '#182134',
        border: '#243047',
        text: '#f8fafc',
        muted: '#94a3b8',
        subtle: '#64748b',
        accent: '#f87171',
        amber: '#fbbf24',
        emerald: '#34d399',
        sky: '#38bdf8',
        pillBg: 'rgba(239, 68, 68, 0.14)',
        pillBorder: 'rgba(239, 68, 68, 0.35)'
      }
    : {
        bg: '#ffffff',
        cardBg: '#f8fafc',
        altBg: '#e2e8f0',
        border: '#cbd5e1',
        text: '#0f172a',
        muted: '#475569',
        subtle: '#64748b',
        accent: '#dc2626',
        amber: '#d97706',
        emerald: '#059669',
        sky: '#0284c7',
        pillBg: '#fef2f2',
        pillBorder: '#fecaca'
      };

  const eightMetrics = [
    {
      title: 'Sentadilla Posterior (1RM)',
      val: perf.bestBackSquat > 0 ? `${perf.bestBackSquat} kg` : 'Sin registro',
      badge: perf.relBackSquat !== '-' ? `${perf.relBackSquat}x BW` : 'Fuerza Base',
      valColor: perf.bestBackSquat > 0 ? paperColors.accent : paperColors.muted
    },
    {
      title: 'Sentadilla Anterior (1RM)',
      val: perf.bestFrontSquat > 0 ? `${perf.bestFrontSquat} kg` : 'Sin registro',
      badge: perf.relFrontSquat !== '-' ? `${perf.relFrontSquat}x BW` : 'Rack Frontal',
      valColor: perf.bestFrontSquat > 0 ? paperColors.text : paperColors.muted
    },
    {
      title: 'Empuje Tren Superior',
      val: perf.bestUpperPush > 0 ? `${perf.bestUpperPush} kg` : 'Sin registro',
      badge: perf.relUpperPush !== '-' ? `${perf.relUpperPush}x BW` : 'Banca / Jerk',
      sub: perf.upperPushSource || '',
      valColor: perf.bestUpperPush > 0 ? paperColors.amber : paperColors.muted
    },
    {
      title: 'Clean (Cargada + DLP)',
      val: perf.bestClean > 0 ? `${perf.bestClean} kg` : 'Sin registro',
      badge: perf.relClean !== '-' ? `${perf.relClean}x BW` : `${perf.cleanCount} reg.`,
      sub: perf.cleanSource || '',
      valColor: perf.bestClean > 0 ? paperColors.emerald : paperColors.muted
    },
    {
      title: 'Snatch (Arranque + DLP)',
      val: perf.bestSnatch > 0 ? `${perf.bestSnatch} kg` : 'Sin registro',
      badge: perf.relSnatch !== '-' ? `${perf.relSnatch}x BW` : `${perf.snatchCount} reg.`,
      sub: perf.snatchSource || '',
      valColor: perf.bestSnatch > 0 ? paperColors.accent : paperColors.muted
    },
    {
      title: 'Salto CMJ Promedio',
      val: perf.avgCMJ > 0 ? `${perf.avgCMJ} cm` : 'Sin registro',
      badge: perf.bestCMJ > 0 ? `Pico: ${perf.bestCMJ} cm` : 'Potencia',
      valColor: perf.avgCMJ > 0 ? paperColors.amber : paperColors.muted
    },
    {
      title: 'Fuerza Relativa Media',
      val: perf.avgRelStrength > 0 ? `${perf.avgRelStrengthStr}x BW` : 'Sin registro',
      badge: 'Promedio Global',
      valColor: perf.avgRelStrength > 0 ? paperColors.sky : paperColors.muted
    },
    {
      title: 'Velocidad VBT (Pico / Media)',
      val: perf.peakVelocity > 0 ? `${perf.peakVelocity} / ${perf.avgVelocity} m/s` : 'Sin registro',
      badge: `${perf.vbtCount} series VBT`,
      valColor: perf.peakVelocity > 0 ? paperColors.text : paperColors.muted
    }
  ];

  return (
    <div className="printable-modal-root fixed inset-0 z-50 bg-black/85 backdrop-blur-sm flex items-center justify-center p-2 sm:p-4 overflow-y-auto">
      <div className="printable-modal-card bg-slate-900 border border-slate-800 rounded-3xl w-full max-w-4xl shadow-2xl relative my-auto max-h-[96vh] flex flex-col overflow-hidden animate-in fade-in zoom-in-95 duration-150">
        
        {/* Barra Superior */}
        <div className="no-print flex flex-wrap items-center justify-between gap-3 px-4 sm:px-6 py-3.5 bg-slate-950/80 border-b border-slate-800 shrink-0">
          <div className="flex items-center gap-2">
            <Award className="w-5 h-5 text-red-500" />
            <h3 className="text-base sm:text-lg font-black text-white">
              Ficha Técnica & Reporte Oficial 8D
            </h3>
          </div>

          <div className="flex items-center gap-2">
            <div className="flex items-center bg-slate-900 border border-slate-800 rounded-xl p-1 text-xs">
              <button
                type="button"
                onClick={() => setPdfTheme('dark')}
                className={`flex items-center gap-1 px-2.5 py-1 rounded-lg font-bold transition-all ${
                  isDark ? 'bg-red-600 text-white shadow-xs' : 'text-slate-400 hover:text-white'
                }`}
              >
                <Moon className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Oscuro Élite</span>
              </button>
              <button
                type="button"
                onClick={() => setPdfTheme('light')}
                className={`flex items-center gap-1 px-2.5 py-1 rounded-lg font-bold transition-all ${
                  !isDark ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-400 hover:text-white'
                }`}
                style={!isDark ? { backgroundColor: '#ffffff', color: '#0f172a' } : undefined}
              >
                <Sun className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Impresión Blanco</span>
              </button>
            </div>

            <button
              type="button"
              onClick={onClose}
              className="text-slate-400 hover:text-white p-2 rounded-xl hover:bg-slate-800 transition-colors"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Acciones Rápidas */}
        <div className="no-print bg-slate-900/90 border-b border-slate-800/80 px-4 sm:px-6 py-3 flex flex-wrap items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-2 w-full sm:w-auto">
            <div className="relative flex-1 sm:w-56">
              <Phone className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-slate-500" />
              <input
                type="text"
                value={athletePhone}
                onChange={e => setAthletePhone(e.target.value)}
                placeholder="Nº WhatsApp (+569...)"
                className="w-full bg-slate-950 border border-slate-800 rounded-xl pl-9 pr-3 py-1.5 text-xs text-white focus:outline-none focus:ring-1 focus:ring-red-500 placeholder:text-slate-600"
              />
            </div>
            <button
              type="button"
              onClick={handleSendWhatsApp}
              disabled={isSendingWa}
              className="flex items-center gap-1.5 bg-emerald-600 hover:bg-emerald-500 disabled:opacity-60 text-white font-bold text-xs px-3.5 py-2 rounded-xl shadow-md shadow-emerald-950/40 transition-all shrink-0"
            >
              <Send className="w-3.5 h-3.5" />
              <span>{isSendingWa ? 'Generando PDF...' : 'WhatsApp PDF'}</span>
            </button>
          </div>

          <div className="flex items-center gap-2">
            <select
              value={resolvedCompareKey}
              onChange={(e) => setCompareMode(e.target.value)}
              className="bg-slate-950 border border-slate-800 rounded-xl px-2.5 py-2 text-xs font-bold text-slate-200 focus:outline-none focus:ring-1 focus:ring-red-500"
              title="Comparar Radar 8D (Antes vs Ahora)"
            >
              <option value="none">Radar: Solo Actual</option>
              {perf.radarSnapshots?.initial?.hasData && <option value="initial">Comparar: Base Inicial</option>}
              {perf.radarSnapshots?.d90?.hasData && <option value="d90">Comparar: Hace 90 días</option>}
              {perf.radarSnapshots?.d180?.hasData && <option value="d180">Comparar: Hace 180 días</option>}
            </select>

            <button
              type="button"
              onClick={handleDownloadPdf}
              disabled={isExporting}
              className="flex items-center gap-1.5 bg-red-600 hover:bg-red-500 disabled:bg-slate-800 text-white font-bold text-xs px-4 py-2 rounded-xl shadow-lg shadow-red-950/40 transition-all"
            >
              <Download className="w-3.5 h-3.5" />
              <span>{isExporting ? 'Generando PDF...' : 'Descargar PDF (A4)'}</span>
            </button>

            <button
              type="button"
              onClick={() => window.print()}
              className="hidden sm:flex items-center gap-1.5 bg-slate-800 hover:bg-slate-700 text-slate-300 font-bold text-xs px-3 py-2 rounded-xl transition-all"
              title="Imprimir documento"
            >
              <Printer className="w-3.5 h-3.5" />
            </button>

            {navigator.share && (
              <button
                type="button"
                onClick={handleNativeShare}
                className="flex items-center gap-1.5 bg-slate-800 hover:bg-slate-700 text-slate-300 font-bold text-xs px-3 py-2 rounded-xl transition-all"
                title="Compartir"
              >
                <Share2 className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        </div>

        {/* Contenedor Imprimible A4 */}
        <div className="printable-scroll-wrap p-3 sm:p-6 overflow-y-auto custom-scrollbar flex-1 bg-slate-950/40">
          <div
            ref={reportRef}
            className="printable-report-sheet w-full max-w-[820px] mx-auto p-6 sm:p-8 rounded-2xl border shadow-2xl transition-colors"
            style={{
              minHeight: '1040px',
              backgroundColor: paperColors.bg,
              color: paperColors.text,
              borderColor: paperColors.border
            }}
          >
            {/* Header del Documento */}
            <div
              className="pb-5 border-b flex flex-col sm:flex-row items-center justify-between gap-4"
              style={{ borderColor: paperColors.border }}
            >
              <div className="flex items-center gap-4 text-center sm:text-left">
                <img
                  src="/favicon.png"
                  alt="Máxima Potencia"
                  className="w-14 h-14 rounded-full object-cover shadow-lg shrink-0"
                  style={{ border: '1px solid rgba(239, 68, 68, 0.4)' }}
                />
                <div>
                  <h1 className="text-xl sm:text-2xl font-black tracking-tight uppercase" style={{ color: paperColors.text }}>
                    MÁXIMA POTENCIA
                  </h1>
                  <p className="text-xs font-bold tracking-wider uppercase" style={{ color: paperColors.accent }}>
                    {gymName} • Informe Científico 8D & VBT
                  </p>
                </div>
              </div>

              <div className="text-center sm:text-right text-xs space-y-1">
                <span
                  className="inline-block font-mono font-bold px-2.5 py-0.5 rounded-full border"
                  style={{
                    backgroundColor: paperColors.pillBg,
                    borderColor: paperColors.pillBorder,
                    color: paperColors.accent
                  }}
                >
                  DOC #MP-{athlete.id ? athlete.id.slice(0, 6).toUpperCase() : '001'}
                </span>
                <p className="font-medium" style={{ color: paperColors.muted }}>
                  Fecha: {new Date().toLocaleDateString('es-ES', { day: '2-digit', month: 'short', year: 'numeric' })}
                </p>
                <p style={{ color: paperColors.subtle }}>
                  Evaluador: <strong style={{ color: paperColors.text }}>{currentCoach?.name || 'Bayron Quezada'}</strong>
                </p>
              </div>
            </div>

            {/* Perfil del Atleta & Biometría (incluye Edad y Bono Etario) */}
            <div
              className="py-5 border-b flex flex-col sm:flex-row items-center justify-between gap-5"
              style={{ borderColor: paperColors.border }}
            >
              <div className="flex flex-col sm:flex-row items-center gap-4 text-center sm:text-left">
                <UserAvatar profile={athlete} size="xl" className="rounded-2xl" />
                <div>
                  <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2">
                    <h2 className="text-2xl font-black" style={{ color: paperColors.text }}>{athlete.name}</h2>
                    {perf.overallScore > 0 && (
                      <span
                        className="text-xs font-mono font-black px-2.5 py-0.5 rounded-full border"
                        style={{
                          backgroundColor: paperColors.pillBg,
                          borderColor: paperColors.pillBorder,
                          color: paperColors.accent
                        }}
                      >
                        Score {perf.overallScore}/100
                      </span>
                    )}
                  </div>
                  {athlete.nickname && (
                    <p className="text-sm font-semibold italic" style={{ color: paperColors.accent }}>
                      "{athlete.nickname}"
                    </p>
                  )}
                  {(perf.ageInfo.age !== null || perf.iwfCategory.code !== 'Sin peso') && (
                    <p className="text-xs font-bold mt-1" style={{ color: paperColors.amber }}>
                      {perf.ageInfo.age !== null ? `Categoría ${perf.ageInfo.category}` : ''}
                      {perf.ageInfo.bonusPct > 0 ? ` • Bono edad +${perf.ageInfo.bonusPct}%` : ''}
                      {perf.iwfCategory.code !== 'Sin peso' ? ` • ${perf.iwfCategory.fullLabel}` : ''}
                    </p>
                  )}
                  {athleteGroups.length > 0 && (
                    <div className="flex flex-wrap gap-1.5 mt-2 justify-center sm:justify-start">
                      {athleteGroups.map(g => (
                        <span
                          key={g.id}
                          className="text-[10px] font-bold px-2 py-0.5 rounded-full border"
                          style={{
                            backgroundColor: `${g.color}18`,
                            color: g.color,
                            borderColor: `${g.color}45`
                          }}
                        >
                          ● {g.name}
                        </span>
                      ))}
                    </div>
                  )}
                </div>
              </div>

              {/* 4 Tarjetas Biométricas: Edad, Peso, Talla, Fuerza Relativa */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 w-full sm:w-auto">
                <div className="p-2.5 rounded-xl border text-center" style={{ backgroundColor: paperColors.cardBg, borderColor: paperColors.border }}>
                  <p className="text-[10px] font-bold uppercase" style={{ color: paperColors.muted }}>Edad</p>
                  <p className="text-base font-black mt-0.5" style={{ color: paperColors.text }}>
                    {perf.ageInfo.age !== null ? `${perf.ageInfo.age} años` : '-'}
                  </p>
                </div>
                <div className="p-2.5 rounded-xl border text-center" style={{ backgroundColor: paperColors.cardBg, borderColor: paperColors.border }}>
                  <p className="text-[10px] font-bold uppercase" style={{ color: paperColors.muted }}>Peso</p>
                  <p className="text-base font-black mt-0.5" style={{ color: paperColors.text }}>{perf.weight ? `${perf.weight} kg` : '-'}</p>
                </div>
                <div className="p-2.5 rounded-xl border text-center" style={{ backgroundColor: paperColors.cardBg, borderColor: paperColors.border }}>
                  <p className="text-[10px] font-bold uppercase" style={{ color: paperColors.muted }}>Talla</p>
                  <p className="text-base font-black mt-0.5" style={{ color: paperColors.text }}>{perf.height ? `${perf.height} cm` : '-'}</p>
                </div>
                <div className="p-2.5 rounded-xl border text-center" style={{ backgroundColor: paperColors.cardBg, borderColor: paperColors.border }}>
                  <p className="text-[10px] font-bold uppercase" style={{ color: paperColors.muted }}>F. Rel. Media</p>
                  <p className="text-base font-black mt-0.5" style={{ color: paperColors.sky }}>{perf.avgRelStrength > 0 ? `${perf.avgRelStrengthStr}x` : '-'}</p>
                </div>
              </div>
            </div>

            {/* Radar 8D & Los 8 Pilares Clave */}
            <div
              className="py-6 border-b grid grid-cols-1 md:grid-cols-12 gap-6 items-center"
              style={{ borderColor: paperColors.border }}
            >
              <div className="md:col-span-6">
                <h3 className="text-xs font-black uppercase tracking-wider mb-1.5 flex items-center gap-1.5" style={{ color: paperColors.text }}>
                  <Award className="w-4 h-4 shrink-0" style={{ color: paperColors.accent }} />
                  <span>Radar 8D de Rendimiento Integral</span>
                </h3>
                <p className="text-xs mb-3" style={{ color: paperColors.muted }}>
                  Sentadillas, Empuje Superior, Olímpicos DLP, CMJ Promedio, Fuerza Relativa y VBT Pico/Media (puntajes ajustados por edad).
                </p>
                <RadarChart data={perf.radarData} comparisonData={activeComparison} theme={pdfTheme} size={280} />
              </div>

              <div className="md:col-span-6 space-y-2">
                <h3 className="text-xs font-black uppercase tracking-wider mb-2 flex items-center gap-1.5" style={{ color: paperColors.text }}>
                  <Zap className="w-4 h-4 shrink-0" style={{ color: paperColors.amber }} />
                  <span>Los 8 Indicadores Oficiales</span>
                </h3>

                {eightMetrics.map((metric) => (
                  <div
                    key={metric.title}
                    className="px-3 py-2.5 rounded-xl border flex items-center justify-between gap-2"
                    style={{ backgroundColor: paperColors.cardBg, borderColor: paperColors.border }}
                  >
                    <div className="min-w-0">
                      <p className="text-[10px] font-bold uppercase" style={{ color: paperColors.muted }}>{metric.title}</p>
                      <p className="text-base font-black leading-tight" style={{ color: metric.valColor }}>{metric.val}</p>
                      {metric.sub && (
                        <p className="text-[10px] truncate" style={{ color: paperColors.subtle }}>
                          Mejor variante: {metric.sub}
                        </p>
                      )}
                    </div>
                    <span
                      className="text-[10px] font-mono font-bold px-2.5 py-0.5 rounded-full shrink-0"
                      style={{ backgroundColor: paperColors.altBg, color: paperColors.text }}
                    >
                      {metric.badge}
                    </span>
                  </div>
                ))}
              </div>
            </div>

            {/* Progresión Temporal */}
            {perf.progressions.length > 0 && (
              <div className="py-5 border-b" style={{ borderColor: paperColors.border }}>
                <h3 className="text-xs font-black uppercase tracking-wider mb-3 flex items-center gap-1.5" style={{ color: paperColors.text }}>
                  <TrendingUp className="w-4 h-4 shrink-0" style={{ color: paperColors.emerald }} />
                  <span>Historial de Ganancia de Fuerza & Progresión</span>
                </h3>

                <div className="w-full">
                  <table className="w-full text-[11px] sm:text-xs text-left border-collapse">
                    <thead>
                      <tr style={{ backgroundColor: paperColors.altBg, color: paperColors.muted }}>
                        <th className="py-2 px-2 sm:px-3 rounded-l-lg">Ejercicio</th>
                        <th className="py-2 px-1.5 sm:px-3 text-center whitespace-nowrap">Inicial</th>
                        <th className="py-2 px-1.5 sm:px-3 text-center whitespace-nowrap">Actual</th>
                        <th className="py-2 px-2 sm:px-3 text-right rounded-r-lg whitespace-nowrap">Mejora</th>
                      </tr>
                    </thead>
                    <tbody>
                      {perf.progressions.map((p, idx) => (
                        <tr
                          key={idx}
                          className="border-b"
                          style={{
                            borderColor: paperColors.border,
                            backgroundColor: idx % 2 === 1 ? paperColors.cardBg : 'transparent'
                          }}
                        >
                          <td className="py-2 px-2 sm:px-3 font-bold leading-snug" style={{ color: paperColors.text }}>{p.exercise}</td>
                          <td className="py-2 px-1.5 sm:px-3 text-center font-mono whitespace-nowrap" style={{ color: paperColors.muted }}>{p.initial} kg</td>
                          <td className="py-2 px-1.5 sm:px-3 text-center font-mono font-bold whitespace-nowrap" style={{ color: paperColors.text }}>{p.current} kg</td>
                          <td className="py-2 px-2 sm:px-3 text-right font-mono font-black whitespace-nowrap" style={{ color: p.increasePct > 0 ? paperColors.emerald : paperColors.muted }}>
                            {p.increasePct > 0 ? `+${p.increasePct}%` : 'Base'}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            {/* Transferencia Fuerza -> Salto & Asimetrías Unilaterales (si existen datos) */}
            {((transferProfile && transferProfile.status !== 'insufficient_data') || unilateralAsym.hasData) && (
              <div className="py-4 border-b space-y-3" style={{ borderColor: paperColors.border }}>
                <h3 className="text-xs font-black uppercase tracking-wider" style={{ color: paperColors.text }}>
                  Transferencia Fuerza → Salto & Asimetrías Unilaterales
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                  {transferProfile && transferProfile.status !== 'insufficient_data' && (
                    <div className="p-3 rounded-xl border" style={{ backgroundColor: paperColors.cardBg, borderColor: paperColors.border }}>
                      <p className="text-[10px] font-black uppercase tracking-wider" style={{ color: paperColors.accent }}>
                        Perfil F-V: {transferProfile.label}
                      </p>
                      <p className="mt-1 leading-snug" style={{ color: paperColors.text }}>
                        Fuerza {transferProfile.forceScore}% vs Salto CMJ {transferProfile.jumpScore}%
                        {transferProfile.dlpScore !== null ? ` · DLP ${transferProfile.dlpScore}%` : ''}. {transferProfile.summary}
                      </p>
                    </div>
                  )}
                  {unilateralAsym.hasData && (
                    <div className="p-3 rounded-xl border" style={{ backgroundColor: paperColors.cardBg, borderColor: paperColors.border }}>
                      <p className="text-[10px] font-black uppercase tracking-wider" style={{ color: unilateralAsym.overallStatus === 'risk' ? '#dc2626' : paperColors.emerald }}>
                        Asimetría Bilateral Máx: {unilateralAsym.maxAsymmetryPct}%
                      </p>
                      <div className="mt-1 space-y-0.5" style={{ color: paperColors.text }}>
                        {unilateralAsym.items.map(it => (
                          <p key={it.id} className="leading-snug">
                            • <strong>{it.label}:</strong> Izq {it.bestLeft} vs Der {it.bestRight} {it.unit} ({it.asymmetryPct}% — {it.statusLabel})
                          </p>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* Adherencia, Wellness, Lesiones y Saltos (30 días) */}
            {clinicalSummary && (
              <div className="py-5 border-b" style={{ borderColor: paperColors.border }}>
                <h3 className="text-xs font-black uppercase tracking-wider mb-3" style={{ color: paperColors.text }}>
                  Adherencia, Bienestar Clínico & Saltos (Últimos 30 días)
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
                  <div className="p-3 rounded-xl border" style={{ backgroundColor: paperColors.cardBg, borderColor: paperColors.border }}>
                    <p className="text-[10px] font-black uppercase tracking-wider" style={{ color: paperColors.emerald }}>
                      Adherencia al Plan
                    </p>
                    <p className="text-lg font-mono font-black mt-0.5" style={{ color: paperColors.text }}>
                      {clinicalSummary.adherencePct !== null ? `${clinicalSummary.adherencePct}%` : 'Sin sesiones'}
                    </p>
                    <p className="text-[10px] mt-0.5" style={{ color: paperColors.muted }}>
                      {clinicalSummary.completed} cumplidas · {clinicalSummary.justified} just. · {clinicalSummary.overdue} atrasadas
                    </p>
                  </div>

                  <div className="p-3 rounded-xl border" style={{ backgroundColor: paperColors.cardBg, borderColor: paperColors.border }}>
                    <p className="text-[10px] font-black uppercase tracking-wider" style={{ color: paperColors.accent }}>
                      Wellness & Estado Clínico
                    </p>
                    <p className="text-lg font-mono font-black mt-0.5" style={{ color: paperColors.text }}>
                      {clinicalSummary.avgWellnessPct !== null ? `${clinicalSummary.avgWellnessPct}%` : 'S/D'}
                    </p>
                    <p className="text-[10px] mt-0.5" style={{ color: paperColors.muted }}>
                      {clinicalSummary.activeInjuries.length > 0
                        ? `Lesiones activas: ${clinicalSummary.activeInjuries.map(i => i.name || i.area).join(', ')}`
                        : `${clinicalSummary.wellnessCount} check-ins · Sin lesiones activas`}
                    </p>
                  </div>

                  <div className="p-3 rounded-xl border" style={{ backgroundColor: paperColors.cardBg, borderColor: paperColors.border }}>
                    <p className="text-[10px] font-black uppercase tracking-wider" style={{ color: '#f59e0b' }}>
                      Evaluación de Saltos (Vóley)
                    </p>
                    {clinicalSummary.latestJump ? (
                      <>
                        <p className="text-sm font-mono font-black mt-1" style={{ color: paperColors.text }}>
                          CMJ {clinicalSummary.latestJump.cmjCm || '--'} cm · SJ {clinicalSummary.latestJump.sjCm || '--'} cm
                        </p>
                        <p className="text-[10px] mt-0.5" style={{ color: paperColors.muted }}>
                          IE: {clinicalSummary.latestJump.elasticityIndex != null ? `${clinicalSummary.latestJump.elasticityIndex}%` : '--'}
                          {clinicalSummary.latestJump.rsi != null ? ` · RSI: ${clinicalSummary.latestJump.rsi}` : ''}
                          {clinicalSummary.latestJump.attackReachCm ? ` · Ataque: ${clinicalSummary.latestJump.attackReachCm} cm` : ''}
                        </p>
                      </>
                    ) : (
                      <p className="text-[11px] mt-1" style={{ color: paperColors.muted }}>
                        Sin evaluación CMJ/SJ registrada.
                      </p>
                    )}
                  </div>
                </div>
              </div>
            )}

            {/* Diagnóstico & Sugerencias con Edad */}
            <div className="py-5">
              <div className="flex items-center justify-between gap-2 mb-2">
                <h3 className="text-xs font-black uppercase tracking-wider flex items-center gap-1.5" style={{ color: paperColors.text }}>
                  <Edit3 className="w-4 h-4 shrink-0" style={{ color: '#3b82f6' }} />
                  <span>Diagnóstico & Sugerencia Técnica (Factor Edad y Ratios)</span>
                </h3>
                <button
                  type="button"
                  onClick={() => setCoachNotes(perf.autoCoachSuggestion)}
                  className="no-print text-[10px] font-bold flex items-center gap-1 hover:underline"
                  style={{ color: paperColors.muted }}
                  title="Restaurar análisis automático"
                >
                  <RotateCcw className="w-3 h-3" />
                  <span>Auto-generar</span>
                </button>
              </div>
              
              <div
                className="p-4 rounded-xl border text-xs leading-relaxed italic"
                style={{
                  backgroundColor: paperColors.cardBg,
                  borderColor: paperColors.border,
                  color: paperColors.text
                }}
              >
                <textarea
                  ref={notesRef}
                  value={coachNotes}
                  onChange={e => setCoachNotes(e.target.value)}
                  rows={1}
                  className="w-full bg-transparent focus:outline-none resize-none overflow-hidden font-sans leading-relaxed"
                  style={{ color: paperColors.text }}
                  placeholder="Escribe tus observaciones y recomendaciones para el atleta..."
                />
              </div>

              {/* Pie de Firma */}
              <div className="mt-7 pt-4 border-t flex flex-col sm:flex-row items-center justify-between gap-4 text-xs" style={{ borderColor: paperColors.border }}>
                <div>
                  <p className="font-semibold" style={{ color: paperColors.muted }}>
                    Informe expedido por Máxima Potencia Performance System
                  </p>
                  <p className="text-[10px]" style={{ color: paperColors.subtle }}>
                    Evaluación 8D: Sentadillas, Empuje Superior, DLP Olímpicos, CMJ, Fuerza Relativa, VBT y Factor Etario
                  </p>
                </div>

                <div className="text-center sm:text-right">
                  <div className="w-44 border-b pb-1 mb-1 mx-auto sm:ml-auto" style={{ borderColor: paperColors.border }}>
                    <p className="font-bold text-xs" style={{ color: paperColors.text }}>{currentCoach?.name || 'Bayron Quezada'}</p>
                  </div>
                  <p className="text-[10px] uppercase font-bold tracking-wider" style={{ color: paperColors.accent }}>
                    {currentCoach?.title || 'Head Coach & Director Técnico'}
                  </p>
                </div>
              </div>
            </div>

          </div>
        </div>

      </div>
    </div>
  );
};
