import React, { useState } from 'react';
import { formatCurrency } from '../../context/FinanceContext';
import { PieChart as PieIcon, ChevronRight } from 'lucide-react';

export interface PieChartItem {
  id: string;
  label: string;
  value: number;
  color?: string;
  subCount?: number;
}

export interface InteractivePieChartProps {
  data: PieChartItem[];
  title?: string;
  subtitle?: string;
  maxSlices?: number; // e.g. 6 to show top 5-6 and group rest as 'Otras'
  onSelectSlice?: (id: string, label: string) => void;
  selectedId?: string | null;
  donut?: boolean;
  size?: number;
  emptyMessage?: string;
  type?: 'egreso' | 'ingreso' | 'neutral';
}

// Harmonious palette of vibrant, accessible colors
export const CHART_PALETTE = [
  '#6366F1', // Indigo
  '#10B981', // Emerald
  '#F59E0B', // Amber
  '#EC4899', // Pink
  '#06B6D4', // Cyan
  '#8B5CF6', // Purple
  '#EF4444', // Red
  '#3B82F6', // Blue
  '#14B8A6', // Teal
  '#F97316', // Orange
  '#84CC16', // Lime
  '#64748B', // Slate / Otras
];

function polarToCartesian(centerX: number, centerY: number, radius: number, angleInDegrees: number) {
  const angleInRadians = ((angleInDegrees - 90) * Math.PI) / 180.0;
  return {
    x: centerX + radius * Math.cos(angleInRadians),
    y: centerY + radius * Math.sin(angleInRadians),
  };
}

function describeDonutSlice(
  x: number,
  y: number,
  outerRadius: number,
  innerRadius: number,
  startAngle: number,
  endAngle: number
) {
  const diff = endAngle - startAngle;
  // If full circle (360 degrees) or almost full
  const safeEndAngle = diff >= 359.99 ? startAngle + 359.99 : endAngle;

  const startOuter = polarToCartesian(x, y, outerRadius, startAngle);
  const endOuter = polarToCartesian(x, y, outerRadius, safeEndAngle);
  const startInner = polarToCartesian(x, y, innerRadius, startAngle);
  const endInner = polarToCartesian(x, y, innerRadius, safeEndAngle);

  const largeArcFlag = safeEndAngle - startAngle <= 180 ? 0 : 1;

  if (innerRadius <= 0) {
    return [
      `M ${x} ${y}`,
      `L ${startOuter.x} ${startOuter.y}`,
      `A ${outerRadius} ${outerRadius} 0 ${largeArcFlag} 1 ${endOuter.x} ${endOuter.y}`,
      'Z',
    ].join(' ');
  }

  return [
    `M ${startOuter.x} ${startOuter.y}`,
    `A ${outerRadius} ${outerRadius} 0 ${largeArcFlag} 1 ${endOuter.x} ${endOuter.y}`,
    `L ${endInner.x} ${endInner.y}`,
    `A ${innerRadius} ${innerRadius} 0 ${largeArcFlag} 0 ${startInner.x} ${startInner.y}`,
    'Z',
  ].join(' ');
}

