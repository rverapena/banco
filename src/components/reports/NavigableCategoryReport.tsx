import React, { useState, useMemo } from 'react';
import { 
  TrendingDown, 
  TrendingUp, 
  PieChart as PieIcon, 
  ChevronRight, 
  ChevronLeft, 
  Layers, 
  Search, 
  ArrowLeft, 
  CheckCircle2, 
  FileText, 
  Edit3, 
  Tag, 
  Calendar, 
  Clock, 
  Wallet, 
  CreditCard as CreditCardIcon,
  Sparkles,
  Filter,
  BarChart2
} from 'lucide-react';
import { 
  Transaction, 
  Category, 
  DateFilterMode, 
  BankAccount, 
  CreditCard 
} from '../../types/finance';
import { formatCurrency, formatDateSpanish } from '../../context/FinanceContext';
import { InteractivePieChart, CHART_PALETTE } from './InteractivePieChart';
import { isReportIncome, isReportExpense, getTransactionDisplayDetail, ReportProductMode } from './reportUtils';

export interface NavigableCategoryReportProps {
  transactions: Transaction[];
  categories: Category[];
  dateMode: DateFilterMode;
  accounts: BankAccount[];
  creditCards: CreditCard[];
  selectedAccount?: string;
  productMode?: ReportProductMode;
  onEditTransaction?: (tx: Transaction) => void;
  onViewReceipt?: (tx: Transaction) => void;
  toggleTransactionStatus: (id: string) => void;
  getImputationLabel: (id: string) => string;
}

type AnalysisTab = 'egresos' | 'ingresos' | 'comparativo';

