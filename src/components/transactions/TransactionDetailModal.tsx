import React, { useState, useEffect } from 'react';
import {
  X,
  Eye,
  Edit3,
  Calendar,
  Clock,
  Building2,
  CreditCard as CreditCardIcon,
  Tag,
  FileText,
  ArrowDownLeft,
  ArrowUpRight,
  Repeat,
  Wallet,
  CheckCircle2,
  Layers
} from 'lucide-react';
import { useFinance, formatCurrency, formatDateSpanish } from '../../context/FinanceContext';
import { Transaction } from '../../types/finance';
import { isPdfReceipt, isLazyReceipt } from '../../utils/fileUtils';
import { ReceiptViewerModal } from '../receipts/ReceiptViewerModal';

interface TransactionDetailModalProps {
  isOpen: boolean;
  transaction: Transaction | null;
  onClose: () => void;
  onEdit?: (tx: Transaction) => void;
}

export const TransactionDetailModal: React.FC<TransactionDetailModalProps> = ({
  isOpen,
  transaction,
  onClose,
  onEdit,
}) => {
  const { accounts, creditCards, categories, getImputationLabel, loadTransactionReceipt } = useFinance();
  const [showFullReceipt, setShowFullReceipt] = useState(false);
  const [resolvedReceiptUrl, setResolvedReceiptUrl] = useState<string | undefined>(undefined);

  useEffect(() => {
    if (!isOpen || !transaction) {
      setResolvedReceiptUrl(undefined);
      return;
    }
    if (isLazyReceipt(transaction.comprobanteUrl) && transaction.id) {
      let active = true;
      loadTransactionReceipt(transaction.id, transaction.fechaContable).then((url) => {
        if (active && url) setResolvedReceiptUrl(url);
      });
      return () => {
        active = false;
      };
    } else {
      setResolvedReceiptUrl(transaction.comprobanteUrl);
    }
  }, [isOpen, transaction, loadTransactionReceipt]);

  if (!isOpen || !transaction) return null;

  const tx = transaction;
  const effectiveReceiptUrl = isLazyReceipt(tx.comprobanteUrl) ? resolvedReceiptUrl : tx.comprobanteUrl;
  const isIncome = tx.movementType === 'ingreso';
  const isCredit = tx.movementType === 'credito_compra' || tx.movementType === 'credito_pago';
  const isTransfer = tx.movementType === 'transferencia';

  const account = accounts.find(a => a.id === tx.accountId);
  const destAccount = accounts.find(a => a.id === tx.destinationAccountId);
  const card = creditCards.find(c => c.id === tx.creditCardId);
  const categoryObj = categories.find(c => c.name === tx.categoria);

  const getMovementTypeMeta = () => {
    switch (tx.movementType) {
      case 'ingreso':
        return {
          label: 'Ingreso',
          icon: ArrowDownLeft,
          pillClass: 'bg-emerald-50 dark:bg-emerald-950/70 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800/70',
          iconBg: 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400',
          amountColor: 'text-emerald-600 dark:text-emerald-400',
          sign: '+',
        };
      case 'credito_compra':
        return {
          label: 'Compra Tarjeta de Crédito',
          icon: CreditCardIcon,
          pillClass: 'bg-indigo-50 dark:bg-indigo-950/70 text-indigo-700 dark:text-indigo-300 border-indigo-200 dark:border-indigo-800/70',
          iconBg: 'bg-indigo-500/15 text-indigo-600 dark:text-indigo-400',
          amountColor: 'text-slate-900 dark:text-white',
          sign: '-',
        };
      case 'credito_pago':
        return {
          label: 'Pago Tarjeta de Crédito',
          icon: Wallet,
          pillClass: 'bg-amber-50 dark:bg-amber-950/70 text-amber-700 dark:text-amber-300 border-amber-200 dark:border-amber-800/70',
          iconBg: 'bg-amber-500/15 text-amber-600 dark:text-amber-400',
          amountColor: 'text-slate-900 dark:text-white',
          sign: '-',
        };
      case 'transferencia':
        return {
          label: 'Transferencia entre Cuentas',
          icon: Repeat,
          pillClass: 'bg-sky-50 dark:bg-sky-950/70 text-sky-700 dark:text-sky-300 border-sky-200 dark:border-sky-800/70',
          iconBg: 'bg-sky-500/15 text-sky-600 dark:text-sky-400',
          amountColor: 'text-slate-900 dark:text-white',
          sign: '',
        };
      default:
        return {
          label: 'Gasto Débito',
          icon: ArrowUpRight,
          pillClass: 'bg-rose-50 dark:bg-rose-950/70 text-rose-700 dark:text-rose-300 border-rose-200 dark:border-rose-800/70',
          iconBg: 'bg-rose-500/15 text-rose-600 dark:text-rose-400',
          amountColor: 'text-slate-900 dark:text-white',
          sign: '-',
        };
    }
  };

  const meta = getMovementTypeMeta();
  const TypeIcon = meta.icon;

  const hasDetail = Boolean(tx.detalle && tx.detalle.trim());
  const hasCategory = Boolean(tx.categoria && tx.categoria.trim());
  const hasSubcategory = Boolean(tx.subcategoria && tx.subcategoria.trim());
  const hasImputation = Boolean(tx.tipoImputacion && !isTransfer);
  const hasCuotas = Boolean(tx.cuotas && tx.cuotas.total > 0);
  const hasReceipt = Boolean(tx.comprobanteUrl);
  const hasDateMismatch = Boolean(
    tx.fechaRegistro && tx.fechaContable && tx.fechaRegistro !== tx.fechaContable
  );

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-950/80 backdrop-blur-sm overflow-y-auto animate-in fade-in duration-200"
      onClick={onClose}
    >
      <div
        className="relative flex flex-col w-full max-w-lg bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 rounded-3xl shadow-2xl my-6 max-h-[92vh] overflow-hidden"
        onClick={e => e.stopPropagation()}
      >
        {/* Top Capsule Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-100 dark:border-slate-800/80 bg-slate-50/70 dark:bg-slate-900/60">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className={`w-9 h-9 rounded-2xl flex items-center justify-center shrink-0 ${meta.iconBg}`}>
              <TypeIcon className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <span className={`text-[11px] font-bold px-2.5 py-0.5 rounded-full border ${meta.pillClass}`}>
                  {meta.label}
                </span>
                <span
                  className={`text-[10px] font-semibold px-2 py-0.5 rounded-full border ${
                    tx.estado === 'vigente'
                      ? 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800/60'
                      : 'bg-amber-50 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300 border-amber-200 dark:border-amber-800/60'
                  }`}
                >
                  {tx.estado === 'vigente' ? '✓ Vigente' : '⏳ Borrador'}
                </span>
              </div>
              <p className="text-[11px] text-slate-400 dark:text-slate-500 mt-0.5">
                Vista de lectura del movimiento
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-full text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
            title="Cerrar"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Scrollable Capsule Body */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-3.5">
          {/* Hero Amount Capsule */}
          <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-950/70 border border-slate-200/80 dark:border-slate-800/80 flex items-center justify-between gap-3">
            <div>
              <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500 block">
                Monto del Movimiento
              </span>
              <span className={`font-mono font-black text-2xl sm:text-3xl tabular-nums ${meta.amountColor}`}>
                {meta.sign}{formatCurrency(tx.monto)}
              </span>
            </div>

            {hasCuotas && tx.cuotas && (
              <div className="px-3 py-1.5 rounded-2xl bg-indigo-50 dark:bg-indigo-950/70 border border-indigo-200/80 dark:border-indigo-800/70 text-right shrink-0">
                <span className="text-[10px] font-bold uppercase tracking-wider text-indigo-400 block">
                  Cuotas
                </span>
                <span className="text-xs font-mono font-bold text-indigo-700 dark:text-indigo-300">
                  {tx.cuotas.actual} de {tx.cuotas.total}
                </span>
              </div>
            )}
          </div>

          {/* Detalle Libre Capsule (Only if entered) */}
          {hasDetail && (
            <div className="p-3.5 rounded-2xl bg-slate-50/80 dark:bg-slate-950/50 border border-slate-200/80 dark:border-slate-800/80 space-y-1">
              <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500 block">
                Detalle Libre / Descripción
              </span>
              <p className="text-xs sm:text-sm font-medium text-slate-900 dark:text-slate-100 whitespace-pre-wrap break-words leading-relaxed">
                {tx.detalle}
              </p>
            </div>
          )}

          {/* Product / Account / Card Capsules (Only the ones entered for this movement) */}
          <div className="flex flex-wrap gap-2">
            {/* Cuenta Bancaria (Ingreso / Egreso) */}
            {tx.movementType !== 'credito_compra' && tx.movementType !== 'credito_pago' && tx.movementType !== 'transferencia' && account && (
              <div className="flex-1 min-w-[200px] p-3 rounded-2xl bg-slate-50/80 dark:bg-slate-950/50 border border-slate-200/80 dark:border-slate-800/80 flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-xl bg-indigo-500/10 text-indigo-600 dark:text-indigo-400 flex items-center justify-center shrink-0">
                  <Building2 className="w-4 h-4" />
                </div>
                <div className="min-w-0">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block">
                    Banco & Cuenta
                  </span>
                  <span className="text-xs font-bold text-slate-800 dark:text-slate-100 truncate block">
                    {account.bankName} • {account.accountName}
                  </span>
                </div>
              </div>
            )}

            {/* Tarjeta de Crédito (Compra TC) */}
            {tx.movementType === 'credito_compra' && card && (
              <div className="flex-1 min-w-[200px] p-3 rounded-2xl bg-slate-50/80 dark:bg-slate-950/50 border border-slate-200/80 dark:border-slate-800/80 flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-xl bg-indigo-500/10 text-indigo-600 dark:text-indigo-400 flex items-center justify-center shrink-0">
                  <CreditCardIcon className="w-4 h-4" />
                </div>
                <div className="min-w-0">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block">
                    Tarjeta de Crédito
                  </span>
                  <span className="text-xs font-bold text-slate-800 dark:text-slate-100 truncate block">
                    {card.bankName} • {card.cardName} (•••• {card.lastFourDigits})
                  </span>
                </div>
              </div>
            )}

            {/* Pago de Tarjeta (Cuenta Origen -> Tarjeta) */}
            {tx.movementType === 'credito_pago' && (
              <>
                {account && (
                  <div className="flex-1 min-w-[180px] p-3 rounded-2xl bg-slate-50/80 dark:bg-slate-950/50 border border-slate-200/80 dark:border-slate-800/80 flex items-center gap-2.5">
                    <div className="w-8 h-8 rounded-xl bg-slate-500/10 text-slate-600 dark:text-slate-300 flex items-center justify-center shrink-0">
                      <Building2 className="w-4 h-4" />
                    </div>
                    <div className="min-w-0">
                      <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block">
                        Cuenta Origen
                      </span>
                      <span className="text-xs font-bold text-slate-800 dark:text-slate-100 truncate block">
                        {account.bankName} • {account.accountName}
                      </span>
                    </div>
                  </div>
                )}
                {card && (
                  <div className="flex-1 min-w-[180px] p-3 rounded-2xl bg-slate-50/80 dark:bg-slate-950/50 border border-slate-200/80 dark:border-slate-800/80 flex items-center gap-2.5">
                    <div className="w-8 h-8 rounded-xl bg-amber-500/10 text-amber-600 dark:text-amber-400 flex items-center justify-center shrink-0">
                      <CreditCardIcon className="w-4 h-4" />
                    </div>
                    <div className="min-w-0">
                      <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block">
                        Tarjeta Pagada
                      </span>
                      <span className="text-xs font-bold text-slate-800 dark:text-slate-100 truncate block">
                        {card.bankName} • {card.cardName}
                      </span>
                    </div>
                  </div>
                )}
              </>
            )}

            {/* Transferencia (Cuenta Origen -> Cuenta Destino) */}
            {tx.movementType === 'transferencia' && (
              <>
                {account && (
                  <div className="flex-1 min-w-[180px] p-3 rounded-2xl bg-slate-50/80 dark:bg-slate-950/50 border border-slate-200/80 dark:border-slate-800/80 flex items-center gap-2.5">
                    <div className="w-8 h-8 rounded-xl bg-slate-500/10 text-slate-600 dark:text-slate-300 flex items-center justify-center shrink-0">
                      <Building2 className="w-4 h-4" />
                    </div>
                    <div className="min-w-0">
                      <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block">
                        Cuenta Origen
                      </span>
                      <span className="text-xs font-bold text-slate-800 dark:text-slate-100 truncate block">
                        {account.bankName} • {account.accountName}
                      </span>
                    </div>
                  </div>
                )}
                {destAccount && (
                  <div className="flex-1 min-w-[180px] p-3 rounded-2xl bg-slate-50/80 dark:bg-slate-950/50 border border-slate-200/80 dark:border-slate-800/80 flex items-center gap-2.5">
                    <div className="w-8 h-8 rounded-xl bg-sky-500/10 text-sky-600 dark:text-sky-400 flex items-center justify-center shrink-0">
                      <Building2 className="w-4 h-4" />
                    </div>
                    <div className="min-w-0">
                      <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block">
                        Cuenta Destino
                      </span>
                      <span className="text-xs font-bold text-slate-800 dark:text-slate-100 truncate block">
                        {destAccount.bankName} • {destAccount.accountName}
                      </span>
                    </div>
                  </div>
                )}
              </>
            )}

            {/* Tipo de Imputación (Si fue ingresado) */}
            {hasImputation && (
              <div className="flex-1 min-w-[160px] p-3 rounded-2xl bg-slate-50/80 dark:bg-slate-950/50 border border-slate-200/80 dark:border-slate-800/80 flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-xl bg-indigo-500/10 text-indigo-600 dark:text-indigo-400 flex items-center justify-center shrink-0">
                  <Layers className="w-4 h-4" />
                </div>
                <div className="min-w-0">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block">
                    Vía de Imputación
                  </span>
                  <span className="text-xs font-bold text-indigo-600 dark:text-indigo-400 truncate block">
                    {getImputationLabel(tx.tipoImputacion!)}
                  </span>
                </div>
              </div>
            )}
          </div>

          {/* Categoría & Subcategoría Capsules (Only if entered) */}
          {(hasCategory || hasSubcategory) && (
            <div className="flex flex-wrap gap-2">
              {hasCategory && (
                <div className="flex-1 min-w-[160px] p-3 rounded-2xl bg-slate-50/80 dark:bg-slate-950/50 border border-slate-200/80 dark:border-slate-800/80 flex items-center gap-2.5">
                  <div
                    className="w-8 h-8 rounded-xl flex items-center justify-center shrink-0 text-white"
                    style={{ backgroundColor: categoryObj?.color || '#6366f1' }}
                  >
                    <Tag className="w-4 h-4" />
                  </div>
                  <div className="min-w-0">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block">
                      Categoría
                    </span>
                    <span className="text-xs font-bold text-slate-800 dark:text-slate-100 truncate block">
                      {tx.categoria}
                    </span>
                  </div>
                </div>
              )}

              {hasSubcategory && (
                <div className="flex-1 min-w-[160px] p-3 rounded-2xl bg-slate-50/80 dark:bg-slate-950/50 border border-slate-200/80 dark:border-slate-800/80 flex items-center gap-2.5">
                  <div className="w-8 h-8 rounded-xl bg-slate-200/70 dark:bg-slate-800 text-slate-600 dark:text-slate-300 flex items-center justify-center shrink-0">
                    <Tag className="w-3.5 h-3.5" />
                  </div>
                  <div className="min-w-0">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block">
                      Subcategoría
                    </span>
                    <span className="text-xs font-bold text-slate-800 dark:text-slate-100 truncate block">
                      {tx.subcategoria}
                    </span>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Fechas Ingresadas (Cápsulas de Fecha Registro y Fecha Contable) */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            {tx.fechaRegistro && (
              <div className="p-3 rounded-2xl bg-blue-50/60 dark:bg-blue-950/30 border border-blue-200/70 dark:border-blue-900/60 flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 min-w-0">
                  <Clock className="w-4 h-4 text-blue-600 dark:text-blue-400 shrink-0" />
                  <div className="min-w-0">
                    <span className="text-[10px] font-extrabold uppercase tracking-wider text-blue-600 dark:text-blue-400 block">
                      Fecha Registro
                    </span>
                    <span className="text-xs font-bold text-slate-800 dark:text-slate-100">
                      {formatDateSpanish(tx.fechaRegistro)}
                    </span>
                  </div>
                </div>
                {tx.horaRegistro && (
                  <span className="text-[11px] font-mono font-bold text-blue-700 dark:text-blue-300 bg-blue-100 dark:bg-blue-900/80 px-2 py-0.5 rounded-lg border border-blue-200 dark:border-blue-700/60 shrink-0">
                    {tx.horaRegistro.slice(0, 5)}
                  </span>
                )}
              </div>
            )}

            {tx.fechaContable && (
              <div className="p-3 rounded-2xl bg-purple-50/60 dark:bg-purple-950/30 border border-purple-200/70 dark:border-purple-900/60 flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 min-w-0">
                  <Calendar className="w-4 h-4 text-purple-600 dark:text-purple-400 shrink-0" />
                  <div className="min-w-0">
                    <span className="text-[10px] font-extrabold uppercase tracking-wider text-purple-600 dark:text-purple-400 block">
                      Fecha Contable
                    </span>
                    <span className="text-xs font-bold text-slate-800 dark:text-slate-100">
                      {formatDateSpanish(tx.fechaContable)}
                    </span>
                  </div>
                </div>
                {hasDateMismatch && (
                  <span className="text-[10px] font-bold px-2 py-0.5 rounded-lg bg-amber-100 dark:bg-amber-950/80 text-amber-700 dark:text-amber-300 border border-amber-300 dark:border-amber-700/60 shrink-0">
                    Descalce
                  </span>
                )}
              </div>
            )}
          </div>

          {/* Comprobante Capsule (Only if entered) */}
          {hasReceipt && tx.comprobanteUrl && (
            <div className="p-3 rounded-2xl bg-indigo-50/50 dark:bg-indigo-950/30 border border-indigo-200/70 dark:border-indigo-800/60 flex items-center justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                {isPdfReceipt(effectiveReceiptUrl || tx.comprobanteUrl, tx.comprobanteNombre) ? (
                  <div className="w-11 h-11 rounded-xl bg-rose-500/10 border border-rose-500/20 flex flex-col items-center justify-center shrink-0 text-rose-500">
                    <FileText className="w-4 h-4" />
                    <span className="text-[8px] font-bold uppercase">PDF</span>
                  </div>
                ) : effectiveReceiptUrl ? (
                  <div className="w-11 h-11 rounded-xl bg-slate-200 dark:bg-slate-800 overflow-hidden shrink-0 border border-slate-300 dark:border-slate-700">
                    <img
                      src={effectiveReceiptUrl}
                      alt="Comprobante"
                      className="w-full h-full object-cover"
                      referrerPolicy="no-referrer"
                    />
                  </div>
                ) : (
                  <div className="w-11 h-11 rounded-xl bg-indigo-500/10 border border-indigo-500/20 flex flex-col items-center justify-center shrink-0 text-indigo-500">
                    <FileText className="w-4 h-4 animate-pulse" />
                  </div>
                )}
                <div className="min-w-0">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-indigo-600 dark:text-indigo-400 block">
                    Comprobante Adjunto
                  </span>
                  <p className="text-xs font-semibold text-slate-800 dark:text-slate-200 truncate">
                    {tx.comprobanteNombre || 'Ver documento adjunto'}
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setShowFullReceipt(true)}
                className="px-3 py-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold transition-colors flex items-center gap-1.5 shrink-0 shadow-xs"
              >
                <Eye className="w-3.5 h-3.5" />
                <span>Abrir</span>
              </button>
            </div>
          )}
        </div>

        {/* Footer Capsule Actions */}
        <div className="px-5 py-3.5 border-t border-slate-100 dark:border-slate-800/80 bg-slate-50/60 dark:bg-slate-900/60 flex items-center justify-end gap-2.5">
          {onEdit && (
            <button
              type="button"
              onClick={() => {
                onClose();
                onEdit(tx);
              }}
              className="px-3.5 py-2 text-xs font-semibold text-indigo-600 dark:text-indigo-300 bg-indigo-50 dark:bg-indigo-950/60 border border-indigo-200/80 dark:border-indigo-800/70 rounded-xl hover:bg-indigo-100 dark:hover:bg-indigo-900/50 transition-colors flex items-center gap-1.5"
            >
              <Edit3 className="w-3.5 h-3.5" />
              <span>Editar</span>
            </button>
          )}
          <button
            type="button"
            onClick={onClose}
            className="px-5 py-2 text-xs font-semibold text-white bg-slate-900 dark:bg-slate-800 hover:bg-slate-800 dark:hover:bg-slate-700 rounded-xl transition-colors"
          >
            Cerrar
          </button>
        </div>
      </div>

      {showFullReceipt && tx.comprobanteUrl && (
        <ReceiptViewerModal
          isOpen={showFullReceipt}
          onClose={() => setShowFullReceipt(false)}
          imageUrl={effectiveReceiptUrl || tx.comprobanteUrl}
          fileName={tx.comprobanteNombre}
          title="Comprobante de Movimiento"
          detail={tx.detalle}
          amount={formatCurrency(tx.monto)}
          transactionId={tx.id}
          fechaContable={tx.fechaContable}
        />
      )}
    </div>
  );
};
