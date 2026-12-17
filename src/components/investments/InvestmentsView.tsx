import React, { useState, useEffect, useMemo } from 'react';
import { 
  TrendingUp, 
  TrendingDown,
  Plus, 
  ShieldCheck, 
  Layers, 
  Calendar, 
  Clock, 
  ArrowUpRight, 
  ArrowDownLeft, 
  Sparkles, 
  Search, 
  Filter, 
  Edit3, 
  Trash2, 
  RefreshCw,
  Wallet,
  AlertCircle,
  HelpCircle,
  BarChart2,
  CalendarRange,
  ChevronRight
} from 'lucide-react';
import { api } from '../../services/api';
import { useToast } from '../../context/ToastContext';
import { formatCurrency, formatDateDDMMYYYY } from '../../context/FinanceContext';
import { 
  InvestmentRecord, 
  InvestmentSummary, 
  InvestmentOrigin, 
  InvestmentMovementType 
} from '../../types/investments';
import { InvestmentModal } from './InvestmentModal';

export function formatCompactCurrency(val: number): string {
  if (isNaN(val)) return '$0';
  const abs = Math.abs(val);
  const sign = val < 0 ? '-' : '';
  if (abs >= 1_000_000_000) {
    const b = (abs / 1_000_000_000).toFixed(1).replace('.0', '').replace('.', ',');
    return `${sign}$${b}B`;
  }
  if (abs >= 1_000_000) {
    const m = (abs / 1_000_000).toFixed(1).replace('.0', '').replace('.', ',');
    return `${sign}$${m}M`;
  }
  if (abs >= 1_000) {
    const k = Math.round(abs / 1_000).toLocaleString('es-CL');
    return `${sign}$${k}K`;
  }
  return `${sign}$${Math.round(abs).toLocaleString('es-CL')}`;
}

function formatDateShort(dateStr?: string | null): string {
  return formatDateDDMMYYYY(dateStr);
}

function formatDateFull(dateStr?: string | null): string {
  return formatDateDDMMYYYY(dateStr);
}

type DateRangeMode = 'mes_actual' | 'anio_actual' | 'historico' | 'rango';

