import React, { useState, useMemo, useEffect } from 'react';
import { useApp } from '../../context/AppContext';
import { 
  Search, 
  Dumbbell, 
  X, 
  Plus, 
  Edit3, 
  Trash2, 
  ShieldCheck, 
  Save, 
  RotateCcw,
  ChevronRight,
  Layers,
  Smartphone,
  ArrowUpRight,
  Target,
  Info
} from 'lucide-react';

const CATEGORY_ORDER = [
  'DLP (Derivados del Levantamiento Olímpico)',
  'Ley de Hill (Fuerza)',
  'Ley de Hill — Máquinas y Poleas',
  'Balístico Explosivo',
  'Velocidad, Agilidad y Acondicionamiento',
  'Core, Estabilidad y Prevención'
];

const CATEGORY_SHORT_LABELS = {
  'Balístico Explosivo': 'Balístico Explosivo',
  'DLP (Derivados del Levantamiento Olímpico)': 'DLP (Olímpico)',
  'Complexes / Combinados (DLP)': 'Complexes (DLP)',
  'Ley de Hill (Fuerza)': 'Fuerza — Pesos Libres',
  'Ley de Hill — Máquinas y Poleas': 'Fuerza — Máquinas y Poleas',
  'Velocidad, Agilidad y Acondicionamiento': 'Velocidad & Agilidad',
  'Core, Estabilidad y Prevención': 'Core & Prevención'
};

