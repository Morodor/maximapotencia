import React, { createContext, useContext, useState, useEffect } from 'react';
import { App as CapApp } from '@capacitor/app';
import { Browser } from '@capacitor/browser';
import { Capacitor } from '@capacitor/core';
import { 
  getGymRefs,
  getActiveGymId,
  setActiveGymId,
  DEFAULT_GYM_ID,
  auth,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  sendPasswordResetEmail,
  signOut,
  onAuthStateChanged,
  GoogleAuthProvider,
  signInWithPopup,
  signInWithRedirect,
  getRedirectResult,
  signInWithCredential,
  updateProfile,
  registeredUsersRef,
  registeredGymsRef,
  adminAuditLogsRef,
  joinRequestsRef,
  getDoc,
  getDocs,
  onSnapshot,
  addDoc,
  updateDoc,
  deleteDoc,
  setDoc,
  doc,
  db,
  serverTimestamp,
  writeBatch,
  query,
  orderBy,
  limit
} from '../config/firebase';
import { DEFAULT_EXERCISES_DATA, DEPRECATED_DUPLICATE_EXERCISES } from '../data/defaultExercises';
import { sendPlanNotificationEmail } from '../utils/emailNotifier';
import { 
  CURRENT_APP_VERSION, 
  DEFAULT_APK_URL,
  compareVersions,
  isNewerVersion, 
  downloadAndInstallUpdate 
} from '../utils/updateManager';
import {
  DEFAULT_CUSTOM_THEME,
  loadCustomThemeConfig,
  saveCustomThemeConfig,
  applyCustomThemeToDom,
  clearCustomThemeFromDom,
  isCustomConfigLight
} from '../utils/customThemeEngine';
import { isSameExercise } from '../utils/vbtAnalysis';
import { computeAthleteAchievements } from '../utils/achievementsEngine';
import { parseLocalDate, toLocalISODate } from '../utils/dateUtils';
import { offloadVbtSnapshotsToStorage } from '../utils/storageHelper';
import { sendSystemNotification } from '../utils/systemNotifications';

const normalizeRecordDateISO = (rawDate) => {
  if (!rawDate) return '';
  if (typeof rawDate === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(rawDate.trim())) {
    return rawDate.trim();
  }
  const parsed = parseLocalDate(rawDate, null);
  if (!parsed || Number.isNaN(parsed.getTime())) return String(rawDate).slice(0, 10);
  return toLocalISODate(parsed);
};

const buildRMContentSig = (r = {}) => {
  const ex = String(r.exercise || '').toLowerCase().trim();
  const w = Number((parseFloat(r.weight) || 0).toFixed(2));
  const d = normalizeRecordDateISO(r.date);
  return `${ex}|${w}|${d}`;
};

const buildPowerContentSig = (p = {}) => {
  const ex = String(p.exercise || '').toLowerCase().trim();
  const dist = Number((parseFloat(p.distance) || 0).toFixed(2));
  const vel = Number((parseFloat(p.velocity) || 0).toFixed(3));
  const load = Number((parseFloat(p.load) || 0).toFixed(2));
  const d = normalizeRecordDateISO(p.date);
  return `${ex}|${dist}|${vel}|${load}|${d}`;
};

const dedupeGymRecords = (rawList = [], sigBuilder) => {
  // Ordenar poniendo primero los documentos originales (no 'shared_') para conservar el canónico
  const ordered = [...rawList].sort((a, b) => {
    const aShared = String(a.id || '').startsWith('shared_') ? 1 : 0;
    const bShared = String(b.id || '').startsWith('shared_') ? 1 : 0;
    return aShared - bShared;
  });
  const seen = new Map();
  const uniqueList = [];
  const duplicateIds = [];
  const autoSyncDuplicateIds = [];

  for (const item of ordered) {
    const key = `${item.userId || ''}:::${sigBuilder(item)}`;
    if (!seen.has(key)) {
      seen.set(key, item.id);
      uniqueList.push(item);
    } else {
      duplicateIds.push(item.id);
      if (String(item.id || '').startsWith('shared_rm_sync_') || String(item.id || '').startsWith('shared_pwr_sync_')) {
        autoSyncDuplicateIds.push(item.id);
      }
    }
  }
  return { uniqueList, duplicateIds, autoSyncDuplicateIds };
};

const hashCoachPin = async (pin = '') => {
  const clean = String(pin || '').trim();
  if (!clean) return '';
  if (clean.startsWith('sha256:')) return clean;
  try {
    if (typeof window !== 'undefined' && window.crypto?.subtle) {
      const bytes = new TextEncoder().encode(clean);
      const digest = await window.crypto.subtle.digest('SHA-256', bytes);
      const hex = Array.from(new Uint8Array(digest)).map(b => b.toString(16).padStart(2, '0')).join('');
      return `sha256:${hex}`;
    }
  } catch {}
  return clean;
};

const AppContext = createContext();

export const AVAILABLE_THEMES = [
  // --- GRUPO 1: MODOS CLAROS Y LUMINOSOS (Fondos No Oscuros) ---
  {
    id: 'light-sport',
    name: 'Blanco Deportivo',
    subtitle: 'Luz Diurna & Alto Rendimiento',
    category: 'light',
    isLight: true,
    colorHex: '#ef4444',
    bgHex: '#f1f5f9',
    surfaceHex: '#ffffff',
    borderHex: '#cbd5e1',
    environmentName: 'Blanco & Gris Perla Atlético',
    description: 'Fondo blanco deportivo y gris perla con tarjetas luminosas y acento rojo carmesí de alta visibilidad para entrenamientos diurnos.'
  },
  {
    id: 'light-titanium',
    name: 'Titanio Platino',
    subtitle: 'Laboratorio Biomecánico Clean',
    category: 'light',
    isLight: true,
    colorHex: '#2563eb',
    bgHex: '#eef2f6',
    surfaceHex: '#f8fafc',
    borderHex: '#cbd5e1',
    environmentName: 'Titanio & Acero Claro',
    description: 'Fondo titanio industrial claro con superficies platino satinado y acento azul cobalto eléctrico para análisis VBT y métricas.'
  },
  {
    id: 'light-sand',
    name: 'Arena & Marfil',
    subtitle: 'Calidez & Cero Fatiga',
    category: 'light',
    isLight: true,
    colorHex: '#d97706',
    bgHex: '#f7f4ec',
    surfaceHex: '#fffef9',
    borderHex: '#dfd7c5',
    environmentName: 'Arena Solar & Marfil Orgánico',
    description: 'Fondo marfil cálido suave que reduce el deslumbramiento y fatiga visual, combinado con acentos ámbar y oro olímpico.'
  },
  {
    id: 'light-mint',
    name: 'Menta Clínica',
    subtitle: 'Fisiología & Laboratorio',
    category: 'light',
    isLight: true,
    colorHex: '#059669',
    bgHex: '#edf5f2',
    surfaceHex: '#ffffff',
    borderHex: '#c5dbd3',
    environmentName: 'Menta Glaciar & Blanco Puro',
    description: 'Estética limpia de laboratorio deportivo y fisiología con fondo menta suave, tarjetas blancas y acento esmeralda.'
  },
  {
    id: 'slate-contrast',
    name: 'Pizarra Mate',
    subtitle: 'Equilibrio Medio (No Negro)',
    category: 'tinted',
    isLight: false,
    colorHex: '#84cc16',
    bgHex: '#1e293b',
    surfaceHex: '#334155',
    borderHex: '#475569',
    environmentName: 'Pizarra Grafito Neutro',
    description: 'Fondo gris pizarra neutro intermedio (sin ser negro profundo) con acentos verde lima flúor de alta energía deportiva.'
  },

  // --- GRUPO 2: AMBIENTES VÍVIDOS Y TINTADOS ---
  {
    id: 'military-green',
    name: 'Verde Táctico',
    subtitle: 'Fuerza Bruta & Box Militar',
    category: 'tinted',
    isLight: false,
    colorHex: '#84cc16',
    bgHex: '#0c150e',
    surfaceHex: '#142417',
    borderHex: '#234229',
    environmentName: 'Bosque Militar Táctico',
    description: 'Fondo verde oliva militar profundo con superficies tácticas y acentos lima flúor de máxima agresividad y potencia.'
  },
  {
    id: 'cyber-pink',
    name: 'Sunset Neón',
    subtitle: 'Synthwave & Alta Energía',
    category: 'tinted',
    isLight: false,
    colorHex: '#ec4899',
    bgHex: '#140315',
    surfaceHex: '#220724',
    borderHex: '#45104a',
    environmentName: 'Cyber Sunset Neón',
    description: 'Fondo ciruela y magenta ultra estilizado con acentos rosa neón brillante inspirados en la estética synthwave.'
  },
  {
    id: 'crimson-blood',
    name: 'Carmesí Furia',
    subtitle: 'Intensidad Extrema & Sangre',
    category: 'tinted',
    isLight: false,
    colorHex: '#f43f5e',
    bgHex: '#150306',
    surfaceHex: '#26070c',
    borderHex: '#4d1219',
    environmentName: 'Furia Carmesí Oscuro',
    description: 'Fondo carbón teñido en rojo sangre con superficies vino tinto oscuro y acentos carmesí de máximo fuego competitivo.'
  },
  {
    id: 'ocean-royal',
    name: 'Azul Zafiro',
    subtitle: 'Enfoque & Precisión Marina',
    category: 'tinted',
    isLight: false,
    colorHex: '#38bdf8',
    bgHex: '#030c18',
    surfaceHex: '#07172c',
    borderHex: '#102d54',
    environmentName: 'Zafiro Real Marino',
    description: 'Fondo azul marino zafiro profundo con superficies cobalto y acentos celestes brillantes para serenidad y máxima concentración.'
  },
  {
    id: 'magma-orange',
    name: 'Magma Vulcano',
    subtitle: 'Aceleración & Potencia',
    category: 'tinted',
    isLight: false,
    colorHex: '#f97316',
    bgHex: '#140702',
    surfaceHex: '#230e04',
    borderHex: '#481f0b',
    environmentName: 'Lava Volcánica Élite',
    description: 'Fondo carbón cálido volcánico con superficies brasa y acentos naranja de alta visibilidad para velocidad explosiva.'
  },
  {
    id: 'nordic-frost',
    name: 'Ártico Nórdico',
    subtitle: 'Precisión Turquesa Boreal',
    category: 'tinted',
    isLight: false,
    colorHex: '#14b8a6',
    bgHex: '#0b181f',
    surfaceHex: '#12252f',
    borderHex: '#264a5c',
    environmentName: 'Pizarra Polar & Turquesa',
    description: 'Atmósfera escandinava serena en pizarra polar con tarjetas fiordo y acentos turquesa boreal de alto contraste.'
  },
  {
    id: 'copper-espresso',
    name: 'Cobre Imperial',
    subtitle: 'Club Clásico Halterofilia',
    category: 'tinted',
    isLight: false,
    colorHex: '#d96b43',
    bgHex: '#0d0806',
    surfaceHex: '#17100c',
    borderHex: '#38271f',
    environmentName: 'Espresso Tostado & Cobre',
    description: 'Inspirado en clubes clásicos de levantamiento olímpico con tonos cuero espresso profundo y acentos cobre forjado.'
  },

  // --- GRUPO 3: CLÁSICOS OSCUROS ÉLITE ---
  {
    id: 'red',
    name: 'Rojo Potencia',
    subtitle: 'Identidad Clásica',
    category: 'dark',
    isLight: false,
    colorHex: '#ef4444',
    bgHex: '#09090b',
    surfaceHex: '#121215',
    borderHex: '#292936',
    environmentName: 'Carbón Puro Ónice (Sin azul)',
    description: 'Fondo negro carbón ultra oscuro con acento rojo carmesí de máxima potencia e intensidad.'
  },
  {
    id: 'blue',
    name: 'Azul Eléctrico',
    subtitle: 'Enfoque Atlético',
    category: 'dark',
    isLight: false,
    colorHex: '#3b82f6',
    bgHex: '#020713',
    surfaceHex: '#081224',
    borderHex: '#1a315b',
    environmentName: 'Midnight Navy Profundo',
    description: 'Fondo azul noche abisal con acentos eléctricos para enfoque atlético y concentración.'
  },
  {
    id: 'emerald',
    name: 'Verde Esmeralda',
    subtitle: 'Salud y Vitalidad',
    category: 'dark',
    isLight: false,
    colorHex: '#10b981',
    bgHex: '#030f0a',
    surfaceHex: '#061b12',
    borderHex: '#164230',
    environmentName: 'Bosque Jade Oscuro',
    description: 'Fondo verde bosque oscuro profundo con acentos jade esmeralda para potencia y resistencia.'
  },
  {
    id: 'purple',
    name: 'Morado Neón',
    subtitle: 'Cyber Pro',
    category: 'dark',
    isLight: false,
    colorHex: '#8b5cf6',
    bgHex: '#090312',
    surfaceHex: '#120822',
    borderHex: '#2f1952',
    environmentName: 'Cyber Violeta Nocturno',
    description: 'Fondo violeta oscuro futurista con acentos neón de categoría élite.'
  },
  {
    id: 'amber',
    name: 'Oro Olímpico',
    subtitle: 'Fuerza y Récords',
    category: 'dark',
    isLight: false,
    colorHex: '#f59e0b',
    bgHex: '#0e0903',
    surfaceHex: '#181107',
    borderHex: '#3d2c17',
    environmentName: 'Bronce & Carbón Cálido',
    description: 'Fondo carbón cálido con reflejos bronce y acentos dorados inspirados en el podio olímpico.'
  },
  {
    id: 'cyan',
    name: 'Cian Glaciar',
    subtitle: 'Ciencia y VBT',
    category: 'dark',
    isLight: false,
    colorHex: '#06b6d4',
    bgHex: '#020d14',
    surfaceHex: '#051822',
    borderHex: '#123b50',
    environmentName: 'Océano Polar Abisal',
    description: 'Fondo océano polar profundo con acentos cian glaciar para tecnología deportiva y ciencia VBT.'
  },
  {
    id: 'amoled-volt',
    name: 'Voltio OLED',
    subtitle: 'Negro Puro & Ahorro Batería',
    category: 'dark',
    isLight: false,
    colorHex: '#84cc16',
    bgHex: '#000000',
    surfaceHex: '#0a0a0c',
    borderHex: '#24242c',
    environmentName: 'Negro Absoluto AMOLED & Voltio',
    description: 'Negro puro #000000 optimizado para pantallas OLED móviles con contraste eléctrico verde voltio competitivo.'
  },
  {
    id: 'graphite-indigo',
    name: 'Grafito Índigo',
    subtitle: 'Acero Nocturno & Pro Lab',
    category: 'dark',
    isLight: false,
    colorHex: '#6366f1',
    bgHex: '#090b10',
    surfaceHex: '#11151f',
    borderHex: '#283147',
    environmentName: 'Acero Grafito & Índigo',
    description: 'Sobriedad ejecutiva en acero grafito oscuro con acento índigo moderno para tableros analíticos prolongados.'
  }
];