export const InvestmentsView: React.FC = () => {
  const { showSuccess, showError } = useToast();
  const [records, setRecords] = useState<InvestmentRecord[]>([]);
  const [summary, setSummary] = useState<InvestmentSummary | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [isRefreshing, setIsRefreshing] = useState<boolean>(false);

  // Modal State
  const [isModalOpen, setIsModalOpen] = useState<boolean>(false);
  const [editingRecord, setEditingRecord] = useState<InvestmentRecord | null>(null);
  const [presetOrigin, setPresetOrigin] = useState<InvestmentOrigin>('APV');

  // Filters State
  const [filterOrigin, setFilterOrigin] = useState<string>('TODOS');
  const [filterType, setFilterType] = useState<string>('TODOS');
  const [searchTerm, setSearchTerm] = useState<string>('');
  const ALL_CHART_ORIGINS: InvestmentOrigin[] = ['APV', 'AFP', 'POLIZA'];
  const [selectedChartOrigins, setSelectedChartOrigins] = useState<InvestmentOrigin[]>(['APV', 'AFP', 'POLIZA']);
  const isConsolidatedAll = selectedChartOrigins.length === ALL_CHART_ORIGINS.length;

  const handleToggleChartOrigin = (orig: InvestmentOrigin) => {
    setSelectedChartOrigins(prev => {
      // Si estaba en Consolidado (todos seleccionados), aislar el origen clicado
      if (prev.length === ALL_CHART_ORIGINS.length) {
        return [orig];
      }
      if (prev.includes(orig)) {
        const next = prev.filter(o => o !== orig);
        // Si se desmarca el último, volver a Consolidado completo
        return next.length === 0 ? ALL_CHART_ORIGINS : next;
      }
      const next = [...prev, orig];
      // Mantener orden canónico APV, AFP, POLIZA
      return ALL_CHART_ORIGINS.filter(o => next.includes(o));
    });
  };

  // Date Range State
  const today = useMemo(() => new Date(), []);
  const currentYear = today.getFullYear();
  const currentMonth = today.getMonth() + 1;
  const currentMonthStr = `${currentYear}-${String(currentMonth).padStart(2, '0')}`;
  const todayStr = `${currentMonthStr}-${String(today.getDate()).padStart(2, '0')}`;

  const startOfMonthStr = `${currentMonthStr}-01`;
  const lastDayOfMonth = new Date(currentYear, currentMonth, 0).getDate();
  const endOfMonthStr = `${currentMonthStr}-${String(lastDayOfMonth).padStart(2, '0')}`;

  const startOfYearStr = `${currentYear}-01-01`;
  const endOfYearStr = `${currentYear}-12-31`;

  const [dateRangeMode, setDateRangeMode] = useState<DateRangeMode>('anio_actual');
  const [customStartDate, setCustomStartDate] = useState<string>(startOfYearStr);
  const [customEndDate, setCustomEndDate] = useState<string>(todayStr);
  const [filterTableByDate, setFilterTableByDate] = useState<boolean>(true);
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);

  const { effectiveStartDate, effectiveEndDate, dateRangeLabel } = useMemo(() => {
    if (dateRangeMode === 'mes_actual') {
      const monthNames = [
        'Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio',
        'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre'
      ];
      return {
        effectiveStartDate: startOfMonthStr,
        effectiveEndDate: endOfMonthStr,
        dateRangeLabel: `Mes actual (${monthNames[currentMonth - 1]} ${currentYear})`,
      };
    }
    if (dateRangeMode === 'anio_actual') {
      return {
        effectiveStartDate: startOfYearStr,
        effectiveEndDate: endOfYearStr,
        dateRangeLabel: `Año actual (${currentYear})`,
      };
    }
    if (dateRangeMode === 'rango') {
      return {
        effectiveStartDate: customStartDate,
        effectiveEndDate: customEndDate,
        dateRangeLabel: customStartDate && customEndDate 
          ? `${formatDateShort(customStartDate)} – ${formatDateShort(customEndDate)}`
          : 'Rango personalizado',
      };
    }
    return {
      effectiveStartDate: '',
      effectiveEndDate: '',
      dateRangeLabel: 'Histórico completo',
    };
  }, [dateRangeMode, customStartDate, customEndDate, startOfMonthStr, endOfMonthStr, startOfYearStr, endOfYearStr, currentMonth, currentYear]);

  const fetchData = async (quiet = false) => {
    if (!quiet) setIsLoading(true);
    setIsRefreshing(true);
    try {
      const [resList, resSummary] = await Promise.all([
        api.investments.getAll(),
        api.investments.getSummary(),
      ]);
      setRecords(resList.data || []);
      setSummary(resSummary.data || null);
    } catch (err: any) {
      showError(err.message || 'Error al cargar los datos de inversiones');
    } finally {
      setIsLoading(false);
      setIsRefreshing(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  const handleOpenNew = (origin: InvestmentOrigin = 'APV') => {
    setEditingRecord(null);
    setPresetOrigin(origin);
    setIsModalOpen(true);
  };

  const handleEdit = (rec: InvestmentRecord) => {
    setEditingRecord(rec);
    setPresetOrigin(rec.origen);
    setIsModalOpen(true);
  };

  const handleDelete = async (rec: InvestmentRecord) => {
    const confirmDelete = window.confirm(
      `¿Estás seguro de eliminar el registro de ${rec.origen} por ${formatCurrency(rec.importe)} del ${formatDateDDMMYYYY(rec.fecha)}?`
    );
    if (!confirmDelete) return;

    try {
      await api.investments.delete(rec.id);
      showSuccess('Registro de inversión eliminado con éxito');
      await fetchData(true);
    } catch (err: any) {
      showError(err.message || 'Error al eliminar el registro');
    }
  };

  const handleSave = async (data: Partial<InvestmentRecord>) => {
    if (data.id) {
      await api.investments.update(data.id, data);
      showSuccess('Inversión actualizada correctamente');
    } else {
      await api.investments.create(data);
      showSuccess('Inversión registrada con éxito en BigQuery');
    }
    await fetchData(true);
  };

  // Filtered Records for Table
  const filteredRecords = useMemo(() => {
    return records.filter(r => {
      if (filterOrigin !== 'TODOS' && r.origen !== filterOrigin) return false;
      if (filterType !== 'TODOS' && r.tipo !== filterType) return false;
      if (filterTableByDate) {
        const itemFecha = (r.fecha || '').trim().split('T')[0];
        if (effectiveStartDate && itemFecha < effectiveStartDate) return false;
        if (effectiveEndDate && itemFecha > effectiveEndDate) return false;
      }
      if (searchTerm) {
        const q = searchTerm.toLowerCase();
        const matchDetalle = r.detalle?.toLowerCase().includes(q);
        const matchOrigen = r.origen?.toLowerCase().includes(q);
        const matchMonto = String(r.importe).includes(q);
        if (!matchDetalle && !matchOrigen && !matchMonto) return false;
      }
      return true;
    });
  }, [records, filterOrigin, filterType, searchTerm, filterTableByDate, effectiveStartDate, effectiveEndDate]);

  // 1. Sort records ascending chronologically
  const sortedRecords = useMemo(() => {
    return [...records].sort((a, b) => {
      const cmpFecha = a.fecha.localeCompare(b.fecha);
      if (cmpFecha !== 0) return cmpFecha;
      const cmpHora = (a.hora || '').localeCompare(b.hora || '');
      if (cmpHora !== 0) return cmpHora;
      return a.id.localeCompare(b.id);
    });
  }, [records]);

  // 2. Full timeline of daily cumulative snapshots
  interface DailySnapshot {
    fecha: string;
    total: number;
    balances: Record<string, number>;
  }

  const fullTimeline = useMemo<DailySnapshot[]>(() => {
    if (sortedRecords.length === 0) return [];
    const balances: Record<string, number> = {};
    const byDate: Record<string, DailySnapshot> = {};

    for (const rec of sortedRecords) {
      if (rec.tipo === 'REGISTRO') {
        balances[rec.origen] = rec.importe;
      } else if (rec.tipo === 'APORTE') {
        balances[rec.origen] = (balances[rec.origen] || 0) + rec.importe;
      } else if (rec.tipo === 'RETIRO') {
        balances[rec.origen] = Math.max(0, (balances[rec.origen] || 0) - rec.importe);
      }
      const total = Object.values(balances).reduce((acc, curr) => acc + curr, 0);
      byDate[rec.fecha] = {
        fecha: rec.fecha,
        total,
        balances: { ...balances },
      };
    }

    return Object.values(byDate);
  }, [sortedRecords]);

  // 3. Filtered timeline based on dateRangeMode
  const filteredTimeline = useMemo(() => {
    if (fullTimeline.length === 0) return [];
    if (!effectiveStartDate && !effectiveEndDate) return fullTimeline;

    let priorSnapshot: DailySnapshot | null = null;
    if (effectiveStartDate) {
      const priorList = fullTimeline.filter(s => s.fecha < effectiveStartDate);
      if (priorList.length > 0) {
        priorSnapshot = priorList[priorList.length - 1];
      }
    }

    let inRange = fullTimeline.filter(s => {
      if (effectiveStartDate && s.fecha < effectiveStartDate) return false;
      if (effectiveEndDate && s.fecha > effectiveEndDate) return false;
      return true;
    });

    if (priorSnapshot && effectiveStartDate) {
      if (inRange.length === 0 || inRange[0].fecha > effectiveStartDate) {
        inRange = [
          {
            fecha: effectiveStartDate,
            total: priorSnapshot.total,
            balances: { ...priorSnapshot.balances },
          },
          ...inRange,
        ];
      }
    }

    if (inRange.length === 0 && priorSnapshot) {
      inRange = [
        {
          fecha: effectiveStartDate || todayStr,
          total: priorSnapshot.total,
          balances: { ...priorSnapshot.balances },
        },
        {
          fecha: effectiveEndDate || todayStr,
          total: priorSnapshot.total,
          balances: { ...priorSnapshot.balances },
        },
      ];
    }

    return inRange;
  }, [fullTimeline, effectiveStartDate, effectiveEndDate, todayStr]);

  // 4. Chart Points for the active origin
  interface ChartDataPoint {
    fecha: string;
    value: number;
    total: number;
    balances: Record<string, number>;
  }

  const chartPoints = useMemo<ChartDataPoint[]>(() => {
    return filteredTimeline.map(snap => {
      const value = isConsolidatedAll
        ? snap.total
        : selectedChartOrigins.reduce((sum, orig) => sum + (snap.balances[orig] || 0), 0);
      return {
        fecha: snap.fecha,
        value,
        total: snap.total,
        balances: snap.balances,
      };
    });
  }, [filteredTimeline, selectedChartOrigins, isConsolidatedAll]);

  // 5. Period statistics
  const periodStats = useMemo(() => {
    if (chartPoints.length === 0) {
      return { initial: 0, final: 0, min: 0, max: 0, delta: 0, deltaPct: 0 };
    }
    const initial = chartPoints[0].value;
    const final = chartPoints[chartPoints.length - 1].value;
    const values = chartPoints.map(p => p.value);
    const min = Math.min(...values);
    const max = Math.max(...values);
    const delta = final - initial;
    const deltaPct = initial > 0 ? (delta / initial) * 100 : 0;
    return { initial, final, min, max, delta, deltaPct };
  }, [chartPoints]);

  // Chart Visual theme based on selected origins
  const chartTheme = useMemo(() => {
    if (isConsolidatedAll) {
      return {
        stroke: '#06b6d4',
        fillStop: '#06b6d4',
        name: 'Consolidado',
        badgeBg: 'bg-cyan-500/10 text-cyan-600 dark:text-cyan-400 border-cyan-500/20',
      };
    }
    if (selectedChartOrigins.length === 1) {
      switch (selectedChartOrigins[0]) {
        case 'APV':
          return {
            stroke: '#10b981',
            fillStop: '#10b981',
            name: 'APV',
            badgeBg: 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/20',
          };
        case 'AFP':
          return {
            stroke: '#6366f1',
            fillStop: '#6366f1',
            name: 'AFP',
            badgeBg: 'bg-indigo-500/10 text-indigo-600 dark:text-indigo-400 border-indigo-500/20',
          };
        case 'POLIZA':
          return {
            stroke: '#f59e0b',
            fillStop: '#f59e0b',
            name: 'Póliza',
            badgeBg: 'bg-amber-500/10 text-amber-600 dark:text-amber-400 border-amber-500/20',
          };
      }
    }
    const label = selectedChartOrigins.map(o => (o === 'POLIZA' ? 'Póliza' : o)).join(' + ');
    return {
      stroke: '#8b5cf6',
      fillStop: '#8b5cf6',
      name: label,
      badgeBg: 'bg-violet-500/10 text-violet-600 dark:text-violet-400 border-violet-500/20',
    };
  }, [selectedChartOrigins, isConsolidatedAll]);

  // SVG Chart Geometry
  const svgWidth = 850;
  const svgHeight = 270;
  const padLeft = 85;   // Gutter for Y-axis currency scale labels
  const padRight = 20;
  const padTop = 25;
  const padBottom = 40; // Gutter for X-axis dates

  const plotW = svgWidth - padLeft - padRight;
  const plotH = svgHeight - padTop - padBottom;

  const yMinRaw = periodStats.min;
  const yMaxRaw = periodStats.max;

  let yMin = yMinRaw;
  let yMax = yMaxRaw;
  if (yMax === yMin) {
    yMax = yMax > 0 ? yMax * 1.05 : 1000;
    yMin = yMin > 0 ? yMin * 0.95 : 0;
  } else {
    const pad = (yMax - yMin) * 0.08;
    yMin = Math.max(0, yMin - pad);
    yMax = yMax + pad;
  }
  const yRange = yMax - yMin || 1;

  // 5 Y-axis ticks for scale magnitudes
  const yTicks = [
    { pct: 1.0, val: yMax },
    { pct: 0.75, val: yMin + yRange * 0.75 },
    { pct: 0.5, val: yMin + yRange * 0.5 },
    { pct: 0.25, val: yMin + yRange * 0.25 },
    { pct: 0.0, val: yMin },
  ];

  // Coordinates for all points
  const plotPoints = useMemo(() => {
    if (chartPoints.length === 0) return [];
    return chartPoints.map((p, idx) => {
      const x = chartPoints.length > 1
        ? padLeft + (idx / (chartPoints.length - 1)) * plotW
        : padLeft + plotW / 2;
      const y = padTop + (1 - (p.value - yMin) / yRange) * plotH;
      return {
        ...p,
        x,
        y,
        idx,
      };
    });
  }, [chartPoints, yMin, yRange, padLeft, padTop, plotW, plotH]);

  const pathD = plotPoints.length > 1
    ? `M ${plotPoints[0].x},${plotPoints[0].y} ` + plotPoints.slice(1).map(p => `L ${p.x},${p.y}`).join(' ')
    : '';

  const areaD = plotPoints.length > 1
    ? `M ${plotPoints[0].x},${plotPoints[0].y} ` +
      plotPoints.slice(1).map(p => `L ${p.x},${p.y}`).join(' ') +
      ` L ${plotPoints[plotPoints.length - 1].x},${padTop + plotH} L ${plotPoints[0].x},${padTop + plotH} Z`
    : '';

  const xMilestones = useMemo(() => {
    if (plotPoints.length === 0) return [];
    if (plotPoints.length <= 4) {
      return plotPoints;
    }
    const count = 5;
    const step = (plotPoints.length - 1) / (count - 1);
    const result = [];
    for (let i = 0; i < count; i++) {
      const idx = Math.min(plotPoints.length - 1, Math.round(i * step));
      result.push(plotPoints[idx]);
    }
    return result;
  }, [plotPoints]);

  const activePoint = hoveredIdx !== null && plotPoints[hoveredIdx] ? plotPoints[hoveredIdx] : null;
  const prevPoint = hoveredIdx !== null && hoveredIdx > 0 ? plotPoints[hoveredIdx - 1] : null;
  const hoverDelta = activePoint && prevPoint ? activePoint.value - prevPoint.value : null;
  const hoverDeltaPct = activePoint && prevPoint && prevPoint.value > 0 ? (hoverDelta! / prevPoint.value) * 100 : null;

  const handlePointerMove = (e: React.MouseEvent<SVGSVGElement> | React.TouchEvent<SVGSVGElement>) => {
    if (plotPoints.length === 0) return;
    const svgElem = e.currentTarget;
    const rect = svgElem.getBoundingClientRect();
    const clientX = 'touches' in e ? e.touches[0].clientX : e.clientX;
    const mouseX = clientX - rect.left;
    const svgX = (mouseX / rect.width) * svgWidth;

    let closestIdx = 0;
    let closestDist = Infinity;
    for (let i = 0; i < plotPoints.length; i++) {
      const dist = Math.abs(plotPoints[i].x - svgX);
      if (dist < closestDist) {
        closestDist = dist;
        closestIdx = i;
      }
    }
    setHoveredIdx(closestIdx);
  };

  // Origin badges styling
  const getOriginBadge = (orig: string) => {
    switch (orig) {
      case 'APV':
        return {
          bg: 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800',
          icon: TrendingUp,
          label: 'APV',
        };
      case 'AFP':
        return {
          bg: 'bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300 border-indigo-200 dark:border-indigo-800',
          icon: ShieldCheck,
          label: 'AFP',
        };
      case 'POLIZA':
        return {
          bg: 'bg-amber-50 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300 border-amber-200 dark:border-amber-800',
          icon: Layers,
          label: 'PÓLIZA',
        };
      default:
        return {
          bg: 'bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700',
          icon: Wallet,
          label: orig,
        };
    }
  };

  const getTypeBadge = (tipo: string) => {
    switch (tipo) {
      case 'REGISTRO':
        return 'bg-indigo-500/10 text-indigo-600 dark:text-indigo-400 border-indigo-500/20';
      case 'APORTE':
        return 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/20';
      case 'RETIRO':
        return 'bg-rose-500/10 text-rose-600 dark:text-rose-400 border-rose-500/20';
      default:
        return 'bg-slate-500/10 text-slate-600 dark:text-slate-400 border-slate-500/20';
    }
  };

  return (
    <div className="space-y-6 pb-24 md:pb-12 animate-in fade-in duration-300">
      {/* Top Header Row */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white dark:bg-slate-900 p-4 sm:p-5 rounded-3xl border border-slate-200 dark:border-slate-800 shadow-sm">
        <div>
          <div className="flex items-center gap-2">
            <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 animate-pulse" />
            <h1 className="text-xl sm:text-2xl font-black text-slate-900 dark:text-white tracking-tight">
              Evolución de Inversiones
            </h1>
          </div>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            Registro patrimonial, aportes, retiros y evolución temporal en APV, AFP y Pólizas
          </p>
        </div>

        <div className="flex items-center gap-2 self-start sm:self-auto">
          <button
            type="button"
            onClick={() => fetchData(true)}
            disabled={isRefreshing}
            className="p-2 sm:px-3 sm:py-2 rounded-xl text-slate-600 dark:text-slate-300 bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-xs font-semibold flex items-center gap-1.5 transition-colors focus:outline-none"
            title="Refrescar datos desde BigQuery"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isRefreshing ? 'animate-spin text-emerald-500' : ''}`} />
            <span className="hidden sm:inline">Actualizar</span>
          </button>

          <button
            type="button"
            onClick={() => handleOpenNew('APV')}
            className="px-4 py-2.5 bg-gradient-to-r from-emerald-600 via-teal-600 to-cyan-600 hover:from-emerald-700 hover:to-cyan-700 text-white text-xs font-bold rounded-xl shadow-md shadow-emerald-600/25 transition-all flex items-center gap-1.5 focus:outline-none group active:scale-95"
          >
            <Plus className="w-4 h-4 text-emerald-200 group-hover:rotate-90 transition-transform" />
            <span>Registrar Movimiento</span>
          </button>
        </div>
      </div>

      {/* Primary KPI Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Patrimonio Total Consolidado */}
        <div className="bg-gradient-to-br from-white via-slate-50 to-emerald-50/40 dark:from-slate-900 dark:via-slate-900 dark:to-emerald-950/30 p-5 rounded-3xl border border-emerald-200/80 dark:border-emerald-900/40 shadow-sm relative overflow-hidden">
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-bold uppercase tracking-wider text-emerald-700 dark:text-emerald-400">
              Patrimonio Total Inversiones
            </span>
            <div className="w-8 h-8 rounded-xl bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 flex items-center justify-center">
              <TrendingUp className="w-4 h-4" />
            </div>
          </div>
          <p className="text-2xl sm:text-3xl font-black text-slate-900 dark:text-white font-mono tabular-nums tracking-tight">
            {formatCurrency(summary?.totalPortfolio || 0)}
          </p>
          <div className="mt-2 text-[11px] text-slate-500 dark:text-slate-400 flex items-center gap-1">
            <Sparkles className="w-3.5 h-3.5 text-amber-500" />
            <span>{records.length} movimientos registrados</span>
          </div>
        </div>

        {/* APV Card */}
        {(() => {
          const apv = summary?.byOrigin?.['APV'];
          const balance = apv?.currentBalance || 0;
          return (
            <div 
              onClick={() => handleOpenNew('APV')}
              className="bg-white dark:bg-slate-900 p-5 rounded-3xl border border-slate-200 dark:border-slate-800 shadow-sm hover:border-emerald-400/60 dark:hover:border-emerald-500/60 transition-all cursor-pointer group"
            >
              <div className="flex items-center justify-between mb-2">
                <span className="text-xs font-bold text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
                  <TrendingUp className="w-3.5 h-3.5 text-emerald-500" />
                  <span>Ahorro APV</span>
                </span>
                <span className="text-[10px] font-extrabold uppercase px-2 py-0.5 rounded-full bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20">
                  Voluntario
                </span>
              </div>
              <p className="text-2xl font-black text-slate-900 dark:text-white font-mono tabular-nums">
                {formatCurrency(balance)}
              </p>
              <div className="mt-2 text-[11px] text-slate-400 flex items-center justify-between">
                <span>{apv?.lastDate ? `Actualizado: ${formatDateDDMMYYYY(apv.lastDate)}` : 'Sin registros'}</span>
                <span className="text-emerald-600 dark:text-emerald-400 font-bold group-hover:underline">
                  + Registrar
                </span>
              </div>
            </div>
          );
        })()}

        {/* AFP Card */}
        {(() => {
          const afp = summary?.byOrigin?.['AFP'];
          const balance = afp?.currentBalance || 0;
          return (
            <div 
              onClick={() => handleOpenNew('AFP')}
              className="bg-white dark:bg-slate-900 p-5 rounded-3xl border border-slate-200 dark:border-slate-800 shadow-sm hover:border-indigo-400/60 dark:hover:border-indigo-500/60 transition-all cursor-pointer group"
            >
              <div className="flex items-center justify-between mb-2">
                <span className="text-xs font-bold text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
                  <ShieldCheck className="w-3.5 h-3.5 text-indigo-500" />
                  <span>Fondo Pensión AFP</span>
                </span>
                <span className="text-[10px] font-extrabold uppercase px-2 py-0.5 rounded-full bg-indigo-500/10 text-indigo-600 dark:text-indigo-400 border border-indigo-500/20">
                  Obligatorio
                </span>
              </div>
              <p className="text-2xl font-black text-slate-900 dark:text-white font-mono tabular-nums">
                {formatCurrency(balance)}
              </p>
              <div className="mt-2 text-[11px] text-slate-400 flex items-center justify-between">
                <span>{afp?.lastDate ? `Actualizado: ${formatDateDDMMYYYY(afp.lastDate)}` : 'Sin registros'}</span>
                <span className="text-indigo-600 dark:text-indigo-400 font-bold group-hover:underline">
                  + Registrar
                </span>
              </div>
            </div>
          );
        })()}

        {/* PÓLIZA Card */}
        {(() => {
          const pol = summary?.byOrigin?.['POLIZA'];
          const balance = pol?.currentBalance || 0;
          return (
            <div 
              onClick={() => handleOpenNew('POLIZA')}
              className="bg-white dark:bg-slate-900 p-5 rounded-3xl border border-slate-200 dark:border-slate-800 shadow-sm hover:border-amber-400/60 dark:hover:border-amber-500/60 transition-all cursor-pointer group"
            >
              <div className="flex items-center justify-between mb-2">
                <span className="text-xs font-bold text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
                  <Layers className="w-3.5 h-3.5 text-amber-500" />
                  <span>Póliza de Inversión</span>
                </span>
                <span className="text-[10px] font-extrabold uppercase px-2 py-0.5 rounded-full bg-amber-500/10 text-amber-600 dark:text-amber-400 border border-amber-500/20">
                  Seguro/Ahorro
                </span>
              </div>
              <p className="text-2xl font-black text-slate-900 dark:text-white font-mono tabular-nums">
                {formatCurrency(balance)}
              </p>
              <div className="mt-2 text-[11px] text-slate-400 flex items-center justify-between">
                <span>{pol?.lastDate ? `Actualizado: ${formatDateDDMMYYYY(pol.lastDate)}` : 'Sin registros'}</span>
                <span className="text-amber-600 dark:text-amber-400 font-bold group-hover:underline">
                  + Registrar
                </span>
              </div>
            </div>
          );
        })()}
      </div>

      {/* Gráfica de Evolución Temporal y Rendimiento */}
      <section className="bg-white dark:bg-slate-900 p-4 sm:p-6 rounded-3xl border border-slate-200 dark:border-slate-800 shadow-sm space-y-4">
        {/* Header Controls: Title + Asset Selector + Date Selector */}
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 border-b border-slate-100 dark:border-slate-800/80 pb-4">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-xl bg-indigo-50 dark:bg-indigo-950/60 flex items-center justify-center text-indigo-600 dark:text-indigo-400 shrink-0">
              <BarChart2 className="w-4 h-4" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-sm sm:text-base font-extrabold text-slate-900 dark:text-white">
                  Trayectoria y Evolución Patrimonial
                </h2>
                <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full border ${chartTheme.badgeBg}`}>
                  {chartTheme.name}
                </span>
              </div>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                Histórico temporal, valorización y magnitudes monetarias consolidadas
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            {/* Selector de Origen (Consolidado o selección múltiple) */}
            <div
              className="inline-flex items-center gap-1 p-1 bg-slate-100 dark:bg-slate-800 rounded-xl text-xs font-semibold"
              title="Selecciona Consolidado o combina una o más inversiones (APV, AFP, POLIZA)"
            >
              <button
                type="button"
                onClick={() => setSelectedChartOrigins(ALL_CHART_ORIGINS)}
                className={`px-3 py-1.5 rounded-lg transition-all ${
                  isConsolidatedAll
                    ? 'bg-white dark:bg-slate-700 text-indigo-600 dark:text-indigo-300 shadow-xs font-bold'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                }`}
              >
                Consolidado
              </button>
              {ALL_CHART_ORIGINS.map((orig) => {
                const isSelected = !isConsolidatedAll && selectedChartOrigins.includes(orig);
                const dotColor =
                  orig === 'APV'
                    ? 'bg-emerald-500'
                    : orig === 'AFP'
                      ? 'bg-indigo-500'
                      : 'bg-amber-500';
                return (
                  <button
                    key={orig}
                    type="button"
                    onClick={() => handleToggleChartOrigin(orig)}
                    title={isSelected ? `Quitar ${orig} de la selección` : `Agregar / filtrar ${orig}`}
                    className={`px-3 py-1.5 rounded-lg transition-all flex items-center gap-1.5 ${
                      isSelected
                        ? 'bg-white dark:bg-slate-700 text-indigo-600 dark:text-indigo-300 shadow-xs font-bold ring-1 ring-indigo-500/30'
                        : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                    }`}
                  >
                    {isSelected && <span className={`w-1.5 h-1.5 rounded-full ${dotColor} shrink-0`} />}
                    <span>{orig}</span>
                  </button>
                );
              })}
            </div>

            {/* Selector de Fecha: Mes actual, Año actual, Histórico, Rango */}
            <div className="inline-flex p-1 bg-slate-100 dark:bg-slate-800 rounded-xl text-xs font-semibold">
              <button
                type="button"
                onClick={() => { setDateRangeMode('mes_actual'); setFilterTableByDate(true); }}
                className={`px-2.5 py-1.5 rounded-lg transition-all flex items-center gap-1.5 ${
                  dateRangeMode === 'mes_actual'
                    ? 'bg-white dark:bg-slate-700 text-indigo-600 dark:text-indigo-300 shadow-xs font-bold'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                }`}
                title="Ver mes en curso"
              >
                <Calendar className="w-3.5 h-3.5" />
                <span>Mes actual</span>
              </button>
              <button
                type="button"
                onClick={() => { setDateRangeMode('anio_actual'); setFilterTableByDate(true); }}
                className={`px-2.5 py-1.5 rounded-lg transition-all flex items-center gap-1.5 ${
                  dateRangeMode === 'anio_actual'
                    ? 'bg-white dark:bg-slate-700 text-indigo-600 dark:text-indigo-300 shadow-xs font-bold'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                }`}
                title="Ver año en curso completo"
              >
                <Calendar className="w-3.5 h-3.5" />
                <span>Año actual</span>
              </button>
              <button
                type="button"
                onClick={() => { setDateRangeMode('historico'); setFilterTableByDate(true); }}
                className={`px-2.5 py-1.5 rounded-lg transition-all flex items-center gap-1.5 ${
                  dateRangeMode === 'historico'
                    ? 'bg-white dark:bg-slate-700 text-indigo-600 dark:text-indigo-300 shadow-xs font-bold'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                }`}
                title="Ver historial desde el origen"
              >
                <span>Histórico</span>
              </button>
              <button
                type="button"
                onClick={() => { setDateRangeMode('rango'); setFilterTableByDate(true); }}
                className={`px-2.5 py-1.5 rounded-lg transition-all flex items-center gap-1.5 ${
                  dateRangeMode === 'rango'
                    ? 'bg-white dark:bg-slate-700 text-indigo-600 dark:text-indigo-300 shadow-xs font-bold'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                }`}
                title="Elegir fechas personalizadas"
              >
                <Filter className="w-3.5 h-3.5" />
                <span>Rango de fecha</span>
              </button>
            </div>
          </div>
        </div>

        {/* Date Range Custom Input Drawer */}
        {dateRangeMode === 'rango' && (
          <div className="flex flex-wrap items-center justify-between gap-3 p-3 bg-slate-50 dark:bg-slate-800/60 rounded-2xl border border-slate-200 dark:border-slate-700/60 text-xs animate-in fade-in duration-200">
            <div className="flex flex-wrap items-center gap-3">
              <div className="flex items-center gap-1.5">
                <span className="font-bold text-slate-700 dark:text-slate-300">Desde:</span>
                <input
                  type="date"
                  value={customStartDate}
                  onChange={e => { setCustomStartDate(e.target.value); setFilterTableByDate(true); }}
                  className="px-2.5 py-1 bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-xl text-xs font-mono text-slate-800 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
              </div>
              <div className="flex items-center gap-1.5">
                <span className="font-bold text-slate-700 dark:text-slate-300">Hasta:</span>
                <input
                  type="date"
                  value={customEndDate}
                  onChange={e => { setCustomEndDate(e.target.value); setFilterTableByDate(true); }}
                  className="px-2.5 py-1 bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-xl text-xs font-mono text-slate-800 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
              </div>
            </div>

            <div className="flex items-center gap-1.5">
              <span className="text-[11px] text-slate-400 mr-1">Preajustes:</span>
              <button
                type="button"
                onClick={() => {
                  const d = new Date();
                  d.setDate(d.getDate() - 30);
                  setCustomStartDate(d.toISOString().slice(0, 10));
                  setCustomEndDate(todayStr);
                  setFilterTableByDate(true);
                }}
                className="px-2 py-1 bg-white dark:bg-slate-700 text-slate-700 dark:text-slate-300 hover:text-indigo-600 dark:hover:text-indigo-400 rounded-lg border border-slate-200 dark:border-slate-600 text-[11px] font-medium transition-colors"
              >
                30 días
              </button>
              <button
                type="button"
                onClick={() => {
                  const d = new Date();
                  d.setDate(d.getDate() - 90);
                  setCustomStartDate(d.toISOString().slice(0, 10));
                  setCustomEndDate(todayStr);
                  setFilterTableByDate(true);
                }}
                className="px-2 py-1 bg-white dark:bg-slate-700 text-slate-700 dark:text-slate-300 hover:text-indigo-600 dark:hover:text-indigo-400 rounded-lg border border-slate-200 dark:border-slate-600 text-[11px] font-medium transition-colors"
              >
                90 días
              </button>
              <button
                type="button"
                onClick={() => {
                  const d = new Date();
                  d.setFullYear(d.getFullYear() - 1);
                  setCustomStartDate(d.toISOString().slice(0, 10));
                  setCustomEndDate(todayStr);
                  setFilterTableByDate(true);
                }}
                className="px-2 py-1 bg-white dark:bg-slate-700 text-slate-700 dark:text-slate-300 hover:text-indigo-600 dark:hover:text-indigo-400 rounded-lg border border-slate-200 dark:border-slate-600 text-[11px] font-medium transition-colors"
              >
                Último año
              </button>
            </div>
          </div>
        )}

        {/* Period Summary KPI Strip (Magnitudes Numéricas Clave) */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 bg-slate-50/80 dark:bg-slate-800/40 p-3 sm:p-4 rounded-2xl border border-slate-100 dark:border-slate-800 text-xs">
          {/* Saldo Inicial */}
          <div>
            <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
              Saldo Inicial ({chartPoints[0]?.fecha ? formatDateShort(chartPoints[0].fecha) : '—'})
            </span>
            <p className="text-sm sm:text-base font-black font-mono tabular-nums text-slate-900 dark:text-white mt-0.5">
              {formatCurrency(periodStats.initial)}
            </p>
          </div>

          {/* Saldo Final */}
          <div>
            <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
              Saldo Cierre ({chartPoints[chartPoints.length - 1]?.fecha ? formatDateShort(chartPoints[chartPoints.length - 1].fecha) : '—'})
            </span>
            <p className="text-sm sm:text-base font-black font-mono tabular-nums text-slate-900 dark:text-white mt-0.5">
              {formatCurrency(periodStats.final)}
            </p>
          </div>

          {/* Variación del Período */}
          <div>
            <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
              Variación Período
            </span>
            <div className="flex items-center gap-1.5 mt-0.5">
              <span className={`text-sm sm:text-base font-black font-mono tabular-nums ${periodStats.delta >= 0 ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400'}`}>
                {periodStats.delta >= 0 ? '+' : ''}{formatCurrency(periodStats.delta)}
              </span>
              <span className={`text-[10px] font-bold px-1.5 py-0.5 rounded-md ${periodStats.delta >= 0 ? 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400' : 'bg-rose-500/10 text-rose-600 dark:text-rose-400'}`}>
                {periodStats.delta >= 0 ? '▲ +' : '▼ '}{periodStats.deltaPct.toFixed(2)}%
              </span>
            </div>
          </div>

          {/* Pico Máximo y Mínimo */}
          <div>
            <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
              Rango Extremos
            </span>
            <div className="text-xs font-mono font-bold text-slate-700 dark:text-slate-300 mt-0.5">
              <span className="text-emerald-600 dark:text-emerald-400 font-extrabold">Máx:</span> {formatCompactCurrency(periodStats.max)}{' '}
              <span className="text-slate-400">/</span>{' '}
              <span className="text-slate-500 dark:text-slate-400">Mín:</span> {formatCompactCurrency(periodStats.min)}
            </div>
          </div>
        </div>

        {/* Visual SVG Chart with Magnitudes Scale */}
        {chartPoints.length === 0 ? (
          <div className="py-12 border border-dashed border-slate-200 dark:border-slate-800 rounded-2xl text-center text-slate-400 space-y-2">
            <TrendingUp className="w-8 h-8 mx-auto text-slate-300 dark:text-slate-600" />
            <p className="text-xs font-semibold">No hay registros para el período y origen seleccionados</p>
            <p className="text-[11px] text-slate-400">Ajusta el rango de fecha o selecciona "Histórico" para ver todos los datos</p>
          </div>
        ) : (
          <div className="relative w-full overflow-hidden select-none">
            {/* SVG Chart */}
            <div className="w-full aspect-[28/11] min-h-[220px] max-h-[340px]">
              <svg 
                className="w-full h-full overflow-visible"
                viewBox={`0 0 ${svgWidth} ${svgHeight}`}
                preserveAspectRatio="none"
                onMouseMove={handlePointerMove}
                onTouchMove={handlePointerMove}
                onMouseLeave={() => setHoveredIdx(null)}
              >
                <defs>
                  <linearGradient id="invGradientDynamic" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor={chartTheme.fillStop} stopOpacity="0.25" />
                    <stop offset="90%" stopColor={chartTheme.fillStop} stopOpacity="0.02" />
                    <stop offset="100%" stopColor={chartTheme.fillStop} stopOpacity="0.0" />
                  </linearGradient>
                </defs>

                {/* Horizontal Grid lines with Numeric Scale Magnitudes */}
                {yTicks.map((tick, i) => {
                  const y = padTop + (1 - tick.pct) * plotH;
                  return (
                    <g key={i}>
                      {/* Grid Line */}
                      <line 
                        x1={padLeft} 
                        y1={y} 
                        x2={padLeft + plotW} 
                        y2={y} 
                        stroke="currentColor" 
                        className="text-slate-200 dark:text-slate-800/80" 
                        strokeWidth="0.75" 
                        strokeDasharray={i === 4 ? '' : '3,3'} 
                      />
                      {/* Numeric Magnitude Label */}
                      <text
                        x={padLeft - 10}
                        y={y + 3.5}
                        textAnchor="end"
                        className="fill-slate-400 dark:fill-slate-500 font-mono text-[10px] font-semibold tracking-tight"
                      >
                        {formatCompactCurrency(tick.val)}
                      </text>
                    </g>
                  );
                })}

                {/* Area Gradient */}
                {areaD && (
                  <path
                    d={areaD}
                    fill="url(#invGradientDynamic)"
                  />
                )}

                {/* Line Path */}
                {pathD && (
                  <path
                    d={pathD}
                    fill="none"
                    stroke={chartTheme.stroke}
                    strokeWidth="2.5"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    vectorEffect="non-scaling-stroke"
                  />
                )}

                {/* End Point Glow Indicator */}
                {plotPoints.length > 0 && (
                  <circle
                    cx={plotPoints[plotPoints.length - 1].x}
                    cy={plotPoints[plotPoints.length - 1].y}
                    r="4"
                    fill={chartTheme.stroke}
                    className="animate-pulse"
                  />
                )}

                {/* Interactive Crosshair & Hover point */}
                {activePoint && (
                  <g pointerEvents="none">
                    <line
                      x1={activePoint.x}
                      y1={padTop}
                      x2={activePoint.x}
                      y2={padTop + plotH}
                      stroke="currentColor"
                      className="text-indigo-400/70 dark:text-indigo-400/60"
                      strokeWidth="1.5"
                      strokeDasharray="3,3"
                    />
                    <circle
                      cx={activePoint.x}
                      cy={activePoint.y}
                      r="6"
                      className="fill-white dark:fill-slate-900"
                      stroke={chartTheme.stroke}
                      strokeWidth="3"
                    />
                  </g>
                )}

                {/* X-axis Date Milestones */}
                {xMilestones.map((p, idx) => {
                  let textAnchor: 'start' | 'middle' | 'end' = 'middle';
                  if (idx === 0) textAnchor = 'start';
                  else if (idx === xMilestones.length - 1) textAnchor = 'end';

                  return (
                    <text
                      key={idx}
                      x={p.x}
                      y={padTop + plotH + 22}
                      textAnchor={textAnchor}
                      className="fill-slate-400 dark:fill-slate-500 font-mono text-[10px] font-medium"
                    >
                      {formatDateShort(p.fecha)}
                    </text>
                  );
                })}
              </svg>
            </div>

            {/* Floating Tooltip Card */}
            {activePoint && (
              <div 
                className="absolute z-30 pointer-events-none transition-all duration-75 shadow-2xl rounded-2xl p-3 bg-slate-900/95 dark:bg-slate-900/95 text-white border border-slate-700/80 backdrop-blur-md text-xs w-60 sm:w-64"
                style={{
                  left: `${Math.min(85, Math.max(15, (activePoint.x / svgWidth) * 100))}%`,
                  top: `${Math.min(75, Math.max(20, (activePoint.y / svgHeight) * 100))}%`,
                  transform: activePoint.x > svgWidth - 220 ? 'translate(-105%, -50%)' : 'translate(15px, -50%)',
                }}
              >
                {/* Tooltip Header: Date */}
                <div className="flex items-center justify-between border-b border-slate-800 pb-1.5 mb-2">
                  <div className="flex items-center gap-1.5 text-slate-300 font-semibold text-[11px]">
                    <Calendar className="w-3.5 h-3.5 text-indigo-400" />
                    <span>{formatDateFull(activePoint.fecha)}</span>
                  </div>
                </div>

                {/* Value & Delta */}
                <div className="mb-2">
                  <span className="text-[10px] text-slate-400 font-medium uppercase tracking-wider">
                    {isConsolidatedAll
                      ? 'Patrimonio Consolidado'
                      : selectedChartOrigins.length > 1
                        ? `Consolidado (${chartTheme.name})`
                        : `Saldo ${chartTheme.name}`}
                  </span>
                  <div className="text-base sm:text-lg font-black font-mono tracking-tight text-white">
                    {formatCurrency(activePoint.value)}
                  </div>
                  {hoverDelta !== null && hoverDelta !== 0 && (
                    <div className={`text-[11px] font-semibold mt-0.5 flex items-center gap-1 ${hoverDelta > 0 ? 'text-emerald-400' : 'text-rose-400'}`}>
                      <span>{hoverDelta > 0 ? '▲ +' : '▼ '}{formatCurrency(hoverDelta)}</span>
                      {hoverDeltaPct !== null && (
                        <span className="opacity-80">({hoverDeltaPct > 0 ? '+' : ''}{hoverDeltaPct.toFixed(2)}%)</span>
                      )}
                    </div>
                  )}
                </div>

                {/* Asset Breakdown (APV, AFP, POLIZA) */}
                {selectedChartOrigins.length > 1 && activePoint.balances && (
                  <div className="pt-2 border-t border-slate-800 space-y-1">
                    <span className="text-[9px] uppercase font-bold text-slate-400 tracking-wider">
                      Composición por Fondo
                    </span>
                    {Object.entries(activePoint.balances)
                      .filter(([origKey]) => selectedChartOrigins.includes(origKey as InvestmentOrigin))
                      .map(([origKey, origVal]) => {
                        const pct = activePoint.value > 0 ? ((origVal / activePoint.value) * 100).toFixed(1) : '0';
                        let dotColor = 'bg-slate-400';
                        if (origKey === 'APV') dotColor = 'bg-emerald-400';
                        else if (origKey === 'AFP') dotColor = 'bg-indigo-400';
                        else if (origKey === 'POLIZA') dotColor = 'bg-amber-400';

                        return (
                          <div key={origKey} className="flex items-center justify-between text-[11px]">
                            <div className="flex items-center gap-1.5">
                              <span className={`w-2 h-2 rounded-full ${dotColor}`} />
                              <span className="text-slate-300 font-medium">{origKey}:</span>
                            </div>
                            <div className="font-mono text-slate-100 font-semibold">
                              {formatCurrency(origVal)} <span className="text-[10px] text-slate-400 font-normal">({pct}%)</span>
                            </div>
                          </div>
                        );
                      })}
                  </div>
                )}
              </div>
            )}
          </div>
        )}
      </section>

      {/* Historial de Movimientos y Tabla */}
      <section className="bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-slate-800 shadow-sm overflow-hidden">
        {/* Filter and Search Bar */}
        <div className="p-4 sm:p-5 border-b border-slate-100 dark:border-slate-800 flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="text-base font-extrabold text-slate-900 dark:text-white mr-2">
              Historial de Movimientos ({filteredRecords.length})
            </h2>

            {/* Filter Origen */}
            <div className="inline-flex p-1 bg-slate-100 dark:bg-slate-800 rounded-xl text-xs font-semibold">
              {['TODOS', 'APV', 'AFP', 'POLIZA'].map((orig) => (
                <button
                  key={orig}
                  type="button"
                  onClick={() => setFilterOrigin(orig)}
                  className={`px-2.5 py-1 rounded-lg transition-all ${
                    filterOrigin === orig
                      ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-xs font-bold'
                      : 'text-slate-500 hover:text-slate-900 dark:hover:text-slate-200'
                  }`}
                >
                  {orig}
                </button>
              ))}
            </div>

            {/* Filter Tipo */}
            <div className="inline-flex p-1 bg-slate-100 dark:bg-slate-800 rounded-xl text-xs font-semibold">
              {['TODOS', 'REGISTRO', 'APORTE', 'RETIRO'].map((t) => (
                <button
                  key={t}
                  type="button"
                  onClick={() => setFilterType(t)}
                  className={`px-2.5 py-1 rounded-lg transition-all ${
                    filterType === t
                      ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-xs font-bold'
                      : 'text-slate-500 hover:text-slate-900 dark:hover:text-slate-200'
                  }`}
                >
                  {t}
                </button>
              ))}
            </div>

            {/* Sincronizar con Filtro de Fecha */}
            {dateRangeMode === 'historico' ? (
              <div 
                className="px-2.5 py-1 rounded-xl text-xs font-semibold bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400 border border-slate-200 dark:border-slate-700 flex items-center gap-1.5"
                title="Mostrando todo el historial de inversiones"
              >
                <Calendar className="w-3.5 h-3.5" />
                <span>Historial completo</span>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setFilterTableByDate(!filterTableByDate)}
                className={`px-2.5 py-1 rounded-xl text-xs font-semibold border transition-all flex items-center gap-1.5 ${
                  filterTableByDate
                    ? 'bg-indigo-50 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-400 border-indigo-300 dark:border-indigo-800 ring-1 ring-indigo-500/20'
                    : 'bg-slate-100 dark:bg-slate-800 text-slate-500 hover:text-slate-800 dark:hover:text-slate-200 border-slate-200 dark:border-slate-700'
                }`}
                title={filterTableByDate ? "Clic para ver todo el historial sin filtro de fecha" : "Clic para volver a filtrar por la fecha del gráfico"}
              >
                <Calendar className="w-3.5 h-3.5" />
                <span>{filterTableByDate ? `Filtro: ${dateRangeLabel}` : 'Sin filtro de fecha (Ver Todo)'}</span>
                {filterTableByDate && (
                  <span className="w-1.5 h-1.5 rounded-full bg-indigo-500 animate-pulse" />
                )}
              </button>
            )}
          </div>

          {/* Search box */}
          <div className="relative w-full md:w-64">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchTerm}
              onChange={e => setSearchTerm(e.target.value)}
              placeholder="Buscar por detalle o monto..."
              className="w-full pl-8 pr-3 py-1.5 bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 rounded-xl text-xs text-slate-800 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-emerald-500"
            />
          </div>
        </div>

        {/* Content Table */}
        {isLoading ? (
          <div className="p-12 text-center text-slate-400">
            <RefreshCw className="w-6 h-6 animate-spin mx-auto mb-2 text-emerald-500" />
            <p className="text-xs font-semibold">Cargando movimientos de inversiones...</p>
          </div>
        ) : filteredRecords.length === 0 ? (
          <div className="p-12 text-center space-y-3">
            <div className="w-12 h-12 rounded-2xl bg-emerald-50 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400 flex items-center justify-center mx-auto">
              <TrendingUp className="w-6 h-6" />
            </div>
            <h3 className="text-sm font-bold text-slate-800 dark:text-slate-200">
              No hay movimientos que coincidan
            </h3>
            <p className="text-xs text-slate-400 max-w-sm mx-auto">
              Comienza registrando la valorización de tus fondos de APV, AFP o Póliza para llevar el control patrimonial.
            </p>
            <button
              type="button"
              onClick={() => handleOpenNew('APV')}
              className="px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-semibold shadow-sm inline-flex items-center gap-1.5"
            >
              <Plus className="w-4 h-4" />
              <span>Registrar Primer Movimiento</span>
            </button>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50/75 dark:bg-slate-800/50 text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 border-b border-slate-100 dark:border-slate-800">
                <tr>
                  <th className="py-3 px-4">Fecha & Hora</th>
                  <th className="py-3 px-4">Origen</th>
                  <th className="py-3 px-4">Tipo</th>
                  <th className="py-3 px-4 text-right">Importe</th>
                  <th className="py-3 px-4">Detalle / Glosa</th>
                  <th className="py-3 px-4 text-right">Acciones</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
                {filteredRecords.map((rec) => {
                  const badge = getOriginBadge(rec.origen);
                  const Icon = badge.icon;
                  const typeClass = getTypeBadge(rec.tipo);

                  return (
                    <tr 
                      key={rec.id}
                      className="hover:bg-slate-50/60 dark:hover:bg-slate-800/40 transition-colors group"
                    >
                      {/* Fecha y Hora */}
                      <td className="py-3 px-4 font-mono whitespace-nowrap">
                        <div className="font-semibold text-slate-900 dark:text-slate-100">
                          {formatDateDDMMYYYY(rec.fecha)}
                        </div>
                        <div className="text-[10px] text-slate-400">
                          {rec.hora ? rec.hora.slice(0, 5) : '00:00'}
                        </div>
                      </td>

                      {/* Origen */}
                      <td className="py-3 px-4 whitespace-nowrap">
                        <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border font-bold text-xs ${badge.bg}`}>
                          <Icon className="w-3.5 h-3.5" />
                          <span>{badge.label}</span>
                        </span>
                      </td>

                      {/* Tipo */}
                      <td className="py-3 px-4 whitespace-nowrap">
                        <span className={`inline-flex items-center px-2 py-0.5 rounded-full border text-[10px] font-extrabold tracking-wider ${typeClass}`}>
                          {rec.tipo}
                        </span>
                      </td>

                      {/* Importe */}
                      <td className="py-3 px-4 text-right font-mono font-bold text-sm tabular-nums whitespace-nowrap text-slate-900 dark:text-white">
                        {formatCurrency(rec.importe)}
                      </td>

                      {/* Detalle */}
                      <td className="py-3 px-4 text-slate-600 dark:text-slate-300 max-w-xs truncate">
                        {rec.detalle || <span className="text-slate-400 italic text-[11px]">—</span>}
                      </td>

                      {/* Acciones */}
                      <td className="py-3 px-4 text-right whitespace-nowrap">
                        <div className="flex items-center justify-end gap-1 opacity-70 group-hover:opacity-100 transition-opacity">
                          <button
                            type="button"
                            onClick={() => handleEdit(rec)}
                            className="p-1.5 rounded-lg text-slate-500 hover:text-indigo-600 hover:bg-indigo-50 dark:hover:bg-indigo-950/50 transition-colors"
                            title="Editar registro"
                          >
                            <Edit3 className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDelete(rec)}
                            className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/50 transition-colors"
                            title="Eliminar registro"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Modal Form */}
      <InvestmentModal
        isOpen={isModalOpen}
        onClose={() => {
          setIsModalOpen(false);
          setEditingRecord(null);
        }}
        onSave={handleSave}
        editRecord={editingRecord}
        defaultOrigin={presetOrigin}
      />
    </div>
  );
};
