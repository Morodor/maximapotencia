import React, { useState, useMemo, useRef, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { Search, ChevronDown, X, Check, Dumbbell } from 'lucide-react';

const normalizeSearchText = (str = '') =>
  String(str)
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[-_/(),.'’]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

const SHORT_CAT = {
  'Balístico Explosivo': 'Balístico',
  'Derivados del Levantamiento de Pesas (DLP)': 'DLP Olímpico',
  'DLP (Derivados del Levantamiento Olímpico)': 'DLP Olímpico',
  'Ley de Hill (Fuerza)': 'Pesos Libres',
  'Ley de Hill — Máquinas y Poleas': 'Máquinas / Poleas',
  'Velocidad, Agilidad y Acondicionamiento': 'Velocidad & COD',
  'Core, Estabilidad y Prevención': 'Core & Prev.',
  'Movilidad y Activación': 'Movilidad'
};

const CAT_ORDER = ['DLP Olímpico', 'Pesos Libres', 'Máquinas / Poleas', 'Balístico', 'Velocidad & COD', 'Core & Prev.', 'Movilidad'];

/**
 * Selector inteligente de ejercicios con modal espacioso estilo catálogo:
 * Buscador arriba + pestañas de Tipo/Categoría + tarjetas legibles (tamaño fijo sin saltos).
 */
export const ExerciseSearchSelect = ({
  value = '',
  onChange,
  options = [],
  exercisesMap = null,
  placeholder = 'Seleccionar ejercicio...',
  required = false,
  disabled = false,
  size = 'md', // 'sm' | 'md'
  className = ''
}) => {
  const [isOpen, setIsOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [selectedCat, setSelectedCat] = useState('ALL');
  const [selectedFamily, setSelectedFamily] = useState('ALL');
  const inputRef = useRef(null);

  // Mapa nombre -> { category, fullCategory, description, family, startPos, catchPos, keyDiff }
  const metaLookup = useMemo(() => {
    const map = {};
    if (exercisesMap && typeof exercisesMap === 'object') {
      Object.entries(exercisesMap).forEach(([cat, arr]) => {
        (arr || []).forEach(ex => {
          if (ex?.name) {
            map[ex.name] = {
              category: SHORT_CAT[cat] || cat,
              fullCategory: cat,
              description: ex.description || '',
              family: ex.family || '',
              startPos: ex.startPos || '',
              catchPos: ex.catchPos || '',
              keyDiff: ex.keyDiff || ''
            };
          }
        });
      });
    }
    return map;
  }, [exercisesMap]);

  // Normalizar opciones entrantes (strings u objetos { name, category, description })
  const normalizedOptions = useMemo(() => {
    const seen = new Set();
    const list = [];
    for (const raw of (options || [])) {
      const name = typeof raw === 'string' ? raw : (raw?.name || raw?.value || '');
      if (!name || seen.has(name)) continue;
      seen.add(name);
      const meta = metaLookup[name] || {};
      const cat = (typeof raw === 'object' && raw?.category)
        ? (SHORT_CAT[raw.category] || raw.category)
        : (meta.category || 'General');
      const desc = (typeof raw === 'object' && raw?.description)
        ? raw.description
        : (meta.description || '');
      const family = (typeof raw === 'object' && raw?.family) ? raw.family : (meta.family || '');
      const startPos = (typeof raw === 'object' && raw?.startPos) ? raw.startPos : (meta.startPos || '');
      const catchPos = (typeof raw === 'object' && raw?.catchPos) ? raw.catchPos : (meta.catchPos || '');
      const keyDiff = (typeof raw === 'object' && raw?.keyDiff) ? raw.keyDiff : (meta.keyDiff || '');
      list.push({
        name,
        category: cat,
        description: desc,
        family,
        startPos,
        catchPos,
        keyDiff,
        normName: normalizeSearchText(name),
        normCat: normalizeSearchText(cat),
        normDesc: normalizeSearchText(`${desc} ${family} ${startPos} ${catchPos} ${keyDiff}`)
      });
    }
    return list;
  }, [options, metaLookup]);

  // Categorías disponibles con su contador según la búsqueda actual
  const queryMatchedOptions = useMemo(() => {
    const normQuery = normalizeSearchText(query);
    if (!normQuery) return normalizedOptions;

    const tokens = normQuery.split(' ').filter(Boolean);
    const matches = [];

    for (const opt of normalizedOptions) {
      const haystack = `${opt.normName} ${opt.normCat} ${opt.normDesc}`;
      const allMatch = tokens.every(tok => haystack.includes(tok));
      if (!allMatch) continue;

      let score = 0;
      if (opt.normName.startsWith(normQuery)) score += 30;
      else if (opt.normName.includes(normQuery)) score += 15;
      tokens.forEach(tok => {
        if (opt.normName.startsWith(tok)) score += 8;
        else if (` ${opt.normName} `.includes(` ${tok}`)) score += 4;
      });
      matches.push({ ...opt, score });
    }

    return matches.sort((a, b) => (b.score - a.score) || a.name.localeCompare(b.name, 'es'));
  }, [normalizedOptions, query]);

  const categories = useMemo(() => {
    const counts = new Map();
    normalizedOptions.forEach(opt => {
      if (!counts.has(opt.category)) counts.set(opt.category, 0);
    });
    queryMatchedOptions.forEach(opt => {
      counts.set(opt.category, (counts.get(opt.category) || 0) + 1);
    });
    return Array.from(counts.entries())
      .map(([cat, count]) => ({ cat, count }))
      .sort((a, b) => {
        const ia = CAT_ORDER.indexOf(a.cat);
        const ib = CAT_ORDER.indexOf(b.cat);
        if (ia !== -1 && ib !== -1) return ia - ib;
        if (ia !== -1) return -1;
        if (ib !== -1) return 1;
        return a.cat.localeCompare(b.cat, 'es');
      });
  }, [normalizedOptions, queryMatchedOptions]);

  const catFilteredOptions = useMemo(() => {
    if (selectedCat === 'ALL') return queryMatchedOptions;
    return queryMatchedOptions.filter(opt => opt.category === selectedCat);
  }, [queryMatchedOptions, selectedCat]);

  const availableFamilies = useMemo(() => {
    if (selectedCat === 'ALL') return [];
    const fams = new Map();
    catFilteredOptions.forEach(opt => {
      if (opt.family) fams.set(opt.family, (fams.get(opt.family) || 0) + 1);
    });
    return Array.from(fams.entries()).map(([fam, count]) => ({ fam, count }));
  }, [catFilteredOptions, selectedCat]);

  const visibleOptions = useMemo(() => {
    if (selectedFamily === 'ALL' || availableFamilies.length <= 1) return catFilteredOptions;
    return catFilteredOptions.filter(opt => opt.family === selectedFamily);
  }, [catFilteredOptions, selectedFamily, availableFamilies.length]);

  // Escape para cerrar modal
  useEffect(() => {
    if (!isOpen) return undefined;
    const onKey = (e) => {
      if (e.key === 'Escape') {
        setIsOpen(false);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isOpen]);

  const openModal = () => {
    if (disabled) return;
    setIsOpen(true);
    setQuery('');
    setSelectedCat('ALL');
    setSelectedFamily('ALL');
    setTimeout(() => {
      inputRef.current?.focus();
    }, 30);
  };

  const selectOption = (name) => {
    onChange?.(name);
    setIsOpen(false);
    setQuery('');
  };

  const padCls = size === 'sm' ? 'px-3 py-2 text-xs' : 'px-3.5 py-2.5 text-sm';

  const modalNode = isOpen ? (
    <div
      className="fixed inset-0 z-[100] bg-slate-950/85 backdrop-blur-sm flex items-center justify-center p-3 sm:p-4 animate-in fade-in duration-150"
      onClick={() => setIsOpen(false)}
    >
      <div
        className="w-full max-w-3xl h-[84dvh] sm:h-[680px] max-h-[90dvh] bg-slate-900 border border-slate-700/80 rounded-2xl shadow-2xl flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Cabecera fija con buscador */}
        <div className="shrink-0 p-4 sm:p-5 border-b border-slate-800 bg-slate-950/70 space-y-3">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2 min-w-0">
              <Dumbbell className="w-5 h-5 text-red-500 shrink-0" />
              <div className="min-w-0">
                <h3 className="text-sm sm:text-base font-black text-white truncate">
                  Seleccionar Ejercicio
                </h3>
                <p className="text-[11px] text-slate-400 truncate">
                  Filtra por tipo o busca en español / inglés
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setIsOpen(false)}
              className="p-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white transition-colors shrink-0"
              title="Cerrar"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* Buscador grande arriba */}
          <div className="relative flex items-center">
            <Search className="w-4 h-4 text-red-400 absolute left-3.5 pointer-events-none" />
            <input
              ref={inputRef}
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Buscar ejercicio (ej. sentadilla, squat, snatch, jalón, búlgara, balón)..."
              className="w-full bg-slate-900 border border-slate-700 focus:border-red-500 focus:ring-2 focus:ring-red-500/30 rounded-xl pl-10 pr-9 py-2.5 text-sm text-white placeholder:text-slate-500 focus:outline-none"
            />
            {query && (
              <button
                type="button"
                onClick={() => {
                  setQuery('');
                  inputRef.current?.focus();
                }}
                className="absolute right-2.5 p-1 text-slate-400 hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>

          {/* Barra de Categorías / Tipos de Ejercicio (shrink-0) */}
          {categories.length > 1 && (
            <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5 custom-scrollbar">
              <button
                type="button"
                onClick={() => setSelectedCat('ALL')}
                className={`px-3 py-1.5 rounded-xl text-[11px] font-extrabold border whitespace-nowrap transition-all shrink-0 ${
                  selectedCat === 'ALL'
                    ? 'bg-red-600 border-red-500 text-white shadow'
                    : 'bg-slate-900 border-slate-800 text-slate-300 hover:text-white hover:border-slate-700'
                }`}
              >
                Todos ({queryMatchedOptions.length})
              </button>
              {categories.map(({ cat, count }) => {
                const active = selectedCat === cat;
                return (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => {
                      setSelectedCat(cat);
                      setSelectedFamily('ALL');
                    }}
                    className={`px-3 py-1.5 rounded-xl text-[11px] font-extrabold border whitespace-nowrap transition-all shrink-0 ${
                      active
                        ? 'bg-amber-500 border-amber-400 text-slate-950 shadow'
                        : 'bg-slate-900 border-slate-800 text-slate-300 hover:text-white hover:border-slate-700'
                    }`}
                  >
                    {cat} ({count})
                  </button>
                );
              })}
            </div>
          )}

          {/* Sub-filtros por familia técnica (DLP: Arranque, Cargada, Envión/Jerk, Tirones) */}
          {availableFamilies.length > 1 && (
            <div className="flex items-center gap-1.5 overflow-x-auto custom-scrollbar pb-0.5">
              <button
                type="button"
                onClick={() => setSelectedFamily('ALL')}
                className={`px-2.5 py-1 rounded-lg text-[10px] font-bold border whitespace-nowrap transition-all shrink-0 ${
                  selectedFamily === 'ALL'
                    ? 'bg-red-600 border-red-500 text-white'
                    : 'bg-slate-900 border-slate-800 text-slate-400 hover:text-white'
                }`}
              >
                Todas las variantes ({catFilteredOptions.length})
              </button>
              {availableFamilies.map(({ fam, count }) => (
                <button
                  key={fam}
                  type="button"
                  onClick={() => setSelectedFamily(fam)}
                  className={`px-2.5 py-1 rounded-lg text-[10px] font-bold border whitespace-nowrap transition-all shrink-0 ${
                    selectedFamily === fam
                      ? 'bg-red-600 border-red-500 text-white'
                      : 'bg-slate-900 border-slate-800 text-slate-400 hover:text-white'
                  }`}
                >
                  {fam} ({count})
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Cuadrícula scrolleable de tarjetas de ejercicios */}
        <div className="flex-1 overflow-y-auto custom-scrollbar p-4 sm:p-5">
          {visibleOptions.length === 0 ? (
            <div className="h-full flex flex-col items-center justify-center text-center py-12 space-y-2">
              <Search className="w-8 h-8 text-slate-600" />
              <p className="text-sm font-bold text-slate-300">
                No se encontraron ejercicios para «{query}»
              </p>
              <button
                type="button"
                onClick={() => {
                  setQuery('');
                  setSelectedCat('ALL');
                }}
                className="px-3.5 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs font-bold text-amber-300"
              >
                Ver todo el catálogo
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {visibleOptions.map((opt) => {
                const isSelected = value === opt.name;
                return (
                  <button
                    key={opt.name}
                    type="button"
                    onClick={() => selectOption(opt.name)}
                    className={`text-left p-3.5 rounded-xl border transition-all flex flex-col justify-between gap-1.5 ${
                      isSelected
                        ? 'bg-emerald-500/15 border-emerald-400 ring-1 ring-emerald-400/40'
                        : 'bg-slate-950/70 hover:bg-slate-800/80 border-slate-800 hover:border-slate-600'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <span className={`text-xs sm:text-sm font-bold leading-snug ${isSelected ? 'text-emerald-200' : 'text-white'}`}>
                        {opt.name}
                      </span>
                      {isSelected && <Check className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />}
                    </div>

                    {(opt.startPos || opt.catchPos) && (
                      <div className="flex flex-wrap gap-1">
                        {opt.startPos && (
                          <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded bg-slate-900 border border-slate-700/80 text-sky-300 truncate max-w-full">
                            Salida: {opt.startPos}
                          </span>
                        )}
                        {opt.catchPos && (
                          <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded bg-slate-900 border border-slate-700/80 text-amber-300 truncate max-w-full">
                            Recepción: {opt.catchPos}
                          </span>
                        )}
                      </div>
                    )}

                    {(opt.keyDiff || opt.description) && (
                      <p className="text-[11px] text-slate-400 line-clamp-2 leading-snug">
                        {opt.keyDiff || opt.description}
                      </p>
                    )}

                    <div className="pt-0.5">
                      <span className="inline-block text-[10px] font-bold px-2 py-0.5 rounded-md bg-slate-900 border border-slate-700/80 text-amber-300">
                        {opt.category}
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* Pie fijo */}
        <div className="shrink-0 px-4 sm:px-5 py-3 border-t border-slate-800 bg-slate-950/70 flex items-center justify-between gap-2 text-xs">
          <span className="text-slate-400 truncate">
            {visibleOptions.length} {visibleOptions.length === 1 ? 'ejercicio' : 'ejercicios'}
            {value ? ` · Actual: ${value}` : ''}
          </span>
          <button
            type="button"
            onClick={() => setIsOpen(false)}
            className="px-4 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-white font-bold text-xs shrink-0"
          >
            Cerrar
          </button>
        </div>
      </div>
    </div>
  ) : null;

  return (
    <div className={`relative min-w-0 ${className}`}>
      {/* Input oculto para validación HTML5 nativa si required=true */}
      {required && (
        <input
          type="text"
          tabIndex={-1}
          required
          value={value || ''}
          onChange={() => {}}
          aria-hidden="true"
          className="sr-only pointer-events-none"
        />
      )}

      <div
        role="button"
        tabIndex={disabled ? -1 : 0}
        onClick={openModal}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            openModal();
          }
        }}
        className={`w-full bg-slate-800 border border-slate-700 hover:border-slate-500 rounded-xl ${padCls} text-white flex items-center justify-between gap-2 cursor-pointer transition-colors focus:outline-none focus:ring-2 focus:ring-red-500 ${
          disabled ? 'opacity-60 cursor-not-allowed' : ''
        }`}
      >
        <div className="flex items-center gap-2 min-w-0">
          <Search className="w-3.5 h-3.5 text-slate-400 shrink-0" />
          <span className={`truncate ${value ? 'text-white font-medium' : 'text-slate-400'}`}>
            {value || placeholder}
          </span>
        </div>

        <div className="flex items-center gap-1 shrink-0">
          {value && !disabled && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onChange?.('');
              }}
              className="p-0.5 rounded hover:bg-slate-700 text-slate-400 hover:text-white transition-colors"
              title="Limpiar selección"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
          <ChevronDown className="w-4 h-4 text-slate-400" />
        </div>
      </div>

      {modalNode && typeof document !== 'undefined' && createPortal(modalNode, document.body)}
    </div>
  );
};
