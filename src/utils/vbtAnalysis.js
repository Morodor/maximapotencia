/**
 * Motor Matemático y Científico VBT (Velocity Based Training)
 * & Análisis de Potencia Neuromuscular y Saltos
 * Basado en investigaciones de:
 * - González-Badillo, Sánchez-Medina (2010): Perfiles Carga-Velocidad y MVT
 * - Jovanovic & Flanagan (2014): Aplicación práctica del VBT
 * - Sayers et al. (1999) & Harman et al. (1991): Estimación de Potencia Pico en Saltos
 * - Bosco et al. (1983): Índice de Utilización Elástica (CEA)
 * - Epley (1985), Brzycki (1993), Lander (1985): Modelos submáximos de 1RM
 */

const stripAccents = (s = '') =>
  String(s)
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();

const stripParens = (s = '') =>
  stripAccents(s)
    .replace(/\s*\(([^)]*)\)/g, (_, inner) => {
      const low = inner.trim();
      if (/\b(derecha|izquierda|right|left|unilateral|bilateral)\b/.test(low)) {
        return ` ${low}`;
      }
      return '';
    })
    .replace(/\s+/g, ' ')
    .trim();

// Alias canónicos exactos (sin coincidencias parciales que mezclen variantes)
const CANONICAL_EXERCISE_ALIASES = {
  // Sentadilla Posterior / Back Squat
  'sentadilla': '__back_squat__',
  'sentadilla trasera': '__back_squat__',
  'sentadilla posterior': '__back_squat__',
  'back squat': '__back_squat__',
  'squat': '__back_squat__',
  // Sentadilla Anterior / Front Squat
  'sentadilla anterior': '__front_squat__',
  'sentadilla frontal': '__front_squat__',
  'front squat': '__front_squat__',
  // Sentadilla de Arranque / Overhead Squat
  'sentadilla de arranque': '__overhead_squat__',
  'overhead squat': '__overhead_squat__',
  // Empujes horizontales y verticales
  'press banca': '__bench_press__',
  'press de banca': '__bench_press__',
  'bench press': '__bench_press__',
  'press militar': '__military_press__',
  'military press': '__military_press__',
  'overhead press': '__military_press__',
  // Tracciones y Peso Muerto
  'peso muerto': '__deadlift__',
  'deadlift': '__deadlift__',
  'peso muerto rumano': '__rdl__',
  'romanian deadlift': '__rdl__',
  'rdl': '__rdl__',
  'remo con barra': '__barbell_row__',
  'barbell row': '__barbell_row__',
  'dominadas': '__pullups__',
  'pull-ups': '__pullups__',
  'pull ups': '__pullups__',
  // Olímpicos
  'arranque': '__snatch__',
  'snatch': '__snatch__',
  'cargada': '__clean__',
  'clean': '__clean__',
  'envion': '__jerk__',
  'jerk': '__jerk__',
  'cargada y envion': '__clean_and_jerk__',
  'clean & jerk': '__clean_and_jerk__',
  'clean and jerk': '__clean_and_jerk__'
};

export const getCanonicalExerciseKey = (name = '') => {
  if (!name) return '';
  const base = stripParens(name);
  if (CANONICAL_EXERCISE_ALIASES[base]) return CANONICAL_EXERCISE_ALIASES[base];
  const full = stripAccents(name).replace(/\s+/g, ' ');
  if (CANONICAL_EXERCISE_ALIASES[full]) return CANONICAL_EXERCISE_ALIASES[full];
  return base || full;
};

// Normalizador estricto de nombres de ejercicios (nunca mezcla variantes como Back Squat vs Front Squat)
export const isSameExercise = (ex1, ex2) => {
  if (!ex1 || !ex2) return false;
  if (ex1 === ex2) return true;
  const k1 = getCanonicalExerciseKey(ex1);
  const k2 = getCanonicalExerciseKey(ex2);
  return Boolean(k1 && k2 && k1 === k2);
};

