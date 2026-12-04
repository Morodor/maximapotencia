// src/utils/whatsappFormatter.js

export const sanitizePhoneNumber = (phone) => {
  if (!phone) return '';
  let cleaned = phone.replace(/[^0-9+]/g, '');
  if (cleaned.startsWith('+')) {
    cleaned = cleaned.substring(1);
  }
  return cleaned;
};

export const openWhatsApp = ({ phone = '', text = '' }) => {
  const cleanPhone = sanitizePhoneNumber(phone);
  const encodedText = encodeURIComponent(text);
  const url = cleanPhone
    ? `https://wa.me/${cleanPhone}?text=${encodedText}`
    : `https://wa.me/?text=${encodedText}`;
  window.open(url, '_blank');
};

/**
 * Genera el texto estructurado para WhatsApp de la Ficha Técnica Individual (7 Pilares + Edad)
 */
export const generateAthleteWhatsAppReport = ({
  athlete,
  coachName = 'Head Coach',
  coachTitle = 'Máxima Potencia',
  perf = null,
  coachNotes = '',
  groups = []
}) => {
  const weight = athlete?.weight || 0;
  const ageStr = perf?.ageInfo?.age !== null && perf?.ageInfo?.age !== undefined
    ? `${perf.ageInfo.age} años${perf.ageInfo.bonusPct > 0 ? ` (Bono +${perf.ageInfo.bonusPct}%)` : ''}`
    : 'N/R';

  const groupNames = groups.map(g => g.name).join(', ') || 'General';
  const today = new Date().toLocaleDateString('es-ES', {
    day: '2-digit',
    month: 'long',
    year: 'numeric'
  });

  let message = `🔥 *MÁXIMA POTENCIA* | _Ficha de Rendimiento 8D_ 🔥\n`;
  message += `━━━━━━━━━━━━━━━━━━━━━━━\n`;
  message += `👤 *Atleta:* ${athlete?.name || 'Atleta'}${athlete?.nickname ? ` ("${athlete.nickname}")` : ''}\n`;
  message += `🎂 *Edad:* ${ageStr}\n`;
  message += `👥 *Cuadrilla:* ${groupNames}\n`;
  const iwfTxt = perf?.iwfCategory?.code && perf.iwfCategory.code !== 'Sin peso'
    ? ` (${perf.iwfCategory.fullLabel})`
    : '';
  message += `⚖️ *Peso:* ${weight ? `${weight} kg${iwfTxt}` : 'N/A'}${athlete?.height ? ` | *Talla:* ${athlete.height} cm` : ''}\n`;
  if (perf?.overallScore > 0) {
    message += `🏅 *Índice Global 8D:* ${perf.overallScore}/100 pts\n`;
  }
  message += `📅 *Fecha:* ${today}\n`;
  message += `👑 *Evaluador:* ${coachName} (${coachTitle})\n`;
  message += `━━━━━━━━━━━━━━━━━━━━━━━\n\n`;

  message += `🏋️‍♂️ *LOS 8 PILARES DE FUERZA, OLÍMPICOS & VBT*\n`;
  message += `• *Sentadilla Posterior:* ${perf?.bestBackSquat > 0 ? `${perf.bestBackSquat} kg (${perf.relBackSquat}x BW)` : 'Sin registro'}\n`;
  message += `• *Sentadilla Anterior:* ${perf?.bestFrontSquat > 0 ? `${perf.bestFrontSquat} kg (${perf.relFrontSquat}x BW)` : 'Sin registro'}\n`;
  message += `• *Empuje Tren Superior:* ${perf?.bestUpperPush > 0 ? `${perf.bestUpperPush} kg (${perf.relUpperPush}x BW)` : 'Sin registro'}\n`;
  message += `• *Clean (incl. DLP):* ${perf?.bestClean > 0 ? `${perf.bestClean} kg (${perf.relClean}x BW)` : 'Sin registro'}\n`;
  message += `• *Snatch (incl. DLP):* ${perf?.bestSnatch > 0 ? `${perf.bestSnatch} kg (${perf.relSnatch}x BW)` : 'Sin registro'}\n`;
  message += `• *Fuerza Relativa Media:* ${perf?.avgRelStrength > 0 ? `${perf.avgRelStrengthStr}x Peso Corporal` : 'Sin registro'}\n`;

  message += `\n⚡ *POTENCIA ELÁSTICA & VBT*\n`;
  message += `• *Salto CMJ Promedio:* ${perf?.avgCMJ > 0 ? `${perf.avgCMJ} cm (Pico: ${perf.bestCMJ} cm)` : 'Sin registro'}\n`;
  message += `• *Velocidad VBT (Pico / Media):* ${perf?.peakVelocity > 0 ? `${perf.peakVelocity} / ${perf.avgVelocity} m/s` : 'Sin registro'}\n`;

  if (coachNotes && coachNotes.trim()) {
    message += `\n📝 *DIAGNÓSTICO & SUGERENCIAS DEL COACH*\n`;
    message += `"${coachNotes.trim()}"\n`;
  }

  message += `\n━━━━━━━━━━━━━━━━━━━━━━━\n`;
  message += `🚀 *¡A seguir superando marcas!* #MáximaPotencia #VBT`;

  return message;
};

