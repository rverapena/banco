import React, { useState, useMemo, useRef } from 'react';
import {
  X,
  Upload,
  FileSpreadsheet,
  FileText,
  Sparkles,
  CheckCircle2,
  AlertTriangle,
  AlertCircle,
  Calendar,
  ArrowDownLeft,
  ArrowUpRight,
  Plus,
  Edit3,
  RefreshCw,
  Scale,
  Landmark,
  Check,
  Loader2,
  FileCheck2,
  Clock,
} from 'lucide-react';
import {
  useFinance,
  formatCurrency,
  formatDateSpanish,
  getCurrentTimeStr,
} from '../../context/FinanceContext';
import { BankAccount, Transaction } from '../../types/finance';
import { api } from '../../services/api';
import { readFileAsDataUrl } from '../../utils/fileUtils';
import {
  reconcileBankStatement,
  StatementMovement,
  StatementSummary,
} from '../../utils/bankReconciliation';
import { useToast } from '../../context/ToastContext';

interface BankReconciliationModalProps {
  isOpen: boolean;
  onClose: () => void;
  account: BankAccount;
  appCurrentBalance: number;
  currentBankBalanceInput?: string;
  onApplyBankBalance: (accountId: string, newBalanceStr: string) => void;
  onOpenPrefilledTransaction: (draft: Partial<Transaction>) => void;
  onEditTransaction: (tx: Transaction) => void;
}

type ActiveTab = 'missing' | 'extra' | 'diffs' | 'matched';

