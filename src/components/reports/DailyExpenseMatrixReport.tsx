import React, { useId, useMemo, useState } from 'react';
import {
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  Download,
  Edit3,
  FileText,
  Filter,
  Info,
  TrendingDown,
  X,
} from 'lucide-react';
import * as XLSX from 'xlsx';
import {
  formatCurrency,
  formatDateSpanish,
  getTodayStr,
  useFinance,
} from '../../context/FinanceContext';
import { DateFilterMode, Transaction } from '../../types/finance';
import {
  getTransactionDisplayDetail,
  isReportExpense,
  matchesReportBaseFilters,
  ReportProductMode,
} from './reportUtils';

export interface DailyExpenseMatrixReportProps {
  dateMode: DateFilterMode;
  selectedAccount: string;
  selectedStatus: string;
  productMode: ReportProductMode;
  onEditTransaction?: (tx: Transaction) => void;
  onViewReceipt?: (tx: Transaction) => void;
}

const MONTHS = [
  { index: 0, short: 'Ene', full: 'Enero' },
  { index: 1, short: 'Feb', full: 'Febrero' },
  { index: 2, short: 'Mar', full: 'Marzo' },
  { index: 3, short: 'Abr', full: 'Abril' },
  { index: 4, short: 'May', full: 'Mayo' },
  { index: 5, short: 'Jun', full: 'Junio' },
  { index: 6, short: 'Jul', full: 'Julio' },
  { index: 7, short: 'Ago', full: 'Agosto' },
  { index: 8, short: 'Sep', full: 'Septiembre' },
  { index: 9, short: 'Oct', full: 'Octubre' },
  { index: 10, short: 'Nov', full: 'Noviembre' },
  { index: 11, short: 'Dic', full: 'Diciembre' },
] as const;

const DAYS = Array.from({ length: 31 }, (_, i) => i + 1);

const WEEKDAY_SHORT = ['Dom', 'Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb'] as const;

type DayKind = 'weekday' | 'weekend' | 'holiday';

interface DayCellData {
  day: number;
  monthIndex: number;
  isValidDate: boolean;
  dayOfWeek: number; // 0=Dom .. 6=Sáb
  dayKind: DayKind;
  holidayName: string | null;
  dailyAmount: number;
  cumulativeAmount: number;
  showCumulative: boolean;
  transactions: Transaction[];
}

interface MonthSummary {
  monthIndex: number;
  daysInMonth: number;
  divisorDays: number;
  isCurrentMonth: boolean;
  isFutureMonth: boolean;
  total: number;
  dailyAverage: number;
  txCount: number;
  hasData: boolean;
}

function getDaysInMonth(year: number, monthIndex: number): number {
  return new Date(year, monthIndex + 1, 0).getDate();
}

