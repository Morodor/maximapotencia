// src/components/reports/GroupReportModal.jsx
import React, { useState, useRef, useMemo } from 'react';
import { useApp } from '../../context/AppContext';
import { RadarChart } from './RadarChart';
import { generateGroupPdfReport, sharePdfReport } from '../../utils/pdfGenerator';
import { generateGroupWhatsAppReport, openWhatsApp } from '../../utils/whatsappFormatter';
import { computeTeamPerformance } from '../../utils/athleteMetrics';
import { toLocalISODate } from '../../utils/dateUtils';
import { 
  X, 
  Download, 
  Send, 
  Printer, 
  Sun, 
  Moon, 
  Users, 
  Award, 
  Trophy, 
  Zap, 
  Crown
} from 'lucide-react';

export const GroupReportModal = ({ group, isOpen, onClose }) => {
  const { athletes, rmRecords, powerRecords, sessions, wellnessLogs = [], coaches, currentCoach, showNotification, activeGymId, registeredGyms, profile } = useApp();
  const reportRef = useRef(null);

  const [pdfTheme, setPdfTheme] = useState('light');
  const [isExporting, setIsExporting] = useState(false);
  const [isSendingWa, setIsSendingWa] = useState(false);

  const groupAthletes = useMemo(() => {
    if (!group) return [];
    return athletes.filter(a => 
      (a.groupIds && a.groupIds.includes(group.id)) || 
      (group.athleteIds && group.athleteIds.includes(a.id))
    );
  }, [athletes, group]);

  const assignedCoach = group ? (coaches.find(c => c.id === group.coachId) || currentCoach) : currentCoach;

  const stats = useMemo(() => {
    const team = computeTeamPerformance(groupAthletes, rmRecords, powerRecords, sessions);

    const athleteSummaries = team.athleteMetricsList.map(({ athlete: a, metrics: m }) => ({
      id: a.id,
      name: a.name,
      nickname: a.nickname,
      age: m.ageInfo.age,
      bonusPct: m.ageInfo.bonusPct,
      weight: m.weight,
      backSquat: m.bestBackSquat,
      frontSquat: m.bestFrontSquat,
      upperPush: m.bestUpperPush,
      clean: m.bestClean,
      snatch: m.bestSnatch,
      avgCMJ: m.avgCMJ,
      avgRelStrength: m.avgRelStrength,
      peakVelocity: m.peakVelocity,
      avgVelocity: m.avgVelocity,
      overallScore: m.overallScore
    }));

    const topLifters = [...athleteSummaries]
      .filter(x => x.avgRelStrength > 0)
      .sort((a, b) => b.avgRelStrength - a.avgRelStrength)
      .slice(0, 3)
      .map(x => ({
        name: x.name,
        ratio: x.avgRelStrength.toFixed(2),
        score: x.overallScore
      }));

    const topJumpers = [...athleteSummaries]
      .filter(x => x.avgCMJ > 0)
      .sort((a, b) => b.avgCMJ - a.avgCMJ)
      .slice(0, 3)
      .map(x => ({
        name: x.name,
        height: x.avgCMJ
      }));

    const todayISO = toLocalISODate(new Date());
    const cutoff = new Date();
    cutoff.setDate(cutoff.getDate() - 30);
    const cutoffISO = toLocalISODate(cutoff);
    const recentSessions = (sessions || []).filter(s => {
      const d = toLocalISODate(s.date);
      return d && d >= cutoffISO && d <= todayISO;
    });

    const adherenceByAthlete = groupAthletes.map(a => {
      const athSes = recentSessions.filter(s => {
        const ids = Array.isArray(s.attendees) ? s.attendees : [];
        return ids.length === 0 || ids.includes(a.id);
      });
      let comp = 0;
      let just = 0;
      athSes.forEach(s => {
        const c = s.completions && s.completions[a.id];
        if (c?.completed || c?.status === 'completed') comp += 1;
        else if (c?.justified || c?.status === 'justified') just += 1;
      });
      const eff = Math.max(0, athSes.length - just);
      const pct = eff > 0 ? Math.round((comp / eff) * 100) : null;

      const lastW = (wellnessLogs || [])
        .filter(w => w.athleteId === a.id)
        .sort((x, y) => toLocalISODate(y.date).localeCompare(toLocalISODate(x.date)))[0];
      let wPct = null;
      if (lastW) {
        const vals = [lastW.sleep, lastW.fatigue, lastW.stress, lastW.doms, lastW.mood, lastW.hydration]
          .map(v => Number(v))
          .filter(v => !Number.isNaN(v) && v > 0);
        if (vals.length > 0) wPct = Math.round((vals.reduce((x, y) => x + y, 0) / (vals.length * 5)) * 100);
      }

      return { id: a.id, name: a.name, comp, just, pct, wPct };
    });

    const validAdh = adherenceByAthlete.filter(x => x.pct !== null);
    const teamAvgAdherence = validAdh.length > 0
      ? Math.round(validAdh.reduce((s, x) => s + x.pct, 0) / validAdh.length)
      : null;

    return {
      ...team,
      athleteSummaries,
      topLifters,
      topJumpers,
      adherenceByAthlete,
      teamAvgAdherence
    };
  }, [groupAthletes, rmRecords, powerRecords, sessions, wellnessLogs]);

  if (!isOpen || !group) return null;

  const activeGymObj = registeredGyms?.find(g => g.id === activeGymId);
  const gymName = activeGymObj?.name || profile?.gymName || 'Máxima Potencia Club';

  const handleDownloadPdf = async () => {
    setIsExporting(true);
    try {
      await generateGroupPdfReport({
        group,
        groupAthletes,
        assignedCoach,
        gymName,
        stats,
        theme: pdfTheme
      });
      showNotification?.('Informe PDF de cuadrilla descargado.');
    } catch (err) {
      console.error(err);
      showNotification?.('Error al generar el PDF de cuadrilla.', true);
    } finally {
      setIsExporting(false);
    }
  };

  const handleSendWhatsApp = async () => {
    setIsSendingWa(true);
    try {
      const text = generateGroupWhatsAppReport({
        group,
        coachName: assignedCoach?.name || 'Head Coach',
        athletes: groupAthletes,
        groupStats: stats
      });
      const { doc, filename } = await generateGroupPdfReport({
        group,
        groupAthletes,
        assignedCoach,
        gymName,
        stats,
        theme: pdfTheme,
        returnDoc: true
      });
      const result = await sharePdfReport({
        doc,
        filename,
        title: `Informe Cuadrilla: ${group.name}`,
        text,
        preferWhatsApp: true
      });
      if (result.method === 'fallback-download') {
        showNotification?.('PDF de cuadrilla descargado. Adjúntalo en WhatsApp.');
      }
    } catch (err) {
      console.error('Error al compartir PDF de cuadrilla:', err);
      showNotification?.('No se pudo adjuntar el PDF. Abriendo WhatsApp con resumen...', true);
      const text = generateGroupWhatsAppReport({
        group,
        coachName: assignedCoach?.name || 'Head Coach',
        athletes: groupAthletes,
        groupStats: stats
      });
      openWhatsApp({ text });
    } finally {
      setIsSendingWa(false);
    }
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
        accent: '#f87171',
        amber: '#fbbf24',
        emerald: '#34d399',
        sky: '#38bdf8'
      }
    : {
        bg: '#ffffff',
        cardBg: '#f8fafc',
        altBg: '#e2e8f0',
        border: '#cbd5e1',
        text: '#0f172a',
        muted: '#475569',
        accent: '#dc2626',
        amber: '#d97706',
        emerald: '#059669',
        sky: '#0284c7'
      };

  return (
    <div className="printable-modal-root fixed inset-0 z-50 bg-black/85 backdrop-blur-sm flex items-center justify-center p-2 sm:p-4 overflow-y-auto">
      <div className="printable-modal-card bg-slate-900 border border-slate-800 rounded-3xl w-full max-w-5xl shadow-2xl relative my-auto max-h-[96vh] flex flex-col overflow-hidden animate-in fade-in zoom-in-95 duration-150">
        
        {/* Barra Superior */}
        <div className="no-print flex flex-wrap items-center justify-between gap-3 px-6 py-4 bg-slate-950/80 border-b border-slate-800 shrink-0">
          <div className="flex items-center gap-2">
            <Trophy className="w-5 h-5 text-amber-500" />
            <h3 className="text-base sm:text-lg font-black text-white">
              Informe Oficial 8D de Cuadrilla: {group.name}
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
                <span className="hidden sm:inline">Oscuro</span>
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
                <span className="hidden sm:inline">Blanco</span>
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

        {/* Acciones */}
        <div className="no-print bg-slate-900/90 border-b border-slate-800/80 px-6 py-3 flex flex-wrap items-center justify-between gap-3 shrink-0">
          <button
            type="button"
            onClick={handleSendWhatsApp}
            disabled={isSendingWa}
            className="flex items-center gap-1.5 bg-emerald-600 hover:bg-emerald-500 disabled:opacity-60 text-white font-bold text-xs px-4 py-2 rounded-xl shadow-md shadow-emerald-950/40 transition-all"
          >
            <Send className="w-3.5 h-3.5" />
            <span>{isSendingWa ? 'Generando PDF...' : 'Compartir PDF en WhatsApp'}</span>
          </button>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleDownloadPdf}
              disabled={isExporting}
              className="flex items-center gap-1.5 bg-red-600 hover:bg-red-500 disabled:bg-slate-800 text-white font-bold text-xs px-4 py-2 rounded-xl shadow-lg shadow-red-950/40 transition-all"
            >
              <Download className="w-3.5 h-3.5" />
              <span>{isExporting ? 'Generando...' : 'Descargar PDF Cuadrilla (A4)'}</span>
            </button>

            <button
              type="button"
              onClick={() => window.print()}
              className="hidden sm:flex items-center gap-1.5 bg-slate-800 hover:bg-slate-700 text-slate-300 font-bold text-xs px-3 py-2 rounded-xl transition-all"
            >
              <Printer className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        {/* Contenedor Imprimible */}
        <div className="printable-scroll-wrap p-4 sm:p-6 overflow-y-auto custom-scrollbar flex-1 bg-slate-950/40">
          <div
            ref={reportRef}
            className="printable-report-sheet w-full max-w-[860px] mx-auto p-6 sm:p-8 rounded-2xl border shadow-2xl transition-colors"
            style={{
              minHeight: '1000px',
              backgroundColor: paperColors.bg,
              color: paperColors.text,
              borderColor: paperColors.border
            }}
          >
            {/* Cabecera */}
            <div className="pb-5 border-b flex flex-col sm:flex-row items-center justify-between gap-4" style={{ borderColor: paperColors.border }}>
              <div className="flex items-center gap-4 text-center sm:text-left">
                <div 
                  className="w-14 h-14 rounded-2xl flex items-center justify-center font-black text-xl text-white shadow-lg shrink-0"
                  style={{ backgroundColor: group.color || '#ef4444', color: '#ffffff' }}
                >
                  {(group.name || 'G').charAt(0).toUpperCase()}
                </div>
                <div>
                  <h1 className="text-xl sm:text-2xl font-black uppercase tracking-tight" style={{ color: paperColors.text }}>
                    CUADRILLA: {group.name}
                  </h1>
                  <p className="text-xs font-semibold tracking-wider uppercase" style={{ color: paperColors.accent }}>
                    Informe Colectivo 8D • {gymName}
                  </p>
                </div>
              </div>

              <div className="text-center sm:text-right text-xs space-y-1">
                <span
                  className="inline-block font-mono font-bold px-2.5 py-0.5 rounded-full border"
                  style={{ backgroundColor: paperColors.altBg, borderColor: paperColors.border, color: paperColors.text }}
                >
                  {groupAthletes.length} Atletas {stats.avgAge > 0 ? `• Edad media ${stats.avgAge} años` : ''}
                </span>
                <p style={{ color: paperColors.muted }}>
                  Coach: <strong style={{ color: paperColors.text }}>{assignedCoach?.name || 'Bayron Quezada'}</strong>
                </p>
              </div>
            </div>

            {/* Radar 8D Promedio + KPIs Colectivos */}
            <div className="py-6 border-b grid grid-cols-1 md:grid-cols-12 gap-6 items-center" style={{ borderColor: paperColors.border }}>
              <div className="md:col-span-5">
                <h4 className="text-xs font-black uppercase tracking-wider mb-1 flex items-center gap-1.5" style={{ color: paperColors.text }}>
                  <Award className="w-4 h-4" style={{ color: paperColors.accent }} />
                  <span>Radar 8D Promedio del Equipo</span>
                </h4>
                <RadarChart data={stats.teamRadarData} theme={pdfTheme} size={255} />
              </div>

              <div className="md:col-span-7 grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                {[
                  { label: 'Sent. Posterior', val: stats.avgBackSquat > 0 ? `${stats.avgBackSquat} kg` : '-', col: paperColors.accent },
                  { label: 'Sent. Anterior', val: stats.avgFrontSquat > 0 ? `${stats.avgFrontSquat} kg` : '-', col: paperColors.text },
                  { label: 'Empuje Sup.', val: stats.avgUpperPush > 0 ? `${stats.avgUpperPush} kg` : '-', col: paperColors.amber },
                  { label: 'Clean (DLP)', val: stats.avgClean > 0 ? `${stats.avgClean} kg` : '-', col: paperColors.emerald },
                  { label: 'Snatch (DLP)', val: stats.avgSnatch > 0 ? `${stats.avgSnatch} kg` : '-', col: paperColors.accent },
                  { label: 'Salto CMJ Prom.', val: stats.avgCMJ > 0 ? `${stats.avgCMJ} cm` : '-', col: paperColors.amber },
                  { label: 'Fuerza Rel. Media', val: stats.avgRelStrength > 0 ? `${stats.avgRelStrength}x BW` : '-', col: paperColors.sky },
                  { label: 'VBT Pico / Media', val: stats.peakVelocity > 0 ? `${stats.peakVelocity}/${stats.avgVelocity} m/s` : '-', col: paperColors.text }
                ].map((kpi) => (
                  <div
                    key={kpi.label}
                    className="p-3 rounded-xl border text-center"
                    style={{ backgroundColor: paperColors.cardBg, borderColor: paperColors.border }}
                  >
                    <p className="text-[10px] font-bold uppercase" style={{ color: paperColors.muted }}>{kpi.label}</p>
                    <p className="text-sm sm:text-base font-black font-mono mt-0.5" style={{ color: kpi.col }}>{kpi.val}</p>
                  </div>
                ))}
              </div>
            </div>

            {/* Podios */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 py-5">
              <div className="p-4 rounded-xl border" style={{ backgroundColor: paperColors.cardBg, borderColor: paperColors.border }}>
                <h4 className="text-xs font-black uppercase tracking-wider mb-2.5 flex items-center gap-1.5" style={{ color: paperColors.amber }}>
                  <Crown className="w-4 h-4" />
                  <span>Top Fuerza Relativa Media (x BW)</span>
                </h4>
                {stats.topLifters.length === 0 ? (
                  <p className="text-xs italic" style={{ color: paperColors.muted }}>Sin marcas suficientes</p>
                ) : (
                  <div className="space-y-1.5">
                    {stats.topLifters.map((item, idx) => (
                      <div key={idx} className="flex items-center justify-between text-xs py-1">
                        <span className="font-bold flex items-center gap-2" style={{ color: paperColors.text }}>
                          <span>{['🥇', '🥈', '🥉'][idx]}</span>
                          <span>{item.name}</span>
                        </span>
                        <span className="font-mono font-bold" style={{ color: paperColors.sky }}>
                          {item.ratio}x BW <span className="text-[10px] font-normal" style={{ color: paperColors.muted }}>({item.score} pts)</span>
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="p-4 rounded-xl border" style={{ backgroundColor: paperColors.cardBg, borderColor: paperColors.border }}>
                <h4 className="text-xs font-black uppercase tracking-wider mb-2.5 flex items-center gap-1.5" style={{ color: paperColors.amber }}>
                  <Zap className="w-4 h-4" />
                  <span>Top Salto CMJ Promedio</span>
                </h4>
                {stats.topJumpers.length === 0 ? (
                  <p className="text-xs italic" style={{ color: paperColors.muted }}>Sin saltos registrados</p>
                ) : (
                  <div className="space-y-1.5">
                    {stats.topJumpers.map((item, idx) => (
                      <div key={idx} className="flex items-center justify-between text-xs py-1">
                        <span className="font-bold flex items-center gap-2" style={{ color: paperColors.text }}>
                          <span>{['🥇', '🥈', '🥉'][idx]}</span>
                          <span>{item.name}</span>
                        </span>
                        <span className="font-mono font-bold" style={{ color: paperColors.amber }}>
                          {item.height} cm
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>

            {/* Tabla Detallada de Miembros (8 Pilares + Edad) */}
            <div className="space-y-2">
              <h4 className="text-xs font-black uppercase tracking-wider flex items-center gap-1.5" style={{ color: paperColors.text }}>
                <Users className="w-4 h-4" style={{ color: paperColors.muted }} />
                <span>Nómina Individual (Sentadillas, Empuje Sup., DLP, CMJ, F. Relativa, VBT y Edad)</span>
              </h4>

              {/* Vista móvil en tarjetas (sin scroll horizontal) */}
              <div className="sm:hidden space-y-2.5">
                {stats.athleteSummaries.map((ath, idx) => (
                  <div
                    key={ath.id || idx}
                    className="p-3 rounded-xl border space-y-2"
                    style={{ backgroundColor: paperColors.cardBg, borderColor: paperColors.border }}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="min-w-0">
                        <p className="text-xs font-black truncate" style={{ color: paperColors.text }}>
                          {ath.name}
                        </p>
                        <p className="text-[10px]" style={{ color: paperColors.muted }}>
                          {ath.age !== null ? `${ath.age} años` : 'Edad s/d'}
                          {ath.weight ? ` • ${ath.weight} kg` : ''}
                        </p>
                      </div>
                      <span
                        className="text-[11px] font-mono font-black px-2 py-0.5 rounded-full shrink-0"
                        style={{ backgroundColor: paperColors.altBg, color: paperColors.sky }}
                      >
                        8D: {ath.overallScore || 0} pts
                      </span>
                    </div>

                    <div className="grid grid-cols-4 gap-1.5 text-center">
                      <div className="p-1.5 rounded-lg" style={{ backgroundColor: paperColors.altBg }}>
                        <p className="text-[9px] uppercase font-bold" style={{ color: paperColors.muted }}>S.Post</p>
                        <p className="text-[11px] font-mono font-bold" style={{ color: paperColors.accent }}>
                          {ath.backSquat > 0 ? `${ath.backSquat}k` : '-'}
                        </p>
                      </div>
                      <div className="p-1.5 rounded-lg" style={{ backgroundColor: paperColors.altBg }}>
                        <p className="text-[9px] uppercase font-bold" style={{ color: paperColors.muted }}>S.Ant</p>
                        <p className="text-[11px] font-mono font-bold" style={{ color: paperColors.text }}>
                          {ath.frontSquat > 0 ? `${ath.frontSquat}k` : '-'}
                        </p>
                      </div>
                      <div className="p-1.5 rounded-lg" style={{ backgroundColor: paperColors.altBg }}>
                        <p className="text-[9px] uppercase font-bold" style={{ color: paperColors.muted }}>Empuje</p>
                        <p className="text-[11px] font-mono font-bold" style={{ color: paperColors.amber }}>
                          {ath.upperPush > 0 ? `${ath.upperPush}k` : '-'}
                        </p>
                      </div>
                      <div className="p-1.5 rounded-lg" style={{ backgroundColor: paperColors.altBg }}>
                        <p className="text-[9px] uppercase font-bold" style={{ color: paperColors.muted }}>Clean</p>
                        <p className="text-[11px] font-mono font-bold" style={{ color: paperColors.emerald }}>
                          {ath.clean > 0 ? `${ath.clean}k` : '-'}
                        </p>
                      </div>
                      <div className="p-1.5 rounded-lg" style={{ backgroundColor: paperColors.altBg }}>
                        <p className="text-[9px] uppercase font-bold" style={{ color: paperColors.muted }}>Snatch</p>
                        <p className="text-[11px] font-mono font-bold" style={{ color: paperColors.accent }}>
                          {ath.snatch > 0 ? `${ath.snatch}k` : '-'}
                        </p>
                      </div>
                      <div className="p-1.5 rounded-lg" style={{ backgroundColor: paperColors.altBg }}>
                        <p className="text-[9px] uppercase font-bold" style={{ color: paperColors.muted }}>CMJ</p>
                        <p className="text-[11px] font-mono font-bold" style={{ color: paperColors.amber }}>
                          {ath.avgCMJ > 0 ? `${ath.avgCMJ}c` : '-'}
                        </p>
                      </div>
                      <div className="p-1.5 rounded-lg" style={{ backgroundColor: paperColors.altBg }}>
                        <p className="text-[9px] uppercase font-bold" style={{ color: paperColors.muted }}>F.Rel</p>
                        <p className="text-[11px] font-mono font-black" style={{ color: paperColors.sky }}>
                          {ath.avgRelStrength > 0 ? `${ath.avgRelStrength.toFixed(2)}x` : '-'}
                        </p>
                      </div>
                      <div className="p-1.5 rounded-lg" style={{ backgroundColor: paperColors.altBg }}>
                        <p className="text-[9px] uppercase font-bold" style={{ color: paperColors.muted }}>VBT</p>
                        <p className="text-[10px] font-mono font-bold" style={{ color: paperColors.text }}>
                          {ath.peakVelocity > 0 ? `${ath.peakVelocity}/${ath.avgVelocity}` : '-'}
                        </p>
                      </div>
                    </div>
                  </div>
                ))}
              </div>

              {/* Tabla desktop */}
              <div className="hidden sm:block overflow-x-auto">
                <table className="w-full text-[11px] text-left border-collapse">
                  <thead>
                    <tr style={{ backgroundColor: paperColors.altBg, color: paperColors.muted }}>
                      <th className="py-2 px-2 rounded-l-lg">Atleta</th>
                      <th className="py-2 px-1 text-center">Edad</th>
                      <th className="py-2 px-1 text-center">S.Post</th>
                      <th className="py-2 px-1 text-center">S.Ant</th>
                      <th className="py-2 px-1 text-center">Emp.</th>
                      <th className="py-2 px-1 text-center">Clean</th>
                      <th className="py-2 px-1 text-center">Snatch</th>
                      <th className="py-2 px-1 text-center">CMJ</th>
                      <th className="py-2 px-1 text-center">F.Rel</th>
                      <th className="py-2 px-2 text-right rounded-r-lg">VBT P/M</th>
                    </tr>
                  </thead>
                  <tbody>
                    {stats.athleteSummaries.map((ath, idx) => (
                      <tr
                        key={idx}
                        className="border-b"
                        style={{
                          borderColor: paperColors.border,
                          backgroundColor: idx % 2 === 1 ? paperColors.cardBg : 'transparent'
                        }}
                      >
                        <td className="py-2 px-2 font-bold" style={{ color: paperColors.text }}>
                          {ath.name}
                        </td>
                        <td className="py-2 px-1 text-center font-mono" style={{ color: paperColors.muted }}>
                          {ath.age !== null ? `${ath.age}a` : '-'}
                        </td>
                        <td className="py-2 px-1 text-center font-mono font-bold" style={{ color: paperColors.accent }}>
                          {ath.backSquat > 0 ? ath.backSquat : '-'}
                        </td>
                        <td className="py-2 px-1 text-center font-mono" style={{ color: paperColors.text }}>
                          {ath.frontSquat > 0 ? ath.frontSquat : '-'}
                        </td>
                        <td className="py-2 px-1 text-center font-mono font-bold" style={{ color: paperColors.amber }}>
                          {ath.upperPush > 0 ? ath.upperPush : '-'}
                        </td>
                        <td className="py-2 px-1 text-center font-mono font-bold" style={{ color: paperColors.emerald }}>
                          {ath.clean > 0 ? ath.clean : '-'}
                        </td>
                        <td className="py-2 px-1 text-center font-mono font-bold" style={{ color: paperColors.accent }}>
                          {ath.snatch > 0 ? ath.snatch : '-'}
                        </td>
                        <td className="py-2 px-1 text-center font-mono font-bold" style={{ color: paperColors.amber }}>
                          {ath.avgCMJ > 0 ? ath.avgCMJ : '-'}
                        </td>
                        <td className="py-2 px-1 text-center font-mono font-black" style={{ color: paperColors.sky }}>
                          {ath.avgRelStrength > 0 ? `${ath.avgRelStrength.toFixed(2)}x` : '-'}
                        </td>
                        <td className="py-2 px-2 text-right font-mono" style={{ color: paperColors.text }}>
                          {ath.peakVelocity > 0 ? `${ath.peakVelocity}/${ath.avgVelocity}` : '-'}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Resumen de Adherencia & Bienestar del Equipo (30 días) */}
            {stats.adherenceByAthlete && stats.adherenceByAthlete.length > 0 && (
              <div className="py-5 border-b" style={{ borderColor: paperColors.border }}>
                <div className="flex items-center justify-between gap-2 mb-3">
                  <h3 className="text-xs font-black uppercase tracking-wider" style={{ color: paperColors.text }}>
                    Adherencia & Wellness del Equipo (Últimos 30 días)
                  </h3>
                  {stats.teamAvgAdherence !== null && (
                    <span className="text-xs font-mono font-black" style={{ color: paperColors.emerald }}>
                      Promedio Equipo: {stats.teamAvgAdherence}%
                    </span>
                  )}
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 text-[11px]">
                  {stats.adherenceByAthlete.map(row => (
                    <div
                      key={row.id}
                      className="p-2.5 rounded-xl border flex items-center justify-between gap-2"
                      style={{ backgroundColor: paperColors.cardBg, borderColor: paperColors.border }}
                    >
                      <div className="min-w-0">
                        <p className="font-bold truncate" style={{ color: paperColors.text }}>{row.name}</p>
                        <p className="text-[10px]" style={{ color: paperColors.muted }}>
                          {row.comp} hechas{row.just > 0 ? ` · ${row.just} just.` : ''}
                          {row.wPct !== null ? ` · W ${row.wPct}%` : ''}
                        </p>
                      </div>
                      <span
                        className="font-mono font-black shrink-0"
                        style={{
                          color: row.pct === null ? paperColors.muted : row.pct >= 80 ? paperColors.emerald : paperColors.amber
                        }}
                      >
                        {row.pct !== null ? `${row.pct}%` : 'S/D'}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Firma */}
            <div className="mt-7 pt-4 border-t flex items-center justify-between text-[11px]" style={{ borderColor: paperColors.border, color: paperColors.muted }}>
              <p>Generado por Máxima Potencia Pro • Evaluación Integral 8D</p>
              <p>Coach a cargo: <strong style={{ color: paperColors.text }}>{assignedCoach?.name}</strong></p>
            </div>

          </div>
        </div>

      </div>
    </div>
  );
};
