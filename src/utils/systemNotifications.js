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
