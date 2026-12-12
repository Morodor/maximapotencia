import React, { useMemo, useState, useEffect, useRef } from 'react';
import { Building2, Crown, ChevronDown, Check, Search } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { DEFAULT_GYM_ID } from '../../config/firebase';

const USAGE_STORAGE_KEY = 'mp_gym_usage_counts_v1';

const readUsageCounts = () => {
  try {
    const raw = localStorage.getItem(USAGE_STORAGE_KEY);
    return raw ? JSON.parse(raw) : {};
  } catch (_) {
    return {};
  }
};

const bumpUsageCount = (gymId) => {
  try {
    const map = readUsageCounts();
    map[gymId] = (Number(map[gymId]) || 0) + 1;
    localStorage.setItem(USAGE_STORAGE_KEY, JSON.stringify(map));
    return map;
  } catch (_) {
    return {};
  }
};

/**
 * Selector híbrido de gimnasios:
 * - Lista desplegable (<select>) con TODAS las sedes disponibles
 * - Botones de acceso rápido para las sedes más utilizadas (siempre incluyendo la activa)
 */
export const GymQuickSwitcher = ({
  variant = 'full',
  maxQuickButtons = null,
  maxMobileButtons = 4,
  maxDesktopButtons = 6,
  label = null,
  className = ''
}) => {
  const { allowedGyms, registeredGyms, activeGymId, switchGym, isSuperAdmin } = useApp();
  // Snapshot de uso solo al montar (no reordena botones en vivo al hacer clic)
  const [initialUsageMap] = useState(() => readUsageCounts());
  const [isDesktop, setIsDesktop] = useState(() =>
    typeof window !== 'undefined' ? window.matchMedia('(min-width: 768px)').matches : true
  );
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const dropdownRef = useRef(null);

  useEffect(() => {
    if (!isMenuOpen) {
      setSearchQuery('');
      return;
    }
    const handleOutside = (e) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target)) {
        setIsMenuOpen(false);
      }
    };
    const handleEsc = (e) => {
      if (e.key === 'Escape') setIsMenuOpen(false);
    };
    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('touchstart', handleOutside);
    document.addEventListener('keydown', handleEsc);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('touchstart', handleOutside);
      document.removeEventListener('keydown', handleEsc);
    };
  }, [isMenuOpen]);

  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return;
    const mq = window.matchMedia('(min-width: 768px)');
    const handler = (e) => setIsDesktop(e.matches);
    setIsDesktop(mq.matches);
    mq.addEventListener?.('change', handler);
    return () => mq.removeEventListener?.('change', handler);
  }, []);

  const effectiveMaxButtons = maxQuickButtons ?? (isDesktop ? maxDesktopButtons : maxMobileButtons);

  // Construir lista estable y ordenada de sedes disponibles
  const gymList = useMemo(() => {
    const source = (allowedGyms && allowedGyms.length > 0)
      ? allowedGyms
      : (registeredGyms && registeredGyms.length > 0)
        ? registeredGyms
        : [{ id: DEFAULT_GYM_ID, name: 'Gimnasio Principal (Máxima Potencia)' }];

    return [...source].sort((a, b) => {
      if (a.id === DEFAULT_GYM_ID) return -1;
      if (b.id === DEFAULT_GYM_ID) return 1;
      return (a.name || a.id).localeCompare(b.name || b.id);
    });
  }, [allowedGyms, registeredGyms]);

  // Seleccionar hasta effectiveMaxButtons sedes más usadas (6 en web/desktop, 4 en móvil), en orden fijo estable
  const quickGyms = useMemo(() => {
    if (gymList.length <= effectiveMaxButtons) {
      return gymList;
    }

    const byUsage = [...gymList].sort((a, b) => {
      const ca = Number(initialUsageMap[a.id]) || 0;
      const cb = Number(initialUsageMap[b.id]) || 0;
      if (cb !== ca) return cb - ca;
      if (a.id === DEFAULT_GYM_ID) return -1;
      if (b.id === DEFAULT_GYM_ID) return 1;
      return (a.name || a.id).localeCompare(b.name || b.id);
    });

    const picked = byUsage.slice(0, effectiveMaxButtons);
    if (activeGymId && !picked.some(g => g.id === activeGymId)) {
      const activeObj = gymList.find(g => g.id === activeGymId);
      if (activeObj) {
        picked[picked.length - 1] = activeObj;
      }
    }

    // Orden fijo y predecible: Principal primero, luego alfabético (nunca salta de posición)
    return picked.sort((a, b) => {
      if (a.id === DEFAULT_GYM_ID) return -1;
      if (b.id === DEFAULT_GYM_ID) return 1;
      return (a.name || a.id).localeCompare(b.name || b.id);
    });
  }, [gymList, initialUsageMap, effectiveMaxButtons, activeGymId]);

  if (gymList.length <= 1 && !isSuperAdmin) return null;

  const handleSelectGym = (gymId) => {
    setIsMenuOpen(false);
    if (!gymId || gymId === activeGymId) return;
    bumpUsageCount(gymId);
    switchGym(gymId);
  };

  const activeGymObj = gymList.find(g => g.id === activeGymId) || gymList[0];
  const filteredGyms = searchQuery.trim()
    ? gymList.filter(g => (g.name || '').toLowerCase().includes(searchQuery.trim().toLowerCase()))
    : gymList;

  const renderDropdownPanel = (alignRight = true) => (
    <div
      className={`absolute top-full mt-2 z-[90] w-full sm:w-72 rounded-2xl bg-slate-900/98 backdrop-blur-xl border border-slate-700/80 shadow-2xl shadow-black/70 overflow-hidden animate-in fade-in zoom-in-95 duration-150 ${
        alignRight ? 'right-0' : 'left-0'
      }`}
    >
      <div className="px-3.5 py-2.5 border-b border-slate-800/90 flex items-center justify-between bg-slate-950/60">
        <span className="text-[10px] font-black uppercase tracking-wider text-slate-400">
          Cambiar de Gimnasio
        </span>
        <span className="text-[10px] font-mono font-bold px-2 py-0.5 rounded-full bg-slate-800 text-slate-300">
          {gymList.length} {gymList.length === 1 ? 'sede' : 'sedes'}
        </span>
      </div>

      {gymList.length >= 6 && (
        <div className="p-2 border-b border-slate-800/80 bg-slate-950/30">
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-slate-500 absolute left-2.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Buscar sede..."
              autoFocus
              className="w-full bg-slate-950 border border-slate-700/80 rounded-xl pl-8 pr-3 py-1.5 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-amber-500/60"
            />
          </div>
        </div>
      )}

      <div className="p-1.5 max-h-72 overflow-y-auto custom-scrollbar space-y-1">
        {filteredGyms.length === 0 ? (
          <p className="text-xs text-slate-500 text-center py-4">Sin resultados</p>
        ) : (
          filteredGyms.map((g) => {
            const isAct = g.id === activeGymId;
            return (
              <button
                key={g.id}
                type="button"
                onClick={() => handleSelectGym(g.id)}
                className={`w-full flex items-center justify-between gap-2.5 px-3 py-2.5 rounded-xl text-left transition-all cursor-pointer ${
                  isAct
                    ? isSuperAdmin
                      ? 'bg-amber-500/15 border border-amber-500/40 text-white'
                      : 'bg-sky-500/15 border border-sky-500/40 text-white'
                    : 'border border-transparent text-slate-300 hover:bg-slate-800/80 hover:text-white'
                }`}
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <div
                    className={`w-7 h-7 rounded-lg flex items-center justify-center shrink-0 border ${
                      isAct
                        ? isSuperAdmin
                          ? 'bg-amber-500 text-slate-950 border-amber-400'
                          : 'bg-sky-500 text-slate-950 border-sky-400'
                        : 'bg-slate-800/90 text-slate-400 border-slate-700/80'
                    }`}
                  >
                    <Building2 className="w-3.5 h-3.5" />
                  </div>
                  <div className="min-w-0">
                    <p className={`text-xs truncate ${isAct ? 'font-extrabold text-white' : 'font-semibold'}`}>
                      {g.name}
                    </p>
                    {g.id === DEFAULT_GYM_ID && (
                      <span className="text-[10px] text-slate-500 block leading-tight">Sede Principal</span>
                    )}
                  </div>
                </div>
                {isAct && (
                  <span className="flex items-center gap-1 shrink-0">
                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
                    <Check className={`w-4 h-4 ${isSuperAdmin ? 'text-amber-400' : 'text-sky-400'}`} />
                  </span>
                )}
              </button>
            );
          })
        )}
      </div>
    </div>
  );

  // Variante compacta para el Header global (visible en todas las pestañas, anclada junto al usuario)
  if (variant === 'header') {
    return (
      <div ref={dropdownRef} className={`relative w-full md:w-auto min-w-0 ${className}`}>
        <button
          type="button"
          onClick={() => setIsMenuOpen(prev => !prev)}
          aria-expanded={isMenuOpen}
          aria-label="Cambiar de gimnasio"
          className={`w-full md:w-auto flex items-center gap-2.5 rounded-2xl px-3 py-2 border shadow-sm transition-all cursor-pointer text-left active:scale-[0.99] ${
            isMenuOpen
              ? isSuperAdmin
                ? 'bg-amber-950/45 border-amber-400/70 ring-2 ring-amber-500/20'
                : 'bg-slate-800/95 border-sky-400/70 ring-2 ring-sky-500/20'
              : isSuperAdmin
                ? 'bg-gradient-to-r from-amber-950/40 via-slate-900/95 to-slate-900/95 border-amber-500/35 hover:border-amber-400/60'
                : 'bg-slate-900/95 border-slate-700/80 hover:border-sky-500/50'
          }`}
        >
          <div
            className={`w-8 h-8 rounded-xl flex items-center justify-center shrink-0 border ${
              isSuperAdmin
                ? 'bg-amber-500/15 border-amber-500/35 text-amber-400'
                : 'bg-sky-500/15 border-sky-500/35 text-sky-400'
            }`}
          >
            {isSuperAdmin ? <Crown className="w-4 h-4" /> : <Building2 className="w-4 h-4" />}
          </div>
          <div className="flex-1 min-w-0 md:min-w-[145px] md:max-w-[215px]">
            <span
              className={`block text-[9px] font-black uppercase tracking-wider leading-none ${
                isSuperAdmin ? 'text-amber-400/90' : 'text-sky-400/90'
              }`}
            >
              Sede Activa ({gymList.length})
            </span>
            <p className="text-xs font-extrabold text-white truncate mt-1 leading-tight">
              {activeGymObj?.name || 'Gimnasio'}
            </p>
          </div>
          <ChevronDown
            className={`w-4 h-4 text-slate-400 shrink-0 transition-transform duration-200 ${
              isMenuOpen ? 'rotate-180 text-white' : ''
            }`}
          />
        </button>

        {isMenuOpen && renderDropdownPanel(true)}
      </div>
    );
  }

  const titleText =
    label || (isSuperAdmin ? 'Sedes Frecuentes • Super Admin' : 'Mis Gimnasios Asignados');

  return (
    <div
      className={`rounded-2xl p-3 sm:p-3.5 border shadow-lg space-y-2.5 ${
        isSuperAdmin
          ? 'bg-gradient-to-r from-amber-950/35 via-slate-900 to-slate-900 border-amber-500/30'
          : 'bg-slate-900/90 border-slate-800'
      } ${className}`}
    >
      {/* Fila superior: Título + Lista Desplegable completa */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <span
            className={`text-[10px] font-black uppercase tracking-wider flex items-center gap-1.5 whitespace-nowrap ${
              isSuperAdmin ? 'text-amber-400' : 'text-sky-400'
            }`}
          >
            {isSuperAdmin ? <Crown className="w-3.5 h-3.5 shrink-0" /> : <Building2 className="w-3.5 h-3.5 shrink-0" />}
            <span>{titleText}</span>
          </span>
          <span className="text-[10px] font-mono text-slate-500 hidden sm:inline">
            ({gymList.length} {gymList.length === 1 ? 'sede' : 'sedes'})
          </span>
        </div>

        {/* Selector desplegable personalizado con TODAS las sedes */}
        <div ref={dropdownRef} className="relative w-full sm:w-64 shrink-0">
          <button
            type="button"
            onClick={() => setIsMenuOpen(prev => !prev)}
            aria-expanded={isMenuOpen}
            className="w-full flex items-center justify-between gap-2 bg-slate-950 border border-slate-700/90 hover:border-amber-500/50 rounded-xl px-3 py-2 text-xs font-bold text-white transition-colors cursor-pointer"
          >
            <span className="flex items-center gap-2 min-w-0">
              <Building2 className={`w-3.5 h-3.5 shrink-0 ${isSuperAdmin ? 'text-amber-400' : 'text-sky-400'}`} />
              <span className="truncate">{activeGymObj?.name || 'Seleccionar gimnasio'}</span>
            </span>
            <ChevronDown className={`w-3.5 h-3.5 text-slate-400 shrink-0 transition-transform duration-200 ${isMenuOpen ? 'rotate-180 text-white' : ''}`} />
          </button>
          {isMenuOpen && renderDropdownPanel(true)}
        </div>
      </div>

      {/* Botones rápidos de sedes más utilizadas */}
      <div className="flex items-center gap-2 overflow-x-auto custom-scrollbar pb-0.5">
        {quickGyms.map((gym) => {
          const isAct = activeGymId === gym.id;
          return (
            <button
              key={gym.id}
              type="button"
              onClick={() => handleSelectGym(gym.id)}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold transition-all whitespace-nowrap shrink-0 border ${
                isAct
                  ? isSuperAdmin
                    ? 'bg-amber-500 text-slate-950 border-amber-400 shadow-md shadow-amber-950/30'
                    : 'bg-sky-500 text-slate-950 border-sky-400 shadow-md'
                  : 'bg-slate-950/80 text-slate-300 border-slate-700/80 hover:text-white hover:border-slate-500'
              }`}
            >
              <Building2 className={`w-3.5 h-3.5 shrink-0 ${isAct ? 'text-slate-950' : isSuperAdmin ? 'text-amber-400' : 'text-sky-400'}`} />
              <span>{gym.name}</span>
              {isAct && <span className="w-1.5 h-1.5 rounded-full bg-emerald-700 shrink-0" />}
            </button>
          );
        })}
      </div>
    </div>
  );
};
