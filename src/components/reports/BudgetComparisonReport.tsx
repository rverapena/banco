import React, { useState, useEffect, useMemo } from 'react';
import {
  Target,
  Calendar,
  Plus,
  Edit3,
  ChevronDown,
  ChevronRight,
  ChevronLeft,
  AlertTriangle,
  CheckCircle2,
  XCircle,
  HelpCircle,
  RefreshCw,
  Tag,
  FileText,
  ArrowUpDown,
  SlidersHorizontal,
  Layers,
  Check,
  X
} from 'lucide-react';
import {
  Category,
  DateFilterMode,
  PeriodFilter,
  SubcategoryBudget,
  Transaction
} from '../../types/finance';
import {
  formatCurrency,
  formatDateSpanish,
  getTodayStr,
  useFinance
} from '../../context/FinanceContext';
import { api } from '../../services/api';
import { useToast } from '../../context/ToastContext';
import { NumericInput } from '../common/NumericInput';
import {
  BudgetManagerModal,
  CostCategoryStructure,
  formatMonthLabel,
  getPreviousYearMonth
} from './BudgetManagerModal';
import { ReportProductMode } from './reportUtils';

interface BudgetComparisonReportProps {
  period: PeriodFilter;
  dateMode: DateFilterMode;
  selectedAccount: string;
  selectedStatus: string;
  productMode?: ReportProductMode;
  onEditTransaction?: (tx: Transaction) => void;
  onViewReceipt?: (tx: Transaction) => void;
}

type ComplianceFilter = 'all' | 'with_budget' | 'exceeded' | 'warning' | 'unbudgeted_spend';
type ComparisonSort = 'real_desc' | 'budget_desc' | 'pct_desc' | 'variance_asc' | 'name_asc';

function shiftYearMonth(ym: string, deltaMonths: number): string {
  const parts = (ym || '').split('-').map(Number);
  const year = parts[0] || new Date().getFullYear();
  const month = (parts[1] || 1) - 1;
  const d = new Date(year, month + deltaMonths, 1);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
}

