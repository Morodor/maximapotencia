export const DEPRECATED_DUPLICATE_EXERCISES = [
  { category: 'Balístico Explosivo', name: 'Lanzamiento Frontal de Balón Medicinal desde Pecho (Med Ball Chest Pass)' },
  { category: 'Balístico Explosivo', name: 'Lanzamiento Lateral de Balón Medicinal con Giro (Rotational Med Ball Throw)' },
  { category: 'Ley de Hill (Fuerza)', name: 'Sentadilla Búlgara con Mancuernas o Barra (Bulgarian Split Squat)' },
  { category: 'Ley de Hill (Fuerza)', name: 'Peso Muerto Rumano Unipodal (Single-Leg Romanian Deadlift)' },
  { category: 'Ley de Hill (Fuerza)', name: 'Jalón al Pecho (Lat Pulldown)' }
];

export const DEFAULT_EXERCISES_DATA = {
  'Balístico Explosivo': [
    { name: 'Abalakov', family: 'Saltos Verticales y Pliometría', description: 'Salto vertical con contramovimiento y balanceo de brazos (Abalakov Jump), midiendo la diferencia entre el alcance máximo de pie y el punto más alto alcanzado en el salto.', requiresVelocity: false },
    { name: 'Arrastre de Trineo (Sled Pull)', family: 'Potencia con Carga y Trineo', description: 'Tracción explosiva o de fuerza-velocidad arrastrando un trineo lastrado hacia atrás o con arnés, clave para aceleración y cadena posterior.', requiresVelocity: true },
    { name: 'Azote de Balón Medicinal (Med Ball Slam)', family: 'Lanzamientos (Balón / KB)', description: 'Lanzamiento vertical explosivo del balón medicinal contra el suelo involucrando triple extensión, core y dorsal ancho.', requiresVelocity: true },
    { name: 'Drop Jump', family: 'Saltos Verticales y Pliometría', description: 'Salto pliométrico reactivo (Drop Jump): dejarse caer desde un cajón e inmediatamente despegar lo más alto y rápido posible minimizando el tiempo de contacto.', requiresVelocity: false },
    { name: 'Empuje de Trineo (Sled Push)', family: 'Potencia con Carga y Trineo', description: 'Aceleración horizontal empujando un trineo lastrado con inclinación de tronco de sprint. Desarrolla aplicación de fuerza horizontal.', requiresVelocity: true },
    { name: 'Flexiones Pliométricas (Plyo Push-ups)', family: 'Potencia con Carga y Trineo', description: 'Flexión de pecho realizada con tal explosividad que las manos se despegan del suelo. Desarrolla la potencia del tren superior.', requiresVelocity: false },
    { name: 'Kettlebell Swing (Ruso / Explosivo)', family: 'Potencia con Carga y Trineo', description: 'Extensión explosiva de cadera proyectando la pesa rusa hasta la altura del pecho. Mejora la potencia de cadena posterior y tasa de desarrollo de fuerza.', requiresVelocity: true },
    { name: 'Lanzamiento Balón Medicinal', family: 'Lanzamientos (Balón / KB)', description: 'Lanzamiento explosivo de balón medicinal (Medicine Ball Throw) hacia adelante o hacia arriba para evaluar potencia balística.', requiresVelocity: true },
    { name: 'Lanzamiento Balón Medicinal Hacia Atrás (Overhead Back Throw)', family: 'Lanzamientos (Balón / KB)', description: 'Lanzamiento explosivo de balón medicinal por encima de la cabeza hacia atrás, evaluando la potencia global de triple extensión.', requiresVelocity: true },
    { name: 'Lanzamiento Balón Rotacional (Derecha)', family: 'Lanzamientos (Balón / KB)', description: 'Lanzamiento explosivo rotando la cadera y el torso hacia la DERECHA (Rotational Med Ball Throw - Right).', requiresVelocity: true },
    { name: 'Lanzamiento Balón Rotacional (Izquierda)', family: 'Lanzamientos (Balón / KB)', description: 'Lanzamiento explosivo rotando la cadera y el torso hacia la IZQUIERDA (Rotational Med Ball Throw - Left).', requiresVelocity: true },
    { name: 'Lanzamiento en Banco / Multipower (Bench Throw)', family: 'Lanzamientos (Balón / KB)', description: 'Empuje balístico en banco soltando la barra al final de la fase concéntrica para eliminar la desaceleración y maximizar la potencia de tren superior.', requiresVelocity: true },
    { name: 'Lanzamiento Kettlebell Hacia Adelante (KB Squat Throw)', family: 'Lanzamientos (Balón / KB)', description: 'Lanzamiento explosivo de pesa rusa hacia adelante desde posición de sentadilla, midiendo proyección horizontal y triple extensión.', requiresVelocity: true },
    { name: 'Lanzamiento Kettlebell Hacia Atrás', family: 'Lanzamientos (Balón / KB)', description: 'Lanzamiento por encima de la cabeza hacia atrás (Backward Overhead KB Throw), buscando máxima distancia de triple extensión.', requiresVelocity: true },
    { name: 'Pase de Pecho con Balón Medicinal (Med Ball Chest Pass)', family: 'Lanzamientos (Balón / KB)', description: 'Empuje horizontal explosivo desde el pecho proyectando el balón a máxima velocidad. Evalúa potencia de empuje de tren superior.', requiresVelocity: true },
    { name: 'Pogo Jumps (Reactividad de Tobillo)', family: 'Saltos Verticales y Pliometría', description: 'Saltos verticales continuos con rodillas casi extendidas y mínimo tiempo de contacto en el suelo para entrenar rigidez tendinosa y reactividad del tobillo.', requiresVelocity: false },
    { name: 'Salto CMJ', family: 'Saltos Verticales y Pliometría', description: 'Salto vertical con Contramovimiento (Countermovement Jump). Flexión rápida seguida de extensión explosiva.', requiresVelocity: false },
    { name: 'Salto CMJ Pierna Derecha', family: 'Saltos Verticales y Pliometría', description: 'Salto vertical con contramovimiento ejecutado únicamente con la pierna DERECHA (Single-Leg CMJ Right) para evaluar potencia unilateral y asimetrías.', requiresVelocity: false },
    { name: 'Salto CMJ Pierna Izquierda', family: 'Saltos Verticales y Pliometría', description: 'Salto vertical con contramovimiento ejecutado únicamente con la pierna IZQUIERDA (Single-Leg CMJ Left) para evaluar potencia unilateral y asimetrías.', requiresVelocity: false },
    { name: 'Salto con Barra Hexagonal (Trap Bar Jump)', family: 'Potencia con Carga y Trineo', description: 'Salto vertical balístico sujetando una barra hexagonal con carga ligera a moderada. Optimiza la zona de máxima potencia mecánica.', requiresVelocity: true },
    { name: 'Salto de Aproximación de Vóleibol (Spike Approach Jump)', family: 'Saltos Verticales y Pliometría', description: 'Salto vertical máximo tras carrera de aproximación y batida de ataque (Approach Vertical Jump), específico para transferencia en vóleibol.', requiresVelocity: false },
    { name: 'Salto de Bloqueo de Vóleibol (Block Jump)', family: 'Saltos Verticales y Pliometría', description: 'Salto vertical desde posición de guardia frente a red sin carrera de aproximación, midiendo explosividad reactiva de bloqueo.', requiresVelocity: false },
    { name: 'Salto Horizontal', family: 'Saltos Horizontales y Unilaterales', description: 'Salto de longitud a pies juntos desde posición estática (Standing Broad Jump).', requiresVelocity: false },
    { name: 'Triple Salto Horizontal (Triple Broad Jump)', family: 'Saltos Horizontales y Unilaterales', description: 'Tres saltos horizontales continuos encadenados buscando máxima distancia total y capacidad elástica horizontal.', requiresVelocity: false },
    { name: 'Salto Horizontal Pierna Derecha', family: 'Saltos Horizontales y Unilaterales', description: 'Salto horizontal despegando y aterrizando con pierna DERECHA (Single-Leg Broad Jump Right).', requiresVelocity: false },
    { name: 'Salto Horizontal Pierna Izquierda', family: 'Saltos Horizontales y Unilaterales', description: 'Salto horizontal despegando y aterrizando con pierna IZQUIERDA (Single-Leg Broad Jump Left).', requiresVelocity: false },
    { name: 'Salto SJ', family: 'Saltos Verticales y Pliometría', description: 'Salto desde sentadilla estática a 90° sin contramovimiento previo (Squat Jump). Evalúa fuerza concéntrica explosiva pura.', requiresVelocity: false },
    { name: 'Saltos al Cajón (Box Jump)', family: 'Saltos Verticales y Pliometría', description: 'Salto explosivo aterrizando suavemente sobre un cajón.', requiresVelocity: false },
    { name: 'Saltos de Vallas (Hurdle Hops)', family: 'Saltos Verticales y Pliometría', description: 'Saltos pliométricos encadenados superando vallas con rebote rápido, enfocados en índice de fuerza reactiva (RSI).', requiresVelocity: false },
    { name: 'Saltos Divididos Pliométricos (Split Squat Jumps)', family: 'Saltos Horizontales y Unilaterales', description: 'Salto explosivo desde posición de zancada alternando o manteniendo la posición en el aire para potencia unilateral de tren inferior.', requiresVelocity: false },
    { name: 'Saltos Laterales (Skater Jumps)', family: 'Saltos Horizontales y Unilaterales', description: 'Desplazamientos pliométricos laterales de una pierna a otra con aterrizaje estable. Mejora potencia en plano frontal y cambios de dirección.', requiresVelocity: false },
    { name: 'Sentadilla con Salto (Jump Squat)', family: 'Potencia con Carga y Trineo', description: 'Sentadilla balística con barra o chaleco buscando máximo despegue vertical sin frenar la fase concéntrica.', requiresVelocity: true },
    { name: 'Sprints', family: 'Potencia con Carga y Trineo', description: 'Carreras de corta distancia a máxima velocidad para aceleración lineal (Linear Sprints 10m–30m).', requiresVelocity: true },
    { name: 'Lanzamiento de Balón Medicinal Hacia Arriba / Vertical (Vertical Med Ball Throw)', family: 'Lanzamientos (Balón / KB)', description: 'Lanzamiento explosivo vertical hacia arriba con triple extensión buscando máxima altura y velocidad de salida sin impacto de aterrizaje.', requiresVelocity: true },
    { name: 'Subida al Cajón Explosiva (Explosive Step Up)', family: 'Potencia con Carga y Trineo', description: 'Impulso unilateral explosivo desde un pie apoyado en el cajón buscando despegue vertical de la cadera y rodilla libre.', requiresVelocity: true },
    { name: 'Subida al Cajón Rápida sin Salto (Fast Step-Up — Sin Impacto)', family: 'Potencia con Carga y Trineo', description: 'Subida unilateral explosiva a un cajón manteniendo el pie de apoyo firme y evitando impulsarse con la pierna trasera ni aterrizar con impacto articular.', requiresVelocity: true }
  ],
  'DLP (Derivados del Levantamiento Olímpico)': [
    // --- FAMILIA: ARRANQUE (SNATCH) ---
    {
      name: 'Arranque (Snatch)',
      family: 'Arranque (Snatch)',
      startPos: 'Suelo (discos apoyados)',
      catchPos: 'Sentadilla profunda',
      keyDiff: 'Es el levantamiento completo oficial: sale desde el suelo y se recibe abajo en sentadilla profunda (a diferencia del Power Snatch que se recibe parcial).',
      description: 'Levantamiento olímpico completo desde el suelo hasta bloqueo sobre la cabeza en un solo tiempo, recibiendo la barra en sentadilla profunda.',
      requiresVelocity: true
    },
    {
      name: 'Arranque Colgante (Hang Snatch)',
      family: 'Arranque (Snatch)',
      startPos: 'Colgante sobre rodillas (muslo)',
      catchPos: 'Sentadilla profunda',
      keyDiff: 'Elimina el primer tirón desde el suelo: inicia con la barra colgando sobre las rodillas y se recibe en sentadilla profunda.',
      description: 'Variante técnica iniciada con la barra suspendida sobre las rodillas para enfatizar el segundo tirón y la entrada rápida en sentadilla profunda.',
      requiresVelocity: true
    },
    {
      name: 'Arranque Colgante por Debajo de Rodillas (Below Knee Hang Snatch)',
      family: 'Arranque (Snatch)',
      startPos: 'Colgante bajo rodillas (espinilla alta)',
      catchPos: 'Sentadilla profunda',
      keyDiff: 'Más exigente que el Hang Snatch sobre rodillas: obliga a mantener la espalda tensa mientras rodeas las rodillas antes de acelerar en el muslo.',
      description: 'Snatch iniciado justo por debajo de las rótulas, trabajando el paso limpio de rodillas, la tensión dorsal y la transición al segundo tirón.',
      requiresVelocity: true
    },
    {
      name: 'Arranque de Potencia (Power Snatch)',
      family: 'Arranque (Snatch)',
      startPos: 'Suelo (discos apoyados)',
      catchPos: 'Sentadilla parcial (muslos > 90°)',
      keyDiff: 'Sale desde el suelo igual que el Snatch completo, pero se recibe arriba en cuarto de sentadilla (>90°), exigiendo mayor altura y velocidad pico de barra.',
      description: 'Snatch desde el suelo recibido en sentadilla parcial (muslos por encima de la paralela), priorizando altura de tirón y velocidad pico.',
      requiresVelocity: true
    },
    {
      name: 'Arranque de Potencia Colgante (Hang Power Snatch)',
      family: 'Arranque (Snatch)',
      startPos: 'Colgante sobre rodillas',
      catchPos: 'Sentadilla parcial (muslos > 90°)',
      keyDiff: 'Combina salida colgante (sin primer tirón) + recepción parcial alta: máxima producción de potencia explosiva con menor demanda técnica que el Snatch completo.',
      description: 'Snatch iniciado desde muslos con recepción parcial sobre 90°. Derivado clave de potencia neuromuscular en deportes de salto y velocidad.',
      requiresVelocity: true
    },
    {
      name: 'Arranque desde Bloques (Block Snatch)',
      family: 'Arranque (Snatch)',
      startPos: 'Bloques / tacos (sobre rodilla o medio muslo)',
      catchPos: 'Sentadilla profunda',
      keyDiff: 'A diferencia del Hang Snatch, la barra parte muerta sobre bloques o tacos (sin reflejo excéntrico previo), aislando la extensión explosiva y reduciendo el desgaste lumbar.',
      description: 'Snatch desde tacos o bloques apoyados a altura de rodillas o muslo, eliminando el despegue desde el suelo y el reflejo de estiramiento.',
      requiresVelocity: true
    },
    {
      name: 'Arranque de Potencia desde Bloques (Block Power Snatch)',
      family: 'Arranque (Snatch)',
      startPos: 'Bloques (rodilla o medio muslo)',
      catchPos: 'Sentadilla parcial (muslos > 90°)',
      keyDiff: 'Igual que el Block Snatch (salida muerta desde bloques), pero recibido arriba en sentadilla parcial para máxima tasa de desarrollo de fuerza (RFD).',
      description: 'Snatch desde bloques estáticos con recepción parcial por encima de la paralela, enfocado en aceleración vertical concéntrica pura.',
      requiresVelocity: true
    },
    {
      name: 'Arranque con Pausa en Rodillas (Pause Snatch)',
      family: 'Arranque (Snatch)',
      startPos: 'Suelo + pausa 2 s en rodillas',
      catchPos: 'Sentadilla profunda',
      keyDiff: 'Interrumpe el tirón con una pausa estática de 2 segundos en las rodillas para corregir ángulos de espalda y evitar jalar anticipadamente con los brazos.',
      description: 'Snatch desde el suelo con pausa isométrica de 2 segundos a la altura de las rodillas para consolidar postura, equilibrio en el pie y paso de barra.',
      requiresVelocity: true
    },
    {
      name: 'Arranque desde Déficit (Deficit Snatch)',
      family: 'Arranque (Snatch)',
      startPos: 'Suelo sobre tarima (+2 a 5 cm)',
      catchPos: 'Sentadilla profunda',
      keyDiff: 'El atleta se para sobre una elevación de 2–5 cm, alargando el primer tirón y obligando a empujar más tiempo con las piernas desde abajo.',
      description: 'Snatch ejecutado de pie sobre una plataforma elevada para prolongar el recorrido del primer tirón y fortalecer el despegue desde el suelo.',
      requiresVelocity: true
    },
    {
      name: 'Arranque de Fuerza (Muscle Snatch)',
      family: 'Arranque (Snatch)',
      startPos: 'Suelo o colgante',
      catchPos: 'De pie (SIN segunda flexión de piernas)',
      keyDiff: 'A diferencia del Power Snatch, NO hay rebote ni flexión de rodillas al recibir: extiendes piernas una vez y rotas/empujas la barra continuo con brazos hasta bloquear.',
      description: 'Elevación continua de snatch hasta bloqueo sobre la cabeza sin volver a flexionar las rodillas en la recepción. Fortalece tirón alto y rotación de codos.',
      requiresVelocity: true
    },
    {
      name: 'Arranque de Fuerza Sentado (Seated Muscle Snatch)',
      family: 'Arranque (Snatch)',
      startPos: 'Sentado en banco/cajón (muslos)',
      catchPos: 'Sentado (brazos bloqueados arriba)',
      keyDiff: 'Anula por completo el impulso de piernas para aislar la fuerza de espalda alta, tirón vertical de codos y velocidad de rotación de muñecas.',
      description: 'Muscle Snatch ejecutado sentado en banco o cajón para eliminar la ayuda del tren inferior y aislar el tirón alto y empuje sobre la cabeza.',
      requiresVelocity: true
    },
    {
      name: 'Arranque de Fuerza en Sentadilla Profunda (Deep-Squat Muscle Snatch)',
      family: 'Arranque (Snatch)',
      startPos: 'Sentadilla profunda estática',
      catchPos: 'Sentadilla profunda (bloqueo arriba)',
      keyDiff: 'A diferencia del Muscle Snatch de pie, todo el movimiento ocurre abajo en sentadilla profunda, exigiendo movilidad torácica extrema y estabilidad escapular.',
      description: 'Variante técnica ejecutada permaneciendo en sentadilla profunda para desarrollar movilidad torácica, fuerza de espalda alta y solidez en recepción.',
      requiresVelocity: true
    },
    {
      name: 'Arranque desde Suspensión / sin Salto (Tall Snatch)',
      family: 'Arranque (Snatch)',
      startPos: 'De pie erguido en cadera (SIN dip)',
      catchPos: 'Sentadilla profunda',
      keyDiff: 'No tiene impulso de piernas ni extensión de cadera: te jalas hacia abajo bajo la barra desde posición erguida para entrenar velocidad pura de entrada.',
      description: 'Inicio completamente erguido sin contramovimiento de piernas, usando solo el tirón de brazos y la caída activa hacia sentadilla profunda.',
      requiresVelocity: true
    },
    {
      name: 'Drop Snatch',
      family: 'Arranque (Snatch)',
      startPos: 'Barra tras nuca (SIN impulso de piernas)',
      catchPos: 'Sentadilla profunda',
      keyDiff: 'A diferencia del Snatch Balance, aquí NO haces dip/impulso previo con las piernas: simplemente desplazas pies y te dejas caer velozmente bajo la barra.',
      description: 'Con la barra apoyada tras nuca y sin impulso previo de piernas, caída ultrarrápida a sentadilla profunda empujando la barra a bloqueo.',
      requiresVelocity: true
    },
    {
      name: 'Balance de Arranque (Snatch Balance)',
      family: 'Arranque (Snatch)',
      startPos: 'Barra tras nuca + dip de piernas',
      catchPos: 'Sentadilla profunda',
      keyDiff: 'A diferencia del Drop Snatch, SÍ usas un impulso vertical (dip & drive) de piernas antes de meterte abajo, permitiendo cargas iguales o superiores al 1RM de Snatch.',
      description: 'Desde trapecios, impulso vertical de piernas seguido de una caída agresiva bajo la barra hasta recepción estable en sentadilla profunda de snatch.',
      requiresVelocity: true
    },
    {
      name: 'Arranque con Mancuerna (Dumbbell Snatch)',
      family: 'Arranque (Snatch)',
      startPos: 'Suelo o colgante (1 mano)',
      catchPos: 'Sentadilla parcial o extensión',
      keyDiff: 'Variante unilateral con mancuerna que elimina la complejidad técnica de la barra y corrige asimetrías de extensión de cadera y bloqueo overhead.',
      description: 'Arranque unilateral explosivo llevando una mancuerna desde el suelo o colgante hasta bloqueo completo sobre la cabeza en un solo impulso.',
      requiresVelocity: true
    },
    {
      name: 'Sentadilla de Arranque (Overhead Squat)',
      family: 'Arranque (Snatch)',
      startPos: 'Barra bloqueada arriba (agarre ancho)',
      catchPos: 'Sentadilla profunda controlada',
      keyDiff: 'No tiene fase de tirón ni recepción dinámica: aísla la fuerza, movilidad y estabilidad exacta de la posición inferior del Arranque.',
      description: 'Sentadilla profunda manteniendo la barra estabilizada sobre la cabeza con agarre de snatch y codos completamente bloqueados.',
      requiresVelocity: true
    },

    // --- FAMILIA: CARGADA (CLEAN) ---
    {
      name: 'Cargada (Clean)',
      family: 'Cargada (Clean)',
      startPos: 'Suelo (discos apoyados)',
      catchPos: 'Sentadilla frontal profunda',
      keyDiff: 'Levantamiento completo desde el suelo con recepción abajo en sentadilla frontal profunda (permite mover más kilos que el Power Clean).',
      description: 'La barra se levanta desde el suelo hasta los hombros en un movimiento continuo con recepción en sentadilla frontal profunda.',
      requiresVelocity: true
    },
    {
      name: 'Cargada Colgante (Hang Clean)',
      family: 'Cargada (Clean)',
      startPos: 'Colgante sobre rodillas (muslo)',
      catchPos: 'Sentadilla frontal profunda',
      keyDiff: 'Inicia colgando sobre las rodillas (sin primer tirón desde el suelo) y recibe en sentadilla frontal profunda.',
      description: 'Clean iniciado desde posición colgante sobre las rodillas para enfocarse en el segundo tirón y la entrada veloz en sentadilla frontal.',
      requiresVelocity: true
    },
    {
      name: 'Cargada Colgante desde Cadera (High Hang Clean)',
      family: 'Cargada (Clean)',
      startPos: 'Pliegue de cadera / posición de potencia',
      catchPos: 'Sentadilla frontal profunda',
      keyDiff: 'Salida más alta que el Hang Clean tradicional: solo hay un pequeño dip vertical en cadera, maximizando la velocidad del segundo tirón y la entrada rápida.',
      description: 'Clean iniciado directamente desde la posición de potencia en cadera/pliegue inguinal para máxima aceleración vertical y giro veloz de codos.',
      requiresVelocity: true
    },
    {
      name: 'Cargada Colgante por Debajo de Rodillas (Below Knee Hang Clean)',
      family: 'Cargada (Clean)',
      startPos: 'Colgante bajo rodillas (espinilla alta)',
      catchPos: 'Sentadilla frontal profunda',
      keyDiff: 'Inicia más abajo que el Hang Clean normal: entrena el paso de rodillas manteniendo la barra pegada al cuerpo antes de la aceleración final.',
      description: 'Clean iniciado bajo las rodillas para trabajar el cambio de aceleración y mantener la espalda bloqueada al pasar las rótulas.',
      requiresVelocity: true
    },
    {
      name: 'Cargada de Potencia (Power Clean)',
      family: 'Cargada (Clean)',
      startPos: 'Suelo (discos apoyados)',
      catchPos: 'Sentadilla frontal parcial (> 90°)',
      keyDiff: 'Sale desde el suelo igual que el Clean completo, pero se recibe arriba en cuarto de sentadilla (>90°), exigiendo mayor potencia de extensión.',
      description: 'Clean desde el suelo recibido en flexión parcial sobre hombros (muslos por encima de la paralela).',
      requiresVelocity: true
    },
    {
      name: 'Cargada de Potencia Colgante (Hang Power Clean)',
      family: 'Cargada (Clean)',
      startPos: 'Colgante sobre rodillas',
      catchPos: 'Sentadilla frontal parcial (> 90°)',
      keyDiff: 'Derivado rey en preparación física deportiva: salida colgante sobre rodillas + recepción parcial alta (>90°), ideal para transferir potencia al salto.',
      description: 'Derivado rey de potencia en deportes de conjunto. Salida colgante sobre rodillas con recepción parcial sobre hombros.',
      requiresVelocity: true
    },
    {
      name: 'Cargada desde Bloques (Block Clean)',
      family: 'Cargada (Clean)',
      startPos: 'Bloques (rodilla o medio muslo)',
      catchPos: 'Sentadilla frontal profunda',
      keyDiff: 'La barra inicia en reposo sobre bloques (sin reflejo de estiramiento), desarrollando potencia concéntrica pura y recepción profunda.',
      description: 'Clean iniciado con la barra apoyada en bloques a nivel de rodilla o muslo para enfatizar la aceleración vertical desde reposo.',
      requiresVelocity: true
    },
    {
      name: 'Cargada de Potencia desde Bloques (Block Power Clean)',
      family: 'Cargada (Clean)',
      startPos: 'Bloques / tacos (sobre rodilla o medio muslo)',
      catchPos: 'Sentadilla frontal parcial (> 90°)',
      keyDiff: 'Salida muerta desde bloques o tacos + recepción parcial alta (>90°): máximo estímulo de fuerza explosiva concéntrica sin fatiga lumbar del primer tirón.',
      description: 'Power Clean desde tacos o bloques estáticos recibiendo la barra en los hombros por encima de la paralela.',
      requiresVelocity: true
    },
    {
      name: 'Cargada con Pausa en Rodillas (Pause Clean)',
      family: 'Cargada (Clean)',
      startPos: 'Suelo + pausa 2 s en rodillas',
      catchPos: 'Sentadilla frontal profunda',
      keyDiff: 'Agrega una pausa isométrica de 2 segundos en las rodillas para corregir la trayectoria de la barra y evitar que se separe del cuerpo.',
      description: 'Clean desde el suelo con pausa isométrica a la altura de las rodillas para reforzar tensión dorsal y trayectoria vertical.',
      requiresVelocity: true
    },
    {
      name: 'Cargada desde Déficit (Deficit Clean)',
      family: 'Cargada (Clean)',
      startPos: 'Suelo sobre tarima (+2 a 5 cm)',
      catchPos: 'Sentadilla frontal profunda',
      keyDiff: 'Parado sobre una elevación de 2–5 cm para extender el recorrido inicial y ganar fuerza de piernas en el despegue desde el suelo.',
      description: 'Clean ejecutado sobre un pequeño déficit de altura para mejorar el empuje de piernas y la postura en el primer tirón.',
      requiresVelocity: true
    },
    {
      name: 'Cargada de Fuerza (Muscle Clean)',
      family: 'Cargada (Clean)',
      startPos: 'Suelo o colgante',
      catchPos: 'De pie (SIN segunda flexión de piernas)',
      keyDiff: 'A diferencia del Power Clean, NO hay flexión de amortiguación al recibir: la barra sube continua hasta los hombros con piernas extendidas.',
      description: 'Tirón continuo acelerando la barra hasta las clavículas sin rebote ni flexión de piernas en la recepción.',
      requiresVelocity: true
    },
    {
      name: 'Cargada sin Salto / Recepción Rápida (Tall Clean)',
      family: 'Cargada (Clean)',
      startPos: 'De pie erguido (SIN impulso de piernas)',
      catchPos: 'Sentadilla frontal profunda',
      keyDiff: 'Elimina por completo el tirón de piernas: desde pie erguido te metes bajo la barra a máxima velocidad para automatizar el giro rápido de codos.',
      description: 'Inicio erguido sin impulso de piernas para entrenar velocidad pura de entrada, giro de codos y recepción en sentadilla frontal.',
      requiresVelocity: true
    },
    {
      name: 'Cargada con Mancuerna (Dumbbell Clean)',
      family: 'Cargada (Clean)',
      startPos: 'Suelo o colgante (1 mano)',
      catchPos: 'Hombro (rack unilateral)',
      keyDiff: 'Versión unilateral con mancuerna, menor demanda de movilidad de muñeca y útil para equilibrar potencia entre ambos hemicuerpos.',
      description: 'Cargada unilateral explosiva llevando una mancuerna desde posición colgante o suelo hasta el hombro.',
      requiresVelocity: true
    },
    {
      name: 'Cargada con Kettlebell (Kettlebell Clean)',
      family: 'Cargada (Clean)',
      startPos: 'Colgante entre piernas (1 o 2 KB)',
      catchPos: 'Rack frontal (antebrazo vertical)',
      keyDiff: 'En lugar de trayectoria recta como la barra, utiliza una bisagra de cadera tipo swing con inserción suave de la mano en el asa al llegar al rack.',
      description: 'Cargada unilateral o doble con pesas rusas hasta posición de rack frontal activando extensión rápida de cadera.',
      requiresVelocity: true
    },

    // --- FAMILIA: ENVIÓN / EMPUJE (JERK & PRESS) ---
    {
      name: 'Envión (Jerk)',
      family: 'Envión / Empuje (Jerk & Press)',
      startPos: 'Hombros (Front Rack)',
      catchPos: 'Sobre la cabeza (Split o Power)',
      keyDiff: 'Término general del segundo tiempo del levantamiento olímpico (usa este cuando el atleta elige libremente su estilo de recepción o como marca global de Jerk).',
      description: 'Impulso explosivo de piernas desde los hombros para proyectar y bloquear la barra sobre la cabeza con recepción debajo de ella.',
      requiresVelocity: true
    },
    {
      name: 'Split Jerk',
      family: 'Envión / Empuje (Jerk & Press)',
      startPos: 'Hombros (Front Rack) + dip vertical',
      catchPos: 'Tijera asimétrica (1 pie adelante, 1 atrás)',
      keyDiff: 'Es el Jerk que permite levantar más kilos: la recepción en tijera baja más el centro de gravedad y ofrece mayor estabilidad anteroposterior que el Power/Push Jerk.',
      description: 'Envión olímpico con recepción en tijera profunda y estable (un pie adelantado y el otro retrasado) bloqueando brazos simultáneamente.',
      requiresVelocity: true
    },
    {
      name: 'Power Jerk',
      family: 'Envión / Empuje (Jerk & Press)',
      startPos: 'Hombros (Front Rack) + dip vertical',
      catchPos: 'Sentadilla parcial (pies se abren lateralmente)',
      keyDiff: 'A diferencia del Split Jerk, los pies aterrizan en paralelo (no en tijera); a diferencia del Push Jerk, los pies SÍ despegan y se reubican lateralmente con entrada agresiva.',
      description: 'Envión de potencia con impulso vertical, despegue/reubicación lateral de pies y recepción rápida en sentadilla parcial paralela (>90°).',
      requiresVelocity: true
    },
    {
      name: 'Push Jerk',
      family: 'Envión / Empuje (Jerk & Press)',
      startPos: 'Hombros (Front Rack) + dip vertical',
      catchPos: 'Sentadilla parcial (pies fijos o mínimo desplazamiento)',
      keyDiff: 'Puente técnico entre Push Press y Power Jerk: SÍ haces una segunda flexión de rodillas para meterte bajo la barra (a diferencia del Push Press), pero con pies prácticamente fijos.',
      description: 'Envión de empuje con amortiguación simultánea de rodillas bajo la barra manteniendo la base de los pies fija antes de extender completamente.',
      requiresVelocity: true
    },
    {
      name: 'Push Press',
      family: 'Envión / Empuje (Jerk & Press)',
      startPos: 'Hombros (Front Rack) + dip vertical',
      catchPos: 'De pie (SIN segunda flexión de rodillas)',
      keyDiff: 'A diferencia de TODOS los Jerks (Push/Power/Split), aquí NO te metes debajo de la barra: impulsas con piernas una sola vez y terminas empujando continuo con brazos y piernas extendidas.',
      description: 'Empuje dinámico sobre la cabeza usando un impulso vertical de piernas (dip & drive) seguido de extensión continua de brazos sin volver a flexionar rodillas.',
      requiresVelocity: true
    },
    {
      name: 'Impulso de Envión desde Rack (Jerk Drive)',
      family: 'Envión / Empuje (Jerk & Press)',
      startPos: 'Hombros (Front Rack) + dip vertical',
      catchPos: 'Solo despegue de hombros (SIN extensión de brazos)',
      keyDiff: 'A diferencia del Push Press y los Jerks, aquí NO empujas sobre la cabeza: sobrecargas exclusivamente el dip & drive vertical explosivo (100–120% 1RM de Jerk) para potenciar el despegue.',
      description: 'Dip vertical controlado y extensión explosiva máxima de piernas y cadera despegando la barra de los hombros sin terminar el empuje de brazos.',
      requiresVelocity: true
    },
    {
      name: 'Envión sin Impulso / Recepción Rápida (Tall Jerk)',
      family: 'Envión / Empuje (Jerk & Press)',
      startPos: 'Barra a altura de frente/ojos (SIN dip)',
      catchPos: 'Tijera (Split) o Power rápido',
      keyDiff: 'Se elimina el impulso de piernas para entrenar exclusivamente la velocidad de desplazamiento de pies y el empuje activo hacia abajo bajo la barra.',
      description: 'Con la barra sostenida frente al rostro y sin dip previo, caída ultrarrápida a posición de recepción bloqueando codos al instante.',
      requiresVelocity: true
    },
    {
      name: 'Envión tras Nuca (Behind the Neck Jerk)',
      family: 'Envión / Empuje (Jerk & Press)',
      startPos: 'Barra apoyada tras nuca (trapecios)',
      catchPos: 'Split o Power sobre la cabeza',
      keyDiff: 'Al salir desde los trapecios la barra ya está alineada sobre la columna (no hay que esquivar la barbilla), ideal para corregir trayectorias adelantadas y cargar más peso.',
      description: 'Jerk iniciado desde la espalda alta para perfeccionar la línea vertical de empuje y fortalecer la estabilidad del bloqueo overhead.',
      requiresVelocity: true
    },
    {
      name: 'Push Press tras Nuca (Behind the Neck Push Press)',
      family: 'Envión / Empuje (Jerk & Press)',
      startPos: 'Barra tras nuca + dip vertical',
      catchPos: 'De pie (SIN segunda flexión de rodillas)',
      keyDiff: 'Igual que el Push Press (sin meterse bajo la barra), pero saliendo desde trapecios para reforzar fuerza overhead en línea vertical.',
      description: 'Salida desde trapecios con dip vertical de piernas y empuje continuo sobre la cabeza sin segunda flexión de rodillas.',
      requiresVelocity: true
    },
    {
      name: 'Push Press con Mancuernas (Dumbbell Push Press)',
      family: 'Envión / Empuje (Jerk & Press)',
      startPos: 'Mancuernas en hombros + dip vertical',
      catchPos: 'De pie (SIN segunda flexión de rodillas)',
      keyDiff: 'Versión con mancuernas (bilateral o unilateral) que da libertad al hombro y corrige asimetrías de empuje explosivo.',
      description: 'Impulso vertical de piernas transferido a un empuje explosivo bilateral o unilateral con mancuernas sobre la cabeza.',
      requiresVelocity: true
    },
    {
      name: 'Sots Press',
      family: 'Envión / Empuje (Jerk & Press)',
      startPos: 'Sentadilla profunda (rack frontal o tras nuca)',
      catchPos: 'Sentadilla profunda (bloqueo arriba)',
      keyDiff: 'Press estricto ejecutado sin mover las piernas desde el fondo de la sentadilla: evalúa y entrena movilidad torácica y estabilidad de recepción.',
      description: 'Press estricto en sentadilla profunda (Sots Press), desarrollando movilidad torácica, estabilidad escapular y fuerza sobre la cabeza.',
      requiresVelocity: true
    },

    // --- FAMILIA: TIRONES Y DERIVADOS DE EXTENSIÓN (PULLS) ---
    {
      name: 'Tirones de Arranque (Snatch Pulls)',
      family: 'Tirones (Pulls)',
      startPos: 'Suelo (agarre ancho de Snatch)',
      catchPos: 'Solo triple extensión (SIN recepción)',
      keyDiff: 'Sobrecarga la fuerza del tirón de Snatch (90–115% del 1RM) sin la exigencia técnica de meterse bajo la barra; brazos rectos hasta el encogimiento final.',
      description: 'Fase de tirón del Snatch desde el suelo enfocada en la triple extensión completa de tobillos, rodillas y cadera con encogimiento de hombros.',
      requiresVelocity: true
    },
    {
      name: 'Tirón Alto de Arranque (Snatch High Pull)',
      family: 'Tirones (Pulls)',
      startPos: 'Suelo o colgante (agarre Snatch)',
      catchPos: 'Codos altos hasta pecho (SIN recepción)',
      keyDiff: 'A diferencia del Snatch Pull normal (brazos rectos), aquí continúas flexionando codos hacia arriba y afuera tras la triple extensión para maximizar velocidad pico.',
      description: 'Tirón explosivo de arranque continuando la aceleración con elevación alta de codos arriba y afuera hasta línea del esternón.',
      requiresVelocity: true
    },
    {
      name: 'Tirón de Arranque Colgante (Hang Snatch Pull)',
      family: 'Tirones (Pulls)',
      startPos: 'Colgante sobre rodillas (agarre Snatch)',
      catchPos: 'Solo triple extensión (SIN recepción)',
      keyDiff: 'Aísla la velocidad y potencia del segundo tirón de Snatch sin la fatiga del despegue desde el suelo.',
      description: 'Tirón de aceleración desde los muslos con agarre de arranque para potenciar la velocidad del segundo tirón.',
      requiresVelocity: true
    },
    {
      name: 'Tirón de Arranque con Pausa bajo Rodilla (Pause Snatch Pull)',
      family: 'Tirones (Pulls)',
      startPos: 'Suelo + pausa 2 s bajo rodilla',
      catchPos: 'Solo triple extensión (SIN recepción)',
      keyDiff: 'Pausa de 2 segundos bajo las rodillas para fijar el ángulo de espalda y evitar elevar la cadera antes de tiempo en el Snatch.',
      description: 'Tirón de arranque con pausa isométrica de 2 segundos bajo la rodilla para consolidar tensión dorsal y equilibrio sobre el pie completo.',
      requiresVelocity: true
    },
    {
      name: 'Tirón de Arranque desde Bloques (Block Snatch Pull)',
      family: 'Tirones (Pulls)',
      startPos: 'Bloques (rodilla o muslo)',
      catchPos: 'Solo triple extensión (SIN recepción)',
      keyDiff: 'Permite sobrecargar al máximo la extensión final desde reposo (sin reflejo de estiramiento ni fatiga de espalda baja).',
      description: 'Tirón de arranque desde bloques estáticos para sobrecarga pesada de la fase de extensión.',
      requiresVelocity: true
    },
    {
      name: 'Tirones de Cargada (Clean Pulls)',
      family: 'Tirones (Pulls)',
      startPos: 'Suelo (agarre de Clean)',
      catchPos: 'Solo triple extensión (SIN recepción)',
      keyDiff: 'Sobrecarga pesada del tirón de Clean (95–120% del 1RM) sin recepción sobre hombros; brazos largos hasta el encogimiento de trapecios.',
      description: 'Fase de tirón del Clean desde el suelo con triple extensión vertical completa y encogimiento potente de trapecios.',
      requiresVelocity: true
    },
    {
      name: 'Tirón Alto de Cargada (Clean High Pull)',
      family: 'Tirones (Pulls)',
      startPos: 'Suelo o colgante (agarre Clean)',
      catchPos: 'Codos altos hacia pecho (SIN recepción)',
      keyDiff: 'A diferencia del Clean Pull pesado (brazos rectos), usa cargas más ligeras/rápidas continuando el impulso con codos altos para máxima velocidad pico.',
      description: 'Tirón explosivo de clean llevando la barra pegada al cuerpo con codos altos hacia la línea del pecho.',
      requiresVelocity: true
    },
    {
      name: 'Tirón de Cargada Colgante (Hang Clean Pull)',
      family: 'Tirones (Pulls)',
      startPos: 'Colgante sobre rodillas (agarre Clean)',
      catchPos: 'Solo triple extensión (SIN recepción)',
      keyDiff: 'Aísla la fase explosiva del segundo tirón de Clean desde los muslos sin recepción en hombros.',
      description: 'Tirón de cargada desde posición colgante por encima de rodillas enfocado en la aceleración vertical.',
      requiresVelocity: true
    },
    {
      name: 'Tirón de Cargada desde Bloques (Block Clean Pull)',
      family: 'Tirones (Pulls)',
      startPos: 'Bloques (rodilla o muslo)',
      catchPos: 'Solo triple extensión (SIN recepción)',
      keyDiff: 'Extensión concéntrica pura desde bloques con cargas supramáximas para transferir fuerza al despegue vertical.',
      description: 'Tirón de clean desde bloques estáticos para trabajar la aceleración final sin reflejo excéntrico.',
      requiresVelocity: true
    },
    {
      name: 'Encogimiento con Salto (Jump Shrug / Mid-Thigh Pull)',
      family: 'Tirones (Pulls)',
      startPos: 'Posición de potencia en medio muslo',
      catchPos: 'Despegue vertical (salto + encogimiento)',
      keyDiff: 'A diferencia del Clean Pull (pies permanecen en el suelo o apenas despegan), aquí buscas saltar activamente con cargas ligeras (30–50% 1RM) para máxima velocidad pico.',
      description: 'Desde posición de potencia en medio muslo, triple extensión explosiva con salto y encogimiento de hombros para máxima velocidad pico.',
      requiresVelocity: true
    },
    {
      name: 'Tirón Isométrico en Medio Muslo (IMTP)',
      family: 'Tirones (Pulls)',
      startPos: 'Barra fija inamovible en medio muslo (punto de contacto Clean)',
      catchPos: 'Isométrico máximo contra rack (Overcoming Isometric, 3–5 s)',
      keyDiff: 'No hay desplazamiento de la barra: es el Overcoming Isometric estándar de laboratorio en el punto de contacto del Clean para activar PAP, fuerza pico y RFD.',
      description: 'Tracción máxima isométrica (Overcoming Isometric) contra barra fija en el punto de contacto de medio muslo / Clean. Estándar científico para fuerza pico, PAP y RFD.',
      requiresVelocity: false
    },

    // --- FAMILIA: COMBINADOS ---
    {
      name: 'Cargada y Envión (Clean & Jerk)',
      family: 'Combinados',
      startPos: 'Suelo (discos apoyados)',
      catchPos: 'Hombros → Sobre la cabeza',
      keyDiff: 'Es el segundo movimiento oficial de competencia en halterofilia: encadena Cargada completa + Envión sobre la cabeza en la misma repetición.',
      description: 'El levantamiento olímpico clásico de dos tiempos: Cargada desde el suelo a hombros + Envión sobre la cabeza en la misma serie.',
      requiresVelocity: true
    },
    {
      name: 'Cargada de Potencia + Push Jerk (Power Clean + Push Jerk)',
      family: 'Combinados',
      startPos: 'Suelo o bloques',
      catchPos: 'Recepción parcial (>90°) → Push Jerk',
      keyDiff: 'Versión específica de transferencia al salto respecto al Clean & Jerk clásico: evita la sentadilla profunda y encadena Power Clean + Push Jerk a máxima velocidad.',
      description: 'Complejo de transferencia explosiva combinando Cargada de Potencia (recepción alta) seguida inmediatamente de Push Jerk sobre la cabeza.',
      requiresVelocity: true
    }
  ],
  'Ley de Hill (Fuerza)': [
    // --- Dominantes de Rodilla (Pesos Libres) ---
    { name: 'Bajada Excéntrica desde Cajón (Poliquin / Petersen Step-Up)', family: 'Dominantes de Rodilla', description: 'Descenso y ascenso unilateral corto enfatizando el avance de rodilla y tendón rotuliano; clave en prevención y readaptación de Jumper’s Knee.', requiresVelocity: false },
    { name: 'Sentadilla (Squat)', family: 'Dominantes de Rodilla', description: 'Sentadilla trasera con barra (Back Squat): ejercicio rey para fuerza máxima de tren inferior con extensión de rodillas y cadera.', requiresVelocity: true },
    { name: 'Sentadilla al Cajón (Box Squat)', family: 'Dominantes de Rodilla', description: 'Sentadilla descendiendo hasta apoyar brevemente la cadera sobre un cajón para romper el ciclo estiramiento-acortamiento y trabajar salida concéntrica.', requiresVelocity: true },
    { name: 'Sentadilla Anterior (Front Squat)', family: 'Dominantes de Rodilla', description: 'Sentadilla frontal con barra sobre deltoides anteriores, demandando tronco vertical, gran activación de cuádriceps y core torácico.', requiresVelocity: true },
    { name: 'Sentadilla Barra Baja (Low-Bar Back Squat)', family: 'Dominantes de Rodilla', description: 'Variante de sentadilla trasera apoyando la barra sobre deltoides posteriores, aumentando la participación de cadena posterior y cadera.', requiresVelocity: true },
    { name: 'Sentadilla con Barra de Seguridad (Safety Bar Squat / SSB)', family: 'Dominantes de Rodilla', description: 'Sentadilla con barra acolchada y agarres frontales que protege el hombro de ataque manteniendo alta carga axial en tren inferior.', requiresVelocity: true },
    { name: 'Sentadilla con Pausa (Pause Squat)', family: 'Dominantes de Rodilla', description: 'Sentadilla manteniendo una pausa isométrica de 2–3 segundos en el punto más bajo para eliminar el rebote elástico y fortalecer la salida.', requiresVelocity: true },
    { name: 'Sentadilla Copa (Goblet Squat)', family: 'Dominantes de Rodilla', description: 'Sentadilla profunda sosteniendo una mancuerna o kettlebell frente al pecho, excelente para mecánica postural y movilidad.', requiresVelocity: true },
    { name: 'Sentadilla Cossack (Cossack Squat)', family: 'Dominantes de Rodilla', description: 'Sentadilla lateral profunda desplazando el peso hacia una pierna mientras la contraria permanece extendida; desarrolla fuerza en plano frontal y movilidad de cadera.', requiresVelocity: false },
    { name: 'Sentadilla Dividida (Split Squat)', family: 'Dominantes de Rodilla', description: 'Sentadilla en posición estática de tijera (barra, mancuernas o kettlebells) desarrollando fuerza unilateral y control de rodilla.', requiresVelocity: true },
    { name: 'Sentadilla Española con Banda (Spanish Squat)', family: 'Dominantes de Rodilla', description: 'Sentadilla isométrica o isotónica con banda gruesa tras las rodillas y tibias verticales para carga analgésica y fortalecimiento del tendón rotuliano.', requiresVelocity: false },
    { name: 'Sentadilla Isométrica Máxima contra Rack 90° (Overcoming Isometric Squat)', family: 'Dominantes de Rodilla', description: 'Empuje máximo isométrico de 3–5 s contra pines fijos del rack a 90° de rodilla para potenciación post-activación (PAP), pico neural y RFD sin fatiga excéntrica.', requiresVelocity: false },
    { name: 'Sentadilla Pistol a Una Pierna (Pistol Squat)', family: 'Dominantes de Rodilla', description: 'Sentadilla profunda unilateral con la pierna libre extendida al frente, exigiendo máxima fuerza relativa, control articular y movilidad de tobillo.', requiresVelocity: false },
    { name: 'Sentadilla Sissy (Sissy Squat)', family: 'Dominantes de Rodilla', description: 'Flexión profunda de rodillas manteniendo cadera extendida en línea con el tronco para sobrecarga excéntrica del recto femoral y cuádriceps.', requiresVelocity: false },
    { name: 'Sentadilla Zercher (Zercher Squat)', family: 'Dominantes de Rodilla', description: 'Sentadilla sosteniendo la barra en el pliegue de los codos, demandando gran fuerza de core, espalda alta y cuádriceps.', requiresVelocity: true },
    { name: 'Sentadillas Búlgaras (Bulgarian Split Squats)', family: 'Dominantes de Rodilla', description: 'Sentadilla unilateral con pie trasero elevado (con barra, mancuernas o kettlebells) para hipertrofia y fuerza específica de pierna.', requiresVelocity: true },
    { name: 'Subida al Cajón (Step Up)', family: 'Dominantes de Rodilla', description: 'Ascenso unilateral controlado sobre un cajón con barra, mancuernas, kettlebell o peso corporal, desarrollando cuádriceps, glúteo y estabilidad.', requiresVelocity: true },
    { name: 'Subida Lateral al Cajón (Lateral Step-Up)', family: 'Dominantes de Rodilla', description: 'Ascenso unilateral al cajón desde el plano frontal para fortalecer glúteo medio, cuádriceps y control valgo/varo de rodilla.', requiresVelocity: true },
    { name: 'Zancada Cruzada (Curtsy Lunge)', family: 'Dominantes de Rodilla', description: 'Estocada llevando la pierna trasera en diagonal para enfatizar glúteo medio, rotadores externos de cadera y estabilidad pélvica.', requiresVelocity: true },
    { name: 'Zancadas / Estocadas Atrás (Reverse Lunge)', family: 'Dominantes de Rodilla', description: 'Paso controlado hacia atrás descendiendo la rodilla trasera cerca del suelo. Alta transferencia unilateral con menor estrés anterior de rodilla.', requiresVelocity: true },
    { name: 'Zancadas Caminando (Walking Lunge)', family: 'Dominantes de Rodilla', description: 'Desplazamiento continuo en estocadas alternas con barra o mancuernas para fuerza dinámica unilateral y estabilidad en movimiento.', requiresVelocity: true },
    { name: 'Zancadas Frontales (Forward Lunge)', family: 'Dominantes de Rodilla', description: 'Estocada hacia adelante con barra o mancuernas exigiendo alta capacidad de frenado excéntrico y desaceleración del cuádriceps.', requiresVelocity: true },
    { name: 'Zancadas Laterales (Lateral Lunge)', family: 'Dominantes de Rodilla', description: 'Estocada amplia en plano frontal con barra, mancuernas o kettlebell, fortaleciendo cuádriceps, glúteos y aductores en cambios de dirección.', requiresVelocity: true },

    // --- Dominantes de Cadera y Cadena Posterior (Pesos Libres) ---
    { name: 'Buenos Días (Good Morning)', family: 'Cadera y Cadena Posterior', description: 'Bisagra de cadera con barra apoyada sobre la espalda alta, enfocada en fortalecimiento excéntrico de isquiosurales, glúteos y erectores espinales.', requiresVelocity: true },
    { name: 'Curl Femoral Deslizante o con Fitball (Sliding / Swiss Ball Leg Curl)', family: 'Cadera y Cadena Posterior', description: 'Flexión de rodillas en supino manteniendo la cadera extendida sobre fitball o discos deslizantes para activar isquiosurales y glúteos en sinergia.', requiresVelocity: false },
    { name: 'Curl Nórdico (Nordic Hamstring Curl)', family: 'Cadera y Cadena Posterior', description: 'Descenso excéntrico controlado desde rodillas sujetando los tobillos. Estándar de oro para fuerza excéntrica y prevención de lesiones de isquiosurales.', requiresVelocity: false },
    { name: 'Elevación Glúteo-Isquio (Glute-Ham Raise / GHR)', family: 'Cadera y Cadena Posterior', description: 'Extensión combinada de cadera y flexión de rodilla en banco GHD para fortalecimiento integral de la cadena posterior.', requiresVelocity: false },
    { name: 'Hip Thrust', family: 'Cadera y Cadena Posterior', description: 'Empuje de cadera con barra y espalda apoyada en banco (Barbell Hip Thrust). Máxima activación de glúteo mayor en extensión terminal.', requiresVelocity: true },
    { name: 'Peso Muerto (Deadlift)', family: 'Cadera y Cadena Posterior', description: 'Peso muerto convencional con barra desde el suelo hasta extensión completa de cadera y rodillas.', requiresVelocity: true },
    { name: 'Peso Muerto con Barra Hexagonal (Trap Bar Deadlift)', family: 'Cadera y Cadena Posterior', description: 'Peso muerto con centro de masa alineado y agarre neutro, reduciendo el estrés lumbar y favoreciendo alta producción de fuerza y potencia.', requiresVelocity: true },
    { name: 'Peso Muerto desde Bloques / Rack (Rack Pull)', family: 'Cadera y Cadena Posterior', description: 'Peso muerto parcial iniciado a la altura de las rodillas o tibias medias para sobrecargar la fase final de bloqueo y espalda alta.', requiresVelocity: true },
    { name: 'Peso Muerto desde Déficit (Deficit Deadlift)', family: 'Cadera y Cadena Posterior', description: 'Peso muerto ejecutado sobre una tarima baja (3–6 cm) para incrementar el rango de recorrido y la fuerza de despegue desde el suelo.', requiresVelocity: true },
    { name: 'Peso Muerto Piernas Semi-Rígidas (Stiff-Legged Deadlift)', family: 'Cadera y Cadena Posterior', description: 'Variante de peso muerto con mínima flexión de rodillas iniciando desde el suelo para máximo estiramiento y carga de isquiosurales.', requiresVelocity: true },
    { name: 'Peso Muerto Rumano (Romanian Deadlift)', family: 'Cadera y Cadena Posterior', description: 'Bisagra de cadera controlada descendente desde posición erguida (con barra, mancuernas o kettlebells) para isquiosurales y glúteos.', requiresVelocity: true },
    { name: 'Peso Muerto Sumo (Sumo Deadlift)', family: 'Cadera y Cadena Posterior', description: 'Peso muerto con postura amplia y manos por dentro de las rodillas, enfatizando aductores, cuádriceps y tronco más vertical.', requiresVelocity: true },
    { name: 'Peso Muerto Unilateral (Single-Leg RDL)', family: 'Cadera y Cadena Posterior', description: 'Bisagra de cadera a una pierna con barra, mancuerna o kettlebell para fuerza posterior unilateral, equilibrio y estabilidad pélvica.', requiresVelocity: true },
    { name: 'Puente de Glúteo en Suelo (Glute Bridge)', family: 'Cadera y Cadena Posterior', description: 'Extensión de cadera desde decúbito supino en suelo con barra, mancuerna o peso corporal, aislando glúteos con menor rango lumbar.', requiresVelocity: true },
    { name: 'Puente de Glúteo Unilateral (Single-Leg Hip Thrust)', family: 'Cadera y Cadena Posterior', description: 'Extensión de cadera a una pierna con espalda apoyada en banco para fuerza unilateral de glúteo y control pélvico.', requiresVelocity: true },

    // --- Empuje de Tren Superior (Pesos Libres) ---
    { name: 'Aperturas con Mancuernas en Banco (Dumbbell Chest Fly)', family: 'Empuje Tren Superior', description: 'Aducción horizontal de hombros con mancuernas en banco plano o inclinado para trabajo analítico de pectoral en estiramiento.', requiresVelocity: false },
    { name: 'Flexiones de Brazos (Push-ups)', family: 'Empuje Tren Superior', description: 'Empuje horizontal en suelo con peso corporal manteniendo core rígido y escápulas libres (protracción/retracción natural).', requiresVelocity: false },
    { name: 'Flexiones Lastradas o Declinadas (Weighted / Decline Push-ups)', family: 'Empuje Tren Superior', description: 'Variante avanzada de flexiones de brazos con disco/chaleco o pies elevados en banco para sobrecarga progresiva de empuje.', requiresVelocity: true },
    { name: 'Fondos en Paralelas (Dips)', family: 'Empuje Tren Superior', description: 'Empuje vertical descendente en barras paralelas con peso corporal o lastre para pectoral inferior, tríceps y hombro anterior.', requiresVelocity: true },
    { name: 'Press Arnold con Mancuernas (Arnold Press)', family: 'Empuje Tren Superior', description: 'Press vertical de hombros iniciando en supinación frente al pecho y rotando hasta pronación al extender sobre la cabeza.', requiresVelocity: true },
    { name: 'Press Banca (Bench Press)', family: 'Empuje Tren Superior', description: 'Press de banca plano con barra para fuerza máxima de pectoral mayor, deltoides anterior y tríceps.', requiresVelocity: true },
    { name: 'Press Banca Agarre Cerrado (Close-Grip Bench Press)', family: 'Empuje Tren Superior', description: 'Press en banco plano con manos al ancho de los hombros, aumentando el protagonismo del tríceps y la fase de bloqueo.', requiresVelocity: true },
    { name: 'Press Banca con Mancuernas (Dumbbell Bench Press)', family: 'Empuje Tren Superior', description: 'Empuje horizontal plano con mancuernas permitiendo mayor rango de movimiento y corrección de asimetrías bilaterales.', requiresVelocity: true },
    { name: 'Press Banca Declinado (Decline Bench Press)', family: 'Empuje Tren Superior', description: 'Empuje con barra en banco declinado (-15° a -30°) enfatizando la porción costal/inferior del pectoral mayor.', requiresVelocity: true },
    { name: 'Press Banca Declinado con Mancuernas (Decline Dumbbell Press)', family: 'Empuje Tren Superior', description: 'Empuje en banco declinado con mancuernas permitiendo convergencia natural de brazos y menor tensión subacromial.', requiresVelocity: true },
    { name: 'Press Banca Inclinado (Incline Bench Press)', family: 'Empuje Tren Superior', description: 'Empuje con barra en banco inclinado (30°–45°) orientado al haz clavicular del pectoral y deltoides anterior.', requiresVelocity: true },
    { name: 'Press Banca Inclinado con Mancuernas (Incline Dumbbell Press)', family: 'Empuje Tren Superior', description: 'Empuje con mancuernas en banco inclinado para desarrollo simétrico de pectoral superior y estabilidad glenohumeral.', requiresVelocity: true },
    { name: 'Press de Hombros Sentado con Barra (Seated Barbell Overhead Press)', family: 'Empuje Tren Superior', description: 'Press vertical estricto sentado en banco con respaldo, aislando la fuerza pura de deltoides y tríceps sin asistencia del tren inferior.', requiresVelocity: true },
    { name: 'Press de Hombros Sentado con Mancuernas (Seated Dumbbell Shoulder Press)', family: 'Empuje Tren Superior', description: 'Empuje vertical sentado con mancuernas ofreciendo libertad escapular y trabajo simétrico de ambos hombros.', requiresVelocity: true },
    { name: 'Press en Suelo (Floor Press)', family: 'Empuje Tren Superior', description: 'Empuje horizontal tumbado en el suelo limitando el descenso a 90° de codo; protege el hombro y sobrecarga el bloqueo de tríceps.', requiresVelocity: true },
    { name: 'Press Landmine Bilateral (Two-Arm Landmine Press)', family: 'Empuje Tren Superior', description: 'Empuje diagonal a dos manos con barra anclada en esquina, ideal para fuerza overhead amigable con la articulación del hombro.', requiresVelocity: true },
    { name: 'Press Landmine Unilateral (Single-Arm Landmine Press)', family: 'Empuje Tren Superior', description: 'Empuje diagonal a un brazo de pie o en media rodilla desarrollando rotación ascendente escapular y estabilidad antirrotacional.', requiresVelocity: true },
    { name: 'Press Militar (Military Press)', family: 'Empuje Tren Superior', description: 'Press estricto de hombros de pie con barra sin impulso de piernas.', requiresVelocity: true },
    { name: 'Press Militar con Mancuernas de Pie (Standing Dumbbell Overhead Press)', family: 'Empuje Tren Superior', description: 'Empuje vertical estricto de pie con mancuernas integrando estabilidad lumbo-pélvica y fuerza unilateral de cintura escapular.', requiresVelocity: true },
    { name: 'Press Z Sentado en Suelo (Z-Press)', family: 'Empuje Tren Superior', description: 'Press vertical sentado en el suelo con piernas extendidas sin respaldo, exigiendo máxima rigidez de core y movilidad torácica.', requiresVelocity: true },
    { name: 'Pullover con Mancuerna o Barra (Dumbbell Pullover)', family: 'Empuje Tren Superior', description: 'Extensión de hombro en decúbito supino sobre banco trabajando dorsal ancho, pectoral, serrato anterior y expansión torácica.', requiresVelocity: false },

    // --- Tracción de Tren Superior (Pesos Libres) ---
    { name: 'Dominadas (Pull-ups)', family: 'Tracción Tren Superior', description: 'Tracción vertical con agarre prono (peso corporal, lastradas o asistidas con banda) para dorsal ancho, escápulas y flexores de codo.', requiresVelocity: true },
    { name: 'Dominadas Agarre Neutro (Neutral-Grip Pull-ups)', family: 'Tracción Tren Superior', description: 'Tracción vertical con palmas enfrentadas (peso corporal o lastradas), posición ergonómica óptima para hombro y braquiorradial.', requiresVelocity: true },
    { name: 'Dominadas Supinas (Chin-ups)', family: 'Tracción Tren Superior', description: 'Tracción vertical con agarre supino (palmas hacia el cuerpo, peso corporal o lastradas), aumentando la demanda de bíceps y dorsal inferior.', requiresVelocity: true },
    { name: 'Face Pull', family: 'Tracción Tren Superior', description: 'Tracción horizontal alta hacia el rostro con banda elástica (versión libre sin polea), fortaleciendo deltoides posterior, trapecio medio y manguito rotador.', requiresVelocity: false },
    { name: 'Remo al Mentón (Upright Row)', family: 'Tracción Tren Superior', description: 'Tracción vertical con barra, mancuernas o kettlebell hasta línea clavicular trabajando deltoides lateral y trapecio superior.', requiresVelocity: true },
    { name: 'Remo con Apoyo al Pecho con Mancuernas (Chest-Supported Dumbbell Row)', family: 'Tracción Tren Superior', description: 'Remo bilateral o alterno tumbado boca abajo sobre banco inclinado, eliminando la inercia lumbar para aislar espalda alta y dorsal.', requiresVelocity: true },
    { name: 'Remo con Barra (Barbell Row)', family: 'Tracción Tren Superior', description: 'Tracción horizontal inclinada con barra hacia el torso fortaleciendo dorsal ancho, romboides, trapecio e isometría posterior.', requiresVelocity: true },
    { name: 'Remo con Mancuerna a 1 Mano (Single-Arm Dumbbell Row)', family: 'Tracción Tren Superior', description: 'Tracción horizontal unilateral apoyado en banco, trabajando dorsal ancho, estabilidad antirrotacional y simetría.', requiresVelocity: true },
    { name: 'Remo en Barra T / Esquina (T-Bar / Landmine Row)', family: 'Tracción Tren Superior', description: 'Tracción pesada con barra anclada en esquina y agarre cerrado o abierto para densidad de dorsal y espalda media.', requiresVelocity: true },
    { name: 'Remo en Suspensión Anillas / TRX (Suspension / Ring Row)', family: 'Tracción Tren Superior', description: 'Tracción horizontal con peso corporal en anillas o TRX ajustando la inclinación del cuerpo para control escapular y fuerza de tracción.', requiresVelocity: false },
    { name: 'Remo Gorila con Kettlebells (Gorilla Row)', family: 'Tracción Tren Superior', description: 'Remo alterno en posición de bisagra de cadera con dos kettlebells en el suelo, reforzando estabilidad lumbar y tracción unilateral.', requiresVelocity: true },
    { name: 'Remo Invertido (Inverted Row)', family: 'Tracción Tren Superior', description: 'Tracción horizontal suspendido bajo barra fija con cuerpo alineado, fortaleciendo retractores escapulares y dorsal.', requiresVelocity: false },
    { name: 'Remo Pendlay (Pendlay Row)', family: 'Tracción Tren Superior', description: 'Remo horizontal estricto partiendo cada repetición desde el suelo con espalda paralela al piso y tirón explosivo.', requiresVelocity: true },
    { name: 'Remo Seal en Banco Alto (Seal Row)', family: 'Tracción Tren Superior', description: 'Remo estricto con barra o mancuernas tumbado completamente horizontal sobre banco elevado sin participación lumbar.', requiresVelocity: true },

    // --- Transportes y Accesorios / Analíticos con Pesos Libres ---
    { name: 'Curl Concentrado con Mancuerna (Concentration Curl)', family: 'Accesorios y Aislamiento', description: 'Flexión de codo sentado apoyando el brazo en la cara interna del muslo para aislamiento estricto del bíceps braquial.', requiresVelocity: false },
    { name: 'Curl de Bíceps con Barra Recta o Z (Barbell / EZ-Bar Bicep Curl)', family: 'Accesorios y Aislamiento', description: 'Flexión bilateral de codos de pie con barra recta o barra Z para fuerza e hipertrofia de bíceps braquial.', requiresVelocity: false },
    { name: 'Curl de Bíceps con Mancuernas / Alterno (Dumbbell Bicep Curl)', family: 'Accesorios y Aislamiento', description: 'Flexión de codos con supinación progresiva usando mancuernas de forma simultánea o alterna.', requiresVelocity: false },
    { name: 'Curl de Bíceps en Banco Inclinado (Incline Dumbbell Curl)', family: 'Accesorios y Aislamiento', description: 'Curl con mancuernas recostado en banco inclinado para enfatizar la cabeza larga del bíceps en máximo estiramiento.', requiresVelocity: false },
    { name: 'Curl de Muñeca y Antebrazo (Wrist Curl)', family: 'Accesorios y Aislamiento', description: 'Flexión y extensión de muñeca con barra o mancuernas para fuerza de agarre, flexores/extensores carpianos y prevención de epicondilitis.', requiresVelocity: false },
    { name: 'Curl Martillo con Mancuernas (Hammer Curl)', family: 'Accesorios y Aislamiento', description: 'Flexión de codos con agarre neutro fortaleciendo braquial anterior, braquiorradial y estabilidad del codo.', requiresVelocity: false },
    { name: 'Curl Zottman con Mancuernas (Zottman Curl)', family: 'Accesorios y Aislamiento', description: 'Subida en supinación y bajada excéntrica controlada en pronación para desarrollo conjunto de bíceps y extensores de antebrazo.', requiresVelocity: false },
    { name: 'Elevación de Talones (Calf Raise)', family: 'Accesorios y Aislamiento', description: 'Flexión plantar de pie con barra o mancuernas para fortalecer el gastrocnemio y la rigidez reactiva del tobillo.', requiresVelocity: false },
    { name: 'Elevación de Talones Sentado con Carga (Seated Calf Raise)', family: 'Accesorios y Aislamiento', description: 'Flexión plantar con rodillas a 90° (barra o mancuernas sobre muslos) enfocada selectivamente en el músculo sóleo y tendón de Aquiles.', requiresVelocity: false },
    { name: 'Elevación Tibial Anterior (Tibialis Raise)', family: 'Accesorios y Aislamiento', description: 'Dorsiflexión de tobillo contra pared o con barra tibial para proteger la tibia anterior y amortiguar recepciones de salto.', requiresVelocity: false },
    { name: 'Elevaciones Frontales con Mancuernas o Disco (Front Raise)', family: 'Accesorios y Aislamiento', description: 'Flexión controlada de hombro hasta 90° trabajando el haz anterior del deltoides.', requiresVelocity: false },
    { name: 'Elevaciones Laterales con Mancuernas (Dumbbell Lateral Raise)', family: 'Accesorios y Aislamiento', description: 'Abducción de hombros en plano escapular con mancuernas para desarrollo del deltoides medio.', requiresVelocity: false },
    { name: 'Encogimientos de Trapecio con Barra (Barbell Shrugs)', family: 'Accesorios y Aislamiento', description: 'Elevación escapular estricta sosteniendo barra pesada para fortalecimiento del trapecio superior y elevador de la escápula.', requiresVelocity: false },
    { name: 'Encogimientos de Trapecio con Mancuernas (Dumbbell Shrugs)', family: 'Accesorios y Aislamiento', description: 'Elevación escapular con mancuernas a los costados del cuerpo permitiendo alineación natural de hombros.', requiresVelocity: false },
    { name: 'Extensión de Tríceps Tras Nuca (Overhead Triceps Extension)', family: 'Accesorios y Aislamiento', description: 'Extensión de codos por encima de la cabeza con mancuerna o barra Z enfatizando la cabeza larga del tríceps en estiramiento.', requiresVelocity: false },
    { name: 'Fondos entre Bancos (Bench Dips)', family: 'Accesorios y Aislamiento', description: 'Extensión de codos con manos apoyadas en un banco trasero (peso corporal o disco sobre cadera) para trabajo de tríceps.', requiresVelocity: false },
    { name: 'Pájaros / Elevaciones Posteriores con Mancuernas (Rear Delt Fly)', family: 'Accesorios y Aislamiento', description: 'Abducción horizontal inclinado o apoyado en banco para fortalecer deltoides posterior y retractores escapulares.', requiresVelocity: false },
    { name: 'Paseo del Granjero (Farmer\'s Carry)', family: 'Accesorios y Aislamiento', description: 'Marcha controlada cargando peso elevado en ambas manos para fuerza de agarre, estabilidad de core y cintura escapular.', requiresVelocity: false },
    { name: 'Patada de Tríceps con Mancuerna (Dumbbell Triceps Kickback)', family: 'Accesorios y Aislamiento', description: 'Extensión terminal de codo con torso inclinado para contracción máxima de acortamiento en tríceps.', requiresVelocity: false },
    { name: 'Press Francés / Rompecráneos (Skull Crusher / Lying Triceps Extension)', family: 'Accesorios y Aislamiento', description: 'Extensión de tríceps tumbado en banco con barra Z o mancuernas controlando la fase excéntrica hacia la frente o detrás de la cabeza.', requiresVelocity: false }
  ],
  'Ley de Hill — Máquinas y Poleas': [
    // --- Dominantes de Rodilla (Máquinas y Poleas) ---
    { name: 'Extensión de Cuádriceps en Máquina (Leg Extension)', family: 'Dominantes de Rodilla', description: 'Extensión bilateral guiada de rodillas para aislamiento analítico y fortalecimiento de las cuatro cabezas del cuádriceps.', requiresVelocity: false },
    { name: 'Extensión de Cuádriceps Unilateral en Máquina (Single-Leg Extension)', family: 'Dominantes de Rodilla', description: 'Extensión de rodilla a una pierna (isotónica o isométrica a 45°–60°) ideal para corregir asimetrías y readaptar tendón rotuliano.', requiresVelocity: false },
    { name: 'Prensa de Piernas Horizontal en Máquina (Horizontal Leg Press)', family: 'Dominantes de Rodilla', description: 'Empuje bilateral o unilateral en prensa selectorizada horizontal con soporte lumbar completo.', requiresVelocity: true },
    { name: 'Prensa de Piernas Inclinada 45° (45° Leg Press)', family: 'Dominantes de Rodilla', description: 'Empuje pesado de tren inferior en prensa de discos a 45° permitiendo alta sobrecarga mecánica de cuádriceps y glúteos sin carga axial vertebral.', requiresVelocity: true },
    { name: 'Prensa de Piernas Unilateral (Single-Leg Press)', family: 'Dominantes de Rodilla', description: 'Empuje a una sola pierna en prensa inclinada u horizontal para fuerza máxima unilateral segura sin factor limitante de equilibrio.', requiresVelocity: true },
    { name: 'Sentadilla Búlgara en Multipower (Smith Machine Bulgarian Split Squat)', family: 'Dominantes de Rodilla', description: 'Sentadilla unilateral con pie trasero elevado en barra guiada Multipower para máxima estabilidad y foco en producción de fuerza.', requiresVelocity: true },
    { name: 'Sentadilla con Cinturón en Máquina o Polea (Belt Squat)', family: 'Dominantes de Rodilla', description: 'Sentadilla cargada directamente en la cadera mediante cinturón, eliminando al 100% la compresión espinal y el estrés sobre los hombros.', requiresVelocity: true },
    { name: 'Sentadilla en Máquina Guiada / V-Squat (V-Squat / Lever Squat)', family: 'Dominantes de Rodilla', description: 'Sentadilla en máquina de palanca o arco guiado para estímulo intenso de cuádriceps y glúteo con respaldo dorsal.', requiresVelocity: true },
    { name: 'Sentadilla en Multipower (Smith Machine Squat)', family: 'Dominantes de Rodilla', description: 'Sentadilla ejecutada en riel vertical o ligeramente inclinado permitiendo ajustar posición de pies para priorizar cuádriceps o glúteo.', requiresVelocity: true },
    { name: 'Sentadilla Hack en Máquina (Hack Squat)', family: 'Dominantes de Rodilla', description: 'Sentadilla profunda con espalda apoyada en carro inclinado para máxima demanda mecánica sobre el cuádriceps en flexión completa.', requiresVelocity: true },
    { name: 'Sentadilla Péndulo en Máquina (Pendulum Squat)', family: 'Dominantes de Rodilla', description: 'Sentadilla en trayectoria pendular ergonómica que maximiza el perfil de resistencia en flexión profunda de rodilla.', requiresVelocity: true },
    { name: 'Sentadilla Split / Estocada en Multipower (Smith Machine Split Squat)', family: 'Dominantes de Rodilla', description: 'Zancada estática o inversa en Multipower ofreciendo trayectoria estable para sobrecarga unilateral de pierna.', requiresVelocity: true },

    // --- Dominantes de Cadera y Cadena Posterior (Máquinas y Poleas) ---
    { name: 'Curl Femoral de Pie / Unilateral en Máquina (Standing Single-Leg Curl)', family: 'Cadera y Cadena Posterior', description: 'Flexión unilateral de rodilla de pie en máquina para equilibrio derecha/izquierda de isquiosurales.', requiresVelocity: false },
    { name: 'Curl Femoral Sentado en Máquina (Seated Leg Curl)', family: 'Cadera y Cadena Posterior', description: 'Flexión de rodillas con cadera flexionada a 90°, colocando a los isquiosurales en pre-estiramiento óptimo para hipertrofia y fuerza.', requiresVelocity: false },
    { name: 'Curl Femoral Tumbado en Máquina (Lying Leg Curl)', family: 'Cadera y Cadena Posterior', description: 'Flexión de rodillas en decúbito prono trabajando los isquiosurales con la cadera cerca de extensión neutra.', requiresVelocity: false },
    { name: 'Extensión de Cadera en Máquina de Glúteo (Glute Kickback Machine)', family: 'Cadera y Cadena Posterior', description: 'Patada posterior guiada en máquina específica para aislamiento concéntrico del glúteo mayor.', requiresVelocity: false },
    { name: 'Extensión de Cadera en Polea Baja (Cable Glute Kickback)', family: 'Cadera y Cadena Posterior', description: 'Extensión unilateral de cadera con tobillera en polea baja manteniendo tensión continua en todo el recorrido.', requiresVelocity: false },
    { name: 'Hip Thrust en Máquina Guiada (Hip Thrust Machine)', family: 'Cadera y Cadena Posterior', description: 'Extensión de cadera en estación específica con cinturón o rodillo acolchado para cargas pesadas de glúteo con rápida configuración.', requiresVelocity: true },
    { name: 'Hip Thrust en Multipower (Smith Machine Hip Thrust)', family: 'Cadera y Cadena Posterior', description: 'Empuje de cadera en barra guiada facilitando la estabilidad lateral durante series pesadas o unilaterales.', requiresVelocity: true },
    { name: 'Hiperextensión Inversa en Máquina (Reverse Hyperextension)', family: 'Cadera y Cadena Posterior', description: 'Elevación posterior del tren inferior con torso apoyado para descompresión lumbar y fortalecimiento de glúteos e isquios.', requiresVelocity: false },
    { name: 'Hiperextensiones en Banco Romano 45° / Máquina (Back Extension)', family: 'Cadera y Cadena Posterior', description: 'Extensión de cadera y/o columna lumbar en banco romano a 45°, GHD o máquina selectorizada lumbar.', requiresVelocity: false },
    { name: 'Peso Muerto Rumano en Multipower (Smith Machine Romanian Deadlift)', family: 'Cadera y Cadena Posterior', description: 'Bisagra de cadera controlada en Multipower manteniendo trayectoria constante pegada a los muslos.', requiresVelocity: true },
    { name: 'Peso Muerto Rumano / Pull-Through en Polea Baja (Cable Pull-Through / RDL)', family: 'Cadera y Cadena Posterior', description: 'Bisagra de cadera frente o de espaldas a la polea baja con vector horizontal constante hacia atrás, ideal para patrón de salto.', requiresVelocity: false },

    // --- Empuje de Tren Superior (Máquinas y Poleas) ---
    { name: 'Aperturas en Máquina / Pec Deck (Pec Deck / Machine Chest Fly)', family: 'Empuje Tren Superior', description: 'Aducción horizontal guiada con tensión constante desde máximo estiramiento hasta contracción completa del pectoral.', requiresVelocity: false },
    { name: 'Cruces en Polea Alta (High-to-Low Cable Fly)', family: 'Empuje Tren Superior', description: 'Aducción convergente desde poleas altas hacia abajo enfocada en fibras costales/inferiores del pectoral.', requiresVelocity: false },
    { name: 'Cruces en Polea Baja (Low-to-High Cable Fly)', family: 'Empuje Tren Superior', description: 'Aducción ascendente desde poleas bajas enfatizando el haz clavicular del pectoral y deltoides anterior.', requiresVelocity: false },
    { name: 'Cruces en Polea Media (Mid Cable Chest Fly)', family: 'Empuje Tren Superior', description: 'Aducción horizontal con cables a la altura de los hombros manteniendo tensión uniforme en pectoral.', requiresVelocity: false },
    { name: 'Fondos Asistidos o en Máquina Sentado (Assisted / Machine Dips)', family: 'Empuje Tren Superior', description: 'Empuje vertical descendente asistido con contrapeso o en máquina de palanca para tríceps y pectoral inferior.', requiresVelocity: false },
    { name: 'Press de Banca en Multipower (Smith Machine Bench Press)', family: 'Empuje Tren Superior', description: 'Empuje horizontal plano en barra guiada permitiendo enfoque en producción de fuerza sin demanda estabilizadora lateral.', requiresVelocity: true },
    { name: 'Press de Hombros en Máquina (Machine Shoulder Press)', family: 'Empuje Tren Superior', description: 'Empuje vertical guiado (convergente o selectorizado) con agarre prono o neutro para deltoides y tríceps.', requiresVelocity: true },
    { name: 'Press de Hombros en Multipower (Smith Machine Overhead Press)', family: 'Empuje Tren Superior', description: 'Press vertical sentado en riel guiado Multipower para trabajo controlado de fuerza en hombros.', requiresVelocity: true },
    { name: 'Press de Pecho Declinado en Máquina (Decline Machine Chest Press)', family: 'Empuje Tren Superior', description: 'Empuje convergente descendente en máquina de discos o placas para pectoral inferior y tríceps.', requiresVelocity: true },
    { name: 'Press de Pecho en Máquina Convergente / Horizontal (Machine Chest Press)', family: 'Empuje Tren Superior', description: 'Empuje horizontal sentado en máquina guiada o convergente tipo Hammer Strength para fuerza segura de tren superior.', requiresVelocity: true },
    { name: 'Press de Pecho Inclinado en Máquina (Incline Machine Chest Press)', family: 'Empuje Tren Superior', description: 'Empuje ascendente en máquina convergente o de placas orientado al pectoral superior y hombro anterior.', requiresVelocity: true },
    { name: 'Press Inclinado en Multipower (Smith Machine Incline Press)', family: 'Empuje Tren Superior', description: 'Press en banco inclinado (30°–45°) dentro de Multipower para estímulo preciso del pectoral clavicular.', requiresVelocity: true },

    // --- Tracción de Tren Superior (Máquinas y Poleas) ---
    { name: 'Dominadas Asistidas en Máquina (Assisted Pull-up Machine)', family: 'Tracción Tren Superior', description: 'Tracción vertical con plataforma de contrapeso regulable para progresar hacia dominadas estrictas completas.', requiresVelocity: false },
    { name: 'Face Pull en Polea Alta con Cuerda (Cable Face Pull)', family: 'Tracción Tren Superior', description: 'Tracción hacia la frente con cuerda en polea alta separando manos en rotación externa; fundamental para salud del hombro de vóleibol.', requiresVelocity: false },
    { name: 'Jalón al Pecho Agarre Neutro / Cerrado (Close / Neutral-Grip Lat Pulldown)', family: 'Tracción Tren Superior', description: 'Tracción vertical en polea alta con triángulo o barra neutra enfatizando la extensión sagital del hombro y dorsal ancho.', requiresVelocity: true },
    { name: 'Jalón al Pecho Agarre Supino (Supinated / Underhand Lat Pulldown)', family: 'Tracción Tren Superior', description: 'Tracción vertical en polea alta con palmas hacia el atleta involucrando intensamente dorsal inferior y bíceps.', requiresVelocity: true },
    { name: 'Jalón al Pecho en Polea Alta Agarre Prono (Wide-Grip Lat Pulldown)', family: 'Tracción Tren Superior', description: 'Tracción vertical clásica en polea alta con barra ancha hacia el esternón y depresión escapular controlada.', requiresVelocity: true },
    { name: 'Jalón Unilateral en Polea Alta (Single-Arm Cable Lat Pulldown)', family: 'Tracción Tren Superior', description: 'Tracción vertical a un brazo en estación de cable alineando perfectamente las fibras del dorsal ancho de cada lado.', requiresVelocity: false },
    { name: 'Pullover en Máquina (Machine Pullover)', family: 'Tracción Tren Superior', description: 'Extensión de hombro en arco completo sentado en máquina específica para aislamiento de dorsal ancho sin fatiga de bíceps.', requiresVelocity: false },
    { name: 'Pullover en Polea Alta con Brazos Rectos (Straight-Arm Cable Pulldown)', family: 'Tracción Tren Superior', description: 'Extensión de hombro de pie frente a polea alta con barra o cuerda manteniendo codos semi-extendidos para dorsal y core.', requiresVelocity: false },
    { name: 'Remo Convergente / Hammer en Máquina (Iso-Lateral Plate-Loaded Row)', family: 'Tracción Tren Superior', description: 'Tracción horizontal pesada independiente por brazo en máquina de discos con apoyo torácico.', requiresVelocity: true },
    { name: 'Remo en Polea Baja Sentado (Seated Cable Row)', family: 'Tracción Tren Superior', description: 'Tracción horizontal en estación de polea baja con agarre cerrado, neutro o barra ancha para densidad de espalda media y dorsal.', requiresVelocity: true },
    { name: 'Remo Sentado en Máquina con Apoyo al Pecho (Chest-Supported Machine Row)', family: 'Tracción Tren Superior', description: 'Remo selectorizado sentado con almohadilla pectoral y agarres pronos o neutros para retracción escapular limpia.', requiresVelocity: true },
    { name: 'Remo Unilateral en Polea (Single-Arm Cable Row)', family: 'Tracción Tren Superior', description: 'Tracción horizontal a un brazo sentado o en media rodilla frente a polea para fuerza unilateral y control rotacional.', requiresVelocity: false },

    // --- Zona Media (Core) en Máquinas y Poleas ---
    { name: 'Abdominales en Máquina (Ab Crunch Machine)', family: 'Core en Máquinas y Poleas', description: 'Flexión controlada de columna toracolumbar contra resistencia selectorizada para fortalecimiento del recto abdominal.', requiresVelocity: false },
    { name: 'Crunch en Polea Alta de Rodillas (Kneeling Cable Crunch)', family: 'Core en Máquinas y Poleas', description: 'Flexión espinal de rodillas sujetando cuerda desde polea alta con carga progresiva cuantificable.', requiresVelocity: false },
    { name: 'Leñador en Polea Alta a Baja (High-to-Low Cable Woodchopper)', family: 'Core en Máquinas y Poleas', description: 'Tracción-empuje diagonal rotacional descendente en cable integrando oblicuos, cadera y transferencia a golpeo aéreo.', requiresVelocity: false },
    { name: 'Leñador en Polea Baja a Alta (Low-to-High Cable Woodchopper)', family: 'Core en Máquinas y Poleas', description: 'Rotación diagonal ascendente en polea baja transfiriendo fuerza desde piernas hacia tronco y cintura escapular.', requiresVelocity: false },
    { name: 'Press Pallof en Polea (Cable Pallof Press)', family: 'Core en Máquinas y Poleas', description: 'Empuje isométrico/dinámico frente al esternón con cable lateral resistiendo el torque rotacional con carga exacta en placas.', requiresVelocity: false },
    { name: 'Rotación de Tronco en Máquina (Rotary Torso Machine)', family: 'Core en Máquinas y Poleas', description: 'Rotación controlada de tronco contra resistencia guiada para fortalecimiento de oblicuos internos y externos.', requiresVelocity: false },

    // --- Accesorios / Analíticos en Máquinas y Poleas ---
    { name: 'Abductores de Cadera en Máquina (Hip Abduction Machine)', family: 'Accesorios y Aislamiento', description: 'Abducción bilateral sentada contra almohadillas fortaleciendo glúteo medio, menor y tensor de la fascia lata.', requiresVelocity: false },
    { name: 'Aductores de Cadera en Máquina (Hip Adduction Machine)', family: 'Accesorios y Aislamiento', description: 'Aducción controlada de cadera en máquina para fortalecimiento de la musculatura inguinal y prevención de distensiones.', requiresVelocity: false },
    { name: 'Cruces Posteriores de Hombro en Polea (Cable Rear Delt Crossover)', family: 'Accesorios y Aislamiento', description: 'Abducción horizontal cruzando cables a la altura de los hombros sin accesorios para aislamiento puro de deltoides posterior.', requiresVelocity: false },
    { name: 'Curl Bayesian en Polea Baja (Bayesian Cable Curl)', family: 'Accesorios y Aislamiento', description: 'Curl unilateral de espaldas a la polea baja colocando el hombro en extensión para máximo estiramiento del bíceps.', requiresVelocity: false },
    { name: 'Curl de Bíceps en Máquina (Machine Bicep Curl)', family: 'Accesorios y Aislamiento', description: 'Flexión guiada de codos con brazos apoyados manteniendo tensión uniforme a lo largo de todo el arco articular.', requiresVelocity: false },
    { name: 'Curl de Bíceps en Polea Baja (Cable Bicep Curl)', family: 'Accesorios y Aislamiento', description: 'Flexión de codos de pie frente a polea baja con barra recta o Z ofreciendo tensión continua sin puntos muertos.', requiresVelocity: false },
    { name: 'Curl en Predicador / Banco Scott (Preacher / Scott Curl)', family: 'Accesorios y Aislamiento', description: 'Flexión estricta de codos en máquina predicador o banco Scott (barra Z / mancuerna) anulando cualquier balanceo de hombro.', requiresVelocity: false },
    { name: 'Curl Martillo con Cuerda en Polea (Cable Rope Hammer Curl)', family: 'Accesorios y Aislamiento', description: 'Flexión de codos en agarre neutro con cuerda en polea baja para braquial, braquiorradial y bíceps.', requiresVelocity: false },
    { name: 'Elevación de Gemelos de Pie en Máquina (Standing Machine Calf Raise)', family: 'Accesorios y Aislamiento', description: 'Flexión plantar con rodillas extendidas bajo hombreras guiadas para máxima sobrecarga del gastrocnemio.', requiresVelocity: false },
    { name: 'Elevación de Gemelos en Prensa de Piernas (Leg Press Calf Raise)', family: 'Accesorios y Aislamiento', description: 'Empuje plantar con la punta de los pies sobre la plataforma de la prensa manteniendo rodillas extendidas sin carga vertebral.', requiresVelocity: false },
    { name: 'Elevación de Gemelos Sentado en Máquina (Seated Machine Calf Raise)', family: 'Accesorios y Aislamiento', description: 'Flexión plantar en máquina específica sentado (rodillas a 90°) enfocada directamente en el sóleo y tendón aquiliano.', requiresVelocity: false },
    { name: 'Elevaciones Laterales en Máquina (Machine Lateral Raise)', family: 'Accesorios y Aislamiento', description: 'Abducción guiada de hombros con almohadillas en codos/antebrazos aislando el deltoides lateral.', requiresVelocity: false },
    { name: 'Elevaciones Laterales en Polea Baja (Cable Lateral Raise)', family: 'Accesorios y Aislamiento', description: 'Abducción unilateral de hombro desde polea baja aplicando máxima tensión desde los primeros grados del recorrido.', requiresVelocity: false },
    { name: 'Extensión de Tríceps en Polea Alta con Barra Recta o V (Bar Triceps Pushdown)', family: 'Accesorios y Aislamiento', description: 'Extensión bilateral de codos en polea alta con barra recta o barra en V permitiendo manejar cargas altas en tríceps.', requiresVelocity: false },
    { name: 'Extensión de Tríceps en Polea Alta con Cuerda (Cable Rope Triceps Pushdown)', family: 'Accesorios y Aislamiento', description: 'Extensión de codos en polea alta separando los extremos de la cuerda al final para contracción completa de la cabeza lateral.', requiresVelocity: false },
    { name: 'Extensión de Tríceps Sobre la Cabeza en Polea (Overhead Cable Triceps Extension)', family: 'Accesorios y Aislamiento', description: 'Extensión de codos de espaldas o inclinado frente a la polea trabajando la cabeza larga del tríceps en elongación.', requiresVelocity: false },
    { name: 'Extensión de Tríceps Unilateral en Polea (Single-Arm Cable Triceps Extension)', family: 'Accesorios y Aislamiento', description: 'Extensión de codo a una mano en polea alta (agarre prono, neutro o directo al cable) para simetría de brazos.', requiresVelocity: false },
    { name: 'Pájaros en Máquina / Pec Deck Inverso (Reverse Pec Deck)', family: 'Accesorios y Aislamiento', description: 'Abducción horizontal sentado mirando al respaldo de la máquina Pec Deck para deltoides posterior y trapecio medio.', requiresVelocity: false },
    { name: 'Rotación Externa de Hombro en Polea (Cable External Shoulder Rotation)', family: 'Accesorios y Aislamiento', description: 'Rotación externa glenohumeral a 0° o 90° de abducción en polea para infraespinoso, redondo menor y estabilidad de remate.', requiresVelocity: false }
  ],
  'Core, Estabilidad y Prevención': [
    { name: 'Abdominales Hollow Body (Hollow Body Hold)', family: 'Anti-Extensión y Core Anterior', description: 'Posición isométrica cóncava supina con retroversión pélvica activa y costillas cerradas para transferencia gimnástica y aérea.', requiresVelocity: false },
    { name: 'Bird Dog / Cuadrupedia Contralateral (Bird Dog)', family: 'Movilidad y Activación', description: 'Extensión simultánea de brazo y pierna opuesta en cuadrupedia sin rotación ni hiperextensión lumbar (protocolo McGill).', requiresVelocity: false },
    { name: 'Dead Bug', family: 'Anti-Extensión y Core Anterior', description: 'Extensión alterna de brazo y pierna contraria en decúbito supino (Dead Bug) manteniendo la zona lumbar pegada al suelo para control lumbopélvico.', requiresVelocity: false },
    { name: 'Deslizamientos por el Suelo (Floor Slides)', family: 'Movilidad y Activación', description: 'Deslizamiento escapular de brazos en decúbito supino o pared manteniendo zona lumbar neutra para movilidad de hombro y control torácico.', requiresVelocity: false },
    { name: 'Movilidad con Bandas y Foam Roller (Band & Foam Roller Mobility)', family: 'Movilidad y Activación', description: 'Protocolo de liberación miofascial y movilidad articular con bandas elásticas para apertura de cadera, columna torácica y hombros.', requiresVelocity: false },
    { name: 'Rotación de Cadera y Tobillo (Hip & Ankle Mobility Rotation)', family: 'Movilidad y Activación', description: 'Trabajo activo de rotación interna/externa de cadera y dorsiflexión de tobillo para optimizar mecánica de sentadilla y aterrizaje.', requiresVelocity: false },
    { name: 'Elevación de Piernas Colgado (Hanging Leg Raise)', family: 'Anti-Extensión y Core Anterior', description: 'Flexión de cadera y pelvis suspendido en barra fija, fortaleciendo la pared abdominal anterior y flexores profundos.', requiresVelocity: false },
    { name: 'Elevación de Piernas o Rodillas en Suelo (Lying Leg / Knee Raise)', family: 'Anti-Extensión y Core Anterior', description: 'Flexión y descenso excéntrico de piernas en decúbito supino manteniendo control de la pelvis y pared abdominal inferior.', requiresVelocity: false },
    { name: 'Levantamiento Turco con Kettlebell (Turkish Get-Up)', family: 'Estabilidad de Hombro y Escápula', description: 'Transición completa desde tumbado hasta de pie sosteniendo una pesa rusa sobre la cabeza; integra estabilidad 3D de hombro, cadera y core.', requiresVelocity: false },
    { name: 'Molino con Kettlebell (Kettlebell Windmill)', family: 'Anti-Rotación y Lateral', description: 'Bisagra oblicua de cadera manteniendo una pesa rusa bloqueada arriba para movilidad torácica, cadena lateral y estabilidad escapular.', requiresVelocity: false },
    { name: 'Paseo de Maleta Unilateral (Suitcase Carry)', family: 'Anti-Rotación y Lateral', description: 'Marcha sosteniendo una carga pesada en un solo lado sin inclinar el tronco, entrenando anti-flexión lateral y cuadrado lumbar.', requiresVelocity: false },
    { name: 'Paseo en Posición Frontal / Rack (Front-Rack Kettlebell Carry)', family: 'Anti-Extensión y Core Anterior', description: 'Marcha sosteniendo una o dos kettlebells frente al pecho en rack para rigidez torácica, respiración bajo carga y core anterior.', requiresVelocity: false },
    { name: 'Plancha Copenhague (Copenhagen Plank - Aductores)', family: 'Anti-Rotación y Lateral', description: 'Plancha lateral con pierna superior apoyada en banco para fortalecer isométricamente los aductores y prevenir pubalgias.', requiresVelocity: false },
    { name: 'Plancha Frontal (Plank)', family: 'Anti-Extensión y Core Anterior', description: 'Estabilización isométrica anti-extensión (con peso corporal o lastre) manteniendo alineación neutra de columna, pelvis y hombros.', requiresVelocity: false },
    { name: 'Plancha Lateral (Side Plank)', family: 'Anti-Rotación y Lateral', description: 'Estabilización isométrica anti-flexión lateral enfocada en oblicuos, glúteo medio y cuadrado lumbar.', requiresVelocity: false },
    { name: 'Press Pallof (Antirrotación)', family: 'Anti-Rotación y Lateral', description: 'Empuje horizontal con banda elástica lateral (Pallof Press) resistiendo la rotación del tronco. Clave para estabilidad rotacional del core.', requiresVelocity: false },
    { name: 'Rollout en Fitball / Balón Suizo (Swiss Ball Rollout)', family: 'Anti-Extensión y Core Anterior', description: 'Extensión progresiva de brazos rodando sobre fitball manteniendo glúteos y abdomen contraídos contra la hiperextensión lumbar.', requiresVelocity: false },
    { name: 'Rotación Externa de Hombro con Mancuerna o Banda (External Shoulder Rotation)', family: 'Estabilidad de Hombro y Escápula', description: 'Trabajo preventivo específico del manguito rotador (infraespinoso y redondo menor) para proteger el hombro lanzador/atacante.', requiresVelocity: false },
    { name: 'Rueda Abdominal (Ab Wheel Rollout)', family: 'Anti-Extensión y Core Anterior', description: 'Extensión controlada del tronco hacia adelante sobre rueda abdominal para máxima fuerza anti-extensión del core.', requiresVelocity: false },
    { name: 'Transporte Overhead con Mancuerna, Kettlebell o Disco (Overhead Carry)', family: 'Estabilidad de Hombro y Escápula', description: 'Marcha controlada sosteniendo carga bloqueada sobre la cabeza (unilateral o bilateral) para máxima estabilidad escapular y de core.', requiresVelocity: false },
    { name: 'YTWL Escapular en Banco Inclinado (Prone YTWL Scapular Raise)', family: 'Estabilidad de Hombro y Escápula', description: 'Secuencia de elevaciones escapulares tumbado prono para trapecio inferior/medio, serrato y salud postural del hombro.', requiresVelocity: false },
    { name: 'Band Pull-Apart (Estabilidad Escapular)', family: 'Estabilidad de Hombro y Escápula', description: 'Separación horizontal de banda elástica a la altura del pecho con brazos extendidos para activar romboides, trapecio medio y deltoides posterior.', requiresVelocity: false },
    { name: 'Aducción Isométrica con Balón (Adductor Squeeze ISO)', family: 'Anti-Rotación y Lateral', description: 'Compresión isométrica máxima de balón o espuma entre rodillas/tobillos en supino para prevención de pubalgias y dolor inguinal.', requiresVelocity: false },
    { name: 'Curl Nórdico Inverso (Reverse Nordic Curl)', family: 'Movilidad y Activación', description: 'Inclinación controlada hacia atrás desde rodillas manteniendo cadera extendida para fuerza excéntrica y protección del recto femoral y tendón rotuliano.', requiresVelocity: false },
    { name: 'Sentadilla Isométrica en Pared (Wall Sit — Tendón Rotuliano)', family: 'Movilidad y Activación', description: 'Sostén isométrico de 35–45 s con espalda apoyada en pared (RPE 6–7) con efecto analgésico y carga controlada sobre el tendón rotuliano.', requiresVelocity: false },
    { name: 'Movilidad de Cadera 90/90 (90/90 Hip Mobility)', family: 'Movilidad y Activación', description: 'Transiciones controladas sentado con ambas rodillas a 90° trabajando rotación interna y externa activa de cadera.', requiresVelocity: false },
    { name: 'Dorsiflexión de Tobillo contra Pared (Knee-to-Wall)', family: 'Movilidad y Activación', description: 'Avance controlado de la rodilla hacia la pared manteniendo el talón apoyado para ganar rango de dorsiflexión de tobillo y absorber aterrizajes.', requiresVelocity: false },
    { name: 'Open Books Torácicos (Thoracic Open Books)', family: 'Movilidad y Activación', description: 'Rotación torácica controlada en decúbito lateral abriendo el brazo superior hacia el suelo para movilidad de columna dorsal y salud del hombro rematador.', requiresVelocity: false }
  ],
  'Velocidad, Agilidad y Acondicionamiento': [
    // --- Velocidad Lineal y Aceleración ---
    { name: 'Sprint 10 m (Aceleración Inicial)', family: 'Velocidad Lineal y Aceleración', description: 'Salida explosiva cronometrada en 10 metros enfocada en proyección horizontal, primer paso y aplicación rápida de fuerza.', requiresVelocity: true },
    { name: 'Sprint 20–30 m (Velocidad Máxima)', family: 'Velocidad Lineal y Aceleración', description: 'Carrera lineal de 20 a 30 metros a máxima intensidad para evaluar fase de transición y velocidad punta.', requiresVelocity: true },
    { name: 'Salidas desde 2 o 3 Apoyos (Sprint Starts)', family: 'Velocidad Lineal y Aceleración', description: 'Salidas técnicas desde posición atlética o caída controlada (falling starts) para mejorar mecánica de primeros 3 pasos.', requiresVelocity: true },
    { name: 'Sprint Resistido con Banda o Trineo Ligero (Resisted Sprint)', family: 'Velocidad Lineal y Aceleración', description: 'Aceleración lineal con carga ligera (10–20% BW) para sobrecargar la fuerza horizontal sin alterar la mecánica de carrera.', requiresVelocity: true },

    // --- Agilidad y Cambio de Dirección (COD) ---
    { name: 'Test 5-0-5 (Cambio de Dirección 180°)', family: 'Agilidad y Cambio de Dirección (COD)', description: 'Aceleración, frenado brusco y giro de 180° midiendo déficit de cambio de dirección por pierna izquierda y derecha.', requiresVelocity: false },
    { name: 'Test T de Agilidad (T-Test)', family: 'Agilidad y Cambio de Dirección (COD)', description: 'Circuito en forma de T combinando sprint frontal, desplazamientos laterales (shuffle) y retroceso rápido.', requiresVelocity: false },
    { name: 'Pro-Agility 5-10-5 (Shuttle)', family: 'Agilidad y Cambio de Dirección (COD)', description: 'Desplazamiento explosivo 5 yd – 10 yd – 5 yd con dos cambios de dirección de 180°, estándar de agilidad lateral.', requiresVelocity: false },
    { name: 'Desplazamientos Laterales Defensivos (Shuffle Drills)', family: 'Agilidad y Cambio de Dirección (COD)', description: 'Desplazamientos rápidos en plano frontal manteniendo centro de gravedad bajo y base estable, específicos para cancha.', requiresVelocity: false },
    { name: 'Frenado y Desaceleración (Deceleration Drill)', family: 'Agilidad y Cambio de Dirección (COD)', description: 'Aceleración corta seguida de frenado seco en 1–2 apoyos para entrenar absorción excéntrica y control de rodilla.', requiresVelocity: false },

    // --- Acondicionamiento y Ergómetros ---
    { name: 'Assault Bike / AirBike (Intervalos)', family: 'Acondicionamiento y Ergómetros', description: 'Trabajo interválico anaeróbico o aeróbico en bicicleta de aire (sprints 10–30 s o bloques continuos) sin impacto articular.', requiresVelocity: false },
    { name: 'Remo Ergómetro (Concept2 Row)', family: 'Acondicionamiento y Ergómetros', description: 'Acondicionamiento metabólico de cuerpo completo midiendo parciales por 500 m, vatios o calorías.', requiresVelocity: false },
    { name: 'SkiErg (Potencia de Tren Superior)', family: 'Acondicionamiento y Ergómetros', description: 'Tracción metabólica explosiva de dorsal, core y tríceps en ergómetro de esquí, ideal para intervalos sin carga en rodillas.', requiresVelocity: false },
    { name: 'Trineo Metabólico (Sled Conditioning)', family: 'Acondicionamiento y Ergómetros', description: 'Empujes y arrastres continuos de trineo por distancia o tiempo para capacidad de trabajo concéntrica con mínima fatiga excéntrica.', requiresVelocity: false },
    { name: 'Cuerda de Batalla (Battle Ropes)', family: 'Acondicionamiento y Ergómetros', description: 'Ondas alternas o dobles de alta frecuencia para acondicionamiento glucolítico de tren superior y estabilidad de core.', requiresVelocity: false }
  ]
};