export const InteractivePieChart: React.FC<InteractivePieChartProps> = ({
  data,
  title,
  subtitle,
  maxSlices = 6,
  onSelectSlice,
  selectedId,
  donut = true,
  size = 280,
  emptyMessage = 'No hay datos suficientes para graficar en este período.',
  type = 'egreso'
}) => {
  const [hoveredId, setHoveredId] = useState<string | null>(null);

  // Filter positive items and sort descending
  const validItems = data
    .filter(item => item.value > 0)
    .sort((a, b) => b.value - a.value);

  const totalValue = validItems.reduce((acc, curr) => acc + curr.value, 0);

  // If there are more items than maxSlices, aggregate tail into "Otras categorías"
  const chartItems = React.useMemo(() => {
    if (validItems.length <= maxSlices) {
      return validItems.map((item, idx) => ({
        ...item,
        color: item.color || CHART_PALETTE[idx % CHART_PALETTE.length],
        percentage: totalValue > 0 ? (item.value / totalValue) * 100 : 0,
        isOther: false,
      }));
    }

    const topItems = validItems.slice(0, maxSlices - 1);
    const tailItems = validItems.slice(maxSlices - 1);
    const tailTotal = tailItems.reduce((sum, item) => sum + item.value, 0);

    const formattedTop = topItems.map((item, idx) => ({
      ...item,
      color: item.color || CHART_PALETTE[idx % CHART_PALETTE.length],
      percentage: totalValue > 0 ? (item.value / totalValue) * 100 : 0,
      isOther: false,
    }));

    if (tailTotal > 0) {
      formattedTop.push({
        id: '__other__',
        label: `Otras (${tailItems.length} categorías)`,
        value: tailTotal,
        color: '#64748B', // Slate
        subCount: tailItems.length,
        percentage: totalValue > 0 ? (tailTotal / totalValue) * 100 : 0,
        isOther: true,
      });
    }

    return formattedTop;
  }, [validItems, maxSlices, totalValue]);

  // Compute angles for slices
  const slices = React.useMemo(() => {
    let currentAngle = 0;
    return chartItems.map(item => {
      const sliceAngle = totalValue > 0 ? (item.value / totalValue) * 360 : 0;
      const startAngle = currentAngle;
      const endAngle = currentAngle + sliceAngle;
      currentAngle += sliceAngle;

      return {
        ...item,
        startAngle,
        endAngle,
      };
    });
  }, [chartItems, totalValue]);

  if (totalValue === 0 || slices.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center py-10 px-4 text-center border border-dashed border-slate-200 dark:border-slate-800 rounded-2xl bg-slate-50/40 dark:bg-slate-950/20">
        <PieIcon className="w-10 h-10 text-slate-300 dark:text-slate-700 mb-2" />
        <p className="text-xs text-slate-500 dark:text-slate-400 font-medium max-w-xs">
          {emptyMessage}
        </p>
      </div>
    );
  }

  const cx = size / 2;
  const cy = size / 2;
  const baseOuterRadius = size * 0.44;
  const baseInnerRadius = donut ? size * 0.28 : 0;

  // Active slice for center display
  const activeItem = hoveredId 
    ? chartItems.find(i => i.id === hoveredId)
    : selectedId 
      ? chartItems.find(i => i.id === selectedId)
      : null;

  return (
    <div className="space-y-4">
      {/* Title & Subtitle header */}
      {(title || subtitle) && (
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1 pb-2 border-b border-slate-100 dark:border-slate-800">
          <div>
            {title && (
              <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
                <PieIcon className="w-4 h-4 text-indigo-500" />
                <span>{title}</span>
              </h3>
            )}
            {subtitle && (
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                {subtitle}
              </p>
            )}
          </div>
          <span className="text-xs font-mono font-bold text-slate-600 dark:text-slate-300 bg-slate-100 dark:bg-slate-800 px-2.5 py-1 rounded-lg self-start sm:self-auto">
            Total: {formatCurrency(totalValue)}
          </span>
        </div>
      )}

      {/* Main visualization grid: Chart SVG + Interactive Legend */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
        {/* SVG Donut / Pie */}
        <div className="lg:col-span-6 flex flex-col items-center justify-center">
          <div 
            className="relative" 
            style={{ width: size, height: size }}
          >
            <svg
              width={size}
              height={size}
              viewBox={`0 0 ${size} ${size}`}
              className="drop-shadow-sm select-none"
            >
              {slices.map(slice => {
                const isHovered = hoveredId === slice.id;
                const isSelected = selectedId === slice.id;
                const outerR = isHovered || isSelected ? baseOuterRadius + 5 : baseOuterRadius;
                const innerR = donut ? (isHovered || isSelected ? baseInnerRadius - 2 : baseInnerRadius) : 0;
                
                const pathD = describeDonutSlice(
                  cx,
                  cy,
                  outerR,
                  innerR,
                  slice.startAngle,
                  slice.endAngle
                );

                return (
                  <path
                    key={slice.id}
                    d={pathD}
                    fill={slice.color}
                    className={`transition-all duration-200 cursor-pointer ${
                      onSelectSlice && !slice.isOther ? 'hover:opacity-95' : ''
                    }`}
                    style={{
                      transformOrigin: `${cx}px ${cy}px`,
                      filter: isHovered || isSelected ? 'drop-shadow(0 4px 6px rgba(0,0,0,0.15))' : 'none',
                    }}
                    onMouseEnter={() => setHoveredId(slice.id)}
                    onMouseLeave={() => setHoveredId(null)}
                    onClick={() => {
                      if (onSelectSlice && !slice.isOther) {
                        onSelectSlice(slice.id, slice.label);
                      }
                    }}
                  />
                );
              })}
            </svg>

            {/* Central Donut Hole Metric Display */}
            {donut && (
              <div 
                className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none text-center px-6"
                style={{
                  width: baseInnerRadius * 2,
                  height: baseInnerRadius * 2,
                  left: cx - baseInnerRadius,
                  top: cy - baseInnerRadius,
                }}
              >
                {activeItem ? (
                  <div className="animate-in fade-in zoom-in-95 duration-150">
                    <span className="text-[10px] font-semibold text-slate-500 dark:text-slate-400 block truncate max-w-[120px] mx-auto leading-tight">
                      {activeItem.label}
                    </span>
                    <span className="text-xs sm:text-sm font-black font-mono text-slate-900 dark:text-white block leading-tight mt-0.5">
                      {formatCurrency(activeItem.value)}
                    </span>
                    <span 
                      className="text-[10px] font-bold font-mono px-1.5 py-0.2 rounded-full inline-block mt-0.5"
                      style={{ 
                        backgroundColor: `${activeItem.color}20`,
                        color: activeItem.color 
                      }}
                    >
                      {activeItem.percentage.toFixed(1)}%
                    </span>
                  </div>
                ) : (
                  <div>
                    <span className="text-[10px] font-medium text-slate-400 dark:text-slate-500 block leading-tight">
                      {type === 'ingreso' ? 'Ingreso Total' : 'Gasto Total'}
                    </span>
                    <span className="text-xs sm:text-sm font-black font-mono text-slate-900 dark:text-white block leading-tight mt-0.5">
                      {formatCurrency(totalValue)}
                    </span>
                    <span className="text-[9px] text-indigo-600 dark:text-indigo-400 font-semibold block mt-0.5">
                      {validItems.length} {validItems.length === 1 ? 'rubro' : 'rubros'}
                    </span>
                  </div>
                )}
              </div>
            )}
          </div>

          <span className="text-[11px] text-slate-400 dark:text-slate-500 mt-2 font-medium">
            {onSelectSlice ? 'Toca cualquier segmento para navegar a su desglose' : 'Pasa el cursor para ver detalles'}
          </span>
        </div>

        {/* Legend and Ranked Breakdown */}
        <div className="lg:col-span-6 space-y-2">
          <div className="flex items-center justify-between text-[11px] font-semibold text-slate-500 dark:text-slate-400 px-1 pb-1 border-b border-slate-100 dark:border-slate-800">
            <span>Categoría / Rubro</span>
            <span>Monto y Proporción</span>
          </div>

          <div className="space-y-1.5 max-h-[300px] overflow-y-auto pr-1">
            {slices.map((slice) => {
              const isHovered = hoveredId === slice.id;
              const isSelected = selectedId === slice.id;
              const isClickable = onSelectSlice && !slice.isOther;

              return (
                <div
                  key={slice.id}
                  onMouseEnter={() => setHoveredId(slice.id)}
                  onMouseLeave={() => setHoveredId(null)}
                  onClick={() => {
                    if (isClickable) {
                      onSelectSlice(slice.id, slice.label);
                    }
                  }}
                  className={`flex items-center justify-between p-2 rounded-xl border transition-all text-xs ${
                    isHovered || isSelected
                      ? 'bg-indigo-50/70 dark:bg-slate-800/80 border-indigo-200 dark:border-indigo-800 shadow-sm'
                      : 'bg-slate-50/50 dark:bg-slate-950/40 border-slate-100 dark:border-slate-800/60 hover:bg-slate-100/60 dark:hover:bg-slate-800/40'
                  } ${isClickable ? 'cursor-pointer group' : ''}`}
                >
                  {/* Left: Swatch and Label */}
                  <div className="flex items-center gap-2 min-w-0 pr-2">
                    <span
                      className="w-3 h-3 rounded-md shrink-0 shadow-xs"
                      style={{ backgroundColor: slice.color }}
                    />
                    <div className="min-w-0">
                      <span className="font-semibold text-slate-900 dark:text-white truncate block">
                        {slice.label}
                      </span>
                      {slice.isOther ? (
                        <span className="text-[10px] text-slate-400 block">
                          Agrupación de categorías menores
                        </span>
                      ) : (
                        <span className="text-[10px] text-slate-400 block group-hover:text-indigo-600 dark:group-hover:text-indigo-400 transition-colors">
                          {isClickable ? 'Clic para explorar subcategorías →' : ''}
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Right: Amount and Percentage */}
                  <div className="flex items-center gap-2 shrink-0 text-right font-mono">
                    <div>
                      <span className="font-bold text-slate-900 dark:text-white tabular-nums block">
                        {formatCurrency(slice.value)}
                      </span>
                      <span 
                        className="text-[10px] font-bold tabular-nums block"
                        style={{ color: slice.color }}
                      >
                        {slice.percentage.toFixed(1)}%
                      </span>
                    </div>

                    {isClickable && (
                      <ChevronRight className="w-3.5 h-3.5 text-slate-400 group-hover:text-indigo-600 dark:group-hover:text-indigo-400 transition-transform group-hover:translate-x-0.5" />
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
};