function formatKey(month1Based: number, day: number): string {
  return `${String(month1Based).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}

/**
 * Calcula Domingo de Pascua (algoritmo gregoriano Meeus/Jones/Butcher)
 */
function getEasterSunday(year: number): Date {
  const a = year % 19;
  const b = Math.floor(year / 100);
  const c = year % 100;
  const d = Math.floor(b / 4);
  const e = b % 4;
  const f = Math.floor((b + 8) / 25);
  const g = Math.floor((b - f + 1) / 3);
  const h = (19 * a + b - d - g + 15) % 30;
  const i = Math.floor(c / 4);
  const k = c % 4;
  const l = (32 + 2 * e + 2 * i - h - k) % 7;
  const m = Math.floor((a + 11 * h + 22 * l) / 451);
  const month = Math.floor((h + l - 7 * m + 114) / 31); // 3=Marzo, 4=Abril
  const day = ((h + l - 7 * m + 114) % 31) + 1;
  return new Date(year, month - 1, day);
}

/**
 * Aplica regla chilena de feriado móvil al lunes (Ley 19.668):
 * Martes/Miércoles/Jueves -> lunes anterior; Viernes -> lunes siguiente
 */
function shiftToNearestMondayChile(year: number, month1Based: number, day: number): Date {
  const date = new Date(year, month1Based - 1, day);
  const dow = date.getDay(); // 0=Dom, 1=Lun, 2=Mar, 3=Mié, 4=Jue, 5=Vie, 6=Sáb
  if (dow === 2) date.setDate(date.getDate() - 1);
  else if (dow === 3) date.setDate(date.getDate() - 2);
  else if (dow === 4) date.setDate(date.getDate() - 3);
  else if (dow === 5) date.setDate(date.getDate() + 3);
  return date;
}

/**
 * Mapa de feriados legales de Chile (MM-DD -> nombre del feriado) para un año dado
 */
function getChileHolidaysMap(year: number): Record<string, string> {
  const map: Record<string, string> = {
    '01-01': 'Año Nuevo',
    '05-01': 'Día Nacional del Trabajo',
    '05-21': 'Día de las Glorias Navales',
    '07-16': 'Día de la Virgen del Carmen',
    '08-15': 'Asunción de la Virgen',
    '09-18': 'Independencia Nacional',
    '09-19': 'Día de las Glorias del Ejército',
    '11-01': 'Día de Todos los Santos',
    '12-08': 'Inmaculada Concepción',
    '12-25': 'Navidad',
  };

  // Semana Santa (Viernes Santo y Sábado Santo)
  const easter = getEasterSunday(year);
  const goodFriday = new Date(easter);
  goodFriday.setDate(easter.getDate() - 2);
  const holySaturday = new Date(easter);
  holySaturday.setDate(easter.getDate() - 1);
  map[formatKey(goodFriday.getMonth() + 1, goodFriday.getDate())] = 'Viernes Santo';
  map[formatKey(holySaturday.getMonth() + 1, holySaturday.getDate())] = 'Sábado Santo';

  // Día Nacional de los Pueblos Indígenas (solsticio de invierno: 20 o 21 de junio)
  const indigenousDay = year === 2024 || year === 2025 || year === 2028 ? 20 : 21;
  map[formatKey(6, indigenousDay)] = 'Día Nacional de los Pueblos Indígenas';

  // San Pedro y San Pablo (29 junio, lunes móvil Ley 19.668)
  const sanPedro = shiftToNearestMondayChile(year, 6, 29);
  map[formatKey(sanPedro.getMonth() + 1, sanPedro.getDate())] = 'San Pedro y San Pablo';

  // Encuentro de Dos Mundos (12 octubre, lunes móvil Ley 19.668)
  const encuentro = shiftToNearestMondayChile(year, 10, 12);
  map[formatKey(encuentro.getMonth() + 1, encuentro.getDate())] = 'Encuentro de Dos Mundos';

  // Fiestas Patrias interferiado (Ley 20.215):
  // Si 18-Sep cae martes -> 17-Sep feriado; si 18-Sep cae miércoles o jueves -> 20-Sep feriado
  const sep18Dow = new Date(year, 8, 18).getDay();
  if (sep18Dow === 2) {
    map['09-17'] = 'Feriado Adicional Fiestas Patrias';
  } else if (sep18Dow === 3 || sep18Dow === 4) {
    map['09-20'] = 'Feriado Adicional Fiestas Patrias';
  }

  // Día de las Iglesias Evangélicas y Protestantes (31 oct, Ley 20.299):
  // Si cae martes -> viernes 27 oct; si cae miércoles -> viernes 2 nov
  const oct31 = new Date(year, 9, 31);
  const oct31Dow = oct31.getDay();
  if (oct31Dow === 2) {
    map['10-27'] = 'Día de las Iglesias Evangélicas y Protestantes';
  } else if (oct31Dow === 3) {
    map['11-02'] = 'Día de las Iglesias Evangélicas y Protestantes';
  } else {
    map['10-31'] = 'Día de las Iglesias Evangélicas y Protestantes';
  }

  return map;
}

export const DailyExpenseMatrixReport: React.FC<DailyExpenseMatrixReportProps> = ({
  dateMode,
  selectedAccount,
  selectedStatus,
  productMode,
  onEditTransaction,
  onViewReceipt,
}) => {
  const { transactions, accounts, creditCards } = useFinance();
  const captionId = useId();

  const todayStr = getTodayStr();
  const [todayYear, todayMonth, todayDay] = todayStr.split('-').map(Number);

  const [selectedYear, setSelectedYear] = useState<number>(todayYear);
  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  // Por defecto: mostrar solo los meses que tienen información
  const [onlyActiveMonths, setOnlyActiveMonths] = useState<boolean>(true);
  const [selectedCell, setSelectedCell] = useState<DayCellData | null>(null);

  // Filter base expense transactions across all years (respecting top-level ReportsView controls)
  const baseExpenseTransactions = useMemo(() => {
    return transactions.filter((tx) => {
      if (
        !matchesReportBaseFilters(
          tx,
          selectedStatus,
          selectedAccount,
          accounts,
          creditCards,
          productMode
        )
      ) {
        return false;
      }
      return isReportExpense(tx, selectedAccount, accounts, creditCards, productMode);
    });
  }, [transactions, selectedStatus, selectedAccount, accounts, creditCards, productMode]);

  // Available years from data + current year
  const availableYears = useMemo(() => {
    const yearSet = new Set<number>([todayYear, selectedYear]);
    baseExpenseTransactions.forEach((tx) => {
      const txDate = dateMode === 'contable' ? tx.fechaContable : tx.fechaRegistro;
      const y = Number((txDate || '').slice(0, 4));
      if (Number.isFinite(y) && y >= 2000 && y <= 2100) {
        yearSet.add(y);
      }
    });
    return Array.from(yearSet).sort((a, b) => b - a);
  }, [baseExpenseTransactions, dateMode, todayYear, selectedYear]);

  // Expense transactions for the selected year
  const yearExpenseTransactions = useMemo(() => {
    const yearPrefix = `${selectedYear}-`;
    return baseExpenseTransactions.filter((tx) => {
      const txDate = dateMode === 'contable' ? tx.fechaContable : tx.fechaRegistro;
      return typeof txDate === 'string' && txDate.startsWith(yearPrefix);
    });
  }, [baseExpenseTransactions, selectedYear, dateMode]);

  // Categories available in the selected year
  const availableCategories = useMemo(() => {
    const set = new Set<string>();
    yearExpenseTransactions.forEach((tx) => {
      set.add(tx.categoria?.trim() || 'Sin Categoría');
    });
    return Array.from(set).sort((a, b) => a.localeCompare(b, 'es', { sensitivity: 'base' }));
  }, [yearExpenseTransactions]);

  // Apply optional category filter
  const filteredYearTransactions = useMemo(() => {
    if (selectedCategory === 'all') return yearExpenseTransactions;
    return yearExpenseTransactions.filter(
      (tx) => (tx.categoria?.trim() || 'Sin Categoría') === selectedCategory
    );
  }, [yearExpenseTransactions, selectedCategory]);

  // Build 12 x 31 matrix + monthly summaries + annual KPIs
  const {
    matrixByMonth,
    monthSummaries,
    annualTotal,
    annualDailyAverage,
    annualDivisorDays,
    activeMonthsCount,
    monthlyAverage,
    peakDay,
  } = useMemo(() => {
    const holidaysMap = getChileHolidaysMap(selectedYear);

    const buckets: Transaction[][][] = Array.from({ length: 12 }, () =>
      Array.from({ length: 32 }, () => [])
    );
    const dailyTotals: number[][] = Array.from({ length: 12 }, () =>
      Array.from({ length: 32 }, () => 0)
    );

    filteredYearTransactions.forEach((tx) => {
      const txDate = dateMode === 'contable' ? tx.fechaContable : tx.fechaRegistro;
      const parts = (txDate || '').split('-').map(Number);
      const monthIdx = (parts[1] || 0) - 1;
      const dayNum = parts[2] || 0;
      if (monthIdx >= 0 && monthIdx < 12 && dayNum >= 1 && dayNum <= 31) {
        buckets[monthIdx][dayNum].push(tx);
        dailyTotals[monthIdx][dayNum] += tx.monto;
      }
    });

    const summaries: MonthSummary[] = [];
    const byMonth: DayCellData[][] = [];

    let totalYear = 0;
    let maxDayInfo: { amount: number; day: number; monthIndex: number } | null = null;

    for (let m = 0; m < 12; m++) {
      const dim = getDaysInMonth(selectedYear, m);
      const isCurrentYear = selectedYear === todayYear;
      const isCurrentMonth = isCurrentYear && m + 1 === todayMonth;
      const isFutureMonth =
        selectedYear > todayYear || (isCurrentYear && m + 1 > todayMonth);

      let monthTotal = 0;
      let monthTxCount = 0;
      let lastActiveDay = 0;

      for (let d = 1; d <= dim; d++) {
        const amt = dailyTotals[m][d];
        if (amt > 0) {
          monthTotal += amt;
          monthTxCount += buckets[m][d].length;
          lastActiveDay = d;
          if (!maxDayInfo || amt > maxDayInfo.amount) {
            maxDayInfo = { amount: amt, day: d, monthIndex: m };
          }
        }
      }

      totalYear += monthTotal;

      const cumulativeCutoffDay = isCurrentMonth
        ? Math.max(todayDay, lastActiveDay)
        : isFutureMonth
          ? lastActiveDay
          : dim;

      const divisorDays = isCurrentMonth ? Math.max(1, todayDay) : dim;
      const dailyAverage = monthTotal > 0 ? monthTotal / divisorDays : 0;

      summaries.push({
        monthIndex: m,
        daysInMonth: dim,
        divisorDays,
        isCurrentMonth,
        isFutureMonth,
        total: monthTotal,
        dailyAverage,
        txCount: monthTxCount,
        hasData: monthTotal > 0,
      });

      const cells: DayCellData[] = [];
      let running = 0;
      for (let d = 1; d <= 31; d++) {
        const isValidDate = d <= dim;
        const dailyAmount = isValidDate ? dailyTotals[m][d] : 0;
        if (isValidDate) {
          running += dailyAmount;
        }

        let dayOfWeek = -1;
        let holidayName: string | null = null;
        let dayKind: DayKind = 'weekday';

        if (isValidDate) {
          dayOfWeek = new Date(selectedYear, m, d).getDay();
          holidayName = holidaysMap[formatKey(m + 1, d)] || null;
          if (holidayName) {
            dayKind = 'holiday';
          } else if (dayOfWeek === 0 || dayOfWeek === 6) {
            dayKind = 'weekend';
          }
        }

        const showCumulative =
          isValidDate &&
          (monthTotal > 0 || (!isFutureMonth && d <= cumulativeCutoffDay)) &&
          d <= cumulativeCutoffDay &&
          (running > 0 || dailyAmount > 0);

        cells.push({
          day: d,
          monthIndex: m,
          isValidDate,
          dayOfWeek,
          dayKind,
          holidayName,
          dailyAmount,
          cumulativeAmount: running,
          showCumulative,
          transactions: isValidDate ? buckets[m][d] : [],
        });
      }
      byMonth.push(cells);
    }

    const monthsWithData = summaries.filter((s) => s.hasData);
    const activeMonthsTotalDays = monthsWithData.reduce((acc, s) => acc + s.divisorDays, 0);
    const annualDivisor = activeMonthsTotalDays > 0 ? activeMonthsTotalDays : 1;

    return {
      matrixByMonth: byMonth,
      monthSummaries: summaries,
      annualTotal: totalYear,
      annualDailyAverage: totalYear > 0 ? totalYear / annualDivisor : 0,
      annualDivisorDays: activeMonthsTotalDays,
      activeMonthsCount: monthsWithData.length,
      monthlyAverage: monthsWithData.length > 0 ? totalYear / monthsWithData.length : 0,
      peakDay: maxDayInfo,
    };
  }, [filteredYearTransactions, selectedYear, dateMode, todayYear, todayMonth, todayDay]);

  const visibleMonths = useMemo(() => {
    if (!onlyActiveMonths) return MONTHS;
    return MONTHS.filter((m) => monthSummaries[m.index]?.hasData);
  }, [onlyActiveMonths, monthSummaries]);

  const getCellBackgroundClass = (cell: DayCellData, isCurrentMonthCol: boolean): string => {
    if (cell.dayKind === 'holiday') {
      return 'bg-amber-50/90 dark:bg-amber-950/45';
    }
    if (cell.dayKind === 'weekend') {
      return 'bg-sky-50/80 dark:bg-sky-950/35';
    }
    if (isCurrentMonthCol) {
      return 'bg-indigo-50/20 dark:bg-indigo-950/10';
    }
    return 'bg-white dark:bg-slate-900';
  };

  const handleExportExcel = () => {
    if (visibleMonths.length === 0) return;

    const headerRow: (string | number)[] = ['Día'];
    visibleMonths.forEach((m) => {
      headerRow.push(`${m.short} ${selectedYear} (Tipo)`);
      headerRow.push(`${m.short} ${selectedYear} (Día)`);
      headerRow.push(`${m.short} ${selectedYear} (Acum.)`);
    });

    const rows: (string | number)[][] = [headerRow];

    DAYS.forEach((day) => {
      const row: (string | number)[] = [day];
      visibleMonths.forEach((m) => {
        const cell = matrixByMonth[m.index][day - 1];
        if (!cell.isValidDate) {
          row.push('', '', '');
        } else {
          const dayTypeLabel = cell.holidayName
            ? `Festivo: ${cell.holidayName}`
            : WEEKDAY_SHORT[cell.dayOfWeek];
          row.push(dayTypeLabel);
          row.push(cell.dailyAmount);
          row.push(cell.showCumulative ? cell.cumulativeAmount : 0);
        }
      });
      rows.push(row);
    });

    // Footer Row 1: Gasto Total Mes
    const totalRow: (string | number)[] = ['Gasto Total Mes'];
    visibleMonths.forEach((m) => {
      const summary = monthSummaries[m.index];
      totalRow.push('', summary.total, summary.total);
    });
    rows.push(totalRow);

    // Footer Row 2: Promedio por Día
    const avgRow: (string | number)[] = ['Promedio por Día'];
    visibleMonths.forEach((m) => {
      const summary = monthSummaries[m.index];
      avgRow.push(`÷ ${summary.divisorDays}d`, Math.round(summary.dailyAverage), '');
    });
    rows.push(avgRow);

    const worksheet = XLSX.utils.aoa_to_sheet(rows);
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, `Matriz_${selectedYear}`);

    const modeSuffix = productMode === 'cuentas' ? 'cuentas' : 'tarjetas';
    XLSX.writeFile(workbook, `matriz_gastos_diarios_${selectedYear}_${modeSuffix}.xlsx`);
  };

  return (
    <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-4 sm:p-6 shadow-sm space-y-5">
      {/* Header & Toolbar */}
      <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-4 pb-4 border-b border-slate-100 dark:border-slate-800">
        <div>
          <h2 className="text-lg font-bold text-slate-900 dark:text-white flex items-center gap-2">
            <CalendarDays className="w-5 h-5 text-indigo-500 shrink-0" />
            <span>Matriz Diaria de Gastos — Año {selectedYear}</span>
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Gasto diario y acumulado mensual por día (1–31) ·{' '}
            <span className="font-semibold text-slate-700 dark:text-slate-300">
              {productMode === 'cuentas' ? 'Cuentas Corrientes (Egresos)' : 'Tarjetas de Crédito (Compras)'}
            </span>{' '}
            · {dateMode === 'contable' ? 'Fecha Contable' : 'Fecha Registro'}
          </p>
        </div>

        {/* Controls */}
        <div className="flex flex-wrap items-center gap-2">
          {/* Year Switcher */}
          <div className="inline-flex items-center bg-slate-100 dark:bg-slate-800 rounded-xl p-1 border border-slate-200 dark:border-slate-700">
            <button
              type="button"
              onClick={() => setSelectedYear((y) => y - 1)}
              className="p-1.5 rounded-lg text-slate-600 dark:text-slate-300 hover:bg-white dark:hover:bg-slate-700 transition-colors"
              aria-label="Año anterior"
              title="Año anterior"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <select
              value={selectedYear}
              onChange={(e) => {
                setSelectedYear(Number(e.target.value));
                setSelectedCategory('all');
              }}
              aria-label="Seleccionar año"
              className="bg-transparent px-2 py-1 text-xs font-bold font-mono text-slate-900 dark:text-white focus:outline-none cursor-pointer"
            >
              {availableYears.map((y) => (
                <option key={y} value={y} className="bg-white dark:bg-slate-900">
                  {y}
                </option>
              ))}
            </select>
            <button
              type="button"
              onClick={() => setSelectedYear((y) => y + 1)}
              className="p-1.5 rounded-lg text-slate-600 dark:text-slate-300 hover:bg-white dark:hover:bg-slate-700 transition-colors"
              aria-label="Año siguiente"
              title="Año siguiente"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>

          {/* Optional Category Filter */}
          <div className="relative">
            <Filter className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <select
              value={selectedCategory}
              onChange={(e) => setSelectedCategory(e.target.value)}
              aria-label="Filtrar por categoría"
              className="pl-8 pr-6 py-2 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-medium text-slate-800 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-indigo-500 max-w-[200px] truncate"
            >
              <option value="all">Todas las categorías</option>
              {availableCategories.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </select>
          </div>

          {/* Toggle Active Months Only vs All 12 Months */}
          <button
            type="button"
            onClick={() => setOnlyActiveMonths((v) => !v)}
            className={`px-3 py-2 rounded-xl text-xs font-semibold border transition-all ${
              onlyActiveMonths
                ? 'bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300 border-indigo-200 dark:border-indigo-800'
                : 'bg-slate-50 dark:bg-slate-800/80 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800'
            }`}
            title="Alternar entre meses con información o los 12 meses del año"
          >
            {onlyActiveMonths ? `Meses con datos (${activeMonthsCount})` : '12 meses (Ene–Dic)'}
          </button>

          {/* Export Excel */}
          <button
            type="button"
            onClick={handleExportExcel}
            disabled={visibleMonths.length === 0}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold bg-emerald-600 hover:bg-emerald-700 disabled:opacity-40 disabled:cursor-not-allowed text-white shadow-sm transition-colors"
            title="Descargar matriz en Excel (.xlsx)"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Excel</span>
          </button>
        </div>
      </div>

      {/* Annual Summary KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800">
          <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400 block">
            Gasto Total {selectedYear}
          </span>
          <p className="text-lg sm:text-xl font-black font-mono tabular-nums text-rose-600 dark:text-rose-400 mt-0.5">
            {formatCurrency(annualTotal)}
          </p>
          <span className="text-[10px] text-slate-400 block mt-0.5">
            {filteredYearTransactions.length} movs. en {activeMonthsCount}{' '}
            {activeMonthsCount === 1 ? 'mes' : 'meses'}
          </span>
        </div>

        <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800">
          <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400 block">
            Promedio Mensual
          </span>
          <p className="text-lg sm:text-xl font-black font-mono tabular-nums text-slate-900 dark:text-white mt-0.5">
            {formatCurrency(Math.round(monthlyAverage))}
          </p>
          <span className="text-[10px] text-slate-400 block mt-0.5">
            {activeMonthsCount > 0
              ? `Sobre ${activeMonthsCount} ${activeMonthsCount === 1 ? 'mes con datos' : 'meses con datos'}`
              : 'Sin meses con gastos'}
          </span>
        </div>

        <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800">
          <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400 block">
            Promedio Diario
          </span>
          <p className="text-lg sm:text-xl font-black font-mono tabular-nums text-indigo-600 dark:text-indigo-400 mt-0.5">
            {formatCurrency(Math.round(annualDailyAverage))}
          </p>
          <span className="text-[10px] text-slate-400 block mt-0.5">
            {annualDivisorDays > 0
              ? `÷ ${annualDivisorDays} días en meses activos`
              : 'Sin días evaluados'}
          </span>
        </div>

        <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800">
          <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400 block">
            Día con Mayor Gasto
          </span>
          {peakDay ? (
            <>
              <p className="text-lg sm:text-xl font-black font-mono tabular-nums text-amber-600 dark:text-amber-400 mt-0.5">
                {formatCurrency(peakDay.amount)}
              </p>
              <span className="text-[10px] text-slate-400 block mt-0.5">
                {String(peakDay.day).padStart(2, '0')} de {MONTHS[peakDay.monthIndex].full}
              </span>
            </>
          ) : (
            <p className="text-sm font-semibold text-slate-400 mt-1">Sin gastos en {selectedYear}</p>
          )}
        </div>
      </div>

      {/* Legend */}
      <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-500 dark:text-slate-400 bg-slate-50/70 dark:bg-slate-950/40 px-3 py-2 rounded-xl border border-slate-200/70 dark:border-slate-800">
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5">
          <span className="inline-flex items-center gap-1.5">
            <span className="font-mono font-bold text-rose-600 dark:text-rose-400">$12.345</span>
            <span>Gasto del día</span>
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="font-mono text-[10px] text-indigo-600/80 dark:text-indigo-300/80">
              Σ $98.765
            </span>
            <span>Acumulado del mes</span>
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-3.5 h-3.5 rounded border border-sky-300 dark:border-sky-700 bg-sky-50 dark:bg-sky-950/60 inline-block" />
            <span>Fin de semana (Sáb / Dom)</span>
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-3.5 h-3.5 rounded border border-amber-300 dark:border-amber-700 bg-amber-50 dark:bg-amber-950/60 inline-block" />
            <span>Festivo (Chile)</span>
          </span>
        </div>
        <span className="inline-flex items-center gap-1 text-[10px] text-slate-400">
          <Info className="w-3.5 h-3.5 shrink-0" />
          <span>Clic en cualquier día con gasto para ver detalle</span>
        </span>
      </div>

      {/* Empty State or Matrix Table */}
      {visibleMonths.length === 0 ? (
        <div className="p-10 text-center rounded-xl border border-dashed border-slate-200 dark:border-slate-800 space-y-2">
          <CalendarDays className="w-8 h-8 text-slate-300 dark:text-slate-700 mx-auto" />
          <p className="text-sm font-semibold text-slate-700 dark:text-slate-300">
            No hay gastos registrados en {selectedYear} para los filtros seleccionados
          </p>
          <p className="text-xs text-slate-400">
            Prueba cambiando el año, la categoría o el universo financiero (Cuentas Corrientes / Tarjetas de Crédito).
          </p>
        </div>
      ) : (
        <div
          tabIndex={0}
          role="region"
          aria-labelledby={captionId}
          className="overflow-auto max-h-[72vh] rounded-xl border border-slate-200 dark:border-slate-800 focus:outline-none focus:ring-2 focus:ring-indigo-500"
        >
          <table className="w-full border-separate border-spacing-0 text-right">
            <caption id={captionId} className="sr-only">
              Matriz de gastos diarios y acumulados mensuales del año {selectedYear}
            </caption>

            <thead className="sticky top-0 z-20">
              <tr>
                <th
                  scope="col"
                  className="sticky left-0 z-30 w-16 min-w-[64px] bg-slate-100 dark:bg-slate-900 border-b border-r border-slate-200 dark:border-slate-700 px-2.5 py-2.5 text-center text-[11px] font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300"
                >
                  Día
                </th>
                {visibleMonths.map((month) => {
                  const summary = monthSummaries[month.index];
                  return (
                    <th
                      key={month.index}
                      scope="col"
                      title={`${month.full} ${selectedYear} (${summary.daysInMonth} días)`}
                      className={`min-w-[132px] border-b border-r last:border-r-0 border-slate-200 dark:border-slate-700 px-2.5 py-2.5 text-center text-xs font-bold ${
                        summary.isCurrentMonth
                          ? 'bg-indigo-50 dark:bg-indigo-950 text-indigo-700 dark:text-indigo-200'
                          : 'bg-slate-100 dark:bg-slate-900 text-slate-700 dark:text-slate-200'
                      }`}
                    >
                      <div className="flex items-center justify-center gap-1">
                        <span>{month.full}</span>
                        {summary.isCurrentMonth && (
                          <span
                            className="w-1.5 h-1.5 rounded-full bg-indigo-500"
                            title="Mes actual"
                          />
                        )}
                      </div>
                      <div className="text-[9px] font-normal text-slate-400 dark:text-slate-500">
                        Día / Acum.
                      </div>
                    </th>
                  );
                })}
              </tr>
            </thead>

            <tbody>
              {DAYS.map((day) => {
                const isTodayRow = selectedYear === todayYear && day === todayDay;

                return (
                  <tr
                    key={day}
                    className={
                      isTodayRow
                        ? 'bg-indigo-50/30 dark:bg-indigo-950/20'
                        : 'hover:bg-slate-50/70 dark:hover:bg-slate-800/30'
                    }
                  >
                    {/* Sticky Day Row Header */}
                    <th
                      scope="row"
                      className={`sticky left-0 z-10 border-b border-r border-slate-200 dark:border-slate-800 px-2 py-1.5 text-center font-mono text-xs font-bold tabular-nums ${
                        isTodayRow
                          ? 'bg-indigo-100 dark:bg-indigo-950 text-indigo-700 dark:text-indigo-300'
                          : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-400'
                      }`}
                    >
                      {String(day).padStart(2, '0')}
                    </th>

                    {visibleMonths.map((month) => {
                      const cell = matrixByMonth[month.index][day - 1];
                      const isCurrentMonthCol = monthSummaries[month.index].isCurrentMonth;
                      const isTodayCell = isTodayRow && isCurrentMonthCol;

                      if (!cell.isValidDate) {
                        return (
                          <td
                            key={month.index}
                            className="border-b border-r last:border-r-0 border-slate-100 dark:border-slate-800/70 bg-slate-100/60 dark:bg-slate-950/70 px-2.5 py-1.5 text-center text-[10px] text-slate-300 dark:text-slate-700 select-none"
                            title={`No existe ${day} de ${month.full} ${selectedYear}`}
                          >
                            —
                          </td>
                        );
                      }

                      const hasSpend = cell.dailyAmount > 0;
                      const bgClass = getCellBackgroundClass(cell, isCurrentMonthCol);
                      const weekdayLabel = WEEKDAY_SHORT[cell.dayOfWeek];
                      const dayTypeSubtitle = cell.holidayName
                        ? `Festivo: ${cell.holidayName} (${weekdayLabel})`
                        : cell.dayKind === 'weekend'
                          ? `Fin de semana (${weekdayLabel})`
                          : weekdayLabel;

                      return (
                        <td
                          key={month.index}
                          onClick={() => {
                            if (hasSpend) setSelectedCell(cell);
                          }}
                          title={
                            hasSpend
                              ? `${weekdayLabel} ${day} de ${month.full} ${selectedYear} · ${dayTypeSubtitle}\nGasto día: ${formatCurrency(cell.dailyAmount)} (${cell.transactions.length} mov.)\nAcumulado mes: ${formatCurrency(cell.cumulativeAmount)}`
                              : cell.showCumulative
                                ? `${weekdayLabel} ${day} de ${month.full} ${selectedYear} · ${dayTypeSubtitle}\nSin gastos en el día\nAcumulado mes: ${formatCurrency(cell.cumulativeAmount)}`
                                : `${weekdayLabel} ${day} de ${month.full} ${selectedYear} · ${dayTypeSubtitle}\nSin gastos`
                          }
                          className={`border-b border-r last:border-r-0 border-slate-100 dark:border-slate-800/80 px-2.5 py-1.5 align-middle transition-colors ${bgClass} ${
                            hasSpend
                              ? 'cursor-pointer hover:ring-1 hover:ring-inset hover:ring-indigo-400 dark:hover:ring-indigo-500'
                              : ''
                          } ${isTodayCell ? 'ring-1 ring-inset ring-indigo-500' : ''}`}
                        >
                          <div className="flex items-start justify-between gap-2">
                            {/* Subtle non-working day badge on the left */}
                            <div className="shrink-0 pt-0.5">
                              {cell.dayKind === 'holiday' ? (
                                <span
                                  className="inline-block px-1 py-0.5 rounded text-[9px] font-bold uppercase leading-none bg-amber-200/80 dark:bg-amber-900/70 text-amber-800 dark:text-amber-200"
                                  title={cell.holidayName || 'Festivo'}
                                >
                                  Fest
                                </span>
                              ) : cell.dayKind === 'weekend' ? (
                                <span className="inline-block px-1 py-0.5 rounded text-[9px] font-semibold leading-none bg-sky-200/70 dark:bg-sky-900/60 text-sky-800 dark:text-sky-200">
                                  {weekdayLabel}
                                </span>
                              ) : null}
                            </div>

                            {/* Amounts on the right */}
                            <div className="flex flex-col items-end leading-tight ml-auto">
                              <span
                                className={`font-mono tabular-nums text-[11px] whitespace-nowrap ${
                                  hasSpend
                                    ? 'font-bold text-rose-600 dark:text-rose-400'
                                    : 'text-slate-300 dark:text-slate-700'
                                }`}
                              >
                                {hasSpend ? formatCurrency(cell.dailyAmount) : '·'}
                              </span>

                              <span
                                className={`font-mono tabular-nums text-[10px] whitespace-nowrap mt-0.5 ${
                                  cell.showCumulative
                                    ? 'text-slate-500 dark:text-indigo-300/75'
                                    : 'text-transparent select-none'
                                }`}
                              >
                                {cell.showCumulative ? `Σ ${formatCurrency(cell.cumulativeAmount)}` : '—'}
                              </span>
                            </div>
                          </div>
                        </td>
                      );
                    })}
                  </tr>
                );
              })}
            </tbody>

            {/* Sticky Column Footer: Gasto Total del Mes + Promedio por Día */}
            <tfoot className="sticky bottom-0 z-20">
              {/* Row 1: Gasto Total del Mes */}
              <tr>
                <th
                  scope="row"
                  className="sticky left-0 z-30 bg-slate-100 dark:bg-slate-800 border-t-2 border-b border-r border-slate-300 dark:border-slate-700 px-2 py-2.5 text-center text-[10px] font-extrabold uppercase tracking-wide text-slate-700 dark:text-slate-200 leading-tight"
                >
                  Total Mes
                </th>
                {visibleMonths.map((month) => {
                  const summary = monthSummaries[month.index];
                  return (
                    <td
                      key={month.index}
                      className={`border-t-2 border-b border-r last:border-r-0 border-slate-300 dark:border-slate-700 px-2.5 py-2.5 font-mono tabular-nums text-xs font-black whitespace-nowrap ${
                        summary.isCurrentMonth
                          ? 'bg-indigo-50 dark:bg-indigo-950 text-rose-600 dark:text-rose-300'
                          : 'bg-slate-100 dark:bg-slate-800 text-slate-900 dark:text-white'
                      }`}
                    >
                      {summary.total > 0 ? formatCurrency(summary.total) : '$0'}
                    </td>
                  );
                })}
              </tr>

              {/* Row 2: Promedio por Día */}
              <tr>
                <th
                  scope="row"
                  className="sticky left-0 z-30 bg-slate-50 dark:bg-slate-900 border-r border-slate-300 dark:border-slate-700 px-2 py-2 text-center text-[10px] font-bold uppercase tracking-wide text-indigo-700 dark:text-indigo-300 leading-tight"
                >
                  Prom. / Día
                </th>
                {visibleMonths.map((month) => {
                  const summary = monthSummaries[month.index];
                  return (
                    <td
                      key={month.index}
                      title={`Promedio diario de ${month.full}: ${formatCurrency(summary.total)} ÷ ${summary.divisorDays} ${
                        summary.isCurrentMonth ? 'días transcurridos' : 'días del mes'
                      }`}
                      className={`border-r last:border-r-0 border-slate-200 dark:border-slate-700 px-2.5 py-2 font-mono tabular-nums text-[11px] font-bold whitespace-nowrap ${
                        summary.isCurrentMonth
                          ? 'bg-indigo-50/90 dark:bg-indigo-950/90 text-indigo-700 dark:text-indigo-300'
                          : 'bg-slate-50 dark:bg-slate-900 text-indigo-600 dark:text-indigo-400'
                      }`}
                    >
                      <div>{formatCurrency(Math.round(summary.dailyAverage))}</div>
                      <div className="text-[9px] font-normal text-slate-400 dark:text-slate-500">
                        ÷ {summary.divisorDays}d
                      </div>
                    </td>
                  );
                })}
              </tr>
            </tfoot>
          </table>
        </div>
      )}

      {/* Day Detail Drill-down Modal */}
      {selectedCell && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-xs"
          onClick={() => setSelectedCell(null)}
        >
          <div
            className="w-full max-w-xl bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-2xl overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Modal Header */}
            <div className="flex items-start justify-between gap-3 p-4 sm:p-5 border-b border-slate-100 dark:border-slate-800">
              <div>
                <h3 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
                  <TrendingDown className="w-4 h-4 text-rose-500" />
                  <span>
                    Gastos del {WEEKDAY_SHORT[selectedCell.dayOfWeek]}{' '}
                    {String(selectedCell.day).padStart(2, '0')} de{' '}
                    {MONTHS[selectedCell.monthIndex].full} {selectedYear}
                  </span>
                </h3>
                {selectedCell.holidayName && (
                  <p className="text-[11px] font-semibold text-amber-600 dark:text-amber-400 mt-0.5">
                    Festivo: {selectedCell.holidayName}
                  </p>
                )}
                <div className="flex flex-wrap items-center gap-3 mt-1.5 text-xs">
                  <span className="font-mono font-bold text-rose-600 dark:text-rose-400">
                    Día: {formatCurrency(selectedCell.dailyAmount)}
                  </span>
                  <span className="text-slate-300 dark:text-slate-700">•</span>
                  <span className="font-mono font-semibold text-indigo-600 dark:text-indigo-400">
                    Acumulado mes: {formatCurrency(selectedCell.cumulativeAmount)}
                  </span>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setSelectedCell(null)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                aria-label="Cerrar detalle del día"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Modal Body */}
            <div className="max-h-[60vh] overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800">
              {selectedCell.transactions.map((tx) => {
                const displayDetail = getTransactionDisplayDetail(tx, creditCards, accounts);
                const txDate = dateMode === 'contable' ? tx.fechaContable : tx.fechaRegistro;
                return (
                  <div
                    key={tx.id}
                    className="flex items-center justify-between gap-3 px-4 sm:px-5 py-3 hover:bg-slate-50 dark:hover:bg-slate-800/40 transition-colors"
                  >
                    <div className="min-w-0 flex-1">
                      <p className="text-xs font-semibold text-slate-900 dark:text-slate-100 truncate">
                        {displayDetail}
                      </p>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate mt-0.5">
                        {tx.categoria || 'Sin Categoría'}
                        {tx.subcategoria ? ` › ${tx.subcategoria}` : ''} ·{' '}
                        {formatDateSpanish(txDate)}
                      </p>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <span className="font-mono tabular-nums text-xs font-bold text-rose-600 dark:text-rose-400">
                        -{formatCurrency(tx.monto)}
                      </span>
                      {tx.comprobanteUrl && onViewReceipt && (
                        <button
                          type="button"
                          onClick={() => onViewReceipt(tx)}
                          className="p-1.5 rounded-lg text-slate-500 hover:text-indigo-600 hover:bg-indigo-50 dark:hover:bg-indigo-950/60 transition-colors"
                          title="Ver comprobante"
                        >
                          <FileText className="w-3.5 h-3.5" />
                        </button>
                      )}
                      {onEditTransaction && (
                        <button
                          type="button"
                          onClick={() => {
                            setSelectedCell(null);
                            onEditTransaction(tx);
                          }}
                          className="p-1.5 rounded-lg text-slate-500 hover:text-indigo-600 hover:bg-indigo-50 dark:hover:bg-indigo-950/60 transition-colors"
                          title="Editar movimiento"
                        >
                          <Edit3 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
