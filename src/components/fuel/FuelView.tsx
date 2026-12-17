import React, { useState, useEffect, useMemo, useRef } from 'react';
import {
  Fuel,
  Car,
  Gauge,
  Plus,
  RefreshCw,
  Calendar,
  Clock,
  Search,
  Filter,
  Edit3,
  Trash2,
  TrendingUp,
  Sparkles,
  Route,
  CalendarRange,
  Activity,
  LineChart,
  Table2,
} from 'lucide-react';
import { api } from '../../services/api';
import { useToast } from '../../context/ToastContext';
import { formatDateDDMMYYYY } from '../../context/FinanceContext';
import { formatThousands } from '../common/NumericInput';
import { FuelRecord, FuelSummary } from '../../types/fuel';
import { FuelModal } from './FuelModal';

type DateRangeMode = 'mes_actual' | 'anio_actual' | 'historico' | 'rango';
type FuelActiveTab = 'bitacora' | 'grafico';

export const FuelView: React.FC = () => {
  const { showSuccess, showError } = useToast();
  const [records, setRecords] = useState<FuelRecord[]>([]);
  const [summary, setSummary] = useState<FuelSummary | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [isRefreshing, setIsRefreshing] = useState<boolean>(false);

  // Modal State
  const [isModalOpen, setIsModalOpen] = useState<boolean>(false);
  const [editingRecord, setEditingRecord] = useState<FuelRecord | null>(null);
  const [presetVehicle, setPresetVehicle] = useState<string>('');

  // Filters State
  const [filterVehicle, setFilterVehicle] = useState<string>('TODOS');
  const [searchTerm, setSearchTerm] = useState<string>('');
  const [activeTab, setActiveTab] = useState<FuelActiveTab>('bitacora');
  const [hoveredChartIdx, setHoveredChartIdx] = useState<number | null>(null);
  const [showRitmoLine, setShowRitmoLine] = useState<boolean>(true);
  const [showRendimientoLine, setShowRendimientoLine] = useState<boolean>(true);
  const [showAvgLines, setShowAvgLines] = useState<boolean>(true);

  const bitacoraPanelRef = useRef<HTMLDivElement | null>(null);
  const graficoPanelRef = useRef<HTMLDivElement | null>(null);
  const tabBitacoraRef = useRef<HTMLButtonElement | null>(null);
  const tabGraficoRef = useRef<HTMLButtonElement | null>(null);

  useEffect(() => {
    const bitacoraEl = bitacoraPanelRef.current;
    const graficoEl = graficoPanelRef.current;
    const onMatchBitacora = () => setActiveTab('bitacora');
    const onMatchGrafico = () => setActiveTab('grafico');
    bitacoraEl?.addEventListener('beforematch', onMatchBitacora);
    graficoEl?.addEventListener('beforematch', onMatchGrafico);
    return () => {
      bitacoraEl?.removeEventListener('beforematch', onMatchBitacora);
      graficoEl?.removeEventListener('beforematch', onMatchGrafico);
    };
  }, []);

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

  const [dateRangeMode, setDateRangeMode] = useState<DateRangeMode>('historico');
  const [customStartDate, setCustomStartDate] = useState<string>(startOfYearStr);
  const [customEndDate, setCustomEndDate] = useState<string>(todayStr);

  const { effectiveStartDate, effectiveEndDate } = useMemo(() => {
    if (dateRangeMode === 'mes_actual') {
      return { effectiveStartDate: startOfMonthStr, effectiveEndDate: endOfMonthStr };
    }
    if (dateRangeMode === 'anio_actual') {
      return { effectiveStartDate: startOfYearStr, effectiveEndDate: endOfYearStr };
    }
    if (dateRangeMode === 'rango') {
      return { effectiveStartDate: customStartDate, effectiveEndDate: customEndDate };
    }
    return { effectiveStartDate: '', effectiveEndDate: '' };
  }, [dateRangeMode, customStartDate, customEndDate, startOfMonthStr, endOfMonthStr, startOfYearStr, endOfYearStr]);

  const fetchData = async (quiet = false) => {
    if (!quiet) setIsLoading(true);
    setIsRefreshing(true);
    try {
      const [resList, resSummary] = await Promise.all([
        api.fuel.getAll(),
        api.fuel.getSummary(),
      ]);
      setRecords(resList.data || []);
      setSummary(resSummary.data || null);
    } catch (err: any) {
      showError(err.message || 'Error al cargar los registros de combustible');
    } finally {
      setIsLoading(false);
      setIsRefreshing(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  const handleOpenNew = (vehiculo = '') => {
    setEditingRecord(null);
    setPresetVehicle(vehiculo);
    setIsModalOpen(true);
  };

  const handleEdit = (rec: FuelRecord) => {
    setEditingRecord(rec);
    setPresetVehicle(rec.vehiculo);
    setIsModalOpen(true);
  };

  const handleDelete = async (rec: FuelRecord) => {
    const confirmDelete = window.confirm(
      `¿Estás seguro de eliminar el registro de ${formatThousands(rec.kilometraje)} km (${rec.litros.toFixed(2).replace('.', ',')} L) del vehículo ${rec.vehiculo} (${formatDateDDMMYYYY(rec.fecha)})?`
    );
    if (!confirmDelete) return;

    try {
      await api.fuel.delete(rec.id);
      showSuccess('Registro de combustible eliminado con éxito');
      await fetchData(true);
    } catch (err: any) {
      showError(err.message || 'Error al eliminar el registro de combustible');
    }
  };

  const handleSave = async (data: Partial<FuelRecord>) => {
    if (data.id) {
      await api.fuel.update(data.id, data);
      showSuccess('Registro de combustible actualizado correctamente');
    } else {
      await api.fuel.create(data);
      showSuccess('Carga de combustible registrada con éxito en BigQuery');
    }
    await fetchData(true);
  };

  const knownVehicles = useMemo(() => {
    return summary?.vehicles || [];
  }, [summary]);

  const lastOdometers = useMemo(() => {
    const map: Record<string, number> = {};
    if (summary?.byVehicle) {
      Object.values(summary.byVehicle).forEach(v => {
        if (v.lastKilometraje > 0) {
          map[v.vehiculo] = v.lastKilometraje;
        }
      });
    }
    return map;
  }, [summary]);

  const filteredRecords = useMemo(() => {
    return records.filter(r => {
      if (filterVehicle !== 'TODOS' && r.vehiculo !== filterVehicle) return false;
      const itemFecha = (r.fecha || '').trim().split('T')[0];
      if (effectiveStartDate && itemFecha < effectiveStartDate) return false;
      if (effectiveEndDate && itemFecha > effectiveEndDate) return false;
      if (searchTerm) {
        const q = searchTerm.toLowerCase();
        const matchVeh = r.vehiculo?.toLowerCase().includes(q);
        const matchKm = String(r.kilometraje).includes(q);
        const matchLit = String(r.litros).includes(q);
        const matchFecha = formatDateDDMMYYYY(r.fecha).toLowerCase().includes(q);
        if (!matchVeh && !matchKm && !matchLit && !matchFecha) return false;
      }
      return true;
    });
  }, [records, filterVehicle, effectiveStartDate, effectiveEndDate, searchTerm]);

  // Métricas dinámicas basadas en los registros filtrados
  const filteredMetrics = useMemo(() => {
    let totalLitros = 0;
    let totalDeltaKm = 0;
    let totalDeltaDays = 0;
    let totalDeltaKmWithLiters = 0;
    let litrosConDelta = 0;
    let maxKm = 0;

    filteredRecords.forEach(r => {
      totalLitros += r.litros;
      if (r.kilometraje > maxKm) maxKm = r.kilometraje;

      // Acumular kilómetros recorridos y días siempre que haya deltaKm > 0 (incluso si litros == 0)
      if (r.deltaKm && r.deltaKm > 0) {
        totalDeltaKm += r.deltaKm;
        if (r.deltaDays && r.deltaDays > 0) {
          totalDeltaDays += r.deltaDays;
        }
        // Rendimiento km/L requiere además que se hayan registrado litros > 0
        if (r.litros > 0) {
          totalDeltaKmWithLiters += r.deltaKm;
          litrosConDelta += r.litros;
        }
      }
    });

    const avgKmPerDay =
      totalDeltaKm > 0 && totalDeltaDays > 0 ? totalDeltaKm / totalDeltaDays : null;
    const projectedMonthlyKm = avgKmPerDay ? Math.round(avgKmPerDay * 30) : null;
    const projectedYearlyKm = avgKmPerDay ? Math.round(avgKmPerDay * 365) : null;
    const avgKml =
      totalDeltaKmWithLiters > 0 && litrosConDelta > 0
        ? totalDeltaKmWithLiters / litrosConDelta
        : null;

    return {
      count: filteredRecords.length,
      totalLitros,
      totalDeltaKm,
      totalDeltaDays,
      avgKmPerDay,
      projectedMonthlyKm,
      projectedYearlyKm,
      avgKml,
      maxKm,
    };
  }, [filteredRecords]);

  // Datos cronológicos para el gráfico de dos líneas (Ritmo Tramo km/día y Rendimiento km/L)
  const chartSeriesData = useMemo(() => {
    const valid = filteredRecords.filter(
      r => r.deltaKm && r.deltaKm > 0 && ((r.kmPorDia && r.kmPorDia > 0) || (r.rendimientoKmL && r.rendimientoKmL > 0))
    );
    return [...valid].sort((a, b) => {
      const cmpF = a.fecha.localeCompare(b.fecha);
      if (cmpF !== 0) return cmpF;
      const cmpH = (a.hora || '').localeCompare(b.hora || '');
      if (cmpH !== 0) return cmpH;
      return a.kilometraje - b.kilometraje;
    });
  }, [filteredRecords]);

  // Estadísticas y escalas independientes para ambas líneas (Eje izquierdo: Ritmo km/día, Eje derecho: Rendimiento km/L)
  const chartStatsAndGeometry = useMemo(() => {
    const svgWidth = 860;
    const svgHeight = 290;
    const padLeft = 68;
    const padRight = 68;
    const padTop = 26;
    const padBottom = 42;
    const plotW = svgWidth - padLeft - padRight;
    const plotH = svgHeight - padTop - padBottom;

    const ritmoVals = chartSeriesData
      .map(r => r.kmPorDia)
      .filter((v): v is number => typeof v === 'number' && v > 0);
    const rendVals = chartSeriesData
      .map(r => r.rendimientoKmL)
      .filter((v): v is number => typeof v === 'number' && v > 0);

    const minRitmo = ritmoVals.length > 0 ? Math.min(...ritmoVals) : 0;
    const maxRitmo = ritmoVals.length > 0 ? Math.max(...ritmoVals) : 40;
    const minRend = rendVals.length > 0 ? Math.min(...rendVals) : 0;
    const maxRend = rendVals.length > 0 ? Math.max(...rendVals) : 15;

    let yRitmoMin = Math.max(0, Math.floor((minRitmo - (maxRitmo - minRitmo || 10) * 0.15) * 10) / 10);
    let yRitmoMax = Math.ceil((maxRitmo + (maxRitmo - minRitmo || 10) * 0.15) * 10) / 10;
    if (yRitmoMax <= yRitmoMin) {
      yRitmoMin = Math.max(0, minRitmo * 0.8);
      yRitmoMax = maxRitmo > 0 ? maxRitmo * 1.2 : 40;
    }
    const yRitmoRange = yRitmoMax - yRitmoMin || 1;

    let yRendMin = Math.max(0, Math.floor((minRend - (maxRend - minRend || 4) * 0.15) * 10) / 10);
    let yRendMax = Math.ceil((maxRend + (maxRend - minRend || 4) * 0.15) * 10) / 10;
    if (yRendMax <= yRendMin) {
      yRendMin = Math.max(0, minRend * 0.8);
      yRendMax = maxRend > 0 ? maxRend * 1.2 : 15;
    }
    const yRendRange = yRendMax - yRendMin || 1;

    const ticks = [1.0, 0.75, 0.5, 0.25, 0.0].map(pct => ({
      pct,
      y: padTop + (1 - pct) * plotH,
      ritmoVal: yRitmoMin + yRitmoRange * pct,
      rendVal: yRendMin + yRendRange * pct,
    }));

    const points = chartSeriesData.map((rec, idx) => {
      const x =
        chartSeriesData.length > 1
          ? padLeft + (idx / (chartSeriesData.length - 1)) * plotW
          : padLeft + plotW / 2;

      const yRitmo =
        rec.kmPorDia && rec.kmPorDia > 0
          ? padTop + (1 - (rec.kmPorDia - yRitmoMin) / yRitmoRange) * plotH
          : null;

      const yRend =
        rec.rendimientoKmL && rec.rendimientoKmL > 0
          ? padTop + (1 - (rec.rendimientoKmL - yRendMin) / yRendRange) * plotH
          : null;

      return {
        rec,
        idx,
        x,
        yRitmo,
        yRend,
      };
    });

    const ritmoPts = points.filter((p): p is typeof p & { yRitmo: number } => p.yRitmo !== null);
    const rendPts = points.filter((p): p is typeof p & { yRend: number } => p.yRend !== null);

    const ritmoPathD =
      ritmoPts.length > 1
        ? `M ${ritmoPts[0].x},${ritmoPts[0].yRitmo} ` +
          ritmoPts.slice(1).map(p => `L ${p.x},${p.yRitmo}`).join(' ')
        : '';

    const ritmoAreaD =
      ritmoPts.length > 1
        ? `${ritmoPathD} L ${ritmoPts[ritmoPts.length - 1].x},${padTop + plotH} L ${ritmoPts[0].x},${padTop + plotH} Z`
        : '';

    const rendPathD =
      rendPts.length > 1
        ? `M ${rendPts[0].x},${rendPts[0].yRend} ` +
          rendPts.slice(1).map(p => `L ${p.x},${p.yRend}`).join(' ')
        : '';

    const rendAreaD =
      rendPts.length > 1
        ? `${rendPathD} L ${rendPts[rendPts.length - 1].x},${padTop + plotH} L ${rendPts[0].x},${padTop + plotH} Z`
        : '';

    const avgRitmoY =
      filteredMetrics.avgKmPerDay &&
      filteredMetrics.avgKmPerDay >= yRitmoMin &&
      filteredMetrics.avgKmPerDay <= yRitmoMax
        ? padTop + (1 - (filteredMetrics.avgKmPerDay - yRitmoMin) / yRitmoRange) * plotH
        : null;

    const avgRendY =
      filteredMetrics.avgKml &&
      filteredMetrics.avgKml >= yRendMin &&
      filteredMetrics.avgKml <= yRendMax
        ? padTop + (1 - (filteredMetrics.avgKml - yRendMin) / yRendRange) * plotH
        : null;

    let xMilestones = points;
    if (points.length > 6) {
      const count = 6;
      const step = (points.length - 1) / (count - 1);
      xMilestones = [];
      for (let i = 0; i < count; i++) {
        const mIdx = Math.min(points.length - 1, Math.round(i * step));
        xMilestones.push(points[mIdx]);
      }
    }

    return {
      svgWidth,
      svgHeight,
      padLeft,
      padRight,
      padTop,
      padBottom,
      plotW,
      plotH,
      minRitmo: ritmoVals.length > 0 ? minRitmo : null,
      maxRitmo: ritmoVals.length > 0 ? maxRitmo : null,
      minRend: rendVals.length > 0 ? minRend : null,
      maxRend: rendVals.length > 0 ? maxRend : null,
      ticks,
      points,
      ritmoPts,
      rendPts,
      ritmoPathD,
      ritmoAreaD,
      rendPathD,
      rendAreaD,
      avgRitmoY,
      avgRendY,
      xMilestones,
    };
  }, [chartSeriesData, filteredMetrics.avgKmPerDay, filteredMetrics.avgKml]);

  const handleChartPointerMove = (
    e: React.MouseEvent<SVGSVGElement> | React.TouchEvent<SVGSVGElement>
  ) => {
    if (chartStatsAndGeometry.points.length === 0) return;
    const svgElem = e.currentTarget;
    const rect = svgElem.getBoundingClientRect();
    const clientX = 'touches' in e ? e.touches[0].clientX : e.clientX;
    const mouseX = clientX - rect.left;
    const svgX = (mouseX / rect.width) * chartStatsAndGeometry.svgWidth;

    let closestIdx = 0;
    let closestDist = Infinity;
    for (let i = 0; i < chartStatsAndGeometry.points.length; i++) {
      const dist = Math.abs(chartStatsAndGeometry.points[i].x - svgX);
      if (dist < closestDist) {
        closestDist = dist;
        closestIdx = i;
      }
    }
    setHoveredChartIdx(closestIdx);
  };

  const activeChartPoint =
    hoveredChartIdx !== null && chartStatsAndGeometry.points[hoveredChartIdx]
      ? chartStatsAndGeometry.points[hoveredChartIdx]
      : null;

  const handleSelectTab = (nextTab: FuelActiveTab, focusEl?: HTMLButtonElement | null) => {
    setActiveTab(nextTab);
    const btn = focusEl || (nextTab === 'bitacora' ? tabBitacoraRef.current : tabGraficoRef.current);
    btn?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  };

  const handleTabKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (e.key === 'ArrowRight' || e.key === 'ArrowLeft' || e.key === 'Home' || e.key === 'End') {
      e.preventDefault();
      const nextTab: FuelActiveTab =
        e.key === 'Home'
          ? 'bitacora'
          : e.key === 'End'
          ? 'grafico'
          : activeTab === 'bitacora'
          ? 'grafico'
          : 'bitacora';
      const targetBtn = nextTab === 'bitacora' ? tabBitacoraRef.current : tabGraficoRef.current;
      targetBtn?.focus();
      handleSelectTab(nextTab, targetBtn);
    }
  };

  return (
    <div className="space-y-6 pb-24 md:pb-12 animate-in fade-in duration-300">
      {/* Top Header Row */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white dark:bg-slate-900 p-4 sm:p-5 rounded-3xl border border-slate-200 dark:border-slate-800 shadow-sm">
        <div>
          <div className="flex items-center gap-2">
            <span className="w-2.5 h-2.5 rounded-full bg-orange-500 animate-pulse" />
            <h1 className="text-xl sm:text-2xl font-black text-slate-900 dark:text-white tracking-tight">
              Control de Combustible y Odómetro
            </h1>
          </div>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            Bitácora de cargas de combustible, lectura de kilometraje, ritmo diario y proyecciones de recorrido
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
            <RefreshCw className={`w-3.5 h-3.5 ${isRefreshing ? 'animate-spin text-orange-500' : ''}`} />
            <span className="hidden sm:inline">Actualizar</span>
          </button>

          <button
            type="button"
            onClick={() => handleOpenNew(filterVehicle !== 'TODOS' ? filterVehicle : '')}
            className="px-4 py-2.5 bg-gradient-to-r from-orange-500 via-amber-500 to-yellow-500 hover:from-orange-600 hover:to-amber-600 text-white text-xs font-bold rounded-xl shadow-md shadow-orange-500/25 transition-all flex items-center gap-1.5 focus:outline-none group active:scale-95"
          >
            <Plus className="w-4 h-4 text-amber-100 group-hover:rotate-90 transition-transform" />
            <span>Registrar Carga</span>
          </button>
        </div>
      </div>

      {/* Primary KPI Strip (4 tarjetas operativas) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* KPI 1: Total Litros Cargados */}
        <div className="bg-gradient-to-br from-white via-slate-50 to-orange-50/40 dark:from-slate-900 dark:via-slate-900 dark:to-orange-950/30 p-5 rounded-3xl border border-orange-200/80 dark:border-orange-900/40 shadow-sm">
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-bold uppercase tracking-wider text-orange-700 dark:text-orange-400">
              Total Combustible Cargado
            </span>
            <div className="w-8 h-8 rounded-xl bg-orange-500/10 text-orange-600 dark:text-orange-400 flex items-center justify-center">
              <Fuel className="w-4 h-4" />
            </div>
          </div>
          <p className="text-2xl sm:text-3xl font-black text-slate-900 dark:text-white font-mono tabular-nums tracking-tight">
            {filteredMetrics.totalLitros.toFixed(2).replace('.', ',')}{' '}
            <span className="text-base font-bold text-slate-400">L</span>
          </p>
          <div className="mt-2 text-[11px] text-slate-500 dark:text-slate-400 flex items-center gap-1">
            <Sparkles className="w-3.5 h-3.5 text-amber-500" />
            <span>{filteredMetrics.count} cargas en la selección</span>
          </div>
        </div>

        {/* KPI 2: Rendimiento Promedio */}
        <div className="bg-white dark:bg-slate-900 p-5 rounded-3xl border border-slate-200 dark:border-slate-800 shadow-sm">
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-bold uppercase tracking-wider text-emerald-700 dark:text-emerald-400">
              Rendimiento Promedio
            </span>
            <div className="w-8 h-8 rounded-xl bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 flex items-center justify-center">
              <TrendingUp className="w-4 h-4" />
            </div>
          </div>
          <p className="text-2xl sm:text-3xl font-black text-slate-900 dark:text-white font-mono tabular-nums">
            {filteredMetrics.avgKml
              ? `${filteredMetrics.avgKml.toFixed(2).replace('.', ',')} `
              : '— '}
            {filteredMetrics.avgKml && (
              <span className="text-sm font-bold text-emerald-600 dark:text-emerald-400">km/L</span>
            )}
          </p>
          <div className="mt-2 text-[11px] text-slate-400">
            Calculado en cargas con litros registrados
          </div>
        </div>

        {/* KPI 3: Distancia Recorrida */}
        <div className="bg-white dark:bg-slate-900 p-5 rounded-3xl border border-slate-200 dark:border-slate-800 shadow-sm">
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-bold uppercase tracking-wider text-indigo-700 dark:text-indigo-400">
              Distancia Recorrida (Δ Km)
            </span>
            <div className="w-8 h-8 rounded-xl bg-indigo-500/10 text-indigo-600 dark:text-indigo-400 flex items-center justify-center">
              <Route className="w-4 h-4" />
            </div>
          </div>
          <p className="text-2xl sm:text-3xl font-black text-slate-900 dark:text-white font-mono tabular-nums">
            {formatThousands(filteredMetrics.totalDeltaKm)}{' '}
            <span className="text-sm font-bold text-slate-400">km</span>
          </p>
          <div className="mt-2 text-[11px] text-slate-400">
            {filteredMetrics.totalDeltaDays > 0
              ? `Recorridos en ${formatThousands(filteredMetrics.totalDeltaDays)} días medidos`
              : 'Suma de kilómetros entre lecturas'}
          </div>
        </div>

        {/* KPI 4: Mayor Odómetro / Vehículos */}
        <div className="bg-white dark:bg-slate-900 p-5 rounded-3xl border border-slate-200 dark:border-slate-800 shadow-sm">
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-400">
              Último Odómetro Máx.
            </span>
            <div className="w-8 h-8 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 flex items-center justify-center">
              <Gauge className="w-4 h-4" />
            </div>
          </div>
          <p className="text-2xl sm:text-3xl font-black text-slate-900 dark:text-white font-mono tabular-nums">
            {filteredMetrics.maxKm > 0 ? formatThousands(filteredMetrics.maxKm) : '0'}{' '}
            <span className="text-sm font-bold text-slate-400">km</span>
          </p>
          <div className="mt-2 text-[11px] text-slate-400 flex items-center justify-between">
            <span>{knownVehicles.length} vehículo(s) registrado(s)</span>
            <button
              type="button"
              onClick={() => handleOpenNew(filterVehicle !== 'TODOS' ? filterVehicle : '')}
              className="text-orange-600 dark:text-orange-400 font-bold hover:underline"
            >
              + Nueva carga
            </button>
          </div>
        </div>
      </div>

      {/* Nuevo KPI Strip: Ritmo Diario y Proyecciones (Día, Mes y Año) */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {/* Promedio Kilómetros por Día */}
        <div className="bg-gradient-to-br from-white via-slate-50 to-cyan-50/40 dark:from-slate-900 dark:via-slate-900 dark:to-cyan-950/25 p-5 rounded-3xl border border-cyan-200/80 dark:border-cyan-900/40 shadow-sm">
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-bold uppercase tracking-wider text-cyan-700 dark:text-cyan-400">
              Promedio Recorrido por Día
            </span>
            <div className="w-8 h-8 rounded-xl bg-cyan-500/10 text-cyan-600 dark:text-cyan-400 flex items-center justify-center">
              <Activity className="w-4 h-4" />
            </div>
          </div>
          <p className="text-2xl sm:text-3xl font-black text-slate-900 dark:text-white font-mono tabular-nums tracking-tight">
            {filteredMetrics.avgKmPerDay !== null
              ? `${filteredMetrics.avgKmPerDay.toFixed(1).replace('.', ',')} `
              : '— '}
            {filteredMetrics.avgKmPerDay !== null && (
              <span className="text-sm font-bold text-cyan-600 dark:text-cyan-400">km / día</span>
            )}
          </p>
          <div className="mt-2 text-[11px] text-slate-500 dark:text-slate-400">
            {filteredMetrics.totalDeltaDays > 0
              ? `Base: ${formatThousands(filteredMetrics.totalDeltaKm)} km / ${formatThousands(filteredMetrics.totalDeltaDays)} días`
              : 'Requiere al menos 2 lecturas de odómetro'}
          </div>
        </div>

        {/* Proyección Mensual (30 días) */}
        <div className="bg-gradient-to-br from-white via-slate-50 to-violet-50/40 dark:from-slate-900 dark:via-slate-900 dark:to-violet-950/25 p-5 rounded-3xl border border-violet-200/80 dark:border-violet-900/40 shadow-sm">
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-bold uppercase tracking-wider text-violet-700 dark:text-violet-400">
              Proyección Mensual (30 días)
            </span>
            <div className="w-8 h-8 rounded-xl bg-violet-500/10 text-violet-600 dark:text-violet-400 flex items-center justify-center">
              <Calendar className="w-4 h-4" />
            </div>
          </div>
          <p className="text-2xl sm:text-3xl font-black text-slate-900 dark:text-white font-mono tabular-nums tracking-tight">
            {filteredMetrics.projectedMonthlyKm !== null
              ? `${formatThousands(filteredMetrics.projectedMonthlyKm)} `
              : '— '}
            {filteredMetrics.projectedMonthlyKm !== null && (
              <span className="text-sm font-bold text-violet-600 dark:text-violet-400">km / mes</span>
            )}
          </p>
          <div className="mt-2 text-[11px] text-slate-500 dark:text-slate-400">
            Estimación de recorrido mensual al ritmo actual
          </div>
        </div>

        {/* Proyección Anual (365 días) */}
        <div className="bg-gradient-to-br from-white via-slate-50 to-amber-50/40 dark:from-slate-900 dark:via-slate-900 dark:to-amber-950/25 p-5 rounded-3xl border border-amber-200/80 dark:border-amber-900/40 shadow-sm">
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-bold uppercase tracking-wider text-amber-700 dark:text-amber-400">
              Proyección Anual (365 días)
            </span>
            <div className="w-8 h-8 rounded-xl bg-amber-500/10 text-amber-600 dark:text-amber-400 flex items-center justify-center">
              <CalendarRange className="w-4 h-4" />
            </div>
          </div>
          <p className="text-2xl sm:text-3xl font-black text-slate-900 dark:text-white font-mono tabular-nums tracking-tight">
            {filteredMetrics.projectedYearlyKm !== null
              ? `${formatThousands(filteredMetrics.projectedYearlyKm)} `
              : '— '}
            {filteredMetrics.projectedYearlyKm !== null && (
              <span className="text-sm font-bold text-amber-600 dark:text-amber-400">km / año</span>
            )}
          </p>
          <div className="mt-2 text-[11px] text-slate-500 dark:text-slate-400">
            Kilometraje proyectado a 12 meses según uso diario
          </div>
        </div>
      </div>

      {/* Tarjetas rápidas por vehículo si existen vehículos registrados */}
      {knownVehicles.length > 0 && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
          {knownVehicles.map(veh => {
            const vInfo = summary?.byVehicle?.[veh];
            if (!vInfo) return null;
            const isSelected = filterVehicle === veh;
            return (
              <div
                key={veh}
                onClick={() => setFilterVehicle(isSelected ? 'TODOS' : veh)}
                className={`p-4 rounded-2xl border transition-all cursor-pointer flex items-center justify-between gap-3 ${
                  isSelected
                    ? 'bg-orange-50/80 dark:bg-orange-950/40 border-orange-400 dark:border-orange-600 shadow-xs ring-2 ring-orange-500/20'
                    : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 hover:border-orange-300 dark:hover:border-orange-700'
                }`}
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-10 h-10 rounded-xl bg-slate-900 dark:bg-slate-800 text-white font-mono font-black text-xs flex items-center justify-center shrink-0 border-2 border-slate-700">
                    <Car className="w-4 h-4 text-orange-400" />
                  </div>
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="px-2 py-0.5 rounded-md bg-slate-900 dark:bg-slate-800 text-white font-mono font-black text-xs tracking-wider border border-slate-700">
                        {veh}
                      </span>
                      <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                        {vInfo.totalCargas} carga{vInfo.totalCargas === 1 ? '' : 's'}
                      </span>
                    </div>
                    <p className="text-xs text-slate-600 dark:text-slate-300 mt-1 font-mono">
                      Odómetro: <strong className="font-bold">{formatThousands(vInfo.lastKilometraje)} km</strong>
                      {' · '}
                      <span>{vInfo.totalLitros.toFixed(1).replace('.', ',')} L</span>
                    </p>
                    {vInfo.avgKmPerDay !== null && (
                      <p className="text-[11px] text-cyan-600 dark:text-cyan-400 font-mono font-semibold mt-0.5">
                        {vInfo.avgKmPerDay.toFixed(1).replace('.', ',')} km/día · ~{formatThousands(vInfo.projectedMonthlyKm || 0)} km/mes · ~{formatThousands(vInfo.projectedYearlyKm || 0)} km/año
                      </p>
                    )}
                  </div>
                </div>

                <button
                  type="button"
                  onClick={e => {
                    e.stopPropagation();
                    handleOpenNew(veh);
                  }}
                  className="px-2.5 py-1.5 rounded-xl bg-orange-500/10 hover:bg-orange-500/20 text-orange-600 dark:text-orange-400 border border-orange-500/20 text-xs font-bold shrink-0 transition-colors"
                >
                  + Cargar
                </button>
              </div>
            );
          })}
        </div>
      )}

      {/* Listado e Historial de Cargas + Tab de Gráfico */}
      <section className="bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-slate-800 shadow-sm overflow-hidden">
        {/* Barra de Pestañas (Bitácora de Cargas vs Gráfico Ritmo y Rendimiento) */}
        <div
          role="tablist"
          aria-label="Vistas de control de combustible"
          onKeyDown={handleTabKeyDown}
          {...({ focusgroup: 'tablist nomemory' } as any)}
          className="flex overflow-x-auto border-b border-slate-200 dark:border-slate-800 px-4 sm:px-5 bg-slate-50/50 dark:bg-slate-900/60"
        >
          <button
            ref={tabBitacoraRef}
            id="fuel-tab-bitacora"
            type="button"
            role="tab"
            aria-selected={activeTab === 'bitacora'}
            tabIndex={activeTab === 'bitacora' ? 0 : -1}
            {...(activeTab === 'bitacora' ? ({ focusgroupstart: '' } as any) : {})}
            onClick={e => handleSelectTab('bitacora', e.currentTarget)}
            className="relative flex-none inline-flex items-center gap-2 px-4 py-3.5 text-xs font-bold tracking-wide text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200 aria-selected:text-orange-600 dark:aria-selected:text-orange-400 aria-selected:after:content-[''] aria-selected:after:absolute aria-selected:after:inset-x-0 aria-selected:after:bottom-0 aria-selected:after:border-b-[3px] aria-selected:after:border-current transition-colors focus:outline-none"
          >
            <Table2 className="w-4 h-4 shrink-0" />
            <span>Bitácora de Cargas ({filteredRecords.length})</span>
          </button>

          <button
            ref={tabGraficoRef}
            id="fuel-tab-grafico"
            type="button"
            role="tab"
            aria-selected={activeTab === 'grafico'}
            tabIndex={activeTab === 'grafico' ? 0 : -1}
            {...(activeTab === 'grafico' ? ({ focusgroupstart: '' } as any) : {})}
            onClick={e => handleSelectTab('grafico', e.currentTarget)}
            className="relative flex-none inline-flex items-center gap-2 px-4 py-3.5 text-xs font-bold tracking-wide text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200 aria-selected:text-orange-600 dark:aria-selected:text-orange-400 aria-selected:after:content-[''] aria-selected:after:absolute aria-selected:after:inset-x-0 aria-selected:after:bottom-0 aria-selected:after:border-b-[3px] aria-selected:after:border-current transition-colors focus:outline-none"
          >
            <LineChart className="w-4 h-4 shrink-0" />
            <span>Gráfico Ritmo Tramo y Rendimiento ({chartSeriesData.length})</span>
          </button>
        </div>

        {/* Barra de Filtros (Compartida para Bitácora y Gráfico) */}
        <div className="p-4 sm:p-5 border-b border-slate-100 dark:border-slate-800 flex flex-col lg:flex-row lg:items-center justify-between gap-3.5">
          <div className="flex flex-wrap items-center gap-2">
            {/* Filtro por Vehículo */}
            <div className="inline-flex flex-wrap p-1 bg-slate-100 dark:bg-slate-800 rounded-xl text-xs font-semibold gap-1">
              <button
                type="button"
                onClick={() => setFilterVehicle('TODOS')}
                className={`px-3 py-1.5 rounded-lg transition-all ${
                  filterVehicle === 'TODOS'
                    ? 'bg-white dark:bg-slate-700 text-orange-600 dark:text-orange-400 shadow-xs font-bold'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                }`}
              >
                Todos ({records.length})
              </button>
              {knownVehicles.map(veh => (
                <button
                  key={veh}
                  type="button"
                  onClick={() => setFilterVehicle(veh)}
                  className={`px-3 py-1.5 rounded-lg font-mono transition-all ${
                    filterVehicle === veh
                      ? 'bg-white dark:bg-slate-700 text-orange-600 dark:text-orange-400 shadow-xs font-bold'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                  }`}
                >
                  {veh}
                </button>
              ))}
            </div>

            {/* Selector de Período */}
            <div className="inline-flex p-1 bg-slate-100 dark:bg-slate-800 rounded-xl text-xs font-semibold">
              {(
                [
                  { id: 'mes_actual', label: 'Mes actual' },
                  { id: 'anio_actual', label: 'Año actual' },
                  { id: 'historico', label: 'Histórico' },
                  { id: 'rango', label: 'Rango' },
                ] as { id: DateRangeMode; label: string }[]
              ).map(tab => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setDateRangeMode(tab.id)}
                  className={`px-2.5 py-1.5 rounded-lg transition-all ${
                    dateRangeMode === tab.id
                      ? 'bg-white dark:bg-slate-700 text-orange-600 dark:text-orange-400 shadow-xs font-bold'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>

          {/* Buscador */}
          <div className="relative w-full lg:w-64">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchTerm}
              onChange={e => setSearchTerm(e.target.value)}
              placeholder="Buscar patente, km, fecha..."
              className="w-full pl-9 pr-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs text-slate-800 dark:text-slate-200 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-orange-500"
            />
          </div>
        </div>

        {/* Rango de fechas personalizado */}
        {dateRangeMode === 'rango' && (
          <div className="px-5 py-3 bg-slate-50 dark:bg-slate-800/50 border-b border-slate-100 dark:border-slate-800 flex flex-wrap items-center gap-3 text-xs">
            <Filter className="w-3.5 h-3.5 text-orange-500" />
            <div className="flex items-center gap-1.5">
              <span className="font-bold text-slate-600 dark:text-slate-300">Desde:</span>
              <input
                type="date"
                value={customStartDate}
                onChange={e => setCustomStartDate(e.target.value)}
                className="px-2.5 py-1 bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-lg text-xs font-mono"
              />
            </div>
            <div className="flex items-center gap-1.5">
              <span className="font-bold text-slate-600 dark:text-slate-300">Hasta:</span>
              <input
                type="date"
                value={customEndDate}
                onChange={e => setCustomEndDate(e.target.value)}
                className="px-2.5 py-1 bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-lg text-xs font-mono"
              />
            </div>
          </div>
        )}

        {/* Panel 1: Bitácora de Cargas */}
        <div
          ref={bitacoraPanelRef}
          role="tabpanel"
          aria-labelledby="fuel-tab-bitacora"
          tabIndex={activeTab === 'bitacora' ? 0 : undefined}
          {...(activeTab !== 'bitacora' ? ({ hidden: 'until-found' } as any) : {})}
        >
          <div>
            {isLoading ? (
              <div className="p-12 text-center text-slate-400 text-xs font-semibold">
                Cargando bitácora de combustible desde BigQuery...
              </div>
            ) : filteredRecords.length === 0 ? (
              <div className="p-12 text-center space-y-3">
                <div className="w-12 h-12 rounded-2xl bg-orange-500/10 text-orange-500 flex items-center justify-center mx-auto">
                  <Fuel className="w-6 h-6" />
                </div>
                <div className="space-y-1">
                  <p className="text-sm font-bold text-slate-800 dark:text-slate-200">
                    No hay registros de combustible para mostrar
                  </p>
                  <p className="text-xs text-slate-400">
                    Registra tu primera carga indicando vehículo, kilometraje y litros cargados.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => handleOpenNew(filterVehicle !== 'TODOS' ? filterVehicle : '')}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-orange-500 hover:bg-orange-600 text-white text-xs font-bold shadow-sm transition-colors"
                >
                  <Plus className="w-4 h-4" />
                  <span>Registrar Primera Carga</span>
                </button>
              </div>
            ) : (
              <>
                {/* Tabla Desktop */}
                <div className="hidden md:block overflow-x-auto">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="border-b border-slate-100 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-800/40 text-[11px] font-extrabold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                        <th className="py-3.5 px-5">Fecha y Hora</th>
                        <th className="py-3.5 px-4">Vehículo / Patente</th>
                        <th className="py-3.5 px-4 text-right">Kilometraje</th>
                        <th className="py-3.5 px-4 text-right">Recorrido (Δ)</th>
                        <th className="py-3.5 px-4 text-right">Ritmo Tramo</th>
                        <th className="py-3.5 px-4 text-right">Litros</th>
                        <th className="py-3.5 px-4 text-right">Rendimiento</th>
                        <th className="py-3.5 px-5 text-right">Acciones</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-slate-800/70 text-xs">
                      {filteredRecords.map(rec => (
                        <tr
                          key={rec.id}
                          className="hover:bg-slate-50/80 dark:hover:bg-slate-800/40 transition-colors"
                        >
                          <td className="py-3.5 px-5 whitespace-nowrap">
                            <div className="flex items-center gap-2">
                              <Calendar className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                              <span className="font-bold text-slate-800 dark:text-slate-200 font-mono">
                                {formatDateDDMMYYYY(rec.fecha)}
                              </span>
                              <span className="text-[11px] text-slate-400 font-mono flex items-center gap-0.5">
                                <Clock className="w-3 h-3" />
                                {(rec.hora || '00:00').slice(0, 5)}
                              </span>
                            </div>
                          </td>

                          <td className="py-3.5 px-4 whitespace-nowrap">
                            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-slate-900 dark:bg-slate-800 text-white font-mono font-black text-xs tracking-wider border border-slate-700">
                              <Car className="w-3.5 h-3.5 text-orange-400" />
                              {rec.vehiculo}
                            </span>
                          </td>

                          <td className="py-3.5 px-4 text-right whitespace-nowrap font-mono font-bold text-slate-900 dark:text-white">
                            {formatThousands(rec.kilometraje)} <span className="text-slate-400 font-normal">km</span>
                          </td>

                          <td className="py-3.5 px-4 text-right whitespace-nowrap font-mono">
                            {rec.deltaKm && rec.deltaKm > 0 ? (
                              <div>
                                <span className="text-indigo-600 dark:text-indigo-400 font-bold">
                                  +{formatThousands(rec.deltaKm)} km
                                </span>
                                {rec.deltaDays && (
                                  <span className="block text-[10px] text-slate-400">
                                    en {rec.deltaDays} día{rec.deltaDays === 1 ? '' : 's'}
                                  </span>
                                )}
                              </div>
                            ) : (
                              <span className="text-slate-300 dark:text-slate-600">—</span>
                            )}
                          </td>

                          <td className="py-3.5 px-4 text-right whitespace-nowrap font-mono">
                            {rec.kmPorDia ? (
                              <span className="inline-flex items-center px-2 py-0.5 rounded-full bg-cyan-500/10 text-cyan-700 dark:text-cyan-300 border border-cyan-500/20 font-bold text-[11px]">
                                {rec.kmPorDia.toFixed(1).replace('.', ',')} km/día
                              </span>
                            ) : (
                              <span className="text-slate-300 dark:text-slate-600">—</span>
                            )}
                          </td>

                          <td className="py-3.5 px-4 text-right whitespace-nowrap font-mono font-black text-orange-600 dark:text-orange-400 text-sm">
                            {rec.litros.toFixed(2).replace('.', ',')} L
                          </td>

                          <td className="py-3.5 px-4 text-right whitespace-nowrap font-mono">
                            {rec.rendimientoKmL ? (
                              <span className="inline-flex items-center px-2 py-0.5 rounded-full bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border border-emerald-500/20 font-bold text-[11px]">
                                {rec.rendimientoKmL.toFixed(2).replace('.', ',')} km/L
                              </span>
                            ) : (
                              <span className="text-slate-300 dark:text-slate-600">—</span>
                            )}
                          </td>

                          <td className="py-3.5 px-5 text-right whitespace-nowrap">
                            <div className="inline-flex items-center rounded-xl bg-slate-100 dark:bg-slate-800 p-0.5 border border-slate-200/80 dark:border-slate-700">
                              <button
                                type="button"
                                onClick={() => handleEdit(rec)}
                                className="p-1.5 rounded-lg text-slate-600 dark:text-slate-300 hover:text-indigo-600 dark:hover:text-indigo-400 hover:bg-white dark:hover:bg-slate-700 transition-colors"
                                title="Editar carga"
                              >
                                <Edit3 className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => handleDelete(rec)}
                                className="p-1.5 rounded-lg text-slate-600 dark:text-slate-300 hover:text-rose-600 dark:hover:text-rose-400 hover:bg-white dark:hover:bg-slate-700 transition-colors"
                                title="Eliminar carga"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                {/* Tarjetas Móviles */}
                <div className="md:hidden divide-y divide-slate-100 dark:divide-slate-800">
                  {filteredRecords.map(rec => (
                    <div key={rec.id} className="p-4 space-y-2.5">
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2">
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-slate-900 dark:bg-slate-800 text-white font-mono font-black text-xs border border-slate-700">
                            <Car className="w-3 h-3 text-orange-400" />
                            {rec.vehiculo}
                          </span>
                          <span className="text-xs font-mono font-semibold text-slate-600 dark:text-slate-300">
                            {formatDateDDMMYYYY(rec.fecha)} · {(rec.hora || '00:00').slice(0, 5)}
                          </span>
                        </div>

                        <div className="inline-flex items-center rounded-xl bg-slate-100 dark:bg-slate-800 p-0.5 border border-slate-200 dark:border-slate-700">
                          <button
                            type="button"
                            onClick={() => handleEdit(rec)}
                            className="p-1.5 rounded-lg text-slate-600 dark:text-slate-300 hover:text-indigo-600"
                            title="Editar"
                          >
                            <Edit3 className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDelete(rec)}
                            className="p-1.5 rounded-lg text-slate-600 dark:text-slate-300 hover:text-rose-600"
                            title="Eliminar"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>

                      <div className="grid grid-cols-3 gap-2 pt-1">
                        <div className="p-2 rounded-xl bg-slate-50 dark:bg-slate-800/60">
                          <span className="text-[10px] uppercase font-bold text-slate-400 block">Odómetro</span>
                          <span className="text-sm font-mono font-bold text-slate-800 dark:text-slate-100">
                            {formatThousands(rec.kilometraje)} km
                          </span>
                        </div>
                        <div className="p-2 rounded-xl bg-slate-50 dark:bg-slate-800/60">
                          <span className="text-[10px] uppercase font-bold text-slate-400 block">Recorrido (Δ)</span>
                          <span className="text-sm font-mono font-bold text-indigo-600 dark:text-indigo-400">
                            {rec.deltaKm ? `+${formatThousands(rec.deltaKm)} km` : '—'}
                          </span>
                        </div>
                        <div className="p-2 rounded-xl bg-slate-50 dark:bg-slate-800/60">
                          <span className="text-[10px] uppercase font-bold text-slate-400 block">Ritmo / Litros</span>
                          <span className="text-xs font-mono font-bold text-cyan-600 dark:text-cyan-400 block">
                            {rec.kmPorDia ? `${rec.kmPorDia.toFixed(1).replace('.', ',')} km/d` : `${rec.litros.toFixed(1).replace('.', ',')} L`}
                          </span>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </>
            )}
          </div>
        </div>

        {/* Panel 2: Gráfico de Dos Líneas (Ritmo Tramo vs Rendimiento) */}
        <div
          ref={graficoPanelRef}
          role="tabpanel"
          aria-labelledby="fuel-tab-grafico"
          tabIndex={activeTab === 'grafico' ? 0 : undefined}
          {...(activeTab !== 'grafico' ? ({ hidden: 'until-found' } as any) : {})}
        >
          <div className="p-4 sm:p-6 space-y-5">
            {/* Cabecera y Controles de Series del Gráfico */}
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
              <div>
                <h2 className="text-sm sm:text-base font-extrabold text-slate-900 dark:text-white flex items-center gap-2">
                  <LineChart className="w-4 h-4 text-orange-500" />
                  <span>Evolución Comparativa: Ritmo Tramo vs Rendimiento</span>
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  Doble escala vertical para comparar el ritmo de uso por tramo (km/día) y la eficiencia de consumo (km/L)
                </p>
              </div>

              {/* Botones de activación de líneas */}
              <div className="flex flex-wrap items-center gap-2 text-xs">
                <button
                  type="button"
                  onClick={() => setShowRitmoLine(v => !v)}
                  className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-xl border font-bold transition-all ${
                    showRitmoLine
                      ? 'bg-cyan-500/10 text-cyan-700 dark:text-cyan-300 border-cyan-500/30 shadow-xs'
                      : 'bg-slate-100 dark:bg-slate-800 text-slate-400 border-slate-200 dark:border-slate-700 opacity-60'
                  }`}
                >
                  <span className="w-2.5 h-2.5 rounded-full bg-cyan-500" />
                  <span>Ritmo Tramo (km/día)</span>
                </button>

                <button
                  type="button"
                  onClick={() => setShowRendimientoLine(v => !v)}
                  className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-xl border font-bold transition-all ${
                    showRendimientoLine
                      ? 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border-emerald-500/30 shadow-xs'
                      : 'bg-slate-100 dark:bg-slate-800 text-slate-400 border-slate-200 dark:border-slate-700 opacity-60'
                  }`}
                >
                  <span className="w-2.5 h-2.5 rounded-full bg-emerald-500" />
                  <span>Rendimiento (km/L)</span>
                </button>

                <button
                  type="button"
                  onClick={() => setShowAvgLines(v => !v)}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border font-semibold transition-all ${
                    showAvgLines
                      ? 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 border-slate-300 dark:border-slate-700'
                      : 'bg-slate-50 dark:bg-slate-900 text-slate-400 border-slate-200 dark:border-slate-800 opacity-60'
                  }`}
                >
                  <span>Promedios</span>
                </button>
              </div>
            </div>

            {/* Tarjetas de Resumen del Gráfico */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 bg-slate-50/80 dark:bg-slate-800/40 p-3.5 rounded-2xl border border-slate-100 dark:border-slate-800 text-xs">
              <div className="flex items-center justify-between sm:block">
                <span className="text-[11px] font-bold uppercase tracking-wider text-cyan-600 dark:text-cyan-400 flex items-center gap-1.5">
                  <span className="w-2 h-2 rounded-full bg-cyan-500" />
                  Ritmo Tramo (Eje Izq.)
                </span>
                <div className="mt-1 font-mono">
                  <span className="text-sm sm:text-base font-black text-slate-900 dark:text-white">
                    Prom: {filteredMetrics.avgKmPerDay ? `${filteredMetrics.avgKmPerDay.toFixed(1).replace('.', ',')} km/día` : '—'}
                  </span>
                  {chartStatsAndGeometry.minRitmo !== null && chartStatsAndGeometry.maxRitmo !== null && (
                    <span className="block text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                      Mín: {chartStatsAndGeometry.minRitmo.toFixed(1).replace('.', ',')} · Máx:{' '}
                      {chartStatsAndGeometry.maxRitmo.toFixed(1).replace('.', ',')} km/día
                    </span>
                  )}
                </div>
              </div>

              <div className="flex items-center justify-between sm:block">
                <span className="text-[11px] font-bold uppercase tracking-wider text-emerald-600 dark:text-emerald-400 flex items-center gap-1.5">
                  <span className="w-2 h-2 rounded-full bg-emerald-500" />
                  Rendimiento (Eje Der.)
                </span>
                <div className="mt-1 font-mono">
                  <span className="text-sm sm:text-base font-black text-slate-900 dark:text-white">
                    Prom: {filteredMetrics.avgKml ? `${filteredMetrics.avgKml.toFixed(2).replace('.', ',')} km/L` : '—'}
                  </span>
                  {chartStatsAndGeometry.minRend !== null && chartStatsAndGeometry.maxRend !== null && (
                    <span className="block text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                      Mín: {chartStatsAndGeometry.minRend.toFixed(2).replace('.', ',')} · Máx:{' '}
                      {chartStatsAndGeometry.maxRend.toFixed(2).replace('.', ',')} km/L
                    </span>
                  )}
                </div>
              </div>

              <div className="flex items-center justify-between sm:block">
                <span className="text-[11px] font-bold uppercase tracking-wider text-indigo-600 dark:text-indigo-400">
                  Muestra Graficada
                </span>
                <div className="mt-1 font-mono">
                  <span className="text-sm sm:text-base font-black text-slate-900 dark:text-white">
                    {chartSeriesData.length} tramo{chartSeriesData.length === 1 ? '' : 's'} medido{chartSeriesData.length === 1 ? '' : 's'}
                  </span>
                  <span className="block text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                    {formatThousands(filteredMetrics.totalDeltaKm)} km en {formatThousands(filteredMetrics.totalDeltaDays)} días
                  </span>
                </div>
              </div>
            </div>

            {/* Área del Gráfico SVG */}
            {chartSeriesData.length === 0 ? (
              <div className="py-12 border border-dashed border-slate-200 dark:border-slate-800 rounded-2xl text-center text-slate-400 space-y-2">
                <LineChart className="w-8 h-8 mx-auto text-slate-300 dark:text-slate-600" />
                <p className="text-xs font-semibold">
                  Se requieren al menos 2 lecturas sucesivas con recorrido positivo (Δ km &gt; 0) para graficar tramos
                </p>
                <p className="text-[11px] text-slate-400">
                  Ajusta el filtro de fechas o registra una nueva carga para visualizar las curvas de Ritmo y Rendimiento.
                </p>
              </div>
            ) : (
              <div className="relative w-full overflow-hidden select-none">
                <div className="w-full aspect-[28/11] min-h-[240px] max-h-[360px]">
                  <svg
                    className="w-full h-full overflow-visible"
                    viewBox={`0 0 ${chartStatsAndGeometry.svgWidth} ${chartStatsAndGeometry.svgHeight}`}
                    preserveAspectRatio="none"
                    onMouseMove={handleChartPointerMove}
                    onTouchMove={handleChartPointerMove}
                    onMouseLeave={() => setHoveredChartIdx(null)}
                  >
                    <defs>
                      <linearGradient id="fuelRitmoGrad" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor="#06b6d4" stopOpacity="0.22" />
                        <stop offset="90%" stopColor="#06b6d4" stopOpacity="0.02" />
                        <stop offset="100%" stopColor="#06b6d4" stopOpacity="0.0" />
                      </linearGradient>
                      <linearGradient id="fuelRendGrad" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor="#10b981" stopOpacity="0.22" />
                        <stop offset="90%" stopColor="#10b981" stopOpacity="0.02" />
                        <stop offset="100%" stopColor="#10b981" stopOpacity="0.0" />
                      </linearGradient>
                    </defs>

                    {/* Líneas horizontales de grilla y etiquetas de doble eje Y */}
                    {chartStatsAndGeometry.ticks.map((tick, i) => (
                      <g key={i}>
                        <line
                          x1={chartStatsAndGeometry.padLeft}
                          y1={tick.y}
                          x2={chartStatsAndGeometry.padLeft + chartStatsAndGeometry.plotW}
                          y2={tick.y}
                          stroke="currentColor"
                          className="text-slate-200 dark:text-slate-800/80"
                          strokeWidth="0.75"
                          strokeDasharray={i === 4 ? '' : '3,3'}
                        />
                        {/* Eje Izquierdo: Ritmo Tramo (km/día) */}
                        {showRitmoLine && (
                          <text
                            x={chartStatsAndGeometry.padLeft - 8}
                            y={tick.y + 3.5}
                            textAnchor="end"
                            className="fill-cyan-600 dark:fill-cyan-400 font-mono text-[10px] font-semibold"
                          >
                            {tick.ritmoVal.toFixed(1).replace('.', ',')} km/d
                          </text>
                        )}
                        {/* Eje Derecho: Rendimiento (km/L) */}
                        {showRendimientoLine && (
                          <text
                            x={chartStatsAndGeometry.padLeft + chartStatsAndGeometry.plotW + 8}
                            y={tick.y + 3.5}
                            textAnchor="start"
                            className="fill-emerald-600 dark:fill-emerald-400 font-mono text-[10px] font-semibold"
                          >
                            {tick.rendVal.toFixed(1).replace('.', ',')} km/L
                          </text>
                        )}
                      </g>
                    ))}

                    {/* Líneas horizontales de promedio */}
                    {showAvgLines && showRitmoLine && chartStatsAndGeometry.avgRitmoY !== null && (
                      <line
                        x1={chartStatsAndGeometry.padLeft}
                        y1={chartStatsAndGeometry.avgRitmoY}
                        x2={chartStatsAndGeometry.padLeft + chartStatsAndGeometry.plotW}
                        y2={chartStatsAndGeometry.avgRitmoY}
                        stroke="#06b6d4"
                        strokeWidth="1.2"
                        strokeDasharray="5,4"
                        strokeOpacity="0.65"
                      />
                    )}
                    {showAvgLines && showRendimientoLine && chartStatsAndGeometry.avgRendY !== null && (
                      <line
                        x1={chartStatsAndGeometry.padLeft}
                        y1={chartStatsAndGeometry.avgRendY}
                        x2={chartStatsAndGeometry.padLeft + chartStatsAndGeometry.plotW}
                        y2={chartStatsAndGeometry.avgRendY}
                        stroke="#10b981"
                        strokeWidth="1.2"
                        strokeDasharray="5,4"
                        strokeOpacity="0.65"
                      />
                    )}

                    {/* Serie 1: Ritmo Tramo (km/día) */}
                    {showRitmoLine && (
                      <g>
                        {chartStatsAndGeometry.ritmoAreaD && (
                          <path d={chartStatsAndGeometry.ritmoAreaD} fill="url(#fuelRitmoGrad)" />
                        )}
                        {chartStatsAndGeometry.ritmoPathD && (
                          <path
                            d={chartStatsAndGeometry.ritmoPathD}
                            fill="none"
                            stroke="#06b6d4"
                            strokeWidth="2.5"
                            strokeLinecap="round"
                            strokeLinejoin="round"
                            vectorEffect="non-scaling-stroke"
                          />
                        )}
                        {chartStatsAndGeometry.ritmoPts.map(pt => (
                          <circle
                            key={`ritmo-${pt.rec.id}`}
                            cx={pt.x}
                            cy={pt.yRitmo}
                            r={activeChartPoint?.idx === pt.idx ? 5.5 : 3.5}
                            className="fill-white dark:fill-slate-900"
                            stroke="#06b6d4"
                            strokeWidth={activeChartPoint?.idx === pt.idx ? 3 : 2}
                          />
                        ))}
                      </g>
                    )}

                    {/* Serie 2: Rendimiento (km/L) */}
                    {showRendimientoLine && (
                      <g>
                        {chartStatsAndGeometry.rendAreaD && (
                          <path d={chartStatsAndGeometry.rendAreaD} fill="url(#fuelRendGrad)" />
                        )}
                        {chartStatsAndGeometry.rendPathD && (
                          <path
                            d={chartStatsAndGeometry.rendPathD}
                            fill="none"
                            stroke="#10b981"
                            strokeWidth="2.5"
                            strokeLinecap="round"
                            strokeLinejoin="round"
                            vectorEffect="non-scaling-stroke"
                          />
                        )}
                        {chartStatsAndGeometry.rendPts.map(pt => (
                          <circle
                            key={`rend-${pt.rec.id}`}
                            cx={pt.x}
                            cy={pt.yRend}
                            r={activeChartPoint?.idx === pt.idx ? 5.5 : 3.5}
                            className="fill-white dark:fill-slate-900"
                            stroke="#10b981"
                            strokeWidth={activeChartPoint?.idx === pt.idx ? 3 : 2}
                          />
                        ))}
                      </g>
                    )}

                    {/* Guía vertical interactiva en Hover */}
                    {activeChartPoint && (
                      <line
                        x1={activeChartPoint.x}
                        y1={chartStatsAndGeometry.padTop}
                        x2={activeChartPoint.x}
                        y2={chartStatsAndGeometry.padTop + chartStatsAndGeometry.plotH}
                        stroke="currentColor"
                        className="text-orange-500/70 dark:text-orange-400/70"
                        strokeWidth="1.5"
                        strokeDasharray="3,3"
                        pointerEvents="none"
                      />
                    )}

                    {/* Etiquetas de fechas en Eje X */}
                    {chartStatsAndGeometry.xMilestones.map((p, idx) => {
                      let textAnchor: 'start' | 'middle' | 'end' = 'middle';
                      if (idx === 0) textAnchor = 'start';
                      else if (idx === chartStatsAndGeometry.xMilestones.length - 1) textAnchor = 'end';

                      return (
                        <text
                          key={`${p.rec.id}-${idx}`}
                          x={p.x}
                          y={chartStatsAndGeometry.padTop + chartStatsAndGeometry.plotH + 24}
                          textAnchor={textAnchor}
                          className="fill-slate-400 dark:fill-slate-500 font-mono text-[10px] font-medium"
                        >
                          {formatDateDDMMYYYY(p.rec.fecha)}
                        </text>
                      );
                    })}
                  </svg>
                </div>

                {/* Tooltip Flotante en Hover */}
                {activeChartPoint && (
                  <div
                    className="absolute z-30 pointer-events-none transition-all duration-75 shadow-2xl rounded-2xl p-3.5 bg-slate-900/95 text-white border border-slate-700/80 backdrop-blur-md text-xs w-64 sm:w-72"
                    style={{
                      left: `${Math.min(
                        84,
                        Math.max(16, (activeChartPoint.x / chartStatsAndGeometry.svgWidth) * 100)
                      )}%`,
                      top: '18%',
                      transform:
                        activeChartPoint.x > chartStatsAndGeometry.svgWidth - 260
                          ? 'translate(-105%, 0)'
                          : 'translate(14px, 0)',
                    }}
                  >
                    <div className="flex items-center justify-between border-b border-slate-800 pb-2 mb-2.5">
                      <div className="flex items-center gap-1.5 text-slate-200 font-mono font-bold text-[11px]">
                        <Calendar className="w-3.5 h-3.5 text-orange-400" />
                        <span>{formatDateDDMMYYYY(activeChartPoint.rec.fecha)}</span>
                        <span className="text-slate-400 font-normal">
                          {(activeChartPoint.rec.hora || '00:00').slice(0, 5)}
                        </span>
                      </div>
                      <span className="px-1.5 py-0.5 rounded bg-slate-800 text-orange-300 font-mono font-black text-[10px] border border-slate-700">
                        {activeChartPoint.rec.vehiculo}
                      </span>
                    </div>

                    <div className="space-y-2">
                      {/* Línea 1: Ritmo Tramo */}
                      <div className="flex items-center justify-between">
                        <span className="flex items-center gap-1.5 text-slate-300 font-semibold">
                          <span className="w-2.5 h-2.5 rounded-full bg-cyan-400" />
                          Ritmo Tramo:
                        </span>
                        <span className="font-mono font-black text-cyan-300 text-sm">
                          {activeChartPoint.rec.kmPorDia
                            ? `${activeChartPoint.rec.kmPorDia.toFixed(1).replace('.', ',')} km/día`
                            : '—'}
                        </span>
                      </div>

                      {/* Línea 2: Rendimiento */}
                      <div className="flex items-center justify-between">
                        <span className="flex items-center gap-1.5 text-slate-300 font-semibold">
                          <span className="w-2.5 h-2.5 rounded-full bg-emerald-400" />
                          Rendimiento:
                        </span>
                        <span className="font-mono font-black text-emerald-300 text-sm">
                          {activeChartPoint.rec.rendimientoKmL
                            ? `${activeChartPoint.rec.rendimientoKmL.toFixed(2).replace('.', ',')} km/L`
                            : '—'}
                        </span>
                      </div>
                    </div>

                    <div className="mt-2.5 pt-2 border-t border-slate-800 grid grid-cols-3 gap-1.5 text-[10px] font-mono text-slate-300">
                      <div>
                        <span className="text-slate-400 block">Tramo Δ</span>
                        <strong className="text-indigo-300">
                          +{formatThousands(activeChartPoint.rec.deltaKm || 0)} km
                        </strong>
                        {activeChartPoint.rec.deltaDays && (
                          <span className="text-slate-400 block">
                            ({activeChartPoint.rec.deltaDays}d)
                          </span>
                        )}
                      </div>
                      <div>
                        <span className="text-slate-400 block">Carga</span>
                        <strong className="text-orange-300">
                          {activeChartPoint.rec.litros.toFixed(2).replace('.', ',')} L
                        </strong>
                      </div>
                      <div>
                        <span className="text-slate-400 block">Odómetro</span>
                        <strong className="text-white">
                          {formatThousands(activeChartPoint.rec.kilometraje)} km
                        </strong>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      </section>

      {/* Modal de Ingreso / Edición */}
      <FuelModal
        isOpen={isModalOpen}
        onClose={() => {
          setIsModalOpen(false);
          setEditingRecord(null);
        }}
        onSave={handleSave}
        editRecord={editingRecord}
        knownVehicles={knownVehicles}
        lastOdometers={lastOdometers}
        defaultVehicle={presetVehicle}
      />
    </div>
  );
};