// Mapeo de ejercicios derivados -> levantamientos base para cálculo de %1RM cuando no existe 1RM exacto del derivado
const getBaseLiftFallbacks = (exerciseName = '') => {
  const norm = stripAccents(exerciseName).replace(/\s+/g, ' ');
  if (!norm) return [];

  // 1. Derivados de Arranque / Snatch (excluyendo Overhead Squat)
  if ((/\barranque\b|\bsnatch\b/.test(norm)) && !/sentadilla de arranque|overhead squat/.test(norm)) {
    return ['Arranque (Snatch)', 'Arranque de Potencia (Power Snatch)'];
  }

  // 2. Complejos Clean + Jerk / Cargada y Envión
  if ((/\bcargada\b|\bclean\b|\bclin\b/.test(norm)) && (/\benvion\b|\bjerk\b/.test(norm))) {
    return ['Cargada y Envión (Clean & Jerk)', 'Cargada (Clean)', 'Envión (Jerk)'];
  }

  // 3. Derivados de Cargada / Clean / Clin
  if (/\bcargada\b|\bclean\b|\bclin\b/.test(norm)) {
    return ['Cargada (Clean)', 'Cargada de Potencia (Power Clean)', 'Cargada y Envión (Clean & Jerk)'];
  }

  // 4. Derivados de Envión / Jerk / Empuje de Fuerza
  if (/\benvion\b|\bjerk\b|empuje de fuerza|push press/.test(norm)) {
    return ['Envión (Jerk)', 'Cargada y Envión (Clean & Jerk)'];
  }

  // 5. Derivados de Sentadilla Anterior / Frontal
  if (/sentadilla anterior|sentadilla frontal|front squat/.test(norm)) {
    return ['Sentadilla Anterior (Front Squat)', 'Sentadilla (Squat)'];
  }

  // 6. Derivados de Sentadilla Trasera (excluyendo unilaterales, máquinas, saltos e isométricos en pared)
  if (
    (/\bsentadilla\b|\bsquat\b/.test(norm)) &&
    !/bulgara|split|unilateral|unipodal|copa|goblet|arranque|overhead|hack|pendulo|pared|wall sit|salto|jump|multipower|smith/.test(norm)
  ) {
    return ['Sentadilla (Squat)'];
  }

  // 7. Derivados de Press Banca (con barra)
  if (
    (/press banca|press de banca|bench press|floor press|press en suelo/.test(norm)) &&
    !/mancuerna|dumbbell|maquina|machine|multipower|smith/.test(norm)
  ) {
    return ['Press Banca (Bench Press)'];
  }

  // 8. Derivados de Peso Muerto (con barra, excluyendo rumano/unipodal/mancuernas)
  if (
    (/peso muerto|deadlift/.test(norm)) &&
    !/rumano|romanian|\brdl\b|unipodal|unilateral|single-leg|mancuerna|dumbbell/.test(norm)
  ) {
    return ['Peso Muerto (Deadlift)'];
  }

  // 9. Derivados de Press Militar
  if (
    (/press militar|military press|overhead press/.test(norm)) &&
    !/mancuerna|dumbbell|maquina|machine/.test(norm)
  ) {
    return ['Press Militar (Military Press)'];
  }

  return [];
};

/**
 * Resuelve el mejor 1RM del atleta para un ejercicio.
 * Prioridad 1: coincidencia exacta canónica (isSameExercise).
 * Prioridad 2: si es un derivado (ej. Block Snatch, Pause Squat, Snatch Pull, Push Jerk),
 * usa el 1RM del levantamiento base registrado (isFallback: true).
 */
export const resolveAthlete1RM = (athleteId, exerciseName, rmRecords = []) => {
  if (!athleteId || !exerciseName || !Array.isArray(rmRecords) || rmRecords.length === 0) {
    return { weight: 0, sourceExercise: null, isFallback: false };
  }

  let exactMax = 0;
  let exactSource = null;
  for (const r of rmRecords) {
    if (r.userId !== athleteId) continue;
    if (!isSameExercise(r.exercise, exerciseName)) continue;
    const w = parseFloat(r.weight) || 0;
    if (w > exactMax) {
      exactMax = w;
      exactSource = r.exercise;
    }
  }
  if (exactMax > 0) {
    return { weight: exactMax, sourceExercise: exactSource, isFallback: false };
  }

  const fallbacks = getBaseLiftFallbacks(exerciseName);
  for (const baseName of fallbacks) {
    if (isSameExercise(baseName, exerciseName)) continue;
    let fbMax = 0;
    let fbSource = null;
    for (const r of rmRecords) {
      if (r.userId !== athleteId) continue;
      if (!isSameExercise(r.exercise, baseName)) continue;
      const w = parseFloat(r.weight) || 0;
      if (w > fbMax) {
        fbMax = w;
        fbSource = r.exercise;
      }
    }
    if (fbMax > 0) {
      return { weight: fbMax, sourceExercise: fbSource || baseName, isFallback: true };
    }
  }

  return { weight: 0, sourceExercise: null, isFallback: false };
};

