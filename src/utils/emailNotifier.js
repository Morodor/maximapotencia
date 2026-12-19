// src/utils/emailNotifier.js
// Servicio liviano de notificaciones por correo vía Google Apps Script Web App

export const EMAIL_WEBHOOK_URL =
  'https://script.google.com/macros/s/AKfycbwvUTEEIdg3r2GzStTcJ5Xiv84LAYqlNY5NVCuN_mgA0sg8EcwvkoZF6NfXJqPohzJ_bA/exec';

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export const extractAthleteEmails = (athleteList = []) => {
  const seen = new Set();
  const emails = [];
  (athleteList || []).forEach((ath) => {
    const raw = String(ath?.email || ath?.linkedUserEmail || ath?.userEmail || '')
      .trim()
      .toLowerCase();
    if (raw && EMAIL_REGEX.test(raw) && !seen.has(raw)) {
      seen.add(raw);
      emails.push(raw);
    }
  });
  return emails;
};

const escapeHtml = (str = '') =>
  String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');

/**
 * Envía una notificación por correo a los atletas asignados a un Mesociclo o paquete de sesiones.
 * Usa text/plain + mode:'no-cors' para evitar bloqueos de preflight CORS con Google Apps Script.
 */
export const sendPlanNotificationEmail = async ({
  athletes = [],
  planTitle = 'Nuevo Plan de Entrenamiento',
  planDetails = '',
  gymName = 'Máxima Potencia',
  coachName = '',
  selfScheduleByAthlete = false,
  startDate = '',
  appUrl = 'https://maximapotencia.web.app'
}) => {
  const recipients = extractAthleteEmails(athletes);
  if (recipients.length === 0) {
    return { ok: false, count: 0, reason: 'no_emails' };
  }

  const cleanTitle = String(planTitle || 'Nuevo Plan de Entrenamiento').trim();
  const cleanGym = String(gymName || 'Máxima Potencia').trim();
  const subject = selfScheduleByAthlete
    ? `[${cleanGym}] Nuevo plan listo para agendar: ${cleanTitle}`
    : `[${cleanGym}] Nuevo plan de entrenamiento: ${cleanTitle}`;

  const actionText = selfScheduleByAthlete
    ? 'Tu entrenador habilitó fechas libres para que tú elijas cuándo entrenar. Entra a la app -> Sesiones -> Mesociclos & Auto-Kilos y pulsa "Agendar en mi Calendario" para seleccionar tu fecha de inicio y tus días de la semana.'
    : startDate
      ? `Inicio programado: ${startDate}. Entra a la app para revisar tus sesiones y kilos auto-calculados según tu 1RM vigente.`
      : 'Entra a la app para revisar tus sesiones y kilos auto-calculados según tu 1RM vigente.';

  const textBody = [
    `Hola,`,
    ``,
    `Tienes una nueva planificación disponible en ${cleanGym}${coachName ? ` (Entrenador: ${coachName})` : ''}:`,
    `Plan: ${cleanTitle}`,
    planDetails ? `Detalle: ${planDetails}` : '',
    ``,
    actionText,
    ``,
    `Abrir Máxima Potencia: ${appUrl}`
  ]
    .filter(Boolean)
    .join('\n');

  const htmlBody = `
    <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; background:#0b1120; color:#e2e8f0; padding:24px; border-radius:16px; max-width:560px; margin:0 auto;">
      <div style="border-bottom:1px solid #1e293b; padding-bottom:14px; margin-bottom:18px;">
        <div style="font-size:11px; font-weight:800; letter-spacing:1.2px; text-transform:uppercase; color:#f59e0b;">
          MÁXIMA POTENCIA · ${escapeHtml(cleanGym)}
        </div>
        <h2 style="margin:6px 0 0; font-size:20px; color:#ffffff;">
          ${escapeHtml(cleanTitle)}
        </h2>
      </div>

      ${planDetails ? `<p style="margin:0 0 14px; font-size:13px; color:#94a3b8;">${escapeHtml(planDetails)}</p>` : ''}

      <div style="background:#0f172a; border:1px solid #334155; border-radius:12px; padding:14px 16px; margin-bottom:20px; font-size:14px; line-height:1.5; color:#f1f5f9;">
        ${escapeHtml(actionText)}
      </div>

      <a href="${escapeHtml(appUrl)}" style="display:inline-block; background:#f59e0b; color:#020617; font-weight:800; font-size:14px; text-decoration:none; padding:12px 22px; border-radius:10px;">
        Abrir Máxima Potencia
      </a>

      <p style="margin:20px 0 0; font-size:11px; color:#64748b;">
        Enviado automáticamente desde Máxima Potencia${coachName ? ` por ${escapeHtml(coachName)}` : ''}.
      </p>
    </div>
  `.trim();

  try {
    await fetch(EMAIL_WEBHOOK_URL, {
      method: 'POST',
      mode: 'no-cors',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify({
        recipients,
        subject,
        textBody,
        htmlBody
      })
    });
    return { ok: true, count: recipients.length, recipients };
  } catch (err) {
    console.error('Error enviando notificación por correo:', err);
    return { ok: false, count: 0, reason: err?.message || 'network_error' };
  }
};
