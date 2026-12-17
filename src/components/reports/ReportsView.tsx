import React, { useState, useMemo } from 'react';
import { 
  BarChart3, 
  Calendar, 
  CalendarDays,
  Filter, 
  TrendingUp, 
  TrendingDown, 
  CreditCard, 
  Building2, 
  PieChart as PieIcon,
  ChevronDown,
  ChevronRight,
  ListFilter,
  Search,
  ArrowDownLeft,
  ArrowUpRight,
  FileText,
  Edit3,
  CheckCircle2,
  Clock,
  Layers,
  Table as TableIcon,
  Target,
  Eye
} from 'lucide-react';
import { useFinance, formatCurrency, formatDateSpanish, getTodayStr, getOffsetDateStr } from '../../context/FinanceContext';
import { DateFilterMode, PeriodFilter, Transaction } from '../../types/finance';
import { ReceiptViewerModal } from '../receipts/ReceiptViewerModal';
import { TransactionDetailModal } from '../transactions/TransactionDetailModal';
import { NavigableCategoryReport } from './NavigableCategoryReport';
import { BudgetComparisonReport } from './BudgetComparisonReport';
import { DailyExpenseMatrixReport } from './DailyExpenseMatrixReport';
import { 
  normalizeBankName, 
  isReportIncome, 
  isReportExpense, 
  getTransactionDisplayDetail,
  ReportProductMode
} from './reportUtils';

export interface ReportsViewProps {
  onEditTransaction?: (tx: Transaction) => void;
}

type ReportSubView = 'navegable' | 'presupuesto' | 'detalle' | 'resumen' | 'matriz_diaria' | 'ambas';