// Umbrales de Velocidad Mínima (MVT o V1RM) según literatura científica (en m/s)
export const EXERCISE_MVT = {
  // Tren Inferior
  'Sentadilla (Squat)': 0.30,
  'Sentadilla': 0.30,
  'Sentadilla Trasera (Back Squat)': 0.30,
  'Sentadilla Anterior (Front Squat)': 0.30,
  'Sentadilla Frontal (Front Squat)': 0.30,
  'Sentadilla con Pausa (Pause Squat)': 0.30,
  'Sentadilla al Cajón (Box Squat)': 0.30,
  'Sentadilla Zercher (Zercher Squat)': 0.30,
  'Sentadilla Copa (Goblet Squat)': 0.35,
  'Sentadilla Dividida (Split Squat)': 0.35,
  'Sentadillas Búlgaras (Bulgarian Split Squats)': 0.35,
  'Subida al Cajón (Step Up)': 0.35,
  'Zancadas / Estocadas Atrás (Reverse Lunge)': 0.35,
  'Zancadas Caminando (Walking Lunge)': 0.35,
  'Hip Thrust': 0.25,
  'Hip Thrust en Máquina Guiada (Hip Thrust Machine)': 0.25,
  'Hip Thrust en Multipower (Smith Machine Hip Thrust)': 0.25,
  'Puente de Glúteo Unilateral (Single-Leg Hip Thrust)': 0.25,
  'Buenos Días (Good Morning)': 0.25,
  'Sentadilla Barra Baja (Low-Bar Back Squat)': 0.28,
  'Sentadilla con Barra de Seguridad (Safety Bar Squat / SSB)': 0.30,
  'Prensa de Piernas Inclinada 45° (45° Leg Press)': 0.26,
  'Prensa de Piernas Horizontal en Máquina (Horizontal Leg Press)': 0.26,
  'Prensa de Piernas Unilateral (Single-Leg Press)': 0.28,
  'Sentadilla Hack en Máquina (Hack Squat)': 0.28,
  'Sentadilla Péndulo en Máquina (Pendulum Squat)': 0.28,
  'Sentadilla con Cinturón en Máquina o Polea (Belt Squat)': 0.30,
  'Sentadilla en Multipower (Smith Machine Squat)': 0.28,

  // Tren Superior Empuje
  'Press Banca (Bench Press)': 0.17,
  'Press de Banca (Bench Press)': 0.17,
  'Press Banca': 0.17,
  'Press Banca Inclinado (Incline Bench Press)': 0.18,
  'Press Banca Agarre Cerrado (Close-Grip Bench Press)': 0.18,
  'Press Banca con Mancuernas (Dumbbell Bench Press)': 0.20,
  'Press Banca Inclinado con Mancuernas (Incline Dumbbell Press)': 0.20,
  'Press Banca Declinado (Decline Bench Press)': 0.18,
  'Press en Suelo (Floor Press)': 0.18,
  'Press de Banca en Multipower (Smith Machine Bench Press)': 0.16,
  'Press Inclinado en Multipower (Smith Machine Incline Press)': 0.17,
  'Press de Pecho en Máquina Convergente / Horizontal (Machine Chest Press)': 0.18,
  'Press de Pecho Inclinado en Máquina (Incline Machine Chest Press)': 0.19,
  'Fondos en Paralelas (Dips)': 0.22,
  'Press Militar (Military Press)': 0.19,
  'Press Militar (Overhead Press)': 0.19,
  'Press Militar': 0.19,
  'Press de Hombros Sentado con Barra (Seated Barbell Overhead Press)': 0.19,
  'Press de Hombros Sentado con Mancuernas (Seated Dumbbell Shoulder Press)': 0.21,
  'Press de Hombros en Máquina (Machine Shoulder Press)': 0.20,
  'Press de Hombros en Multipower (Smith Machine Overhead Press)': 0.19,
  'Press Landmine Unilateral (Single-Arm Landmine Press)': 0.25,
  'Press Landmine Bilateral (Two-Arm Landmine Press)': 0.24,
  'Push Press': 0.45,

  // Cadena Posterior / Tracción
  'Peso Muerto (Deadlift)': 0.15,
  'Peso Muerto': 0.15,
  'Peso Muerto Sumo (Sumo Deadlift)': 0.15,
  'Peso Muerto con Barra Hexagonal (Trap Bar Deadlift)': 0.18,
  'Peso Muerto Rumano (Romanian Deadlift)': 0.20,
  'Peso Muerto Rumano': 0.20,
  'Peso Muerto Unilateral (Single-Leg RDL)': 0.25,
  'Remo con Barra (Barbell Row)': 0.25,
  'Remo con Barra': 0.25,
  'Remo Pendlay (Pendlay Row)': 0.30,
  'Remo con Mancuerna a 1 Mano (Single-Arm Dumbbell Row)': 0.25,
  'Jalón al Pecho (Lat Pulldown)': 0.25,
  'Jalón al Pecho en Polea Alta Agarre Prono (Wide-Grip Lat Pulldown)': 0.25,
  'Jalón al Pecho Agarre Supino (Supinated / Underhand Lat Pulldown)': 0.25,
  'Jalón al Pecho Agarre Neutro / Cerrado (Close / Neutral-Grip Lat Pulldown)': 0.25,
  'Remo en Barra T / Esquina (T-Bar / Landmine Row)': 0.26,
  'Remo con Apoyo al Pecho con Mancuernas (Chest-Supported Dumbbell Row)': 0.25,
  'Remo en Polea Baja Sentado (Seated Cable Row)': 0.25,
  'Remo Sentado en Máquina con Apoyo al Pecho (Chest-Supported Machine Row)': 0.24,
  'Remo Convergente / Hammer en Máquina (Iso-Lateral Plate-Loaded Row)': 0.24,
  'Peso Muerto Piernas Semi-Rígidas (Stiff-Legged Deadlift)': 0.18,
  'Peso Muerto desde Bloques / Rack (Rack Pull)': 0.16,
  'Peso Muerto desde Déficit (Deficit Deadlift)': 0.15,
  'Dominadas (Pull-ups)': 0.20,
  'Dominadas': 0.20,
  'Dominadas Supinas (Chin-ups)': 0.20,

  // Balísticos con Carga
  'Sentadilla con Salto (Jump Squat)': 0.85,
  'Salto con Barra Hexagonal (Trap Bar Jump)': 0.85,
  'Subida al Cajón Explosiva (Explosive Step Up)': 0.80,
  'Kettlebell Swing (Ruso / Explosivo)': 0.90,
  'Lanzamiento en Banco / Multipower (Bench Throw)': 0.80,

  // Derivados Halterofilia & DLP
  'Arranque (Snatch)': 0.85,
  'Arranque Colgante (Hang Snatch)': 0.80,
  'Arranque de Potencia (Power Snatch)': 0.80,
  'Arranque de Potencia Colgante (Hang Power Snatch)': 0.80,
  'Arranque de Fuerza (Muscle Snatch)': 0.85,
  'Arranque de Fuerza Sentado (Seated Muscle Snatch)': 0.80,
  'Arranque de Fuerza en Sentadilla Profunda (Deep-Squat Muscle Snatch)': 0.75,
  'Arranque desde Suspensión / sin Salto (Tall Snatch)': 0.85,
  'Arranque desde Déficit (Deficit Snatch)': 0.85,
  'Arranque con Pausa en Rodillas (Pause Snatch)': 0.80,
  'Arranque con Mancuerna (Dumbbell Snatch)': 0.85,
  'Cargada (Clean)': 0.80,
  'Cargada Colgante (Hang Clean)': 0.75,
  'Cargada de Potencia (Power Clean)': 0.75,
  'Cargada de Potencia Colgante (Hang Power Clean)': 0.75,
  'Cargada de Fuerza (Muscle Clean)': 0.75,
  'Cargada desde Déficit (Deficit Clean)': 0.80,
  'Cargada con Pausa en Rodillas (Pause Clean)': 0.75,
  'Cargada con Mancuerna (Dumbbell Clean)': 0.75,
  'Encogimiento con Salto (Jump Shrug / Mid-Thigh Pull)': 0.85,
  'Envión (Jerk)': 0.75,
  'Push Jerk': 0.70,
  'Split Jerk': 0.75,
  'Power Jerk': 0.75,
  'Push Press': 0.40,
  'Push Press tras Nuca (Behind the Neck Push Press)': 0.40,
  'Envión tras Nuca (Behind the Neck Jerk)': 0.75,
  'Sentadilla de Arranque (Overhead Squat)': 0.35,
  'Balance de Arranque (Snatch Balance)': 0.80,
  'Tirones de Arranque (Snatch Pulls)': 0.65,
  'Tirón de Arranque (Snatch Pull)': 0.65,
  'Tirón Alto de Arranque (Snatch High Pull)': 0.70,
  'Tirones de Cargada (Clean Pulls)': 0.60,
  'Tirón de Envión (Clean Pull)': 0.60,
  'Tirón Alto de Cargada (Clean High Pull)': 0.65,

  // Complexes / Combinados (DLP)
  'Cargada y Envión (Clean & Jerk)': 0.80,
  'Clean & Jerk': 0.80,
  'Complex: Cargada + Sentadilla Frontal + Envión (Clean + Front Squat + Jerk)': 0.75,
  'Complex: Cargada de Potencia + Push Press (Power Clean + Push Press)': 0.65,
  'Complex: Cargada de Potencia + Push Jerk (Power Clean + Push Jerk)': 0.75,
  'Complex: Cargada de Potencia + Sentadilla Frontal (Power Clean + Front Squat)': 0.60,
  'Complex: Tirón de Cargada + Cargada de Potencia (Clean Pull + Power Clean)': 0.70,
  'Complex: Tirón de Cargada + Cargada Colgante (Clean Pull + Hang Clean)': 0.70,
  'Complex: Cargada Colgante + Cargada (Hang Clean + Clean)': 0.75,
  'Complex: Arranque de Potencia + Sentadilla de Arranque (Power Snatch + Overhead Squat)': 0.70,
  'Complex: Tirón de Arranque + Arranque de Potencia (Snatch Pull + Power Snatch)': 0.75,
  'Complex: Tirón de Arranque + Arranque Colgante (Snatch Pull + Hang Snatch)': 0.75,
  'Complex: Arranque Colgante + Arranque (Hang Snatch + Snatch)': 0.80,
  'Complex: Push Press + Split Jerk': 0.60,
  'Complex: Sentadilla Frontal + Push Press (Thruster / Front Squat + Push Press)': 0.40,
  'Complex: Peso Muerto Rumano + Remo con Barra (RDL + Barbell Row)': 0.25,

  // Default de seguridad si no está en la lista
  'DEFAULT': 0.25
};

