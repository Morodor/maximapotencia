// src/components/reports/RadarChart.jsx
import React from 'react';

/**
 * Gráfico de Radar SVG de 7 ejes para Perfil Neuromuscular, Fuerza Olímpica (DLP) y VBT:
 * 1. Sentadilla Posterior
 * 2. Sentadilla Anterior
 * 3. Clean (DLP)
 * 4. Snatch (DLP)
 * 5. Salto CMJ Promedio
 * 6. Fuerza Relativa Promedio
 * 7. Velocidad VBT Pico/Media
 */
export const RadarChart = ({ 
  data = {}, 
  theme = 'dark', // 'dark' | 'light'
  size = 300 
}) => {
  const defaultAxes = [
    { key: 'backSquat', label: 'Sent. Posterior', raw: data.backSquatRaw || 'N/R', score: data.backSquatScore || 20 },
    { key: 'frontSquat', label: 'Sent. Anterior', raw: data.frontSquatRaw || 'N/R', score: data.frontSquatScore || 20 },
    { key: 'clean', label: 'Clean (DLP)', raw: data.cleanRaw || 'N/R', score: data.cleanScore || 20 },
    { key: 'snatch', label: 'Snatch (DLP)', raw: data.snatchRaw || 'N/R', score: data.snatchScore || 20 },
    { key: 'cmj', label: 'CMJ Promedio', raw: data.cmjRaw || 'N/R', score: data.cmjScore || 20 },
    { key: 'relStrength', label: 'Fuerza Relativa', raw: data.relStrengthRaw || 'N/R', score: data.relStrengthScore || 20 },
    { key: 'vbt', label: 'VBT Pico/Media', raw: data.vbtRaw || 'N/R', score: data.vbtScore || 20 }
  ];

  const axes = Array.isArray(data?.axes) && data.axes.length > 0 ? data.axes : defaultAxes;
  const totalAxes = axes.length;
  const center = size / 2;
  const radius = (size / 2) - 52;
  const levels = [0.2, 0.4, 0.6, 0.8, 1.0];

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

  const isDark = theme === 'dark';
  const gridColor = isDark ? '#334155' : '#cbd5e1';
  const textColor = isDark ? '#f8fafc' : '#0f172a';
  const subtextColor = isDark ? '#94a3b8' : '#475569';
  const polyStroke = isDark ? '#ef4444' : '#dc2626';
  const pointFill = isDark ? '#f87171' : '#b91c1c';

  return (
    <div className="flex flex-col items-center justify-center select-none w-full">
      <svg 
        width={size} 
        height={size} 
        viewBox={`-68 -24 ${size + 136} ${size + 48}`}
        className="w-full max-w-[340px] h-auto overflow-visible"
      >
        <defs>
          <radialGradient id={`radarGlow7D_${theme}`} cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="#ef4444" stopOpacity={isDark ? '0.45' : '0.32'} />
            <stop offset="100%" stopColor="#ef4444" stopOpacity="0.06" />
          </radialGradient>
        </defs>

        {/* Polígonos concéntricos */}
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

        {/* Ejes Radiales */}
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

        {/* Polígono de Rendimiento */}
        <polygon
          points={polygonPath}
          fill={`url(#radarGlow7D_${theme})`}
          stroke={polyStroke}
          strokeWidth="2.4"
          className="transition-all duration-300"
        />

        {/* Puntos en los Vértices */}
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

        {/* Etiquetas de los 7 Ejes */}
        {axes.map((axis, i) => {
          const labelCoord = getCoordinates(i, 1.24);
          const isLeft = labelCoord.x < center - 12;
          const isRight = labelCoord.x > center + 12;
          const isTop = labelCoord.y < center - radius * 0.85;
          const isBottom = labelCoord.y > center + radius * 0.75;

          let textAnchor = 'middle';
          if (isLeft) textAnchor = 'end';
          if (isRight) textAnchor = 'start';

          const yShift = isTop ? -6 : isBottom ? 6 : 0;

          return (
            <g key={axis.key || i}>
              <text
                x={labelCoord.x}
                y={labelCoord.y - 3 + yShift}
                textAnchor={textAnchor}
                fill={textColor}
                style={{ fill: textColor }}
                fontSize="10.5"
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
                fontSize="9.5"
                fontWeight="600"
                className="font-mono"
              >
                {axis.raw} ({axis.score}p)
              </text>
            </g>
          );
        })}
      </svg>
    </div>
  );
};