export const ReportsView: React.FC<ReportsViewProps> = ({ onEditTransaction }) => {
  const { 
    transactions, 
    accounts, 
    creditCards, 
    categories, 
    dateMode, 
    setDateMode,
    getCreditCardUsageSummaries,
    getImputationLabel,
    toggleTransactionStatus
  } = useFinance();

  // Primary Product Mode Selector: Cuentas Corrientes (Flujo de Caja) vs Tarjetas de Crédito
  const [productMode, setProductMode] = useState<ReportProductMode>('cuentas');

  // Filters
  const [selectedAccount, setSelectedAccount] = useState<string>('all');
  const [selectedStatus, setSelectedStatus] = useState<string>('vigente');
  const [period, setPeriod] = useState<PeriodFilter>('current_month');
  const [customStart, setCustomStart] = useState<string>(getOffsetDateStr(-30));
  const [customEnd, setCustomEnd] = useState<string>(getTodayStr());
  const [imputationViewType, setImputationViewType] = useState<'egreso' | 'ingreso'>('egreso');

  const handleProductModeChange = (mode: ReportProductMode) => {
    setProductMode(mode);
    setSelectedAccount('all');
  };

  // Sub-view toggle (Navegable, Detalle Fila a Fila, Resumen, Ambas)
  const [activeSubView, setActiveSubView] = useState<ReportSubView>('navegable');

  // Detailed records inner search and filters
  const [detailSearch, setDetailSearch] = useState<string>('');
  const [detailMovementFilter, setDetailMovementFilter] = useState<string>('todos');
  const [detailSortBy, setDetailSortBy] = useState<'fecha_desc' | 'fecha_asc' | 'monto_desc' | 'monto_asc' | 'detalle_asc'>('fecha_desc');

  // Receipt preview modal
  const [selectedReceiptTx, setSelectedReceiptTx] = useState<Transaction | null>(null);
  // Read-only capsule detail modal
  const [viewingTx, setViewingTx] = useState<Transaction | null>(null);

  // Expand category subcategories
  const [expandedCategories, setExpandedCategories] = useState<Record<string, boolean>>({});

  const toggleCategoryExpand = (catName: string) => {
    setExpandedCategories(prev => ({ ...prev, [catName]: !prev[catName] }));
  };

  // Available distinct banks for the active productMode (accounts vs credit cards)
  const availableBanks = useMemo(() => {
    const map = new Map<string, string>();
    if (productMode === 'cuentas') {
      accounts.forEach(a => {
        const clean = (a.bankName || '').trim();
        const norm = normalizeBankName(clean);
        if (clean && !map.has(norm)) map.set(norm, clean.replace(/\s+/g, ' '));
      });
    } else {
      creditCards.forEach(c => {
        const clean = (c.bankName || '').trim();
        const norm = normalizeBankName(clean);
        if (clean && !map.has(norm)) map.set(norm, clean.replace(/\s+/g, ' '));
      });
    }
    return Array.from(map.values()).sort((a, b) => a.localeCompare(b, 'es', { sensitivity: 'base' }));
  }, [accounts, creditCards, productMode]);

  // Filter transactions based on active parameters of the analyzed period and productMode
  const filteredData = useMemo(() => {
    const today = getTodayStr();
    const currentYM = today.slice(0, 7);
    
    // Calculate previous month string
    const now = new Date();
    const prevMonthDate = new Date(now.getFullYear(), now.getMonth() - 1, 1);
    const prevYM = `${prevMonthDate.getFullYear()}-${String(prevMonthDate.getMonth() + 1).padStart(2, '0')}`;
    const currentYear = today.slice(0, 4);

    return transactions.filter(tx => {
      // Status filter
      if (selectedStatus !== 'all' && tx.estado !== selectedStatus) return false;

      // Strict Product Mode separation:
      // - 'cuentas' (Flujo de Caja): excludes credit card purchases ('credito_compra'), only includes checking/bank account cash flow
      // - 'tarjetas' (Tarjetas de Crédito): only includes credit card purchases ('credito_compra') and credit card payments ('credito_pago')
      if (productMode === 'cuentas') {
        if (tx.movementType === 'credito_compra') return false;
      } else {
        if (tx.movementType !== 'credito_compra' && tx.movementType !== 'credito_pago') return false;
      }

      // Account / Bank filter within active productMode
      if (selectedAccount !== 'all') {
        const acc = accounts.find(a => a.id === tx.accountId);
        const destAcc = accounts.find(a => a.id === tx.destinationAccountId);
        const card = creditCards.find(c => c.id === tx.creditCardId);

        if (selectedAccount.startsWith('bank:')) {
          const targetBank = normalizeBankName(selectedAccount.replace('bank:', ''));

          if (productMode === 'tarjetas') {
            if (normalizeBankName(card?.bankName) !== targetBank) return false;
          } else {
            if (tx.movementType === 'transferencia') {
              const origMatch = normalizeBankName(acc?.bankName) === targetBank;
              const destMatch = normalizeBankName(destAcc?.bankName) === targetBank;
              if (!origMatch && !destMatch) return false;
            } else {
              // For ingreso, egreso, and credito_pago in 'cuentas' mode, evaluate the originating bank account
              if (normalizeBankName(acc?.bankName) !== targetBank) return false;
            }
          }
        } else {
          if (productMode === 'tarjetas') {
            if (tx.creditCardId !== selectedAccount) return false;
          } else {
            if (tx.movementType === 'transferencia') {
              if (tx.accountId !== selectedAccount && tx.destinationAccountId !== selectedAccount) {
                return false;
              }
            } else {
              if (tx.accountId !== selectedAccount) return false;
            }
          }
        }
      }

      // Date evaluation based on ACTIVE dateMode (Contable vs Registro)
      const txDate = dateMode === 'contable' ? tx.fechaContable : tx.fechaRegistro;

      if (period === 'current_month') {
        if (!txDate.startsWith(currentYM)) return false;
      } else if (period === 'prev_month') {
        if (!txDate.startsWith(prevYM)) return false;
      } else if (period === 'current_year') {
        if (!txDate.startsWith(currentYear)) return false;
      } else if (period === 'last_3_months') {
        const threeMonthsAgo = getOffsetDateStr(-90);
        if (txDate < threeMonthsAgo || txDate > today) return false;
      } else if (period === 'custom') {
        if (txDate < customStart || txDate > customEnd) return false;
      }

      return true;
    });
  }, [transactions, selectedStatus, selectedAccount, productMode, accounts, creditCards, period, dateMode, customStart, customEnd]);

  // Aggregate stats for the period
  const totalIncome = useMemo(() => {
    return filteredData
      .filter(t => isReportIncome(t, selectedAccount, accounts, productMode))
      .reduce((sum, t) => sum + t.monto, 0);
  }, [filteredData, selectedAccount, accounts, productMode]);

  const totalExpense = useMemo(() => {
    return filteredData
      .filter(t => isReportExpense(t, selectedAccount, accounts, creditCards, productMode))
      .reduce((sum, t) => sum + t.monto, 0);
  }, [filteredData, selectedAccount, accounts, creditCards, productMode]);

  const netBalance = totalIncome - totalExpense;

  // Breakdown by Category
  const categoryBreakdown = useMemo(() => {
    const map: Record<string, { total: number; subcategories: Record<string, number> }> = {};

    filteredData.forEach(tx => {
      if (isReportExpense(tx, selectedAccount, accounts, creditCards, productMode)) {
        const cat = tx.categoria?.trim() || 'Sin Categoría';
        const subcat = tx.subcategoria?.trim() || (tx.movementType === 'credito_pago' ? 'Pago Tarjeta' : 'Sin subcategoría');

        if (!map[cat]) {
          map[cat] = { total: 0, subcategories: {} };
        }
        map[cat].total += tx.monto;
        map[cat].subcategories[subcat] = (map[cat].subcategories[subcat] || 0) + tx.monto;
      }
    });

    const list = Object.entries(map).map(([name, data]) => ({
      name,
      total: data.total,
      percentage: totalExpense > 0 ? Math.round((data.total / totalExpense) * 100) : 0,
      subcategories: Object.entries(data.subcategories)
        .map(([subName, subTotal]) => ({
          name: subName,
          total: subTotal,
          percentage: data.total > 0 ? Math.round((subTotal / data.total) * 100) : 0,
        }))
        .sort((a, b) => b.total - a.total),
    }));

    return list.sort((a, b) => b.total - a.total);
  }, [filteredData, totalExpense, selectedAccount, accounts, creditCards, productMode]);

  // Breakdown by Imputation Type (dynamically supports Egresos and Ingresos)
  const imputationBreakdown = useMemo(() => {
    const map: Record<string, number> = {};
    const relevantTotal = imputationViewType === 'ingreso' ? totalIncome : totalExpense;

    filteredData.forEach(tx => {
      const match = imputationViewType === 'ingreso'
        ? isReportIncome(tx, selectedAccount, accounts, productMode)
        : isReportExpense(tx, selectedAccount, accounts, creditCards, productMode);

      if (match) {
        const type = tx.tipoImputacion || (tx.movementType === 'credito_pago' ? 'tarjeta_debito' : 'otro');
        map[type] = (map[type] || 0) + tx.monto;
      }
    });

    return Object.entries(map).map(([key, amount]) => ({
      key,
      label: getImputationLabel(key),
      amount,
      percentage: relevantTotal > 0 ? Math.round((amount / relevantTotal) * 100) : 0,
    })).sort((a, b) => b.amount - a.amount);
  }, [filteredData, imputationViewType, totalIncome, totalExpense, getImputationLabel, selectedAccount, accounts, creditCards, productMode]);

  // Credit Card Quota Report
  const cardSummaries = getCreditCardUsageSummaries(dateMode);
  const totalCreditLimit = cardSummaries.reduce((sum, c) => sum + c.totalLimit, 0);
  const totalCreditUsed = cardSummaries.reduce((sum, c) => sum + c.usedAmount, 0);
  const totalCreditUsagePct = totalCreditLimit > 0 ? Math.round((totalCreditUsed / totalCreditLimit) * 100) : 0;

  // Filtered detailed rows for row-by-row view
  const detailedRows = useMemo(() => {
    let list = [...filteredData];

    // Inner search term
    if (detailSearch.trim()) {
      const term = detailSearch.toLowerCase();
      list = list.filter(t => {
        const impLabel = t.tipoImputacion ? getImputationLabel(t.tipoImputacion).toLowerCase() : '';
        const acc = accounts.find(a => a.id === t.accountId);
        const card = creditCards.find(c => c.id === t.creditCardId);
        const bankOrCard = (acc?.bankName || card?.cardName || card?.bankName || '').toLowerCase();
        const displayDetail = getTransactionDisplayDetail(t, creditCards, accounts).toLowerCase();
        
        return (
          t.detalle.toLowerCase().includes(term) ||
          displayDetail.includes(term) ||
          t.categoria.toLowerCase().includes(term) ||
          t.subcategoria.toLowerCase().includes(term) ||
          impLabel.includes(term) ||
          bankOrCard.includes(term)
        );
      });
    }

    // Inner movement filter
    if (detailMovementFilter === 'ingreso') {
      list = list.filter(t => isReportIncome(t, selectedAccount, accounts, productMode));
    } else if (detailMovementFilter === 'egreso') {
      list = list.filter(t => isReportExpense(t, selectedAccount, accounts, creditCards, productMode));
    } else if (detailMovementFilter === 'credito') {
      list = list.filter(t => t.movementType === 'credito_compra' || t.movementType === 'credito_pago');
    } else if (detailMovementFilter === 'transferencia') {
      list = list.filter(t => t.movementType === 'transferencia');
    }

    // Inner sorting
    list.sort((a, b) => {
      const dateA = dateMode === 'contable' ? a.fechaContable : a.fechaRegistro;
      const dateB = dateMode === 'contable' ? b.fechaContable : b.fechaRegistro;

      if (detailSortBy === 'fecha_desc') {
        const dateCompare = dateB.localeCompare(dateA);
        return dateCompare !== 0 ? dateCompare : b.createdAt.localeCompare(a.createdAt);
      }
      if (detailSortBy === 'fecha_asc') {
        const dateCompare = dateA.localeCompare(dateB);
        return dateCompare !== 0 ? dateCompare : a.createdAt.localeCompare(b.createdAt);
      }
      if (detailSortBy === 'monto_desc') {
        return b.monto - a.monto;
      }
      if (detailSortBy === 'monto_asc') {
        return a.monto - b.monto;
      }
      if (detailSortBy === 'detalle_asc') {
        return a.detalle.localeCompare(b.detalle);
      }
      return 0;
    });

    return list;
  }, [filteredData, detailSearch, detailMovementFilter, detailSortBy, dateMode, getImputationLabel, accounts, creditCards, selectedAccount, productMode]);

  // Aggregate stats of visible detailed rows
  const detailedIncomeTotal = useMemo(() => {
    return detailedRows
      .filter(t => isReportIncome(t, selectedAccount, accounts, productMode))
      .reduce((sum, t) => sum + t.monto, 0);
  }, [detailedRows, selectedAccount, accounts, productMode]);

  const detailedExpenseTotal = useMemo(() => {
    return detailedRows
      .filter(t => isReportExpense(t, selectedAccount, accounts, creditCards, productMode))
      .reduce((sum, t) => sum + t.monto, 0);
  }, [detailedRows, selectedAccount, accounts, creditCards, productMode]);

  const detailedNetBalance = detailedIncomeTotal - detailedExpenseTotal;

  // Helper badge color for movement type
  const getMovementBadge = (type: string) => {
    switch (type) {
      case 'ingreso':
        return { label: 'Ingreso', bg: 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800' };
      case 'egreso':
        return { label: 'Egreso', bg: 'bg-rose-50 dark:bg-rose-950/60 text-rose-700 dark:text-rose-300 border-rose-200 dark:border-rose-800' };
      case 'credito_compra':
        return { label: 'Crédito Compra', bg: 'bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300 border-indigo-200 dark:border-indigo-800' };
      case 'credito_pago':
        return { label: 'Pago Tarjeta', bg: 'bg-cyan-50 dark:bg-cyan-950/60 text-cyan-700 dark:text-cyan-300 border-cyan-200 dark:border-cyan-800' };
      case 'transferencia':
        return { label: 'Transferencia', bg: 'bg-blue-50 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300 border-blue-200 dark:border-blue-800' };
      default:
        return { label: type, bg: 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700' };
    }
  };

  return (
    <div className="space-y-6 pb-20 md:pb-10">
      {/* Title & Action Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-white flex items-center gap-2">
            <BarChart3 className="w-6 h-6 text-indigo-500" />
            <span>Reportes & Análisis Financiero</span>
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Separación estricta entre Flujo de Caja (Cuentas Corrientes) y Uso de Crédito (Tarjetas de Crédito)
          </p>
        </div>
      </div>

      {/* Control Panel: Product Mode + Date Criteria + Account/Card + Status + Period */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-5 shadow-sm space-y-4">
        {/* Top Row: Product Mode Selector (Cuentas Corrientes vs Tarjetas de Crédito) + Date Criteria */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
          {/* Product Mode Selector (Flujo de Caja vs Crédito) */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-3 bg-emerald-50/60 dark:bg-emerald-950/30 rounded-xl border border-emerald-100 dark:border-emerald-900/60">
            <div>
              <span className="text-xs font-bold text-emerald-900 dark:text-emerald-200 block">
                Universo Financiero a Analizar:
              </span>
              <span className="text-[11px] text-emerald-700/80 dark:text-emerald-300">
                {productMode === 'cuentas'
                  ? 'Flujo de Caja real en Cuentas Corrientes / Vista (excluye compras a crédito)'
                  : 'Consumo y pagos exclusivos de Tarjetas de Crédito'}
              </span>
            </div>

            <div className="grid grid-cols-2 gap-1 p-1 bg-white dark:bg-slate-800 rounded-lg shadow-sm w-full sm:w-auto shrink-0">
              <button
                type="button"
                onClick={() => handleProductModeChange('cuentas')}
                className={`flex items-center justify-center gap-1.5 px-2.5 sm:px-3 py-1.5 text-xs font-bold rounded-md transition-all truncate ${
                  productMode === 'cuentas'
                    ? 'bg-emerald-600 text-white shadow-sm'
                    : 'text-slate-600 dark:text-slate-300 hover:text-emerald-600'
                }`}
              >
                <Building2 className="w-3.5 h-3.5 shrink-0" />
                <span>Cuentas Corrientes</span>
              </button>
              <button
                type="button"
                onClick={() => handleProductModeChange('tarjetas')}
                className={`flex items-center justify-center gap-1.5 px-2.5 sm:px-3 py-1.5 text-xs font-bold rounded-md transition-all truncate ${
                  productMode === 'tarjetas'
                    ? 'bg-indigo-600 text-white shadow-sm'
                    : 'text-slate-600 dark:text-slate-300 hover:text-indigo-600'
                }`}
              >
                <CreditCard className="w-3.5 h-3.5 shrink-0" />
                <span>Tarjetas de Crédito</span>
              </button>
            </div>
          </div>

          {/* Core Date Mode Selector */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-3 bg-indigo-50/60 dark:bg-indigo-950/40 rounded-xl border border-indigo-100 dark:border-indigo-900/60">
            <div>
              <span className="text-xs font-bold text-indigo-900 dark:text-indigo-200 block">
                Criterio de Imputación de Fechas:
              </span>
              <span className="text-[11px] text-indigo-700/80 dark:text-indigo-300">
                {dateMode === 'contable' 
                  ? 'Agrupando por la fecha que aparece en la cartola bancaria oficial' 
                  : 'Agrupando por el día que se realizó la compra o registro'}
              </span>
            </div>

            <div className="grid grid-cols-2 gap-1 p-1 bg-white dark:bg-slate-800 rounded-lg shadow-sm w-full sm:w-auto shrink-0">
              <button
                type="button"
                onClick={() => setDateMode('contable')}
                className={`text-center px-2.5 sm:px-3 py-1.5 text-xs font-bold rounded-md transition-all truncate ${
                  dateMode === 'contable'
                    ? 'bg-indigo-600 text-white shadow-sm'
                    : 'text-slate-600 dark:text-slate-300 hover:text-indigo-600'
                }`}
              >
                Fecha Contable
              </button>
              <button
                type="button"
                onClick={() => setDateMode('registro')}
                className={`text-center px-2.5 sm:px-3 py-1.5 text-xs font-bold rounded-md transition-all truncate ${
                  dateMode === 'registro'
                    ? 'bg-indigo-600 text-white shadow-sm'
                    : 'text-slate-600 dark:text-slate-300 hover:text-indigo-600'
                }`}
              >
                Fecha Registro
              </button>
            </div>
          </div>
        </div>

        {/* Filters Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          {/* Account or Credit Card Filter (Filtered by active productMode) */}
          <div>
            <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-400 mb-1">
              {productMode === 'cuentas' ? 'Cuenta Corriente / Bancaria' : 'Tarjeta de Crédito'}
            </label>
            <div className="relative">
              <select
                value={selectedAccount}
                onChange={e => setSelectedAccount(e.target.value)}
                className="w-full pl-3 pr-8 py-2 bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-xl text-xs font-medium text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-indigo-500 appearance-none truncate"
              >
                <option value="all">
                  {productMode === 'cuentas'
                    ? '🏦 Todas las Cuentas Corrientes'
                    : '💳 Todas las Tarjetas de Crédito'}
                </option>
                {availableBanks.length > 0 && (
                  <optgroup label="🏛️ Filtrar por Banco">
                    {availableBanks.map(bank => (
                      <option key={`rep-bank-${bank}`} value={`bank:${bank}`}>
                        🏛️ {productMode === 'cuentas' ? `Cuentas ${bank}` : `Tarjetas ${bank}`}
                      </option>
                    ))}
                  </optgroup>
                )}
                {productMode === 'cuentas' ? (
                  <optgroup label="Cuentas Bancarias">
                    {accounts.map(a => (
                      <option key={a.id} value={a.id}>
                        {a.bankName} • {a.accountName}
                      </option>
                    ))}
                  </optgroup>
                ) : (
                  <optgroup label="Tarjetas de Crédito">
                    {creditCards.map(c => (
                      <option key={c.id} value={c.id}>
                        {c.bankName} • {c.cardName}
                      </option>
                    ))}
                  </optgroup>
                )}
              </select>
              <ChevronDown className="w-3.5 h-3.5 text-slate-400 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            </div>
          </div>

          {/* Period Filter */}
          <div>
            <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-400 mb-1">
              Rango Temporal
            </label>
            <div className="relative">
              <select
                value={period}
                onChange={e => setPeriod(e.target.value as PeriodFilter)}
                className="w-full pl-3 pr-8 py-2 bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-xl text-xs font-medium text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-indigo-500 appearance-none truncate"
              >
                <option value="current_month">Mes Actual</option>
                <option value="prev_month">Mes Anterior</option>
                <option value="last_3_months">Últimos 3 Meses</option>
                <option value="current_year">Año en Curso</option>
                <option value="custom">Rango Personalizado</option>
              </select>
              <ChevronDown className="w-3.5 h-3.5 text-slate-400 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            </div>
          </div>

          {/* Status Filter */}
          <div>
            <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-400 mb-1">
              Estado de Transacciones
            </label>
            <div className="relative">
              <select
                value={selectedStatus}
                onChange={e => setSelectedStatus(e.target.value)}
                className="w-full pl-3 pr-8 py-2 bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-xl text-xs font-medium text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-indigo-500 appearance-none truncate"
              >
                <option value="vigente">Solo Vigentes (Recomendado)</option>
                <option value="borrador">Solo Borradores</option>
                <option value="all">Vigentes + Borradores</option>
              </select>
              <ChevronDown className="w-3.5 h-3.5 text-slate-400 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            </div>
          </div>

          {/* Custom Date Pickers or Count info */}
          {period === 'custom' ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <div>
                <label className="block text-[10px] font-semibold text-slate-500 dark:text-slate-400 mb-0.5">Desde</label>
                <input
                  type="date"
                  value={customStart}
                  onChange={e => setCustomStart(e.target.value)}
                  className="w-full px-2 py-1.5 bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg text-xs font-mono"
                />
              </div>
              <div>
                <label className="block text-[10px] font-semibold text-slate-500 dark:text-slate-400 mb-0.5">Hasta</label>
                <input
                  type="date"
                  value={customEnd}
                  onChange={e => setCustomEnd(e.target.value)}
                  className="w-full px-2 py-1.5 bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg text-xs font-mono"
                />
              </div>
            </div>
          ) : (
            <div className="flex flex-col justify-end pb-1 text-xs text-slate-500 dark:text-slate-400">
              <span className="font-semibold text-slate-800 dark:text-slate-200">
                {filteredData.length} registros en {productMode === 'cuentas' ? 'Cuentas Corrientes' : 'Tarjetas de Crédito'}
              </span>
              <span className="text-[11px] text-slate-400">
                En el período evaluado
              </span>
            </div>
          )}
        </div>
      </div>

      {/* Primary View Toggle: Navigable Analysis vs Budget Comparison vs Detailed row-by-row vs Summary Charts vs Complete */}
      <div className="flex flex-wrap items-center justify-between gap-3 p-2 bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm">
        <div className="grid grid-cols-2 sm:flex sm:flex-wrap sm:items-center gap-1.5 w-full sm:w-auto">
          <button
            onClick={() => setActiveSubView('navegable')}
            className={`flex items-center justify-center gap-1.5 px-3 sm:px-4 py-2 rounded-xl text-xs font-bold transition-all ${
              activeSubView === 'navegable'
                ? 'bg-indigo-600 text-white shadow-sm'
                : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
            }`}
          >
            <PieIcon className="w-4 h-4 shrink-0" />
            <span className="sm:hidden">Análisis & Tortas</span>
            <span className="hidden sm:inline">Análisis Navegable & Tortas</span>
          </button>

          <button
            onClick={() => setActiveSubView('presupuesto')}
            className={`flex items-center justify-center gap-1.5 px-3 sm:px-4 py-2 rounded-xl text-xs font-bold transition-all ${
              activeSubView === 'presupuesto'
                ? 'bg-indigo-600 text-white shadow-sm'
                : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
            }`}
          >
            <Target className="w-4 h-4 shrink-0" />
            <span className="sm:hidden">Presupuesto vs Real</span>
            <span className="hidden sm:inline">Presupuesto vs Costo Real</span>
          </button>

          <button
            onClick={() => setActiveSubView('detalle')}
            className={`flex items-center justify-center gap-1.5 px-3 sm:px-4 py-2 rounded-xl text-xs font-bold transition-all ${
              activeSubView === 'detalle'
                ? 'bg-indigo-600 text-white shadow-sm'
                : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
            }`}
          >
            <TableIcon className="w-4 h-4 shrink-0" />
            <span className="sm:hidden">Detalle ({filteredData.length})</span>
            <span className="hidden sm:inline">Registros Detallados ({filteredData.length})</span>
          </button>

          <button
            onClick={() => setActiveSubView('resumen')}
            className={`flex items-center justify-center gap-1.5 px-3 sm:px-4 py-2 rounded-xl text-xs font-bold transition-all ${
              activeSubView === 'resumen'
                ? 'bg-indigo-600 text-white shadow-sm'
                : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
            }`}
          >
            <BarChart3 className="w-4 h-4 shrink-0" />
            <span className="sm:hidden">Cupos & Vías</span>
            <span className="hidden sm:inline">Cupos & Vías Bancarias</span>
          </button>

          <button
            onClick={() => setActiveSubView('matriz_diaria')}
            className={`col-span-2 sm:col-span-1 flex items-center justify-center gap-1.5 px-3 sm:px-4 py-2 rounded-xl text-xs font-bold transition-all ${
              activeSubView === 'matriz_diaria'
                ? 'bg-indigo-600 text-white shadow-sm'
                : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
            }`}
          >
            <CalendarDays className="w-4 h-4 shrink-0" />
            <span className="sm:hidden">Matriz Diaria</span>
            <span className="hidden sm:inline">Matriz Diaria Anual</span>
          </button>

          <button
            onClick={() => setActiveSubView('ambas')}
            className={`col-span-2 sm:col-span-1 hidden lg:flex items-center justify-center gap-2 px-4 py-2 rounded-xl text-xs font-bold transition-all ${
              activeSubView === 'ambas'
                ? 'bg-indigo-600 text-white shadow-sm'
                : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
            }`}
          >
            <Layers className="w-4 h-4 shrink-0" />
            <span>Vista Completa</span>
          </button>
        </div>

        <div className="text-[11px] text-slate-400 font-mono px-2 hidden sm:block">
          Modo: <strong className={productMode === 'cuentas' ? 'text-emerald-600 dark:text-emerald-400 uppercase' : 'text-indigo-600 dark:text-indigo-400 uppercase'}>{productMode === 'cuentas' ? 'Flujo de Caja (Cuentas)' : 'Tarjetas de Crédito'}</strong> · Fecha: <strong className="text-indigo-600 dark:text-indigo-400 uppercase">{dateMode}</strong>
        </div>
      </div>

      {/* Aggregate Balance Cards (Strictly separated for Cuentas Corrientes vs Tarjetas de Crédito) */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        {/* Card 1: Total Incomes (Cuentas) or Pagos/Abonos a Tarjeta (Tarjetas) */}
        <div className="bg-white dark:bg-slate-900 p-5 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm">
          <div className="flex items-center justify-between mb-1">
            <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
              {productMode === 'cuentas' ? 'Total Ingresos (Flujo de Caja)' : 'Pagos / Abonos a Tarjetas'}
            </span>
            <TrendingUp className="w-4 h-4 text-emerald-500" />
          </div>
          <p className="text-2xl font-black text-emerald-600 dark:text-emerald-400 font-mono tabular-nums">
            +{formatCurrency(totalIncome)}
          </p>
          <span className="text-[11px] text-slate-400 mt-1 block">
            {productMode === 'cuentas'
              ? `Abonos en cuenta (${dateMode === 'contable' ? 'Fecha Contable' : 'Fecha Registro'})`
              : 'Pagos de estado de cuenta realizados en el período'}
          </span>
        </div>

        {/* Card 2: Total Expenses (Cuentas) or Compras con Tarjeta (Tarjetas) */}
        <div className="bg-white dark:bg-slate-900 p-5 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm">
          <div className="flex items-center justify-between mb-1">
            <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
              {productMode === 'cuentas' ? 'Total Egresos (Flujo de Caja)' : 'Total Compras con Tarjeta'}
            </span>
            <TrendingDown className="w-4 h-4 text-rose-500" />
          </div>
          <p className="text-2xl font-black text-rose-600 dark:text-rose-400 font-mono tabular-nums">
            -{formatCurrency(totalExpense)}
          </p>
          <span className="text-[11px] text-slate-400 mt-1 block">
            {productMode === 'cuentas'
              ? 'Débitos, transferencias y pagos de tarjeta (sin compras a crédito)'
              : 'Consumos y cuotas cargadas a tarjetas de crédito'}
          </span>
        </div>

        {/* Card 3: Net Cash Flow (Cuentas) or Variación Neta de Deuda (Tarjetas) */}
        <div className="bg-white dark:bg-slate-900 p-5 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm">
          <div className="flex items-center justify-between mb-1">
            <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
              {productMode === 'cuentas' ? 'Flujo de Caja Neto' : 'Balance Pagos vs Compras TC'}
            </span>
            <span className={`text-[10px] font-bold px-1.5 py-0.5 rounded ${netBalance >= 0 ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300' : 'bg-rose-100 text-rose-800 dark:bg-rose-950 dark:text-rose-300'}`}>
              {productMode === 'cuentas'
                ? (netBalance >= 0 ? 'Superávit Caja' : 'Déficit Caja')
                : (netBalance >= 0 ? 'Disminución Deuda' : 'Aumento Deuda')}
            </span>
          </div>
          <p className={`text-2xl font-black font-mono tabular-nums ${netBalance >= 0 ? 'text-slate-900 dark:text-white' : 'text-rose-600 dark:text-rose-400'}`}>
            {netBalance >= 0 ? '+' : ''}{formatCurrency(netBalance)}
          </p>
          <span className="text-[11px] text-slate-400 mt-1 block">
            {productMode === 'cuentas'
              ? (totalIncome > 0 ? `Tasa de ahorro de caja: ${Math.round((netBalance / totalIncome) * 100)}%` : 'Sin ingresos registrados en cuenta')
              : 'Diferencia entre abonos a tarjeta y nuevas compras del período'}
          </span>
        </div>
      </div>

      {/* ======================================================== */}
      {/* VISTA PRESUPUESTO VS COSTO REAL (SOLO CATEGORÍAS COSTO)   */}
      {/* ======================================================== */}
      {(activeSubView === 'presupuesto' || activeSubView === 'ambas') && (
        <BudgetComparisonReport
          period={period}
          dateMode={dateMode}
          selectedAccount={selectedAccount}
          selectedStatus={selectedStatus}
          productMode={productMode}
          onEditTransaction={onEditTransaction}
          onViewReceipt={(tx) => setSelectedReceiptTx(tx)}
        />
      )}

      {/* ======================================================== */}
      {/* VISTA MATRIZ DIARIA ANUAL (MESES EN COLUMNA x DÍAS 1-31) */}
      {/* ======================================================== */}
      {(activeSubView === 'matriz_diaria' || activeSubView === 'ambas') && (
        <DailyExpenseMatrixReport
          dateMode={dateMode}
          selectedAccount={selectedAccount}
          selectedStatus={selectedStatus}
          productMode={productMode}
          onEditTransaction={onEditTransaction}
          onViewReceipt={(tx) => setSelectedReceiptTx(tx)}
        />
      )}

      {/* ======================================================== */}
      {/* VISTA NAVEGABLE: ANÁLISIS DE CATEGORÍAS, SUBCATEGORÍAS & TORTAS */}
      {/* ======================================================== */}
      {(activeSubView === 'navegable' || activeSubView === 'ambas') && (
        <NavigableCategoryReport
          transactions={filteredData}
          categories={categories}
          dateMode={dateMode}
          accounts={accounts}
          creditCards={creditCards}
          selectedAccount={selectedAccount}
          productMode={productMode}
          onEditTransaction={onEditTransaction}
          onViewReceipt={(tx) => setSelectedReceiptTx(tx)}
          toggleTransactionStatus={toggleTransactionStatus}
          getImputationLabel={getImputationLabel}
        />
      )}

      {/* ======================================================== */}
      {/* VISTA 1: REGISTROS DETALLADOS FILA A FILA DEL PERÍODO     */}
      {/* ======================================================== */}
      {(activeSubView === 'detalle' || activeSubView === 'ambas') && (
        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-4 sm:p-6 shadow-sm space-y-4">
          {/* Header of Detailed View */}
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 pb-3 border-b border-slate-100 dark:border-slate-800">
            <div>
              <h2 className="text-lg font-bold text-slate-900 dark:text-white flex items-center gap-2">
                <TableIcon className="w-5 h-5 text-indigo-500" />
                <span>Registros Detallados del Período Analizado</span>
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Visualización fila a fila de todas las transacciones correspondientes al corte contable y filtros seleccionados
              </p>
            </div>

            <div className="flex items-center gap-2 flex-wrap">
              <span className="text-xs font-semibold px-2.5 py-1 bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300 rounded-lg border border-indigo-200 dark:border-indigo-800">
                {detailedRows.length} {detailedRows.length === 1 ? 'registro' : 'registros'}
              </span>
            </div>
          </div>

          {/* Inner Search & Filter Toolbar */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            {/* Search within period */}
            <div className="relative">
              <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                placeholder="Buscar por glosa, categoría, banco..."
                value={detailSearch}
                onChange={e => setDetailSearch(e.target.value)}
                className="w-full pl-9 pr-3 py-2 bg-slate-50 dark:bg-slate-950/60 border border-slate-300 dark:border-slate-700 rounded-xl text-xs font-medium text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
            </div>

            {/* Movement Filter */}
            <div className="relative">
              <select
                value={detailMovementFilter}
                onChange={e => setDetailMovementFilter(e.target.value)}
                className="w-full pl-3 pr-8 py-2 bg-slate-50 dark:bg-slate-950/60 border border-slate-300 dark:border-slate-700 rounded-xl text-xs font-medium text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-indigo-500 appearance-none truncate"
              >
                <option value="todos">Todos los movimientos</option>
                <option value="ingreso">Solo Ingresos (+)</option>
                <option value="egreso">Solo Egresos (-)</option>
                <option value="credito">Solo Tarjetas de Crédito</option>
                <option value="transferencia">Solo Transferencias</option>
              </select>
              <ChevronDown className="w-3.5 h-3.5 text-slate-400 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            </div>

            {/* Sort By */}
            <div className="relative">
              <select
                value={detailSortBy}
                onChange={e => setDetailSortBy(e.target.value as any)}
                className="w-full pl-3 pr-8 py-2 bg-slate-50 dark:bg-slate-950/60 border border-slate-300 dark:border-slate-700 rounded-xl text-xs font-medium text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-indigo-500 appearance-none truncate"
              >
                <option value="fecha_desc">Fecha (Más reciente primero)</option>
                <option value="fecha_asc">Fecha (Más antigua primero)</option>
                <option value="monto_desc">Mayor Monto ($$$)</option>
                <option value="monto_asc">Menor Monto ($)</option>
                <option value="detalle_asc">Glosa / Detalle (A - Z)</option>
              </select>
              <ChevronDown className="w-3.5 h-3.5 text-slate-400 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            </div>

            {/* Reset / Status quick info */}
            <div className="flex items-center justify-between px-3 py-2 bg-slate-50 dark:bg-slate-950/40 rounded-xl border border-slate-200 dark:border-slate-800 text-xs">
              <span className="text-slate-500 dark:text-slate-400">Total en vista:</span>
              <span className="font-mono font-bold text-slate-900 dark:text-white tabular-nums">
                {formatCurrency(detailedExpenseTotal + detailedIncomeTotal)}
              </span>
            </div>
          </div>

          {/* Quick Subtotals Strip */}
          <div className="flex flex-wrap items-center justify-between gap-2 p-2.5 bg-slate-50 dark:bg-slate-950/50 rounded-xl border border-slate-100 dark:border-slate-800/80 text-xs">
            <div className="flex items-center gap-3 font-mono">
              <span className="text-emerald-600 dark:text-emerald-400 font-bold">
                +{formatCurrency(detailedIncomeTotal)} Ingresos
              </span>
              <span className="text-slate-300 dark:text-slate-700">|</span>
              <span className="text-rose-600 dark:text-rose-400 font-bold">
                -{formatCurrency(detailedExpenseTotal)} Egresos
              </span>
            </div>

            <div className="flex items-center gap-2">
              <span className="text-slate-400 text-[11px]">Balance de selección:</span>
              <span className={`font-mono font-bold ${detailedNetBalance >= 0 ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400'}`}>
                {detailedNetBalance >= 0 ? '+' : ''}{formatCurrency(detailedNetBalance)}
              </span>
            </div>
          </div>

          {/* The Detailed Ledger Rows */}
          {detailedRows.length === 0 ? (
            <div className="py-12 text-center text-xs text-slate-400 border border-dashed border-slate-200 dark:border-slate-800 rounded-xl">
              No se encontraron registros en el período analizado con los filtros actuales.
            </div>
          ) : (
            <>
              {/* DESKTOP TABLE VIEW (Visible md and up) */}
              <div className="hidden md:block overflow-x-auto rounded-xl border border-slate-200 dark:border-slate-800">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="bg-slate-100/80 dark:bg-slate-800/80 text-slate-700 dark:text-slate-300 font-semibold border-b border-slate-200 dark:border-slate-700">
                      <th className="py-2.5 px-3 w-10 text-center">#</th>
                      <th className="py-2.5 px-3 whitespace-nowrap">
                        {dateMode === 'contable' ? 'Fecha Contable (Cartola)' : 'Fecha Registro (Operación)'}
                      </th>
                      <th className="py-2.5 px-3">Tipo & Imputación</th>
                      <th className="py-2.5 px-3">Detalle / Glosa</th>
                      <th className="py-2.5 px-3">Categoría</th>
                      <th className="py-2.5 px-3">Cuenta / Tarjeta</th>
                      <th className="py-2.5 px-3 text-center">Estado</th>
                      <th className="py-2.5 px-3 text-right">Monto</th>
                      <th className="py-2.5 px-3 text-center w-20">Acción</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {detailedRows.map((tx, idx) => {
                      const isIncome = isReportIncome(tx, selectedAccount, accounts, productMode);
                      const displayTitle = getTransactionDisplayDetail(tx, creditCards, accounts);
                      const badge = getMovementBadge(tx.movementType);
                      const acc = accounts.find(a => a.id === tx.accountId);
                      const card = creditCards.find(c => c.id === tx.creditCardId);
                      const accountLabel = card ? `${card.bankName} (${card.cardName})` : (acc ? `${acc.bankName} - ${acc.accountName}` : 'Sin cuenta');
                      const primaryDate = dateMode === 'contable' ? tx.fechaContable : tx.fechaRegistro;
                      const secondaryDate = dateMode === 'contable' ? tx.fechaRegistro : tx.fechaContable;

                      return (
                        <tr 
                          key={tx.id}
                          className="hover:bg-indigo-50/40 dark:hover:bg-slate-800/50 transition-colors group"
                        >
                          {/* Row Index */}
                          <td className="py-2.5 px-3 text-center text-slate-400 font-mono text-[11px]">
                            {idx + 1}
                          </td>

                          {/* Dual Dates */}
                          <td className="py-2.5 px-3 whitespace-nowrap">
                            <div className="font-mono font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
                              <span>
                                {formatDateSpanish(primaryDate)}
                                {dateMode === 'registro' && tx.horaRegistro ? ` ${tx.horaRegistro}` : ''}
                              </span>
                              <span className="text-[9px] font-sans font-semibold uppercase px-1 py-0.2 bg-indigo-100 dark:bg-indigo-950 text-indigo-700 dark:text-indigo-300 rounded">
                                {dateMode}
                              </span>
                            </div>
                            <div className="font-mono text-[10px] text-slate-400 dark:text-slate-500 mt-0.5">
                              {dateMode === 'contable' 
                                ? `Reg: ${formatDateSpanish(secondaryDate)}${tx.horaRegistro ? ` ${tx.horaRegistro}` : ''}`
                                : `Cont: ${formatDateSpanish(secondaryDate)}`}
                            </div>
                          </td>

                          {/* Movement & Imputation */}
                          <td className="py-2.5 px-3 whitespace-nowrap">
                            <div className="flex flex-col gap-1 items-start">
                              <span className={`text-[10px] font-bold px-1.5 py-0.5 rounded border ${badge.bg}`}>
                                {badge.label}
                              </span>
                              {tx.tipoImputacion && (
                                <span className="text-[10px] font-medium text-indigo-600 dark:text-indigo-400 bg-indigo-50/70 dark:bg-indigo-950/40 px-1.5 py-0.2 rounded border border-indigo-100 dark:border-indigo-900/60 truncate max-w-[140px]" title={getImputationLabel(tx.tipoImputacion)}>
                                  {getImputationLabel(tx.tipoImputacion)}
                                </span>
                              )}
                            </div>
                          </td>

                          {/* Detalle & Notes */}
                          <td className="py-2.5 px-3 max-w-[240px]">
                            <div className="font-semibold text-slate-900 dark:text-white truncate" title={displayTitle}>
                              {displayTitle}
                            </div>
                            {tx.cuotas && (
                              <span className="inline-block text-[10px] font-semibold text-amber-600 dark:text-amber-400 bg-amber-50 dark:bg-amber-950/40 px-1.5 py-0.5 rounded mt-0.5">
                                Cuota {tx.cuotas.actual}/{tx.cuotas.total}
                              </span>
                            )}
                          </td>

                          {/* Category & Subcategory */}
                          <td className="py-2.5 px-3 whitespace-nowrap">
                            <span className="font-medium text-slate-800 dark:text-slate-200 block truncate max-w-[120px]">
                              {tx.categoria}
                            </span>
                            {tx.subcategoria && (
                              <span className="text-[10px] text-slate-400 dark:text-slate-500 block truncate max-w-[120px]">
                                {tx.subcategoria}
                              </span>
                            )}
                          </td>

                          {/* Account or Card */}
                          <td className="py-2.5 px-3 whitespace-nowrap">
                            <div className="flex items-center gap-1.5 text-slate-700 dark:text-slate-300">
                              {card ? (
                                <CreditCard className="w-3.5 h-3.5 text-indigo-500 shrink-0" />
                              ) : (
                                <Building2 className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                              )}
                              <span className="truncate max-w-[140px]" title={accountLabel}>
                                {accountLabel}
                              </span>
                            </div>
                          </td>

                          {/* Status */}
                          <td className="py-2.5 px-3 text-center whitespace-nowrap">
                            <button
                              type="button"
                              onClick={() => toggleTransactionStatus(tx.id)}
                              className={`text-[10px] font-semibold px-2 py-0.5 rounded transition-colors ${
                                tx.estado === 'vigente'
                                  ? 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800'
                                  : 'bg-amber-50 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300 border border-amber-200 dark:border-amber-800'
                              }`}
                              title="Cambiar estado"
                            >
                              {tx.estado === 'vigente' ? '✓ Vigente' : '⏳ Borrador'}
                            </button>
                          </td>

                          {/* Monto */}
                          <td className="py-2.5 px-3 text-right whitespace-nowrap">
                            <span className={`font-mono font-bold text-xs sm:text-sm tabular-nums ${
                              isIncome 
                                ? 'text-emerald-600 dark:text-emerald-400' 
                                : 'text-slate-900 dark:text-slate-100'
                            }`}>
                              {isIncome ? '+' : '-'}{formatCurrency(tx.monto)}
                            </span>
                          </td>

                          {/* Action Buttons */}
                          <td className="py-2.5 px-3 text-center whitespace-nowrap">
                            <div className="flex items-center justify-center gap-1">
                              <button
                                type="button"
                                onClick={() => setViewingTx(tx)}
                                className="p-1 text-slate-500 hover:text-indigo-600 dark:text-slate-400 dark:hover:text-indigo-300 hover:bg-slate-100 dark:hover:bg-slate-800 rounded transition-colors"
                                title="Ver movimiento (solo lectura)"
                              >
                                <Eye className="w-3.5 h-3.5" />
                              </button>

                              {tx.comprobanteUrl && (
                                <button
                                  type="button"
                                  onClick={() => setSelectedReceiptTx(tx)}
                                  className="p-1 text-indigo-600 dark:text-indigo-400 hover:bg-indigo-50 dark:hover:bg-indigo-950/60 rounded transition-colors"
                                  title="Ver Comprobante"
                                >
                                  <FileText className="w-3.5 h-3.5" />
                                </button>
                              )}

                              {onEditTransaction && (
                                <button
                                  type="button"
                                  onClick={() => onEditTransaction(tx)}
                                  className="p-1 text-slate-500 hover:text-indigo-600 dark:text-slate-400 dark:hover:text-indigo-300 hover:bg-slate-100 dark:hover:bg-slate-800 rounded transition-colors"
                                  title="Editar movimiento"
                                >
                                  <Edit3 className="w-3.5 h-3.5" />
                                </button>
                              )}
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              {/* MOBILE ROWS CARD VIEW (Visible below md, zero overflow guaranteed) */}
              <div className="block md:hidden divide-y divide-slate-100 dark:divide-slate-800">
                {detailedRows.map((tx, idx) => {
                  const isIncome = isReportIncome(tx, selectedAccount, accounts, productMode);
                  const displayTitle = getTransactionDisplayDetail(tx, creditCards, accounts);
                  const badge = getMovementBadge(tx.movementType);
                  const acc = accounts.find(a => a.id === tx.accountId);
                  const card = creditCards.find(c => c.id === tx.creditCardId);
                  const primaryDate = dateMode === 'contable' ? tx.fechaContable : tx.fechaRegistro;
                  const secondaryDate = dateMode === 'contable' ? tx.fechaRegistro : tx.fechaContable;

                  return (
                    <div 
                      key={tx.id}
                      className="py-3 px-1 space-y-2"
                    >
                      {/* Top mobile line: Type badge + Detail + Amount */}
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <span className="text-[10px] font-mono text-slate-400">#{idx + 1}</span>
                            <span className={`text-[10px] font-bold px-1.5 py-0.5 rounded border ${badge.bg}`}>
                              {badge.label}
                            </span>
                            {tx.tipoImputacion && (
                              <span className="text-[10px] font-medium text-indigo-600 dark:text-indigo-400 bg-indigo-50/80 dark:bg-indigo-950/50 px-1.5 py-0.5 rounded truncate max-w-[130px]">
                                {getImputationLabel(tx.tipoImputacion)}
                              </span>
                            )}
                          </div>

                          <h4 className="text-xs font-bold text-slate-900 dark:text-white mt-1 break-words">
                            {displayTitle}
                          </h4>
                        </div>

                        <div className="text-right shrink-0">
                          <span className={`font-mono font-bold text-sm tabular-nums block ${
                            isIncome 
                              ? 'text-emerald-600 dark:text-emerald-400' 
                              : 'text-slate-900 dark:text-slate-100'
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

                      {/* Middle line: Category and Account details */}
                      <div className="flex items-center gap-1.5 text-[11px] text-slate-500 dark:text-slate-400 flex-wrap">
                        <span className="font-medium text-slate-700 dark:text-slate-300 truncate max-w-[120px]">
                          {tx.categoria}
                        </span>
                        {tx.subcategoria && (
                          <>
                            <span>·</span>
                            <span className="truncate max-w-[100px]">{tx.subcategoria}</span>
                          </>
                        )}
                        <span>·</span>
                        <span className="truncate max-w-[120px]">
                          {card ? card.cardName : (acc ? acc.bankName : 'Banco')}
                        </span>
                        {tx.cuotas && (
                          <>
                            <span>·</span>
                            <span className="font-semibold text-amber-600 dark:text-amber-400">
                              Cuota {tx.cuotas.actual}/{tx.cuotas.total}
                            </span>
                          </>
                        )}
                      </div>

                      {/* Bottom line: Dates and actions */}
                      <div className="flex items-center justify-between pt-1 border-t border-slate-100 dark:border-slate-800/60 text-[10px]">
                        <div className="flex items-center gap-1.5 font-mono text-slate-400 flex-wrap">
                          <span className="text-indigo-600 dark:text-indigo-400 font-bold">
                            {dateMode === 'contable' 
                              ? `Contable: ${formatDateSpanish(primaryDate)}` 
                              : `Registro: ${formatDateSpanish(primaryDate)}${tx.horaRegistro ? ` ${tx.horaRegistro}` : ''}`}
                          </span>
                          <span>·</span>
                          <span>
                            {dateMode === 'contable' 
                              ? `Reg: ${formatDateSpanish(secondaryDate)}${tx.horaRegistro ? ` ${tx.horaRegistro}` : ''}` 
                              : `Cont: ${formatDateSpanish(secondaryDate)}`}
                          </span>
                        </div>

                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => setViewingTx(tx)}
                            className="px-2 py-0.5 text-slate-600 dark:text-slate-300 bg-slate-100 dark:bg-slate-800 rounded font-semibold flex items-center gap-1"
                          >
                            <Eye className="w-3 h-3" />
                            <span>Ver</span>
                          </button>

                          {tx.comprobanteUrl && (
                            <button
                              type="button"
                              onClick={() => setSelectedReceiptTx(tx)}
                              className="px-2 py-0.5 text-indigo-600 dark:text-indigo-400 bg-indigo-50 dark:bg-indigo-950/60 rounded font-semibold flex items-center gap-1"
                            >
                              <FileText className="w-3 h-3" />
                              <span>Comprobante</span>
                            </button>
                          )}

                          {onEditTransaction && (
                            <button
                              type="button"
                              onClick={() => onEditTransaction(tx)}
                              className="px-2 py-0.5 text-slate-600 dark:text-slate-300 bg-slate-100 dark:bg-slate-800 rounded font-semibold flex items-center gap-1"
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
            </>
          )}
        </div>
      )}

      {/* ======================================================== */}
      {/* VISTA 2: RESUMEN EJECUTIVO Y GRÁFICOS                     */}
      {/* ======================================================== */}
      {(activeSubView === 'resumen' || activeSubView === 'ambas') && (
        <div className="space-y-6">
          {/* Credit Card Quota Report */}
          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-5 shadow-sm space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
                  <CreditCard className="w-5 h-5 text-indigo-500" />
                  <span>Reporte de Saldo de Uso de Cupo (Tarjetas de Crédito)</span>
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Evaluación de cupo otorgado vs cupo comprometido por cada tarjeta
                </p>
              </div>
              <span className="text-xs font-bold text-indigo-600 dark:text-indigo-400 font-mono">
                {totalCreditUsagePct}% Usado Global
              </span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {cardSummaries.map(card => (
                <div 
                  key={card.cardId}
                  className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-950/40 space-y-2"
                >
                  <div className="flex justify-between items-start">
                    <div>
                      <h4 className="text-xs font-bold text-slate-900 dark:text-white">
                        {card.bankName} - {card.cardName}
                      </h4>
                      <span className="text-[10px] font-mono text-slate-400">•••• {card.lastFourDigits}</span>
                    </div>
                    <span className="text-xs font-bold font-mono text-indigo-600 dark:text-indigo-400">
                      {card.usagePercentage}% Cupo Usado
                    </span>
                  </div>

                  {/* Progress bar */}
                  <div className="w-full h-2 bg-slate-200 dark:bg-slate-800 rounded-full overflow-hidden">
                    <div 
                      className={`h-full rounded-full ${
                        card.usagePercentage > 75 
                          ? 'bg-rose-500' 
                          : card.usagePercentage > 40 
                            ? 'bg-amber-400' 
                            : 'bg-emerald-500'
                      }`}
                      style={{ width: `${card.usagePercentage}%` }}
                    />
                  </div>

                  <div className="grid grid-cols-3 gap-2 text-xs pt-1 text-center font-mono">
                    <div className="text-left">
                      <span className="text-[10px] text-slate-400 block font-sans">Cupo Total</span>
                      <span className="font-semibold text-slate-800 dark:text-slate-200 tabular-nums">
                        {formatCurrency(card.totalLimit)}
                      </span>
                    </div>
                    <div>
                      <span className="text-[10px] text-slate-400 block font-sans">Usado</span>
                      <span className="font-bold text-rose-600 dark:text-rose-400 tabular-nums">
                        {formatCurrency(card.usedAmount)}
                      </span>
                    </div>
                    <div className="text-right">
                      <span className="text-[10px] text-slate-400 block font-sans">Disponible</span>
                      <span className="font-bold text-emerald-600 dark:text-emerald-400 tabular-nums">
                        {formatCurrency(card.availableAmount)}
                      </span>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Breakdown by Category and Subcategory */}
          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-5 shadow-sm space-y-4">
            <div>
              <h2 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
                <PieIcon className="w-5 h-5 text-indigo-500" />
                <span>Desglose de Egresos por Categoría & Subcategoría</span>
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Distribución proporcional del gasto en el período analizado
              </p>
            </div>

            {categoryBreakdown.length === 0 ? (
              <div className="text-center py-8 text-slate-400 text-xs">
                No se registran gastos en este período con los filtros actuales.
              </div>
            ) : (
              <div className="space-y-3">
                {categoryBreakdown.map((cat) => {
                  const isExpanded = expandedCategories[cat.name];

                  return (
                    <div 
                      key={cat.name} 
                      className="p-3 rounded-xl border border-slate-100 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-950/30 hover:border-slate-300 dark:hover:border-slate-700 transition-colors"
                    >
                      <div 
                        className="flex items-center justify-between cursor-pointer"
                        onClick={() => toggleCategoryExpand(cat.name)}
                      >
                        <div className="flex items-center gap-2">
                          <button className="text-slate-400 p-0.5">
                            {isExpanded ? <ChevronDown className="w-4 h-4" /> : <ChevronRight className="w-4 h-4" />}
                          </button>
                          <span className="text-xs font-bold text-slate-900 dark:text-white">
                            {cat.name}
                          </span>
                        </div>

                        <div className="flex items-center gap-3">
                          <span className="text-xs font-mono font-bold text-slate-900 dark:text-white tabular-nums">
                            {formatCurrency(cat.total)}
                          </span>
                          <span className="text-xs font-mono font-semibold text-indigo-600 dark:text-indigo-400 w-10 text-right">
                            {cat.percentage}%
                          </span>
                        </div>
                      </div>

                      {/* Visual Bar */}
                      <div className="w-full h-2 bg-slate-200 dark:bg-slate-800 rounded-full overflow-hidden mt-2">
                        <div 
                          className="h-full bg-indigo-600 dark:bg-indigo-500 rounded-full transition-all"
                          style={{ width: `${cat.percentage}%` }}
                        />
                      </div>

                      {/* Subcategories Expansion */}
                      {isExpanded && cat.subcategories.length > 0 && (
                        <div className="mt-3 pt-3 border-t border-slate-200 dark:border-slate-800 space-y-2 pl-6">
                          {cat.subcategories.map(sub => (
                            <div key={sub.name} className="flex items-center justify-between text-xs">
                              <span className="text-slate-600 dark:text-slate-400">
                                • {sub.name}
                              </span>
                              <div className="flex items-center gap-2">
                                <span className="font-mono text-slate-700 dark:text-slate-300 tabular-nums">
                                  {formatCurrency(sub.total)}
                                </span>
                                <span className="text-[11px] font-mono text-slate-400 w-8 text-right">
                                  {sub.percentage}%
                                </span>
                              </div>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Breakdown by Imputation Type */}
          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-5 shadow-sm space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h2 className="text-base font-bold text-slate-900 dark:text-white">
                  Distribución por Tipo de Imputación Bancaria
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Análisis detallado de vías de imputación según el tipo de registro
                </p>
              </div>

              <div className="flex items-center gap-1 p-1 bg-slate-100 dark:bg-slate-800 rounded-xl self-start sm:self-auto">
                <button
                  onClick={() => setImputationViewType('egreso')}
                  className={`px-3 py-1 text-xs font-bold rounded-lg transition-all ${
                    imputationViewType === 'egreso'
                      ? 'bg-rose-600 text-white shadow-sm'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  Egresos
                </button>
                <button
                  onClick={() => setImputationViewType('ingreso')}
                  className={`px-3 py-1 text-xs font-bold rounded-lg transition-all ${
                    imputationViewType === 'ingreso'
                      ? 'bg-emerald-600 text-white shadow-sm'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  Ingresos
                </button>
              </div>
            </div>

            {imputationBreakdown.length === 0 ? (
              <div className="p-6 text-center text-xs text-slate-400">
                No hay movimientos registrados con imputación para {imputationViewType === 'ingreso' ? 'ingresos' : 'egresos'} en el período seleccionado.
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                {imputationBreakdown.map(imp => (
                  <div 
                    key={imp.key}
                    className="p-3 bg-slate-50 dark:bg-slate-950/40 rounded-xl border border-slate-200 dark:border-slate-800"
                  >
                    <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400 block mb-1 truncate">
                      {imp.label}
                    </span>
                    <p className={`text-base font-bold font-mono tabular-nums ${
                      imputationViewType === 'ingreso' ? 'text-emerald-600 dark:text-emerald-400' : 'text-slate-900 dark:text-white'
                    }`}>
                      {formatCurrency(imp.amount)}
                    </p>
                    <div className="flex items-center justify-between text-[11px] text-slate-400 mt-1">
                      <span>{imp.percentage}% del total</span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Modal for viewing receipt image */}
      {selectedReceiptTx && (
        <ReceiptViewerModal
          isOpen={!!selectedReceiptTx}
          onClose={() => setSelectedReceiptTx(null)}
          imageUrl={selectedReceiptTx.comprobanteUrl}
          fileName={selectedReceiptTx.comprobanteNombre}
          title="Comprobante de Movimiento"
          detail={selectedReceiptTx.detalle}
          amount={formatCurrency(selectedReceiptTx.monto)}
          transactionId={selectedReceiptTx.id}
          fechaContable={selectedReceiptTx.fechaContable}
        />
      )}

      {/* Read-Only Capsule Detail Modal */}
      <TransactionDetailModal
        isOpen={!!viewingTx}
        transaction={viewingTx}
        onClose={() => setViewingTx(null)}
        onEdit={onEditTransaction}
      />
    </div>
  );
};