export const getMVTForExercise = (exerciseName = '') => {
  if (!exerciseName) return EXERCISE_MVT['DEFAULT'];
  const exactMatch = Object.keys(EXERCISE_MVT).find(k => isSameExercise(k, exerciseName));
  if (exactMatch) return EXERCISE_MVT[exactMatch];
  const low = stripAccents(exerciseName);
  const fuzzyMatch = Object.keys(EXERCISE_MVT).find(k => {
    const ck = stripParens(k);
    return ck && ck !== 'default' && (low.includes(ck) || ck.includes(low));
  });
  if (fuzzyMatch) return EXERCISE_MVT[fuzzyMatch];
  if (low.startsWith('complex:')) return 0.70;
  return EXERCISE_MVT['DEFAULT'];
};

/**
 * Zonas de Velocidad según objetivo neuro-muscular (González-Badillo)
 */
export const VELOCITY_ZONES = [
  { name: 'Fuerza Máxima', min: 0.0, max: 0.50, color: '#ef4444', desc: '> 85% 1RM • Tensión mecánica máxima' },
  { name: 'Fuerza-Velocidad', min: 0.50, max: 0.75, color: '#f97316', desc: '70% - 85% 1RM • Cargas altas a máxima aceleración' },
  { name: 'Potencia Máxima', min: 0.75, max: 1.00, color: '#eab308', desc: '50% - 70% 1RM • Pico de producción de potencia (Watts)' },
  { name: 'Velocidad-Fuerza', min: 1.00, max: 1.30, color: '#3b82f6', desc: '35% - 50% 1RM • Velocidad dominante con carga media-ligera' },
  { name: 'Velocidad / Balístico', min: 1.30, max: 2.50, color: '#10b981', desc: '< 35% 1RM • Máxima tasa de desarrollo de fuerza (RFD)' }
];

