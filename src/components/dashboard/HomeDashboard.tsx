import React, { useState, Suspense, lazy } from 'react';
import { 
  Building2, 
  CreditCard as CreditCardIcon, 
  ArrowUpRight, 
  ArrowDownLeft, 
  Calendar, 
  ChevronRight, 
  Wallet,
  TrendingUp,
  TrendingDown,
  Landmark,
  Scale,
  CheckCircle2,
  AlertCircle,
  Sparkles,
  FileSpreadsheet
} from 'lucide-react';
import { NumericInput } from '../common/NumericInput';
import { useFinance, formatCurrency, getTodayStr } from '../../context/FinanceContext';
import { Transaction } from '../../types/finance';

const BankReconciliationModal = lazy(() =>
  import('./BankReconciliationModal').then(m => ({ default: m.BankReconciliationModal }))
);

interface HomeDashboardProps {
  onOpenWheel?: () => void;
  onNavigateToTab: (tab: string) => void;
  onEditTransaction?: (tx: Transaction) => void;
  onOpenPrefilledTransaction?: (draft: Partial<Transaction>) => void;
}

export const HomeDashboard: React.FC<HomeDashboardProps> = ({
  onNavigateToTab,
  onEditTransaction,
  onOpenPrefilledTransaction,
}) => {
  const { 
    accounts, 
    creditCards, 
    getMonthlyCheckingBalances, 
    getCreditCardUsageSummaries,
    dateMode,
    setDateMode
  } = useFinance();

  const currentYM = getTodayStr().slice(0, 7); // e.g. "2026-10"
  const [selectedMonth, setSelectedMonth] = useState<string>(currentYM);
  const [reconcilingAccountId, setReconcilingAccountId] = useState<string | null>(null);

  // User-entered bank balances for reconciliation (stored in localStorage)
  const [bankBalances, setBankBalances] = useState<Record<string, string>>(() => {
    try {
      const saved = localStorage.getItem('ga_finan_bank_reconciliation');
      return saved ? JSON.parse(saved) : {};
    } catch {
      return {};
    }
  });

  const handleBankBalanceChange = (accId: string, cleanVal: string) => {
    setBankBalances(prev => {
      const updated = { ...prev, [accId]: cleanVal };
      try {
        localStorage.setItem('ga_finan_bank_reconciliation', JSON.stringify(updated));
      } catch {}
      return updated;
    });
  };

  const handleClearBankBalance = (accId: string) => {
    setBankBalances(prev => {
      const updated = { ...prev };
      delete updated[accId];
      try {
        localStorage.setItem('ga_finan_bank_reconciliation', JSON.stringify(updated));
      } catch {}
      return updated;
    });
  };

  // Monthly checking balances explicitly based on active dateMode
  const checkingBalances = getMonthlyCheckingBalances(selectedMonth, dateMode);
  const cardSummaries = getCreditCardUsageSummaries(dateMode);

  // Aggregate stats for current month based on selected date criteria
  const totalMonthIncome = checkingBalances.reduce((acc, curr) => acc + curr.monthIncomes, 0);
  const totalMonthExpense = checkingBalances.reduce((acc, curr) => acc + curr.monthExpenses, 0);
  const totalMonthNet = totalMonthIncome - totalMonthExpense;
  const totalLiquidCheckingBalance = checkingBalances.reduce((acc, curr) => acc + curr.calculatedBalance, 0);

  // Credit quota stats
  const totalCreditLimit = cardSummaries.reduce((acc, c) => acc + c.totalLimit, 0);
  const totalCreditUsed = cardSummaries.reduce((acc, c) => acc + c.usedAmount, 0);
  const totalCreditAvailable = Math.max(0, totalCreditLimit - totalCreditUsed);
  const overallCreditUsagePct = totalCreditLimit > 0 ? Math.round((totalCreditUsed / totalCreditLimit) * 100) : 0;

  return (
    <div className="space-y-6 pb-20 md:pb-10">

      {/* Top Filter Bar: Date Mode Selector & Month Filter */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white dark:bg-slate-900 p-3 sm:p-4 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm">
        {/* Selector de Criterio de Fecha (Fecha de Registro vs Fecha Contable) */}
        <div className="flex flex-wrap items-center gap-2.5">
          <div className="flex items-center gap-2 text-xs font-bold text-slate-700 dark:text-slate-300">
            <Calendar className="w-4 h-4 text-indigo-500 shrink-0" />
            <span>Ver datos por:</span>
          </div>

          <div className="inline-flex p-1 bg-slate-100 dark:bg-slate-800 rounded-xl">
            <button
              type="button"
              onClick={() => setDateMode('registro')}
              className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-all text-center ${
                dateMode === 'registro'
                  ? 'bg-white dark:bg-slate-700 text-indigo-600 dark:text-indigo-300 shadow-sm'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
              }`}
            >
              Fecha de Registro
            </button>
            <button
              type="button"
              onClick={() => setDateMode('contable')}
              className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-all text-center ${
                dateMode === 'contable'
                  ? 'bg-white dark:bg-slate-700 text-indigo-600 dark:text-indigo-300 shadow-sm'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
              }`}
            >
              Fecha Contable
            </button>
          </div>
        </div>

        {/* Month Selector */}
        <div className="flex items-center gap-2 self-start sm:self-auto">
          <span className="text-xs font-medium text-slate-500 dark:text-slate-400">Mes:</span>
          <input
            type="month"
            value={selectedMonth}
            onChange={e => setSelectedMonth(e.target.value)}
            className="px-3 py-1.5 bg-slate-50 dark:bg-slate-800/80 border border-slate-300 dark:border-slate-700 rounded-xl text-xs font-semibold text-slate-700 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-indigo-500 shadow-sm cursor-pointer"
          />
        </div>
      </div>

      {/* Primary KPI Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Total Liquid Checking Balance */}
        <div className="bg-white dark:bg-slate-900 p-5 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm">
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
              Saldo Líquido en Ctas. Ctes.
            </span>
            <div className="w-7 h-7 rounded-lg bg-indigo-50 dark:bg-indigo-950/60 flex items-center justify-center text-indigo-600 dark:text-indigo-400">
              <Wallet className="w-4 h-4" />
            </div>
          </div>
          <p className="text-2xl font-black text-slate-900 dark:text-white font-mono tabular-nums">
            {formatCurrency(totalLiquidCheckingBalance)}
          </p>
          <div className="mt-2 text-[11px] text-slate-500 dark:text-slate-400 flex items-center gap-1">
            <span>{checkingBalances.length} cuentas corrientes activas</span>
          </div>
        </div>

        {/* Monthly Cleared Income */}
        <div className="bg-white dark:bg-slate-900 p-5 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm">
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
              Ingresos ({dateMode === 'contable' ? 'Contable' : 'Registro'})
            </span>
            <div className="w-7 h-7 rounded-lg bg-emerald-50 dark:bg-emerald-950/60 flex items-center justify-center text-emerald-600 dark:text-emerald-400">
              <ArrowDownLeft className="w-4 h-4" />
            </div>
          </div>
          <p className="text-2xl font-black text-emerald-600 dark:text-emerald-400 font-mono tabular-nums">
            +{formatCurrency(totalMonthIncome)}
          </p>
          <div className="mt-2 text-[11px] text-slate-500 dark:text-slate-400">
            Abonos del mes seleccionado
          </div>
        </div>

        {/* Monthly Cleared Expenses */}
        <div className="bg-white dark:bg-slate-900 p-5 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm">
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
              Egresos ({dateMode === 'contable' ? 'Contable' : 'Registro'})
            </span>
            <div className="w-7 h-7 rounded-lg bg-rose-50 dark:bg-rose-950/60 flex items-center justify-center text-rose-600 dark:text-rose-400">
              <ArrowUpRight className="w-4 h-4" />
            </div>
          </div>
          <p className="text-2xl font-black text-rose-600 dark:text-rose-400 font-mono tabular-nums">
            -{formatCurrency(totalMonthExpense)}
          </p>
          <div className="mt-2 text-[11px] text-slate-500 dark:text-slate-400">
            Cargos y pagos procesados
          </div>
        </div>

        {/* Monthly Net Flow */}
        <div className="bg-white dark:bg-slate-900 p-5 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm">
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
              Flujo Neto Mensual
            </span>
            <span className={`text-xs font-bold px-2 py-0.5 rounded ${
              totalMonthNet >= 0 
                ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/80 dark:text-emerald-300' 
                : 'bg-rose-100 text-rose-800 dark:bg-rose-950/80 dark:text-rose-300'
            }`}>
              {totalMonthNet >= 0 ? 'Superávit' : 'Déficit'}
            </span>
          </div>
          <p className={`text-2xl font-black font-mono tabular-nums ${
            totalMonthNet >= 0 ? 'text-slate-900 dark:text-white' : 'text-rose-600 dark:text-rose-400'
          }`}>
            {totalMonthNet >= 0 ? '+' : ''}{formatCurrency(totalMonthNet)}
          </p>
          <div className="mt-2 text-[11px] text-slate-500 dark:text-slate-400">
            Resultado neto del período
          </div>
        </div>
      </div>

      {/* MANDATORY SECTION: Saldo por Cuenta Corriente del Mes (Basado en Fecha Contable) */}
      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <Building2 className="w-5 h-5 text-indigo-500" />
              <span>
                Saldos por Cuenta Corriente del Mes ({dateMode === 'contable' ? 'Fecha Contable' : 'Fecha Registro'})
              </span>
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Cálculo del período según {dateMode === 'contable' ? 'fecha contable de cartola' : 'fecha real de operación registrada'}
            </p>
          </div>
          <button
            onClick={() => onNavigateToTab('cuentas')}
            className="text-xs font-semibold text-indigo-600 dark:text-indigo-400 hover:underline flex items-center gap-0.5"
          >
            <span>Ver todas las cuentas</span>
            <ChevronRight className="w-3.5 h-3.5" />
          </button>
        </div>

        {checkingBalances.length === 0 ? (
          <div className="bg-white dark:bg-slate-900 border border-dashed border-slate-300 dark:border-slate-800 rounded-2xl p-8 text-center">
            <Building2 className="w-9 h-9 mx-auto mb-2 text-slate-400" />
            <h3 className="text-sm font-bold text-slate-800 dark:text-slate-100">No hay cuentas bancarias registradas</h3>
            <p className="text-xs text-slate-400 mt-1 max-w-sm mx-auto">
              Agrega tus cuentas bancarias para visualizar aquí tus saldos consolidados e ingresos y egresos del mes.
            </p>
            <button
              onClick={() => onNavigateToTab('cuentas')}
              className="mt-3 px-3.5 py-1.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-xs font-semibold shadow-sm transition-all inline-flex items-center gap-1.5"
            >
              <span>Agregar Cuenta Bancaria</span>
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {checkingBalances.map((acc) => {
              const isFav = accounts.find(a => a.id === acc.accountId)?.isFavorite;
              const rawEntered = bankBalances[acc.accountId];
              const hasEntered = rawEntered !== undefined && rawEntered !== '' && rawEntered !== '-';
              const userBankNumber = hasEntered ? Number(rawEntered) : null;
              const appBalance = acc.calculatedBalance;
              const diff = userBankNumber !== null ? (appBalance - userBankNumber) : null;

              return (
                <div 
                  key={acc.accountId}
                  className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/90 dark:border-slate-800/90 p-5 shadow-sm hover:shadow-md hover:border-indigo-400/40 dark:hover:border-indigo-500/40 transition-all flex flex-col justify-between relative overflow-hidden group"
                >
                  {/* Top accent bar with bank color */}
                  <div 
                    className="absolute top-0 left-0 right-0 h-1.5 transition-all group-hover:h-2"
                    style={{ backgroundColor: acc.color || '#6366f1' }}
                  />

                  {/* Header info */}
                  <div>
                    <div className="flex items-start justify-between gap-2 pt-1">
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2">
                          <span 
                            className="w-3 h-3 rounded-full shrink-0 ring-2 ring-white dark:ring-slate-900 shadow-sm" 
                            style={{ backgroundColor: acc.color || '#6366f1' }} 
                          />
                          <span className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 truncate flex items-center gap-1">
                            {acc.bankName}
                            {isFav && (
                              <span className="text-amber-500 text-xs" title="Cuenta favorita">⭐</span>
                            )}
                          </span>
                        </div>
                        <h3 className="text-base font-extrabold text-slate-900 dark:text-white mt-1 truncate">
                          {acc.accountName}
                        </h3>
                        <div className="mt-1">
                          <span className="inline-flex items-center text-[11px] font-mono px-2 py-0.5 rounded-md bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400 border border-slate-200/60 dark:border-slate-700/60">
                            N° {acc.accountNumber}
                          </span>
                        </div>
                      </div>
                      <span className="text-[11px] font-bold uppercase tracking-wider px-2.5 py-1 bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300 rounded-lg border border-indigo-200/60 dark:border-indigo-800/50 shrink-0">
                        Cta. Cte.
                      </span>
                    </div>

                    {/* HERO: Saldo Consolidado */}
                    <div className="mt-4 p-4 rounded-xl bg-gradient-to-br from-slate-50 via-slate-50/80 to-slate-100/70 dark:from-slate-950/90 dark:via-slate-950/70 dark:to-slate-900/80 border border-slate-200/80 dark:border-slate-800/80 shadow-inner relative overflow-hidden">
                      <div 
                        className="absolute -right-6 -bottom-6 w-24 h-24 rounded-full opacity-10 dark:opacity-20 blur-xl pointer-events-none"
                        style={{ backgroundColor: acc.color || '#6366f1' }}
                      />
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-bold text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
                          <Wallet className="w-3.5 h-3.5 text-indigo-500" />
                          <span>Saldo Consolidado</span>
                        </span>
                        <span className="text-[10px] font-extrabold uppercase tracking-wider px-2 py-0.5 rounded-full bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20">
                          Disponible
                        </span>
                      </div>
                      <div className="mt-2 text-2xl sm:text-3xl font-black font-mono tracking-tight text-slate-900 dark:text-white tabular-nums">
                        {formatCurrency(acc.calculatedBalance)}
                      </div>
                    </div>

                    {/* Conciliación Bancaria: Saldo Banco & Diferencia contable */}
                    <div className="mt-3 p-3.5 rounded-xl bg-slate-50/90 dark:bg-slate-950/80 border border-slate-200/90 dark:border-slate-800/90 space-y-2.5">
                      <div className="flex items-center justify-between">
                        <label 
                          htmlFor={`bank-bal-input-${acc.accountId}`}
                          className="text-xs font-bold text-slate-700 dark:text-slate-200 flex items-center gap-1.5"
                        >
                          <Landmark className="w-3.5 h-3.5 text-indigo-500 shrink-0" />
                          <span>Saldo del Banco:</span>
                        </label>
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => handleBankBalanceChange(acc.accountId, String(acc.calculatedBalance))}
                            className="text-[10px] font-semibold text-indigo-600 dark:text-indigo-400 hover:underline"
                            title="Copiar saldo de la aplicación para cuadrar"
                          >
                            Copiar saldo app
                          </button>
                          {hasEntered && (
                            <button
                              type="button"
                              onClick={() => handleClearBankBalance(acc.accountId)}
                              className="text-[10px] font-semibold text-slate-400 hover:text-rose-500 transition-colors"
                            >
                              Limpiar
                            </button>
                          )}
                        </div>
                      </div>

                      {/* Caja de texto para ingresar saldo del banco directamente vía teclado */}
                      <div className="relative">
                        <span className="absolute left-3 top-1/2 -translate-y-1/2 text-sm font-bold font-mono text-slate-400 select-none">
                          $
                        </span>
                        <NumericInput
                          id={`bank-bal-input-${acc.accountId}`}
                          value={bankBalances[acc.accountId] ?? ''}
                          onChange={(cleanVal) => handleBankBalanceChange(acc.accountId, cleanVal)}
                          placeholder="Ingresar saldo cartola..."
                          allowNegative={true}
                          className="w-full pl-7 pr-3 py-2 bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-lg text-base sm:text-lg font-black font-mono text-slate-900 dark:text-white placeholder:text-slate-400 placeholder:font-normal placeholder:text-xs focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 transition-all tabular-nums shadow-inner"
                        />
                      </div>

                      {/* Diferencia contable */}
                      <div className="pt-2 border-t border-slate-200/60 dark:border-slate-800/60 flex items-center justify-between">
                        <span className="text-xs font-bold text-slate-600 dark:text-slate-300 flex items-center gap-1.5">
                          <Scale className="w-3.5 h-3.5 text-indigo-500 shrink-0" />
                          <span>Diferencia contable:</span>
                        </span>

                        {diff === null ? (
                          <span className="text-xs font-medium text-slate-400 italic">
                            Ingresa saldo banco
                          </span>
                        ) : diff === 0 ? (
                          <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20 text-xs sm:text-sm font-black font-mono tabular-nums">
                            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
                            <span>$0 (Cuadrado)</span>
                          </div>
                        ) : (
                          <div className={`flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs sm:text-sm font-black font-mono tabular-nums border ${
                            diff > 0 
                              ? 'bg-amber-500/10 text-amber-600 dark:text-amber-400 border-amber-500/20' 
                              : 'bg-rose-500/10 text-rose-600 dark:text-rose-400 border-rose-500/20'
                          }`}>
                            <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                            <span>{diff > 0 ? '+' : ''}{formatCurrency(diff)}</span>
                          </div>
                        )}
                      </div>

                      {/* Botón de Conciliación de Cartola con Vertex AI */}
                      <div className="pt-2 border-t border-slate-200/60 dark:border-slate-800/60">
                        <button
                          type="button"
                          onClick={() => setReconcilingAccountId(acc.accountId)}
                          className="w-full py-2 px-3 rounded-lg bg-gradient-to-r from-indigo-600/10 via-violet-600/10 to-indigo-600/10 hover:from-indigo-600/20 hover:via-violet-600/20 hover:to-indigo-600/20 dark:from-indigo-500/15 dark:via-violet-500/15 dark:to-indigo-500/15 dark:hover:from-indigo-500/25 dark:hover:via-violet-500/25 dark:hover:to-indigo-500/25 border border-indigo-500/25 text-indigo-700 dark:text-indigo-300 text-xs font-bold flex items-center justify-center gap-2 transition-all cursor-pointer"
                        >
                          <Sparkles className="w-3.5 h-3.5 text-indigo-500 shrink-0" />
                          <span>Conciliar Cartola Bancaria (IA)</span>
                          <FileSpreadsheet className="w-3.5 h-3.5 opacity-75 shrink-0" />
                        </button>
                      </div>
                    </div>

                    {/* 2-Column: Ingresos Mes vs Egresos Mes */}
                    <div className="grid grid-cols-2 gap-2.5 mt-3">
                      <div className="p-3 rounded-xl bg-emerald-50/70 dark:bg-emerald-950/25 border border-emerald-200/60 dark:border-emerald-900/40">
                        <div className="flex items-center gap-1 text-[11px] font-bold text-emerald-700 dark:text-emerald-300 uppercase tracking-wider">
                          <ArrowDownLeft className="w-3.5 h-3.5 shrink-0 text-emerald-600 dark:text-emerald-400" />
                          <span>Ingresos Mes</span>
                        </div>
                        <div className="mt-1.5 text-base sm:text-lg font-black font-mono text-emerald-600 dark:text-emerald-400 tabular-nums">
                          +{formatCurrency(acc.monthIncomes)}
                        </div>
                      </div>

                      <div className="p-3 rounded-xl bg-rose-50/70 dark:bg-rose-950/25 border border-rose-200/60 dark:border-rose-900/40">
                        <div className="flex items-center gap-1 text-[11px] font-bold text-rose-700 dark:text-rose-300 uppercase tracking-wider">
                          <ArrowUpRight className="w-3.5 h-3.5 shrink-0 text-rose-600 dark:text-rose-400" />
                          <span>Egresos Mes</span>
                        </div>
                        <div className="mt-1.5 text-base sm:text-lg font-black font-mono text-rose-600 dark:text-rose-400 tabular-nums">
                          -{formatCurrency(acc.monthExpenses)}
                        </div>
                      </div>
                    </div>

                    {/* Flujo Neto Mes Banner */}
                    <div className={`mt-3 p-3 rounded-xl border flex items-center justify-between ${
                      acc.monthlyNet >= 0 
                        ? 'bg-emerald-500/10 dark:bg-emerald-500/15 border-emerald-500/30' 
                        : 'bg-rose-500/10 dark:bg-rose-500/15 border-rose-500/30'
                    }`}>
                      <div className="flex items-center gap-2">
                        {acc.monthlyNet >= 0 ? (
                          <TrendingUp className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                        ) : (
                          <TrendingDown className="w-4 h-4 text-rose-600 dark:text-rose-400 shrink-0" />
                        )}
                        <span className="text-xs font-bold text-slate-700 dark:text-slate-200">
                          Flujo Neto Mes:
                        </span>
                      </div>
                      <div className={`text-base sm:text-lg font-black font-mono tabular-nums ${
                        acc.monthlyNet >= 0 
                          ? 'text-emerald-600 dark:text-emerald-400' 
                          : 'text-rose-600 dark:text-rose-400'
                      }`}>
                        {acc.monthlyNet >= 0 ? '+' : ''}{formatCurrency(acc.monthlyNet)}
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
      )}
      </section>

      {/* Parallel Credit Cards Quota Overview */}
      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <CreditCardIcon className="w-5 h-5 text-indigo-500" />
              <span>Control de Tarjetas de Crédito & Cupos</span>
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Cupo total: {formatCurrency(totalCreditLimit)} · Disponible: {formatCurrency(totalCreditAvailable)} ({100 - overallCreditUsagePct}%)
            </p>
          </div>
          <button
            onClick={() => onNavigateToTab('tarjetas')}
            className="text-xs font-semibold text-indigo-600 dark:text-indigo-400 hover:underline flex items-center gap-0.5"
          >
            <span>Gestionar tarjetas</span>
            <ChevronRight className="w-3.5 h-3.5" />
          </button>
        </div>

        {cardSummaries.length === 0 ? (
          <div className="bg-white dark:bg-slate-900 border border-dashed border-slate-300 dark:border-slate-800 rounded-2xl p-8 text-center">
            <CreditCardIcon className="w-9 h-9 mx-auto mb-2 text-slate-400" />
            <h3 className="text-sm font-bold text-slate-800 dark:text-slate-100">No hay tarjetas de crédito registradas</h3>
            <p className="text-xs text-slate-400 mt-1 max-w-sm mx-auto">
              Registra tus tarjetas de crédito para controlar tus cupos utilizados y disponibles, fechas de corte y pagos.
            </p>
            <button
              onClick={() => onNavigateToTab('tarjetas')}
              className="mt-3 px-3.5 py-1.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-xs font-semibold shadow-sm transition-all inline-flex items-center gap-1.5"
            >
              <span>Agregar Tarjeta de Crédito</span>
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {cardSummaries.map((card) => (
              <div 
                key={card.cardId}
                className="relative overflow-hidden bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-5 shadow-sm"
              >
              <div className="flex items-start justify-between">
                <div>
                  <span className="text-xs font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500 flex items-center gap-1">
                    {card.bankName}
                    {creditCards.find(c => c.id === card.cardId)?.isFavorite && (
                      <span className="text-amber-500 text-[10px]" title="Tarjeta favorita">⭐</span>
                    )}
                  </span>
                  <h3 className="text-base font-bold text-slate-900 dark:text-slate-100 mt-0.5">
                    {card.cardName}
                  </h3>
                  <span className="text-xs font-mono text-slate-500 dark:text-slate-400">
                    •••• {card.lastFourDigits}
                  </span>
                </div>
                <span className="text-xs font-semibold px-2.5 py-1 bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 rounded-lg uppercase">
                  {card.cardType}
                </span>
              </div>

              {/* Progress bar of used credit */}
              <div className="mt-4">
                <div className="flex justify-between text-xs mb-1.5">
                  <span className="text-slate-500 dark:text-slate-400">
                    Cupo Usado: <strong className="text-slate-900 dark:text-white font-mono tabular-nums">{formatCurrency(card.usedAmount)}</strong>
                  </span>
                  <span className="font-semibold text-indigo-600 dark:text-indigo-400 font-mono">
                    {card.usagePercentage}%
                  </span>
                </div>
                <div className="w-full h-2.5 bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden">
                  <div 
                    className={`h-full rounded-full transition-all duration-500 ${
                      card.usagePercentage > 75 
                        ? 'bg-rose-500' 
                        : card.usagePercentage > 45 
                          ? 'bg-amber-500' 
                          : 'bg-indigo-600'
                    }`}
                    style={{ width: `${card.usagePercentage}%` }}
                  />
                </div>
              </div>

              {/* Footer numbers */}
              <div className="mt-4 pt-3 border-t border-slate-100 dark:border-slate-800 grid grid-cols-3 gap-2 text-center text-xs">
                <div className="text-left">
                  <span className="text-[10px] text-slate-400 block">Cupo Total</span>
                  <span className="font-mono font-semibold text-slate-800 dark:text-slate-200 tabular-nums">
                    {formatCurrency(card.totalLimit)}
                  </span>
                </div>
                <div className="text-left">
                  <span className="text-[10px] text-slate-400 block">Disponible</span>
                  <span className="font-mono font-bold text-emerald-600 dark:text-emerald-400 tabular-nums">
                    {formatCurrency(card.availableAmount)}
                  </span>
                </div>
                <div className="text-right">
                  <span className="text-[10px] text-slate-400 block">Corte / Pago</span>
                  <span className="font-mono text-slate-600 dark:text-slate-400 text-[11px]">
                    Día {card.cutoffDay} / {card.paymentDay}
                  </span>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
      </section>

      {/* Modal de Conciliación Bancaria con Vertex AI */}
      {reconcilingAccountId && (() => {
        const targetAcc = accounts.find(a => a.id === reconcilingAccountId);
        const balInfo = checkingBalances.find(b => b.accountId === reconcilingAccountId);
        if (!targetAcc || !balInfo) return null;
        return (
          <Suspense fallback={null}>
            <BankReconciliationModal
              isOpen={true}
              onClose={() => setReconcilingAccountId(null)}
              account={targetAcc}
              appCurrentBalance={balInfo.calculatedBalance}
              currentBankBalanceInput={bankBalances[targetAcc.id]}
              onApplyBankBalance={handleBankBalanceChange}
              onOpenPrefilledTransaction={(draft) => {
                if (onOpenPrefilledTransaction) {
                  onOpenPrefilledTransaction(draft);
                }
              }}
              onEditTransaction={(tx) => {
                if (onEditTransaction) {
                  onEditTransaction(tx);
                }
              }}
            />
          </Suspense>
        );
      })()}
    </div>
  );
};