export const NavigableCategoryReport: React.FC<NavigableCategoryReportProps> = ({
  transactions,
  categories,
  dateMode,
  accounts,
  creditCards,
  selectedAccount = 'all',
  productMode = 'cuentas',
  onEditTransaction,
  onViewReceipt,
  toggleTransactionStatus,
  getImputationLabel,
}) => {
  // Navigation State
  const [activeTab, setActiveTab] = useState<AnalysisTab>('egresos');
  const [selectedCategory, setSelectedCategory] = useState<string | null>(null);
  const [selectedSubcategory, setSelectedSubcategory] = useState<string | null>(null);
  
  // Local transaction search inside drilled-down view
  const [categorySearchQuery, setCategorySearchQuery] = useState<string>('');

  // Reset drill-down when changing main tab
  const handleTabChange = (tab: AnalysisTab) => {
    setActiveTab(tab);
    setSelectedCategory(null);
    setSelectedSubcategory(null);
    setCategorySearchQuery('');
  };

  // 1. Separate transactions by nature using unified evaluation
  const expenseTransactions = useMemo(() => {
    return transactions.filter(t => isReportExpense(t, selectedAccount, accounts, creditCards, productMode));
  }, [transactions, selectedAccount, accounts, creditCards, productMode]);

  const incomeTransactions = useMemo(() => {
    return transactions.filter(t => isReportIncome(t, selectedAccount, accounts, productMode));
  }, [transactions, selectedAccount, accounts, productMode]);

  const totalExpense = useMemo(() => {
    return expenseTransactions.reduce((sum, t) => sum + t.monto, 0);
  }, [expenseTransactions]);

  const totalIncome = useMemo(() => {
    return incomeTransactions.reduce((sum, t) => sum + t.monto, 0);
  }, [incomeTransactions]);

  const netBalance = totalIncome - totalExpense;

  // Active dataset depending on selected tab
  const currentDataset = activeTab === 'ingresos' ? incomeTransactions : expenseTransactions;
  const currentTotal = activeTab === 'ingresos' ? totalIncome : totalExpense;

  // 2. Aggregate by Category for the current tab
  const categoriesAnalysis = useMemo(() => {
    const map: Record<string, { 
      total: number; 
      count: number; 
      subcategories: Record<string, { total: number; count: number }>;
      categoryConfig?: Category;
    }> = {};

    currentDataset.forEach(tx => {
      const catName = tx.categoria?.trim() || 'Sin Categoría';
      const subcatName = tx.subcategoria?.trim() || (tx.movementType === 'credito_pago' ? 'Pago Tarjeta' : 'Sin subcategoría');

      if (!map[catName]) {
        const catConfig = categories.find(c => c.name.toLowerCase() === catName.toLowerCase());
        map[catName] = { 
          total: 0, 
          count: 0, 
          subcategories: {},
          categoryConfig: catConfig
        };
      }

      map[catName].total += tx.monto;
      map[catName].count += 1;

      if (!map[catName].subcategories[subcatName]) {
        map[catName].subcategories[subcatName] = { total: 0, count: 0 };
      }
      map[catName].subcategories[subcatName].total += tx.monto;
      map[catName].subcategories[subcatName].count += 1;
    });

    const list = Object.entries(map).map(([name, data], idx) => {
      const percentage = currentTotal > 0 ? (data.total / currentTotal) * 100 : 0;
      const subList = Object.entries(data.subcategories)
        .map(([subName, subData]) => ({
          name: subName,
          total: subData.total,
          count: subData.count,
          percentageInCat: data.total > 0 ? (subData.total / data.total) * 100 : 0,
          percentageOverall: currentTotal > 0 ? (subData.total / currentTotal) * 100 : 0,
        }))
        .sort((a, b) => b.total - a.total);

      const color = data.categoryConfig?.color || CHART_PALETTE[idx % CHART_PALETTE.length];

      return {
        id: name,
        name,
        total: data.total,
        count: data.count,
        percentage,
        subcategories: subList,
        color,
        topSubcategory: subList[0] || null,
        averageTicket: data.count > 0 ? Math.round(data.total / data.count) : 0,
      };
    });

    return list.sort((a, b) => b.total - a.total);
  }, [currentDataset, currentTotal, categories]);

  // Data formatted for Category Interactive Pie Chart
  const categoryPieData = useMemo(() => {
    return categoriesAnalysis.map(cat => ({
      id: cat.id,
      label: cat.name,
      value: cat.total,
      color: cat.color,
      subCount: cat.subcategories.length,
    }));
  }, [categoriesAnalysis]);

  // Top category summary info
  const topCategory = categoriesAnalysis[0] || null;
  const averageTicketGlobal = currentDataset.length > 0 
    ? Math.round(currentTotal / currentDataset.length) 
    : 0;

  // Selected Category details for drill-down view
  const currentCategoryDetail = useMemo(() => {
    if (!selectedCategory) return null;
    return categoriesAnalysis.find(c => c.name === selectedCategory) || null;
  }, [selectedCategory, categoriesAnalysis]);

  // Data formatted for Subcategory Interactive Pie Chart of selected category
  const subcategoryPieData = useMemo(() => {
    if (!currentCategoryDetail) return [];
    return currentCategoryDetail.subcategories.map((sub, idx) => ({
      id: sub.name,
      label: sub.name,
      value: sub.total,
      color: CHART_PALETTE[idx % CHART_PALETTE.length],
      subCount: sub.count,
    }));
  }, [currentCategoryDetail]);

  // Transactions belonging to selected category and subcategory
  const drilledTransactions = useMemo(() => {
    if (!selectedCategory) return [];

    let list = currentDataset.filter(t => (t.categoria?.trim() || 'Sin Categoría') === selectedCategory);

    if (selectedSubcategory) {
      list = list.filter(t => {
        const subcat = t.subcategoria?.trim() || (t.movementType === 'credito_pago' ? 'Pago Tarjeta' : 'Sin subcategoría');
        return subcat === selectedSubcategory;
      });
    }

    if (categorySearchQuery.trim()) {
      const q = categorySearchQuery.toLowerCase();
      list = list.filter(t => {
        const imp = t.tipoImputacion ? getImputationLabel(t.tipoImputacion).toLowerCase() : '';
        const displayDetail = getTransactionDisplayDetail(t, creditCards, accounts).toLowerCase();
        return (
          t.detalle.toLowerCase().includes(q) ||
          displayDetail.includes(q) ||
          (t.subcategoria || '').toLowerCase().includes(q) ||
          imp.includes(q)
        );
      });
    }

    // Sort by date descending
    list.sort((a, b) => {
      const dateA = dateMode === 'contable' ? a.fechaContable : a.fechaRegistro;
      const dateB = dateMode === 'contable' ? b.fechaContable : b.fechaRegistro;
      return dateB.localeCompare(dateA);
    });

    return list;
  }, [currentDataset, selectedCategory, selectedSubcategory, categorySearchQuery, dateMode, getImputationLabel, creditCards, accounts]);

  return (
    <div className="space-y-6">
      {/* 1. Header Navigation Bar: Mode Selector & Breadcrumbs */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-4 shadow-sm space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          {/* Main Tabs: Egresos, Ingresos, Comparativo */}
          <div className="flex items-center gap-1.5 p-1 bg-slate-100 dark:bg-slate-800 rounded-xl self-start sm:self-auto">
            <button
              onClick={() => handleTabChange('egresos')}
              className={`flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold rounded-lg transition-all ${
                activeTab === 'egresos'
                  ? 'bg-rose-600 text-white shadow-sm'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <TrendingDown className="w-3.5 h-3.5" />
              <span>Gastos por Categoría</span>
            </button>

            <button
              onClick={() => handleTabChange('ingresos')}
              className={`flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold rounded-lg transition-all ${
                activeTab === 'ingresos'
                  ? 'bg-emerald-600 text-white shadow-sm'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <TrendingUp className="w-3.5 h-3.5" />
              <span>Ingresos por Categoría</span>
            </button>

            <button
              onClick={() => handleTabChange('comparativo')}
              className={`flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold rounded-lg transition-all ${
                activeTab === 'comparativo'
                  ? 'bg-indigo-600 text-white shadow-sm'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <Layers className="w-3.5 h-3.5" />
              <span>Balance Global</span>
            </button>
          </div>

          <div className="text-[11px] text-slate-500 dark:text-slate-400 flex items-center gap-1.5 font-mono">
            <Calendar className="w-3 h-3 text-indigo-500" />
            <span>Criterio: <strong className="text-slate-900 dark:text-white uppercase">{dateMode}</strong></span>
          </div>
        </div>

        {/* Dynamic Breadcrumb Trail with Fast Navigation */}
        <div className="flex items-center gap-2 text-xs pt-2 border-t border-slate-100 dark:border-slate-800 flex-wrap">
          <button
            onClick={() => {
              setSelectedCategory(null);
              setSelectedSubcategory(null);
            }}
            className={`font-semibold flex items-center gap-1 transition-colors ${
              !selectedCategory 
                ? 'text-indigo-600 dark:text-indigo-400' 
                : 'text-slate-500 hover:text-indigo-600 dark:text-slate-400'
            }`}
          >
            <PieIcon className="w-3.5 h-3.5" />
            <span>Todas las Categorías ({activeTab === 'ingresos' ? 'Ingresos' : 'Gastos'})</span>
          </button>

          {selectedCategory && (
            <>
              <ChevronRight className="w-3.5 h-3.5 text-slate-400 shrink-0" />
              <button
                onClick={() => setSelectedSubcategory(null)}
                className={`font-semibold px-2 py-0.5 rounded-md transition-colors ${
                  !selectedSubcategory 
                    ? 'bg-indigo-50 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-300' 
                    : 'text-slate-600 hover:text-indigo-600 dark:text-slate-300'
                }`}
              >
                {selectedCategory}
              </button>
            </>
          )}

          {selectedSubcategory && (
            <>
              <ChevronRight className="w-3.5 h-3.5 text-slate-400 shrink-0" />
              <span className="font-bold px-2 py-0.5 rounded-md bg-indigo-600 text-white shadow-xs">
                {selectedSubcategory}
              </span>
            </>
          )}

          {selectedCategory && (
            <button
              onClick={() => {
                if (selectedSubcategory) {
                  setSelectedSubcategory(null);
                } else {
                  setSelectedCategory(null);
                }
              }}
              className="ml-auto px-2.5 py-1 text-[11px] font-semibold text-indigo-600 dark:text-indigo-400 hover:bg-indigo-50 dark:hover:bg-slate-800 rounded-lg transition-colors flex items-center gap-1"
            >
              <ArrowLeft className="w-3 h-3" />
              <span>{selectedSubcategory ? `Volver a ${selectedCategory}` : 'Volver a todas'}</span>
            </button>
          )}
        </div>
      </div>

      {/* ======================================================== */}
      {/* VISTA A: COMPARATIVO GLOBAL (Ingresos vs Gastos)          */}
      {/* ======================================================== */}
      {activeTab === 'comparativo' && (
        <div className="space-y-6">
          {/* Top Balance Summary Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="bg-white dark:bg-slate-900 p-5 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm">
              <span className="text-xs font-semibold text-slate-500 dark:text-slate-400 block mb-1">
                Total Ingresos Evaluados
              </span>
              <p className="text-2xl font-black text-emerald-600 dark:text-emerald-400 font-mono tabular-nums">
                +{formatCurrency(totalIncome)}
              </p>
              <span className="text-[11px] text-slate-400 mt-1 block">
                {incomeTransactions.length} registros de abono
              </span>
            </div>

            <div className="bg-white dark:bg-slate-900 p-5 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm">
              <span className="text-xs font-semibold text-slate-500 dark:text-slate-400 block mb-1">
                Total Gastos Evaluados
              </span>
              <p className="text-2xl font-black text-rose-600 dark:text-rose-400 font-mono tabular-nums">
                -{formatCurrency(totalExpense)}
              </p>
              <span className="text-[11px] text-slate-400 mt-1 block">
                {expenseTransactions.length} cargos y consumos
              </span>
            </div>

            <div className="bg-white dark:bg-slate-900 p-5 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm">
              <div className="flex items-center justify-between mb-1">
                <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                  Flujo Neto Resultante
                </span>
                <span className={`text-[10px] font-bold px-1.5 py-0.5 rounded ${
                  netBalance >= 0 
                    ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300' 
                    : 'bg-rose-100 text-rose-800 dark:bg-rose-950 dark:text-rose-300'
                }`}>
                  {netBalance >= 0 ? 'Superávit' : 'Déficit'}
                </span>
              </div>
              <p className={`text-2xl font-black font-mono tabular-nums ${
                netBalance >= 0 ? 'text-slate-900 dark:text-white' : 'text-rose-600 dark:text-rose-400'
              }`}>
                {netBalance >= 0 ? '+' : ''}{formatCurrency(netBalance)}
              </p>
              <span className="text-[11px] text-slate-400 mt-1 block">
                {totalIncome > 0 ? `Tasa de ahorro: ${Math.round((netBalance / totalIncome) * 100)}%` : 'Sin ingresos'}
              </span>
            </div>
          </div>

          {/* Dual Pie Charts side by side */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Expense Pie */}
            <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-5 shadow-sm space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
                  <TrendingDown className="w-4 h-4 text-rose-500" />
                  <span>Distribución de Gastos por Categoría</span>
                </h3>
                <button
                  onClick={() => handleTabChange('egresos')}
                  className="text-xs font-semibold text-rose-600 dark:text-rose-400 hover:underline flex items-center gap-1"
                >
                  <span>Explorar en detalle</span>
                  <ChevronRight className="w-3.5 h-3.5" />
                </button>
              </div>

              <InteractivePieChart
                data={categoryPieData}
                type="egreso"
                size={240}
                maxSlices={5}
                onSelectSlice={(id) => {
                  setActiveTab('egresos');
                  setSelectedCategory(id);
                }}
              />
            </div>

            {/* Income Pie */}
            <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-5 shadow-sm space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
                  <TrendingUp className="w-4 h-4 text-emerald-500" />
                  <span>Distribución de Ingresos por Categoría</span>
                </h3>
                <button
                  onClick={() => handleTabChange('ingresos')}
                  className="text-xs font-semibold text-emerald-600 dark:text-emerald-400 hover:underline flex items-center gap-1"
                >
                  <span>Explorar en detalle</span>
                  <ChevronRight className="w-3.5 h-3.5" />
                </button>
              </div>

              <InteractivePieChart
                data={categoryPieData}
                type="ingreso"
                size={240}
                maxSlices={5}
                onSelectSlice={(id) => {
                  setActiveTab('ingresos');
                  setSelectedCategory(id);
                }}
              />
            </div>
          </div>
        </div>
      )}

      {/* ======================================================== */}
      {/* VISTA B: NIVEL 1 - TODAS LAS CATEGORÍAS (Gastos o Ingresos)*/}
      {/* ======================================================== */}
      {activeTab !== 'comparativo' && !selectedCategory && (
        <div className="space-y-6">
          {/* Key Metric Highlights */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <div className="bg-white dark:bg-slate-900 p-4 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm">
              <span className="text-slate-400 text-[11px] font-semibold block mb-1">
                {activeTab === 'ingresos' ? 'Ingreso Total Evaluado' : 'Gasto Total Evaluado'}
              </span>
              <p className={`text-xl font-bold font-mono tabular-nums ${
                activeTab === 'ingresos' ? 'text-emerald-600 dark:text-emerald-400' : 'text-slate-900 dark:text-white'
              }`}>
                {formatCurrency(currentTotal)}
              </p>
              <span className="text-[10px] text-slate-400 mt-0.5 block">
                {currentDataset.length} movimientos
              </span>
            </div>

            <div className="bg-white dark:bg-slate-900 p-4 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm">
              <span className="text-slate-400 text-[11px] font-semibold block mb-1">
                Categoría Mayoritaria
              </span>
              <p className="text-sm font-bold text-slate-900 dark:text-white truncate">
                {topCategory ? topCategory.name : 'N/A'}
              </p>
              <span className="text-[11px] font-mono font-bold text-indigo-600 dark:text-indigo-400 mt-0.5 block">
                {topCategory ? `${topCategory.percentage.toFixed(1)}% (${formatCurrency(topCategory.total)})` : '-'}
              </span>
            </div>

            <div className="bg-white dark:bg-slate-900 p-4 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm">
              <span className="text-slate-400 text-[11px] font-semibold block mb-1">
                Ticket Promedio
              </span>
              <p className="text-xl font-bold font-mono text-slate-900 dark:text-white tabular-nums">
                {formatCurrency(averageTicketGlobal)}
              </p>
              <span className="text-[10px] text-slate-400 mt-0.5 block">
                Por transacción
              </span>
            </div>

            <div className="bg-white dark:bg-slate-900 p-4 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm">
              <span className="text-slate-400 text-[11px] font-semibold block mb-1">
                Categorías Activas
              </span>
              <p className="text-xl font-bold font-mono text-indigo-600 dark:text-indigo-400 tabular-nums">
                {categoriesAnalysis.length}
              </p>
              <span className="text-[10px] text-slate-400 mt-0.5 block">
                Con registros en el período
              </span>
            </div>
          </div>

          {/* Gráfico Torta con Categorías Más Importantes */}
          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-5 shadow-sm space-y-3">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-2">
              <div>
                <h2 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
                  <PieIcon className="w-5 h-5 text-indigo-500" />
                  <span>
                    Gráfico Torta: Categorías Más Importantes de {activeTab === 'ingresos' ? 'Ingresos' : 'Gastos'}
                  </span>
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Agrupa visualmente los rubros más significativos y permite navegar en profundidad con un clic
                </p>
              </div>
            </div>

            <InteractivePieChart
              data={categoryPieData}
              type={activeTab === 'ingresos' ? 'ingreso' : 'egreso'}
              size={270}
              maxSlices={6}
              onSelectSlice={(id) => {
                setSelectedCategory(id);
                setSelectedSubcategory(null);
              }}
            />
          </div>

          {/* Lista Navegable Completa de Categorías */}
          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-5 shadow-sm space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
                  <BarChart2 className="w-4 h-4 text-indigo-500" />
                  <span>Ranking Detallado de Categorías ({categoriesAnalysis.length})</span>
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Haz clic en cualquier categoría para abrir su gráfico de subcategorías y movimientos
                </p>
              </div>
            </div>

            {categoriesAnalysis.length === 0 ? (
              <div className="py-8 text-center text-xs text-slate-400 border border-dashed border-slate-200 dark:border-slate-800 rounded-xl">
                No se registran {activeTab === 'ingresos' ? 'ingresos' : 'gastos'} en este período con los filtros activos.
              </div>
            ) : (
              <div className="space-y-2.5">
                {categoriesAnalysis.map((cat, idx) => {
                  return (
                    <div
                      key={cat.id}
                      onClick={() => {
                        setSelectedCategory(cat.name);
                        setSelectedSubcategory(null);
                      }}
                      className="p-3.5 rounded-xl border border-slate-100 dark:border-slate-800/80 bg-slate-50/50 dark:bg-slate-950/30 hover:border-indigo-300 dark:hover:border-indigo-700/60 hover:bg-indigo-50/20 dark:hover:bg-slate-800/30 transition-all cursor-pointer group space-y-2"
                    >
                      {/* Top line: Rank, Name, Subcount, Amount, Percentage */}
                      <div className="flex items-center justify-between gap-3">
                        <div className="flex items-center gap-2.5 min-w-0">
                          <span className="w-5 h-5 rounded-md flex items-center justify-center text-[10px] font-bold font-mono bg-slate-200 dark:bg-slate-800 text-slate-700 dark:text-slate-300">
                            #{idx + 1}
                          </span>
                          <span
                            className="w-3 h-3 rounded-md shrink-0 shadow-xs"
                            style={{ backgroundColor: cat.color }}
                          />
                          <div className="min-w-0">
                            <h4 className="text-xs font-bold text-slate-900 dark:text-white group-hover:text-indigo-600 dark:group-hover:text-indigo-400 transition-colors truncate">
                              {cat.name}
                            </h4>
                            <span className="text-[10px] text-slate-400 block truncate">
                              {cat.subcategories.length} {cat.subcategories.length === 1 ? 'subcategoría' : 'subcategorías'} · {cat.count} movimientos
                            </span>
                          </div>
                        </div>

                        <div className="flex items-center gap-3 shrink-0 text-right">
                          <div>
                            <span className="font-mono font-bold text-xs sm:text-sm text-slate-900 dark:text-white tabular-nums block">
                              {formatCurrency(cat.total)}
                            </span>
                            <span 
                              className="text-[10px] font-bold font-mono block"
                              style={{ color: cat.color }}
                            >
                              {cat.percentage.toFixed(1)}% del total
                            </span>
                          </div>

                          <div className="px-2 py-1 rounded-lg bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 group-hover:bg-indigo-600 group-hover:text-white group-hover:border-indigo-600 transition-all text-xs font-semibold flex items-center gap-1 shadow-2xs">
                            <span className="hidden sm:inline">Explorar</span>
                            <ChevronRight className="w-3.5 h-3.5" />
                          </div>
                        </div>
                      </div>

                      {/* Visual progress bar */}
                      <div className="w-full h-1.5 bg-slate-200 dark:bg-slate-800 rounded-full overflow-hidden">
                        <div
                          className="h-full rounded-full transition-all duration-300"
                          style={{ 
                            width: `${Math.min(100, Math.max(2, cat.percentage))}%`,
                            backgroundColor: cat.color 
                          }}
                        />
                      </div>

                      {/* Bottom mini-preview of top subcategories */}
                      {cat.subcategories.length > 0 && (
                        <div className="flex items-center gap-1.5 text-[10px] text-slate-500 dark:text-slate-400 pt-0.5 overflow-x-auto">
                          <span className="font-semibold text-slate-400">Principales:</span>
                          {cat.subcategories.slice(0, 3).map((sub, sIdx) => (
                            <span 
                              key={sub.name}
                              className="px-1.5 py-0.5 bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded text-slate-600 dark:text-slate-300 shrink-0"
                            >
                              {sub.name} ({sub.percentageInCat.toFixed(0)}%)
                            </span>
                          ))}
                          {cat.subcategories.length > 3 && (
                            <span className="text-slate-400 shrink-0">
                              +{cat.subcategories.length - 3} más
                            </span>
                          )}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}

      {/* ======================================================== */}
      {/* VISTA C: NIVEL 2 - CATEGORÍA DRILL-DOWN & SUBCATEGORÍAS  */}
      {/* ======================================================== */}
      {activeTab !== 'comparativo' && selectedCategory && currentCategoryDetail && (
        <div className="space-y-6">
          {/* Category Banner Card */}
          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-5 shadow-sm space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <span
                  className="w-10 h-10 rounded-2xl flex items-center justify-center text-white shadow-sm font-bold text-sm"
                  style={{ backgroundColor: currentCategoryDetail.color }}
                >
                  <Tag className="w-5 h-5" />
                </span>

                <div>
                  <div className="flex items-center gap-2">
                    <h2 className="text-lg font-bold text-slate-900 dark:text-white">
                      {currentCategoryDetail.name}
                    </h2>
                    <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300 border border-indigo-200 dark:border-indigo-800">
                      {activeTab === 'ingresos' ? 'Ingreso' : 'Gasto'}
                    </span>
                  </div>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Desglose analítico de subcategorías y detalle de transacciones asociadas
                  </p>
                </div>
              </div>

              {/* Quick back action */}
              <button
                onClick={() => {
                  setSelectedCategory(null);
                  setSelectedSubcategory(null);
                }}
                className="px-3 py-1.5 bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 self-start sm:self-auto"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>Volver a Categorías</span>
              </button>
            </div>

            {/* Quick Metrics for this Category */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-3 border-t border-slate-100 dark:border-slate-800">
              <div className="p-3 bg-slate-50 dark:bg-slate-950/50 rounded-xl">
                <span className="text-[10px] font-semibold text-slate-400 block">Total en Categoría</span>
                <span className="text-sm sm:text-base font-bold font-mono text-slate-900 dark:text-white tabular-nums">
                  {formatCurrency(currentCategoryDetail.total)}
                </span>
              </div>

              <div className="p-3 bg-slate-50 dark:bg-slate-950/50 rounded-xl">
                <span className="text-[10px] font-semibold text-slate-400 block">% del Presupuesto</span>
                <span className="text-sm sm:text-base font-bold font-mono text-indigo-600 dark:text-indigo-400 tabular-nums">
                  {currentCategoryDetail.percentage.toFixed(1)}%
                </span>
              </div>

              <div className="p-3 bg-slate-50 dark:bg-slate-950/50 rounded-xl">
                <span className="text-[10px] font-semibold text-slate-400 block">N° de Movimientos</span>
                <span className="text-sm sm:text-base font-bold font-mono text-slate-900 dark:text-white tabular-nums">
                  {currentCategoryDetail.count}
                </span>
              </div>

              <div className="p-3 bg-slate-50 dark:bg-slate-950/50 rounded-xl">
                <span className="text-[10px] font-semibold text-slate-400 block">Ticket Promedio</span>
                <span className="text-sm sm:text-base font-bold font-mono text-slate-900 dark:text-white tabular-nums">
                  {formatCurrency(currentCategoryDetail.averageTicket)}
                </span>
              </div>
            </div>
          </div>

          {/* Gráfico Torta de Subcategorías de esta Categoría */}
          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-5 shadow-sm space-y-4">
            <div>
              <h3 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
                <PieIcon className="w-5 h-5 text-indigo-500" />
                <span>Gráfico Torta: Subcategorías de "{currentCategoryDetail.name}"</span>
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Distribución porcentual del gasto entre las distintas subcategorías. Toca una tajada o botón para filtrar.
              </p>
            </div>

            <InteractivePieChart
              data={subcategoryPieData}
              type={activeTab === 'ingresos' ? 'ingreso' : 'egreso'}
              size={260}
              maxSlices={6}
              selectedId={selectedSubcategory}
              onSelectSlice={(subId) => {
                if (selectedSubcategory === subId) {
                  setSelectedSubcategory(null);
                } else {
                  setSelectedSubcategory(subId);
                }
              }}
            />
          </div>

          {/* Subcategory Filter Pills */}
          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-4 shadow-sm space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
                <Filter className="w-3.5 h-3.5 text-indigo-500" />
                <span>Filtrar por Subcategoría</span>
              </span>
              {selectedSubcategory && (
                <button
                  onClick={() => setSelectedSubcategory(null)}
                  className="text-xs text-indigo-600 dark:text-indigo-400 font-semibold hover:underline"
                >
                  Ver todas las subcategorías
                </button>
              )}
            </div>

            <div className="flex items-center gap-2 flex-wrap">
              <button
                onClick={() => setSelectedSubcategory(null)}
                className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition-all ${
                  !selectedSubcategory
                    ? 'bg-indigo-600 text-white shadow-sm'
                    : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
                }`}
              >
                Todas ({currentCategoryDetail.count})
              </button>

              {currentCategoryDetail.subcategories.map(sub => (
                <button
                  key={sub.name}
                  onClick={() => setSelectedSubcategory(sub.name === selectedSubcategory ? null : sub.name)}
                  className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition-all flex items-center gap-1.5 ${
                    selectedSubcategory === sub.name
                      ? 'bg-indigo-600 text-white shadow-sm'
                      : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
                  }`}
                >
                  <span>{sub.name}</span>
                  <span className="font-mono text-[11px] opacity-80">
                    ({formatCurrency(sub.total)})
                  </span>
                </button>
              ))}
            </div>
          </div>

          {/* Drilled Transactions List within Category */}
          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-4 sm:p-5 shadow-sm space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-100 dark:border-slate-800">
              <div>
                <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
                  <FileText className="w-4 h-4 text-indigo-500" />
                  <span>
                    Transacciones en {selectedSubcategory ? `"${selectedCategory} > ${selectedSubcategory}"` : `"${selectedCategory}"`}
                  </span>
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  {drilledTransactions.length} registros que componen este rubro en el período evaluado
                </p>
              </div>

              {/* Inner search query */}
              <div className="relative w-full sm:w-64">
                <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                <input
                  type="text"
                  placeholder="Buscar en este rubro..."
                  value={categorySearchQuery}
                  onChange={e => setCategorySearchQuery(e.target.value)}
                  className="w-full pl-8 pr-3 py-1.5 bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-xl text-xs font-medium focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
              </div>
            </div>

            {drilledTransactions.length === 0 ? (
              <div className="py-8 text-center text-xs text-slate-400 border border-dashed border-slate-200 dark:border-slate-800 rounded-xl">
                No se encontraron transacciones con los filtros actuales en esta subcategoría.
              </div>
            ) : (
              <div className="space-y-2">
                {drilledTransactions.map((tx, idx) => {
                  const acc = accounts.find(a => a.id === tx.accountId);
                  const card = creditCards.find(c => c.id === tx.creditCardId);
                  const accountLabel = card ? `${card.bankName} (${card.cardName})` : (acc ? `${acc.bankName} - ${acc.accountName}` : 'Sin cuenta');
                  const primaryDate = dateMode === 'contable' ? tx.fechaContable : tx.fechaRegistro;
                  const isIncome = isReportIncome(tx, selectedAccount, accounts, productMode);
                  const displayTitle = getTransactionDisplayDetail(tx, creditCards, accounts);
                  const subcatLabel = tx.subcategoria?.trim() || (tx.movementType === 'credito_pago' ? 'Pago Tarjeta' : 'Sin subcategoría');

                  return (
                    <div
                      key={tx.id}
                      className="p-3 rounded-xl border border-slate-100 dark:border-slate-800/80 bg-slate-50/40 dark:bg-slate-950/20 hover:bg-slate-100/40 dark:hover:bg-slate-800/30 transition-colors space-y-2"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <span className="text-[10px] font-mono text-slate-400">#{idx + 1}</span>
                            <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300 border border-indigo-200 dark:border-indigo-800">
                              {subcatLabel}
                            </span>
                            {tx.movementType === 'credito_pago' && (
                              <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-cyan-50 dark:bg-cyan-950/60 text-cyan-700 dark:text-cyan-300 border border-cyan-200 dark:border-cyan-800">
                                Pago Tarjeta
                              </span>
                            )}
                            {tx.movementType === 'credito_compra' && (
                              <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300 border border-indigo-200 dark:border-indigo-800">
                                Crédito Compra
                              </span>
                            )}
                            {tx.tipoImputacion && (
                              <span className="text-[10px] text-slate-500 dark:text-slate-400">
                                · {getImputationLabel(tx.tipoImputacion)}
                              </span>
                            )}
                          </div>

                          <h4 className="text-xs font-bold text-slate-900 dark:text-white mt-1 break-words">
                            {displayTitle}
                          </h4>
                        </div>

                        <div className="text-right shrink-0">
                          <span className={`font-mono font-bold text-sm tabular-nums block ${
                            isIncome ? 'text-emerald-600 dark:text-emerald-400' : 'text-slate-900 dark:text-white'
                          }`}>
                            {isIncome ? '+' : '-'}{formatCurrency(tx.monto)}
                          </span>

                          <button
                            type="button"
                            onClick={() => toggleTransactionStatus(tx.id)}
                            className={`text-[9px] font-semibold px-1.5 py-0.5 rounded transition-colors mt-0.5 inline-block ${
                              tx.estado === 'vigente'
                                ? 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800'
                                : 'bg-amber-50 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300 border border-amber-200 dark:border-amber-800'
                            }`}
                          >
                            {tx.estado === 'vigente' ? '✓ Vigente' : '⏳ Borrador'}
                          </button>
                        </div>
                      </div>

                      {/* Footer line: Account, Dates, Actions */}
                      <div className="flex items-center justify-between text-[11px] text-slate-400 pt-1 border-t border-slate-100 dark:border-slate-800/60 flex-wrap gap-2">
                        <div className="flex items-center gap-2">
                          <span className="truncate max-w-[140px] text-slate-600 dark:text-slate-300">
                            {accountLabel}
                          </span>
                          <span>·</span>
                          <span className="font-mono text-indigo-600 dark:text-indigo-400 font-semibold">
                            {formatDateSpanish(primaryDate)}
                            {dateMode === 'registro' && tx.horaRegistro ? ` ${tx.horaRegistro}` : ''}
                          </span>
                        </div>

                        <div className="flex items-center gap-1.5 ml-auto">
                          {tx.comprobanteUrl && onViewReceipt && (
                            <button
                              type="button"
                              onClick={() => onViewReceipt(tx)}
                              className="px-2 py-0.5 text-indigo-600 dark:text-indigo-400 bg-indigo-50 dark:bg-indigo-950/60 rounded font-semibold flex items-center gap-1 text-[10px]"
                            >
                              <FileText className="w-3 h-3" />
                              <span>Comprobante</span>
                            </button>
                          )}

                          {onEditTransaction && (
                            <button
                              type="button"
                              onClick={() => onEditTransaction(tx)}
                              className="px-2 py-0.5 text-slate-600 dark:text-slate-300 bg-slate-100 dark:bg-slate-800 rounded font-semibold flex items-center gap-1 text-[10px]"
                            >
                              <Edit3 className="w-3 h-3" />
                              <span>Editar</span>
                            </button>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