export const getVelocityZone = (velocity) => {
  const v = parseFloat(velocity);
  if (isNaN(v)) return null;
  return VELOCITY_ZONES.find(z => v >= z.min && v < z.max) || VELOCITY_ZONES[VELOCITY_ZONES.length - 1];
};

/**
 * Calcula la regresión lineal para pares Carga (kg) vs. Velocidad (m/s)
 * Ecuación: V = slope * Load + intercept
 * 1RM = (MVT - intercept) / slope
 */
export const calculateVBTRegression = (points, mvt = 0.30) => {
  const validPoints = (points || [])
    .map(p => ({
      load: parseFloat(p.load || p.weight || p.x),
      velocity: parseFloat(p.velocity || p.vel || p.y)
    }))
    .filter(p => !isNaN(p.load) && p.load > 0 && !isNaN(p.velocity) && p.velocity > 0);

  if (validPoints.length < 2) {
    return {
      valid: false,
      reason: 'Se necesitan al menos 2 series con cargas distintas y su velocidad media para calcular el perfil VBT.',
      pointsCount: validPoints.length
    };
  }

  const n = validPoints.length;
  let sumX = 0, sumY = 0, sumXY = 0, sumX2 = 0, sumY2 = 0;

  for (const p of validPoints) {
    sumX += p.load;
    sumY += p.velocity;
    sumXY += p.load * p.velocity;
    sumX2 += p.load * p.load;
    sumY2 += p.velocity * p.velocity;
  }

  const denominatorX = n * sumX2 - sumX * sumX;
  if (denominatorX === 0) {
    return {
      valid: false,
      reason: 'Todas las mediciones tienen la misma carga. Prueba con al menos 2 cargas incrementales.',
      pointsCount: n
    };
  }

  const slope = (n * sumXY - sumX * sumY) / denominatorX;
  const intercept = (sumY - slope * sumX) / n;

  // Coeficiente de correlación y R²
  const denominatorY = n * sumY2 - sumY * sumY;
  const correlation = denominatorY > 0 ? (n * sumXY - sumX * sumY) / Math.sqrt(denominatorX * denominatorY) : 0;
  const r2 = Math.min(1, Math.max(0, correlation * correlation));

  let estimated1RM = null;
  if (slope < 0) {
    const raw1RM = (mvt - intercept) / slope;
    if (raw1RM > 0) {
      estimated1RM = Math.round(raw1RM * 10) / 10;
    }
  }

  // Puntos de la recta de regresión
  const minLoad = Math.max(0, Math.min(...validPoints.map(p => p.load)) * 0.8);
  const maxLoad = Math.max(estimated1RM ? estimated1RM * 1.05 : 100, Math.max(...validPoints.map(p => p.load)) * 1.15);

  const regressionLine = [
    { x: Math.round(minLoad), y: Math.max(0, Math.round((slope * minLoad + intercept) * 100) / 100) },
    { x: Math.round(estimated1RM || maxLoad), y: mvt }
  ];

  return {
    valid: true,
    pointsCount: n,
    slope: Math.round(slope * 10000) / 10000,
    intercept: Math.round(intercept * 100) / 100,
    r2: Math.round(r2 * 1000) / 1000,
    r2Percentage: Math.round(r2 * 100),
    quality: r2 >= 0.95 ? 'Excelente (Estándar Oro)' : r2 >= 0.85 ? 'Buena' : 'Moderada (Dispersión alta)',
    estimated1RM,
    mvtUsed: mvt,
    points: validPoints,
    regressionLine
  };
};

