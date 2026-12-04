// src/components/reports/RadarChart.jsx
import React from 'react';

/**
 * Gráfico de Radar SVG de 8 ejes (Octágono Simétrico - Radar 8D) con soporte Comparativo ("Antes vs Ahora"):
 * - data: polígono sólido actual
 * - comparisonData (opcional): { label: 'Hace 90 días', overallScore, scoreDelta, axes: [...] } dibujado en línea punteada
 */
export const RadarChart = ({ 
  data = {}, 
  comparisonData = null,
  theme = 'dark', // 'dark' | 'light'
  size = 300 
}) => {
  const defaultAxes = [
    { key: 'backSquat', label: 'Sent. Posterior', raw: 'N/R', score: 20 },
    { key: 'frontSquat', label: 'Sent. Anterior', raw: 'N/R', score: 20 },
    { key: 'upperPush', label: 'Empuje Superior', raw: 'N/R', score: 20 },
    { key: 'clean', label: 'Clean (DLP)', raw: 'N/R', score: 20 },
    { key: 'snatch', label: 'Snatch (DLP)', raw: 'N/R', score: 20 },
    { key: 'cmj', label: 'CMJ Promedio', raw: 'N/R', score: 20 },
    { key: 'relStrength', label: 'Fuerza Relativa', raw: 'N/R', score: 20 },
    { key: 'vbt', label: 'VBT Pico/Media', raw: 'N/R', score: 20 }
  ];

  const axes = Array.isArray(data?.axes) && data.axes.length > 0 ? data.axes : defaultAxes;
  const totalAxes = axes.length;
  const center = size / 2;
  const radius = (size / 2) - 52;
  const levels = [0.2, 0.4, 0.6, 0.8, 1.0];

  const hasComparison = Boolean(
    comparisonData &&
    Array.isArray(comparisonData.axes) &&
    comparisonData.axes.length === totalAxes
  );

  const getCoordinates = (index, valueRatio) => {
    const angle = ((Math.PI * 2) / totalAxes) * index - Math.PI / 2;
    const r = radius * valueRatio;
    return {
      x: center + r * Math.cos(angle),
      y: center + r * Math.sin(angle)
    };
  };

  const points = axes.map((axis, i) => {
    const ratio = Math.max(0.12, Math.min(1.0, (axis.score || 20) / 100));
    return getCoordinates(i, ratio);
  });

  const polygonPath = points.map(p => `${p.x},${p.y}`).join(' ');

  const compPoints = hasComparison
    ? comparisonData.axes.map((axis, i) => {
        const ratio = Math.max(0.12, Math.min(1.0, (axis.score || 18) / 100));
        return getCoordinates(i, ratio);
      })
    : [];
  const compPolygonPath = compPoints.map(p => `${p.x},${p.y}`).join(' ');

  const isDark = theme === 'dark';
  const gridColor = isDark ? '#334155' : '#cbd5e1';
  const textColor = isDark ? '#f8fafc' : '#0f172a';
  const subtextColor = isDark ? '#94a3b8' : '#475569';
  const polyStroke = isDark ? '#ef4444' : '#dc2626';
  const pointFill = isDark ? '#f87171' : '#b91c1c';
  const compStroke = isDark ? '#94a3b8' : '#64748b';
  const compFill = isDark ? 'rgba(148, 163, 184, 0.16)' : 'rgba(100, 116, 139, 0.14)';

  return (
    <div className="flex flex-col items-center justify-center select-none w-full">
      <svg 
        width={size} 
        height={size} 
        viewBox={`-72 -26 ${size + 144} ${size + 52}`}
        className="w-full max-w-[350px] h-auto overflow-visible"
      >
        <defs>
          <radialGradient id={`radarGlow8D_${theme}`} cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="#ef4444" stopOpacity={isDark ? '0.45' : '0.32'} />
            <stop offset="100%" stopColor="#ef4444" stopOpacity="0.06" />
          </radialGradient>
        </defs>

        {/* Octágonos concéntricos */}
        {levels.map((level, lvlIdx) => {
          const levelPoints = axes.map((_, i) => {
            const coord = getCoordinates(i, level);
            return `${coord.x},${coord.y}`;
          }).join(' ');

          return (
            <polygon
              key={lvlIdx}
              points={levelPoints}
              fill="none"
              stroke={gridColor}
              strokeWidth={lvlIdx === levels.length - 1 ? '1.5' : '1'}
              strokeDasharray={lvlIdx < levels.length - 1 ? '3 3' : 'none'}
              opacity={isDark ? 0.65 : 0.85}
            />
          );
        })}

        {/* Ejes Radiales (Simetría exacta cada 45°) */}
        {axes.map((_, i) => {
          const outerCoord = getCoordinates(i, 1.0);
          return (
            <line
              key={i}
              x1={center}
              y1={center}
              x2={outerCoord.x}
              y2={outerCoord.y}
              stroke={gridColor}
              strokeWidth="1"
              opacity={0.55}
            />
          );
        })}

        {/* Polígono Histórico Comparativo ("Antes" - Línea punteada) */}
        {hasComparison && (
          <>
            <polygon
              points={compPolygonPath}
              fill={compFill}
              stroke={compStroke}
              strokeWidth="1.9"
              strokeDasharray="5 3"
              className="transition-all duration-300"
            />
            {compPoints.map((cp, idx) => (
              <circle
                key={`comp_${idx}`}
                cx={cp.x}
                cy={cp.y}
                r="3"
                fill={isDark ? '#0f172a' : '#ffffff'}
                stroke={compStroke}
                strokeWidth="1.6"
              />
            ))}
          </>
        )}

        {/* Polígono Actual ("Ahora" - Sólido) */}
        <polygon
          points={polygonPath}
          fill={`url(#radarGlow8D_${theme})`}
          stroke={polyStroke}
          strokeWidth="2.4"
          className="transition-all duration-300"
        />

        {/* Puntos en los Vértices Actuales */}
        {points.map((p, i) => (
          <circle
            key={i}
            cx={p.x}
            cy={p.y}
            r="4.2"
            fill={pointFill}
            stroke={isDark ? '#0f172a' : '#ffffff'}
            strokeWidth="2"
          />
        ))}

        {/* Etiquetas de los 8 Ejes */}
        {axes.map((axis, i) => {
          const labelCoord = getCoordinates(i, 1.22);
          const isLeft = labelCoord.x < center - 12;
          const isRight = labelCoord.x > center + 12;
          const isTop = labelCoord.y < center - radius * 0.88;
          const isBottom = labelCoord.y > center + radius * 0.88;

          let textAnchor = 'middle';
          if (isLeft) textAnchor = 'end';
          if (isRight) textAnchor = 'start';

          const yShift = isTop ? -7 : isBottom ? 8 : 0;
          const prevAxis = hasComparison ? comparisonData.axes[i] : null;
          const deltaPts = prevAxis && axis.raw !== 'N/R' && prevAxis.raw !== 'N/R'
            ? (axis.score - prevAxis.score)
            : 0;

          return (
            <g key={axis.key || i}>
              <text
                x={labelCoord.x}
                y={labelCoord.y - 3 + yShift}
                textAnchor={textAnchor}
                fill={textColor}
                style={{ fill: textColor }}
                fontSize="10.2"
                fontWeight="700"
                className="font-sans"
              >
                {axis.label}
              </text>
              <text
                x={labelCoord.x}
                y={labelCoord.y + 10 + yShift}
                textAnchor={textAnchor}
                fill={subtextColor}
                style={{ fill: subtextColor }}
                fontSize="9.1"
                fontWeight="600"
                className="font-mono"
              >
                {axis.raw} ({axis.score}p{deltaPts !== 0 ? ` ${deltaPts > 0 ? `+${deltaPts}` : deltaPts}` : ''})
              </text>
            </g>
          );
        })}
      </svg>

      {/* Leyenda Comparativa ("Antes vs Ahora") */}
      {hasComparison && (
        <div
          className="flex flex-wrap items-center justify-center gap-3 mt-1 px-3 py-1 rounded-full border text-[10px] font-bold"
          style={{
            backgroundColor: isDark ? 'rgba(15, 23, 42, 0.75)' : '#f8fafc',
            borderColor: isDark ? '#334155' : '#cbd5e1',
            color: textColor
          }}
        >
          <span className="flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full inline-block" style={{ backgroundColor: polyStroke }} />
            <span>Actual ({data?.overallScore ?? '-'}p)</span>
          </span>
          <span className="flex items-center gap-1.5" style={{ color: subtextColor }}>
            <span
              className="w-3.5 h-0 inline-block border-t-2 border-dashed"
              style={{ borderColor: compStroke }}
            />
            <span>Antes: {comparisonData.label} ({comparisonData.overallScore ?? '-'}p)</span>
          </span>
          {typeof comparisonData.scoreDelta === 'number' && comparisonData.scoreDelta !== 0 && (
            <span
              className="font-mono font-black"
              style={{ color: comparisonData.scoreDelta > 0 ? '#10b981' : '#f59e0b' }}
            >
              {comparisonData.scoreDelta > 0 ? `+${comparisonData.scoreDelta} pts` : `${comparisonData.scoreDelta} pts`}
            </span>
          )}
        </div>
      )}
    </div>
  );
};