/**
 * Genera el texto estructurado para WhatsApp del Reporte de Cuadrilla / Grupo
 */
export const generateGroupWhatsAppReport = ({
  group,
  coachName = 'Head Coach',
  athletes = [],
  groupStats = {}
}) => {
  const today = new Date().toLocaleDateString('es-ES', {
    day: '2-digit',
    month: 'long',
    year: 'numeric'
  });

  let message = `🏆 *INFORME DE CUADRILLA: ${(group?.name || 'EQUIPO').toUpperCase()}* 🏆\n`;
  message += `*Máxima Potencia Centro de Alto Rendimiento*\n`;
  message += `━━━━━━━━━━━━━━━━━━━━━━━\n`;
  message += `🛡️ *Coach Responsable:* ${coachName}\n`;
  message += `👥 *Atletas Evaluados:* ${athletes.length}${groupStats.avgAge ? ` (Edad media: ${groupStats.avgAge} años)` : ''}\n`;
  message += `📅 *Fecha:* ${today}\n`;
  if (group?.schedule) {
    message += `⏰ *Horario:* ${group.schedule}\n`;
  }
  message += `━━━━━━━━━━━━━━━━━━━━━━━\n\n`;

  message += `📊 *PROMEDIOS DE LA CUADRILLA (8 PILARES):*\n`;
  if (groupStats.avgBackSquat) message += `• Sentadilla Posterior media: ${groupStats.avgBackSquat} kg\n`;
  if (groupStats.avgFrontSquat) message += `• Sentadilla Anterior media: ${groupStats.avgFrontSquat} kg\n`;
  if (groupStats.avgUpperPush) message += `• Empuje Superior medio: ${groupStats.avgUpperPush} kg\n`;
  if (groupStats.avgClean) message += `• Clean (DLP) medio: ${groupStats.avgClean} kg\n`;
  if (groupStats.avgSnatch) message += `• Snatch (DLP) medio: ${groupStats.avgSnatch} kg\n`;
  if (groupStats.avgCMJ) message += `• Salto CMJ promedio: ${groupStats.avgCMJ} cm\n`;
  if (groupStats.avgRelStrength) message += `• Fuerza Relativa media: ${groupStats.avgRelStrength}x BW\n`;
  if (groupStats.peakVelocity) message += `• Velocidad VBT Pico/Media: ${groupStats.peakVelocity} / ${groupStats.avgVelocity} m/s\n`;

  if (groupStats.topLifters && groupStats.topLifters.length > 0) {
    message += `\n🥇 *PODIO FUERZA RELATIVA GLOBAL:*\n`;
    groupStats.topLifters.slice(0, 3).forEach((item, idx) => {
      const medals = ['🥇', '🥈', '🥉'];
      message += `${medals[idx]} *${item.name}:* ${item.ratio}x BW\n`;
    });
  }

  if (groupStats.topJumpers && groupStats.topJumpers.length > 0) {
    message += `\n🚀 *TOP SALTO CMJ PROMEDIO:*\n`;
    groupStats.topJumpers.slice(0, 3).forEach((item, idx) => {
      const medals = ['🥇', '🥈', '🥉'];
      message += `${medals[idx]} *${item.name}:* ${item.height} cm\n`;
    });
  }

  message += `\n━━━━━━━━━━━━━━━━━━━━━━━\n`;
  message += `🚀 _Generado con Máxima Potencia Pro_`;

  return message;
};
