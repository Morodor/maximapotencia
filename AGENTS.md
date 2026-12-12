<!-- BEGIN:nextjs-agent-rules -->
# This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` before writing any code. Heed deprecation notices.
<!-- END:nextjs-agent-rules -->

# Reglas Permanentes de UI — Máxima Potencia

- **Modales / Pop-ups con tamaño fijo (sin saltos al cambiar pestañas o vistas internas):**
  - Todos los modales/pop-ups (especialmente los que contienen pestañas, pasos o botones que cambian el contenido interno) DEBEN tener un **alto y ancho fijos** tanto en web/escritorio como en móvil, de modo que **nunca cambien de tamaño ni peguen saltos** al alternar entre pestañas.
  - Patrón obligatorio para el contenedor del modal: `w-full max-w-2xl h-[84dvh] sm:h-[680px] max-h-[90dvh] flex flex-col overflow-hidden` (ajustando `max-w-*` según el tipo de modal, manteniendo siempre `h-[...dvh] sm:h-[...px] max-h-[90dvh]`).
  - Cabecera, barra de pestañas y pie de botones con `shrink-0`; área de contenido con `flex-1 overflow-y-auto custom-scrollbar`.
- **Sin emojis en la interfaz de usuario**: usar siempre iconos de `lucide-react`.