export const AppProvider = ({ children }) => {
  const [currentPanel, setCurrentPanel] = useState('dashboard');
  const [athletes, setAthletes] = useState([]);
  const [groups, setGroups] = useState([]);
  const [coaches, setCoaches] = useState([]);
  const [currentCoachId, setCurrentCoachId] = useState(() => {
    try {
      return localStorage.getItem('mp_active_coach_id') || '';
    } catch (e) {
      return '';
    }
  });
  const [rmRecords, setRmRecords] = useState([]);
  const [powerRecords, setPowerRecords] = useState([]);
  const [duplicateRmIds, setDuplicateRmIds] = useState([]);
  const [duplicatePowerIds, setDuplicatePowerIds] = useState([]);
  const [sessions, setSessions] = useState([]);
  const [wellnessLogs, setWellnessLogs] = useState([]);
  const [mesocycles, setMesocycles] = useState([]);
  const [baseExercises, setBaseExercises] = useState(DEFAULT_EXERCISES_DATA);
  const [exercises, setExercises] = useState(DEFAULT_EXERCISES_DATA);
  const [profile, setProfile] = useState({ displayName: 'Entrenador', description: 'Atleta / Entrenador' });
  const [loading, setLoading] = useState(true);
  const [notification, setNotification] = useState(null);
  const [celebrationEvent, setCelebrationEvent] = useState(null);
  const [celebrationSoundEnabled, setCelebrationSoundEnabled] = useState(() => {
    try {
      return localStorage.getItem('mp_celebration_sound') !== 'false';
    } catch {
      return true;
    }
  });
  const toggleCelebrationSound = () => {
    setCelebrationSoundEnabled(prev => {
      const next = !prev;
      try {
        localStorage.setItem('mp_celebration_sound', next ? 'true' : 'false');
      } catch {}
      return next;
    });
  };
  const [appUpdateInfo, setAppUpdateInfo] = useState(null);
  const [isUpdateModalOpen, setIsUpdateModalOpen] = useState(false);

  // Estados de Autenticación Oficial (Firebase Auth) & Multi-Usuario
  const [currentUser, setCurrentUser] = useState(null);
  const [authResolved, setAuthResolved] = useState(false);
  const [currentUserProfile, setCurrentUserProfile] = useState(null);
  const [registeredUsers, setRegisteredUsers] = useState([]);
  const [registeredGyms, setRegisteredGyms] = useState([]);
  const [joinRequests, setJoinRequests] = useState([]);
  const [isAuthModalOpen, setIsAuthModalOpen] = useState(false);
  const [isJoinModalOpen, setIsJoinModalOpen] = useState(false);
  const [isInviteModalOpen, setIsInviteModalOpen] = useState(false);
  const [isPendingRequestsModalOpen, setIsPendingRequestsModalOpen] = useState(false);
  const [pendingInviteCode, setPendingInviteCode] = useState(() => {
    try {
      if (typeof window !== 'undefined') {
        const params = new URLSearchParams(window.location.search || '');
        const fromUrl = (params.get('invite') || params.get('pin') || '').trim().toUpperCase();
        if (fromUrl) {
          localStorage.setItem('mp_pending_invite_code', fromUrl);
          const grp = (params.get('group') || '').trim();
          if (grp) localStorage.setItem('mp_pending_invite_group', grp);
          return fromUrl;
        }
      }
      return (localStorage.getItem('mp_pending_invite_code') || '').trim().toUpperCase();
    } catch {
      return '';
    }
  });
  const [pendingInviteGroup, setPendingInviteGroup] = useState(() => {
    try {
      if (typeof window !== 'undefined') {
        const params = new URLSearchParams(window.location.search || '');
        const grp = (params.get('group') || '').trim();
        if (grp) return grp;
      }
      return (localStorage.getItem('mp_pending_invite_group') || '').trim();
    } catch {
      return '';
    }
  });
  const seenJoinRequestIdsRef = React.useRef(null);

  // Configuración Financiera Global (Planes, Datos de Cobro y Plantillas WhatsApp)
  const DEFAULT_FINANCE_CONFIG = {
    plans: [
      { id: 'plan_full', name: 'Mensualidad Full', price: 45000, currency: 'CLP', durationDays: 30, graceDays: 5, description: 'Acceso ilimitado mensual + seguimiento VBT y 1RM.' },
      { id: 'plan_3x', name: 'Plan 3x Semana', price: 35000, currency: 'CLP', durationDays: 30, graceDays: 5, description: '3 sesiones semanales con planificación y evaluaciones.' },
      { id: 'plan_online', name: 'Plan Online / Remoto', price: 25000, currency: 'CLP', durationDays: 30, graceDays: 5, description: 'Programación remota + acceso a la app Máxima Potencia.' },
      { id: 'plan_coach', name: 'Licencia Coach Multi-Sede', price: 50000, currency: 'CLP', durationDays: 30, graceDays: 5, description: 'Gestión de atletas, cuadrillas y análisis en múltiples sedes.' },
      { id: 'plan_staff', name: 'Becado / Staff', price: 0, currency: 'CLP', durationDays: 30, graceDays: 0, description: 'Cuenta exenta de cobro para equipo técnico o becados.' }
    ],
    paymentConfig: {
      bankName: '',
      accountType: 'Cuenta Corriente / Vista',
      accountNumber: '',
      accountHolder: 'Máxima Potencia',
      rut: '',
      email: '',
      paymentLink: '',
      graceDaysDefault: 5
    },
    whatsappTemplates: {
      reminderSoon: 'Hola {nombre}, te recordamos desde Máxima Potencia que tu {plan} ({monto}) vence el {vencimiento}. {datos_pago} ¡Muchas gracias!',
      reminderOverdue: 'Hola {nombre}, tu {plan} ({monto}) figura vencido desde el {vencimiento}. Para mantener tu acceso activo envíanos tu comprobante. {datos_pago}',
      receipt: 'Hola {nombre}, confirmamos la recepción de tu pago por {monto} correspondiente a {plan} (Folio {folio}). Tu próximo vencimiento es el {vencimiento}. ¡Gracias por entrenar en Máxima Potencia!'
    }
  };
  const [financeConfig, setFinanceConfig] = useState(DEFAULT_FINANCE_CONFIG);
  const [adminAuditLogs, setAdminAuditLogs] = useState([]);

  const logAdminAction = (category, detail) => {
    if (!currentUser) return;
    addDoc(adminAuditLogsRef, {
      category,
      detail,
      actorEmail: currentUser.email || 'admin',
      actorName: currentUserProfile?.displayName || currentUser.displayName || currentUser.email || 'Admin',
      actorRole: isSuperAdmin ? 'super_admin' : 'community_admin',
      date: new Date().toISOString().slice(0, 16).replace('T', ' '),
      createdAt: serverTimestamp()
    }).catch(() => {});
  };

  // Claves de Almacenamiento Local para Modo Invitado
  const GUEST_STORAGE_KEYS = {
    ATHLETES: 'mp_guest_athletes',
    GROUPS: 'mp_guest_groups',
    RM: 'mp_guest_rm',
    POWER: 'mp_guest_power',
    SESSIONS: 'mp_guest_sessions',
    EXERCISES: 'mp_guest_exercises',
    COACHES: 'mp_guest_coaches'
  };

  const getGuestStorage = (key, fallback = []) => {
    try {
      const raw = localStorage.getItem(key);
      return raw !== null ? JSON.parse(raw) : fallback;
    } catch (e) {
      console.error(`Error al leer ${key} de localStorage:`, e);
      return fallback;
    }
  };

  const setGuestStorage = (key, data) => {
    try {
      localStorage.setItem(key, JSON.stringify(data));
    } catch (e) {
      console.error(`Error al escribir ${key} en localStorage:`, e);
    }
  };

  // Modo Invitado y Seguridad Local
  const [isGuestMode, setIsGuestModeState] = useState(() => {
    try {
      return localStorage.getItem('mp_guest_mode') === 'true';
    } catch {
      return false;
    }
  });

  const setGuestMode = (enabled) => {
    try {
      localStorage.setItem('mp_guest_mode', enabled ? 'true' : 'false');
    } catch (e) {}
    setIsGuestModeState(enabled);
    if (enabled) {
      // Cargar registros locales si existen
      const localAth = getGuestStorage(GUEST_STORAGE_KEYS.ATHLETES, null);
      if (localAth !== null) setAthletes(localAth);
      const localGrp = getGuestStorage(GUEST_STORAGE_KEYS.GROUPS, null);
      if (localGrp !== null) setGroups(localGrp);
      const localRm = getGuestStorage(GUEST_STORAGE_KEYS.RM, null);
      if (localRm !== null) setRmRecords(localRm);
      const localPwr = getGuestStorage(GUEST_STORAGE_KEYS.POWER, null);
      if (localPwr !== null) setPowerRecords(localPwr);
      const localSes = getGuestStorage(GUEST_STORAGE_KEYS.SESSIONS, null);
      if (localSes !== null) setSessions(localSes);

      showNotification('Modo Invitado activado. Los registros se guardarán exclusivamente en este dispositivo.');
    } else {
      showNotification('Modo Invitado desactivado. Acceso en modo Solo Lectura.');
    }
  };

  const toggleGuestMode = () => {
    setGuestMode(!isGuestMode);
  };

  const canRegister = Boolean(currentUser || isGuestMode);

  useEffect(() => {
    // Procesar retorno de autenticación por redirección (móviles y navegadores con bloqueo de popup en web)
    getRedirectResult(auth)
      .then((res) => {
        if (res && res.user) {
          showNotification(`¡Sesión iniciada con Google: ${res.user.displayName || res.user.email}!`);
        }
      })
      .catch((err) => {
        console.warn('Redirect auth result warning:', err?.message || err);
      });

    // Listener para app nativa (Android) al recibir el callback maximapotencia://auth-callback
    let appUrlOpenHandle = null;
    if (Capacitor.isNativePlatform()) {
      CapApp.addListener('appUrlOpen', async (data) => {
        try {
          if (!data?.url) return;
          if (data.url.includes('auth-callback')) {
            const queryIndex = data.url.indexOf('?');
            const queryStr = queryIndex !== -1 ? data.url.substring(queryIndex + 1) : '';
            const params = new URLSearchParams(queryStr);
            const idToken = params.get('idToken');
            const accessToken = params.get('accessToken');
            const emailParam = params.get('email');

            // Cerrar la pestaña de Chrome Custom Tab
            await Browser.close().catch(() => {});

            if (idToken || accessToken) {
              const credential = GoogleAuthProvider.credential(idToken || null, accessToken || null);
              const userCred = await signInWithCredential(auth, credential);
              showNotification(`¡Sesión iniciada con Google: ${userCred.user.displayName || userCred.user.email || emailParam}!`);
              setIsAuthModalOpen(false);
            }
          }
        } catch (authErr) {
          console.error('Error al completar inicio de sesión con Google nativo:', authErr);
          showNotification('Error al autenticar con Google en la app: ' + (authErr.message || authErr), true);
        }
      }).then(handle => {
        appUrlOpenHandle = handle;
      });
    }

    let unsubUserProfile = null;
    const unsubAuth = onAuthStateChanged(auth, async (user) => {
      setCurrentUser(user);
      setAuthResolved(true);
      if (unsubUserProfile) {
        unsubUserProfile();
        unsubUserProfile = null;
      }

      if (user) {
        setIsGuestModeState(false);
        try {
          localStorage.setItem('mp_guest_mode', 'false');
        } catch (e) {}

        // Registrar o actualizar usuario en la colección global de usuarios para que Super Admin pueda asignarle gimnasio y rol
        try {
          const userEmail = (user.email || '').toLowerCase().trim();
          const isSuper = ['bayron.quezada@gmail.com', 'unchainedfreemusic@gmail.com'].includes(userEmail);
          const userDocRef = doc(registeredUsersRef, user.uid);
          const existingSnap = await getDoc(userDocRef).catch(() => null);

          if (!existingSnap || !existingSnap.exists()) {
            await setDoc(userDocRef, {
              uid: user.uid,
              email: userEmail,
              displayName: user.displayName || userEmail.split('@')[0] || 'Usuario',
              photoURL: user.photoURL || '',
              googlePhotoURL: user.photoURL || '',
              avatarType: user.photoURL ? 'photo' : 'initials',
              avatarUrl: user.photoURL || '',
              color: isSuper ? '#ef4444' : '#3b82f6',
              provider: user.providerData?.[0]?.providerId || 'google',
              role: isSuper ? 'super_admin' : 'pending',
              assignedGymId: isSuper ? DEFAULT_GYM_ID : '',
              accountTier: isSuper ? 'pro' : 'unassigned',
              onboardingCompleted: isSuper ? true : false,
              status: 'active',
              createdAt: serverTimestamp(),
              lastLoginAt: serverTimestamp()
            }, { merge: true });
          } else {
            const existingData = existingSnap.data() || {};
            await setDoc(userDocRef, {
              email: userEmail,
              displayName: existingData.displayName || user.displayName || userEmail.split('@')[0],
              photoURL: existingData.photoURL || user.photoURL || '',
              googlePhotoURL: user.photoURL || existingData.googlePhotoURL || '',
              lastLoginAt: serverTimestamp(),
              ...(isSuper ? { role: 'super_admin', status: 'active', accountTier: 'pro', onboardingCompleted: true } : {})
            }, { merge: true });
          }

          unsubUserProfile = onSnapshot(userDocRef, (snap) => {
            if (snap.exists()) {
              const data = { id: snap.id, ...snap.data() };
              setCurrentUserProfile(data);
              // Si el usuario no es Super Admin, verificar que su gimnasio activo esté entre sus membresías permitidas
              if (!isSuper) {
                const memKeys = data.gymMemberships ? Object.keys(data.gymMemberships) : [];
                const allowedIds = new Set([
                  ...memKeys,
                  ...(data.assignedGymId ? [data.assignedGymId] : []),
                  ...(data.linkedGymId ? [data.linkedGymId] : [])
                ]);
                const curGym = getActiveGymId();
                if (allowedIds.size > 0) {
                  const realMem = memKeys.find(k => k && !k.startsWith('personal_'));
                  const fallbackGym = (data.assignedGymId && !data.assignedGymId.startsWith('personal_'))
                    ? data.assignedGymId
                    : (realMem || data.assignedGymId || memKeys[0]);
                  if (fallbackGym && !allowedIds.has(curGym)) {
                    setActiveGymId(fallbackGym);
                    setActiveGymIdState(fallbackGym);
                  }
                } else {
                  // Usuario nuevo sin sede asignada: aislar en espacio personal hasta que ingrese PIN o elija Plan Free
                  const soloGymId = `personal_${user.uid}`;
                  if (curGym !== soloGymId) {
                    setActiveGymId(soloGymId);
                    setActiveGymIdState(soloGymId);
                  }
                }
              }
            }
          }, (err) => console.warn('Aviso al escuchar perfil de usuario:', err));
        } catch (regErr) {
          console.warn('Aviso al registrar usuario en directorio:', regErr);
        }
      } else {
        setCurrentUserProfile(null);
      }
    });

    return () => {
      unsubAuth();
      if (unsubUserProfile) unsubUserProfile();
      if (appUrlOpenHandle && typeof appUrlOpenHandle.remove === 'function') {
        appUrlOpenHandle.remove();
      }
    };
  }, []);

  const loginWithEmail = async (email, password) => {
    try {
      const cred = await signInWithEmailAndPassword(auth, email.trim(), password);
      return { success: true, user: cred.user };
    } catch (err) {
      return { success: false, error: err.code || err.message };
    }
  };

  const registerWithEmail = async (email, password, displayName) => {
    try {
      const cred = await createUserWithEmailAndPassword(auth, email.trim(), password);
      if (displayName && displayName.trim()) {
        await updateProfile(cred.user, { displayName: displayName.trim() }).catch(() => {});
      }
      return { success: true, user: cred.user };
    } catch (err) {
      return { success: false, error: err.code || err.message };
    }
  };

  const sendResetPassword = async (targetEmail) => {
    try {
      if (!targetEmail || !targetEmail.includes('@')) {
        return { success: false, error: 'Por favor ingresa un correo electrónico válido.' };
      }
      await sendPasswordResetEmail(auth, targetEmail.trim());
      return { success: true };
    } catch (err) {
      return { success: false, error: err.code || err.message };
    }
  };

  const loginWithGoogle = async () => {
    try {
      // En la app nativa instalada (Capacitor Android), abrimos el puente seguro en Firebase Hosting
      if (Capacitor.isNativePlatform()) {
        await Browser.open({
          url: 'https://maximapotencia-bd31e.firebaseapp.com/google-auth.html',
          windowName: '_self'
        });
        return { success: true, redirecting: true };
      }

      const provider = new GoogleAuthProvider();
      provider.setCustomParameters({ prompt: 'select_account' });

      // Intentar siempre signInWithPopup primero (funciona en web desktop y móviles modernos sin perder sesión por cookies de terceros)
      try {
        const cred = await signInWithPopup(auth, provider);
        return { success: true, user: cred.user };
      } catch (popupErr) {
        if (
          popupErr.code === 'auth/popup-blocked' || 
          popupErr.code === 'auth/cancelled-popup-request' ||
          popupErr.code === 'auth/operation-not-supported-in-this-environment'
        ) {
          console.warn('Popup bloqueado o no soportado, iniciando redirección:', popupErr);
          await signInWithRedirect(auth, provider);
          return { success: true, redirecting: true };
        }
        throw popupErr;
      }
    } catch (err) {
      return { success: false, error: err.code || err.message };
    }
  };

  const logout = async () => {
    try {
      await signOut(auth);
      return true;
    } catch (err) {
      console.error('Error al cerrar sesión:', err);
      return false;
    }
  };

  // Migrar datos locales de invitado a la cuenta en la nube
  const migrateGuestDataToCloud = async () => {
    if (!currentUser) {
      showNotification('Debes iniciar sesión con tu cuenta para subir los datos locales a la nube.', true);
      setIsAuthModalOpen(true);
      return false;
    }

    try {
      const localAth = getGuestStorage(GUEST_STORAGE_KEYS.ATHLETES, []);
      const localRm = getGuestStorage(GUEST_STORAGE_KEYS.RM, []);
      const localPwr = getGuestStorage(GUEST_STORAGE_KEYS.POWER, []);
      const localSes = getGuestStorage(GUEST_STORAGE_KEYS.SESSIONS, []);

      let count = 0;
      const athleteIdMap = {};

      const refs = getGymRefs(activeGymId);

      // Migrar Atletas
      for (const ath of localAth) {
        const { id, isGuestRecord, ...cleanData } = ath;
        const ref = await addDoc(refs.athletesRef, {
          ...cleanData,
          migratedFromGuest: true,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp()
        });
        athleteIdMap[id] = ref.id;
        count++;
      }

      // Migrar RMs
      for (const rm of localRm) {
        const { id, isGuestRecord, ...cleanData } = rm;
        const newAthId = athleteIdMap[cleanData.userId] || cleanData.userId;
        await addDoc(refs.rmRecordsRef, {
          ...cleanData,
          userId: newAthId,
          migratedFromGuest: true,
          createdAt: serverTimestamp()
        });
        count++;
      }

      // Migrar Potencia
      for (const pwr of localPwr) {
        const { id, isGuestRecord, ...cleanData } = pwr;
        const newAthId = athleteIdMap[cleanData.userId] || cleanData.userId;
        await addDoc(refs.powerRecordsRef, {
          ...cleanData,
          userId: newAthId,
          migratedFromGuest: true,
          createdAt: serverTimestamp()
        });
        count++;
      }

      // Migrar Sesiones
      for (const ses of localSes) {
        const { id, isGuestRecord, ...cleanData } = ses;
        const newAthId = athleteIdMap[cleanData.athleteId] || cleanData.athleteId;
        await addDoc(refs.sessionsRef, {
          ...cleanData,
          athleteId: newAthId,
          migratedFromGuest: true,
          createdAt: serverTimestamp()
        });
        count++;
      }

      // Limpiar LocalStorage de invitado
      localStorage.removeItem(GUEST_STORAGE_KEYS.ATHLETES);
      localStorage.removeItem(GUEST_STORAGE_KEYS.RM);
      localStorage.removeItem(GUEST_STORAGE_KEYS.POWER);
      localStorage.removeItem(GUEST_STORAGE_KEYS.SESSIONS);
      localStorage.removeItem(GUEST_STORAGE_KEYS.GROUPS);

      showNotification(`¡${count} registros locales migrados y sincronizados con éxito a la nube!`);
      return true;
    } catch (e) {
      console.error('Error migrando datos de invitado:', e);
      showNotification('Error al migrar datos a la nube: ' + e.message, true);
      return false;
    }
  };

  // Paleta de color y tema de la aplicación (incluye Tema Personalizado "custom")
  const [customThemeConfig, setCustomThemeConfig] = useState(() => loadCustomThemeConfig());

  const [appTheme, setAppTheme] = useState(() => {
    try {
      const saved = localStorage.getItem('mp_app_theme') || 'red';
      if (saved === 'custom') {
        applyCustomThemeToDom(loadCustomThemeConfig());
      } else {
        clearCustomThemeFromDom();
        document.documentElement.setAttribute('data-theme', saved);
      }
      return saved;
    } catch {
      return 'red';
    }
  });

  const changeTheme = (themeId) => {
    try {
      localStorage.setItem('mp_app_theme', themeId);
    } catch (e) {}
    setAppTheme(themeId);
    if (themeId === 'custom') {
      applyCustomThemeToDom(customThemeConfig);
      showNotification(`Tema Personalizado "${customThemeConfig?.name || 'Mi Tema Pro'}" activado.`);
    } else {
      clearCustomThemeFromDom();
      document.documentElement.setAttribute('data-theme', themeId);
      const chosen = AVAILABLE_THEMES.find(t => t.id === themeId);
      showNotification(`Paleta "${chosen?.name || themeId}" activada.`);
    }
  };

  const updateCustomTheme = (partialConfig, activateImmediately = true) => {
    setCustomThemeConfig((prev) => {
      const merged = saveCustomThemeConfig({ ...prev, ...partialConfig });
      if (activateImmediately || appTheme === 'custom') {
        applyCustomThemeToDom(merged);
      }
      return merged;
    });
    if (activateImmediately && appTheme !== 'custom') {
      try {
        localStorage.setItem('mp_app_theme', 'custom');
      } catch (e) {}
      setAppTheme('custom');
    }
  };

  const resetCustomTheme = () => {
    const saved = saveCustomThemeConfig(DEFAULT_CUSTOM_THEME);
    setCustomThemeConfig(saved);
    if (appTheme === 'custom') {
      applyCustomThemeToDom(saved);
    }
    showNotification('Colores personalizados restablecidos.');
  };

  useEffect(() => {
    if (appTheme === 'custom') {
      applyCustomThemeToDom(customThemeConfig);
    } else {
      clearCustomThemeFromDom();
      document.documentElement.setAttribute('data-theme', appTheme);
    }
  }, [appTheme, customThemeConfig]);

  const customThemeDescriptor = {
    id: 'custom',
    name: customThemeConfig?.name || 'Personalizado',
    subtitle: 'Tus colores a medida',
    category: 'custom',
    isLight: isCustomConfigLight(customThemeConfig),
    colorHex: customThemeConfig?.accentHex || DEFAULT_CUSTOM_THEME.accentHex,
    bgHex: customThemeConfig?.bgHex || DEFAULT_CUSTOM_THEME.bgHex,
    surfaceHex: customThemeConfig?.surfaceHex || DEFAULT_CUSTOM_THEME.surfaceHex,
    environmentName: 'Diseño Personalizado del Usuario',
    description: 'Combinación creada a medida con tu propio color de acento principal, fondo de pantalla y tono de tarjetas.'
  };

  // Comprobar si hay una versión superior disponible
  const hasUpdateAvailable = isNewerVersion(appUpdateInfo?.latestVersion, CURRENT_APP_VERSION);

  // Mostrar notificaciones toast
  const showNotification = (message, isError = false) => {
    setNotification({ message, isError });
    setTimeout(() => {
      setNotification(null);
    }, 3500);
  };

  // Gimnasio Activo (Multi-tenancy dinámico)
  const [activeGymId, setActiveGymIdState] = useState(() => getActiveGymId());
  const currentGymRefs = getGymRefs(activeGymId);
  const {
    athletesRef,
    groupsRef,
    coachesRef,
    rmRecordsRef,
    powerRecordsRef,
    sessionsRef,
    wellnessLogsRef,
    mesocyclesRef,
    exercisesDocRef
  } = currentGymRefs;
  // Las actualizaciones OTA y comunicados globales siempre leen del gimnasio principal para llegar a todas las sedes
  const appUpdateDocRef = getGymRefs(DEFAULT_GYM_ID).appUpdateDocRef;

  const switchGym = (newGymId, bypassAccessCheck = false) => {
    if (!newGymId || !newGymId.trim()) return;
    const clean = newGymId.trim();
    if (!bypassAccessCheck && currentUser && !isSuperAdmin) {
      const canAccess = allowedGyms.some(g => g.id === clean);
      if (!canAccess) {
        showNotification('No tienes permiso para acceder a ese gimnasio.', true);
        return;
      }
    }
    setActiveGymId(clean);
    setActiveGymIdState(clean);
    const gymLabel =
      clean === DEFAULT_GYM_ID
        ? 'Gimnasio Principal (Máxima Potencia)'
        : (registeredGyms.find(g => g.id === clean)?.name || clean);
    showNotification(`Conectado al gimnasio: ${gymLabel}`);
  };

  const resetDefaultGym = () => {
    setActiveGymId(DEFAULT_GYM_ID);
    setActiveGymIdState(DEFAULT_GYM_ID);
    showNotification('Gimnasio restablecido al principal.');
  };

  // Cargar datos en tiempo real desde Firestore (solo usuarios autenticados — cero fuga de datos privados a visitantes)
  useEffect(() => {
    if (!currentUser) {
      if (isGuestMode) {
        setAthletes(getGuestStorage(GUEST_STORAGE_KEYS.ATHLETES, []));
        setGroups(getGuestStorage(GUEST_STORAGE_KEYS.GROUPS, []));
        setRmRecords(getGuestStorage(GUEST_STORAGE_KEYS.RM, []));
        setPowerRecords(getGuestStorage(GUEST_STORAGE_KEYS.POWER, []));
        setSessions(getGuestStorage(GUEST_STORAGE_KEYS.SESSIONS, []));
      } else {
        setAthletes([]);
        setGroups([]);
        setRmRecords([]);
        setPowerRecords([]);
        setSessions([]);
      }
      setCoaches([]);
      setWellnessLogs([]);
      setMesocycles([]);
      setExercises(DEFAULT_EXERCISES_DATA);
      setLoading(false);
      return () => {};
    }

    console.log(`Conectando listeners en tiempo real a Firebase para Gym ID: ${activeGymId}...`);
    setLoading(true);

    const refs = getGymRefs(activeGymId);

    const unsubAthletes = onSnapshot(refs.athletesRef, (snapshot) => {
      const list = snapshot.docs.map(d => ({ id: d.id, ...d.data() }));
      setAthletes(list);
      setLoading(false);
    }, (err) => {
      console.warn("Aviso al cargar atletas:", err);
      setLoading(false);
    });

    const unsubGroups = onSnapshot(refs.groupsRef, (snapshot) => {
      const list = snapshot.docs.map(d => ({ id: d.id, ...d.data() }));
      setGroups(list);
    }, (err) => console.warn("Aviso al cargar grupos:", err));

    const unsubCoaches = onSnapshot(refs.coachesRef, (snapshot) => {
      const list = snapshot.docs.map(d => ({ id: d.id, ...d.data() }));
      setCoaches(list);

      // Auto-inicializar Head Coach si la colección está vacía en el gimnasio principal
      if (snapshot.empty && activeGymId === DEFAULT_GYM_ID) {
        addDoc(refs.coachesRef, {
          name: 'Bayron Quezada',
          role: 'head_coach',
          title: 'Head Coach & Administrador General',
          pin: '',
          color: '#ef4444',
          assignedGroupIds: [],
          canViewAllAthletes: true,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp()
        });
      }
    }, (err) => console.warn("Aviso al cargar entrenadores:", err));

    const unsubRM = onSnapshot(refs.rmRecordsRef, (snapshot) => {
      const rawList = snapshot.docs.map(d => ({ id: d.id, ...d.data() }));
      const { uniqueList, duplicateIds, autoSyncDuplicateIds } = dedupeGymRecords(rawList, buildRMContentSig);
      setRmRecords(uniqueList);
      setDuplicateRmIds(duplicateIds);
      if (autoSyncDuplicateIds.length > 0 && currentUser) {
        const batch = writeBatch(db);
        autoSyncDuplicateIds.slice(0, 400).forEach(dupId => {
          batch.delete(doc(refs.rmRecordsRef, dupId));
        });
        batch.commit().catch(() => {});
      }
    }, (err) => console.warn("Aviso al cargar 1RM:", err));

    const unsubPower = onSnapshot(refs.powerRecordsRef, (snapshot) => {
      const rawList = snapshot.docs.map(d => ({ id: d.id, ...d.data() }));
      const { uniqueList, duplicateIds, autoSyncDuplicateIds } = dedupeGymRecords(rawList, buildPowerContentSig);
      setPowerRecords(uniqueList);
      setDuplicatePowerIds(duplicateIds);
      if (autoSyncDuplicateIds.length > 0 && currentUser) {
        const batch = writeBatch(db);
        autoSyncDuplicateIds.slice(0, 400).forEach(dupId => {
          batch.delete(doc(refs.powerRecordsRef, dupId));
        });
        batch.commit().catch(() => {});
      }
    }, (err) => console.warn("Aviso al cargar potencia:", err));

    let sessionsInitialized = false;
    const knownSessionIds = new Set();
    const unsubSessions = onSnapshot(refs.sessionsRef, (snapshot) => {
      const list = snapshot.docs.map(d => ({ id: d.id, ...d.data() }));
      if (!sessionsInitialized) {
        list.forEach(s => knownSessionIds.add(s.id));
        sessionsInitialized = true;
      } else {
        const newlyAdded = list.filter(s => !knownSessionIds.has(s.id));
        newlyAdded.forEach(s => knownSessionIds.add(s.id));
        if (newlyAdded.length > 0 && !snapshot.metadata.hasPendingWrites) {
          const latest = newlyAdded[0];
          sendSystemNotification({
            title: 'Nueva sesión disponible — Máxima Potencia',
            body: `${latest.title || latest.name || 'Sesión de entrenamiento'}. Toca para ver tu entrenamiento.`,
            tag: `session_${latest.id}`
          });
        }
      }
      setSessions(list);
    }, (err) => console.warn("Aviso al cargar sesiones:", err));

    const unsubWellness = onSnapshot(refs.wellnessLogsRef, (snapshot) => {
      const list = snapshot.docs.map(d => ({ id: d.id, ...d.data() }));
      setWellnessLogs(list);
    }, (err) => console.warn("Aviso al cargar wellness:", err));

    const unsubMesocycles = onSnapshot(refs.mesocyclesRef, (snapshot) => {
      const list = snapshot.docs.map(d => ({ id: d.id, ...d.data() }));
      setMesocycles(list);
    }, (err) => console.warn("Aviso al cargar mesociclos:", err));

    const unsubExercises = onSnapshot(refs.exercisesDocRef, async (docSnap) => {
      const mergeWithDefaultExercises = (existingData, defaults) => {
        const merged = { ...existingData };
        let hasNew = false;
        let hasRemoved = false;

        // Retirar categoría deprecada 'Complexes / Combinados (DLP)' (ahora los complexes se arman por bloque)
        if (Object.prototype.hasOwnProperty.call(merged, 'Complexes / Combinados (DLP)')) {
          delete merged['Complexes / Combinados (DLP)'];
          hasRemoved = true;
        }

        for (const [cat, defaultList] of Object.entries(defaults)) {
          if (!merged[cat]) {
            merged[cat] = [...defaultList];
            hasNew = true;
          } else {
            // 1. Retirar duplicados oficiales deprecados en esta categoría
            const deprecatedInCat = new Set(
              DEPRECATED_DUPLICATE_EXERCISES
                .filter(d => d.category === cat)
                .map(d => d.name.toLowerCase().trim())
            );
            let nextList = (merged[cat] || []).filter(e => {
              const key = e?.name?.toLowerCase().trim();
              if (deprecatedInCat.has(key)) {
                hasRemoved = true;
                return false;
              }
              return true;
            });

            // 2. Hidratar metadatos técnicos DLP (family, startPos, catchPos, keyDiff) en ejercicios existentes
            const defaultByName = new Map(
              defaultList.map(d => [d.name.toLowerCase().trim(), d])
            );
            nextList = nextList.map(ex => {
              const def = defaultByName.get(ex?.name?.toLowerCase().trim());
              if (!def) return ex;
              const needsMeta =
                (def.family && !ex.family) ||
                (def.startPos && !ex.startPos) ||
                (def.catchPos && !ex.catchPos) ||
                (def.keyDiff && !ex.keyDiff);
              if (needsMeta) {
                hasNew = true;
                return {
                  ...ex,
                  family: def.family || ex.family,
                  startPos: def.startPos || ex.startPos,
                  catchPos: def.catchPos || ex.catchPos,
                  keyDiff: def.keyDiff || ex.keyDiff,
                  description: def.description || ex.description
                };
              }
              return ex;
            });

            // 3. Agregar ejercicios oficiales faltantes
            const existingNames = new Set(nextList.map(e => e?.name?.toLowerCase().trim()));
            const missing = defaultList.filter(e => !existingNames.has(e.name?.toLowerCase().trim()));
            if (missing.length > 0) {
              nextList = [...nextList, ...missing];
              hasNew = true;
            }
            merged[cat] = nextList;
          }
        }
        return { merged, hasNew, hasRemoved };
      };

      if (docSnap.exists() && Object.keys(docSnap.data()).length > 0) {
        const firestoreData = docSnap.data();
        const { merged, hasNew, hasRemoved } = mergeWithDefaultExercises(firestoreData, DEFAULT_EXERCISES_DATA);
        setBaseExercises(merged);

        // Sincronizar catálogo actualizado a Firestore (sin merge si se eliminó una categoría obsoleta)
        if (hasNew || hasRemoved) {
          try {
            if (hasRemoved) {
              await setDoc(refs.exercisesDocRef, merged);
            } else {
              await setDoc(refs.exercisesDocRef, merged, { merge: true });
            }
          } catch (e) {
            console.warn("Aviso al sincronizar nuevos ejercicios oficiales:", e);
          }
        }
      } else {
        try {
          await setDoc(refs.exercisesDocRef, DEFAULT_EXERCISES_DATA);
        } catch (e) {
          console.warn("Aviso inicializando documento de ejercicios:", e);
        }
        setBaseExercises(DEFAULT_EXERCISES_DATA);
      }
    }, (err) => console.warn("Aviso al cargar ejercicios:", err));

    const unsubProfile = onSnapshot(refs.profileDocRef, (docSnap) => {
      if (docSnap.exists()) {
        setProfile(docSnap.data());
      }
    }, (err) => console.warn("Aviso al cargar perfil:", err));

    const mergeNewerUpdateInfo = (incoming) => {
      if (!incoming?.latestVersion) return;
      setAppUpdateInfo((prev) => {
        if (!prev?.latestVersion) return incoming;
        return compareVersions(incoming.latestVersion, prev.latestVersion) >= 0
          ? { ...prev, ...incoming }
          : prev;
      });
    };

    const fetchHostingVersionJson = async () => {
      try {
        const baseUrl = Capacitor.isNativePlatform()
          ? 'https://maximapotencia.web.app'
          : '';
        const res = await fetch(`${baseUrl}/version.json?t=${Date.now()}`, { cache: 'no-store' });
        if (res.ok) {
          const json = await res.json();
          mergeNewerUpdateInfo(json);
          return json;
        }
      } catch {}
      return null;
    };

    const unsubUpdate = onSnapshot(appUpdateDocRef, (docSnap) => {
      if (docSnap.exists()) {
        mergeNewerUpdateInfo(docSnap.data());
      } else {
        setDoc(appUpdateDocRef, {
          latestVersion: CURRENT_APP_VERSION,
          releaseDate: '2026-12-04',
          releaseNotes: '• Radar 8D Comparativo, Historial de Peso IWF y Control de Asistencia/Plateau.',
          downloadUrl: DEFAULT_APK_URL,
          mandatory: false,
          updatedAt: serverTimestamp()
        }, { merge: true }).catch(err => console.warn('Aviso inicializando update doc:', err));
      }
    }, (err) => console.warn("Aviso al verificar actualizaciones:", err));

    // Verificación inmediata por canal respaldo version.json y al volver a enfocar la app/pestaña
    fetchHostingVersionJson();
    const onVisibility = () => {
      if (document.visibilityState === 'visible') {
        fetchHostingVersionJson();
      }
    };
    document.addEventListener('visibilitychange', onVisibility);

    let appStateHandle = null;
    if (Capacitor.isNativePlatform()) {
      CapApp.addListener('appStateChange', ({ isActive }) => {
        if (isActive) {
          fetchHostingVersionJson();
          getDoc(appUpdateDocRef)
            .then(snap => { if (snap.exists()) mergeNewerUpdateInfo(snap.data()); })
            .catch(() => {});
        }
      }).then(h => {
        appStateHandle = h;
      }).catch(() => {});
    }

    const pollInterval = setInterval(fetchHostingVersionJson, 180000);

    return () => {
      unsubAthletes();
      unsubGroups();
      unsubCoaches();
      unsubRM();
      unsubPower();
      unsubSessions();
      unsubWellness();
      unsubMesocycles();
      unsubExercises();
      unsubProfile();
      unsubUpdate();
      document.removeEventListener('visibilitychange', onVisibility);
      if (appStateHandle && typeof appStateHandle.remove === 'function') {
        appStateHandle.remove();
      }
      clearInterval(pollInterval);
    };
  }, [activeGymId, currentUser, isGuestMode]);

  // Operaciones de Atletas (con Historial Automático de Peso Corporal Mensual e IWF)
  const buildUpdatedWeightFields = (existingAthlete, incomingData) => {
    const todayStr = new Date().toISOString().split('T')[0];
    const newW = incomingData.weight !== undefined && incomingData.weight !== null
      ? parseFloat(incomingData.weight)
      : null;

    if (!newW || newW <= 0) {
      const { weighInDate, forceWeighIn, ...rest } = incomingData;
      return rest;
    }

    const prevW = parseFloat(existingAthlete?.weight) || 0;
    const prevHistory = Array.isArray(existingAthlete?.weightHistory) ? [...existingAthlete.weightHistory] : [];
    const targetDate = incomingData.weighInDate || todayStr;

    if (prevHistory.length === 0 && prevW > 0 && Math.abs(prevW - newW) >= 0.1) {
      const prevDate = existingAthlete?.lastWeighInDate || '2026-01-01';
      prevHistory.push({ date: prevDate, weight: prevW });
    }

    const existingIdx = prevHistory.findIndex(h => h.date === targetDate);
    if (existingIdx >= 0) {
      prevHistory[existingIdx] = { ...prevHistory[existingIdx], date: targetDate, weight: newW };
    } else if (prevHistory.length === 0 || Math.abs(prevW - newW) >= 0.05 || incomingData.forceWeighIn) {
      prevHistory.push({ date: targetDate, weight: newW });
    }

    prevHistory.sort((a, b) => String(a.date).localeCompare(String(b.date)));

    const { weighInDate, forceWeighIn, ...cleanIncoming } = incomingData;
    const shouldStampDate = !existingAthlete || Math.abs(prevW - newW) >= 0.05 || Boolean(forceWeighIn);

    return {
      ...cleanIncoming,
      weight: newW,
      weightHistory: prevHistory,
      ...(shouldStampDate ? { lastWeighInDate: targetDate } : {})
    };
  };

  const resolveAthleteLinkPayload = (rawData, existingAth = null) => {
    const cleanEmail = (rawData.email !== undefined ? rawData.email : (existingAth?.email || '')).toLowerCase().trim();
    const explicitUid = rawData.uid !== undefined ? rawData.uid : (existingAth?.uid || '');
    const matchedReg = (explicitUid || cleanEmail)
      ? registeredUsers.find(u =>
          (explicitUid && u.uid === explicitUid) ||
          (cleanEmail && u.email?.toLowerCase().trim() === cleanEmail)
        )
      : null;

    const finalUid = explicitUid || matchedReg?.uid || '';
    const regPhoto = matchedReg?.avatarUrl || matchedReg?.photoURL || matchedReg?.googlePhotoURL || '';
    const incomingPhoto = rawData.photoUrl !== undefined ? rawData.photoUrl : (existingAth?.photoUrl || '');

    return {
      ...rawData,
      email: cleanEmail,
      uid: finalUid,
      ...(matchedReg && !incomingPhoto && regPhoto
        ? {
            photoUrl: regPhoto,
            avatarType: matchedReg.avatarType || 'photo'
          }
        : {}),
      ...(matchedReg && !rawData.nickname && !existingAth?.nickname && matchedReg.nickname
        ? { nickname: matchedReg.nickname }
        : {})
    };
  };

  // Sincronización bidireccional entre la pestaña Atletas y gymMemberships[activeGymId] en registered_users
  const syncUserMembershipForAthlete = async ({ uid, email, athleteId, athleteName, linked }) => {
    try {
      let targetUid = String(uid || '').trim();
      if (!targetUid && email) {
        const normEmail = String(email).trim().toLowerCase();
        const found = registeredUsers.find(u => (u.email || '').trim().toLowerCase() === normEmail);
        if (found?.uid || found?.id) targetUid = found.uid || found.id;
      }
      if (!targetUid) return;

      const userRef = doc(registeredUsersRef, targetUid);
      const userSnap = await getDoc(userRef);
      if (!userSnap.exists()) return;
      const prev = userSnap.data() || {};
      const existingMemberships = prev.gymMemberships && typeof prev.gymMemberships === 'object'
        ? { ...prev.gymMemberships }
        : {};

      const activeGymName =
        activeGymId === DEFAULT_GYM_ID
          ? 'Gimnasio Principal (Máxima Potencia)'
          : (registeredGyms.find(g => g.id === activeGymId)?.name ||
            existingMemberships[activeGymId]?.gymName ||
            activeGymId);

      if (linked) {
        const curMem = existingMemberships[activeGymId] || {};
        existingMemberships[activeGymId] = {
          ...curMem,
          gymId: activeGymId,
          gymName: activeGymName,
          role: curMem.role || 'athlete',
          alsoAthlete: true,
          linkedAthleteId: athleteId || curMem.linkedAthleteId || '',
          linkedAthleteName: athleteName || curMem.linkedAthleteName || '',
          updatedAt: new Date().toISOString()
        };

        await setDoc(userRef, {
          linkedAthleteId: athleteId || prev.linkedAthleteId || '',
          linkedAthleteName: athleteName || prev.linkedAthleteName || '',
          linkedGymId: activeGymId,
          gymMemberships: existingMemberships,
          updatedAt: serverTimestamp()
        }, { merge: true });

        const linkedGymCount = Object.values(existingMemberships).filter(m => m && m.linkedAthleteId).length;
        if (linkedGymCount >= 2 && typeof syncAthleteRecordsAcrossGyms === 'function') {
          syncAthleteRecordsAcrossGyms(targetUid, true).catch(() => {});
        }
      } else {
        const curMem = existingMemberships[activeGymId];
        if (curMem) {
          existingMemberships[activeGymId] = {
            ...curMem,
            alsoAthlete: false,
            linkedAthleteId: '',
            linkedAthleteName: '',
            updatedAt: new Date().toISOString()
          };
        }
        const updatePayload = {
          ...(curMem ? { gymMemberships: existingMemberships } : {}),
          ...(prev.linkedAthleteId === athleteId ? { linkedAthleteId: '', linkedAthleteName: '' } : {}),
          updatedAt: serverTimestamp()
        };
        if (curMem || prev.linkedAthleteId === athleteId) {
          await setDoc(userRef, updatePayload, { merge: true });
        }
      }
    } catch (err) {
      console.warn('Error sincronizando gymMemberships desde Atletas:', err);
    }
  };

  const addAthlete = async (data) => {
    if (!currentUser && !isGuestMode) {
      showNotification('🔒 Debes iniciar sesión para registrar datos, o activar el Modo Invitado para guardar solo en este dispositivo.', true);
      setIsAuthModalOpen(true);
      return false;
    }

    const withLink = resolveAthleteLinkPayload(data, null);
    const enrichedData = buildUpdatedWeightFields(null, { ...withLink, forceWeighIn: Boolean(withLink.weight) });

    if (!currentUser && isGuestMode) {
      try {
        const newAthlete = {
          id: `guest_ath_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
          ...enrichedData,
          isGuestRecord: true,
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString()
        };
        const currentList = getGuestStorage(GUEST_STORAGE_KEYS.ATHLETES, athletes);
        const updated = [newAthlete, ...currentList.filter(a => a.id !== newAthlete.id)];
        setGuestStorage(GUEST_STORAGE_KEYS.ATHLETES, updated);
        setAthletes(updated);
        showNotification('Atleta guardado localmente (Modo Invitado). No se actualiza para los demás.');
        return true;
      } catch (e) {
        console.error(e);
        showNotification('Error al guardar atleta local: ' + e.message, true);
        return false;
      }
    }

    try {
      const createdRef = await addDoc(athletesRef, {
        ...enrichedData,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp()
      });
      if (enrichedData.uid || enrichedData.email) {
        syncUserMembershipForAthlete({
          uid: enrichedData.uid,
          email: enrichedData.email,
          athleteId: createdRef.id,
          athleteName: enrichedData.name || '',
          linked: true
        }).catch(() => {});
      }
      showNotification('Atleta añadido con éxito en la nube.');
      return true;
    } catch (e) {
      console.error(e);
      showNotification('Error al añadir atleta: ' + e.message, true);
      return false;
    }
  };

  const updateAthlete = async (id, data) => {
    if (!currentUser && !isGuestMode) {
      showNotification('🔒 Debes iniciar sesión para editar datos, o activar el Modo Invitado.', true);
      setIsAuthModalOpen(true);
      return false;
    }

    const existingAth = athletes.find(a => a.id === id) || null;
    const withLink = resolveAthleteLinkPayload(data, existingAth);
    const enrichedData = buildUpdatedWeightFields(existingAth, withLink);

    if (!currentUser && isGuestMode) {
      try {
        const currentList = getGuestStorage(GUEST_STORAGE_KEYS.ATHLETES, athletes);
        const updated = currentList.map(a => a.id === id ? { ...a, ...enrichedData, updatedAt: new Date().toISOString() } : a);
        setGuestStorage(GUEST_STORAGE_KEYS.ATHLETES, updated);
        setAthletes(updated);
        showNotification('Atleta actualizado en este dispositivo.');
        return true;
      } catch (e) {
        console.error(e);
        showNotification('Error al actualizar atleta: ' + e.message, true);
        return false;
      }
    }

    try {
      const ref = doc(athletesRef, id);
      await updateDoc(ref, {
        ...enrichedData,
        updatedAt: serverTimestamp()
      });
      if (existingAth?.uid && existingAth.uid !== enrichedData.uid) {
        syncUserMembershipForAthlete({
          uid: existingAth.uid,
          email: existingAth.email,
          athleteId: id,
          athleteName: existingAth.name || '',
          linked: false
        }).catch(() => {});
      }
      if (enrichedData.uid || enrichedData.email) {
        syncUserMembershipForAthlete({
          uid: enrichedData.uid,
          email: enrichedData.email,
          athleteId: id,
          athleteName: enrichedData.name || existingAth?.name || '',
          linked: true
        }).catch(() => {});
      }
      showNotification('Atleta actualizado.');
      return true;
    } catch (e) {
      console.error(e);
      showNotification('Error al actualizar: ' + e.message, true);
      return false;
    }
  };

  const recordAthleteWeighIn = async (athleteId, newWeightKg, weighDateStr, sexOverride) => {
    const parsedW = parseFloat(newWeightKg);
    if (!athleteId || !parsedW || parsedW <= 0) {
      showNotification('Ingresa un peso corporal válido en kg.', true);
      return false;
    }
    const payload = {
      weight: parsedW,
      weighInDate: weighDateStr || new Date().toISOString().split('T')[0],
      forceWeighIn: true,
      ...(sexOverride ? { sex: sexOverride } : {})
    };
    const ok = await updateAthlete(athleteId, payload);
    if (ok) {
      showNotification(`Pesaje registrado (${parsedW} kg). Fuerza relativa y categoría IWF actualizadas.`);
    }
    return ok;
  };

  // Elimina una ficha de atleta y sus registros (1RM, Potencia y Wellness) únicamente dentro de la sede indicada
  const cleanupAthleteRecordsInGym = async (gymId, athleteId, athleteUid = '') => {
    if (!gymId || (!athleteId && !athleteUid)) return;
    try {
      const refs = getGymRefs(gymId);
      const [rmSnap, pwrSnap, wellSnap] = await Promise.all([
        getDocs(refs.rmRecordsRef),
        getDocs(refs.powerRecordsRef),
        getDocs(refs.wellnessLogsRef)
      ]);
      const targets = [];
      rmSnap.docs.forEach(d => {
        const data = d.data() || {};
        if ((athleteId && data.userId === athleteId) || (athleteUid && data.athleteUid === athleteUid)) {
          targets.push(doc(refs.rmRecordsRef, d.id));
        }
      });
      pwrSnap.docs.forEach(d => {
        const data = d.data() || {};
        if ((athleteId && data.userId === athleteId) || (athleteUid && data.athleteUid === athleteUid)) {
          targets.push(doc(refs.powerRecordsRef, d.id));
        }
      });
      wellSnap.docs.forEach(d => {
        const data = d.data() || {};
        if ((athleteId && (data.athleteId === athleteId || data.userId === athleteId)) || (athleteUid && data.athleteUid === athleteUid)) {
          targets.push(doc(refs.wellnessLogsRef, d.id));
        }
      });
      for (let i = 0; i < targets.length; i += 400) {
        const chunk = targets.slice(i, i + 400);
        const batch = writeBatch(db);
        chunk.forEach(ref => batch.delete(ref));
        await batch.commit();
      }
    } catch (e) {
      console.warn('Aviso limpiando registros de atleta en sede:', e);
    }
  };

  const deleteAthlete = async (id) => {
    if (!currentUser && !isGuestMode) {
      showNotification('🔒 Debes iniciar sesión para eliminar datos, o activar el Modo Invitado.', true);
      setIsAuthModalOpen(true);
      return false;
    }

    if (!currentUser && isGuestMode) {
      try {
        const currentList = getGuestStorage(GUEST_STORAGE_KEYS.ATHLETES, athletes);
        const updated = currentList.filter(a => a.id !== id);
        setGuestStorage(GUEST_STORAGE_KEYS.ATHLETES, updated);
        setAthletes(updated);

        // Borrar registros asociados locales
        const currentRm = getGuestStorage(GUEST_STORAGE_KEYS.RM, rmRecords).filter(r => r.userId !== id);
        setGuestStorage(GUEST_STORAGE_KEYS.RM, currentRm);
        setRmRecords(currentRm);

        const currentPwr = getGuestStorage(GUEST_STORAGE_KEYS.POWER, powerRecords).filter(r => r.userId !== id);
        setGuestStorage(GUEST_STORAGE_KEYS.POWER, currentPwr);
        setPowerRecords(currentPwr);

        showNotification('Atleta y sus registros eliminados de la memoria local.');
        return true;
      } catch (e) {
        console.error(e);
        showNotification('Error al eliminar atleta: ' + e.message, true);
        return false;
      }
    }

    try {
      const targetAth = athletes.find(a => a.id === id) || null;
      await deleteDoc(doc(athletesRef, id));
      await cleanupAthleteRecordsInGym(activeGymId, id, targetAth?.uid || '');
      if (targetAth?.uid || targetAth?.email) {
        await syncUserMembershipForAthlete({
          uid: targetAth.uid,
          email: targetAth.email,
          athleteId: id,
          athleteName: targetAth.name || '',
          linked: false
        });
      }
      showNotification('Atleta y sus registros eliminados.');
      return true;
    } catch (e) {
      console.error(e);
      showNotification('Error al eliminar atleta: ' + e.message, true);
      return false;
    }
  };

  const evaluateRecordCelebration = ({ athleteId, kind, exercise, newValue, prevBest, unit, nextRMs, nextPowers }) => {
    try {
      const ath = athletes.find(a => a.id === athleteId);
      if (!ath) return;
      const before = computeAthleteAchievements(ath, rmRecords, powerRecords, sessions);
      const after = computeAthleteAchievements(ath, nextRMs, nextPowers, sessions);

      const newlyUnlocked = after.badges.filter(
        b => b.unlocked && !before.badges.some(pb => pb.id === b.id && pb.unlocked)
      );
      const rankedUp = after.rank.rankIndex > before.rank.rankIndex;
      const isNewPR = newValue > 0 && newValue > prevBest;

      if (rankedUp) {
        setCelebrationEvent({
          type: 'rankup',
          badgeLabel: `¡Ascenso a ${after.rank.current.name}!`,
          title: `Nuevo Rango: ${after.rank.current.name}`,
          athleteName: ath.name,
          highlight: `${after.xp} XP`,
          subtitle: isNewPR
            ? `Nuevo PR en ${exercise}: ${newValue} ${unit} (+${(newValue - prevBest).toFixed(1)} ${unit})`
            : after.rank.current.tagline,
          rank: after.rank.current,
          unlockedBadges: newlyUnlocked
        });
        sendSystemNotification({
          title: `¡Ascenso de Rango! ${ath.name}`,
          body: `Alcanzó el rango ${after.rank.current.name} (${after.xp} XP)${isNewPR ? ` con nuevo PR en ${exercise}: ${newValue} ${unit}` : ''}.`,
          tag: `rankup_${ath.id}_${after.rank.rankIndex}`
        });
      } else if (isNewPR) {
        const delta = prevBest > 0 ? `+${(newValue - prevBest).toFixed(1)} ${unit} sobre marca anterior (${prevBest} ${unit})` : '¡Primera marca oficial registrada!';
        setCelebrationEvent({
          type: 'pr',
          badgeLabel: kind === 'rm' ? '¡Nuevo Récord Personal 1RM!' : '¡Nuevo Récord de Potencia!',
          title: exercise || 'Nuevo PR',
          athleteName: ath.name,
          highlight: `${newValue} ${unit}`,
          subtitle: delta,
          rank: after.rank.current,
          unlockedBadges: newlyUnlocked
        });
        sendSystemNotification({
          title: `¡Nuevo PR! ${ath.name}`,
          body: `${exercise || 'Ejercicio'}: ${newValue} ${unit} (${delta}).`,
          tag: `pr_${ath.id}_${Date.now()}`
        });
      } else if (newlyUnlocked.length > 0) {
        setCelebrationEvent({
          type: 'achievement',
          badgeLabel: '¡Logro Desbloqueado!',
          title: newlyUnlocked[0].title,
          athleteName: ath.name,
          highlight: `+${newlyUnlocked.reduce((s, b) => s + b.xp, 0)} XP`,
          subtitle: newlyUnlocked[0].desc,
          rank: after.rank.current,
          unlockedBadges: newlyUnlocked
        });
        sendSystemNotification({
          title: `¡Logro Desbloqueado! ${ath.name}`,
          body: `${newlyUnlocked[0].title}: ${newlyUnlocked[0].desc}`,
          tag: `ach_${ath.id}_${newlyUnlocked[0].id}`
        });
      }
    } catch (err) {
      console.warn('Aviso al evaluar celebración:', err);
    }
  };

  // Operaciones de 1RM
  const addRMRecord = async (data) => {
    if (!currentUser && !isGuestMode) {
      showNotification('🔒 Debes iniciar sesión para registrar 1RM, o activar el Modo Invitado para guardar solo en este dispositivo.', true);
      setIsAuthModalOpen(true);
      return false;
    }

    const newWeight = parseFloat(data.weight) || 0;
    const prevBest = rmRecords
      .filter(r => r.userId === data.userId && isSameExercise(r.exercise, data.exercise))
      .reduce((max, r) => Math.max(max, Number(r.weight) || 0), 0);

    if (!currentUser && isGuestMode) {
      try {
        const newRecord = {
          id: `guest_rm_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
          ...data,
          isGuestRecord: true,
          createdAt: new Date().toISOString()
        };
        const currentList = getGuestStorage(GUEST_STORAGE_KEYS.RM, rmRecords);
        const updated = [newRecord, ...currentList];
        setGuestStorage(GUEST_STORAGE_KEYS.RM, updated);
        setRmRecords(updated);
        showNotification('Registro 1RM guardado localmente (Modo Invitado).');
        evaluateRecordCelebration({
          athleteId: data.userId,
          kind: 'rm',
          exercise: data.exercise,
          newValue: newWeight,
          prevBest,
          unit: 'kg',
          nextRMs: updated,
          nextPowers: powerRecords
        });
        return true;
      } catch (e) {
        console.error(e);
        showNotification('Error al guardar 1RM local: ' + e.message, true);
        return false;
      }
    }

    try {
      const ath = athletes.find(a => a.id === data.userId);
      const athleteUid = ath?.uid || registeredUsers.find(u => ath?.email && u.email?.toLowerCase().trim() === ath.email.toLowerCase().trim())?.uid || '';
      const sharedRecordId = `rm_${Date.now()}_${Math.random().toString(36).substring(2, 8)}`;
      const payload = {
        ...data,
        ...(athleteUid ? { athleteUid } : {}),
        sharedRecordId,
        originGymId: activeGymId,
        createdAt: serverTimestamp()
      };
      const created = await addDoc(rmRecordsRef, payload);

      // Sincronizar automáticamente el PR en todas las demás sedes donde este usuario sea atleta
      if (athleteUid) {
        mirrorRecordAcrossGyms({
          collectionType: 'rm',
          athleteUid,
          originGymId: activeGymId,
          sharedRecordId,
          recordData: data
        }).catch(err => console.warn('Aviso sincronizando 1RM multi-sede:', err));
      }

      showNotification('Registro 1RM guardado en la nube.');
      evaluateRecordCelebration({
        athleteId: data.userId,
        kind: 'rm',
        exercise: data.exercise,
        newValue: newWeight,
        prevBest,
        unit: 'kg',
        nextRMs: [{ id: created.id, ...payload }, ...rmRecords],
        nextPowers: powerRecords
      });
      return true;
    } catch (e) {
      console.error(e);
      showNotification('Error al guardar 1RM: ' + e.message, true);
      return false;
    }
  };

  const deleteRMRecord = async (id) => {
    if (!currentUser && !isGuestMode) {
      showNotification('🔒 Debes iniciar sesión para eliminar registros.', true);
      setIsAuthModalOpen(true);
      return false;
    }

    if (!currentUser && isGuestMode) {
      try {
        const currentList = getGuestStorage(GUEST_STORAGE_KEYS.RM, rmRecords);
        const updated = currentList.filter(r => r.id !== id);
        setGuestStorage(GUEST_STORAGE_KEYS.RM, updated);
        setRmRecords(updated);
        showNotification('Registro 1RM eliminado localmente.');
        return true;
      } catch (e) {
        console.error(e);
        return false;
      }
    }

    try {
      const targetRec = rmRecords.find(r => r.id === id);
      await deleteDoc(doc(rmRecordsRef, id));
      if (targetRec?.sharedRecordId && targetRec?.athleteUid) {
        deleteMirroredRecordAcrossGyms({
          collectionType: 'rm',
          athleteUid: targetRec.athleteUid,
          originGymId: activeGymId,
          sharedRecordId: targetRec.sharedRecordId
        }).catch(err => console.warn('Aviso eliminando copia 1RM multi-sede:', err));
      }
      showNotification('Registro 1RM eliminado.');
      return true;
    } catch (e) {
      console.error(e);
      showNotification('Error al eliminar: ' + e.message, true);
      return false;
    }
  };

  // Operaciones de Potencia
  const addPowerRecord = async (data) => {
    if (!currentUser && !isGuestMode) {
      showNotification('🔒 Debes iniciar sesión para registrar potencia, o activar el Modo Invitado para guardar solo en este dispositivo.', true);
      setIsAuthModalOpen(true);
      return false;
    }

    const newDist = parseFloat(data.distance) || 0;
    const newVel = parseFloat(data.velocity) || 0;
    const checkMetric = newDist > 0 ? 'distance' : (newVel > 0 ? 'velocity' : null);
    const newValue = checkMetric === 'distance' ? newDist : (checkMetric === 'velocity' ? newVel : 0);
    const unit = checkMetric === 'distance' ? 'cm' : 'm/s';
    const prevBest = checkMetric
      ? powerRecords
          .filter(p => p.userId === data.userId && isSameExercise(p.exercise, data.exercise))
          .reduce((max, p) => Math.max(max, Number(p[checkMetric]) || 0), 0)
      : 0;

    if (!currentUser && isGuestMode) {
      try {
        const newRecord = {
          id: `guest_pwr_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
          ...data,
          isGuestRecord: true,
          createdAt: new Date().toISOString()
        };
        const currentList = getGuestStorage(GUEST_STORAGE_KEYS.POWER, powerRecords);
        const updated = [newRecord, ...currentList];
        setGuestStorage(GUEST_STORAGE_KEYS.POWER, updated);
        setPowerRecords(updated);
        showNotification('Registro de potencia guardado localmente (Modo Invitado).');
        if (checkMetric) {
          evaluateRecordCelebration({
            athleteId: data.userId,
            kind: 'power',
            exercise: data.exercise,
            newValue,
            prevBest,
            unit,
            nextRMs: rmRecords,
            nextPowers: updated
          });
        }
        return true;
      } catch (e) {
        console.error(e);
        showNotification('Error al guardar potencia local: ' + e.message, true);
        return false;
      }
    }

    try {
      const ath = athletes.find(a => a.id === data.userId);
      const athleteUid = ath?.uid || registeredUsers.find(u => ath?.email && u.email?.toLowerCase().trim() === ath.email.toLowerCase().trim())?.uid || '';
      const sharedRecordId = `pwr_${Date.now()}_${Math.random().toString(36).substring(2, 8)}`;
      const cleanedData = { ...data };
      if (Array.isArray(cleanedData.trajectoryPhotos) && cleanedData.trajectoryPhotos.length > 0) {
        cleanedData.trajectoryPhotos = await offloadVbtSnapshotsToStorage(cleanedData.trajectoryPhotos, activeGymId, sharedRecordId);
      }
      if (Array.isArray(cleanedData.snapshots) && cleanedData.snapshots.length > 0) {
        cleanedData.snapshots = await offloadVbtSnapshotsToStorage(cleanedData.snapshots, activeGymId, sharedRecordId);
      }
      const payload = {
        ...cleanedData,
        ...(athleteUid ? { athleteUid } : {}),
        sharedRecordId,
        originGymId: activeGymId,
        createdAt: serverTimestamp()
      };
      const created = await addDoc(powerRecordsRef, payload);

      // Sincronizar automáticamente el test de potencia/salto en todas las demás sedes del atleta
      if (athleteUid) {
        mirrorRecordAcrossGyms({
          collectionType: 'power',
          athleteUid,
          originGymId: activeGymId,
          sharedRecordId,
          recordData: data
        }).catch(err => console.warn('Aviso sincronizando potencia multi-sede:', err));
      }

      showNotification('Registro de potencia guardado en la nube.');
      if (checkMetric) {
        evaluateRecordCelebration({
          athleteId: data.userId,
          kind: 'power',
          exercise: data.exercise,
          newValue,
          prevBest,
          unit,
          nextRMs: rmRecords,
          nextPowers: [{ id: created.id, ...payload }, ...powerRecords]
        });
      }
      return true;
    } catch (e) {
      console.error(e);
      showNotification('Error al guardar potencia: ' + e.message, true);
      return false;
    }
  };

  const deletePowerRecord = async (id) => {
    if (!currentUser && !isGuestMode) {
      showNotification('🔒 Debes iniciar sesión para eliminar registros.', true);
      setIsAuthModalOpen(true);
      return false;
    }

    if (!currentUser && isGuestMode) {
      try {
        const currentList = getGuestStorage(GUEST_STORAGE_KEYS.POWER, powerRecords);
        const updated = currentList.filter(r => r.id !== id);
        setGuestStorage(GUEST_STORAGE_KEYS.POWER, updated);
        setPowerRecords(updated);
        showNotification('Registro de potencia eliminado localmente.');
        return true;
      } catch (e) {
        console.error(e);
        return false;
      }
    }

    try {
      const targetRec = powerRecords.find(r => r.id === id);
      await deleteDoc(doc(powerRecordsRef, id));
      if (targetRec?.sharedRecordId && targetRec?.athleteUid) {
        deleteMirroredRecordAcrossGyms({
          collectionType: 'power',
          athleteUid: targetRec.athleteUid,
          originGymId: activeGymId,
          sharedRecordId: targetRec.sharedRecordId
        }).catch(err => console.warn('Aviso eliminando copia potencia multi-sede:', err));
      }
      showNotification('Registro de potencia eliminado.');
      return true;
    } catch (e) {
      console.error(e);
      showNotification('Error al eliminar: ' + e.message, true);
      return false;
    }
  };

  const duplicateRecordsCount = duplicateRmIds.length + duplicatePowerIds.length;

  const purgeDuplicateRecords = async () => {
    if (!currentUser) return 0;
    const total = duplicateRmIds.length + duplicatePowerIds.length;
    if (total === 0) {
      showNotification('No hay registros duplicados pendientes de limpiar.');
      return 0;
    }
    try {
      const refs = getGymRefs(activeGymId);
      const allOps = [
        ...duplicateRmIds.map(id => doc(refs.rmRecordsRef, id)),
        ...duplicatePowerIds.map(id => doc(refs.powerRecordsRef, id))
      ];
      // Firestore batch soporta hasta 500 operaciones por lote
      for (let i = 0; i < allOps.length; i += 400) {
        const chunk = allOps.slice(i, i + 400);
        const batch = writeBatch(db);
        chunk.forEach(ref => batch.delete(ref));
        await batch.commit();
      }
      showNotification(`Se limpiaron ${total} registros duplicados de la base de datos.`);
      return total;
    } catch (e) {
      console.error('Error limpiando duplicados:', e);
      showNotification('Error al limpiar duplicados: ' + e.message, true);
      return 0;
    }
  };

  // Operaciones de Sesiones
  const addSession = async (data) => {
    if (!currentUser && !isGuestMode) {
      showNotification('🔒 Debes iniciar sesión para registrar sesiones, o activar el Modo Invitado para guardar solo en este dispositivo.', true);
      setIsAuthModalOpen(true);
      return false;
    }

    if (!currentUser && isGuestMode) {
      try {
        const newSession = {
          id: `guest_ses_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
          ...data,
          isGuestRecord: true,
          createdAt: new Date().toISOString()
        };
        const currentList = getGuestStorage(GUEST_STORAGE_KEYS.SESSIONS, sessions);
        const updated = [newSession, ...currentList];
        setGuestStorage(GUEST_STORAGE_KEYS.SESSIONS, updated);
        setSessions(updated);
        showNotification('Sesión guardada localmente (Modo Invitado).');
        return true;
      } catch (e) {
        console.error(e);
        showNotification('Error al guardar sesión local: ' + e.message, true);
        return false;
      }
    }

    try {
      await addDoc(sessionsRef, {
        ...data,
        createdAt: serverTimestamp()
      });
      showNotification('Sesión guardada con éxito en la nube.');
      return true;
    } catch (e) {
      console.error(e);
      showNotification('Error al guardar sesión: ' + e.message, true);
      return false;
    }
  };

  const updateSession = async (id, data) => {
    if (!currentUser && !isGuestMode) {
      showNotification('🔒 Debes iniciar sesión para actualizar sesiones, o activar el Modo Invitado.', true);
      setIsAuthModalOpen(true);
      return false;
    }

    if (!currentUser && isGuestMode) {
      try {
        const currentList = getGuestStorage(GUEST_STORAGE_KEYS.SESSIONS, sessions);
        const updated = currentList.map(s => s.id === id ? { ...s, ...data, updatedAt: new Date().toISOString() } : s);
        setGuestStorage(GUEST_STORAGE_KEYS.SESSIONS, updated);
        setSessions(updated);
        showNotification('Sesión actualizada localmente (Modo Invitado).');
        return true;
      } catch (e) {
        console.error(e);
        return false;
      }
    }

    try {
      await updateDoc(doc(sessionsRef, id), {
        ...data,
        updatedAt: serverTimestamp()
      });
      showNotification('Sesión actualizada con éxito.');
      return true;
    } catch (e) {
      console.error(e);
      showNotification('Error al actualizar sesión: ' + e.message, true);
      return false;
    }
  };

  const deleteSession = async (id) => {
    if (!currentUser && !isGuestMode) {
      showNotification('🔒 Debes iniciar sesión para eliminar sesiones.', true);
      setIsAuthModalOpen(true);
      return false;
    }

    if (!currentUser && isGuestMode) {
      try {
        const currentList = getGuestStorage(GUEST_STORAGE_KEYS.SESSIONS, sessions);
        const updated = currentList.filter(s => s.id !== id);
        setGuestStorage(GUEST_STORAGE_KEYS.SESSIONS, updated);
        setSessions(updated);
        showNotification('Sesión eliminada de la memoria local.');
        return true;
      } catch (e) {
        console.error(e);
        return false;
      }
    }

    try {
      await deleteDoc(doc(sessionsRef, id));
      showNotification('Sesión eliminada.');
      return true;
    } catch (e) {
      console.error(e);
      showNotification('Error al eliminar sesión: ' + e.message, true);
      return false;
    }
  };

  // ---------------- Personalización Local de Ejercicios (por sesión y dispositivo) ----------------
  const getLocalExerciseKey = () => {
    if (currentUser?.uid) return `mp_exercises_custom_v1_${currentUser.uid}`;
    if (isGuestMode) return 'mp_exercises_custom_v1_guest';
    return null;
  };

  const readLocalExerciseOverrides = (storageKey) => {
    if (!storageKey) return { added: {}, updated: {}, deleted: [] };
    try {
      const raw = localStorage.getItem(storageKey);
      if (!raw) return { added: {}, updated: {}, deleted: [] };
      const parsed = JSON.parse(raw);
      return {
        added: parsed?.added && typeof parsed.added === 'object' ? parsed.added : {},
        updated: parsed?.updated && typeof parsed.updated === 'object' ? parsed.updated : {},
        deleted: Array.isArray(parsed?.deleted) ? parsed.deleted : []
      };
    } catch {
      return { added: {}, updated: {}, deleted: [] };
    }
  };

  const applyLocalExerciseOverrides = (baseMap, overrides) => {
    const result = {};
    Object.entries(baseMap || {}).forEach(([cat, list]) => {
      result[cat] = Array.isArray(list) ? list.map(item => ({ ...item })) : [];
    });

    if (!overrides) return result;

    // 1. Eliminar ocultos localmente
    const deletedSet = new Set(overrides.deleted || []);
    Object.keys(result).forEach(cat => {
      result[cat] = result[cat].filter(e => !deletedSet.has(`${cat}:::${e.name}`));
      if (result[cat].length === 0) {
        delete result[cat];
      }
    });

    // 2. Aplicar ediciones locales
    Object.entries(overrides.updated || {}).forEach(([origKey, updatedEx]) => {
      const sepIdx = origKey.indexOf(':::');
      if (sepIdx === -1) return;
      const origCat = origKey.slice(0, sepIdx);
      const origName = origKey.slice(sepIdx + 3);
      const targetCat = (updatedEx.category || origCat).trim();

      if (result[origCat]) {
        result[origCat] = result[origCat].filter(e => e.name !== origName);
        if (result[origCat].length === 0) delete result[origCat];
      }

      if (!result[targetCat]) result[targetCat] = [];
      const cleanEx = {
        name: updatedEx.name,
        description: updatedEx.description || '',
        requiresVelocity: Boolean(updatedEx.requiresVelocity)
      };
      if (!result[targetCat].some(e => e.name.toLowerCase() === cleanEx.name.toLowerCase())) {
        result[targetCat].push(cleanEx);
      }
    });

    // 3. Añadir ejercicios propios locales
    Object.entries(overrides.added || {}).forEach(([cat, list]) => {
      if (!Array.isArray(list)) return;
      if (!result[cat]) result[cat] = [];
      list.forEach(ex => {
        if (!deletedSet.has(`${cat}:::${ex.name}`) && !result[cat].some(e => e.name.toLowerCase() === ex.name.toLowerCase())) {
          result[cat].push({ ...ex });
        }
      });
    });

    return result;
  };

  // Recalcular ejercicios visibles al cambiar base oficial o cuenta activa en el teléfono
  useEffect(() => {
    const storageKey = currentUser?.uid
      ? `mp_exercises_custom_v1_${currentUser.uid}`
      : isGuestMode
        ? 'mp_exercises_custom_v1_guest'
        : null;
    if (!storageKey) {
      setExercises(baseExercises);
      return;
    }
    const overrides = readLocalExerciseOverrides(storageKey);
    setExercises(applyLocalExerciseOverrides(baseExercises, overrides));
  }, [baseExercises, currentUser?.uid, isGuestMode]);

  const hasExerciseEditPermission = () => {
    const activeRole = currentUserProfile?.role || matchedCoachByUser?.role || currentCoach?.role;
    return Boolean(
      isSuperAdmin || (
        currentUser &&
        currentUserProfile?.status !== 'suspended' &&
        matchedCoachByUser?.status !== 'suspended' &&
        ['super_admin', 'head_coach', 'coach'].includes(activeRole)
      )
    );
  };

  // ---------------- Operaciones de Biblioteca de Ejercicios (Exclusivas por sesión y teléfono) ----------------
  const addExercise = async (category, exerciseData) => {
    if (!currentUser) {
      showNotification('🔒 Inicia sesión como Administrador o Entrenador designado para añadir ejercicios.', true);
      setIsAuthModalOpen(true);
      return false;
    }
    if (!hasExerciseEditPermission()) {
      showNotification('🔒 Solo administradores o entrenadores designados pueden editar ejercicios.', true);
      return false;
    }

    try {
      const cat = category.trim();
      const cleanName = exerciseData.name.trim();
      const existingCatList = exercises[cat] || [];
      if (existingCatList.some(e => e.name.toLowerCase() === cleanName.toLowerCase())) {
        showNotification('Ya existe un ejercicio con ese nombre en esta categoría.', true);
        return false;
      }

      const storageKey = getLocalExerciseKey();
      const overrides = readLocalExerciseOverrides(storageKey);
      const newEx = {
        name: cleanName,
        description: exerciseData.description?.trim() || '',
        requiresVelocity: Boolean(exerciseData.requiresVelocity)
      };

      const exKey = `${cat}:::${cleanName}`;
      overrides.deleted = overrides.deleted.filter(k => k !== exKey);
      if (!overrides.added[cat]) overrides.added[cat] = [];
      overrides.added[cat] = [...overrides.added[cat].filter(e => e.name.toLowerCase() !== cleanName.toLowerCase()), newEx];

      localStorage.setItem(storageKey, JSON.stringify(overrides));
      setExercises(applyLocalExerciseOverrides(baseExercises, overrides));
      showNotification(`Ejercicio "${cleanName}" guardado solo en tu sesión y dispositivo.`);
      return true;
    } catch (e) {
      console.error(e);
      showNotification('Error al añadir ejercicio local: ' + e.message, true);
      return false;
    }
  };

  const updateExercise = async (originalCategory, originalName, updatedData) => {
    if (!currentUser) {
      showNotification('🔒 Inicia sesión como Administrador o Entrenador designado para editar ejercicios.', true);
      setIsAuthModalOpen(true);
      return false;
    }
    if (!hasExerciseEditPermission()) {
      showNotification('🔒 Solo administradores o entrenadores designados pueden editar ejercicios.', true);
      return false;
    }

    try {
      const storageKey = getLocalExerciseKey();
      const overrides = readLocalExerciseOverrides(storageKey);
      const targetCategory = (updatedData.category || originalCategory).trim();
      const cleanName = updatedData.name.trim();
      const updatedEx = {
        name: cleanName,
        category: targetCategory,
        description: updatedData.description?.trim() || '',
        requiresVelocity: Boolean(updatedData.requiresVelocity)
      };

      const addedList = overrides.added[originalCategory] || [];
      const localIdx = addedList.findIndex(e => e.name === originalName);
      if (localIdx !== -1) {
        overrides.added[originalCategory] = addedList.filter(e => e.name !== originalName);
        if (overrides.added[originalCategory].length === 0) delete overrides.added[originalCategory];
        if (!overrides.added[targetCategory]) overrides.added[targetCategory] = [];
        overrides.added[targetCategory].push({
          name: updatedEx.name,
          description: updatedEx.description,
          requiresVelocity: updatedEx.requiresVelocity
        });
      } else {
        let baseOrigKey = `${originalCategory}:::${originalName}`;
        const chainedEntry = Object.entries(overrides.updated).find(
          ([, val]) => (val.category || '') === originalCategory && val.name === originalName
        );
        if (chainedEntry) {
          baseOrigKey = chainedEntry[0];
        }
        overrides.updated[baseOrigKey] = updatedEx;
      }

      localStorage.setItem(storageKey, JSON.stringify(overrides));
      setExercises(applyLocalExerciseOverrides(baseExercises, overrides));
      showNotification(`Ejercicio "${cleanName}" actualizado solo en tu sesión y dispositivo.`);
      return true;
    } catch (e) {
      console.error(e);
      showNotification('Error al actualizar ejercicio local: ' + e.message, true);
      return false;
    }
  };

  const deleteExercise = async (category, exerciseName) => {
    if (!currentUser) {
      showNotification('🔒 Inicia sesión como Administrador o Entrenador designado.', true);
      setIsAuthModalOpen(true);
      return false;
    }
    if (!hasExerciseEditPermission()) {
      showNotification('🔒 Solo administradores o entrenadores designados pueden eliminar ejercicios.', true);
      return false;
    }

    try {
      const storageKey = getLocalExerciseKey();
      const overrides = readLocalExerciseOverrides(storageKey);

      if (overrides.added[category]) {
        overrides.added[category] = overrides.added[category].filter(e => e.name !== exerciseName);
        if (overrides.added[category].length === 0) delete overrides.added[category];
      }

      const chainedKey = Object.keys(overrides.updated).find((k) => {
        const val = overrides.updated[k];
        return (val.category || '') === category && val.name === exerciseName;
      });
      if (chainedKey) {
        delete overrides.updated[chainedKey];
        if (!overrides.deleted.includes(chainedKey)) {
          overrides.deleted.push(chainedKey);
        }
      } else {
        const directKey = `${category}:::${exerciseName}`;
        if (!overrides.deleted.includes(directKey)) {
          overrides.deleted.push(directKey);
        }
      }

      localStorage.setItem(storageKey, JSON.stringify(overrides));
      setExercises(applyLocalExerciseOverrides(baseExercises, overrides));
      showNotification(`Ejercicio "${exerciseName}" ocultado solo en tu sesión y dispositivo.`);
      return true;
    } catch (e) {
      console.error(e);
      showNotification('Error al eliminar ejercicio local: ' + e.message, true);
      return false;
    }
  };

  const resetDefaultExercises = async () => {
    if (!currentUser) {
      showNotification('🔒 Debes iniciar sesión para restablecer tu biblioteca.', true);
      setIsAuthModalOpen(true);
      return false;
    }
    if (!hasExerciseEditPermission()) {
      showNotification('🔒 Solo administradores o entrenadores designados pueden gestionar ejercicios.', true);
      return false;
    }

    try {
      const storageKey = getLocalExerciseKey();
      if (storageKey) localStorage.removeItem(storageKey);
      setExercises(baseExercises);
      showNotification('Tus cambios locales de ejercicios fueron restablecidos a la biblioteca oficial.');
      return true;
    } catch (e) {
      console.error(e);
      showNotification('Error al restablecer ejercicios: ' + e.message, true);
      return false;
    }
  };

  // ---------------- Operaciones de Grupos de Trabajo ----------------
  const addGroup = async (data) => {
    if (!currentUser && !isGuestMode) {
      showNotification('🔒 Debes iniciar sesión o activar el Modo Invitado para crear grupos.', true);
      setIsAuthModalOpen(true);
      return false;
    }

    if (!currentUser && isGuestMode) {
      try {
        const newGroup = {
          id: `guest_grp_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
          name: data.name,
          color: data.color || '#ef4444',
          description: data.description || '',
          schedule: data.schedule || '',
          athleteIds: data.athleteIds || [],
          isGuestRecord: true,
          createdAt: new Date().toISOString()
        };
        const currentList = getGuestStorage(GUEST_STORAGE_KEYS.GROUPS, groups);
        const updated = [...currentList, newGroup];
        setGuestStorage(GUEST_STORAGE_KEYS.GROUPS, updated);
        setGroups(updated);
        showNotification(`Grupo "${data.name}" creado localmente (Modo Invitado).`);
        return newGroup.id;
      } catch (e) {
        console.error(e);
        return false;
      }
    }

    try {
      const docRef = await addDoc(groupsRef, {
        name: data.name,
        color: data.color || '#ef4444',
        description: data.description || '',
        schedule: data.schedule || '',
        athleteIds: data.athleteIds || [],
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp()
      });

      // Sincronizar groupIds en los atletas seleccionados
      if (data.athleteIds && data.athleteIds.length > 0) {
        const batch = writeBatch(db);
        data.athleteIds.forEach(athId => {
          const ath = athletes.find(a => a.id === athId);
          const current = ath?.groupIds || [];
          if (!current.includes(docRef.id)) {
            batch.update(doc(athletesRef, athId), {
              groupIds: [...current, docRef.id],
              updatedAt: serverTimestamp()
            });
          }
        });
        await batch.commit();
      }

      showNotification(`Grupo "${data.name}" creado con éxito.`);
      return docRef.id;
    } catch (e) {
      console.error(e);
      showNotification('Error al crear grupo: ' + e.message, true);
      return false;
    }
  };

  const updateGroup = async (id, data) => {
    if (!currentUser && !isGuestMode) {
      showNotification('🔒 Debes iniciar sesión para actualizar grupos.', true);
      setIsAuthModalOpen(true);
      return false;
    }

    if (!currentUser && isGuestMode) {
      try {
        const currentList = getGuestStorage(GUEST_STORAGE_KEYS.GROUPS, groups);
        const updated = currentList.map(g => g.id === id ? { ...g, ...data } : g);
        setGuestStorage(GUEST_STORAGE_KEYS.GROUPS, updated);
        setGroups(updated);
        showNotification(`Grupo "${data.name}" actualizado localmente.`);
        return true;
      } catch (e) {
        console.error(e);
        return false;
      }
    }

    try {
      const ref = doc(groupsRef, id);
      await updateDoc(ref, {
        name: data.name,
        color: data.color || '#ef4444',
        description: data.description || '',
        schedule: data.schedule || '',
        athleteIds: data.athleteIds || [],
        updatedAt: serverTimestamp()
      });

      // Sincronizar en atletas si se especifican athleteIds
      if (data.athleteIds) {
        const batch = writeBatch(db);
        athletes.forEach(ath => {
          const current = ath.groupIds || [];
          const shouldHave = data.athleteIds.includes(ath.id);
          const hasIt = current.includes(id);

          if (shouldHave && !hasIt) {
            batch.update(doc(athletesRef, ath.id), {
              groupIds: [...current, id],
              updatedAt: serverTimestamp()
            });
          } else if (!shouldHave && hasIt) {
            batch.update(doc(athletesRef, ath.id), {
              groupIds: current.filter(g => g !== id),
              updatedAt: serverTimestamp()
            });
          }
        });
        await batch.commit();
      }

      showNotification(`Grupo "${data.name}" actualizado.`);
      return true;
    } catch (e) {
      console.error(e);
      showNotification('Error al actualizar grupo: ' + e.message, true);
      return false;
    }
  };

  const deleteGroup = async (id) => {
    if (!currentUser && !isGuestMode) {
      showNotification('🔒 Debes iniciar sesión para eliminar grupos.', true);
      setIsAuthModalOpen(true);
      return false;
    }

    if (!currentUser && isGuestMode) {
      try {
        const currentList = getGuestStorage(GUEST_STORAGE_KEYS.GROUPS, groups);
        const updated = currentList.filter(g => g.id !== id);
        setGuestStorage(GUEST_STORAGE_KEYS.GROUPS, updated);
        setGroups(updated);
        showNotification('Grupo de trabajo eliminado localmente.');
        return true;
      } catch (e) {
        console.error(e);
        return false;
      }
    }

    try {
      await deleteDoc(doc(groupsRef, id));
      // Remover ID de grupo de todos los atletas que lo tengan
      const batch = writeBatch(db);
      athletes.forEach(ath => {
        if (ath.groupIds && ath.groupIds.includes(id)) {
          batch.update(doc(athletesRef, ath.id), {
            groupIds: ath.groupIds.filter(g => g !== id),
            updatedAt: serverTimestamp()
          });
        }
      });
      await batch.commit();

      showNotification('Grupo de trabajo eliminado.');
      return true;
    } catch (e) {
      console.error(e);
      showNotification('Error al eliminar grupo: ' + e.message, true);
      return false;
    }
  };

  // Helper para obtener los grupos asignados a un atleta
  const getAthleteGroups = (athlete) => {
    if (!athlete) return [];
    return groups.filter(g => 
      (athlete.groupIds && athlete.groupIds.includes(g.id)) || 
      (g.athleteIds && g.athleteIds.includes(athlete.id))
    );
  };

  // ---------------- Super Admin & Roles (RBAC) ----------------
  const SUPER_ADMIN_EMAILS = [
    'bayron.quezada@gmail.com',
    'unchainedfreemusic@gmail.com'
  ];

  const isSuperAdmin = Boolean(
    currentUser && 
    currentUser.email && 
    SUPER_ADMIN_EMAILS.includes(currentUser.email.toLowerCase().trim())
  );

  // Admin de Comunidad (rol administrativo independiente, combinable con Atleta o Entrenador)
  const isCommunityAdmin = Boolean(
    isSuperAdmin ||
    (currentUser &&
      currentUserProfile?.status !== 'suspended' &&
      (currentUserProfile?.isCommunityAdmin === true || currentUserProfile?.role === 'admin'))
  );

  const canAccessAdminSuite = isSuperAdmin || isCommunityAdmin;

  // Suscripción global: directorio de gimnasios (para usuarios autenticados) y usuarios (para Super Admin)
  useEffect(() => {
    if (!currentUser) {
      setRegisteredUsers([]);
      setRegisteredGyms([]);
      return;
    }

    const unsubGyms = onSnapshot(registeredGymsRef, (snap) => {
      const list = snap.docs.map(d => ({ id: d.id, ...d.data() }));
      setRegisteredGyms(list);

      if (isSuperAdmin && !list.some(g => g.id === DEFAULT_GYM_ID)) {
        setDoc(doc(registeredGymsRef, DEFAULT_GYM_ID), {
          id: DEFAULT_GYM_ID,
          name: 'Gimnasio Principal (Máxima Potencia)',
          isDefault: true,
          ownerEmail: 'bayron.quezada@gmail.com',
          createdAt: serverTimestamp()
        }, { merge: true }).catch(() => {});
      }
    }, (err) => console.warn('Aviso al cargar directorio de gimnasios:', err));

    let unsubUsers = null;
    let unsubFinance = null;
    let unsubAudit = null;
    if (canAccessAdminSuite) {
      unsubUsers = onSnapshot(registeredUsersRef, (snap) => {
        const list = snap.docs.map(d => ({ id: d.id, ...d.data() }));
        setRegisteredUsers(list);
      }, (err) => console.warn('Aviso al cargar directorio de usuarios:', err));

      unsubFinance = onSnapshot(doc(db, 'app_config', 'finance_settings'), (snap) => {
        if (snap.exists()) {
          const d = snap.data() || {};
          setFinanceConfig({
            plans: Array.isArray(d.plans) && d.plans.length > 0 ? d.plans : DEFAULT_FINANCE_CONFIG.plans,
            paymentConfig: { ...DEFAULT_FINANCE_CONFIG.paymentConfig, ...(d.paymentConfig || {}) },
            whatsappTemplates: { ...DEFAULT_FINANCE_CONFIG.whatsappTemplates, ...(d.whatsappTemplates || {}) }
          });
        }
      }, (err) => console.warn('Aviso cargando configuración financiera:', err));

      if (isSuperAdmin) {
        unsubAudit = onSnapshot(query(adminAuditLogsRef, orderBy('createdAt', 'desc'), limit(60)), (snap) => {
          setAdminAuditLogs(snap.docs.map(d => ({ id: d.id, ...d.data() })));
        }, () => {});
      }
    } else {
      setRegisteredUsers([]);
      setAdminAuditLogs([]);
    }

    return () => {
      if (unsubUsers) unsubUsers();
      if (unsubFinance) unsubFinance();
      if (unsubAudit) unsubAudit();
      unsubGyms();
    };
  }, [currentUser, canAccessAdminSuite, isSuperAdmin]);

  // Gimnasios permitidos según rol:
  // - Super Admin: TODOS los gimnasios registrados
  // - Entrenadores / Atletas: solo gimnasios donde tengan membresía (gymMemberships, ownerUid, assignedGymId o linkedGymId)
  const allowedGyms = (() => {
    const map = new Map();
    const defaultGymObj = registeredGyms.find(g => g.id === DEFAULT_GYM_ID) || {
      id: DEFAULT_GYM_ID,
      name: 'Gimnasio Principal (Máxima Potencia)',
      isDefault: true
    };

    if (isSuperAdmin) {
      map.set(DEFAULT_GYM_ID, defaultGymObj);
      registeredGyms.forEach(g => {
        if (g.id) map.set(g.id, { ...g, name: g.name || g.id });
      });
      return Array.from(map.values());
    }

    if (!currentUser) {
      return [defaultGymObj];
    }

    const mems = currentUserProfile?.gymMemberships || {};
    Object.entries(mems).forEach(([gId, mem]) => {
      if (!gId) return;
      const reg = registeredGyms.find(g => g.id === gId);
      map.set(gId, {
        ...(reg || {}),
        id: gId,
        name: reg?.name || mem?.gymName || (gId === DEFAULT_GYM_ID ? defaultGymObj.name : gId),
        memberRole: mem?.role || currentUserProfile?.role || 'coach'
      });
    });

    registeredGyms.forEach(g => {
      if (g.ownerUid && g.ownerUid === currentUser.uid && !map.has(g.id)) {
        map.set(g.id, { ...g, name: g.name || g.id, memberRole: 'head_coach' });
      }
    });

    const legacyIds = [currentUserProfile?.assignedGymId, currentUserProfile?.linkedGymId].filter(Boolean);
    legacyIds.forEach(gId => {
      if (!map.has(gId)) {
        const reg = registeredGyms.find(g => g.id === gId);
        map.set(gId, {
          ...(reg || {}),
          id: gId,
          name: reg?.name || currentUserProfile?.assignedGymName || (gId === DEFAULT_GYM_ID ? defaultGymObj.name : gId),
          memberRole: currentUserProfile?.role || 'pending'
        });
      }
    });

    if (map.size === 0) {
      if (currentUser && !isSuperAdmin) {
        const soloId = `personal_${currentUser.uid}`;
        map.set(soloId, { id: soloId, name: 'Mi Espacio Personal (Plan Free)', isPersonal: true, memberRole: 'athlete' });
      } else {
        map.set(DEFAULT_GYM_ID, defaultGymObj);
      }
    }

    return Array.from(map.values());
  })();

  // Membresía y rol específicos para el gimnasio activo (permite ser entrenador en un gym y atleta en otro)
  const activeGymMembership = currentUserProfile?.gymMemberships?.[activeGymId] || null;
  const effectiveProfileRole = activeGymMembership?.role || currentUserProfile?.role || 'pending';
  const effectiveLinkedAthleteId = activeGymMembership?.linkedAthleteId || currentUserProfile?.linkedAthleteId || '';

  // Detección de membresía de club vs Plan Free (Entrenar por mi cuenta) y Onboarding obligatorio para nuevos usuarios
  const hasClubMembership = (() => {
    if (isSuperAdmin || isCommunityAdmin) return true;
    const mems = currentUserProfile?.gymMemberships || {};
    const hasRealMem = Object.keys(mems).some(gId => gId && !gId.startsWith('personal_'));
    const assigned = currentUserProfile?.assignedGymId || '';
    const hasRealAssigned = Boolean(assigned && !assigned.startsWith('personal_'));
    const linkedG = currentUserProfile?.linkedGymId || '';
    const hasRealLinked = Boolean(linkedG && !linkedG.startsWith('personal_'));
    const ownsGym = Boolean(currentUser && registeredGyms.some(g => g.ownerUid === currentUser.uid));
    return hasRealMem || hasRealAssigned || hasRealLinked || ownsGym;
  })();

  const isFreeSoloPlan = Boolean(
    currentUser &&
    !isGuestMode &&
    !hasClubMembership &&
    (currentUserProfile?.accountTier === 'free_solo' || activeGymId.startsWith('personal_'))
  );

  const needsOnboarding = Boolean(
    currentUser &&
    !isSuperAdmin &&
    currentUserProfile &&
    !hasClubMembership &&
    currentUserProfile.onboardingCompleted === false
  );

  // Sedes donde el usuario actual tiene rol de entrenador o administrador (puede aprobar solicitudes e invitar)
  const coachableGymIds = (() => {
    const ids = new Set();
    if (isSuperAdmin) {
      ids.add(DEFAULT_GYM_ID);
      registeredGyms.forEach(g => { if (g.id) ids.add(g.id); });
      return ids;
    }
    if (!currentUser || !currentUserProfile) return ids;
    const mems = currentUserProfile.gymMemberships || {};
    Object.entries(mems).forEach(([gId, mem]) => {
      if (['coach', 'head_coach', 'admin', 'super_admin'].includes(mem?.role)) {
        ids.add(gId);
      }
    });
    registeredGyms.forEach(g => {
      if (g.ownerUid === currentUser.uid) ids.add(g.id);
    });
    if (['coach', 'head_coach', 'admin'].includes(currentUserProfile.role) && currentUserProfile.assignedGymId && !currentUserProfile.assignedGymId.startsWith('personal_')) {
      ids.add(currentUserProfile.assignedGymId);
    }
    return ids;
  })();

  const canInviteInActiveGym = Boolean(
    currentUser && !activeGymId.startsWith('personal_') && (isSuperAdmin || coachableGymIds.has(activeGymId))
  );

  const myPendingJoinRequests = joinRequests.filter(r => currentUser && r.uid === currentUser.uid && r.status === 'pending');
  const coachPendingJoinRequests = joinRequests.filter(r => r.status === 'pending' && (isSuperAdmin || coachableGymIds.has(r.gymId)));

  // Sonido sutil de alerta para nuevas solicitudes de atletas
  const playRequestAlertChime = () => {
    try {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return;
      const ctx = new AudioCtx();
      const now = ctx.currentTime;
      [660, 880].forEach((freq, idx) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq, now + idx * 0.12);
        gain.gain.setValueAtTime(0.001, now + idx * 0.12);
        gain.gain.exponentialRampToValueAtTime(0.12, now + idx * 0.12 + 0.02);
        gain.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.12 + 0.24);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(now + idx * 0.12);
        osc.stop(now + idx * 0.12 + 0.25);
      });
    } catch {}
  };

  // Escuchar solicitudes de ingreso en tiempo real y notificar al entrenador/admin
  useEffect(() => {
    if (!currentUser) {
      setJoinRequests([]);
      seenJoinRequestIdsRef.current = null;
      return;
    }
    const unsub = onSnapshot(joinRequestsRef, (snap) => {
      const list = snap.docs
        .map(d => ({ id: d.id, ...d.data() }))
        .sort((a, b) => (b.createdAt?.toMillis?.() || 0) - (a.createdAt?.toMillis?.() || 0));
      setJoinRequests(list);

      const pendingForMe = list.filter(r => r.status === 'pending' && (isSuperAdmin || coachableGymIds.has(r.gymId)));
      if (seenJoinRequestIdsRef.current === null) {
        seenJoinRequestIdsRef.current = new Set(pendingForMe.map(r => r.id));
      } else {
        const newlyArrived = pendingForMe.filter(r => !seenJoinRequestIdsRef.current.has(r.id));
        if (newlyArrived.length > 0) {
          newlyArrived.forEach(r => seenJoinRequestIdsRef.current.add(r.id));
          const latest = newlyArrived[0];
          playRequestAlertChime();
          showNotification(`Nueva solicitud de atleta: ${latest.displayName || latest.email} quiere unirse a ${latest.gymName || 'tu sede'}.`);
          if (typeof window !== 'undefined' && 'Notification' in window && window.Notification.permission === 'granted') {
            try {
              new window.Notification('Nueva solicitud en Máxima Potencia', {
                body: `${latest.displayName || latest.email} solicitó unirse a ${latest.gymName || 'tu gimnasio'}.`,
                icon: '/favicon.png'
              });
            } catch {}
          }
        }
      }
    }, (err) => console.warn('Aviso al escuchar solicitudes de ingreso:', err));
    return () => unsub();
  }, [currentUser, isSuperAdmin, registeredGyms.length, currentUserProfile?.role, JSON.stringify(Object.keys(currentUserProfile?.gymMemberships || {}))]);

  // Si llegó un link ?invite=CODE y el usuario ya está autenticado (y no en onboarding), abrir modal de ingreso
  useEffect(() => {
    if (currentUser && pendingInviteCode && !needsOnboarding) {
      setIsJoinModalOpen(true);
    }
  }, [currentUser, pendingInviteCode, needsOnboarding]);

  const clearPendingInvite = () => {
    setPendingInviteCode('');
    setPendingInviteGroup('');
    try {
      localStorage.removeItem('mp_pending_invite_code');
      localStorage.removeItem('mp_pending_invite_group');
      if (typeof window !== 'undefined' && window.location.search.includes('invite=')) {
        const url = new URL(window.location.href);
        url.searchParams.delete('invite');
        url.searchParams.delete('pin');
        url.searchParams.delete('group');
        window.history.replaceState({}, '', url.pathname + url.search + url.hash);
      }
    } catch {}
  };

  const buildRandomInviteCode = (gymName = 'GYM') => {
    const cleanPrefix = String(gymName || 'GYM')
      .normalize('NFD').replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-zA-Z0-9]/g, '')
      .toUpperCase()
      .slice(0, 3) || 'GYM';
    const alphabet = '23456789ABCDEFGHJKLMNPQRSTUVWXYZ';
    let suffix = '';
    for (let i = 0; i < 4; i++) {
      suffix += alphabet[Math.floor(Math.random() * alphabet.length)];
    }
    return `${cleanPrefix}-${suffix}`;
  };

  const ensureGymInviteCode = async (targetGymId = activeGymId) => {
    if (!targetGymId || targetGymId.startsWith('personal_')) return null;
    const gymObj = registeredGyms.find(g => g.id === targetGymId);
    if (gymObj?.inviteCode) return gymObj.inviteCode;
    const gymName = gymObj?.name || (targetGymId === DEFAULT_GYM_ID ? 'Gimnasio Principal' : targetGymId);
    const code = buildRandomInviteCode(gymName);
    try {
      await setDoc(doc(registeredGymsRef, targetGymId), {
        id: targetGymId,
        name: gymName,
        inviteCode: code,
        inviteEnabled: true,
        updatedAt: serverTimestamp()
      }, { merge: true });
      return code;
    } catch (e) {
      console.error(e);
      showNotification('Error al generar PIN de invitación: ' + e.message, true);
      return null;
    }
  };

  const regenerateGymInviteCode = async (targetGymId = activeGymId) => {
    if (!targetGymId || targetGymId.startsWith('personal_')) return null;
    const gymObj = registeredGyms.find(g => g.id === targetGymId);
    const gymName = gymObj?.name || (targetGymId === DEFAULT_GYM_ID ? 'Gimnasio Principal' : targetGymId);
    const code = buildRandomInviteCode(gymName);
    try {
      await setDoc(doc(registeredGymsRef, targetGymId), {
        inviteCode: code,
        inviteEnabled: true,
        updatedAt: serverTimestamp()
      }, { merge: true });
      showNotification(`Nuevo PIN generado para ${gymName}: ${code}`);
      logAdminAction('Invitación', `Regeneró PIN de acceso para ${gymName} (${code})`);
      return code;
    } catch (e) {
      console.error(e);
      showNotification('Error al regenerar PIN: ' + e.message, true);
      return null;
    }
  };

  const updateGymInviteSettings = async (targetGymId = activeGymId, { notificationEmail, notificationWhatsapp, inviteEnabled } = {}) => {
    if (!targetGymId || targetGymId.startsWith('personal_')) return false;
    try {
      await setDoc(doc(registeredGymsRef, targetGymId), {
        ...(notificationEmail !== undefined ? { notificationEmail: String(notificationEmail).trim() } : {}),
        ...(notificationWhatsapp !== undefined ? { notificationWhatsapp: String(notificationWhatsapp).trim() } : {}),
        ...(inviteEnabled !== undefined ? { inviteEnabled: Boolean(inviteEnabled) } : {}),
        updatedAt: serverTimestamp()
      }, { merge: true });
      showNotification('Configuración de invitaciones y alertas guardada.');
      return true;
    } catch (e) {
      console.error(e);
      showNotification('Error al guardar configuración de invitación: ' + e.message, true);
      return false;
    }
  };

  const activateFreeSoloMode = async () => {
    if (!currentUser) return false;
    try {
      const soloGymId = `personal_${currentUser.uid}`;
      const soloRefs = getGymRefs(soloGymId);
      const existingAths = await getDocs(soloRefs.athletesRef).catch(() => null);
      let myAthId = '';
      if (existingAths && !existingAths.empty) {
        myAthId = existingAths.docs[0].id;
      } else {
        const created = await addDoc(soloRefs.athletesRef, {
          uid: currentUser.uid,
          email: (currentUser.email || '').toLowerCase().trim(),
          name: currentUserProfile?.displayName || currentUser.displayName || (currentUser.email || '').split('@')[0] || 'Mi Perfil',
          sex: 'M',
          color: currentUserProfile?.color || '#3b82f6',
          avatarType: currentUser.photoURL ? 'photo' : 'initials',
          avatarUrl: currentUser.photoURL || '',
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp()
        });
        myAthId = created.id;
      }

      await setDoc(doc(registeredUsersRef, currentUser.uid), {
        assignedGymId: soloGymId,
        assignedGymName: 'Mi Espacio Personal (Plan Free)',
        accountTier: 'free_solo',
        onboardingCompleted: true,
        role: currentUserProfile?.role === 'pending' || !currentUserProfile?.role ? 'athlete' : currentUserProfile.role,
        linkedAthleteId: myAthId,
        updatedAt: serverTimestamp()
      }, { merge: true });

      setActiveGymId(soloGymId);
      setActiveGymIdState(soloGymId);
      clearPendingInvite();
      showNotification('Espacio Personal (Plan Free) activado. Puedes ingresar un PIN de gimnasio cuando quieras.');
      return true;
    } catch (e) {
      console.error(e);
      showNotification('Error al activar Plan Free: ' + e.message, true);
      return false;
    }
  };

  const submitJoinRequestByPin = async ({ code, groupId = '', note = '' }) => {
    if (!currentUser) {
      setIsAuthModalOpen(true);
      return { ok: false, error: 'Debes iniciar sesión primero.' };
    }
    const cleanCode = String(code || '').trim().toUpperCase().replace(/\s+/g, '');
    if (!cleanCode) return { ok: false, error: 'Ingresa un PIN válido.' };

    try {
      // Buscar gimnasio en memoria o directamente en Firestore por si aún no sincronizó
      let targetGym = registeredGyms.find(g => (g.inviteCode || '').trim().toUpperCase() === cleanCode);
      if (!targetGym) {
        const snap = await getDocs(registeredGymsRef);
        const allGyms = snap.docs.map(d => ({ id: d.id, ...d.data() }));
        targetGym = allGyms.find(g => (g.inviteCode || '').trim().toUpperCase() === cleanCode);
      }

      if (!targetGym) {
        return { ok: false, error: 'No encontramos ningún gimnasio con ese PIN. Verifica el código con tu entrenador.' };
      }
      if (targetGym.inviteEnabled === false) {
        return { ok: false, error: `Las invitaciones para ${targetGym.name} están pausadas temporalmente.` };
      }

      // Verificar si ya pertenece a ese gimnasio
      const existingMems = currentUserProfile?.gymMemberships || {};
      if (existingMems[targetGym.id] || currentUserProfile?.assignedGymId === targetGym.id) {
        clearPendingInvite();
        return { ok: false, error: `Ya formas parte de ${targetGym.name}.` };
      }

      // Verificar si ya tiene solicitud pendiente para esa sede
      const alreadyPending = joinRequests.find(
        r => r.uid === currentUser.uid && r.gymId === targetGym.id && r.status === 'pending'
      );
      if (alreadyPending) {
        clearPendingInvite();
        return { ok: true, alreadyPending: true, gym: targetGym, request: alreadyPending };
      }

      const payload = {
        uid: currentUser.uid,
        email: (currentUser.email || '').toLowerCase().trim(),
        displayName: currentUserProfile?.displayName || currentUser.displayName || (currentUser.email || '').split('@')[0] || 'Atleta',
        photoURL: currentUserProfile?.photoURL || currentUser.photoURL || '',
        gymId: targetGym.id,
        gymName: targetGym.name || targetGym.id,
        inviteCode: cleanCode,
        groupId: groupId || pendingInviteGroup || '',
        note: String(note || '').trim(),
        status: 'pending',
        createdAt: serverTimestamp(),
        resolvedAt: null,
        resolvedBy: ''
      };

      const createdRef = await addDoc(joinRequestsRef, payload);
      clearPendingInvite();

      // Si era usuario nuevo sin onboarding, dejarlo operando en su espacio Free mientras el entrenador aprueba
      if (!hasClubMembership && currentUserProfile?.onboardingCompleted === false) {
        await activateFreeSoloMode();
      }

      showNotification(`Solicitud enviada a ${targetGym.name}. Quedarás activo en cuanto el entrenador la apruebe.`);
      return { ok: true, gym: targetGym, request: { id: createdRef.id, ...payload } };
    } catch (e) {
      console.error(e);
      return { ok: false, error: 'Error al enviar la solicitud: ' + e.message };
    }
  };

  const approveJoinRequest = async (reqObj, { groupId = '' } = {}) => {
    if (!reqObj || !reqObj.id) return false;
    try {
      const targetGymId = reqObj.gymId;
      const targetGymName = reqObj.gymName || registeredGyms.find(g => g.id === targetGymId)?.name || targetGymId;
      const targetGymRefs = getGymRefs(targetGymId);
      const normEmail = (reqObj.email || '').toLowerCase().trim();
      const assignedGroup = groupId || reqObj.groupId || '';

      // 1. Leer perfil global del usuario para heredar foto, avatar y apodo por defecto
      const userRef = doc(registeredUsersRef, reqObj.uid);
      const userSnap = await getDoc(userRef);
      const prevUser = userSnap.exists() ? (userSnap.data() || {}) : {};
      let sourceBio = {};
      const existingMems = prevUser.gymMemberships && typeof prevUser.gymMemberships === 'object' ? prevUser.gymMemberships : {};
      for (const [prevGId, prevMem] of Object.entries(existingMems)) {
        if (prevMem?.linkedAthleteId) {
          try {
            const prevAthSnap = await getDoc(doc(getGymRefs(prevGId).athletesRef, prevMem.linkedAthleteId));
            if (prevAthSnap.exists()) {
              const bd = prevAthSnap.data() || {};
              const athAv = bd.avatarUrl || bd.photoUrl || bd.photoURL || '';
              sourceBio = {
                sex: sourceBio.sex || bd.sex || '',
                weight: sourceBio.weight || bd.weight || '',
                height: sourceBio.height || bd.height || '',
                dob: sourceBio.dob || bd.dob || '',
                position: sourceBio.position || bd.position || '',
                nickname: sourceBio.nickname || bd.nickname || '',
                avatarUrl: sourceBio.avatarUrl || athAv,
                avatarType: sourceBio.avatarUrl ? sourceBio.avatarType : (athAv ? (bd.avatarType || 'photo') : (sourceBio.avatarType || bd.avatarType || '')),
                avatarPreset: sourceBio.avatarPreset || bd.avatarPreset || '',
                color: sourceBio.color || bd.color || '',
                clinicalStatus: sourceBio.clinicalStatus || (bd.clinicalStatus && bd.clinicalStatus !== 'active' ? bd.clinicalStatus : ''),
                restrictedExercises: Array.from(new Set([...(sourceBio.restrictedExercises || []), ...(Array.isArray(bd.restrictedExercises) ? bd.restrictedExercises : [])])),
                injuries: (sourceBio.injuries && sourceBio.injuries.length > 0) ? sourceBio.injuries : (Array.isArray(bd.injuries) ? bd.injuries : [])
              };
            }
          } catch (_) {}
        }
      }
      const defaultAvatarUrl = sourceBio.avatarUrl || prevUser.avatarUrl || prevUser.photoURL || reqObj.photoURL || '';
      const defaultAvatarType = sourceBio.avatarType || prevUser.avatarType || (defaultAvatarUrl ? 'photo' : 'initials');
      const defaultAvatarPreset = sourceBio.avatarPreset || prevUser.avatarPreset || 'weightlifter';
      const defaultNickname = sourceBio.nickname || prevUser.nickname || '';

      // 2. Buscar o crear ficha de atleta en el gimnasio destino
      const athSnap = await getDocs(targetGymRefs.athletesRef);
      const existingAth = athSnap.docs.find(d => {
        const ad = d.data() || {};
        return (reqObj.uid && ad.uid === reqObj.uid) || (normEmail && (ad.email || '').toLowerCase().trim() === normEmail);
      });

      let athleteId = '';
      let athleteName = reqObj.displayName || normEmail.split('@')[0] || 'Atleta';

      if (existingAth) {
        athleteId = existingAth.id;
        const prevAth = existingAth.data() || {};
        athleteName = prevAth.name || athleteName;
        const nextGroups = assignedGroup
          ? Array.from(new Set([...(Array.isArray(prevAth.groupIds) ? prevAth.groupIds : []), assignedGroup]))
          : (prevAth.groupIds || []);
        const hasOwnPhoto = Boolean(prevAth.avatarUrl || prevAth.photoUrl || prevAth.photoURL);
        await updateDoc(doc(targetGymRefs.athletesRef, athleteId), {
          uid: reqObj.uid,
          email: normEmail || prevAth.email || '',
          ...(!hasOwnPhoto && defaultAvatarUrl ? { avatarUrl: defaultAvatarUrl, photoUrl: defaultAvatarUrl, avatarType: defaultAvatarType } : {}),
          ...(!prevAth.nickname && defaultNickname ? { nickname: defaultNickname } : {}),
          ...(!prevAth.weight && sourceBio.weight ? { weight: sourceBio.weight } : {}),
          ...(!prevAth.height && sourceBio.height ? { height: sourceBio.height } : {}),
          ...(!prevAth.dob && sourceBio.dob ? { dob: sourceBio.dob } : {}),
          ...(!prevAth.clinicalStatus && sourceBio.clinicalStatus ? { clinicalStatus: sourceBio.clinicalStatus } : {}),
          ...((!Array.isArray(prevAth.restrictedExercises) || prevAth.restrictedExercises.length === 0) && sourceBio.restrictedExercises?.length > 0 ? { restrictedExercises: sourceBio.restrictedExercises } : {}),
          ...((!Array.isArray(prevAth.injuries) || prevAth.injuries.length === 0) && sourceBio.injuries?.length > 0 ? { injuries: sourceBio.injuries } : {}),
          ...(assignedGroup ? { groupIds: nextGroups } : {}),
          updatedAt: serverTimestamp()
        });
      } else {
        const createdAth = await addDoc(targetGymRefs.athletesRef, {
          uid: reqObj.uid,
          email: normEmail,
          name: athleteName,
          nickname: defaultNickname,
          sex: sourceBio.sex || prevUser.sex || 'M',
          weight: sourceBio.weight || '',
          height: sourceBio.height || '',
          dob: sourceBio.dob || '',
          position: sourceBio.position || '',
          color: sourceBio.color || prevUser.color || '#ef4444',
          avatarType: defaultAvatarType,
          avatarUrl: defaultAvatarUrl,
          photoUrl: defaultAvatarUrl,
          avatarPreset: defaultAvatarPreset,
          ...(sourceBio.clinicalStatus ? { clinicalStatus: sourceBio.clinicalStatus } : {}),
          ...(sourceBio.restrictedExercises?.length > 0 ? { restrictedExercises: sourceBio.restrictedExercises } : {}),
          ...(sourceBio.injuries?.length > 0 ? { injuries: sourceBio.injuries } : {}),
          ...(assignedGroup ? { groupIds: [assignedGroup] } : { groupIds: [] }),
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp()
        });
        athleteId = createdAth.id;
      }

      // 3. Actualizar registered_users/{uid} con la nueva membresía y desbloquear Plan Pro
      const nextMemberships = {
        ...(prevUser.gymMemberships && typeof prevUser.gymMemberships === 'object' ? prevUser.gymMemberships : {}),
        [targetGymId]: {
          gymId: targetGymId,
          gymName: targetGymName,
          role: 'athlete',
          alsoAthlete: true,
          linkedAthleteId: athleteId,
          linkedAthleteName: athleteName,
          updatedAt: new Date().toISOString()
        }
      };

      const shouldSwitchPrimary = !prevUser.assignedGymId || prevUser.assignedGymId.startsWith('personal_');
      await setDoc(userRef, {
        gymMemberships: nextMemberships,
        accountTier: 'pro',
        onboardingCompleted: true,
        role: !prevUser.role || prevUser.role === 'pending' ? 'athlete' : prevUser.role,
        ...(shouldSwitchPrimary ? { assignedGymId: targetGymId, assignedGymName: targetGymName, linkedGymId: targetGymId } : {}),
        linkedAthleteId: athleteId,
        linkedAthleteName: athleteName,
        updatedAt: serverTimestamp()
      }, { merge: true });

      // 3. Marcar solicitud como aprobada
      await updateDoc(doc(joinRequestsRef, reqObj.id), {
        status: 'approved',
        approvedGroupId: assignedGroup,
        resolvedAt: serverTimestamp(),
        resolvedBy: currentUser?.email || 'coach'
      });

      const linkedCount = Object.values(nextMemberships).filter(m => m && m.linkedAthleteId).length;
      if (linkedCount >= 2) {
        syncAthleteRecordsAcrossGyms(reqObj.uid, true).catch(() => {});
      }

      logAdminAction('Aprobación Atleta', `Aprobó a ${athleteName} (${normEmail}) en ${targetGymName}`);
      showNotification(`${athleteName} fue aprobado y añadido a ${targetGymName}.`);
      return true;
    } catch (e) {
      console.error(e);
      showNotification('Error al aprobar solicitud: ' + e.message, true);
      return false;
    }
  };

  const rejectJoinRequest = async (reqObj, reason = '') => {
    if (!reqObj || !reqObj.id) return false;
    try {
      await updateDoc(doc(joinRequestsRef, reqObj.id), {
        status: 'rejected',
        rejectReason: String(reason || '').trim(),
        resolvedAt: serverTimestamp(),
        resolvedBy: currentUser?.email || 'coach'
      });
      logAdminAction('Solicitud Rechazada', `Rechazó ingreso de ${reqObj.displayName || reqObj.email} en ${reqObj.gymName}`);
      showNotification(`Solicitud de ${reqObj.displayName || reqObj.email} rechazada.`);
      return true;
    } catch (e) {
      console.error(e);
      showNotification('Error al rechazar solicitud: ' + e.message, true);
      return false;
    }
  };

  const requestBrowserNotificationPermission = async () => {
    if (typeof window === 'undefined' || !('Notification' in window)) {
      showNotification('Este navegador no soporta notificaciones del sistema.', true);
      return 'unsupported';
    }
    const perm = await window.Notification.requestPermission();
    if (perm === 'granted') {
      showNotification('Alertas en dispositivo activadas. Te avisaremos apenas un atleta solicite ingreso.');
    }
    return perm;
  };

  // Auto-vincular ficha legacy de Bayron Quezada sin correo cuando inicia sesión el Super Admin
  useEffect(() => {
    if (!isSuperAdmin || !currentUser || coaches.length === 0) return;
    const myEmail = currentUser.email.toLowerCase().trim();
    const legacyBayron = coaches.find(
      c => !c.email && (c.name?.toLowerCase().includes('bayron') || c.role === 'head_coach')
    );
    const alreadyLinked = coaches.some(c => c.email?.toLowerCase().trim() === myEmail);

    if (legacyBayron && !alreadyLinked && activeGymId === DEFAULT_GYM_ID) {
      updateDoc(doc(getGymRefs(activeGymId).coachesRef, legacyBayron.id), {
        uid: currentUser.uid,
        email: myEmail,
        name: currentUser.displayName || legacyBayron.name || 'Bayron Quezada',
        role: 'super_admin',
        title: 'Super Admin & Creador',
        canViewAllAthletes: true,
        updatedAt: serverTimestamp()
      }).catch(() => {});
    }
  }, [isSuperAdmin, currentUser, coaches, activeGymId]);

  // Entrenador Activo y Permisos (Aislado por cuenta autenticada, nunca hereda Bayron Quezada a otros usuarios)
  const matchedCoachByUser = currentUser
    ? coaches.find(c =>
        (c.uid && c.uid === currentUser.uid) ||
        (c.email && currentUser.email && c.email.toLowerCase().trim() === currentUser.email.toLowerCase().trim())
      )
    : null;

  const rawResolvedCoach = isSuperAdmin
    ? (
        matchedCoachByUser ||
        coaches.find(c => c.id === currentCoachId) ||
        coaches.find(c => c.name?.toLowerCase().includes('bayron') || (c.email && c.email.toLowerCase() === 'bayron.quezada@gmail.com')) || {
          id: 'super-admin',
          uid: currentUser?.uid,
          email: currentUser?.email,
          name: currentUser?.displayName || 'Bayron Quezada',
          role: 'super_admin',
          title: 'Super Admin & Creador',
          color: '#ef4444',
          assignedGroupIds: [],
          canViewAllAthletes: true
        }
      )
    : currentUser
      ? (
          matchedCoachByUser || {
            id: `user-${currentUser.uid}`,
            uid: currentUser.uid,
            email: currentUser.email,
            name: currentUserProfile?.displayName || currentUser.displayName || currentUser.email?.split('@')[0] || 'Usuario',
            role: effectiveProfileRole,
            title: effectiveProfileRole === 'head_coach'
              ? 'Head Coach'
              : effectiveProfileRole === 'coach'
                ? 'Entrenador de Cuadrilla'
                : effectiveProfileRole === 'assistant'
                  ? 'Asistente Técnico'
                  : effectiveProfileRole === 'athlete'
                    ? 'Atleta del Club'
                    : 'Usuario Registrado (Sin rol asignado)',
            color: '#3b82f6',
            assignedGroupIds: [],
            canViewAllAthletes: effectiveProfileRole === 'head_coach',
            status: currentUserProfile?.status || 'active'
          }
        )
      : isGuestMode
        ? {
            id: 'guest-hc',
            name: 'Modo Invitado',
            role: 'guest',
            title: 'Entrenamiento Local',
            color: '#f59e0b',
            assignedGroupIds: [],
            canViewAllAthletes: true
          }
        : {
            id: 'viewer-readonly',
            name: 'Visitante',
            role: 'viewer',
            title: 'Solo Lectura',
            color: '#64748b',
            assignedGroupIds: [],
            canViewAllAthletes: false
          };

  const currentCoach = currentUser && currentUserProfile
    ? {
        ...rawResolvedCoach,
        name: currentUserProfile.displayName || rawResolvedCoach.name,
        nickname: currentUserProfile.nickname || rawResolvedCoach.nickname || '',
        title: currentUserProfile.title || rawResolvedCoach.title,
        color: currentUserProfile.color || rawResolvedCoach.color,
        avatarType: currentUserProfile.avatarType || rawResolvedCoach.avatarType || (currentUserProfile.avatarUrl || currentUserProfile.photoURL ? 'photo' : 'initials'),
        avatarUrl: currentUserProfile.avatarUrl || rawResolvedCoach.avatarUrl || '',
        avatarPreset: currentUserProfile.avatarPreset || rawResolvedCoach.avatarPreset || '',
        photoURL: currentUserProfile.photoURL || rawResolvedCoach.photoURL || currentUser.photoURL || '',
        specialty: currentUserProfile.specialty || rawResolvedCoach.specialty || '',
        certification: currentUserProfile.certification || rawResolvedCoach.certification || '',
        bio: currentUserProfile.bio || rawResolvedCoach.bio || '',
        location: currentUserProfile.location || '',
        instagram: currentUserProfile.instagram || ''
      }
    : rawResolvedCoach;

  // Atleta unificado correspondiente al usuario autenticado (por uid, linkedAthleteId del gym activo o correo opcional)
  const linkedAthlete = currentUser
    ? athletes.find(a =>
        (a.uid && a.uid === currentUser.uid) ||
        (effectiveLinkedAthleteId && a.id === effectiveLinkedAthleteId) ||
        (a.email && currentUser.email && a.email.toLowerCase().trim() === currentUser.email.toLowerCase().trim())
      ) || null
    : null;

  // Auto-unificación en segundo plano: cuando un atleta ya registrado inicia sesión como usuario,
  // vincula uid/email/avatar faltantes entre `athletes` y `registered_users` (soportando múltiples gimnasios)
  useEffect(() => {
    if (!currentUser || !linkedAthlete || !activeGymId) return;
    const userEmail = (currentUser.email || '').toLowerCase().trim();
    const userPhoto = currentUserProfile?.avatarUrl || currentUserProfile?.photoURL || currentUser.photoURL || '';
    const userNick = currentUserProfile?.nickname || '';

    const athPatch = {};
    if (!linkedAthlete.uid) athPatch.uid = currentUser.uid;
    if (!linkedAthlete.email && userEmail) athPatch.email = userEmail;
    if (!linkedAthlete.photoUrl && userPhoto) {
      athPatch.photoUrl = userPhoto;
      athPatch.avatarType = currentUserProfile?.avatarType || 'photo';
    }
    if (!linkedAthlete.nickname && userNick) athPatch.nickname = userNick;

    if (Object.keys(athPatch).length > 0) {
      updateDoc(doc(getGymRefs(activeGymId).athletesRef, linkedAthlete.id), {
        ...athPatch,
        updatedAt: serverTimestamp()
      }).catch(() => {});
    }

    const curGymMem = currentUserProfile?.gymMemberships?.[activeGymId];
    if (
      currentUserProfile &&
      curGymMem?.linkedAthleteId !== linkedAthlete.id
    ) {
      const activeGymLabel =
        registeredGyms.find(g => g.id === activeGymId)?.name ||
        (activeGymId === DEFAULT_GYM_ID ? 'Gimnasio Principal (Máxima Potencia)' : activeGymId);
      setDoc(doc(registeredUsersRef, currentUser.uid), {
        gymMemberships: {
          [activeGymId]: {
            role: curGymMem?.role || currentUserProfile?.role || 'athlete',
            gymName: activeGymLabel,
            linkedAthleteId: linkedAthlete.id,
            linkedAthleteName: linkedAthlete.name || ''
          }
        },
        updatedAt: serverTimestamp()
      }, { merge: true }).catch(() => {});
    }
  }, [currentUser, currentUserProfile, linkedAthlete, activeGymId, registeredGyms]);

  const isHeadCoach = isSuperAdmin || (currentCoach?.role === 'head_coach' && currentCoach?.status !== 'suspended');
  const canEditExercises = Boolean(
    isSuperAdmin || (
      currentUser &&
      currentUserProfile?.status !== 'suspended' &&
      matchedCoachByUser?.status !== 'suspended' &&
      ['super_admin', 'head_coach', 'coach'].includes(currentUserProfile?.role || matchedCoachByUser?.role || currentCoach?.role)
    )
  );

  // Atleta autenticado perteneciente a la sede activa: puede ver en modo solo lectura todos los atletas, grupos, Dashboard y Ranking 8D del gimnasio
  const isGymAthleteViewer = Boolean(
    currentUser &&
    currentUserProfile?.status !== 'suspended' &&
    !isHeadCoach &&
    !currentCoach?.canViewAllAthletes &&
    (currentCoach?.assignedGroupIds || []).length === 0 &&
    (
      currentCoach?.role === 'athlete' ||
      currentUserProfile?.role === 'athlete' ||
      Boolean(linkedAthlete)
    )
  );

  // Verifica si el entrenador activo (o atleta de la sede) tiene acceso de visualización a un grupo
  const hasAccessToGroup = (groupId) => {
    if (isHeadCoach || isGymAthleteViewer || (!currentUser && isGuestMode)) return true;
    return currentCoach?.assignedGroupIds?.includes(groupId) || false;
  };

  // Verifica si el entrenador activo (o atleta de la sede) tiene acceso de visualización al atleta
  const hasAccessToAthlete = (athlete) => {
    if (!athlete) return false;
    if (isHeadCoach || currentCoach?.canViewAllAthletes || isGymAthleteViewer || (!currentUser && isGuestMode)) return true;

    // Si es un atleta autenticado, siempre tiene acceso a su propia ficha unificada
    if (currentUser) {
      const userEmail = (currentUser.email || '').toLowerCase().trim();
      const isSelf =
        (linkedAthlete && athlete.id === linkedAthlete.id) ||
        (athlete.uid && athlete.uid === currentUser.uid) ||
        (athlete.email && userEmail && athlete.email.toLowerCase().trim() === userEmail);
      if (isSelf) return true;
    }

    const assigned = currentCoach?.assignedGroupIds || [];
    if (assigned.length === 0) return false;

    const athleteGroupIds = athlete.groupIds || [];
    const inAthleteGroups = athleteGroupIds.some(gId => assigned.includes(gId));
    if (inAthleteGroups) return true;

    const inGroupMembers = groups
      .filter(g => assigned.includes(g.id))
      .some(g => g.athleteIds?.includes(athlete.id));
    return inGroupMembers;
  };

  // Cambiar entrenador activo
  const switchCoach = (coachId) => {
    setCurrentCoachId(coachId);
    try {
      localStorage.setItem('mp_active_coach_id', coachId);
    } catch (e) {}
    const target = coaches.find(c => c.id === coachId);
    showNotification(`Sesión cambiada a: ${target?.name || 'Entrenador'}`);
  };

  // Verificar PIN de un entrenador (soporta hash SHA-256 y legado)
  const verifyCoachPin = async (coachId, enteredPin) => {
    const target = coaches.find(c => c.id === coachId);
    if (!target) return false;
    if (!target.pin || target.pin === '') return true;
    if (String(target.pin).startsWith('sha256:')) {
      const hashed = await hashCoachPin(enteredPin);
      return target.pin === hashed;
    }
    return target.pin === enteredPin;
  };

  // Operaciones de Entrenadores
  const addCoach = async (data) => {
    try {
      const safePin = data.pin ? await hashCoachPin(data.pin) : '';
      const docRef = await addDoc(coachesRef, {
        name: data.name,
        role: data.role || 'coach',
        title: data.title || (data.role === 'head_coach' ? 'Head Coach' : 'Entrenador de Cuadrilla'),
        pin: safePin,
        color: data.color || '#3b82f6',
        photoUrl: data.photoUrl || '',
        assignedGroupIds: data.assignedGroupIds || [],
        canViewAllAthletes: data.canViewAllAthletes ?? false,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp()
      });
      showNotification(`Entrenador "${data.name}" añadido al equipo.`);
      return docRef.id;
    } catch (e) {
      console.error(e);
      showNotification('Error al registrar entrenador: ' + e.message, true);
      return false;
    }
  };

  const updateCoach = async (id, data) => {
    try {
      const ref = doc(coachesRef, id);
      const safeData = { ...data };
      if (safeData.pin !== undefined) {
        safeData.pin = safeData.pin ? await hashCoachPin(safeData.pin) : '';
      }
      await updateDoc(ref, {
        ...safeData,
        updatedAt: serverTimestamp()
      });
      showNotification(`Perfil de "${data.name || 'Entrenador'}" actualizado.`);
      return true;
    } catch (e) {
      console.error(e);
      showNotification('Error al actualizar entrenador: ' + e.message, true);
      return false;
    }
  };

  const deleteCoach = async (id) => {
    try {
      const target = coaches.find(c => c.id === id);
      if (target?.name?.toLowerCase().includes('bayron') || target?.email?.toLowerCase().includes('bayron.quezada')) {
        showNotification('El Super Admin principal no puede ser eliminado.', true);
        return false;
      }
      if (target?.role === 'head_coach' && coaches.filter(c => c.role === 'head_coach').length <= 1) {
        showNotification('No puedes eliminar al único Head Coach del gimnasio.', true);
        return false;
      }
      await deleteDoc(doc(coachesRef, id));
      if (currentCoachId === id) {
        const remaining = coaches.filter(c => c.id !== id);
        const nextId = remaining[0]?.id || '';
        setCurrentCoachId(nextId);
        try { localStorage.setItem('mp_active_coach_id', nextId); } catch (e) {}
      }
      showNotification('Entrenador eliminado del equipo.');
      return true;
    } catch (e) {
      console.error(e);
      showNotification('Error al eliminar entrenador: ' + e.message, true);
      return false;
    }
  };

  // Publicar o actualizar la versión oficial en Firestore (Solo Head Coach)
  const publishAppUpdate = async ({ latestVersion, releaseNotes, downloadUrl, mandatory = false }) => {
    try {
      await setDoc(appUpdateDocRef, {
        latestVersion: latestVersion.trim(),
        releaseDate: new Date().toISOString().split('T')[0],
        releaseNotes: releaseNotes.trim(),
        downloadUrl: (downloadUrl && downloadUrl.trim()) || DEFAULT_APK_URL,
        mandatory: Boolean(mandatory),
        updatedAt: serverTimestamp()
      }, { merge: true });
      showNotification(`¡Actualización v${latestVersion} guardada y notificada a todos los dispositivos!`);
      return true;
    } catch (e) {
      console.error("Error publicando actualización:", e);
      showNotification('Error al publicar actualización: ' + e.message, true);
      return false;
    }
  };

  // Publicar o actualizar el comunicado global en Firestore (Solo Super Admin)
  const updateAnnouncement = async (announcementData) => {
    try {
      await setDoc(appUpdateDocRef, {
        announcement: announcementData,
        updatedAt: serverTimestamp()
      }, { merge: true });
      showNotification('Comunicado global actualizado para todos los usuarios.');
      return true;
    } catch (err) {
      console.error('Error al actualizar comunicado:', err);
      showNotification('Error al guardar comunicado: ' + err.message, true);
      return false;
    }
  };

  // Asignar rol y gimnasio a cualquier usuario registrado (Solo Super Admin)
  const assignUserRoleAndGym = async ({
    uid,
    email,
    displayName,
    gymId,
    gymName,
    oldGymId,
    role,
    title,
    pin,
    color,
    assignedGroupIds = [],
    canViewAllAthletes = false,
    status = 'active',
    linkedAthleteId = '',
    autoCreateAthlete = false
  }) => {
    try {
      const targetGymId = (gymId || DEFAULT_GYM_ID).trim();
      const targetEmail = (email || '').toLowerCase().trim();
      const targetName = (displayName || targetEmail.split('@')[0] || 'Usuario').trim();
      const targetGymRefs = getGymRefs(targetGymId);

      // 1. Asegurar que el gimnasio destino exista en registered_gyms
      if (targetGymId) {
        await setDoc(doc(registeredGymsRef, targetGymId), {
          id: targetGymId,
          name: gymName?.trim() || (targetGymId === DEFAULT_GYM_ID ? 'Gimnasio Principal (Máxima Potencia)' : targetGymId),
          updatedAt: serverTimestamp()
        }, { merge: true });
      }

      // 2. Si es rol 'athlete' o tiene linkedAthleteId, resolver/unificar ficha en `athletes`
      let resolvedAthleteId = linkedAthleteId || '';
      let resolvedAthleteName = '';
      if (role === 'athlete' || resolvedAthleteId) {
        const athSnap = await getDocs(targetGymRefs.athletesRef);
        const existingAthDoc =
          (resolvedAthleteId ? athSnap.docs.find(d => d.id === resolvedAthleteId) : null) ||
          athSnap.docs.find(d => {
            const data = d.data();
            return (uid && data.uid === uid) || (targetEmail && data.email?.toLowerCase().trim() === targetEmail);
          });

        if (existingAthDoc) {
          resolvedAthleteId = existingAthDoc.id;
          const prevData = existingAthDoc.data() || {};
          resolvedAthleteName = prevData.name || targetName;
          await updateDoc(doc(targetGymRefs.athletesRef, existingAthDoc.id), {
            uid: uid || prevData.uid || '',
            email: targetEmail || prevData.email || '',
            updatedAt: serverTimestamp()
          });
        } else if (role === 'athlete' && autoCreateAthlete) {
          const regUserObj = registeredUsers.find(u => (uid && (u.uid === uid || u.id === uid)) || (targetEmail && (u.email || '').toLowerCase().trim() === targetEmail));
          const inheritedAvatarUrl = regUserObj?.avatarUrl || regUserObj?.photoURL || '';
          const inheritedAvatarType = regUserObj?.avatarType || (inheritedAvatarUrl ? 'photo' : 'initials');
          const newAthRef = await addDoc(targetGymRefs.athletesRef, {
            uid: uid || '',
            email: targetEmail,
            name: targetName,
            nickname: regUserObj?.nickname || '',
            sex: regUserObj?.sex || 'M',
            color: color || regUserObj?.color || '#ef4444',
            avatarType: inheritedAvatarType,
            avatarUrl: inheritedAvatarUrl,
            groupIds: assignedGroupIds || [],
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp()
          });
          resolvedAthleteId = newAthRef.id;
          resolvedAthleteName = targetName;
        }
      }

      // 3. Actualizar registro global del usuario manteniendo sus demás membresías (multi-gimnasio)
      const resolvedGymName = gymName?.trim() || (targetGymId === DEFAULT_GYM_ID ? 'Gimnasio Principal (Máxima Potencia)' : targetGymId);
      if (uid) {
        await setDoc(doc(registeredUsersRef, uid), {
          uid,
          email: targetEmail,
          displayName: targetName,
          role,
          assignedGymId: targetGymId,
          assignedGymName: resolvedGymName,
          title: title || (role === 'athlete' ? 'Atleta del Club' : ''),
          status,
          ...(resolvedAthleteId ? {
            linkedAthleteId: resolvedAthleteId,
            linkedAthleteName: resolvedAthleteName || targetName,
            linkedGymId: targetGymId
          } : {}),
          gymMemberships: {
            [targetGymId]: {
              role,
              gymName: resolvedGymName,
              linkedAthleteId: resolvedAthleteId || '',
              linkedAthleteName: resolvedAthleteName || (role === 'athlete' ? targetName : '')
            }
          },
          updatedAt: serverTimestamp()
        }, { merge: true });
      }

      // 4. Sincronizar en la colección coaches del gimnasio destino (solo si es rol de staff)
      const targetCoachesRef = targetGymRefs.coachesRef;
      const snap = await getDocs(targetCoachesRef);
      const existingDoc = snap.docs.find(d => {
        const data = d.data();
        return (uid && data.uid === uid) || (targetEmail && data.email?.toLowerCase().trim() === targetEmail);
      });

      if (role === 'athlete') {
        if (existingDoc) {
          await deleteDoc(doc(targetCoachesRef, existingDoc.id));
        }
      } else {
        const coachPayload = {
          uid: uid || existingDoc?.data()?.uid || '',
          name: targetName,
          email: targetEmail,
          role: role || 'coach',
          title: title?.trim() || (
            role === 'super_admin' ? 'Super Admin' :
            role === 'head_coach' ? 'Head Coach' :
            role === 'assistant' ? 'Asistente Técnico' :
            role === 'pending' ? 'Pendiente de Asignación' : 'Entrenador de Cuadrilla'
          ),
          pin: pin || '',
          color: color || '#3b82f6',
          assignedGroupIds: (role === 'head_coach' || role === 'super_admin') ? [] : assignedGroupIds,
          canViewAllAthletes: (role === 'head_coach' || role === 'super_admin') ? true : Boolean(canViewAllAthletes),
          status: status || 'active',
          updatedAt: serverTimestamp()
        };

        if (existingDoc) {
          await updateDoc(doc(targetCoachesRef, existingDoc.id), coachPayload);
        } else if (role !== 'pending') {
          await addDoc(targetCoachesRef, {
            ...coachPayload,
            createdAt: serverTimestamp()
          });
        }
      }

      showNotification(`Membresía "${role}" guardada para ${targetName} en ${resolvedGymName}.`);
      return true;
    } catch (e) {
      console.error('Error al asignar rol y gimnasio:', e);
      showNotification('Error al asignar rol: ' + e.message, true);
      return false;
    }
  };

  // Quitar una membresía específica de gimnasio a un usuario (Solo Super Admin)
  const removeUserGymMembership = async ({ uid, email, gymId }) => {
    try {
      if (!gymId) return false;
      const targetEmail = (email || '').toLowerCase().trim();

      if (uid) {
        const userRef = doc(registeredUsersRef, uid);
        const snap = await getDoc(userRef);
        if (snap.exists()) {
          const data = snap.data() || {};
          const nextMems = { ...(data.gymMemberships || {}) };
          delete nextMems[gymId];
          const remainingIds = Object.keys(nextMems);
          const nextPrimaryId = data.assignedGymId === gymId ? (remainingIds[0] || DEFAULT_GYM_ID) : data.assignedGymId;
          const nextPrimaryName = nextMems[nextPrimaryId]?.gymName || (nextPrimaryId === DEFAULT_GYM_ID ? 'Gimnasio Principal (Máxima Potencia)' : nextPrimaryId);
          await updateDoc(userRef, {
            gymMemberships: nextMems,
            assignedGymId: nextPrimaryId,
            assignedGymName: nextPrimaryName,
            updatedAt: serverTimestamp()
          });
        }
      }

      const oldCoachesRef = getGymRefs(gymId).coachesRef;
      const oldSnap = await getDocs(oldCoachesRef);
      const oldDoc = oldSnap.docs.find(d => {
        const data = d.data();
        return (uid && data.uid === uid) || (targetEmail && data.email?.toLowerCase().trim() === targetEmail);
      });
      if (oldDoc) {
        await deleteDoc(doc(oldCoachesRef, oldDoc.id));
      }

      showNotification('Membresía del gimnasio removida correctamente.');
      return true;
    } catch (e) {
      console.error('Error removiendo membresía:', e);
      showNotification('Error al quitar sede: ' + e.message, true);
      return false;
    }
  };

  // ==================== SINCRONIZACIÓN MULTI-SEDE DE PRs & GESTIÓN RRHH ====================
  const resolveUserAthleteLinks = async (uid) => {
    if (!uid) return [];
    let userDocData = registeredUsers.find(u => (u.uid || u.id) === uid);
    if (!userDocData) {
      try {
        const snap = await getDoc(doc(registeredUsersRef, uid));
        if (snap.exists()) userDocData = snap.data();
      } catch (_) {}
    }
    if (!userDocData) return [];

    const links = [];
    const seenGyms = new Set();
    const mems = userDocData.gymMemberships || {};
    Object.entries(mems).forEach(([gId, mem]) => {
      if (mem?.linkedAthleteId) {
        links.push({ gymId: gId, linkedAthleteId: mem.linkedAthleteId });
        seenGyms.add(gId);
      }
    });
    if (userDocData.linkedGymId && userDocData.linkedAthleteId && !seenGyms.has(userDocData.linkedGymId)) {
      links.push({ gymId: userDocData.linkedGymId, linkedAthleteId: userDocData.linkedAthleteId });
    }
    return links;
  };

  const mirrorRecordAcrossGyms = async ({ collectionType, athleteUid, originGymId, sharedRecordId, recordData }) => {
    const links = await resolveUserAthleteLinks(athleteUid);
    const otherTargets = links.filter(l => l.gymId !== originGymId && l.linkedAthleteId);
    if (otherTargets.length === 0) return 0;

    let synced = 0;
    for (const target of otherTargets) {
      try {
        const refs = getGymRefs(target.gymId);
        const targetCol = collectionType === 'power' ? refs.powerRecordsRef : refs.rmRecordsRef;
        await setDoc(doc(targetCol, `shared_${sharedRecordId}`), {
          ...recordData,
          userId: target.linkedAthleteId,
          athleteUid,
          sharedRecordId,
          originGymId,
          syncedAt: serverTimestamp(),
          createdAt: serverTimestamp()
        }, { merge: true });
        synced++;
      } catch (e) {
        console.warn(`Error espejando registro en sede ${target.gymId}:`, e);
      }
    }
    return synced;
  };

  const deleteMirroredRecordAcrossGyms = async ({ collectionType, athleteUid, originGymId, sharedRecordId }) => {
    const links = await resolveUserAthleteLinks(athleteUid);
    const otherTargets = links.filter(l => l.gymId !== originGymId);
    for (const target of otherTargets) {
      try {
        const refs = getGymRefs(target.gymId);
        const targetCol = collectionType === 'power' ? refs.powerRecordsRef : refs.rmRecordsRef;
        await deleteDoc(doc(targetCol, `shared_${sharedRecordId}`));
      } catch (_) {}
    }
  };

  // Sincronización histórica completa de PRs (1RM + Potencia) entre todas las sedes de un usuario
  const syncAthleteRecordsAcrossGyms = async (uid, silent = false) => {
    try {
      const links = await resolveUserAthleteLinks(uid);
      if (links.length < 2) {
        if (!silent) showNotification('Este usuario necesita ficha de atleta en al menos 2 sedes para sincronizar PRs.');
        return 0;
      }

      const rmPool = new Map();
      const powerPool = new Map();
      const perGymExistingRM = {};
      const perGymExistingPower = {};

      for (const link of links) {
        const refs = getGymRefs(link.gymId);
        const [rmSnap, pwrSnap] = await Promise.all([
          getDocs(refs.rmRecordsRef),
          getDocs(refs.powerRecordsRef)
        ]);

        const rmSigs = new Set();
        rmSnap.docs.forEach(d => {
          const r = d.data() || {};
          if (r.userId !== link.linkedAthleteId) return;
          const contentSig = buildRMContentSig(r);
          rmSigs.add(contentSig);
          if (r.sharedRecordId) rmSigs.add(r.sharedRecordId);
          // Preferir registro de origen no espejado como fuente canónica
          const isMirroredDoc = String(d.id || '').startsWith('shared_');
          if (!rmPool.has(contentSig) || !isMirroredDoc) {
            rmPool.set(contentSig, {
              sharedRecordId: r.sharedRecordId || `rm_sync_${d.id}`,
              originGymId: r.originGymId || link.gymId,
              data: {
                exercise: r.exercise || '',
                weight: r.weight,
                reps: r.reps || 1,
                rpe: r.rpe ?? null,
                date: normalizeRecordDateISO(r.date) || r.date || '',
                notes: r.notes || ''
              }
            });
          }
        });
        perGymExistingRM[link.gymId] = rmSigs;

        const pwrSigs = new Set();
        pwrSnap.docs.forEach(d => {
          const p = d.data() || {};
          if (p.userId !== link.linkedAthleteId) return;
          const contentSig = buildPowerContentSig(p);
          pwrSigs.add(contentSig);
          if (p.sharedRecordId) pwrSigs.add(p.sharedRecordId);
          const isMirroredDoc = String(d.id || '').startsWith('shared_');
          if (!powerPool.has(contentSig) || !isMirroredDoc) {
            powerPool.set(contentSig, {
              sharedRecordId: p.sharedRecordId || `pwr_sync_${d.id}`,
              originGymId: p.originGymId || link.gymId,
              data: {
                exercise: p.exercise || '',
                category: p.category || 'Balístico Explosivo',
                distance: p.distance ?? null,
                load: p.load ?? null,
                velocity: p.velocity ?? null,
                date: normalizeRecordDateISO(p.date) || p.date || ''
              }
            });
          }
        });
        perGymExistingPower[link.gymId] = pwrSigs;
      }

      let copied = 0;
      for (const link of links) {
        const refs = getGymRefs(link.gymId);
        for (const [contentSig, entry] of rmPool.entries()) {
          if (entry.originGymId === link.gymId) continue;
          if (!perGymExistingRM[link.gymId].has(contentSig) && !perGymExistingRM[link.gymId].has(entry.sharedRecordId)) {
            await setDoc(doc(refs.rmRecordsRef, `shared_${entry.sharedRecordId}`), {
              ...entry.data,
              userId: link.linkedAthleteId,
              athleteUid: uid,
              sharedRecordId: entry.sharedRecordId,
              originGymId: entry.originGymId,
              syncedAt: serverTimestamp(),
              createdAt: serverTimestamp()
            }, { merge: true });
            copied++;
          }
        }
        for (const [contentSig, entry] of powerPool.entries()) {
          if (entry.originGymId === link.gymId) continue;
          if (!perGymExistingPower[link.gymId].has(contentSig) && !perGymExistingPower[link.gymId].has(entry.sharedRecordId)) {
            await setDoc(doc(refs.powerRecordsRef, `shared_${entry.sharedRecordId}`), {
              ...entry.data,
              userId: link.linkedAthleteId,
              athleteUid: uid,
              sharedRecordId: entry.sharedRecordId,
              originGymId: entry.originGymId,
              syncedAt: serverTimestamp(),
              createdAt: serverTimestamp()
            }, { merge: true });
            copied++;
          }
        }
      }

      if (!silent) {
        showNotification(
          copied > 0
            ? `Sincronizados ${copied} registros (1RM / Potencia) entre las ${links.length} sedes del atleta.`
            : `Todos los PRs ya estaban sincronizados entre las ${links.length} sedes.`
        );
      }
      return copied;
    } catch (e) {
      console.error('Error sincronizando PRs entre sedes:', e);
      if (!silent) showNotification('Error sincronizando PRs: ' + e.message, true);
      return 0;
    }
  };

  // Guardar en un solo paso: múltiples gimnasios + rol independiente por sede + ficha RRHH y Mensualidad
  const saveUserMembershipsAndHR = async ({
    uid,
    email,
    displayName,
    memberships = {},
    hrData = {},
    primaryGymId = ''
  }) => {
    try {
      if (!uid) {
        showNotification('Se requiere un usuario registrado con UID para guardar ficha RRHH.', true);
        return false;
      }

      const targetEmail = (email || '').toLowerCase().trim();
      const targetName = (displayName || email?.split('@')[0] || 'Usuario').trim();
      const userRef = doc(registeredUsersRef, uid);
      const userSnap = await getDoc(userRef);
      const prevUserData = userSnap.exists() ? (userSnap.data() || {}) : {};
      const prevMems = prevUserData.gymMemberships || {};

      // Protección: un Admin de Comunidad jamás puede modificar a un Super Admin
      const isTargetSuper = prevUserData.role === 'super_admin' || SUPER_ADMIN_EMAILS.includes(targetEmail);
      if (!isSuperAdmin && isTargetSuper) {
        showNotification('No tienes permisos para modificar una cuenta Super Admin.', true);
        return false;
      }

      // Aislamiento estricto por sede para Admin de Comunidad: solo edita sus sedes permitidas y preserva las demás intactas
      const manageableGymSet = isSuperAdmin
        ? null
        : new Set((allowedGyms || []).map(g => g.id));

      const nextMems = {};
      if (manageableGymSet) {
        Object.entries(prevMems).forEach(([gId, mem]) => {
          if (!manageableGymSet.has(gId)) {
            nextMems[gId] = mem;
          }
        });
      }

      const selectedGymIds = Object.keys(memberships).filter(
        gId => memberships[gId]?.enabled && (!manageableGymSet || manageableGymSet.has(gId))
      );
      let athleteGymCount = Object.values(nextMems).filter(m => m?.linkedAthleteId).length;

      // 0. Recolectar datos biométricos base del usuario si ya tiene ficha de atleta en alguna sede (para copiar al agregar nuevas sedes)
      const normNameStr = (s = '') => String(s).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
      const targetNormName = normNameStr(targetName);
      let sourceBio = {};
      for (const [prevGId, prevMem] of Object.entries(prevMems)) {
        if (prevMem?.linkedAthleteId) {
          try {
            const prevAthSnap = await getDoc(doc(getGymRefs(prevGId).athletesRef, prevMem.linkedAthleteId));
            if (prevAthSnap.exists()) {
              const bd = prevAthSnap.data() || {};
              const athAvUrl = bd.avatarUrl || bd.photoUrl || bd.photoURL || '';
              sourceBio = {
                sex: sourceBio.sex || bd.sex || prevUserData.sex || 'M',
                weight: sourceBio.weight || bd.weight || '',
                height: sourceBio.height || bd.height || '',
                dob: sourceBio.dob || bd.dob || '',
                position: sourceBio.position || bd.position || '',
                nickname: sourceBio.nickname || bd.nickname || prevUserData.nickname || '',
                avatarUrl: sourceBio.avatarUrl || athAvUrl,
                avatarType: sourceBio.avatarUrl ? sourceBio.avatarType : (athAvUrl ? (bd.avatarType || 'photo') : (sourceBio.avatarType || bd.avatarType || '')),
                avatarPreset: sourceBio.avatarPreset || bd.avatarPreset || prevUserData.avatarPreset || '',
                color: sourceBio.color || bd.color || prevUserData.color || '#ef4444',
                clinicalStatus: sourceBio.clinicalStatus || (bd.clinicalStatus && bd.clinicalStatus !== 'active' ? bd.clinicalStatus : ''),
                restrictedExercises: Array.from(new Set([...(sourceBio.restrictedExercises || []), ...(Array.isArray(bd.restrictedExercises) ? bd.restrictedExercises : [])])),
                injuries: (sourceBio.injuries && sourceBio.injuries.length > 0) ? sourceBio.injuries : (Array.isArray(bd.injuries) ? bd.injuries : [])
              };
            }
          } catch (_) {}
        }
      }

      // 1. Procesar cada sede activa: asegurar ficha de atleta (si rol athlete o alsoAthlete) y/o staff en coaches
      for (const gId of selectedGymIds) {
        const cfg = memberships[gId];
        const gymRole = cfg.role || 'athlete';
        const resolvedGymName =
          cfg.gymName ||
          registeredGyms.find(g => g.id === gId)?.name ||
          (gId === DEFAULT_GYM_ID ? 'Gimnasio Principal (Máxima Potencia)' : gId);
        const refs = getGymRefs(gId);

        let resolvedAthleteId = cfg.linkedAthleteId || prevMems[gId]?.linkedAthleteId || '';
        let resolvedAthleteName = cfg.linkedAthleteName || prevMems[gId]?.linkedAthleteName || '';
        const wantsAthleteProfile = Boolean(gymRole === 'athlete' || cfg.alsoAthlete);

        const athSnap = await getDocs(refs.athletesRef);
        const matchingAthDocs = athSnap.docs.filter(d => {
          const dData = d.data() || {};
          if (resolvedAthleteId && d.id === resolvedAthleteId) return true;
          if (uid && dData.uid === uid) return true;
          if (targetEmail && dData.email?.toLowerCase().trim() === targetEmail) return true;
          if (!dData.uid && targetNormName && normNameStr(dData.name) === targetNormName) return true;
          return false;
        });
        const existingAthDoc = matchingAthDocs[0] || null;

        if (wantsAthleteProfile) {
          const fallbackAvatarUrl = sourceBio?.avatarUrl || prevUserData.avatarUrl || prevUserData.photoURL || '';
          const fallbackAvatarType = sourceBio?.avatarType || prevUserData.avatarType || (fallbackAvatarUrl ? 'photo' : 'initials');
          const fallbackAvatarPreset = sourceBio?.avatarPreset || prevUserData.avatarPreset || 'weightlifter';
          const fallbackNickname = sourceBio?.nickname || prevUserData.nickname || '';

          if (existingAthDoc) {
            resolvedAthleteId = existingAthDoc.id;
            const prevAth = existingAthDoc.data() || {};
            resolvedAthleteName = prevAth.name || targetName;
            const hasOwnPhoto = Boolean(prevAth.avatarUrl || prevAth.photoUrl || prevAth.photoURL);
            await updateDoc(doc(refs.athletesRef, existingAthDoc.id), {
              uid,
              email: targetEmail || prevAth.email || '',
              ...(sourceBio && !prevAth.weight && sourceBio.weight ? { weight: sourceBio.weight } : {}),
              ...(sourceBio && !prevAth.height && sourceBio.height ? { height: sourceBio.height } : {}),
              ...(sourceBio && !prevAth.dob && sourceBio.dob ? { dob: sourceBio.dob } : {}),
              ...(!hasOwnPhoto && fallbackAvatarUrl ? { avatarUrl: fallbackAvatarUrl, photoUrl: fallbackAvatarUrl, avatarType: fallbackAvatarType } : {}),
              ...(!prevAth.nickname && fallbackNickname ? { nickname: fallbackNickname } : {}),
              ...(!prevAth.clinicalStatus && sourceBio?.clinicalStatus ? { clinicalStatus: sourceBio.clinicalStatus } : {}),
              ...((!Array.isArray(prevAth.restrictedExercises) || prevAth.restrictedExercises.length === 0) && sourceBio?.restrictedExercises?.length > 0 ? { restrictedExercises: sourceBio.restrictedExercises } : {}),
              ...((!Array.isArray(prevAth.injuries) || prevAth.injuries.length === 0) && sourceBio?.injuries?.length > 0 ? { injuries: sourceBio.injuries } : {}),
              updatedAt: serverTimestamp()
            });
          } else {
            const newAthRef = await addDoc(refs.athletesRef, {
              uid,
              email: targetEmail,
              name: targetName,
              nickname: fallbackNickname,
              sex: sourceBio?.sex || prevUserData.sex || 'M',
              weight: sourceBio?.weight || '',
              height: sourceBio?.height || '',
              dob: sourceBio?.dob || '',
              position: sourceBio?.position || '',
              avatarUrl: fallbackAvatarUrl,
              photoUrl: fallbackAvatarUrl,
              avatarPreset: fallbackAvatarPreset,
              color: sourceBio?.color || prevUserData.color || '#ef4444',
              avatarType: fallbackAvatarType,
              ...(sourceBio?.clinicalStatus ? { clinicalStatus: sourceBio.clinicalStatus } : {}),
              ...(sourceBio?.restrictedExercises?.length > 0 ? { restrictedExercises: sourceBio.restrictedExercises } : {}),
              ...(sourceBio?.injuries?.length > 0 ? { injuries: sourceBio.injuries } : {}),
              groupIds: [],
              createdAt: serverTimestamp(),
              updatedAt: serverTimestamp()
            });
            resolvedAthleteId = newAthRef.id;
            resolvedAthleteName = targetName;
          }
          if (resolvedAthleteId) athleteGymCount++;
        } else {
          // Si se desmarcó "Mantener también ficha de Atleta", eliminar TODAS sus fichas y registros espejo en esta sede
          for (const athDoc of matchingAthDocs) {
            await deleteDoc(doc(refs.athletesRef, athDoc.id)).catch(() => {});
            await cleanupAthleteRecordsInGym(gId, athDoc.id, uid);
          }
          resolvedAthleteId = '';
          resolvedAthleteName = '';
        }

        // Sincronizar colección `coaches` en esa sede
        const coachSnap = await getDocs(refs.coachesRef);
        const existingCoachDoc = coachSnap.docs.find(d => {
          const cData = d.data() || {};
          return (uid && cData.uid === uid) || (targetEmail && cData.email?.toLowerCase().trim() === targetEmail);
        });

        if (gymRole === 'athlete' || gymRole === 'pending') {
          if (existingCoachDoc) {
            await deleteDoc(doc(refs.coachesRef, existingCoachDoc.id));
          }
        } else {
          const coachPayload = {
            uid,
            name: targetName,
            email: targetEmail,
            role: gymRole,
            title: hrData.title?.trim() || existingCoachDoc?.data()?.title || (
              gymRole === 'super_admin' ? 'Super Admin' :
              gymRole === 'head_coach' ? 'Head Coach' :
              gymRole === 'assistant' ? 'Asistente Técnico' : 'Entrenador de Cuadrilla'
            ),
            color: prevUserData.color || '#3b82f6',
            assignedGroupIds: (gymRole === 'head_coach' || gymRole === 'super_admin') ? [] : (existingCoachDoc?.data()?.assignedGroupIds || []),
            canViewAllAthletes: (gymRole === 'head_coach' || gymRole === 'super_admin') ? true : Boolean(existingCoachDoc?.data()?.canViewAllAthletes),
            status: hrData.accountStatus || 'active',
            updatedAt: serverTimestamp()
          };
          if (existingCoachDoc) {
            await updateDoc(doc(refs.coachesRef, existingCoachDoc.id), coachPayload);
          } else {
            await addDoc(refs.coachesRef, { ...coachPayload, createdAt: serverTimestamp() });
          }
        }

        nextMems[gId] = {
          role: gymRole,
          gymName: resolvedGymName,
          alsoAthlete: Boolean(cfg.alsoAthlete || gymRole === 'athlete'),
          linkedAthleteId: resolvedAthleteId || '',
          linkedAthleteName: resolvedAthleteName || (resolvedAthleteId ? targetName : '')
        };
      }

      // 2. Remover de `coaches` y `athletes` en TODAS las sedes administrables que quedaron desmarcadas
      const uncheckedGymIds = Array.from(new Set([
        ...Object.keys(prevMems),
        ...Object.keys(memberships)
      ])).filter(
        gId => !selectedGymIds.includes(gId) && (!manageableGymSet || manageableGymSet.has(gId))
      );
      for (const oldGymId of uncheckedGymIds) {
        try {
          const oldRefs = getGymRefs(oldGymId);
          const oldCoachSnap = await getDocs(oldRefs.coachesRef);
          const matchingCoaches = oldCoachSnap.docs.filter(d => {
            const dData = d.data() || {};
            return (uid && dData.uid === uid) || (targetEmail && dData.email?.toLowerCase().trim() === targetEmail);
          });
          for (const cDoc of matchingCoaches) {
            await deleteDoc(doc(oldRefs.coachesRef, cDoc.id)).catch(() => {});
          }

          const oldAthSnap = await getDocs(oldRefs.athletesRef);
          const prevLinkedId = prevMems[oldGymId]?.linkedAthleteId || '';
          const matchingOldAths = oldAthSnap.docs.filter(d => {
            const dData = d.data() || {};
            if (prevLinkedId && d.id === prevLinkedId) return true;
            if (uid && dData.uid === uid) return true;
            if (targetEmail && dData.email?.toLowerCase().trim() === targetEmail) return true;
            return false;
          });
          for (const aDoc of matchingOldAths) {
            await deleteDoc(doc(oldRefs.athletesRef, aDoc.id)).catch(() => {});
            await cleanupAthleteRecordsInGym(oldGymId, aDoc.id, uid);
          }
        } catch (_) {}
      }

      // 3. Resolver sede principal y rol global
      const resolvedPrimaryId =
        (primaryGymId && nextMems[primaryGymId]) ? primaryGymId :
        (prevUserData.assignedGymId && nextMems[prevUserData.assignedGymId]) ? prevUserData.assignedGymId :
        (selectedGymIds[0] || DEFAULT_GYM_ID);

      const primaryMem = nextMems[resolvedPrimaryId];
      const isSuperTarget = prevUserData.role === 'super_admin' || SUPER_ADMIN_EMAILS.includes(targetEmail);
      const rolePriority = { super_admin: 5, head_coach: 4, coach: 3, assistant: 2, athlete: 1, pending: 0 };
      const highestRole = isSuperTarget
        ? 'super_admin'
        : selectedGymIds.reduce((best, gId) => {
            const r = nextMems[gId]?.role || 'pending';
            return (rolePriority[r] || 0) > (rolePriority[best] || 0) ? r : best;
          }, 'pending');

      const resolvedPrimaryName =
        primaryMem?.gymName ||
        registeredGyms.find(g => g.id === resolvedPrimaryId)?.name ||
        (resolvedPrimaryId === DEFAULT_GYM_ID ? 'Gimnasio Principal (Máxima Potencia)' : resolvedPrimaryId);

      const firstLinkedMem = primaryMem?.linkedAthleteId
        ? { ...primaryMem, gymId: resolvedPrimaryId }
        : Object.entries(nextMems)
            .map(([gId, m]) => ({ ...m, gymId: gId }))
            .find(m => Boolean(m?.linkedAthleteId)) || null;

      // 4. Guardar documento global del usuario (preservando perfil completo y reemplazando gymMemberships exacto)
      const updatePayload = {
        ...prevUserData,
        uid,
        email: targetEmail,
        displayName: targetName,
        role: highestRole,
        assignedGymId: resolvedPrimaryId,
        assignedGymName: resolvedPrimaryName,
        gymMemberships: nextMems,
        status: hrData.accountStatus || prevUserData.status || 'active',
        title: hrData.title !== undefined ? hrData.title : (prevUserData.title || ''),
        phone: hrData.phone !== undefined ? hrData.phone : (prevUserData.phone || ''),
        rutOrDni: hrData.rutOrDni !== undefined ? hrData.rutOrDni : (prevUserData.rutOrDni || ''),
        hrNotes: hrData.hrNotes !== undefined ? hrData.hrNotes : (prevUserData.hrNotes || ''),
        isCommunityAdmin: isSuperAdmin
          ? (hrData.isCommunityAdmin !== undefined ? Boolean(hrData.isCommunityAdmin) : Boolean(prevUserData.isCommunityAdmin))
          : Boolean(prevUserData.isCommunityAdmin),
        billing: {
          ...(prevUserData.billing || {}),
          ...(hrData.billing || {})
        },
        linkedAthleteId: firstLinkedMem?.linkedAthleteId || '',
        linkedAthleteName: firstLinkedMem?.linkedAthleteName ? (firstLinkedMem.linkedAthleteName || targetName) : '',
        linkedGymId: firstLinkedMem?.gymId || '',
        updatedAt: serverTimestamp()
      };

      await setDoc(userRef, updatePayload, { merge: false });

      // 5. Si tiene ficha de atleta en 2+ sedes, sincronizar sus PRs históricos automáticamente
      if (athleteGymCount >= 2) {
        await syncAthleteRecordsAcrossGyms(uid, true);
      }

      logAdminAction('RRHH & Sedes', `Actualizó ficha y ${Object.keys(nextMems).length} sede(s) de ${targetName} (${targetEmail})`);
      showNotification(`Ficha RRHH y ${Object.keys(nextMems).length} sede(s) guardadas para ${targetName}.`);
      return true;
    } catch (e) {
      console.error('Error guardando ficha RRHH y membresías:', e);
      showNotification('Error al guardar ficha RRHH: ' + e.message, true);
      return false;
    }
  };

  // Guardar configuración financiera global (Catálogo de Planes, Datos Bancarios / Link y Plantillas WhatsApp)
  const saveFinanceConfig = async (nextConfig) => {
    try {
      const payload = {
        plans: nextConfig.plans || financeConfig.plans,
        paymentConfig: nextConfig.paymentConfig || financeConfig.paymentConfig,
        whatsappTemplates: nextConfig.whatsappTemplates || financeConfig.whatsappTemplates,
        updatedBy: currentUser?.email || 'Super Admin',
        updatedAt: serverTimestamp()
      };
      await setDoc(doc(db, 'app_config', 'finance_settings'), payload, { merge: true });
      setFinanceConfig({
        plans: payload.plans,
        paymentConfig: payload.paymentConfig,
        whatsappTemplates: payload.whatsappTemplates
      });
      showNotification('Configuración financiera guardada correctamente.');
      return true;
    } catch (e) {
      console.error('Error guardando configuración financiera:', e);
      showNotification('Error al guardar configuración financiera: ' + e.message, true);
      return false;
    }
  };

  // Registrar pago completo o abono parcial con folio oficial, duración configurable y recibo retornable
  const recordUserPayment = async ({
    uid,
    amount,
    method = 'Transferencia',
    note = '',
    currency = 'CLP',
    planName = '',
    durationDays = 30,
    isPartial = false,
    expectedAmount = null,
    gymId = ''
  }) => {
    try {
      if (!uid) return null;
      const userRef = doc(registeredUsersRef, uid);
      const snap = await getDoc(userRef);
      const prev = snap.exists() ? (snap.data() || {}) : {};
      const prevBilling = prev.billing || {};

      const today = new Date();
      const todayStr = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`;
      const dur = Math.max(1, Number(durationDays || prevBilling.durationDays || 30));

      // Si tenía vencimiento futuro vigente, sumar sobre esa fecha; si estaba vencido o sin fecha, sumar desde hoy
      let baseDate = today;
      if (prevBilling.nextDueDate && /^\d{4}-\d{2}-\d{2}$/.test(prevBilling.nextDueDate)) {
        const [y, m, d] = prevBilling.nextDueDate.split('-').map(Number);
        const existingDue = new Date(y, m - 1, d);
        if (existingDue > today && !isPartial && !(Number(prevBilling.pendingBalance) > 0)) {
          baseDate = existingDue;
        }
      }
      const nextDueDateObj = new Date(baseDate.getFullYear(), baseDate.getMonth(), baseDate.getDate() + dur);
      const nextDueStr = `${nextDueDateObj.getFullYear()}-${String(nextDueDateObj.getMonth() + 1).padStart(2, '0')}-${String(nextDueDateObj.getDate()).padStart(2, '0')}`;

      const paidAmount = Math.max(0, Number(amount ?? prevBilling.monthlyFee ?? 0));
      const prevPending = Math.max(0, Number(prevBilling.pendingBalance) || 0);
      const targetFee = expectedAmount !== null && expectedAmount !== undefined
        ? Math.max(0, Number(expectedAmount))
        : (prevPending > 0 ? prevPending : Math.max(0, Number(prevBilling.monthlyFee) || paidAmount));

      const nextPendingBalance = isPartial
        ? Math.max(0, targetFee - paidAmount)
        : (prevPending > 0 ? Math.max(0, prevPending - paidAmount) : 0);

      const finalStatus = nextPendingBalance > 0 ? 'partial' : 'paid';
      const resolvedNextDue = (prevPending > 0 && prevBilling.nextDueDate)
        ? prevBilling.nextDueDate
        : nextDueStr;

      const folio = `MP-${today.getFullYear()}${String(today.getMonth() + 1).padStart(2, '0')}-${String(Date.now()).slice(-4)}`;
      const resolvedPlan = planName || prevBilling.planName || 'Mensualidad Estándar';
      const resolvedGymId = gymId || prev.assignedGymId || DEFAULT_GYM_ID;
      const resolvedGymName = registeredGyms.find(g => g.id === resolvedGymId)?.name || prev.assignedGymName || 'Gimnasio Principal';

      const entry = {
        id: `pay_${Date.now()}`,
        folio,
        date: todayStr,
        amount: paidAmount,
        currency: currency || prevBilling.currency || 'CLP',
        method: method || prevBilling.paymentMethod || 'Transferencia',
        planName: resolvedPlan,
        isPartial: Boolean(isPartial || nextPendingBalance > 0),
        pendingAfter: nextPendingBalance,
        nextDueDate: resolvedNextDue,
        gymId: resolvedGymId,
        gymName: resolvedGymName,
        note: note || (nextPendingBalance > 0 ? `Abono parcial ${resolvedPlan}` : `Mensualidad ${resolvedPlan}`),
        recordedBy: currentUser?.email || 'Super Admin',
        voided: false
      };

      const history = [entry, ...(Array.isArray(prevBilling.paymentHistory) ? prevBilling.paymentHistory : [])].slice(0, 60);

      await setDoc(userRef, {
        billing: {
          ...prevBilling,
          planName: resolvedPlan,
          monthlyFee: Number(prevBilling.monthlyFee) > 0 ? Number(prevBilling.monthlyFee) : paidAmount,
          currency: entry.currency,
          durationDays: dur,
          paymentStatus: finalStatus,
          pendingBalance: nextPendingBalance,
          lastPaymentDate: todayStr,
          nextDueDate: resolvedNextDue,
          paymentMethod: entry.method,
          paymentHistory: history
        },
        updatedAt: serverTimestamp()
      }, { merge: true });

      logAdminAction('Finanzas', `${nextPendingBalance > 0 ? 'Abono' : 'Pago'} ${folio} de $${paidAmount.toLocaleString('es-CL')} para ${prev.displayName || prev.email}`);
      showNotification(
        nextPendingBalance > 0
          ? `Abono registrado (${folio}). Saldo pendiente: $${nextPendingBalance.toLocaleString('es-CL')}.`
          : `Pago registrado (${folio}) para ${prev.displayName || prev.email}. Vence: ${resolvedNextDue}.`
      );
      return { ...entry, userName: prev.displayName || prev.name || prev.email, userEmail: prev.email || '', userRut: prev.rutOrDni || '', userPhone: prev.phone || '' };
    } catch (e) {
      console.error('Error registrando pago:', e);
      showNotification('Error al registrar pago: ' + e.message, true);
      return null;
    }
  };

  // Anular un pago registrado por error (mantiene rastro de auditoría pero se excluye de caja)
  const voidUserPayment = async ({ uid, paymentId, reason = 'Anulado por administrador' }) => {
    try {
      if (!uid || !paymentId) return false;
      const userRef = doc(registeredUsersRef, uid);
      const snap = await getDoc(userRef);
      if (!snap.exists()) return false;
      const prev = snap.data() || {};
      const prevBilling = prev.billing || {};
      const nextHistory = (prevBilling.paymentHistory || []).map(p =>
        p.id === paymentId
          ? { ...p, voided: true, voidReason: reason, voidedAt: new Date().toISOString().slice(0, 10), voidedBy: currentUser?.email || 'Super Admin' }
          : p
      );
      await setDoc(userRef, {
        billing: { ...prevBilling, paymentHistory: nextHistory },
        updatedAt: serverTimestamp()
      }, { merge: true });
      logAdminAction('Finanzas', `Anuló pago ${paymentId} de ${prev.displayName || prev.email} (${reason})`);
      showNotification('Pago anulado correctamente (excluido de la caja).');
      return true;
    } catch (e) {
      console.error('Error anulando pago:', e);
      showNotification('Error al anular pago: ' + e.message, true);
      return false;
    }
  };

  // Congelar plan (Freeze por lesión / vacaciones) extendiendo automáticamente la fecha de vencimiento
  const freezeUserPlan = async ({ uid, days = 15, reason = 'Congelamiento de plan' }) => {
    try {
      if (!uid) return false;
      const addDays = Math.max(1, Number(days) || 1);
      const userRef = doc(registeredUsersRef, uid);
      const snap = await getDoc(userRef);
      if (!snap.exists()) return false;
      const prev = snap.data() || {};
      const prevBilling = prev.billing || {};

      const today = new Date();
      let baseDate = today;
      if (prevBilling.nextDueDate && /^\d{4}-\d{2}-\d{2}$/.test(prevBilling.nextDueDate)) {
        const [y, m, d] = prevBilling.nextDueDate.split('-').map(Number);
        baseDate = new Date(y, m - 1, d);
      }
      const extended = new Date(baseDate.getFullYear(), baseDate.getMonth(), baseDate.getDate() + addDays);
      const nextDueStr = `${extended.getFullYear()}-${String(extended.getMonth() + 1).padStart(2, '0')}-${String(extended.getDate()).padStart(2, '0')}`;
      const freezeUntil = new Date(today.getFullYear(), today.getMonth(), today.getDate() + addDays);
      const freezeUntilStr = `${freezeUntil.getFullYear()}-${String(freezeUntil.getMonth() + 1).padStart(2, '0')}-${String(freezeUntil.getDate()).padStart(2, '0')}`;

      const freezeEntry = {
        id: `frz_${Date.now()}`,
        date: today.toISOString().slice(0, 10),
        days: addDays,
        until: freezeUntilStr,
        newNextDueDate: nextDueStr,
        reason: reason || 'Congelamiento por lesión / vacaciones',
        recordedBy: currentUser?.email || 'Super Admin'
      };

      const freezeHistory = [freezeEntry, ...(Array.isArray(prevBilling.freezeHistory) ? prevBilling.freezeHistory : [])].slice(0, 20);

      await setDoc(userRef, {
        billing: {
          ...prevBilling,
          paymentStatus: 'frozen',
          frozenUntil: freezeUntilStr,
          nextDueDate: nextDueStr,
          freezeHistory
        },
        updatedAt: serverTimestamp()
      }, { merge: true });

      logAdminAction('Finanzas', `Congeló plan (${addDays} días) de ${prev.displayName || prev.email}: ${reason}`);
      showNotification('Plan congelado ' + addDays + ' días. Nuevo vencimiento: ' + nextDueStr + '.');
      return true;
    } catch (e) {
      console.error('Error congelando plan:', e);
      showNotification('Error al congelar plan: ' + e.message, true);
      return false;
    }
  };

  // ==================== WELLNESS / ACWR, LESIONES & MESOCICLOS ====================
  const addWellnessLog = async (data) => {
    if (!currentUser && !isGuestMode) {
      showNotification('Debes iniciar sesión para registrar Wellness y Carga.', true);
      setIsAuthModalOpen(true);
      return false;
    }
    try {
      await addDoc(wellnessLogsRef, {
        ...data,
        recordedBy: currentUser?.email || 'Local',
        createdAt: serverTimestamp()
      });
      showNotification('Check-in Wellness y Carga registrado.');
      return true;
    } catch (e) {
      console.error('Error registrando wellness:', e);
      showNotification('Error al guardar Wellness: ' + e.message, true);
      return false;
    }
  };

  const deleteWellnessLog = async (idOrIds) => {
    const ids = Array.isArray(idOrIds) ? idOrIds.filter(Boolean) : [idOrIds].filter(Boolean);
    if (ids.length === 0) return false;
    if (!currentUser && isGuestMode) {
      setWellnessLogs(prev => prev.filter(w => !ids.includes(w.id)));
      showNotification('Registro Wellness eliminado localmente.');
      return true;
    }
    try {
      await Promise.all(ids.map(docId => deleteDoc(doc(wellnessLogsRef, docId))));
      setWellnessLogs(prev => prev.filter(w => !ids.includes(w.id)));
      showNotification('Registro Wellness eliminado.');
      return true;
    } catch (e) {
      console.error('Error eliminando wellness:', e);
      showNotification('Error al eliminar registro Wellness: ' + e.message, true);
      return false;
    }
  };

  const updateRMRecord = async (id, updates) => {
    if (!id) return false;
    const clean = {
      ...(updates.weight !== undefined ? { weight: parseFloat(updates.weight) || 0 } : {}),
      ...(updates.date !== undefined ? { date: updates.date } : {}),
      ...(updates.notes !== undefined ? { notes: updates.notes } : {}),
      ...(updates.exercise !== undefined ? { exercise: updates.exercise } : {})
    };
    if (!currentUser && isGuestMode) {
      const updated = rmRecords.map(r => (r.id === id ? { ...r, ...clean } : r));
      setGuestStorage(GUEST_STORAGE_KEYS.RM, updated);
      setRmRecords(updated);
      showNotification('Registro 1RM actualizado.');
      return true;
    }
    try {
      await updateDoc(doc(rmRecordsRef, id), { ...clean, updatedAt: serverTimestamp() });
      showNotification('Registro 1RM actualizado.');
      return true;
    } catch (e) {
      console.error('Error actualizando 1RM:', e);
      showNotification('Error al actualizar 1RM: ' + e.message, true);
      return false;
    }
  };

  const updatePowerRecord = async (id, updates) => {
    if (!id) return false;
    const clean = {
      ...(updates.load !== undefined ? { load: updates.load === '' ? 0 : parseFloat(updates.load) || 0 } : {}),
      ...(updates.velocity !== undefined ? { velocity: updates.velocity === '' ? 0 : parseFloat(updates.velocity) || 0 } : {}),
      ...(updates.peakVelocity !== undefined ? { peakVelocity: updates.peakVelocity === '' ? 0 : parseFloat(updates.peakVelocity) || 0 } : {}),
      ...(updates.meanVelocity !== undefined ? { meanVelocity: updates.meanVelocity === '' ? 0 : parseFloat(updates.meanVelocity) || 0 } : {}),
      ...(updates.distance !== undefined ? { distance: updates.distance === '' ? 0 : parseFloat(updates.distance) || 0 } : {}),
      ...(updates.date !== undefined ? { date: updates.date } : {}),
      ...(updates.comment !== undefined ? { comment: updates.comment } : {}),
      ...(updates.notes !== undefined ? { notes: updates.notes } : {})
    };
    if (!currentUser && isGuestMode) {
      const updated = powerRecords.map(p => (p.id === id ? { ...p, ...clean } : p));
      setGuestStorage(GUEST_STORAGE_KEYS.POWER, updated);
      setPowerRecords(updated);
      showNotification('Registro de Potencia actualizado.');
      return true;
    }
    try {
      await updateDoc(doc(powerRecordsRef, id), { ...clean, updatedAt: serverTimestamp() });
      showNotification('Registro de Potencia actualizado.');
      return true;
    } catch (e) {
      console.error('Error actualizando potencia:', e);
      showNotification('Error al actualizar potencia: ' + e.message, true);
      return false;
    }
  };

  const updateWellnessLog = async (id, updates) => {
    if (!id) return false;
    const sRpe = Number(updates.sRpe ?? 0);
    const durationMin = Number(updates.durationMin ?? 0);
    const clean = {
      ...(updates.date !== undefined ? { date: updates.date } : {}),
      ...(updates.sleep !== undefined ? { sleep: Number(updates.sleep) } : {}),
      ...(updates.fatigue !== undefined ? { fatigue: Number(updates.fatigue) } : {}),
      ...(updates.stress !== undefined ? { stress: Number(updates.stress) } : {}),
      ...(updates.doms !== undefined ? { doms: Number(updates.doms) } : {}),
      ...(updates.sRpe !== undefined ? { sRpe } : {}),
      ...(updates.durationMin !== undefined ? { durationMin } : {}),
      ...(updates.sRpe !== undefined || updates.durationMin !== undefined ? { sessionLoad: sRpe * durationMin } : {}),
      ...(updates.patellarPain !== undefined ? { patellarPain: Number(updates.patellarPain) } : {}),
      ...(updates.shoulderPain !== undefined ? { shoulderPain: Number(updates.shoulderPain) } : {})
    };
    if (!currentUser && isGuestMode) {
      setWellnessLogs(prev => prev.map(w => (w.id === id ? { ...w, ...clean } : w)));
      showNotification('Registro Wellness actualizado.');
      return true;
    }
    try {
      await updateDoc(doc(wellnessLogsRef, id), { ...clean, updatedAt: serverTimestamp() });
      showNotification('Registro Wellness actualizado.');
      return true;
    } catch (e) {
      console.error('Error actualizando wellness:', e);
      showNotification('Error al actualizar Wellness: ' + e.message, true);
      return false;
    }
  };

  const updateAthleteClinical = async (athleteId, clinicalData) => {
    try {
      if (!athleteId) return false;
      await updateDoc(doc(athletesRef, athleteId), {
        clinicalStatus: clinicalData.clinicalStatus || 'active',
        injuries: Array.isArray(clinicalData.injuries) ? clinicalData.injuries : [],
        restrictedExercises: Array.isArray(clinicalData.restrictedExercises) ? clinicalData.restrictedExercises : [],
        clinicalUpdatedAt: new Date().toISOString().slice(0, 10),
        updatedAt: serverTimestamp()
      });
      showNotification('Ficha clínica / Return to Play actualizada.');
      return true;
    } catch (e) {
      console.error('Error actualizando ficha clínica:', e);
      showNotification('Error al guardar ficha clínica: ' + e.message, true);
      return false;
    }
  };

  const addMesocycle = async (data) => {
    if (!currentUser && !isGuestMode) {
      showNotification('Debes iniciar sesión para crear mesociclos.', true);
      setIsAuthModalOpen(true);
      return false;
    }
    try {
      await addDoc(mesocyclesRef, {
        ...data,
        createdBy: currentUser?.email || 'Coach',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp()
      });
      showNotification(`Mesociclo "${data.name}" guardado correctamente.`);
      return true;
    } catch (e) {
      console.error('Error creando mesociclo:', e);
      showNotification('Error al crear mesociclo: ' + e.message, true);
      return false;
    }
  };

  const updateMesocycle = async (id, data) => {
    try {
      await updateDoc(doc(mesocyclesRef, id), {
        ...data,
        updatedAt: serverTimestamp()
      });
      showNotification('Mesociclo actualizado.');
      return true;
    } catch (e) {
      console.error('Error actualizando mesociclo:', e);
      showNotification('Error al actualizar mesociclo: ' + e.message, true);
      return false;
    }
  };

  const deleteMesocycle = async (id) => {
    try {
      await deleteDoc(doc(mesocyclesRef, id));
      showNotification('Mesociclo eliminado.');
      return true;
    } catch (e) {
      console.error('Error eliminando mesociclo:', e);
      return false;
    }
  };

  // Clonar un mesociclo completo hacia otra sede / gimnasio en 1 clic
  const cloneMesocycleToGym = async (meso, targetGymId, newStartDate = '', options = {}) => {
    if (!meso || !targetGymId) return false;
    if (!currentUser) {
      showNotification('Debes iniciar sesión para clonar planes entre sedes.', true);
      return false;
    }
    try {
      const targetRefs = getGymRefs(targetGymId);
      const targetGymName =
        registeredGyms.find(g => g.id === targetGymId)?.name ||
        (targetGymId === DEFAULT_GYM_ID ? 'Gimnasio Principal (Máxima Potencia)' : targetGymId);

      const { id, completions, createdAt, updatedAt, groupId, athleteIds, ...rest } = meso;
      const isFreeDates = options?.selfScheduleByAthlete !== undefined
        ? Boolean(options.selfScheduleByAthlete)
        : (!newStartDate && Boolean(meso.selfScheduleByAthlete || !meso.startDate));

      await addDoc(targetRefs.mesocyclesRef, {
        ...rest,
        targetScope: 'all',
        groupId: '',
        athleteIds: [],
        groupName: 'Toda la sede',
        selfScheduleByAthlete: isFreeDates,
        startDate: isFreeDates ? '' : (newStartDate || meso.startDate || toLocalISODate(new Date())),
        completions: {},
        clonedFromGymId: activeGymId,
        createdBy: currentUser?.email || 'Coach',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp()
      });
      let emailSuffix = '';
      if (options?.notifyByEmail) {
        try {
          const athSnap = await getDocs(targetRefs.athletesRef);
          const targetAthletes = athSnap.docs.map(d => ({ id: d.id, ...d.data() }));
          const mailRes = await sendPlanNotificationEmail({
            athletes: targetAthletes,
            planTitle: meso.name,
            planDetails: `${meso.weeks || 4} semanas${meso.includeDeloadWeek ? ' + semana de descarga' : ''}`,
            gymName: targetGymName,
            coachName: currentUser?.displayName || currentUser?.email || '',
            selfScheduleByAthlete: isFreeDates,
            startDate: isFreeDates ? '' : (newStartDate || meso.startDate || toLocalISODate(new Date()))
          });
          if (mailRes.ok && mailRes.count > 0) {
            emailSuffix = ` · Correo enviado a ${mailRes.count} atleta(s).`;
          }
        } catch (mailErr) {
          console.warn('Aviso al notificar por correo en clonado:', mailErr);
        }
      }

      showNotification(
        `Mesociclo "${meso.name}" clonado a "${targetGymName}"${isFreeDates ? ' (fecha libre para cada atleta)' : ''}.${emailSuffix}`
      );
      return true;
    } catch (e) {
      console.error('Error clonando mesociclo:', e);
      showNotification('Error al clonar mesociclo: ' + e.message, true);
      return false;
    }
  };

  // Registrar o actualizar el cumplimiento (check + fecha real + bloques + sRPE) de un atleta en una sesión
  const toggleSessionCompletion = async (sessionId, athleteId, payload = {}) => {
    if (!sessionId || !athleteId) return false;
    if (!currentUser && !isGuestMode) {
      showNotification('Debes iniciar sesión para marcar entrenamientos.', true);
      setIsAuthModalOpen(true);
      return false;
    }

    const todayStr = toLocalISODate(new Date());
    const status = payload.status || (payload.justified ? 'justified' : (payload.completed !== undefined ? (payload.completed ? 'completed' : 'pending') : 'completed'));
    const completed = status === 'completed';
    const justified = status === 'justified';
    const entry = {
      status,
      completed,
      justified,
      justifyReason: justified ? (payload.justifyReason || 'Justificada') : '',
      completedDate: (completed || justified) ? (payload.completedDate || todayStr) : '',
      completedAt: (completed || justified) ? new Date().toISOString() : '',
      completedBlocks: Array.isArray(payload.completedBlocks) ? payload.completedBlocks : [],
      sRpe: payload.sRpe !== undefined && payload.sRpe !== null && payload.sRpe !== '' ? Number(payload.sRpe) : null,
      notes: payload.notes || '',
      dailyMaxByExercise:
        payload.dailyMaxByExercise && typeof payload.dailyMaxByExercise === 'object'
          ? payload.dailyMaxByExercise
          : {},
      actualWeightsByExercise:
        payload.actualWeightsByExercise && typeof payload.actualWeightsByExercise === 'object'
          ? payload.actualWeightsByExercise
          : {},
      updatedBy: currentUser?.email || 'athlete'
    };

    if (!currentUser && isGuestMode) {
      try {
        const currentList = getGuestStorage(GUEST_STORAGE_KEYS.SESSIONS, sessions);
        const updated = currentList.map(s =>
          s.id === sessionId
            ? { ...s, completions: { ...(s.completions || {}), [athleteId]: entry } }
            : s
        );
        setGuestStorage(GUEST_STORAGE_KEYS.SESSIONS, updated);
        setSessions(updated);
        return true;
      } catch (e) {
        console.error(e);
        return false;
      }
    }

    try {
      await setDoc(doc(sessionsRef, sessionId), {
        completions: {
          [athleteId]: entry
        },
        updatedAt: serverTimestamp()
      }, { merge: true });
      if (!payload.silent) {
        showNotification(
          justified
            ? `Sesión marcada como justificada (${entry.justifyReason}).`
            : completed
              ? 'Sesión marcada como completada.'
              : 'Cumplimiento de sesión actualizado.'
        );
      }
      return true;
    } catch (e) {
      console.error('Error guardando cumplimiento de sesión:', e);
      showNotification('Error al guardar cumplimiento: ' + e.message, true);
      return false;
    }
  };

  // Reprogramar fecha de una sesión (global para el equipo si athleteId=null, o personalizada solo para ese atleta en athleteDates)
  const rescheduleSession = async (sessionId, newDateISO, athleteId = null) => {
    if (!sessionId || !newDateISO) return false;
    if (!currentUser && !isGuestMode) {
      showNotification('Debes iniciar sesión para mover sesiones en el calendario.', true);
      setIsAuthModalOpen(true);
      return false;
    }

    if (!currentUser && isGuestMode) {
      try {
        const currentList = getGuestStorage(GUEST_STORAGE_KEYS.SESSIONS, sessions);
        const updated = currentList.map(s => {
          if (s.id !== sessionId) return s;
          if (athleteId) {
            return { ...s, athleteDates: { ...(s.athleteDates || {}), [athleteId]: newDateISO } };
          }
          return { ...s, date: newDateISO };
        });
        setGuestStorage(GUEST_STORAGE_KEYS.SESSIONS, updated);
        setSessions(updated);
        showNotification(`Sesión movida al ${newDateISO}.`);
        return true;
      } catch (e) {
        showNotification('Error al mover sesión local: ' + e.message, true);
        return false;
      }
    }

    try {
      const payload = athleteId
        ? { athleteDates: { [athleteId]: newDateISO }, updatedAt: serverTimestamp() }
        : { date: newDateISO, updatedAt: serverTimestamp() };
      await setDoc(doc(sessionsRef, sessionId), payload, { merge: true });
      showNotification(
        athleteId
          ? `Sesión reprogramada al ${newDateISO} solo para este atleta.`
          : `Sesión reprogramada al ${newDateISO} para todo el equipo.`
      );
      return true;
    } catch (e) {
      console.error('Error reprogramando sesión:', e);
      showNotification('Error al mover sesión: ' + e.message, true);
      return false;
    }
  };

  // Registrar o desmarcar el cumplimiento de un día específico dentro de un Mesociclo
  const toggleMesocycleDayCompletion = async (mesoId, athleteId, week, dayLabel, completed = true) => {
    if (!mesoId || !athleteId || !dayLabel) return false;
    if (!currentUser) {
      showNotification('Debes iniciar sesión para registrar cumplimiento.', true);
      setIsAuthModalOpen(true);
      return false;
    }
    const cleanDay = String(dayLabel).trim().replace(/[./#[\]$]/g, '_');
    const key = `${athleteId}__w${Number(week) || 1}__${cleanDay}`;
    const todayStr = toLocalISODate(new Date());
    try {
      await setDoc(doc(mesocyclesRef, mesoId), {
        completions: {
          [key]: {
            athleteId,
            week: Number(week) || 1,
            day: dayLabel,
            completed: Boolean(completed),
            completedDate: completed ? todayStr : '',
            completedAt: completed ? new Date().toISOString() : '',
            updatedBy: currentUser?.email || 'athlete'
          }
        },
        updatedAt: serverTimestamp()
      }, { merge: true });
      showNotification(completed ? `Día "${dayLabel}" (Sem ${week}) marcado como cumplido.` : `Marca retirada para "${dayLabel}" (Sem ${week}).`);
      return true;
    } catch (e) {
      console.error('Error guardando cumplimiento de mesociclo:', e);
      showNotification('Error al registrar cumplimiento: ' + e.message, true);
      return false;
    }
  };

  const createOrUpdateGym = async ({ id, name, description = '' }) => {
    try {
      const cleanId = id.trim().replace(/[^a-zA-Z0-9_-]/g, '_');
      if (!cleanId) return false;
      await setDoc(doc(registeredGymsRef, cleanId), {
        id: cleanId,
        name: name.trim() || cleanId,
        description: description.trim(),
        ownerUid: currentUser?.uid || '',
        ownerEmail: currentUser?.email?.toLowerCase() || '',
        updatedAt: serverTimestamp()
      }, { merge: true });
      showNotification(`Gimnasio "${name || cleanId}" guardado correctamente.`);
      return cleanId;
    } catch (e) {
      console.error('Error guardando gimnasio:', e);
      showNotification('Error al guardar gimnasio: ' + e.message, true);
      return false;
    }
  };

  // Crear un nuevo gimnasio propio para cualquier entrenador autenticado y activarlo
  const createMyGym = async ({ name, description = '' }) => {
    if (!currentUser) {
      showNotification('Debes iniciar sesión para crear un gimnasio en la nube.', true);
      setIsAuthModalOpen(true);
      return false;
    }
    try {
      const cleanName = name.trim();
      if (!cleanName) return false;
      const slug = cleanName.toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '').slice(0, 24);
      const gymId = `${slug || 'gym'}_${Date.now().toString(36)}`;

      await setDoc(doc(registeredGymsRef, gymId), {
        id: gymId,
        name: cleanName,
        description: description.trim(),
        ownerUid: currentUser.uid,
        ownerEmail: currentUser.email?.toLowerCase() || '',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp()
      }, { merge: true });

      // Registrar al creador como Head Coach de su nuevo gimnasio
      const newGymCoachesRef = getGymRefs(gymId).coachesRef;
      await addDoc(newGymCoachesRef, {
        uid: currentUser.uid,
        email: currentUser.email?.toLowerCase() || '',
        name: currentUser.displayName || currentUser.email?.split('@')[0] || 'Head Coach',
        role: isSuperAdmin ? 'super_admin' : 'head_coach',
        title: 'Fundador & Head Coach',
        pin: '',
        color: '#ef4444',
        assignedGroupIds: [],
        canViewAllAthletes: true,
        status: 'active',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp()
      });

      // Guardar membresía del creador en su perfil global sin perder otros gimnasios
      await setDoc(doc(registeredUsersRef, currentUser.uid), {
        assignedGymId: gymId,
        assignedGymName: cleanName,
        gymMemberships: {
          [gymId]: {
            role: isSuperAdmin ? 'super_admin' : 'head_coach',
            gymName: cleanName,
            linkedAthleteId: '',
            linkedAthleteName: ''
          }
        },
        updatedAt: serverTimestamp()
      }, { merge: true }).catch(() => {});

      switchGym(gymId, true);
      showNotification(`¡Gimnasio "${cleanName}" creado! Ahora estás operando dentro de él.`);
      return gymId;
    } catch (e) {
      console.error('Error creando gimnasio:', e);
      showNotification('Error al crear gimnasio: ' + e.message, true);
      return false;
    }
  };

  const deleteRegisteredUser = async (uid) => {
    try {
      if (!uid) return false;
      await deleteDoc(doc(registeredUsersRef, uid));
      showNotification('Usuario eliminado del directorio global.');
      return true;
    } catch (e) {
      console.error('Error eliminando usuario del directorio:', e);
      showNotification('Error al eliminar usuario: ' + e.message, true);
      return false;
    }
  };

  // Actualizar Suite de Perfil del usuario autenticado y sincronizar ficha de coach
  const updateUserProfile = async (updates = {}) => {
    if (!currentUser) {
      showNotification('Debes iniciar sesión para editar tu perfil.', true);
      return false;
    }
    try {
      const userEmail = (currentUser.email || '').toLowerCase().trim();
      const sanitized = {
        displayName: (updates.displayName || currentUser.displayName || userEmail.split('@')[0] || 'Usuario').trim(),
        nickname: (updates.nickname || '').trim(),
        title: (updates.title || '').trim(),
        specialty: (updates.specialty || '').trim(),
        certification: (updates.certification || '').trim(),
        location: (updates.location || '').trim(),
        instagram: (updates.instagram || '').trim(),
        bio: (updates.bio || '').trim(),
        pin: (updates.pin || '').trim(),
        avatarType: updates.avatarType || 'initials',
        avatarUrl: updates.avatarUrl || '',
        avatarPreset: updates.avatarPreset || '',
        photoURL: updates.photoURL || '',
        color: updates.color || '#3b82f6',
        updatedAt: serverTimestamp()
      };

      await setDoc(doc(registeredUsersRef, currentUser.uid), sanitized, { merge: true });

      if (sanitized.displayName) {
        updateProfile(currentUser, { displayName: sanitized.displayName }).catch(() => {});
      }

      const activeCoachesRef = getGymRefs(activeGymId).coachesRef;
      const coachMatch = coaches.find(c =>
        (c.uid && c.uid === currentUser.uid) ||
        (c.email && userEmail && c.email.toLowerCase().trim() === userEmail)
      );

      if (coachMatch) {
        await updateDoc(doc(activeCoachesRef, coachMatch.id), {
          uid: currentUser.uid,
          email: userEmail,
          name: sanitized.displayName,
          nickname: sanitized.nickname,
          title: sanitized.title || coachMatch.title || '',
          color: sanitized.color,
          avatarType: sanitized.avatarType,
          avatarUrl: sanitized.avatarUrl,
          avatarPreset: sanitized.avatarPreset,
          photoURL: sanitized.photoURL,
          specialty: sanitized.specialty,
          certification: sanitized.certification,
          bio: sanitized.bio,
          pin: sanitized.pin,
          updatedAt: serverTimestamp()
        });
      }

      // Si el usuario autenticado está unificado con una ficha de atleta en el gimnasio activo, sincronizar identidad visual
      const activeAthletesRef = getGymRefs(activeGymId).athletesRef;
      const athleteMatch = athletes.find(a =>
        (a.uid && a.uid === currentUser.uid) ||
        (currentUserProfile?.linkedAthleteId && a.id === currentUserProfile.linkedAthleteId) ||
        (a.email && userEmail && a.email.toLowerCase().trim() === userEmail)
      );

      if (athleteMatch) {
        await updateDoc(doc(activeAthletesRef, athleteMatch.id), {
          uid: currentUser.uid,
          email: userEmail,
          name: sanitized.displayName || athleteMatch.name,
          nickname: sanitized.nickname,
          color: sanitized.color,
          avatarType: sanitized.avatarType,
          avatarUrl: sanitized.avatarUrl,
          avatarPreset: sanitized.avatarPreset,
          photoUrl: sanitized.avatarUrl || sanitized.photoURL || athleteMatch.photoUrl || '',
          updatedAt: serverTimestamp()
        });
      }

      showNotification('¡Perfil actualizado con éxito!');
      return true;
    } catch (e) {
      console.error('Error actualizando perfil de usuario:', e);
      showNotification('Error al actualizar perfil: ' + e.message, true);
      return false;
    }
  };

  // Auto-mostrar modal en móvil cuando se detecta una nueva versión disponible (1 vez por sesión)
  useEffect(() => {
    if (!hasUpdateAvailable || !appUpdateInfo?.latestVersion) return;
    if (Capacitor.isNativePlatform() || appUpdateInfo.mandatory) {
      try {
        const key = `auto_prompted_ota_${appUpdateInfo.latestVersion}`;
        if (!sessionStorage.getItem(key)) {
          sessionStorage.setItem(key, 'true');
          setIsUpdateModalOpen(true);
        }
      } catch {
        setIsUpdateModalOpen(true);
      }
    }
  }, [hasUpdateAvailable, appUpdateInfo?.latestVersion, appUpdateInfo?.mandatory]);

  // Comprobar manualmente si hay actualizaciones en vivo (desde Ajustes)
  const checkForUpdatesManual = async () => {
    try {
      const snap = await getDoc(appUpdateDocRef).catch(() => null);
      let latestRemote = snap?.exists() ? snap.data() : appUpdateInfo;

      try {
        const baseUrl = Capacitor.isNativePlatform() ? 'https://maximapotencia.web.app' : '';
        const res = await fetch(`${baseUrl}/version.json?t=${Date.now()}`, { cache: 'no-store' });
        if (res.ok) {
          const json = await res.json();
          if (!latestRemote?.latestVersion || compareVersions(json.latestVersion, latestRemote.latestVersion) > 0) {
            latestRemote = { ...(latestRemote || {}), ...json };
          }
        }
      } catch {}

      if (latestRemote?.latestVersion) {
        setAppUpdateInfo(latestRemote);
      }

      if (latestRemote?.latestVersion && isNewerVersion(latestRemote.latestVersion, CURRENT_APP_VERSION)) {
        setIsUpdateModalOpen(true);
        return true;
      }

      showNotification(`Tu aplicación está al día con la última versión oficial (v${CURRENT_APP_VERSION}).`);
      return false;
    } catch {
      if (hasUpdateAvailable) {
        setIsUpdateModalOpen(true);
        return true;
      }
      showNotification(`Tu aplicación está al día (v${CURRENT_APP_VERSION}).`);
      return false;
    }
  };

  // Aislamiento estricto por sede: solo exponer registros cuyo atleta existe actualmente en la sede activa
  const activeAthleteIdsSet = React.useMemo(() => new Set((athletes || []).map(a => a.id)), [athletes]);
  const scopedRmRecords = React.useMemo(() => {
    if (loading) return rmRecords;
    return (rmRecords || []).filter(r => activeAthleteIdsSet.has(r.userId));
  }, [rmRecords, activeAthleteIdsSet, loading]);
  const scopedPowerRecords = React.useMemo(() => {
    if (loading) return powerRecords;
    return (powerRecords || []).filter(p => activeAthleteIdsSet.has(p.userId));
  }, [powerRecords, activeAthleteIdsSet, loading]);
  const scopedWellnessLogs = React.useMemo(() => {
    if (loading) return wellnessLogs;
    return (wellnessLogs || []).filter(w => activeAthleteIdsSet.has(w.athleteId || w.userId));
  }, [wellnessLogs, activeAthleteIdsSet, loading]);

  // Modo Vista Atleta (Impersonación segura solo en UI para probar la app sin permisos de administrador)
  const [impersonateAthleteId, setImpersonateAthleteId] = useState('');
  const canUseAthletePreview = Boolean(isSuperAdmin || canInviteInActiveGym);
  const previewAthlete = impersonateAthleteId
    ? (athletes.find(a => a.id === impersonateAthleteId) || null)
    : null;
  const isViewingAsAthlete = Boolean(canUseAthletePreview && previewAthlete);

  useEffect(() => {
    if (!currentUser || !canUseAthletePreview) {
      setImpersonateAthleteId('');
    }
  }, [currentUser, canUseAthletePreview, activeGymId]);

  const enterAthletePreview = (athleteId) => {
    const target = athletes.find(a => a.id === athleteId) || athletes[0];
    if (!target) {
      showNotification('No hay atletas registrados en esta sede para previsualizar.', true);
      return;
    }
    setImpersonateAthleteId(target.id);
    if (currentPanel === 'admin' || currentPanel === 'admin_suite') {
      setCurrentPanel('dashboard');
    }
    showNotification(`Vista previa activada como atleta: ${target.name} (sin permisos de admin).`);
  };

  const exitAthletePreview = () => {
    setImpersonateAthleteId('');
    showNotification('Volviste a tu vista normal de Administrador / Entrenador.');
  };

  return (
    <AppContext.Provider value={{
      currentPanel,
      setCurrentPanel,
      athletes,
      groups,
      coaches,
      currentCoach,
      isHeadCoach: isViewingAsAthlete ? false : isHeadCoach,
      isSuperAdmin: isViewingAsAthlete ? false : isSuperAdmin,
      isCommunityAdmin: isViewingAsAthlete ? false : isCommunityAdmin,
      canAccessAdminSuite: isViewingAsAthlete ? false : canAccessAdminSuite,
      canEditExercises: isViewingAsAthlete ? false : canEditExercises,
      hasAccessToGroup,
      hasAccessToAthlete,
      canUseAthletePreview,
      isViewingAsAthlete,
      impersonateAthleteId,
      enterAthletePreview,
      exitAthletePreview,
      rmRecords: scopedRmRecords,
      powerRecords: scopedPowerRecords,
      duplicateRecordsCount,
      purgeDuplicateRecords,
      sessions,
      wellnessLogs: scopedWellnessLogs,
      mesocycles,
      addWellnessLog,
      updateWellnessLog,
      deleteWellnessLog,
      updateAthleteClinical,
      addMesocycle,
      updateMesocycle,
      deleteMesocycle,
      cloneMesocycleToGym,
      toggleSessionCompletion,
      rescheduleSession,
      toggleMesocycleDayCompletion,
      exercises,
      profile,
      loading,
      notification,
      showNotification,
      celebrationEvent,
      setCelebrationEvent,
      celebrationSoundEnabled,
      toggleCelebrationSound,
      addAthlete,
      updateAthlete,
      deleteAthlete,
      addGroup,
      updateGroup,
      deleteGroup,
      getAthleteGroups,
      addCoach,
      updateCoach,
      deleteCoach,
      switchCoach,
      verifyCoachPin,
      addRMRecord,
      updateRMRecord,
      deleteRMRecord,
      addPowerRecord,
      updatePowerRecord,
      deletePowerRecord,
      addSession,
      updateSession,
      deleteSession,
      addExercise,
      updateExercise,
      deleteExercise,
      resetDefaultExercises,
      currentAppVersion: CURRENT_APP_VERSION,
      appUpdateInfo,
      hasUpdateAvailable,
      isUpdateModalOpen,
      setIsUpdateModalOpen,
      publishAppUpdate,
      updateAnnouncement,
      checkForUpdatesManual,
      downloadAndInstallUpdate,
      appTheme,
      changeTheme,
      availableThemes: AVAILABLE_THEMES,
      customThemeConfig,
      customThemeDescriptor,
      updateCustomTheme,
      resetCustomTheme,
      activeGymId,
      switchGym,
      resetDefaultGym,
      currentUser,
      currentUserProfile,
      linkedAthlete: isViewingAsAthlete ? previewAthlete : linkedAthlete,
      registeredUsers,
      registeredGyms,
      allowedGyms,
      assignUserRoleAndGym,
      removeUserGymMembership,
      saveUserMembershipsAndHR,
      recordUserPayment,
      voidUserPayment,
      freezeUserPlan,
      financeConfig,
      saveFinanceConfig,
      adminAuditLogs,
      syncAthleteRecordsAcrossGyms,
      createOrUpdateGym,
      createMyGym,
      deleteRegisteredUser,
      updateUserProfile,
      isAuthModalOpen,
      setIsAuthModalOpen,
      loginWithEmail,
      registerWithEmail,
      loginWithGoogle,
      sendResetPassword,
      logout,
      isGuestMode,
      setGuestMode,
      toggleGuestMode,
      canRegister,
      migrateGuestDataToCloud,
      recordAthleteWeighIn,
      hasClubMembership,
      isFreeSoloPlan: isViewingAsAthlete ? false : isFreeSoloPlan,
      needsOnboarding,
      canInviteInActiveGym: isViewingAsAthlete ? false : canInviteInActiveGym,
      joinRequests,
      myPendingJoinRequests,
      coachPendingJoinRequests,
      pendingInviteCode,
      pendingInviteGroup,
      clearPendingInvite,
      setPendingInviteCode: (val) => {
        const clean = String(val || '').trim().toUpperCase();
        setPendingInviteCode(clean);
        try {
          if (clean) localStorage.setItem('mp_pending_invite_code', clean);
          else localStorage.removeItem('mp_pending_invite_code');
        } catch {}
      },
      authResolved,
      isJoinModalOpen,
      setIsJoinModalOpen,
      isInviteModalOpen,
      setIsInviteModalOpen,
      isPendingRequestsModalOpen,
      setIsPendingRequestsModalOpen,
      ensureGymInviteCode,
      regenerateGymInviteCode,
      updateGymInviteSettings,
      activateFreeSoloMode,
      submitJoinRequestByPin,
      approveJoinRequest,
      rejectJoinRequest,
      requestBrowserNotificationPermission
    }}>
      {children}
    </AppContext.Provider>
  );
};

export const useApp = () => useContext(AppContext);
