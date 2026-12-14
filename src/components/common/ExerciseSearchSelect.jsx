import React, { useState, useMemo, useRef, useEffect } from 'react';
import { Search, ChevronDown, X, Check } from 'lucide-react';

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
  'DLP (Derivados del Levantamiento Olímpico)': 'DLP Olímpico',
  'Complexes / Combinados (DLP)': 'Complex DLP',
  'Ley de Hill (Fuerza)': 'Pesos Libres',
  'Ley de Hill — Máquinas y Poleas': 'Máquinas / Poleas',
  'Core, Estabilidad y Prevención': 'Core & Prev.'
};

/**
 * Selector inteligente de ejercicios con búsqueda por texto libre (español o inglés,
 * sin tildes, palabras en cualquier orden).
 */
export const ExerciseSearchSelect = ({
  value = '',
  onChange,
  options = [],
  exercisesMap = null,
  placeholder = 'Buscar o seleccionar ejercicio...',
  required = false,
  disabled = false,
  size = 'md', // 'sm' | 'md'
  className = ''
}) => {
  const [isOpen, setIsOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [highlightIdx, setHighlightIdx] = useState(0);
  const containerRef = useRef(null);
  const inputRef = useRef(null);
  const listRef = useRef(null);

  // Mapa opcional nombre -> categoría para mostrar etiqueta informativa
  const categoryLookup = useMemo(() => {
    const map = {};
    if (exercisesMap && typeof exercisesMap === 'object') {
      Object.entries(exercisesMap).forEach(([cat, arr]) => {
        (arr || []).forEach(ex => {
          if (ex?.name) map[ex.name] = SHORT_CAT[cat] || cat;
        });
      });
    }
    return map;
  }, [exercisesMap]);

  // Normalizar opciones entrantes (pueden ser strings u objetos { name, category })
  const normalizedOptions = useMemo(() => {
    const seen = new Set();
    const list = [];
    for (const raw of (options || [])) {
      const name = typeof raw === 'string' ? raw : (raw?.name || raw?.value || '');
      if (!name || seen.has(name)) continue;
      seen.add(name);
      const cat = (typeof raw === 'object' && raw?.category)
        ? (SHORT_CAT[raw.category] || raw.category)
        : (categoryLookup[name] || '');
      list.push({
        name,
        category: cat,
        normName: normalizeSearchText(name),
        normCat: normalizeSearchText(cat)
      });
    }
    return list;
  }, [options, categoryLookup]);

  // Filtrado multi-palabra en cualquier orden (español + inglés + categoría)
  const filteredOptions = useMemo(() => {
    const normQuery = normalizeSearchText(query);
    if (!normQuery) return normalizedOptions;

    const tokens = normQuery.split(' ').filter(Boolean);
    const matches = [];

    for (const opt of normalizedOptions) {
      const haystack = `${opt.normName} ${opt.normCat}`;
      const allMatch = tokens.every(tok => haystack.includes(tok));
      if (!allMatch) continue;

      // Puntaje de relevancia: coincidencia al inicio > palabra exacta > subcadena
      let score = 0;
      if (opt.normName.startsWith(normQuery)) score += 30;
      else if (opt.normName.includes(normQuery)) score += 15;
      tokens.forEach(tok => {
        if (opt.normName.startsWith(tok)) score += 8;
        else if (` ${opt.normName} `.includes(` ${tok}`)) score += 4;
      });
      matches.push({ ...opt, score });
    }

    return matches.sort((a, b) => (b.score - a.score) || a.name.localeCompare(b.name));
  }, [normalizedOptions, query]);

  // Cerrar al hacer clic fuera
  useEffect(() => {
    if (!isOpen) return undefined;
    const handleOutside = (e) => {
      if (containerRef.current && !containerRef.current.contains(e.target)) {
        setIsOpen(false);
        setQuery('');
      }
    };
    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('touchstart', handleOutside);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('touchstart', handleOutside);
    };
  }, [isOpen]);

  useEffect(() => {
    setHighlightIdx(0);
  }, [query]);

  const openDropdown = () => {
    if (disabled) return;
    setIsOpen(true);
    setQuery('');
    setTimeout(() => {
      inputRef.current?.focus();
    }, 15);
  };

  const selectOption = (name) => {
    onChange?.(name);
    setIsOpen(false);
    setQuery('');
  };

  const handleKeyDown = (e) => {
    if (!isOpen) {
      if (e.key === 'Enter' || e.key === 'ArrowDown' || e.key === ' ') {
        e.preventDefault();
        openDropdown();
      }
      return;
    }

    if (e.key === 'Escape') {
      e.preventDefault();
      setIsOpen(false);
      setQuery('');
    } else if (e.key === 'ArrowDown') {
      e.preventDefault();
      setHighlightIdx(prev => Math.min(filteredOptions.length - 1, prev + 1));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setHighlightIdx(prev => Math.max(0, prev - 1));
    } else if (e.key === 'Enter') {
      e.preventDefault();
      const target = filteredOptions[highlightIdx];
      if (target) selectOption(target.name);
    }
  };

  const padCls = size === 'sm' ? 'px-3 py-2 text-xs' : 'px-3.5 py-2.5 text-sm';

  return (
    <div ref={containerRef} className={`relative min-w-0 ${className}`}>
      {/* Input oculto únicamente para validación HTML5 nativa si required=true */}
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

      {!isOpen ? (
        <div
          role="combobox"
          aria-expanded={isOpen}
          tabIndex={disabled ? -1 : 0}
          onClick={openDropdown}
          onKeyDown={handleKeyDown}
          className={`w-full bg-slate-800 border border-slate-700 hover:border-slate-600 rounded-xl ${padCls} text-white flex items-center justify-between gap-2 cursor-pointer transition-colors focus:outline-none focus:ring-2 focus:ring-red-500 ${
            disabled ? 'opacity-60 cursor-not-allowed' : ''
          }`}
        >
          <span className={`truncate ${value ? 'text-white font-medium' : 'text-slate-400'}`}>
            {value || placeholder}
          </span>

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
      ) : (
        <div className="w-full bg-slate-900 border border-red-500 ring-2 ring-red-500/30 rounded-xl flex items-center gap-2 px-3 py-2">
          <Search className="w-4 h-4 text-red-400 shrink-0" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder="Escribe en español o inglés (ej. squat, jalon, bulgara, curl)..."
            className="w-full bg-transparent text-white text-xs sm:text-sm focus:outline-none placeholder:text-slate-500"
          />
          {query && (
            <button
              type="button"
              onClick={() => {
                setQuery('');
                inputRef.current?.focus();
              }}
              className="text-slate-400 hover:text-white p-0.5"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      )}

      {isOpen && (
        <div className="absolute left-0 right-0 z-50 mt-1.5 bg-slate-900 border border-slate-700 rounded-2xl shadow-2xl overflow-hidden">
          <div className="px-3 py-1.5 bg-slate-950/80 border-b border-slate-800 flex items-center justify-between text-[10px] text-slate-400">
            <span>
              {filteredOptions.length} {filteredOptions.length === 1 ? 'ejercicio encontrado' : 'ejercicios encontrados'}
            </span>
            {value && (
              <span className="truncate max-w-[55%] text-emerald-400 font-semibold">
                Actual: {value}
              </span>
            )}
          </div>

          <div
            ref={listRef}
            className="max-h-64 overflow-y-auto custom-scrollbar divide-y divide-slate-800/50"
          >
            {filteredOptions.length === 0 ? (
              <div className="px-4 py-6 text-center text-xs text-slate-400">
                No hay coincidencias para &ldquo;{query}&rdquo;. Prueba con otra palabra clave (ej. press, remo, curl, squat).
              </div>
            ) : (
              filteredOptions.map((opt, idx) => {
                const isSelected = opt.name === value;
                const isHighlighted = idx === highlightIdx;
                return (
                  <button
                    key={opt.name}
                    type="button"
                    onMouseEnter={() => setHighlightIdx(idx)}
                    onClick={() => selectOption(opt.name)}
                    className={`w-full text-left px-3.5 py-2.5 flex items-center justify-between gap-2 text-xs sm:text-sm transition-colors cursor-pointer ${
                      isSelected
                        ? 'bg-red-600/20 text-white font-bold'
                        : isHighlighted
                          ? 'bg-slate-800 text-white'
                          : 'text-slate-200 hover:bg-slate-800/70'
                    }`}
                  >
                    <span className="min-w-0 flex-1 break-words leading-snug">
                      {opt.name}
                    </span>

                    <div className="flex items-center gap-1.5 shrink-0">
                      {opt.category && (
                        <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded bg-slate-800 border border-slate-700 text-slate-400 whitespace-nowrap">
                          {opt.category}
                        </span>
                      )}
                      {isSelected && <Check className="w-3.5 h-3.5 text-red-400 shrink-0" />}
                    </div>
                  </button>
                );
              })
            )}
          </div>
        </div>
      )}
    </div>
  );
};
