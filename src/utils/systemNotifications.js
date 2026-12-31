import { Capacitor, registerPlugin } from '@capacitor/core';

const LocalNotify = registerPlugin('LocalNotify');
const ENABLED_KEY = 'mp_system_notifications_enabled';

export const isSystemNotificationsEnabled = () => {
  try {
    const val = localStorage.getItem(ENABLED_KEY);
    return val === null ? true : val === 'true';
  } catch {
    return true;
  }
};

export const setSystemNotificationsEnabled = (enabled) => {
  try {
    localStorage.setItem(ENABLED_KEY, enabled ? 'true' : 'false');
  } catch {}
};

export const checkSystemNotificationPermission = async () => {
  if (Capacitor.isNativePlatform()) {
    try {
      const res = await LocalNotify.checkPermission();
      return Boolean(res?.granted);
    } catch {
      return false;
    }
  }
  if (typeof window !== 'undefined' && 'Notification' in window) {
    return window.Notification.permission === 'granted';
  }
  return false;
};

export const requestSystemNotificationPermission = async () => {
  if (Capacitor.isNativePlatform()) {
    try {
      const res = await LocalNotify.requestPermission();
      return Boolean(res?.granted);
    } catch {
      return false;
    }
  }
  if (typeof window !== 'undefined' && 'Notification' in window) {
    if (window.Notification.permission === 'granted') return true;
    if (window.Notification.permission === 'denied') return false;
    try {
      const perm = await window.Notification.requestPermission();
      return perm === 'granted';
    } catch {
      return false;
    }
  }
  return false;
};

/**
 * Envía una notificación persistente del sistema (Android nativo o navegador/PWA).
 * Permanece visible en la barra del teléfono hasta que el usuario la toca (abre la app) o la descarta.
 */
export const sendSystemNotification = async ({ title, body, tag = 'mp_alert' }) => {
  if (!isSystemNotificationsEnabled()) return { shown: false, reason: 'disabled' };
  const safeTitle = String(title || 'Máxima Potencia').trim();
  const safeBody = String(body || '').trim();
  if (!safeBody) return { shown: false, reason: 'empty' };

  if (Capacitor.isNativePlatform()) {
    try {
      const id = Math.floor(Date.now() % 1000000);
      const res = await LocalNotify.show({ title: safeTitle, body: safeBody, id });
      return { shown: Boolean(res?.shown), reason: res?.reason || null };
    } catch (err) {
      return { shown: false, reason: err?.message || 'native_error' };
    }
  }

  if (typeof window !== 'undefined' && 'Notification' in window) {
    if (window.Notification.permission === 'granted') {
      try {
        const notif = new window.Notification(safeTitle, {
          body: safeBody,
          icon: '/favicon.png',
          badge: '/favicon-32x32.png',
          tag,
          requireInteraction: true
        });
        notif.onclick = () => {
          try { window.focus(); } catch {}
          notif.close();
        };
        return { shown: true };
      } catch {
        return { shown: false, reason: 'web_error' };
      }
    }
  }

  return { shown: false, reason: 'permission_required' };
};

/**
 * Muestra la notificación persistente del cronómetro en la barra superior de Android
 * y programa la alarma nativa exacta (AlarmManager.setAlarmClock) para que suene
 * incluso si el teléfono está suspendido o con la pantalla bloqueada.
 */
export const startNativeTimerNotification = async ({
  endTimeMs = 0,
  startTimeMs = 0,
  title = 'Cronómetro en curso',
  body = 'Máxima Potencia',
  alarmTitle = '¡Tiempo cumplido!',
  alarmBody = 'Descanso finalizado. Toca para volver a Máxima Potencia.',
  soundEnabled = true
} = {}) => {
  if (!Capacitor.isNativePlatform()) return { started: false, reason: 'web' };
  try {
    const res = await LocalNotify.startTimerNotification({
      endTimeMs: Number(endTimeMs) || 0,
      startTimeMs: Number(startTimeMs) || 0,
      title: String(title),
      body: String(body),
      alarmTitle: String(alarmTitle),
      alarmBody: String(alarmBody),
      soundEnabled: Boolean(soundEnabled)
    });
    return { started: Boolean(res?.started), alarmScheduled: Boolean(res?.alarmScheduled) };
  } catch (err) {
    return { started: false, reason: err?.message || 'native_error' };
  }
};

/**
 * Solicita el permiso nativo de cámara en Android antes de abrir getUserMedia en WebView.
 */
export const requestNativeCameraPermission = async () => {
  if (!Capacitor.isNativePlatform()) return true;
  try {
    const res = await LocalNotify.requestCameraPermission();
    return Boolean(res?.granted);
  } catch {
    return false;
  }
};

/**
 * Detiene la notificación en curso de la barra superior y cancela la alarma nativa programada.
 */
export const stopNativeTimerNotification = async ({ clearAlarmNotification = false } = {}) => {
  if (!Capacitor.isNativePlatform()) return { stopped: false, reason: 'web' };
  try {
    const res = await LocalNotify.stopTimerNotification({
      clearAlarmNotification: Boolean(clearAlarmNotification)
    });
    return { stopped: Boolean(res?.stopped) };
  } catch (err) {
    return { stopped: false, reason: err?.message || 'native_error' };
  }
};