export const BudgetComparisonReport: React.FC<BudgetComparisonReportProps> = ({
  period,
  dateMode,
  selectedAccount,
  selectedStatus,
  productMode = 'cuentas',
  onEditTransaction,
  onViewReceipt,
}) => {
  const { transactions, categories, accounts, creditCards } = useFinance();
  const { showSuccess, showError } = useToast();

  const currentYM = getTodayStr().slice(0, 7);
  const prevYM = getPreviousYearMonth(currentYM);

  const [budgetMonth, setBudgetMonth] = useState<string>(() =>
    period === 'prev_month' ? prevYM : currentYM
  );

  // Sync budgetMonth when top period filter changes between current_month and prev_month
  useEffect(() => {
    if (period === 'current_month') {
      setBudgetMonth(currentYM);
    } else if (period === 'prev_month') {
      setBudgetMonth(prevYM);
    }
  }, [period, currentYM, prevYM]);

  const [budgets, setBudgets] = useState<SubcategoryBudget[]>([]);
  const [isLoadingBudgets, setIsLoadingBudgets] = useState<boolean>(true);
  const [isManagerOpen, setIsManagerOpen] = useState<boolean>(false);
  const [focusCategoryForModal, setFocusCategoryForModal] = useState<string | null>(null);

  // Expandable state for categories and subcategory transaction drill-downs
  const [expandedCategories, setExpandedCategories] = useState<Record<string, boolean>>({});
  const [expandedSubcatTxs, setExpandedSubcatTxs] = useState<Record<string, boolean>>({});

  // Inline quick-edit for a single subcategory
  const [inlineEditKey, setInlineEditKey] = useState<string | null>(null);
  const [inlineEditVal, setInlineEditVal] = useState<string>('');
  const [isSavingInline, setIsSavingInline] = useState<boolean>(false);

  // Report controls
  const [complianceFilter, setComplianceFilter] = useState<ComplianceFilter>('all');
  const [sortBy, setSortBy] = useState<ComparisonSort>('real_desc');

  const fetchMonthBudgets = async (targetMonth: string) => {
    try {
      setIsLoadingBudgets(true);
      const res = await api.budgets.getByMonth(targetMonth);
      if (res.success && Array.isArray(res.data)) {
        setBudgets(res.data);
      } else {
        setBudgets([]);
      }
    } catch (err: any) {
      console.warn('Error al cargar presupuestos desde BigQuery:', err);
      setBudgets([]);
    } finally {
      setIsLoadingBudgets(false);
    }
  };

  useEffect(() => {
    fetchMonthBudgets(budgetMonth);
  }, [budgetMonth]);

  // Identify income-only categories so they are strictly excluded
  const incomeCategoryNames = useMemo(() => {
    const set = new Set<string>();
    categories.forEach(c => {
      if (c.type === 'ingreso' && c.name) {
        set.add(c.name.trim().toLowerCase());
      }
    });
    return set;
  }, [categories]);

  // Filter cost transactions for the selected budgetMonth and active productMode
  const monthCostTransactions = useMemo(() => {
    return transactions.filter(tx => {
      // Strictly separate Cuentas Corrientes ('egreso') vs Tarjetas de Crédito ('credito_compra')
      if (productMode === 'cuentas') {
        if (tx.movementType !== 'egreso') return false;
      } else {
        if (tx.movementType !== 'credito_compra') return false;
      }

      // Exclude transactions belonging to an explicitly income category
      const catLower = (tx.categoria || '').trim().toLowerCase();
      if (catLower && incomeCategoryNames.has(catLower)) {
        return false;
      }

      // Status filter
      if (selectedStatus !== 'all' && tx.estado !== selectedStatus) {
        return false;
      }

      // Account / Card filter within active productMode
      if (selectedAccount !== 'all') {
        const acc = accounts.find(a => a.id === tx.accountId);
        const card = creditCards.find(c => c.id === tx.creditCardId);

        if (selectedAccount.startsWith('bank:')) {
          const targetBank = selectedAccount.replace('bank:', '').trim().toLowerCase();
          if (productMode === 'tarjetas') {
            if ((card?.bankName || '').trim().toLowerCase() !== targetBank) return false;
          } else {
            if ((acc?.bankName || '').trim().toLowerCase() !== targetBank) return false;
          }
        } else {
          if (productMode === 'tarjetas') {
            if (tx.creditCardId !== selectedAccount) return false;
          } else {
            if (tx.accountId !== selectedAccount) return false;
          }
        }
      }

      // Month match based on active dateMode
      const rawDate = (dateMode === 'contable'
        ? (tx.fechaContable || tx.fechaRegistro || '')
        : (tx.fechaRegistro || tx.fechaContable || '')
      ).trim().split('T')[0];

      return rawDate.startsWith(budgetMonth);
    });
  }, [transactions, incomeCategoryNames, selectedStatus, selectedAccount, productMode, accounts, creditCards, dateMode, budgetMonth]);

  // Build complete Cost Categories + Subcategories catalog (only cost categories)
  const costCategories = useMemo<CostCategoryStructure[]>(() => {
    const catMap = new Map<
      string,
      { name: string; color: string; isFavorite: boolean; subSet: Set<string>; subList: string[] }
    >();

    const ensureCategory = (rawName: string, color = '#6366F1', isFavorite = false) => {
      const cleanName = (rawName || 'Sin Categoría').trim();
      const key = cleanName.toLowerCase();
      if (incomeCategoryNames.has(key)) return null;
      if (!catMap.has(key)) {
        catMap.set(key, {
          name: cleanName,
          color,
          isFavorite,
          subSet: new Set<string>(),
          subList: [],
        });
      }
      return catMap.get(key)!;
    };

    const ensureSubcategory = (catEntry: { subSet: Set<string>; subList: string[] }, rawSub: string) => {
      const cleanSub = (rawSub || 'General / Sin Subcategoría').trim();
      const subKey = cleanSub.toLowerCase();
      if (!catEntry.subSet.has(subKey)) {
        catEntry.subSet.add(subKey);
        catEntry.subList.push(cleanSub);
      }
    };

    // 1. From configured cost categories (type === 'egreso' or 'ambos')
    categories
      .filter(c => c.type === 'egreso' || c.type === 'ambos')
      .forEach(c => {
        const entry = ensureCategory(c.name, c.color || '#6366F1', Boolean(c.isFavorite));
        if (entry) {
          (c.subcategories || []).forEach(s => {
            if (s && s.trim()) ensureSubcategory(entry, s);
          });
        }
      });

    // 2. From active budgets in fact_presupuestos_mensuales for this month
    budgets.forEach(b => {
      if (!b || !b.categoria) return;
      const entry = ensureCategory(b.categoria);
      if (entry && b.subcategoria) {
        ensureSubcategory(entry, b.subcategoria);
      }
    });

    // 3. From real cost transactions of the month
    monthCostTransactions.forEach(tx => {
      const entry = ensureCategory(tx.categoria || 'Sin Categoría');
      if (entry) {
        ensureSubcategory(entry, tx.subcategoria || 'General / Sin Subcategoría');
      }
    });

    return Array.from(catMap.values()).map(c => ({
      name: c.name,
      color: c.color,
      isFavorite: c.isFavorite,
      subcategories: c.subList,
    }));
  }, [categories, budgets, monthCostTransactions, incomeCategoryNames]);

  // Real spend lookup by "cat||sub" (case-insensitive matching normalized to canonical names)
  const { realSpendBySubcat, txsBySubcat } = useMemo(() => {
    const spendMap: Record<string, number> = {};
    const txMap: Record<string, Transaction[]> = {};

    // Helper to find canonical category & subcategory names
    const findCanonicalKey = (rawCat: string, rawSub: string): string => {
      const catClean = (rawCat || 'Sin Categoría').trim();
      const subClean = (rawSub || 'General / Sin Subcategoría').trim();
      const catObj = costCategories.find(c => c.name.toLowerCase() === catClean.toLowerCase());
      const canonicalCat = catObj ? catObj.name : catClean;
      const canonicalSub =
        catObj?.subcategories.find(s => s.toLowerCase() === subClean.toLowerCase()) || subClean;
      return `${canonicalCat}||${canonicalSub}`;
    };

    monthCostTransactions.forEach(tx => {
      const key = findCanonicalKey(tx.categoria, tx.subcategoria);
      spendMap[key] = (spendMap[key] || 0) + (Number(tx.monto) || 0);
      if (!txMap[key]) txMap[key] = [];
      txMap[key].push(tx);
    });

    return { realSpendBySubcat: spendMap, txsBySubcat: txMap };
  }, [monthCostTransactions, costCategories]);

  // Budget lookup by canonical "cat||sub"
  const budgetBySubcat = useMemo(() => {
    const map = new Map<string, SubcategoryBudget>();
    budgets.forEach(b => {
      if (!b || !b.categoria || !b.subcategoria) return;
      const catObj = costCategories.find(
        c => c.name.toLowerCase() === b.categoria.trim().toLowerCase()
      );
      const canonicalCat = catObj ? catObj.name : b.categoria.trim();
      const canonicalSub =
        catObj?.subcategories.find(
          s => s.toLowerCase() === b.subcategoria.trim().toLowerCase()
        ) || b.subcategoria.trim();
      map.set(`${canonicalCat}||${canonicalSub}`, b);
    });
    return map;
  }, [budgets, costCategories]);

  // Build comparative rows per Category and Subcategory
  const categoryComparisons = useMemo(() => {
    const rows = costCategories.map(cat => {
      const subRows = cat.subcategories.map(sub => {
        const key = `${cat.name}||${sub}`;
        const budgetObj = budgetBySubcat.get(key);
        const budgeted = budgetObj ? Math.round(Number(budgetObj.montoPresupuesto) || 0) : 0;
        const real = Math.round(realSpendBySubcat[key] || 0);
        const variance = budgeted - real; // Positive = disponible/ahorro, Negative = sobregiro
        const pct = budgeted > 0 ? (real / budgeted) * 100 : real > 0 ? 100 : 0;
        const txs = txsBySubcat[key] || [];

        let status: 'ok' | 'warning' | 'exceeded' | 'unbudgeted' | 'empty' = 'empty';
        if (budgeted === 0 && real === 0) status = 'empty';
        else if (budgeted === 0 && real > 0) status = 'unbudgeted';
        else if (real > budgeted) status = 'exceeded';
        else if (pct >= 85) status = 'warning';
        else status = 'ok';

        return {
          key,
          categoria: cat.name,
          subcategoria: sub,
          budgeted,
          real,
          variance,
          pct,
          version: budgetObj?.version,
          fechaActualizacion: budgetObj?.fechaActualizacion,
          status,
          txs,
        };
      });

      const totalBudgeted = subRows.reduce((s, r) => s + r.budgeted, 0);
      const totalReal = subRows.reduce((s, r) => s + r.real, 0);
      const totalVariance = totalBudgeted - totalReal;
      const totalPct = totalBudgeted > 0 ? (totalReal / totalBudgeted) * 100 : totalReal > 0 ? 100 : 0;
      const txCount = subRows.reduce((s, r) => s + r.txs.length, 0);

      let catStatus: 'ok' | 'warning' | 'exceeded' | 'unbudgeted' | 'empty' = 'empty';
      if (totalBudgeted === 0 && totalReal === 0) catStatus = 'empty';
      else if (totalBudgeted === 0 && totalReal > 0) catStatus = 'unbudgeted';
      else if (totalReal > totalBudgeted) catStatus = 'exceeded';
      else if (totalPct >= 85) catStatus = 'warning';
      else catStatus = 'ok';

      return {
        name: cat.name,
        color: cat.color,
        isFavorite: cat.isFavorite,
        totalBudgeted,
        totalReal,
        totalVariance,
        totalPct,
        txCount,
        status: catStatus,
        subRows,
      };
    });

    // Filter by complianceFilter
    const filtered = rows.filter(r => {
      if (complianceFilter === 'with_budget') return r.totalBudgeted > 0;
      if (complianceFilter === 'exceeded') return r.status === 'exceeded';
      if (complianceFilter === 'warning') return r.status === 'warning';
      if (complianceFilter === 'unbudgeted_spend') {
        return r.status === 'unbudgeted' || r.subRows.some(s => s.status === 'unbudgeted');
      }
      return true;
    });

    // Sort categories
    filtered.sort((a, b) => {
      if (sortBy === 'real_desc') {
        if (b.totalReal !== a.totalReal) return b.totalReal - a.totalReal;
        return b.totalBudgeted - a.totalBudgeted;
      }
      if (sortBy === 'budget_desc') {
        if (b.totalBudgeted !== a.totalBudgeted) return b.totalBudgeted - a.totalBudgeted;
        return b.totalReal - a.totalReal;
      }
      if (sortBy === 'pct_desc') {
        return b.totalPct - a.totalPct;
      }
      if (sortBy === 'variance_asc') {
        // Most negative variance (biggest overrun) first
        return a.totalVariance - b.totalVariance;
      }
      return a.name.localeCompare(b.name, 'es', { sensitivity: 'base' });
    });

    return filtered;
  }, [costCategories, budgetBySubcat, realSpendBySubcat, txsBySubcat, complianceFilter, sortBy]);

  // Global KPIs across all cost categories
  const globalStats = useMemo(() => {
    let totalBudget = 0;
    let totalReal = 0;
    let budgetedSubcatsCount = 0;
    let exceededSubcatsCount = 0;

    costCategories.forEach(cat => {
      cat.subcategories.forEach(sub => {
        const key = `${cat.name}||${sub}`;
        const b = budgetBySubcat.get(key);
        const bVal = b ? Math.round(Number(b.montoPresupuesto) || 0) : 0;
        const rVal = Math.round(realSpendBySubcat[key] || 0);
        totalBudget += bVal;
        totalReal += rVal;
        if (bVal > 0) budgetedSubcatsCount++;
        if (bVal > 0 && rVal > bVal) exceededSubcatsCount++;
      });
    });

    const variance = totalBudget - totalReal;
    const executionPct = totalBudget > 0 ? (totalReal / totalBudget) * 100 : 0;

    return {
      totalBudget,
      totalReal,
      variance,
      executionPct,
      budgetedSubcatsCount,
      exceededSubcatsCount,
    };
  }, [costCategories, budgetBySubcat, realSpendBySubcat]);

  const handleSaveInlineSubcat = async (categoria: string, subcategoria: string) => {
    try {
      setIsSavingInline(true);
      const monto = parseInt(inlineEditVal || '0', 10) || 0;
      const res = await api.budgets.saveBatch(budgetMonth, [
        { categoria, subcategoria, montoPresupuesto: monto },
      ]);
      if (res.success) {
        setBudgets(res.data || []);
        setInlineEditKey(null);
        showSuccess(`Presupuesto de "${subcategoria}" actualizado a ${formatCurrency(monto)}.`, 'Guardado en BigQuery');
      }
    } catch (err: any) {
      showError(err?.message || 'Error al actualizar presupuesto.', 'Error');
    } finally {
      setIsSavingInline(false);
    }
  };

  const renderStatusBadge = (status: 'ok' | 'warning' | 'exceeded' | 'unbudgeted' | 'empty', pct: number) => {
    switch (status) {
      case 'exceeded':
        return (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-bold bg-rose-100 dark:bg-rose-950/80 text-rose-700 dark:text-rose-300 border border-rose-200 dark:border-rose-800">
            <XCircle className="w-3 h-3 shrink-0" />
            <span>Excedido ({Math.round(pct)}%)</span>
          </span>
        );
      case 'warning':
        return (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-bold bg-amber-100 dark:bg-amber-950/80 text-amber-800 dark:text-amber-300 border border-amber-200 dark:border-amber-800">
            <AlertTriangle className="w-3 h-3 shrink-0" />
            <span>Alerta ({Math.round(pct)}%)</span>
          </span>
        );
      case 'ok':
        return (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-bold bg-emerald-100 dark:bg-emerald-950/80 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800">
            <CheckCircle2 className="w-3 h-3 shrink-0" />
            <span>En rango ({Math.round(pct)}%)</span>
          </span>
        );
      case 'unbudgeted':
        return (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold bg-amber-50 dark:bg-amber-950/50 text-amber-700 dark:text-amber-400 border border-amber-200/70 dark:border-amber-800/70">
            <HelpCircle className="w-3 h-3 shrink-0" />
            <span>Sin presupuesto</span>
          </span>
        );
      default:
        return (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-medium bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400">
            <span>Sin actividad</span>
          </span>
        );
    }
  };

  return (
    <div className="space-y-5">
      {/* Header Banner & Month Controls */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-4 sm:p-5 shadow-sm flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="flex items-start gap-3">
          <div className="w-10 h-10 rounded-xl bg-gradient-to-tr from-indigo-600 to-violet-600 text-white flex items-center justify-center shrink-0 shadow-sm">
            <Target className="w-5 h-5" />
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-base sm:text-lg font-bold text-slate-900 dark:text-white">
                Control Presupuestario: Costo Real vs. Presupuestado
              </h2>
              <span className="px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider rounded-full bg-indigo-50 dark:bg-indigo-950/80 text-indigo-600 dark:text-indigo-300 border border-indigo-200 dark:border-indigo-800">
                Solo Categorías de Costo
              </span>
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Comparativa mensual por subcategoría sincronizada con <code className="font-mono text-indigo-600 dark:text-indigo-400">fact_presupuestos_mensuales</code> en BigQuery
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 self-end lg:self-auto">
          {/* Month Navigator */}
          <div className="flex items-center bg-slate-100 dark:bg-slate-800 rounded-xl p-1 border border-slate-200 dark:border-slate-700">
            <button
              type="button"
              onClick={() => setBudgetMonth(prev => shiftYearMonth(prev, -1))}
              className="p-1.5 rounded-lg text-slate-600 dark:text-slate-300 hover:bg-white dark:hover:bg-slate-700 transition-colors"
              title="Mes anterior"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <div className="flex items-center gap-1.5 px-2.5">
              <Calendar className="w-3.5 h-3.5 text-indigo-500 shrink-0" />
              <input
                type="month"
                value={budgetMonth}
                onChange={e => e.target.value && setBudgetMonth(e.target.value)}
                className="bg-transparent text-xs font-bold text-slate-900 dark:text-white focus:outline-none font-mono cursor-pointer"
              />
            </div>
            <button
              type="button"
              onClick={() => setBudgetMonth(prev => shiftYearMonth(prev, 1))}
              className="p-1.5 rounded-lg text-slate-600 dark:text-slate-300 hover:bg-white dark:hover:bg-slate-700 transition-colors"
              title="Mes siguiente"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>

          <button
            type="button"
            onClick={() => fetchMonthBudgets(budgetMonth)}
            disabled={isLoadingBudgets}
            className="p-2 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-600 dark:text-slate-300 transition-colors"
            title="Refrescar presupuestos desde BigQuery"
          >
            <RefreshCw className={`w-4 h-4 ${isLoadingBudgets ? 'animate-spin text-indigo-500' : ''}`} />
          </button>

          <button
            type="button"
            onClick={() => {
              setFocusCategoryForModal(null);
              setIsManagerOpen(true);
            }}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold bg-indigo-600 hover:bg-indigo-700 text-white shadow-sm transition-all"
          >
            <Edit3 className="w-3.5 h-3.5" />
            <span>Ingresar / Editar Presupuesto</span>
          </button>
        </div>
      </div>

      {/* Executive KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
        {/* KPI 1: Presupuesto Total */}
        <div className="bg-white dark:bg-slate-900 p-4 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
              Presupuesto {formatMonthLabel(budgetMonth)}
            </span>
            <Layers className="w-4 h-4 text-indigo-500" />
          </div>
          <p className="text-xl sm:text-2xl font-extrabold font-mono text-slate-900 dark:text-white mt-1.5">
            {formatCurrency(globalStats.totalBudget)}
          </p>
          <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
            {globalStats.budgetedSubcatsCount} subcategorías con presupuesto activo
          </p>
        </div>

        {/* KPI 2: Costo Real del Mes */}
        <div className="bg-white dark:bg-slate-900 p-4 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
              Costo Real Ejecutado
            </span>
            <Target className="w-4 h-4 text-rose-500" />
          </div>
          <p className="text-xl sm:text-2xl font-extrabold font-mono text-rose-600 dark:text-rose-400 mt-1.5">
            {formatCurrency(globalStats.totalReal)}
          </p>
          <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
            {monthCostTransactions.length} movimientos de costo ({dateMode === 'contable' ? 'Fecha Contable' : 'Fecha Registro'})
          </p>
        </div>

        {/* KPI 3: Variación / Saldo Disponible */}
        <div className="bg-white dark:bg-slate-900 p-4 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
              {globalStats.variance >= 0 ? 'Saldo Presupuesto Disponible' : 'Sobregiro Presupuestario'}
            </span>
            {globalStats.variance >= 0 ? (
              <CheckCircle2 className="w-4 h-4 text-emerald-500" />
            ) : (
              <AlertTriangle className="w-4 h-4 text-rose-500" />
            )}
          </div>
          <p
            className={`text-xl sm:text-2xl font-extrabold font-mono mt-1.5 ${
              globalStats.variance >= 0
                ? 'text-emerald-600 dark:text-emerald-400'
                : 'text-rose-600 dark:text-rose-400'
            }`}
          >
            {globalStats.variance >= 0 ? '+' : ''}
            {formatCurrency(globalStats.variance)}
          </p>
          <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
            {globalStats.variance >= 0
              ? 'Holgura disponible frente a lo presupuestado'
              : `Excedido en ${globalStats.exceededSubcatsCount} subcategoría(s)`}
          </p>
        </div>

        {/* KPI 4: % Ejecución */}
        <div className="bg-white dark:bg-slate-900 p-4 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                % Ejecución del Mes
              </span>
              <span
                className={`text-xs font-mono font-bold ${
                  globalStats.executionPct > 100
                    ? 'text-rose-600 dark:text-rose-400'
                    : globalStats.executionPct >= 85
                      ? 'text-amber-600 dark:text-amber-400'
                      : 'text-emerald-600 dark:text-emerald-400'
                }`}
              >
                {globalStats.totalBudget > 0 ? `${globalStats.executionPct.toFixed(1)}%` : '—'}
              </span>
            </div>
            <p className="text-xl sm:text-2xl font-extrabold font-mono text-slate-900 dark:text-white mt-1.5">
              {globalStats.totalBudget > 0 ? `${Math.round(globalStats.executionPct)}%` : 'Sin Ppto.'}
            </p>
          </div>
          <div className="w-full h-2 bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden mt-2">
            <div
              className={`h-full rounded-full transition-all duration-500 ${
                globalStats.executionPct > 100
                  ? 'bg-rose-500'
                  : globalStats.executionPct >= 85
                    ? 'bg-amber-500'
                    : 'bg-emerald-500'
              }`}
              style={{
                width: `${globalStats.totalBudget > 0 ? Math.min(100, Math.max(0, globalStats.executionPct)) : 0}%`,
              }}
            />
          </div>
        </div>
      </div>

      {/* Filter & Sort Bar for Comparison Matrix */}
      <div className="bg-white dark:bg-slate-900 px-4 py-3 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-1 sm:pb-0">
          <SlidersHorizontal className="w-3.5 h-3.5 text-slate-400 mr-1 shrink-0" />
          {[
            { id: 'all', label: 'Todas las Categorías' },
            { id: 'with_budget', label: 'Con Presupuesto' },
            { id: 'exceeded', label: '🔴 Excedidas (>100%)' },
            { id: 'warning', label: '🟡 En Alerta (85-100%)' },
            { id: 'unbudgeted_spend', label: '⚪ Gasto sin Presupuesto' },
          ].map(f => (
            <button
              key={f.id}
              type="button"
              onClick={() => setComplianceFilter(f.id as ComplianceFilter)}
              className={`px-3 py-1.5 rounded-xl text-xs font-semibold whitespace-nowrap transition-colors ${
                complianceFilter === f.id
                  ? 'bg-indigo-600 text-white shadow-2xs'
                  : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2 shrink-0 self-end sm:self-auto">
          <ArrowUpDown className="w-3.5 h-3.5 text-slate-400" />
          <select
            value={sortBy}
            onChange={e => setSortBy(e.target.value as ComparisonSort)}
            className="bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-xl px-3 py-1.5 text-xs font-semibold text-slate-800 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-indigo-500"
          >
            <option value="real_desc">Ordenar: Mayor Costo Real</option>
            <option value="budget_desc">Ordenar: Mayor Presupuesto</option>
            <option value="pct_desc">Ordenar: Mayor % Ejecución</option>
            <option value="variance_asc">Ordenar: Mayor Sobregiro ($)</option>
            <option value="name_asc">Ordenar: Nombre Categoría (A-Z)</option>
          </select>
        </div>
      </div>

      {/* Category & Subcategory Comparison List */}
      <div className="space-y-3">
        {categoryComparisons.length === 0 ? (
          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-12 text-center">
            <p className="text-sm font-bold text-slate-700 dark:text-slate-200">
              No hay categorías de costo que coincidan con el filtro seleccionado
            </p>
            <p className="text-xs text-slate-400 mt-1">
              Puedes ingresar nuevos presupuestos para {formatMonthLabel(budgetMonth)} o cambiar el filtro de estado.
            </p>
            <button
              type="button"
              onClick={() => {
                setComplianceFilter('all');
                setIsManagerOpen(true);
              }}
              className="mt-4 inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold bg-indigo-600 text-white hover:bg-indigo-700 transition-colors"
            >
              <Plus className="w-4 h-4" />
              <span>Configurar Presupuesto Mensual</span>
            </button>
          </div>
        ) : (
          categoryComparisons.map(cat => {
            const isExpanded = Boolean(expandedCategories[cat.name]);
            const barWidth =
              cat.totalBudgeted > 0
                ? Math.min(100, Math.max(0, cat.totalPct))
                : cat.totalReal > 0
                  ? 100
                  : 0;

            return (
              <div
                key={cat.name}
                className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-xs overflow-hidden transition-all"
              >
                {/* Category Summary Row */}
                <div
                  onClick={() =>
                    setExpandedCategories(prev => ({ ...prev, [cat.name]: !prev[cat.name] }))
                  }
                  className="p-4 sm:p-5 cursor-pointer hover:bg-slate-50/80 dark:hover:bg-slate-800/40 transition-colors select-none space-y-3"
                >
                  <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
                    {/* Left: Category Identity */}
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="p-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-500">
                        {isExpanded ? (
                          <ChevronDown className="w-4 h-4" />
                        ) : (
                          <ChevronRight className="w-4 h-4" />
                        )}
                      </div>
                      <span
                        className="w-3.5 h-3.5 rounded-full shrink-0"
                        style={{ backgroundColor: cat.color || '#6366F1' }}
                      />
                      <div className="min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <h3 className="text-sm sm:text-base font-bold text-slate-900 dark:text-white truncate">
                            {cat.name}
                          </h3>
                          {renderStatusBadge(cat.status, cat.totalPct)}
                        </div>
                        <p className="text-[11px] text-slate-400 mt-0.5">
                          {cat.subRows.length} subcategorías • {cat.txCount} movimiento{cat.txCount === 1 ? '' : 's'} en el mes
                        </p>
                      </div>
                    </div>

                    {/* Right: Comparative Figures */}
                    <div className="grid grid-cols-3 sm:flex sm:items-center gap-3 sm:gap-6 pt-2 lg:pt-0 border-t lg:border-t-0 border-slate-100 dark:border-slate-800">
                      <div>
                        <span className="text-[10px] uppercase tracking-wider font-semibold text-slate-400 block">
                          Presupuestado
                        </span>
                        <span className="text-xs sm:text-sm font-mono font-bold text-slate-800 dark:text-slate-200">
                          {formatCurrency(cat.totalBudgeted)}
                        </span>
                      </div>

                      <div>
                        <span className="text-[10px] uppercase tracking-wider font-semibold text-slate-400 block">
                          Costo Real
                        </span>
                        <span className="text-xs sm:text-sm font-mono font-bold text-rose-600 dark:text-rose-400">
                          {formatCurrency(cat.totalReal)}
                        </span>
                      </div>

                      <div>
                        <span className="text-[10px] uppercase tracking-wider font-semibold text-slate-400 block">
                          {cat.totalVariance >= 0 ? 'Disponible' : 'Desviación'}
                        </span>
                        <span
                          className={`text-xs sm:text-sm font-mono font-bold ${
                            cat.totalVariance >= 0
                              ? 'text-emerald-600 dark:text-emerald-400'
                              : 'text-rose-600 dark:text-rose-400'
                          }`}
                        >
                          {cat.totalVariance >= 0 ? '+' : ''}
                          {formatCurrency(cat.totalVariance)}
                        </span>
                      </div>

                      <button
                        type="button"
                        onClick={e => {
                          e.stopPropagation();
                          setFocusCategoryForModal(cat.name);
                          setIsManagerOpen(true);
                        }}
                        className="hidden sm:inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl text-[11px] font-semibold bg-slate-100 hover:bg-indigo-50 dark:bg-slate-800 dark:hover:bg-indigo-950/60 text-slate-600 hover:text-indigo-600 dark:text-slate-300 dark:hover:text-indigo-400 transition-colors"
                        title={`Editar presupuesto de ${cat.name}`}
                      >
                        <Edit3 className="w-3 h-3" />
                        <span>Presupuestar</span>
                      </button>
                    </div>
                  </div>

                  {/* Category Progress Bar */}
                  <div className="w-full h-2 bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden">
                    <div
                      className={`h-full rounded-full transition-all duration-500 ${
                        cat.status === 'exceeded'
                          ? 'bg-rose-500'
                          : cat.status === 'warning'
                            ? 'bg-amber-500'
                            : cat.status === 'unbudgeted'
                              ? 'bg-amber-400/80'
                              : 'bg-emerald-500'
                      }`}
                      style={{ width: `${barWidth}%` }}
                    />
                  </div>
                </div>

                {/* Expanded Subcategories Breakdown */}
                {isExpanded && (
                  <div className="border-t border-slate-200 dark:border-slate-800 bg-slate-50/40 dark:bg-slate-950/30 divide-y divide-slate-100 dark:divide-slate-800/70">
                    {cat.subRows.map(sub => {
                      const isInlineEditing = inlineEditKey === sub.key;
                      const isTxExpanded = Boolean(expandedSubcatTxs[sub.key]);
                      const subBarWidth =
                        sub.budgeted > 0
                          ? Math.min(100, Math.max(0, sub.pct))
                          : sub.real > 0
                            ? 100
                            : 0;

                      return (
                        <div key={sub.key} className="px-4 sm:px-6 py-3 space-y-2">
                          <div className="flex flex-col md:flex-row md:items-center justify-between gap-2.5">
                            {/* Subcategory Name & Status */}
                            <div className="flex items-center gap-2 min-w-0 flex-1">
                              <Tag className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                              <span className="text-xs sm:text-sm font-semibold text-slate-800 dark:text-slate-200 truncate">
                                {sub.subcategoria}
                              </span>
                              {sub.version && (
                                <span
                                  className="px-1.5 py-0.5 text-[10px] font-mono font-bold rounded-md bg-indigo-50 dark:bg-indigo-950/80 text-indigo-600 dark:text-indigo-300 border border-indigo-200/60 dark:border-indigo-800/60 shrink-0"
                                  title={`Versión activa v${sub.version}`}
                                >
                                  v{sub.version}
                                </span>
                              )}
                              {renderStatusBadge(sub.status, sub.pct)}

                              {sub.txs.length > 0 && (
                                <button
                                  type="button"
                                  onClick={() =>
                                    setExpandedSubcatTxs(prev => ({
                                      ...prev,
                                      [sub.key]: !prev[sub.key],
                                    }))
                                  }
                                  className="text-[11px] font-semibold text-indigo-600 dark:text-indigo-400 hover:underline ml-1 shrink-0"
                                >
                                  {isTxExpanded
                                    ? 'Ocultar movimientos'
                                    : `Ver ${sub.txs.length} mov.`}
                                </button>
                              )}
                            </div>

                            {/* Subcategory Numbers + Quick Inline Edit */}
                            <div className="grid grid-cols-3 sm:flex sm:items-center gap-3 sm:gap-5 shrink-0">
                              {/* Presupuesto Subcategoría */}
                              <div className="text-left sm:text-right min-w-[115px]">
                                <span className="text-[10px] text-slate-400 block">Presupuesto</span>
                                {isInlineEditing ? (
                                  <div className="flex items-center gap-1 mt-0.5">
                                    <NumericInput
                                      value={inlineEditVal}
                                      onChange={cleanVal => setInlineEditVal(cleanVal)}
                                      placeholder="0"
                                      className="w-24 px-2 py-1 text-right font-mono text-xs font-bold rounded-lg border border-indigo-400 bg-white dark:bg-slate-900 text-slate-900 dark:text-white focus:outline-none"
                                      onKeyDown={e => {
                                        if (e.key === 'Enter') {
                                          handleSaveInlineSubcat(sub.categoria, sub.subcategoria);
                                        } else if (e.key === 'Escape') {
                                          setInlineEditKey(null);
                                        }
                                      }}
                                    />
                                    <button
                                      type="button"
                                      disabled={isSavingInline}
                                      onClick={() =>
                                        handleSaveInlineSubcat(sub.categoria, sub.subcategoria)
                                      }
                                      className="p-1 rounded-md bg-emerald-600 text-white hover:bg-emerald-700"
                                      title="Guardar"
                                    >
                                      <Check className="w-3 h-3" />
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => setInlineEditKey(null)}
                                      className="p-1 rounded-md bg-slate-200 dark:bg-slate-800 text-slate-600 dark:text-slate-300"
                                      title="Cancelar"
                                    >
                                      <X className="w-3 h-3" />
                                    </button>
                                  </div>
                                ) : (
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setInlineEditKey(sub.key);
                                      setInlineEditVal(sub.budgeted > 0 ? String(sub.budgeted) : '');
                                    }}
                                    className="inline-flex items-center gap-1 text-xs font-mono font-bold text-slate-800 dark:text-slate-200 hover:text-indigo-600 dark:hover:text-indigo-400 group"
                                    title="Clic para editar monto presupuestado de esta subcategoría"
                                  >
                                    <span>{formatCurrency(sub.budgeted)}</span>
                                    <Edit3 className="w-3 h-3 opacity-40 group-hover:opacity-100 transition-opacity" />
                                  </button>
                                )}
                              </div>

                              {/* Costo Real Subcategoría */}
                              <div className="text-left sm:text-right min-w-[95px]">
                                <span className="text-[10px] text-slate-400 block">Costo Real</span>
                                <span className="text-xs font-mono font-bold text-rose-600 dark:text-rose-400">
                                  {formatCurrency(sub.real)}
                                </span>
                              </div>

                              {/* Diferencia Subcategoría */}
                              <div className="text-left sm:text-right min-w-[100px]">
                                <span className="text-[10px] text-slate-400 block">
                                  {sub.variance >= 0 ? 'Disponible' : 'Exceso'}
                                </span>
                                <span
                                  className={`text-xs font-mono font-bold ${
                                    sub.variance >= 0
                                      ? 'text-emerald-600 dark:text-emerald-400'
                                      : 'text-rose-600 dark:text-rose-400'
                                  }`}
                                >
                                  {sub.variance >= 0 ? '+' : ''}
                                  {formatCurrency(sub.variance)}
                                </span>
                              </div>
                            </div>
                          </div>

                          {/* Subcategory thin progress bar */}
                          {(sub.budgeted > 0 || sub.real > 0) && (
                            <div className="w-full h-1.5 bg-slate-200/70 dark:bg-slate-800 rounded-full overflow-hidden">
                              <div
                                className={`h-full rounded-full transition-all duration-300 ${
                                  sub.status === 'exceeded'
                                    ? 'bg-rose-500'
                                    : sub.status === 'warning'
                                      ? 'bg-amber-500'
                                      : sub.status === 'unbudgeted'
                                        ? 'bg-amber-400'
                                        : 'bg-emerald-500'
                                }`}
                                style={{ width: `${subBarWidth}%` }}
                              />
                            </div>
                          )}

                          {/* Drill-down Transactions for this Subcategory */}
                          {isTxExpanded && sub.txs.length > 0 && (
                            <div className="mt-2 pl-3 sm:pl-5 border-l-2 border-indigo-200 dark:border-indigo-800/80 space-y-1.5 py-1">
                              {sub.txs.map((tx, idx) => {
                                const txDate =
                                  dateMode === 'contable'
                                    ? tx.fechaContable || tx.fechaRegistro
                                    : tx.fechaRegistro || tx.fechaContable;
                                return (
                                  <div
                                    key={`${tx.id}-${idx}`}
                                    className="flex items-center justify-between gap-2 text-xs bg-white dark:bg-slate-900 px-3 py-1.5 rounded-lg border border-slate-200/70 dark:border-slate-800"
                                  >
                                    <div className="flex items-center gap-2 min-w-0">
                                      <span className="font-mono text-[11px] text-slate-400 shrink-0">
                                        {formatDateSpanish(txDate)}
                                      </span>
                                      <span className="font-medium text-slate-700 dark:text-slate-300 truncate">
                                        {tx.detalle || tx.subcategoria}
                                      </span>
                                    </div>
                                    <div className="flex items-center gap-2 shrink-0">
                                      <span className="font-mono font-bold text-rose-600 dark:text-rose-400">
                                        {formatCurrency(tx.monto)}
                                      </span>
                                      {tx.comprobanteUrl && onViewReceipt && (
                                        <button
                                          type="button"
                                          onClick={() => onViewReceipt(tx)}
                                          className="p-1 text-indigo-600 dark:text-indigo-400 hover:bg-indigo-50 dark:hover:bg-indigo-950 rounded"
                                          title="Ver comprobante"
                                        >
                                          <FileText className="w-3.5 h-3.5" />
                                        </button>
                                      )}
                                      {onEditTransaction && (
                                        <button
                                          type="button"
                                          onClick={() => onEditTransaction(tx)}
                                          className="p-1 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 rounded"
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
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            );
          })
        )}
      </div>

      {/* Modal for entering / editing monthly subcategory budgets */}
      <BudgetManagerModal
        isOpen={isManagerOpen}
        onClose={() => setIsManagerOpen(false)}
        selectedMonth={budgetMonth}
        onMonthChange={setBudgetMonth}
        costCategories={costCategories}
        currentBudgets={budgets}
        realSpendBySubcat={realSpendBySubcat}
        onSaved={updated => setBudgets(updated)}
        initialFocusCategory={focusCategoryForModal}
      />
    </div>
  );
};