export const BankReconciliationModal: React.FC<BankReconciliationModalProps> = ({
  isOpen,
  onClose,
  account,
  appCurrentBalance,
  onApplyBankBalance,
  onOpenPrefilledTransaction,
  onEditTransaction,
}) => {
  const {
    transactions,
    categories,
    addTransaction,
    updateTransaction,
    toggleTransactionStatus,
    dateMode,
  } = useFinance();
  const { showSuccess, showError } = useToast();

  const fileInputRef = useRef<HTMLInputElement>(null);

  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [uploadedFileName, setUploadedFileName] = useState<string>('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [statementSummary, setStatementSummary] = useState<StatementSummary | null>(null);
  const [statementMovements, setStatementMovements] = useState<StatementMovement[]>([]);

  // Rango de revisión dinámico (inicializado automáticamente desde la cartola detectada por Vertex AI)
  const [customStartDate, setCustomStartDate] = useState<string>('');
  const [customEndDate, setCustomEndDate] = useState<string>('');

  const [activeTab, setActiveTab] = useState<ActiveTab>('missing');

  // Cálculo reactivo de la conciliación en base a las transacciones actuales de GA_Finan y el rango
  const report = useMemo(() => {
    if (!statementSummary) return null;
    return reconcileBankStatement({
      accountId: account.id,
      appCurrentBalance,
      transactions,
      statementSummary,
      statementMovements,
      customStartDate: customStartDate || undefined,
      customEndDate: customEndDate || undefined,
      dateMode,
    });
  }, [
    statementSummary,
    statementMovements,
    account.id,
    appCurrentBalance,
    transactions,
    customStartDate,
    customEndDate,
    dateMode,
  ]);

  if (!isOpen) return null;

  const inferImputationFromDescription = (desc: string, tipo: 'ingreso' | 'egreso'): string => {
    const lower = desc.toLowerCase();
    if (tipo === 'ingreso') {
      if (lower.includes('sueldo') || lower.includes('remuneracion')) return 'abono_sueldo';
      if (lower.includes('interes') || lower.includes('rescate') || lower.includes('dap'))
        return 'intereses_inversion';
      if (lower.includes('devolucion') || lower.includes('reembolso') || lower.includes('reversa'))
        return 'reembolso';
      return 'transferencia_recibida';
    } else {
      if (lower.includes('comision') || lower.includes('mantencion') || lower.includes('impuesto'))
        return 'comision_banco';
      if (lower.includes('pac ') || lower.includes('pat ') || lower.includes('cargo automatico'))
        return 'cargo_cuenta_corriente';
      if (lower.includes('giro') || lower.includes('cajero') || lower.includes('atm'))
        return 'giro_cajero';
      if (
        lower.includes('traspaso') ||
        lower.includes('transferencia') ||
        lower.includes('tef ')
      )
        return 'transferencia_emitida';
      return 'tarjeta_debito';
    }
  };

  const handleFileSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const maxBytes = 14 * 1024 * 1024; // 14 MB
    if (file.size > maxBytes) {
      setErrorMsg('El archivo supera el tamaño máximo permitido de 14 MB.');
      if (fileInputRef.current) fileInputRef.current.value = '';
      return;
    }

    setIsAnalyzing(true);
    setErrorMsg(null);
    setUploadedFileName(file.name);

    try {
      const dataUrl = await readFileAsDataUrl(file);
      const response = await api.transactions.analyzeStatement({
        fileBase64: dataUrl,
        mimeType: file.type || undefined,
        fileName: file.name,
        bankName: account.bankName,
        accountNumber: account.accountNumber,
      });

      const { resumenCartola, movimientos } = response.data;
      const withIds: StatementMovement[] = (movimientos || []).map((m, idx) => ({
        ...m,
        id: `stmt-${idx}-${m.fecha}-${m.monto}`,
      }));

      setStatementSummary(resumenCartola);
      setStatementMovements(withIds);
      setCustomStartDate(resumenCartola.fechaDesde || '');
      setCustomEndDate(resumenCartola.fechaHasta || '');

      showSuccess(
        `Vertex AI leyó ${withIds.length} movimientos de la cartola (${formatDateSpanish(
          resumenCartola.fechaDesde
        )} al ${formatDateSpanish(resumenCartola.fechaHasta)}).`,
        'Cartola procesada'
      );
    } catch (err: any) {
      const msg = err?.message || 'Error al analizar la cartola bancaria con Vertex AI.';
      setErrorMsg(msg);
      showError(msg, 'Error en Conciliación');
    } finally {
      setIsAnalyzing(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const handleCreateQuickDraft = (stmt: StatementMovement) => {
    const defaultCat = categories.find(c =>
      stmt.tipo === 'ingreso'
        ? c.type === 'ingreso' || c.type === 'ambos'
        : c.type === 'egreso' || c.type === 'ambos'
    );
    addTransaction({
      movementType: stmt.tipo,
      accountId: account.id,
      monto: stmt.monto,
      tipoImputacion: inferImputationFromDescription(stmt.descripcion, stmt.tipo),
      categoria: defaultCat?.name || 'Por Clasificar',
      subcategoria: defaultCat?.subcategories?.[0] || 'Conciliación Cartola',
      fechaRegistro: stmt.fecha,
      horaRegistro: getCurrentTimeStr(),
      fechaContable: stmt.fecha,
      detalle: `[Cartola] ${stmt.descripcion}${stmt.numeroOperacion ? ` (Op. ${stmt.numeroOperacion})` : ''}`,
      estado: 'borrador',
    });
    showSuccess(
      `Movimiento de ${formatCurrency(stmt.monto)} creado como borrador.`,
      'Borrador creado'
    );
  };

  const handleOpenCompleteModal = (stmt: StatementMovement) => {
    onOpenPrefilledTransaction({
      movementType: stmt.tipo,
      accountId: account.id,
      monto: stmt.monto,
      tipoImputacion: inferImputationFromDescription(stmt.descripcion, stmt.tipo),
      fechaRegistro: stmt.fecha,
      horaRegistro: getCurrentTimeStr(),
      fechaContable: stmt.fecha,
      detalle: `${stmt.descripcion}${stmt.numeroOperacion ? ` (Op. ${stmt.numeroOperacion})` : ''}`,
      estado: 'vigente',
    });
  };

  const handleSyncAccountingDate = (txId: string, newFechaContable: string) => {
    updateTransaction(txId, { fechaContable: newFechaContable });
    showSuccess(
      `Fecha contable actualizada a ${formatDateSpanish(newFechaContable)}.`,
      'Fecha sincronizada'
    );
  };

  const handleSyncAmountToStatement = (txId: string, newAmount: number) => {
    updateTransaction(txId, { monto: newAmount });
    showSuccess(
      `Monto actualizado a ${formatCurrency(newAmount)} según cartola.`,
      'Monto corregido'
    );
  };

  const dateMismatchPairs = report
    ? report.matched.filter(pair => pair.hasDateMismatch)
    : [];
  const totalDiffsCount =
    (report?.amountDiscrepancies.length || 0) + dateMismatchPairs.length;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-2 sm:p-4 bg-slate-950/80 backdrop-blur-sm animate-in fade-in duration-200"
      onClick={onClose}
    >
      <div
        className="w-full max-w-5xl max-h-[92vh] bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-2xl flex flex-col overflow-hidden"
        onClick={e => e.stopPropagation()}
      >
        {/* Top Accent Line */}
        <div
          className="h-1.5 w-full shrink-0"
          style={{ backgroundColor: account.color || '#6366f1' }}
        />

        {/* Modal Header */}
        <div className="px-4 sm:px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-indigo-50 dark:bg-indigo-950/70 border border-indigo-200/60 dark:border-indigo-800/60 flex items-center justify-center text-indigo-600 dark:text-indigo-400 shrink-0">
              <Scale className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <h2 className="text-base sm:text-lg font-extrabold text-slate-900 dark:text-white truncate">
                  Conciliación Bancaria con Vertex AI
                </h2>
                <span className="inline-flex items-center gap-1 text-[11px] font-bold uppercase px-2 py-0.5 rounded-md bg-indigo-50 dark:bg-indigo-950/80 text-indigo-600 dark:text-indigo-300 border border-indigo-200/60 dark:border-indigo-800/60">
                  <Sparkles className="w-3 h-3" />
                  Gemini IA
                </span>
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400 truncate mt-0.5">
                {account.bankName} · <strong>{account.accountName}</strong> (N° {account.accountNumber})
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {statementSummary && (
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                disabled={isAnalyzing}
                className="px-3 py-1.5 rounded-xl text-xs font-semibold bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 flex items-center gap-1.5 transition-colors"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${isAnalyzing ? 'animate-spin' : ''}`} />
                <span className="hidden sm:inline">Subir otra cartola</span>
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              className="p-2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Hidden File Input */}
        <input
          ref={fileInputRef}
          type="file"
          accept=".xlsx,.xls,.csv,.txt,.pdf,image/*"
          onChange={handleFileSelect}
          className="hidden"
        />

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-5">
          {/* Error Banner */}
          {errorMsg && (
            <div className="p-3.5 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800/70 flex items-start gap-2.5 text-rose-700 dark:text-rose-300 text-xs">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-rose-500" />
              <div className="flex-1">
                <p className="font-bold">Error al procesar la cartola</p>
                <p className="mt-0.5">{errorMsg}</p>
              </div>
            </div>
          )}

          {/* STEP 1: Upload Zone when no statement is loaded yet or analyzing */}
          {(!statementSummary || isAnalyzing) && (
            <div className="border-2 border-dashed border-indigo-300/80 dark:border-indigo-800/70 rounded-2xl p-8 sm:p-10 text-center bg-gradient-to-b from-indigo-50/40 to-transparent dark:from-indigo-950/20 dark:to-transparent">
              {isAnalyzing ? (
                <div className="space-y-3 py-4">
                  <div className="w-14 h-14 rounded-2xl bg-indigo-600/10 dark:bg-indigo-500/15 border border-indigo-500/30 flex items-center justify-center mx-auto text-indigo-600 dark:text-indigo-400">
                    <Loader2 className="w-7 h-7 animate-spin" />
                  </div>
                  <h3 className="text-base font-bold text-slate-900 dark:text-white">
                    Vertex AI está leyendo los registros de tu cartola...
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400 max-w-md mx-auto">
                    Extrayendo fechas, glosas, cargos, abonos y saldos desde{' '}
                    <span className="font-mono font-semibold text-indigo-600 dark:text-indigo-400">
                      {uploadedFileName}
                    </span>{' '}
                    para compararlos con los movimientos de <strong>{account.accountName}</strong>.
                  </p>
                </div>
              ) : (
                <div className="space-y-4">
                  <div className="flex items-center justify-center gap-3">
                    <div className="w-12 h-12 rounded-2xl bg-emerald-500/10 border border-emerald-500/20 flex items-center justify-center text-emerald-600 dark:text-emerald-400">
                      <FileSpreadsheet className="w-6 h-6" />
                    </div>
                    <div className="w-12 h-12 rounded-2xl bg-indigo-500/10 border border-indigo-500/20 flex items-center justify-center text-indigo-600 dark:text-indigo-400">
                      <FileText className="w-6 h-6" />
                    </div>
                  </div>

                  <div>
                    <h3 className="text-base font-extrabold text-slate-900 dark:text-white">
                      Sube la Cartola Bancaria de {account.accountName}
                    </h3>
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 max-w-lg mx-auto">
                      Vertex AI detectará automáticamente el <strong>rango de fechas de la cartola</strong> (mes actual, meses anteriores o períodos personalizados), leerá cada fila y la cruzará contra tus registros en GA_Finan.
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center justify-center gap-2 text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                    <span className="px-2.5 py-1 rounded-lg bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border border-emerald-200/60 dark:border-emerald-800/60">
                      MS Excel (.xlsx / .xls)
                    </span>
                    <span className="px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700">
                      PDF (.pdf)
                    </span>
                    <span className="px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700">
                      CSV / TXT
                    </span>
                    <span className="px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700">
                      Imagen / Captura (JPG, PNG, WebP)
                    </span>
                  </div>

                  <div className="pt-2">
                    <button
                      type="button"
                      onClick={() => fileInputRef.current?.click()}
                      className="px-5 py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-xs sm:text-sm font-bold shadow-md shadow-indigo-600/20 transition-all inline-flex items-center gap-2 cursor-pointer"
                    >
                      <Upload className="w-4 h-4" />
                      <span>Seleccionar Archivo de Cartola</span>
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* STEP 2: Reconciliation Results */}
          {statementSummary && report && !isAnalyzing && (
            <>
              {/* Detected Date Range Bar */}
              <div className="p-3.5 sm:p-4 rounded-2xl bg-slate-50 dark:bg-slate-950/90 border border-slate-200 dark:border-slate-800 flex flex-col md:flex-row md:items-center justify-between gap-3">
                <div className="flex items-start sm:items-center gap-2.5">
                  <div className="w-8 h-8 rounded-lg bg-indigo-500/10 text-indigo-600 dark:text-indigo-400 flex items-center justify-center shrink-0">
                    <Calendar className="w-4 h-4" />
                  </div>
                  <div>
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-xs font-extrabold text-slate-800 dark:text-slate-100">
                        Alcance de Revisión Detectado en Cartola
                      </span>
                      <span className="text-[11px] font-mono px-2 py-0.5 rounded bg-indigo-50 dark:bg-indigo-950/70 text-indigo-600 dark:text-indigo-300 border border-indigo-200/60 dark:border-indigo-800/60">
                        {uploadedFileName}
                      </span>
                    </div>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                      Se comparan los movimientos de la cartola y de GA_Finan entre el{' '}
                      <strong>{formatDateSpanish(report.startDate)}</strong> y el{' '}
                      <strong>{formatDateSpanish(report.endDate)}</strong>.
                    </p>
                  </div>
                </div>

                {/* Date range inputs to allow fine-tuning */}
                <div className="flex flex-wrap items-center gap-2">
                  <div className="flex items-center gap-1.5">
                    <label className="text-[11px] font-semibold text-slate-500">Desde:</label>
                    <input
                      type="date"
                      value={customStartDate}
                      onChange={e => setCustomStartDate(e.target.value)}
                      className="px-2.5 py-1 bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-lg text-xs font-mono font-semibold text-slate-800 dark:text-slate-200"
                    />
                  </div>
                  <div className="flex items-center gap-1.5">
                    <label className="text-[11px] font-semibold text-slate-500">Hasta:</label>
                    <input
                      type="date"
                      value={customEndDate}
                      onChange={e => setCustomEndDate(e.target.value)}
                      className="px-2.5 py-1 bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-lg text-xs font-mono font-semibold text-slate-800 dark:text-slate-200"
                    />
                  </div>
                </div>
              </div>

              {/* 3 Summary Cards: Saldo Final, Ingresos del Período, Egresos del Período */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5">
                {/* Card 1: Saldo Final Cartola vs Saldo App */}
                <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm flex flex-col justify-between">
                  <div>
                    <div className="flex items-center justify-between text-xs font-bold text-slate-500 dark:text-slate-400">
                      <span className="flex items-center gap-1.5">
                        <Landmark className="w-3.5 h-3.5 text-indigo-500" />
                        Comparativa de Saldo
                      </span>
                      {report.balanceDiff === 0 && (
                        <span className="px-2 py-0.5 rounded-full bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 text-[10px] font-extrabold">
                          Cuadrado
                        </span>
                      )}
                    </div>

                    <div className="mt-3 space-y-1.5 text-xs">
                      <div className="flex items-center justify-between">
                        <span className="text-slate-500">Saldo Cartola:</span>
                        <span className="font-mono font-bold text-slate-900 dark:text-white">
                          {report.statementFinalBalance !== null
                            ? formatCurrency(report.statementFinalBalance)
                            : 'No especificado'}
                        </span>
                      </div>
                      <div className="flex items-center justify-between">
                        <span className="text-slate-500">Saldo Consolidado App:</span>
                        <span className="font-mono font-bold text-slate-900 dark:text-white">
                          {formatCurrency(report.appCurrentBalance)}
                        </span>
                      </div>
                      <div className="pt-1.5 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between">
                        <span className="font-semibold text-slate-700 dark:text-slate-300">
                          Diferencia:
                        </span>
                        {report.balanceDiff === null ? (
                          <span className="text-slate-400 italic">Sin saldo final en archivo</span>
                        ) : (
                          <span
                            className={`font-mono font-black ${
                              report.balanceDiff === 0
                                ? 'text-emerald-600 dark:text-emerald-400'
                                : 'text-amber-600 dark:text-amber-400'
                            }`}
                          >
                            {report.balanceDiff > 0 ? '+' : ''}
                            {formatCurrency(report.balanceDiff)}
                          </span>
                        )}
                      </div>
                    </div>
                  </div>

                  {report.statementFinalBalance !== null && (
                    <button
                      type="button"
                      onClick={() => {
                        onApplyBankBalance(account.id, String(report.statementFinalBalance));
                        showSuccess(
                          `Saldo del banco (${formatCurrency(
                            report.statementFinalBalance!
                          )}) aplicado a la cápsula de ${account.accountName}.`,
                          'Saldo actualizado'
                        );
                      }}
                      className="mt-3 w-full py-1.5 px-3 rounded-xl bg-indigo-50 hover:bg-indigo-100 dark:bg-indigo-950/60 dark:hover:bg-indigo-900/60 text-indigo-600 dark:text-indigo-300 border border-indigo-200/60 dark:border-indigo-800/60 text-[11px] font-bold transition-colors flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      <Check className="w-3.5 h-3.5" />
                      <span>Copiar Saldo Cartola a la Cápsula</span>
                    </button>
                  )}
                </div>

                {/* Card 2: Ingresos / Abonos en el Rango */}
                <div className="p-4 rounded-2xl bg-emerald-50/40 dark:bg-emerald-950/15 border border-emerald-200/70 dark:border-emerald-900/40 flex flex-col justify-between">
                  <div>
                    <div className="flex items-center justify-between text-xs font-bold text-emerald-700 dark:text-emerald-300">
                      <span className="flex items-center gap-1.5">
                        <ArrowDownLeft className="w-3.5 h-3.5" />
                        Abonos / Ingresos en Rango
                      </span>
                      {report.incomesDiff === 0 && (
                        <CheckCircle2 className="w-4 h-4 text-emerald-500" />
                      )}
                    </div>

                    <div className="mt-3 space-y-1.5 text-xs">
                      <div className="flex items-center justify-between">
                        <span className="text-slate-500 dark:text-slate-400">En Cartola:</span>
                        <span className="font-mono font-bold text-emerald-700 dark:text-emerald-300">
                          +{formatCurrency(report.statementIncomes)}
                        </span>
                      </div>
                      <div className="flex items-center justify-between">
                        <span className="text-slate-500 dark:text-slate-400">En App (GA_Finan):</span>
                        <span className="font-mono font-bold text-slate-900 dark:text-white">
                          +{formatCurrency(report.appIncomes)}
                        </span>
                      </div>
                      <div className="pt-1.5 border-t border-emerald-200/50 dark:border-emerald-900/40 flex items-center justify-between">
                        <span className="font-semibold text-slate-700 dark:text-slate-300">
                          Diferencia Abonos:
                        </span>
                        <span
                          className={`font-mono font-black ${
                            report.incomesDiff === 0
                              ? 'text-emerald-600 dark:text-emerald-400'
                              : 'text-amber-600 dark:text-amber-400'
                          }`}
                        >
                          {report.incomesDiff > 0 ? '+' : ''}
                          {formatCurrency(report.incomesDiff)}
                        </span>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Card 3: Egresos / Cargos en el Rango */}
                <div className="p-4 rounded-2xl bg-rose-50/40 dark:bg-rose-950/15 border border-rose-200/70 dark:border-rose-900/40 flex flex-col justify-between">
                  <div>
                    <div className="flex items-center justify-between text-xs font-bold text-rose-700 dark:text-rose-300">
                      <span className="flex items-center gap-1.5">
                        <ArrowUpRight className="w-3.5 h-3.5" />
                        Cargos / Egresos en Rango
                      </span>
                      {report.expensesDiff === 0 && (
                        <CheckCircle2 className="w-4 h-4 text-emerald-500" />
                      )}
                    </div>

                    <div className="mt-3 space-y-1.5 text-xs">
                      <div className="flex items-center justify-between">
                        <span className="text-slate-500 dark:text-slate-400">En Cartola:</span>
                        <span className="font-mono font-bold text-rose-700 dark:text-rose-300">
                          -{formatCurrency(report.statementExpenses)}
                        </span>
                      </div>
                      <div className="flex items-center justify-between">
                        <span className="text-slate-500 dark:text-slate-400">En App (GA_Finan):</span>
                        <span className="font-mono font-bold text-slate-900 dark:text-white">
                          -{formatCurrency(report.appExpenses)}
                        </span>
                      </div>
                      <div className="pt-1.5 border-t border-rose-200/50 dark:border-rose-900/40 flex items-center justify-between">
                        <span className="font-semibold text-slate-700 dark:text-slate-300">
                          Diferencia Cargos:
                        </span>
                        <span
                          className={`font-mono font-black ${
                            report.expensesDiff === 0
                              ? 'text-emerald-600 dark:text-emerald-400'
                              : 'text-rose-600 dark:text-rose-400'
                          }`}
                        >
                          {report.expensesDiff > 0 ? '+' : ''}
                          {formatCurrency(report.expensesDiff)}
                        </span>
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              {/* Navigation Tabs */}
              <div className="flex flex-wrap items-center gap-2 border-b border-slate-200 dark:border-slate-800 pb-2">
                <button
                  type="button"
                  onClick={() => setActiveTab('missing')}
                  className={`px-3.5 py-2 rounded-xl text-xs font-bold flex items-center gap-2 transition-all cursor-pointer ${
                    activeTab === 'missing'
                      ? 'bg-rose-600 text-white shadow-sm'
                      : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
                  }`}
                >
                  <AlertCircle className="w-3.5 h-3.5" />
                  <span>Faltantes en App</span>
                  <span
                    className={`px-1.5 py-0.2 rounded-full text-[10px] font-mono ${
                      activeTab === 'missing'
                        ? 'bg-white/20 text-white'
                        : 'bg-rose-500/15 text-rose-600 dark:text-rose-400'
                    }`}
                  >
                    {report.missingInApp.length}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => setActiveTab('extra')}
                  className={`px-3.5 py-2 rounded-xl text-xs font-bold flex items-center gap-2 transition-all cursor-pointer ${
                    activeTab === 'extra'
                      ? 'bg-amber-600 text-white shadow-sm'
                      : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
                  }`}
                >
                  <AlertTriangle className="w-3.5 h-3.5" />
                  <span>Sobrantes en App</span>
                  <span
                    className={`px-1.5 py-0.2 rounded-full text-[10px] font-mono ${
                      activeTab === 'extra'
                        ? 'bg-white/20 text-white'
                        : 'bg-amber-500/15 text-amber-600 dark:text-amber-400'
                    }`}
                  >
                    {report.extraInApp.length}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => setActiveTab('diffs')}
                  className={`px-3.5 py-2 rounded-xl text-xs font-bold flex items-center gap-2 transition-all cursor-pointer ${
                    activeTab === 'diffs'
                      ? 'bg-indigo-600 text-white shadow-sm'
                      : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
                  }`}
                >
                  <Clock className="w-3.5 h-3.5" />
                  <span>Diferencias Monto / Fecha</span>
                  <span
                    className={`px-1.5 py-0.2 rounded-full text-[10px] font-mono ${
                      activeTab === 'diffs'
                        ? 'bg-white/20 text-white'
                        : 'bg-indigo-500/15 text-indigo-600 dark:text-indigo-400'
                    }`}
                  >
                    {totalDiffsCount}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => setActiveTab('matched')}
                  className={`px-3.5 py-2 rounded-xl text-xs font-bold flex items-center gap-2 transition-all cursor-pointer ${
                    activeTab === 'matched'
                      ? 'bg-emerald-600 text-white shadow-sm'
                      : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
                  }`}
                >
                  <FileCheck2 className="w-3.5 h-3.5" />
                  <span>Conciliados OK</span>
                  <span
                    className={`px-1.5 py-0.2 rounded-full text-[10px] font-mono ${
                      activeTab === 'matched'
                        ? 'bg-white/20 text-white'
                        : 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400'
                    }`}
                  >
                    {report.matched.length}
                  </span>
                </button>
              </div>

              {/* TAB 1: Faltantes en App (Están en Cartola, no en App) */}
              {activeTab === 'missing' && (
                <div className="space-y-3">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      Movimientos detectados en la cartola bancaria entre el{' '}
                      <strong>{formatDateSpanish(report.startDate)}</strong> y el{' '}
                      <strong>{formatDateSpanish(report.endDate)}</strong> que aún no están registrados en GA_Finan.
                    </p>
                  </div>

                  {report.missingInApp.length === 0 ? (
                    <div className="p-8 rounded-2xl border border-emerald-200/60 dark:border-emerald-900/40 bg-emerald-50/30 dark:bg-emerald-950/10 text-center">
                      <CheckCircle2 className="w-8 h-8 text-emerald-500 mx-auto mb-2" />
                      <h4 className="text-sm font-bold text-slate-900 dark:text-white">
                        ¡Sin movimientos faltantes!
                      </h4>
                      <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                        Todos los registros de la cartola bancaria tienen su respaldo en GA_Finan.
                      </p>
                    </div>
                  ) : (
                    <div className="space-y-2">
                      {report.missingInApp.map(stmt => (
                        <div
                          key={stmt.id}
                          className="p-3.5 rounded-xl bg-white dark:bg-slate-900 border border-rose-200/80 dark:border-rose-900/50 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:border-rose-400 transition-colors"
                        >
                          <div className="flex items-start gap-3 min-w-0">
                            <div
                              className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 mt-0.5 ${
                                stmt.tipo === 'ingreso'
                                  ? 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400'
                                  : 'bg-rose-500/10 text-rose-600 dark:text-rose-400'
                              }`}
                            >
                              {stmt.tipo === 'ingreso' ? (
                                <ArrowDownLeft className="w-4 h-4" />
                              ) : (
                                <ArrowUpRight className="w-4 h-4" />
                              )}
                            </div>
                            <div className="min-w-0">
                              <div className="flex items-center gap-2 flex-wrap">
                                <span className="text-xs font-mono font-bold text-slate-700 dark:text-slate-300">
                                  {formatDateSpanish(stmt.fecha)}
                                </span>
                                <span
                                  className={`text-[10px] font-extrabold uppercase px-2 py-0.5 rounded ${
                                    stmt.tipo === 'ingreso'
                                      ? 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400'
                                      : 'bg-rose-500/10 text-rose-600 dark:text-rose-400'
                                  }`}
                                >
                                  {stmt.tipo === 'ingreso' ? 'Abono Cartola' : 'Cargo Cartola'}
                                </span>
                                {stmt.numeroOperacion && (
                                  <span className="text-[10px] font-mono text-slate-400">
                                    Op. {stmt.numeroOperacion}
                                  </span>
                                )}
                              </div>
                              <p className="text-xs sm:text-sm font-bold text-slate-900 dark:text-white mt-0.5 break-words">
                                {stmt.descripcion}
                              </p>
                            </div>
                          </div>

                          <div className="flex items-center justify-between sm:justify-end gap-3 shrink-0 pt-2 sm:pt-0 border-t sm:border-t-0 border-slate-100 dark:border-slate-800">
                            <span
                              className={`text-sm sm:text-base font-black font-mono tabular-nums ${
                                stmt.tipo === 'ingreso'
                                  ? 'text-emerald-600 dark:text-emerald-400'
                                  : 'text-rose-600 dark:text-rose-400'
                              }`}
                            >
                              {stmt.tipo === 'ingreso' ? '+' : '-'}
                              {formatCurrency(stmt.monto)}
                            </span>

                            <div className="flex items-center gap-1.5">
                              <button
                                type="button"
                                onClick={() => handleCreateQuickDraft(stmt)}
                                className="px-2.5 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-[11px] font-semibold transition-colors cursor-pointer"
                                title="Guardar rápido como borrador para clasificar después"
                              >
                                + Borrador
                              </button>
                              <button
                                type="button"
                                onClick={() => handleOpenCompleteModal(stmt)}
                                className="px-3 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-[11px] font-bold flex items-center gap-1 transition-colors cursor-pointer"
                              >
                                <Plus className="w-3.5 h-3.5" />
                                <span>Imputar</span>
                              </button>
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {/* TAB 2: Sobrantes en App (Están en App dentro del rango, pero NO en la Cartola) */}
              {activeTab === 'extra' && (
                <div className="space-y-3">
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Movimientos vigentes en GA_Finan dentro del período{' '}
                    <strong>{formatDateSpanish(report.startDate)}</strong> al{' '}
                    <strong>{formatDateSpanish(report.endDate)}</strong> que no figuran en la cartola subida (posibles duplicados, errores de cuenta o movimientos contabilizados fuera del corte).
                  </p>

                  {report.extraInApp.length === 0 ? (
                    <div className="p-8 rounded-2xl border border-emerald-200/60 dark:border-emerald-900/40 bg-emerald-50/30 dark:bg-emerald-950/10 text-center">
                      <CheckCircle2 className="w-8 h-8 text-emerald-500 mx-auto mb-2" />
                      <h4 className="text-sm font-bold text-slate-900 dark:text-white">
                        ¡Sin movimientos sobrantes en la App!
                      </h4>
                      <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                        Ningún movimiento registrado en GA_Finan quedó huérfano frente a la cartola.
                      </p>
                    </div>
                  ) : (
                    <div className="space-y-2">
                      {report.extraInApp.map(item => (
                        <div
                          key={item.tx.id}
                          className="p-3.5 rounded-xl bg-white dark:bg-slate-900 border border-amber-200/80 dark:border-amber-900/50 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                        >
                          <div className="flex items-start gap-3 min-w-0">
                            <div
                              className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 mt-0.5 ${
                                item.direction === 'ingreso'
                                  ? 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400'
                                  : 'bg-amber-500/10 text-amber-600 dark:text-amber-400'
                              }`}
                            >
                              {item.direction === 'ingreso' ? (
                                <ArrowDownLeft className="w-4 h-4" />
                              ) : (
                                <ArrowUpRight className="w-4 h-4" />
                              )}
                            </div>
                            <div className="min-w-0">
                              <div className="flex items-center gap-2 flex-wrap">
                                <span className="text-xs font-mono font-bold text-slate-700 dark:text-slate-300">
                                  Contable: {formatDateSpanish(item.fechaContable)}
                                </span>
                                {item.fechaRegistro !== item.fechaContable && (
                                  <span className="text-[11px] font-mono text-slate-400">
                                    (Reg: {formatDateSpanish(item.fechaRegistro)})
                                  </span>
                                )}
                                <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300">
                                  {item.tx.categoria} · {item.tx.subcategoria}
                                </span>
                              </div>
                              <p className="text-xs sm:text-sm font-bold text-slate-900 dark:text-white mt-0.5 break-words">
                                {item.tx.detalle || 'Sin detalle'}
                              </p>
                            </div>
                          </div>

                          <div className="flex items-center justify-between sm:justify-end gap-3 shrink-0 pt-2 sm:pt-0 border-t sm:border-t-0 border-slate-100 dark:border-slate-800">
                            <span
                              className={`text-sm sm:text-base font-black font-mono tabular-nums ${
                                item.direction === 'ingreso'
                                  ? 'text-emerald-600 dark:text-emerald-400'
                                  : 'text-rose-600 dark:text-rose-400'
                              }`}
                            >
                              {item.direction === 'ingreso' ? '+' : '-'}
                              {formatCurrency(item.monto)}
                            </span>

                            <div className="flex items-center gap-1.5">
                              <button
                                type="button"
                                onClick={() => toggleTransactionStatus(item.tx.id)}
                                className="px-2.5 py-1.5 rounded-lg bg-amber-500/10 hover:bg-amber-500/20 text-amber-700 dark:text-amber-300 text-[11px] font-semibold transition-colors cursor-pointer"
                                title="Cambiar a estado Borrador para que no afecte el saldo consolidado"
                              >
                                Pasar a Borrador
                              </button>
                              <button
                                type="button"
                                onClick={() => onEditTransaction(item.tx)}
                                className="px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-[11px] font-bold flex items-center gap-1 transition-colors cursor-pointer"
                              >
                                <Edit3 className="w-3.5 h-3.5" />
                                <span>Editar</span>
                              </button>
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {/* TAB 3: Diferencias de Monto o Desfase de Fecha Contable */}
              {activeTab === 'diffs' && (
                <div className="space-y-4">
                  {totalDiffsCount === 0 ? (
                    <div className="p-8 rounded-2xl border border-emerald-200/60 dark:border-emerald-900/40 bg-emerald-50/30 dark:bg-emerald-950/10 text-center">
                      <CheckCircle2 className="w-8 h-8 text-emerald-500 mx-auto mb-2" />
                      <h4 className="text-sm font-bold text-slate-900 dark:text-white">
                        Sin diferencias de monto ni desfases de fecha contable
                      </h4>
                      <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                        Todos los movimientos conciliados coinciden exactamente en monto y fecha contable.
                      </p>
                    </div>
                  ) : (
                    <>
                      {/* Sub-section A: Amount Discrepancies */}
                      {report.amountDiscrepancies.length > 0 && (
                        <div className="space-y-2">
                          <h4 className="text-xs font-extrabold uppercase tracking-wider text-rose-600 dark:text-rose-400">
                            Diferencias de Monto Detectadas ({report.amountDiscrepancies.length})
                          </h4>
                          {report.amountDiscrepancies.map(pair => (
                            <div
                              key={`${pair.statementItem.id}-${pair.appItem.tx.id}`}
                              className="p-3.5 rounded-xl bg-white dark:bg-slate-900 border border-rose-300/80 dark:border-rose-800/70 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                            >
                              <div className="space-y-1">
                                <div className="flex items-center gap-2 text-xs">
                                  <span className="font-mono font-bold text-slate-700 dark:text-slate-300">
                                    {formatDateSpanish(pair.statementItem.fecha)}
                                  </span>
                                  <span className="px-2 py-0.5 rounded bg-rose-500/10 text-rose-600 dark:text-rose-400 text-[10px] font-bold">
                                    Dif: {pair.amountDiff > 0 ? '+' : ''}
                                    {formatCurrency(pair.amountDiff)}
                                  </span>
                                </div>
                                <p className="text-xs font-bold text-slate-900 dark:text-white">
                                  Cartola: "{pair.statementItem.descripcion}" →{' '}
                                  <span className="font-mono text-indigo-600 dark:text-indigo-400">
                                    {formatCurrency(pair.statementItem.monto)}
                                  </span>
                                </p>
                                <p className="text-xs text-slate-500 dark:text-slate-400">
                                  App: "{pair.appItem.tx.detalle || pair.appItem.tx.subcategoria}" →{' '}
                                  <span className="font-mono font-bold">
                                    {formatCurrency(pair.appItem.monto)}
                                  </span>
                                </p>
                              </div>

                              <div className="flex items-center gap-2 shrink-0">
                                <button
                                  type="button"
                                  onClick={() =>
                                    handleSyncAmountToStatement(
                                      pair.appItem.tx.id,
                                      pair.statementItem.monto
                                    )
                                  }
                                  className="px-3 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-[11px] font-bold transition-colors cursor-pointer"
                                >
                                  Igualar a {formatCurrency(pair.statementItem.monto)}
                                </button>
                                <button
                                  type="button"
                                  onClick={() => onEditTransaction(pair.appItem.tx)}
                                  className="p-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300"
                                >
                                  <Edit3 className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            </div>
                          ))}
                        </div>
                      )}

                      {/* Sub-section B: Date Mismatches on Matched Items */}
                      {dateMismatchPairs.length > 0 && (
                        <div className="space-y-2">
                          <h4 className="text-xs font-extrabold uppercase tracking-wider text-indigo-600 dark:text-indigo-400">
                            Movimientos Conciliados con Desfase de Fecha Contable ({dateMismatchPairs.length})
                          </h4>
                          {dateMismatchPairs.map(pair => (
                            <div
                              key={`${pair.statementItem.id}-${pair.appItem.tx.id}`}
                              className="p-3.5 rounded-xl bg-white dark:bg-slate-900 border border-indigo-200/80 dark:border-indigo-900/50 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                            >
                              <div className="space-y-1">
                                <div className="flex items-center gap-2 flex-wrap text-xs">
                                  <span className="px-2 py-0.5 rounded bg-indigo-500/10 text-indigo-600 dark:text-indigo-300 font-mono font-bold">
                                    Cartola: {formatDateSpanish(pair.statementItem.fecha)}
                                  </span>
                                  <span className="text-slate-400">vs</span>
                                  <span className="px-2 py-0.5 rounded bg-amber-500/10 text-amber-600 dark:text-amber-400 font-mono font-bold">
                                    App Contable: {formatDateSpanish(pair.appItem.fechaContable)}
                                  </span>
                                </div>
                                <p className="text-xs font-bold text-slate-900 dark:text-white">
                                  {pair.appItem.tx.detalle || pair.statementItem.descripcion} ·{' '}
                                  <span className="font-mono">
                                    {formatCurrency(pair.statementItem.monto)}
                                  </span>
                                </p>
                              </div>

                              <button
                                type="button"
                                onClick={() =>
                                  handleSyncAccountingDate(
                                    pair.appItem.tx.id,
                                    pair.statementItem.fecha
                                  )
                                }
                                className="px-3 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-[11px] font-bold shrink-0 transition-colors cursor-pointer"
                              >
                                Sincronizar Fecha Contable a {formatDateSpanish(pair.statementItem.fecha)}
                              </button>
                            </div>
                          ))}
                        </div>
                      )}
                    </>
                  )}
                </div>
              )}

              {/* TAB 4: Conciliados OK */}
              {activeTab === 'matched' && (
                <div className="space-y-2">
                  {report.matched.length === 0 ? (
                    <div className="p-8 rounded-2xl border border-slate-200 dark:border-slate-800 text-center text-xs text-slate-400">
                      No hay movimientos conciliados en este rango de fechas.
                    </div>
                  ) : (
                    report.matched.map(pair => (
                      <div
                        key={`${pair.statementItem.id}-${pair.appItem.tx.id}`}
                        className="p-3 rounded-xl bg-slate-50/70 dark:bg-slate-950/60 border border-slate-200/70 dark:border-slate-800/80 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0" />
                          <div className="min-w-0">
                            <div className="flex items-center gap-2 flex-wrap text-[11px]">
                              <span className="font-mono font-bold text-slate-700 dark:text-slate-300">
                                {formatDateSpanish(pair.statementItem.fecha)}
                              </span>
                              <span className="text-slate-400">·</span>
                              <span className="font-semibold text-indigo-600 dark:text-indigo-400">
                                {pair.appItem.tx.categoria} / {pair.appItem.tx.subcategoria}
                              </span>
                            </div>
                            <p className="text-xs font-bold text-slate-800 dark:text-slate-200 truncate">
                              {pair.appItem.tx.detalle || pair.statementItem.descripcion}
                            </p>
                          </div>
                        </div>

                        <div className="flex items-center justify-end gap-2 shrink-0">
                          <span
                            className={`text-xs sm:text-sm font-black font-mono tabular-nums ${
                              pair.statementItem.tipo === 'ingreso'
                                ? 'text-emerald-600 dark:text-emerald-400'
                                : 'text-slate-900 dark:text-white'
                            }`}
                          >
                            {pair.statementItem.tipo === 'ingreso' ? '+' : '-'}
                            {formatCurrency(pair.statementItem.monto)}
                          </span>
                        </div>
                      </div>
                    ))
                  )}
                </div>
              )}
            </>
          )}
        </div>

        {/* Footer */}
        <div className="px-4 sm:px-6 py-3 border-t border-slate-200 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-950/80 flex items-center justify-between shrink-0">
          <span className="text-[11px] text-slate-500 dark:text-slate-400">
            {statementSummary
              ? `${statementMovements.length} movimientos leídos de la cartola`
              : 'Formatos soportados: Excel (.xlsx, .xls), PDF, CSV e Imágenes'}
          </span>
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-1.5 rounded-xl bg-slate-200 hover:bg-slate-300 dark:bg-slate-800 dark:hover:bg-slate-700 text-xs font-bold text-slate-700 dark:text-slate-200 transition-colors cursor-pointer"
          >
            Cerrar
          </button>
        </div>
      </div>
    </div>
  );
};