const normalizeSearch = (str = '') =>
  String(str)
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[-_/(),.'’]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

export const ExercisesView = () => {
  const { 
    exercises, 
    canEditExercises,
    addExercise, 
    updateExercise, 
    deleteExercise, 
    resetDefaultExercises 
  } = useApp();

  const [searchTerm, setSearchTerm] = useState('');
  const [selectedCategory, setSelectedCategory] = useState(null);
  const [selectedDlpFamily, setSelectedDlpFamily] = useState('all');
  const [activeExerciseDetail, setActiveExerciseDetail] = useState(null);

  // Estados para Modal de Crear / Editar (solo admins / entrenadores designados, guardado local)
  const [isEditorOpen, setIsEditorOpen] = useState(false);
  const [editingExercise, setEditingExercise] = useState(null);
  const [formData, setFormData] = useState({
    name: '',
    category: 'Ley de Hill (Fuerza)',
    newCategoryName: '',
    description: ''
  });

  const categories = useMemo(() => {
    const keys = Object.keys(exercises || {});
    return keys.sort((a, b) => {
      const ia = CATEGORY_ORDER.indexOf(a);
      const ib = CATEGORY_ORDER.indexOf(b);
      if (ia !== -1 && ib !== -1) return ia - ib;
      if (ia !== -1) return -1;
      if (ib !== -1) return 1;
      return a.localeCompare(b, 'es');
    });
  }, [exercises]);

  // Si la categoría activa desaparece tras borrar/filtrar, limpiar selección
  useEffect(() => {
    if (selectedCategory && !categories.includes(selectedCategory)) {
      setSelectedCategory(categories[0] || null);
    }
    setSelectedDlpFamily('all');
  }, [categories, selectedCategory]);

  // Lista visible según búsqueda global (insensible a tildes y orden de palabras) o categoría seleccionada
  const visibleGroups = useMemo(() => {
    const normQuery = normalizeSearch(searchTerm);

    if (normQuery) {
      const tokens = normQuery.split(' ').filter(Boolean);
      return categories
        .map((category) => {
          const scored = (exercises[category] || [])
            .map(ex => {
              const normName = normalizeSearch(ex.name);
              const normFam = normalizeSearch(ex.family || '');
              const normMeta = normalizeSearch(`${ex.startPos || ''} ${ex.catchPos || ''} ${ex.keyDiff || ''} ${ex.description || ''} ${category}`);
              const hay = `${normName} ${normFam} ${normMeta}`;
              if (!tokens.every(t => hay.includes(t))) return null;

              let score = 0;
              if (normName === normQuery) score += 100;
              else if (normName.startsWith(normQuery)) score += 60;
              else if (normName.includes(normQuery)) score += 35;
              if (normFam.includes(normQuery)) score += 20;
              tokens.forEach(t => {
                if (normName.startsWith(t)) score += 12;
                else if (normName.includes(t)) score += 7;
                else if (normFam.includes(t)) score += 5;
                else score += 2;
              });
              return { ex, score };
            })
            .filter(Boolean)
            .sort((a, b) => b.score - a.score || a.ex.name.localeCompare(b.ex.name, 'es'))
            .map(x => x.ex);

          return { category, items: scored };
        })
        .filter(g => g.items.length > 0);
    }

    if (!selectedCategory || !exercises[selectedCategory]) {
      return [];
    }

    return [{
      category: selectedCategory,
      items: exercises[selectedCategory] || []
    }];
  }, [categories, exercises, searchTerm, selectedCategory]);

  const handleOpenCreate = (presetCategory = null) => {
    if (!canEditExercises) return;
    setEditingExercise(null);
    setFormData({
      name: '',
      category: presetCategory || selectedCategory || categories[0] || 'Ley de Hill (Fuerza)',
      newCategoryName: '',
      description: ''
    });
    setIsEditorOpen(true);
  };

  const handleOpenEdit = (category, exercise) => {
    if (!canEditExercises) return;
    setEditingExercise({ originalCategory: category, originalName: exercise.name });
    setFormData({
      name: exercise.name,
      category: category,
      newCategoryName: '',
      description: exercise.description || ''
    });
    setIsEditorOpen(true);
  };

  const handleSaveExercise = async (e) => {
    e.preventDefault();
    if (!formData.name.trim() || !canEditExercises) return;

    const finalCategory = formData.category === '__NEW__'
      ? formData.newCategoryName.trim()
      : formData.category.trim();

    if (!finalCategory) {
      alert('Debes especificar una categoría para el ejercicio.');
      return;
    }

    let ok = false;
    if (editingExercise) {
      ok = await updateExercise(
        editingExercise.originalCategory,
        editingExercise.originalName,
        {
          name: formData.name,
          category: finalCategory,
          description: formData.description,
          requiresVelocity: true
        }
      );
    } else {
      ok = await addExercise(finalCategory, {
        name: formData.name,
        description: formData.description,
        requiresVelocity: true
      });
    }

    if (ok) {
      setSelectedCategory(finalCategory);
      setIsEditorOpen(false);
      if (activeExerciseDetail?.name === formData.name || activeExerciseDetail?.name === editingExercise?.originalName) {
        setActiveExerciseDetail(null);
      }
    }
  };

  const handleDeleteExercise = async (category, name) => {
    if (!canEditExercises) return;
    if (window.confirm(`¿Ocultar "${name}" en tu sesión y dispositivo? Esto no afecta a los demás usuarios.`)) {
      const ok = await deleteExercise(category, name);
      if (ok && activeExerciseDetail?.name === name) {
        setActiveExerciseDetail(null);
      }
    }
  };

  return (
    <div className="space-y-5 animate-in fade-in duration-150">
      {/* Barra Superior de Control */}
      <div className="flex flex-col sm:flex-row justify-between items-stretch sm:items-center gap-3 bg-slate-900 border border-slate-800 p-4 rounded-2xl shadow-xl">
        <div className="relative flex-1 sm:max-w-sm">
          <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={searchTerm}
            onChange={e => setSearchTerm(e.target.value)}
            placeholder="Buscar ejercicio..."
            className="w-full bg-slate-800 border border-slate-700 rounded-xl pl-10 pr-8 py-2.5 text-sm text-white focus:outline-none focus:ring-2 focus:ring-red-500 placeholder:text-slate-500"
          />
          {searchTerm && (
            <button
              type="button"
              onClick={() => setSearchTerm('')}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-white p-1"
              title="Limpiar búsqueda"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>

        {/* Botones de gestión (exclusivos para Admin o Entrenadores designados, locales en su sesión/teléfono) */}
        <div className="flex items-center gap-2 justify-between sm:justify-end">
          {canEditExercises ? (
            <>
              <button
                type="button"
                onClick={() => {
                  if (window.confirm('¿Restablecer tus ediciones locales y volver a la lista oficial por defecto en este teléfono?')) {
                    resetDefaultExercises();
                  }
                }}
                className="text-slate-400 hover:text-white p-2.5 rounded-xl border border-slate-700/80 hover:bg-slate-800 transition-colors text-xs"
                title="Restablecer mis cambios locales"
              >
                <RotateCcw className="w-4 h-4" />
              </button>

              <button
                type="button"
                onClick={() => handleOpenCreate()}
                className="flex-1 sm:flex-none flex items-center justify-center gap-2 bg-red-600 hover:bg-red-700 text-white font-bold text-xs sm:text-sm px-4 py-2.5 rounded-xl shadow-lg shadow-red-950/40 transition-all active:scale-95"
              >
                <Plus className="w-4 h-4" />
                <span>Nuevo Ejercicio</span>
              </button>
            </>
          ) : (
            <span className="text-xs text-slate-400 flex items-center gap-1.5 font-medium px-2">
              <ShieldCheck className="w-4 h-4 text-slate-400" />
              <span>Biblioteca Oficial</span>
            </span>
          )}
        </div>
      </div>

      {/* Selector de Tipo de Ejercicio (Botones amigables por categoría) */}
      <div className="space-y-2.5">
        <div className="flex items-center justify-between px-1">
          <span className="text-xs font-bold uppercase tracking-wider text-slate-400 flex items-center gap-1.5">
            <Layers className="w-3.5 h-3.5 text-red-400" />
            <span>Tipos de Ejercicio</span>
          </span>
          {selectedCategory && !searchTerm && (
            <button
              type="button"
              onClick={() => setSelectedCategory(null)}
              className="text-xs font-semibold text-slate-400 hover:text-white"
            >
              Ocultar lista
            </button>
          )}
        </div>

        <div className={`grid grid-cols-2 sm:grid-cols-3 gap-2.5 ${
          categories.length === 5
            ? 'lg:grid-cols-5'
            : categories.length === 6
              ? 'lg:grid-cols-6'
              : categories.length === 3
                ? 'lg:grid-cols-3'
                : 'lg:grid-cols-4'
        }`}>
          {categories.map((category, idx) => {
            const count = (exercises[category] || []).length;
            const isActive = !searchTerm && selectedCategory === category;
            const shortLabel = CATEGORY_SHORT_LABELS[category] || category;
            const isLastOddMobile = categories.length % 2 === 1 && idx === categories.length - 1;

            return (
              <button
                key={category}
                type="button"
                onClick={() => {
                  setSearchTerm('');
                  setSelectedCategory(prev => (prev === category ? null : category));
                }}
                className={`text-left p-3.5 rounded-2xl border transition-all active:scale-98 flex items-center justify-between gap-2 shadow-sm cursor-pointer ${
                  isLastOddMobile ? 'col-span-2 lg:col-span-1' : ''
                } ${
                  isActive
                    ? 'bg-red-600 border-red-500 text-white shadow-lg shadow-red-950/40'
                    : 'bg-slate-900 border-slate-800 hover:border-slate-700 text-slate-200 hover:bg-slate-800/70'
                }`}
              >
                <div className="min-w-0">
                  <p className="text-xs sm:text-sm font-extrabold leading-snug truncate">
                    {shortLabel}
                  </p>
                  <p className={`text-[11px] font-mono mt-0.5 ${isActive ? 'text-white/85' : 'text-slate-400'}`}>
                    {count} {count === 1 ? 'ejercicio' : 'ejercicios'}
                  </p>
                </div>
                <ChevronRight className={`w-4 h-4 shrink-0 transition-transform ${isActive ? 'rotate-90 text-white' : 'text-slate-500'}`} />
              </button>
            );
          })}
        </div>
      </div>

      {/* Estado inicial antes de seleccionar categoría (evita muro infinito en móvil) */}
      {!searchTerm && !selectedCategory && (
        <div className="bg-slate-900/70 border border-slate-800/80 rounded-2xl p-8 text-center space-y-2">
          <Dumbbell className="w-8 h-8 text-red-500 mx-auto opacity-85" />
          <p className="text-sm font-bold text-white">Selecciona un tipo de ejercicio arriba</p>
          <p className="text-xs text-slate-400 max-w-md mx-auto">
            Presiona cualquiera de las categorías para desplegar sus ejercicios, o usa el buscador para encontrar uno específico al instante.
          </p>
        </div>
      )}

      {/* Lista correspondiente a la categoría seleccionada o resultados de búsqueda */}
      {visibleGroups.length > 0 && (
        <div className="space-y-6">
          {visibleGroups.map(({ category, items }) => {
            const families = Array.from(new Set(items.map(ex => ex.family).filter(Boolean)));
            const hasFamilies = !searchTerm && families.length > 1;
            const displayedItems = hasFamilies && selectedDlpFamily !== 'all'
              ? items.filter(ex => ex.family === selectedDlpFamily)
              : items;

            return (
            <div key={category} className="space-y-3 animate-in fade-in duration-150">
              <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-slate-800">
                <h3 className="text-base sm:text-lg font-bold text-white flex items-center gap-2 min-w-0">
                  <Dumbbell className="w-4 h-4 sm:w-5 sm:h-5 text-red-500 shrink-0" />
                  <span className="truncate">{category}</span>
                  <span className="text-xs text-slate-400 font-mono shrink-0">({displayedItems.length})</span>
                </h3>

                {canEditExercises && (
                  <button
                    type="button"
                    onClick={() => handleOpenCreate(category)}
                    className="text-xs text-slate-300 hover:text-white flex items-center gap-1 font-semibold bg-slate-900 hover:bg-slate-800 border border-slate-800 px-2.5 py-1.5 rounded-xl transition-colors"
                  >
                    <Plus className="w-3.5 h-3.5 text-red-500" />
                    <span>Añadir aquí</span>
                  </button>
                )}
              </div>

              {/* Sub-filtros por familia técnica (DLP: Arranque, Cargada, Envión/Jerk, Tirones) */}
              {hasFamilies && (
                <div className="flex flex-wrap gap-1.5">
                  <button
                    type="button"
                    onClick={() => setSelectedDlpFamily('all')}
                    className={`px-3 py-1.5 rounded-xl text-xs font-bold border transition-colors cursor-pointer ${
                      selectedDlpFamily === 'all'
                        ? 'bg-red-600 border-red-500 text-white'
                        : 'bg-slate-900 border-slate-800 text-slate-300 hover:bg-slate-800'
                    }`}
                  >
                    Todos ({items.length})
                  </button>
                  {families.map((fam) => {
                    const famCount = items.filter(ex => ex.family === fam).length;
                    return (
                      <button
                        key={fam}
                        type="button"
                        onClick={() => setSelectedDlpFamily(fam)}
                        className={`px-3 py-1.5 rounded-xl text-xs font-bold border transition-colors cursor-pointer ${
                          selectedDlpFamily === fam
                            ? 'bg-red-600 border-red-500 text-white'
                            : 'bg-slate-900 border-slate-800 text-slate-300 hover:bg-slate-800'
                        }`}
                      >
                        {fam} ({famCount})
                      </button>
                    );
                  })}
                </div>
              )}

              {/* Lista compacta: muestra badges de Salida y Recepción en DLP para diferenciar variantes al instante */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5 sm:gap-3.5">
                {displayedItems.map((exercise) => (
                  <button
                    key={exercise.name}
                    type="button"
                    onClick={() => setActiveExerciseDetail({ ...exercise, category })}
                    className="group w-full text-left bg-slate-900 border border-slate-800 hover:border-slate-700/90 px-4 py-3 sm:p-4 rounded-xl hover:bg-slate-800/50 transition-all flex items-center sm:items-start justify-between gap-3 shadow-sm active:scale-99 cursor-pointer"
                  >
                    <div className="min-w-0 flex-1">
                      <p className="font-bold text-sm text-white group-hover:text-red-400 transition-colors leading-snug">
                        {exercise.name}
                      </p>
                      {(exercise.startPos || exercise.catchPos || (exercise.family && (searchTerm || selectedDlpFamily === 'all'))) && (
                        <div className="flex flex-wrap gap-1 mt-1.5">
                          {exercise.family && (searchTerm || selectedDlpFamily === 'all') && !exercise.startPos && (
                            <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded bg-slate-950 border border-slate-700/80 text-slate-300 truncate max-w-full">
                              {exercise.family}
                            </span>
                          )}
                          {exercise.startPos && (
                            <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded bg-slate-950 border border-slate-700/80 text-sky-300 truncate max-w-full">
                              Salida: {exercise.startPos}
                            </span>
                          )}
                          {exercise.catchPos && (
                            <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded bg-slate-950 border border-slate-700/80 text-amber-300 truncate max-w-full">
                              Recepción: {exercise.catchPos}
                            </span>
                          )}
                        </div>
                      )}
                      {/* Descripción resumida solo en pantallas grandes */}
                      {exercise.description && (
                        <p className="hidden sm:line-clamp-2 text-xs text-slate-400 mt-1.5 leading-relaxed">
                          {exercise.description}
                        </p>
                      )}
                    </div>
                    <ChevronRight className="w-4 h-4 text-slate-500 group-hover:text-white shrink-0 sm:mt-0.5" />
                  </button>
                ))}
              </div>
            </div>
            );
          })}
        </div>
      )}

      {searchTerm && visibleGroups.length === 0 && (
        <div className="bg-slate-900 border border-slate-800 rounded-2xl p-8 text-center text-xs text-slate-400">
          No se encontraron ejercicios que coincidan con "{searchTerm}".
        </div>
      )}

      {/* Modal de Detalle y Ficha Técnica (tamaño fijo sin saltos) */}
      {activeExerciseDetail && (
        <div
          className="fixed inset-0 z-50 bg-black/80 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4"
          onClick={() => setActiveExerciseDetail(null)}
        >
          <div
            className="bg-slate-900 border border-slate-800 rounded-2xl w-full max-w-lg h-[78dvh] sm:h-[540px] max-h-[90dvh] flex flex-col overflow-hidden shadow-2xl relative animate-in fade-in zoom-in-95 duration-150"
            onClick={e => e.stopPropagation()}
          >
            {/* Cabecera fija */}
            <div className="px-5 py-4 border-b border-slate-800 bg-slate-950/60 flex items-start justify-between gap-3 shrink-0">
              <div className="flex items-start gap-3 text-red-500 min-w-0">
                <Dumbbell className="w-5 h-5 shrink-0 mt-0.5" />
                <div className="min-w-0">
                  <h3 className="text-base sm:text-lg font-black text-white leading-snug">{activeExerciseDetail.name}</h3>
                  <div className="flex flex-wrap items-center gap-1.5 mt-1">
                    <span className="text-[11px] text-slate-400 font-medium">
                      {CATEGORY_SHORT_LABELS[activeExerciseDetail.category] || activeExerciseDetail.category}
                    </span>
                    {activeExerciseDetail.family && (
                      <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-red-600/15 text-red-300 border border-red-500/30">
                        {activeExerciseDetail.family}
                      </span>
                    )}
                  </div>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setActiveExerciseDetail(null)}
                className="text-slate-400 hover:text-white p-1.5 rounded-lg hover:bg-slate-800 transition-colors shrink-0"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Contenido scrolleable */}
            <div className="flex-1 overflow-y-auto custom-scrollbar p-5 space-y-4">
              {(activeExerciseDetail.startPos || activeExerciseDetail.catchPos) && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {activeExerciseDetail.startPos && (
                    <div className="p-3 rounded-xl bg-slate-950/80 border border-sky-500/25">
                      <span className="text-[10px] font-black uppercase tracking-wider text-sky-400 flex items-center gap-1">
                        <ArrowUpRight className="w-3 h-3" />
                        <span>Posición de Salida</span>
                      </span>
                      <p className="text-xs font-bold text-white mt-1 leading-snug">
                        {activeExerciseDetail.startPos}
                      </p>
                    </div>
                  )}
                  {activeExerciseDetail.catchPos && (
                    <div className="p-3 rounded-xl bg-slate-950/80 border border-amber-500/25">
                      <span className="text-[10px] font-black uppercase tracking-wider text-amber-400 flex items-center gap-1">
                        <Target className="w-3 h-3" />
                        <span>Recepción / Final</span>
                      </span>
                      <p className="text-xs font-bold text-white mt-1 leading-snug">
                        {activeExerciseDetail.catchPos}
                      </p>
                    </div>
                  )}
                </div>
              )}

              {activeExerciseDetail.keyDiff && (
                <div className="p-3.5 rounded-xl bg-amber-500/10 border border-amber-500/30 space-y-1">
                  <span className="text-[10px] font-black uppercase tracking-wider text-amber-300 flex items-center gap-1.5">
                    <Info className="w-3.5 h-3.5" />
                    <span>Diferencia Clave vs. Otras Variantes</span>
                  </span>
                  <p className="text-xs sm:text-sm text-amber-100 leading-relaxed">
                    {activeExerciseDetail.keyDiff}
                  </p>
                </div>
              )}

              <div>
                <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider block mb-1.5">
                  Descripción y Guía de Ejecución
                </span>
                <p className="text-sm text-slate-200 leading-relaxed whitespace-pre-line bg-slate-950/70 p-4 rounded-xl border border-slate-800">
                  {activeExerciseDetail.description || 'Sin descripción detallada.'}
                </p>
              </div>
            </div>

            {/* Pie fijo */}
            <div className="px-5 py-3.5 border-t border-slate-800 bg-slate-950/60 flex flex-wrap justify-between items-center gap-2 shrink-0">
              {canEditExercises ? (
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      const cat = activeExerciseDetail.category;
                      const ex = activeExerciseDetail;
                      setActiveExerciseDetail(null);
                      handleOpenEdit(cat, ex);
                    }}
                    className="flex items-center gap-1.5 text-xs font-bold text-amber-400 hover:text-amber-300 bg-amber-500/10 hover:bg-amber-500/20 px-3 py-2 rounded-xl border border-amber-500/30 transition-colors"
                  >
                    <Edit3 className="w-3.5 h-3.5" />
                    <span>Editar</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDeleteExercise(activeExerciseDetail.category, activeExerciseDetail.name)}
                    className="flex items-center gap-1.5 text-xs font-bold text-red-400 hover:text-red-300 bg-red-500/10 hover:bg-red-500/20 px-3 py-2 rounded-xl border border-red-500/30 transition-colors"
                    title="Ocultar en mi dispositivo"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>Ocultar</span>
                  </button>
                </div>
              ) : (
                <div />
              )}

              <button
                type="button"
                onClick={() => setActiveExerciseDetail(null)}
                className="px-4 py-2 bg-slate-800 hover:bg-slate-700 text-white text-xs font-semibold rounded-xl ml-auto"
              >
                Cerrar
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal para Crear o Editar Ejercicio (solo Admin / Entrenador designado, guardado local) */}
      {isEditorOpen && canEditExercises && (
        <div className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-slate-900 border border-slate-800 rounded-3xl p-6 sm:p-7 w-full max-w-lg shadow-2xl relative animate-in fade-in zoom-in-95 duration-150 space-y-5 my-auto">
            <div className="flex justify-between items-center pb-3 border-b border-slate-800">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-red-600/20 text-red-500 flex items-center justify-center font-bold">
                  <Dumbbell className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-lg font-bold text-white">
                    {editingExercise ? 'Editar Ejercicio' : 'Nuevo Ejercicio'}
                  </h3>
                  <p className="text-xs text-slate-400">
                    {editingExercise ? 'Modifica el nombre, categoría o descripción.' : 'Añade un ejercicio personalizado a tu sesión.'}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setIsEditorOpen(false)}
                className="text-slate-400 hover:text-white p-2 rounded-xl hover:bg-slate-800 transition-colors"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-3 rounded-xl bg-blue-950/30 border border-blue-500/30 flex items-start gap-2.5 text-xs text-blue-200">
              <Smartphone className="w-4 h-4 text-blue-400 shrink-0 mt-0.5" />
              <span>
                Estos cambios se guardan únicamente en <strong>tu sesión y teléfono</strong>. No modifican ni afectan la lista de los demás usuarios.
              </span>
            </div>

            <form onSubmit={handleSaveExercise} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1.5 uppercase">
                  Nombre del Ejercicio *
                </label>
                <input
                  type="text"
                  required
                  placeholder="Ej. Sentadilla Zercher, Hip Thrust Unilateral..."
                  value={formData.name}
                  onChange={e => setFormData({ ...formData, name: e.target.value })}
                  className="w-full bg-slate-800 border border-slate-700 rounded-xl px-3.5 py-2.5 text-white text-sm focus:outline-none focus:ring-2 focus:ring-red-500 font-medium"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1.5 uppercase">
                  Categoría
                </label>
                <select
                  value={formData.category}
                  onChange={e => setFormData({ ...formData, category: e.target.value })}
                  className="w-full bg-slate-800 border border-slate-700 rounded-xl px-3.5 py-2.5 text-white text-sm focus:outline-none focus:ring-2 focus:ring-red-500 font-medium"
                >
                  {categories.map(cat => (
                    <option key={cat} value={cat}>{cat}</option>
                  ))}
                  <option value="__NEW__">+ Crear Nueva Categoría...</option>
                </select>
              </div>

              {formData.category === '__NEW__' && (
                <div className="animate-in fade-in duration-150">
                  <label className="block text-xs font-semibold text-amber-400 mb-1.5 uppercase">
                    Nombre de la Nueva Categoría *
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="Ej. Hipertrofia, Tren Superior, Core..."
                    value={formData.newCategoryName}
                    onChange={e => setFormData({ ...formData, newCategoryName: e.target.value })}
                    className="w-full bg-slate-800 border border-amber-500/50 rounded-xl px-3.5 py-2.5 text-white text-sm focus:outline-none focus:ring-2 focus:ring-amber-500"
                  />
                </div>
              )}

              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1.5 uppercase">
                  Descripción y Consejos Técnicos
                </label>
                <textarea
                  rows={4}
                  placeholder="Explica la postura inicial, rango de movimiento, recomendaciones técnicas o adaptaciones..."
                  value={formData.description}
                  onChange={e => setFormData({ ...formData, description: e.target.value })}
                  className="w-full bg-slate-800 border border-slate-700 rounded-xl px-3.5 py-2.5 text-white text-sm focus:outline-none focus:ring-2 focus:ring-red-500"
                />
              </div>

              <div className="flex justify-end gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={() => setIsEditorOpen(false)}
                  className="px-4 py-2.5 bg-slate-800 hover:bg-slate-700 text-slate-300 font-semibold text-xs rounded-xl transition-colors"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="flex items-center gap-2 bg-red-600 hover:bg-red-700 text-white font-bold text-xs px-5 py-2.5 rounded-xl shadow-lg shadow-red-950/50 transition-all active:scale-95"
                >
                  <Save className="w-4 h-4" />
                  <span>{editingExercise ? 'Guardar Cambios' : 'Añadir Ejercicio'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