/**
 * -------------------------------------------------------------
 * FÓRMULAS DE POTENCIA Y SALTO VERTICAL (Bosco, Sayers, Harman)
 * -------------------------------------------------------------
 */

/**
 * Calcula la altura del salto vertical a partir del tiempo de vuelo (en ms o s)
 * h = (g * t^2) / 8  = 1.22625 * t^2 (m)
 */
export const calculateJumpHeightFromFlightTime = (flightTimeSeconds) => {
  const t = parseFloat(flightTimeSeconds);
  if (isNaN(t) || t <= 0) return 0;
  const heightMeters = (9.81 * Math.pow(t, 2)) / 8;
  return Math.round(heightMeters * 1000) / 10; // en cm con 1 decimal
};

/**
 * Potencia Pico en Salto Vertical (Sayers et al., 1999)
 * Peak Power (W) = 60.7 * JumpHeight(cm) + 45.3 * BodyWeight(kg) - 2055
 */
export const calculateSayersPeakPower = (jumpHeightCm, bodyWeightKg) => {
  const h = parseFloat(jumpHeightCm);
  const bw = parseFloat(bodyWeightKg);
  if (isNaN(h) || h <= 0 || isNaN(bw) || bw <= 0) return 0;
  const watts = 60.7 * h + 45.3 * bw - 2055;
  return Math.max(0, Math.round(watts));
};

/**
 * Potencia Pico en Salto Vertical (Harman et al., 1991)
 * Peak Power (W) = 61.9 * JumpHeight(cm) + 36.0 * BodyWeight(kg) + 1822
 */
export const calculateHarmanPeakPower = (jumpHeightCm, bodyWeightKg) => {
  const h = parseFloat(jumpHeightCm);
  const bw = parseFloat(bodyWeightKg);
  if (isNaN(h) || h <= 0 || isNaN(bw) || bw <= 0) return 0;
  const watts = 61.9 * h + 36.0 * bw + 1822;
  return Math.max(0, Math.round(watts));
};

/**
 * Índice de Utilización Elástica (Bosco, 1983)
 * IE (%) = ((CMJ - SJ) / SJ) * 100
 */
export const calculateElasticityIndex = (cmjHeightCm, sjHeightCm) => {
  const cmj = parseFloat(cmjHeightCm);
  const sj = parseFloat(sjHeightCm);
  if (isNaN(cmj) || cmj <= 0 || isNaN(sj) || sj <= 0) return null;
  const ie = ((cmj - sj) / sj) * 100;
  return Math.round(ie * 10) / 10;
};

/**
 * -------------------------------------------------------------
 * FÓRMULAS DE 1RM SUBMÁXIMO (Epley, Brzycki, Lander, etc.)
 * -------------------------------------------------------------
 */
export const calculateSubmaximal1RM = (weight, reps) => {
  const w = parseFloat(weight);
  const r = parseInt(reps, 10);
  if (isNaN(w) || w <= 0 || isNaN(r) || r <= 0) return null;

  if (r === 1) {
    return {
      epley: w,
      brzycki: w,
      lander: w,
      lombardi: w,
      oConner: w,
      consensus: w
    };
  }

  // Fórmulas
  const epley = w * (1 + r / 30);
  const brzycki = r < 37 ? w * (36 / (37 - r)) : w;
  const lander = (100 * w) / (101.3 - 2.67123 * r);
  const lombardi = w * Math.pow(r, 0.10);
  const oConner = w * (1 + 0.025 * r);

  const values = [epley, brzycki, lander, lombardi, oConner].filter(v => v > 0 && !isNaN(v));
  const consensus = values.reduce((a, b) => a + b, 0) / values.length;

  return {
    epley: Math.round(epley * 10) / 10,
    brzycki: Math.round(brzycki * 10) / 10,
    lander: Math.round(lander * 10) / 10,
    lombardi: Math.round(lombardi * 10) / 10,
    oConner: Math.round(oConner * 10) / 10,
    consensus: Math.round(consensus * 10) / 10
  };
};

/**
 * -------------------------------------------------------------
 * DIAGNÓSTICO Y COMENTARIOS CIENTÍFICOS AUTOMATIZADOS (AI COACH)
 * -------------------------------------------------------------
 */
export const generateScientificDiagnostic = ({ regression, real1RM, athlete, exerciseName = 'Ejercicio' }) => {
  if (!regression || !regression.valid) {
    return {
      hasData: false,
      headline: 'Datos Insuficientes para Diagnóstico',
      status: 'pending',
      color: '#94a3b8',
      summary: 'Se requieren al menos 2 series con cargas progresivas y su velocidad media para generar el análisis biomecánico.',
      recommendations: [
        'Realiza una serie con carga ligera (~40-50% 1RM) a máxima aceleración.',
        'Realiza una serie con carga media-alta (~70-80% 1RM) respetando 3 minutos de descanso.'
      ]
    };
  }

  const { slope, r2, estimated1RM } = regression;
  const absSlope = Math.abs(slope);

  let profileType = 'equilibrado';
  let profileComment = '';
  let recommendations = [];

  // 1. Análisis de Pendiente (Fuerza vs Velocidad)
  if (absSlope >= 0.014) {
    profileType = 'deficit_fuerza';
    profileComment = `Perfil con caída acusada de velocidad (pendiente: ${slope} m/s/kg). El atleta desacelera notablemente al incrementar el peso, lo que evidencia un déficit de fuerza máxima neural.`;
    recommendations.push('Priorizar adaptaciones neurales con cargas > 80% 1RM (1-4 reps) a máxima intención concéntrica.');
    recommendations.push('Incorporar trabajo isométrico en el punto de estancamiento (sticking point).');
  } else if (absSlope <= 0.0075) {
    profileType = 'deficit_velocidad';
    profileComment = `Perfil plano y resistente (pendiente: ${slope} m/s/kg). El atleta posee sólida base estructural de fuerza, pero le cuesta aplicar fuerza explosiva a altas velocidades con cargas ligeras.`;
    recommendations.push('Entrenar en la zona de Potencia Máxima y Velocidad (45-65% 1RM) con feedback inmediato en pantalla.');
    recommendations.push('Limitar la fatiga de la serie: suspender el set al registrar una pérdida de velocidad > 10%.');
  } else {
    profileType = 'equilibrado';
    profileComment = `Perfil Óptimo y Equilibrado (pendiente: ${slope} m/s/kg). Existe una transferencia armónica entre la fuerza base y la velocidad de desplazamiento de la barra.`;
    recommendations.push('Mantener distribución ondulante de cargas (días de potencia al 60% y días de fuerza al 85%).');
  }

  // 2. Análisis de Consistencia R²
  let r2Comment = '';
  if (r2 >= 0.95) {
    r2Comment = `Ajuste lineal de precisión excelente (R² = ${Math.round(r2 * 100)}%). El atleta ejecutó cada repetición con máxima intención volitiva, lo que garantiza que el 1RM estimado tiene un error inferior al 2%.`;
  } else if (r2 >= 0.85) {
    r2Comment = `Ajuste lineal bueno (R² = ${Math.round(r2 * 100)}%). Perfil representativo para la autoregulación de la carga del día.`;
  } else {
    r2Comment = `Dispersión moderada en la curva (R² = ${Math.round(r2 * 100)}%). Se recomienda asegurar pausas de descanso completas (3-5 min) y evitar desaceleraciones prematuras antes del bloqueo.`;
  }

  // 3. Comparativa 1RM Estimado vs Real
  let readinessComment = '';
  let readinessStatus = 'normal';
  if (real1RM && estimated1RM) {
    const diff = estimated1RM - real1RM;
    if (diff >= 3.0) {
      readinessStatus = 'fresh';
      readinessComment = `🚀 Estado Óptimo / Día Pico: El 1RM diario estimado (${estimated1RM} kg) supera el récord histórico (${real1RM} kg) en +${diff.toFixed(1)} kg. El sistema neuromuscular está en condiciones óptimas para registrar una nueva marca personal.`;
      recommendations.unshift(`¡Día propicio para buscar récord personal! El sistema nervioso está fresco.`);
    } else if (diff <= -5.0) {
      readinessStatus = 'fatigued';
      readinessComment = `⚠️ Fatiga Neuromuscular Acumulada: El 1RM diario (${estimated1RM} kg) está ${Math.abs(diff).toFixed(1)} kg por debajo del récord histórico (${real1RM} kg). La velocidad de ejecución está deprimida.`;
      recommendations.unshift('Se sugiere reducir el volumen de la sesión o entrenar por velocidad conservadora (RIR 2-3).');
    } else {
      readinessStatus = 'stable';
      readinessComment = `Marcas estables y en rango esperado: 1RM estimado (${estimated1RM} kg) alineado con su récord actual (${real1RM} kg).`;
    }
  }

  return {
    hasData: true,
    headline: readinessStatus === 'fresh' 
      ? 'Día Pico Neuromuscular (Potencial de PR)' 
      : readinessStatus === 'fatigued'
        ? 'Alerta de Fatiga Neuromuscular'
        : 'Perfil VBT Validado',
    status: readinessStatus,
    color: readinessStatus === 'fresh' ? '#10b981' : readinessStatus === 'fatigued' ? '#f59e0b' : '#38bdf8',
    profileType,
    profileComment,
    r2Comment,
    readinessComment,
    recommendations
  };
};
