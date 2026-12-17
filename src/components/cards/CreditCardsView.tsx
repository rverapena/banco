import React, { useState, useMemo } from 'react';
import { 
  CreditCard as CreditCardIcon, 
  Plus, 
  Trash2, 
  Edit3, 
  Calendar, 
  FileText, 
  ArrowUpRight, 
  ArrowDownLeft, 
  Percent, 
  ShieldCheck,
  TrendingDown,
  Sparkles,
  X,
  ChevronDown,
  Star,
  Clock
} from 'lucide-react';
import { useFinance, formatCurrency, formatDateSpanish, getTodayStr } from '../../context/FinanceContext';
import { NumericInput } from '../common/NumericInput';
import { CreditCard, Transaction, DateFilterMode } from '../../types/finance';
import { ReceiptViewerModal } from '../receipts/ReceiptViewerModal';

const DEFAULT_BANKS = [
  'Banco de Chile',
  'Banco Santander',
  'BCI (Banco de Crédito e Inversiones)',
  'BancoEstado',
  'Scotiabank',
  'Banco Itaú',
  'Banco Falabella',
  'Banco Ripley',
  'Banco Security',
  'Banco BICE',
  'Banco Consorcio',
  'Banco Internacional',
  'Tenpo',
  'Coopeuch',
  'Mercado Pago',
  'Cencosud Scotiabank',
  'Banco Edwards',
];

interface CreditCardsViewProps {
  onOpenNewTransaction: (type?: 'credito_compra' | 'credito_pago') => void;
  onEditTransaction: (tx: Transaction) => void;
}

export const CreditCardsView: React.FC<CreditCardsViewProps> = ({
  onOpenNewTransaction,
  onEditTransaction,
}) => {
  const { 
    creditCards, 
    accounts,
    transactions, 
    addCreditCard, 
    updateCreditCard, 
    deleteCreditCard,
    deleteTransaction,
    toggleCreditCardFavorite,
    getCreditCardUsageSummaries,
    dateMode,
    setDateMode
  } = useFinance();

  const [selectedCardId, setSelectedCardId] = useState<string>('all');
  const [selectedReceiptTx, setSelectedReceiptTx] = useState<Transaction | null>(null);
  const [isNewCardModalOpen, setIsNewCardModalOpen] = useState(false);
  const [editingCard, setEditingCard] = useState<CreditCard | null>(null);
  const [deletingCardId, setDeletingCardId] = useState<string | null>(null);
  const [deletingTxId, setDeletingTxId] = useState<string | null>(null);

  // New card form state
  const [bankName, setBankName] = useState('');
  const [cardName, setCardName] = useState('');
  const [cardType, setCardType] = useState<'visa' | 'mastercard' | 'amex' | 'otra'>('visa');
  const [lastFourDigits, setLastFourDigits] = useState('');
  const [totalLimit, setTotalLimit] = useState('');
  const [cutoffDay, setCutoffDay] = useState('20');
  const [paymentDay, setPaymentDay] = useState('5');
  const [color, setColor] = useState('#1E293B');

  // Bancos registrados en las cuentas bancarias (dim_bancos_cuentas)
  const registeredBanks = useMemo(() => {
    return Array.from(
      new Set(accounts.map(a => a.bankName?.trim()).filter(Boolean))
    );
  }, [accounts]);

  // Otros bancos disponibles excluyendo duplicados o variantes ya registradas
  const otherAvailableBanks = useMemo(() => {
    const regNorm = registeredBanks.map(b => b.toLowerCase().replace(/\s+/g, ' '));
    return DEFAULT_BANKS.filter(db => {
      const dbNorm = db.toLowerCase().replace(/\s+/g, ' ');
      return !regNorm.some(rn => 
        rn === dbNorm || 
        (rn.includes('credito') && dbNorm.includes('credito')) || 
        (rn.includes('bci') && dbNorm.includes('bci'))
      );
    });
  }, [registeredBanks]);

  // Si se está editando una tarjeta con un banco no listado en las opciones anteriores
  const isCustomBank = useMemo(() => {
    if (!bankName) return false;
    const currentNorm = bankName.toLowerCase().trim();
    const inRegistered = registeredBanks.some(b => b.toLowerCase().trim() === currentNorm);
    const inOther = otherAvailableBanks.some(b => b.toLowerCase().trim() === currentNorm);
    return !inRegistered && !inOther;
  }, [bankName, registeredBanks, otherAvailableBanks]);

  const cardSummaries = getCreditCardUsageSummaries(dateMode);

  // Credit card transactions filtered and sorted by date (descending)
  const creditTransactions = useMemo(() => {
    return transactions
      .filter(tx => {
        if (tx.movementType !== 'credito_compra' && tx.movementType !== 'credito_pago') return false;
        if (selectedCardId !== 'all' && tx.creditCardId !== selectedCardId) return false;
        return true;
      })
      .sort((a, b) => {
        const dateA = dateMode === 'contable' 
          ? (a.fechaContable || a.fechaRegistro || '') 
          : (a.fechaRegistro || a.fechaContable || '');
        const dateB = dateMode === 'contable' 
          ? (b.fechaContable || b.fechaRegistro || '') 
          : (b.fechaRegistro || b.fechaContable || '');
        const dateComp = dateB.localeCompare(dateA);
        if (dateComp !== 0) return dateComp;
        const timeA = a.horaRegistro || '';
        const timeB = b.horaRegistro || '';
        const timeComp = timeB.localeCompare(timeA);
        if (timeComp !== 0) return timeComp;
        return (b.createdAt || b.id).localeCompare(a.createdAt || a.id);
      });
  }, [transactions, selectedCardId, dateMode]);

  // Calculate totals
  const totalLimitAll = cardSummaries.reduce((sum, c) => sum + c.totalLimit, 0);
  const totalUsedAll = cardSummaries.reduce((sum, c) => sum + c.usedAmount, 0);
  const totalAvailableAll = Math.max(0, totalLimitAll - totalUsedAll);
  const usagePercentageAll = totalLimitAll > 0 ? Math.round((totalUsedAll / totalLimitAll) * 100) : 0;

  // Monthly purchases based on active dateMode (contable or registro)
  const currentYM = getTodayStr().slice(0, 7);
  const monthlyCreditPurchases = creditTransactions
    .filter(tx => {
      if (tx.movementType !== 'credito_compra') return false;
      const targetDate = dateMode === 'contable' ? tx.fechaContable : tx.fechaRegistro;
      return targetDate.startsWith(currentYM);
    })
    .reduce((sum, tx) => sum + tx.monto, 0);

  const monthlyCreditPayments = creditTransactions
    .filter(tx => {
      if (tx.movementType !== 'credito_pago') return false;
      const targetDate = dateMode === 'contable' ? tx.fechaContable : tx.fechaRegistro;
      return targetDate.startsWith(currentYM);
    })
    .reduce((sum, tx) => sum + tx.monto, 0);

  const openNewCardModal = (cardToEdit?: CreditCard) => {
    if (cardToEdit) {
      setEditingCard(cardToEdit);
      setBankName(cardToEdit.bankName);
      setCardName(cardToEdit.cardName);
      setCardType(cardToEdit.cardType);
      setLastFourDigits(cardToEdit.lastFourDigits);
      setTotalLimit(String(cardToEdit.totalLimit));
      setCutoffDay(String(cardToEdit.cutoffDay));
      setPaymentDay(String(cardToEdit.paymentDay));
      setColor(cardToEdit.color);
    } else {
      setEditingCard(null);
      setBankName('');
      setCardName('');
      setCardType('visa');
      setLastFourDigits('');
      setTotalLimit('');
      setCutoffDay('20');
      setPaymentDay('5');
      setColor('#1E293B');
    }
    setIsNewCardModalOpen(true);
  };

  const handleSaveCard = (e: React.FormEvent) => {
    e.preventDefault();
    if (!bankName.trim()) return;
    const limitNum = parseFloat(totalLimit);
    if (isNaN(limitNum) || limitNum <= 0) return;

    if (editingCard) {
      updateCreditCard(editingCard.id, {
        bankName,
        cardName,
        cardType,
        lastFourDigits,
        totalLimit: limitNum,
        cutoffDay: parseInt(cutoffDay, 10) || 20,
        paymentDay: parseInt(paymentDay, 10) || 5,
        color,
      });
    } else {
      addCreditCard({
        bankName,
        cardName,
        cardType,
        lastFourDigits,
        totalLimit: limitNum,
        cutoffDay: parseInt(cutoffDay, 10) || 20,
        paymentDay: parseInt(paymentDay, 10) || 5,
        color,
        currency: 'CLP',
      });
    }
    setIsNewCardModalOpen(false);
  };

  return (
    <div className="space-y-6 pb-20 md:pb-10">
      {/* Title & Actions */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-white flex items-center gap-2">
            <CreditCardIcon className="w-6 h-6 text-indigo-500" />
            <span>Gestión Paralela de Tarjetas de Crédito</span>
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Control de cupo disponible, registro de costos en cuotas y abonos
          </p>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <button
            onClick={() => onOpenNewTransaction('credito_pago')}
            className="px-3 py-2 bg-amber-500 hover:bg-amber-600 text-white rounded-xl text-xs font-semibold shadow-sm transition-all"
          >
            Pagar Tarjeta
          </button>
          <button
            onClick={() => onOpenNewTransaction('credito_compra')}
            className="px-3.5 py-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-xs font-semibold shadow-sm transition-all"
          >
            Registrar Compra
          </button>
          <button
            onClick={() => openNewCardModal()}
            className="px-3 py-2 bg-slate-900 dark:bg-slate-800 text-white hover:bg-slate-800 rounded-xl text-xs font-semibold transition-colors flex items-center gap-1.5"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Nueva Tarjeta</span>
          </button>
        </div>
      </div>

      {/* Date Criteria Selector Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 p-3 bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm">
        <div className="flex items-center gap-2 text-xs font-semibold text-slate-700 dark:text-slate-300">
          <Calendar className="w-4 h-4 text-indigo-500 shrink-0" />
          <span>Analizar uso y facturación por:</span>
        </div>
        <div className="grid grid-cols-2 gap-1 p-1 bg-slate-100 dark:bg-slate-800 rounded-lg w-full sm:w-auto">
          <button
            onClick={() => setDateMode('contable')}
            className={`px-2.5 sm:px-3 py-1.5 text-xs font-semibold rounded-md transition-all text-center truncate ${
              dateMode === 'contable'
                ? 'bg-white dark:bg-slate-700 text-indigo-600 dark:text-indigo-300 shadow-sm'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900'
            }`}
          >
            <span>Fecha Contable</span>
            <span className="text-[10px] opacity-75 hidden sm:inline"> (Cartola)</span>
          </button>
          <button
            onClick={() => setDateMode('registro')}
            className={`px-2.5 sm:px-3 py-1.5 text-xs font-semibold rounded-md transition-all text-center truncate ${
              dateMode === 'registro'
                ? 'bg-white dark:bg-slate-700 text-indigo-600 dark:text-indigo-300 shadow-sm'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900'
            }`}
          >
            <span>Fecha Registro</span>
            <span className="text-[10px] opacity-75 hidden sm:inline"> (Compra)</span>
          </button>
        </div>
      </div>

      {/* Global Credit Quota KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Cupo Total */}
        <div className="bg-white dark:bg-slate-900 p-5 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm">
          <span className="text-xs font-medium text-slate-500 dark:text-slate-400 block mb-1">
            Cupo Total Aprobado
          </span>
          <p className="text-2xl font-black text-slate-900 dark:text-white font-mono tabular-nums">
            {formatCurrency(totalLimitAll)}
          </p>
          <span className="text-[11px] text-slate-400 mt-1 block">
            {creditCards.length} tarjetas registradas
          </span>
        </div>

        {/* Cupo Usado */}
        <div className="bg-white dark:bg-slate-900 p-5 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm">
          <span className="text-xs font-medium text-slate-500 dark:text-slate-400 block mb-1">
            Cupo Usado Consolidado
          </span>
          <p className="text-2xl font-black text-rose-600 dark:text-rose-400 font-mono tabular-nums">
            {formatCurrency(totalUsedAll)}
          </p>
          <span className="text-[11px] text-slate-400 mt-1 block">
            {usagePercentageAll}% de tu límite total
          </span>
        </div>

        {/* Cupo Disponible */}
        <div className="bg-white dark:bg-slate-900 p-5 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm">
          <span className="text-xs font-medium text-slate-500 dark:text-slate-400 block mb-1">
            Cupo Disponible Total
          </span>
          <p className="text-2xl font-black text-emerald-600 dark:text-emerald-400 font-mono tabular-nums">
            {formatCurrency(totalAvailableAll)}
          </p>
          <span className="text-[11px] text-emerald-600 dark:text-emerald-400 font-semibold mt-1 block">
            {100 - usagePercentageAll}% disponible para compras
          </span>
        </div>

        {/* Compras del Mes por Fecha Seleccionada */}
        <div className="bg-white dark:bg-slate-900 p-5 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm">
          <span className="text-xs font-medium text-slate-500 dark:text-slate-400 block mb-1">
            Gastos TC del Mes ({dateMode})
          </span>
          <p className="text-2xl font-black text-indigo-600 dark:text-indigo-400 font-mono tabular-nums">
            {formatCurrency(monthlyCreditPurchases)}
          </p>
          <span className="text-[11px] text-slate-400 mt-1 block">
            Abonos mes: {formatCurrency(monthlyCreditPayments)}
          </span>
        </div>
      </div>

      {/* Credit Cards Visual Deck */}
      <div className="space-y-3">
        <h2 className="text-base font-bold text-slate-900 dark:text-white">
          Mis Tarjetas de Crédito
        </h2>

        {cardSummaries.length === 0 ? (
          <div className="bg-white dark:bg-slate-900 border border-dashed border-slate-300 dark:border-slate-800 rounded-2xl p-10 text-center">
            <CreditCardIcon className="w-10 h-10 mx-auto mb-3 text-slate-400" />
            <h3 className="text-base font-bold text-slate-800 dark:text-slate-100">No hay tarjetas de crédito registradas</h3>
            <p className="text-xs text-slate-400 mt-1 max-w-sm mx-auto">
              Registra tus tarjetas de crédito para controlar tus cupos utilizados y disponibles, fechas de corte, días de pago y compras en cuotas.
            </p>
            <button
              onClick={() => openNewCardModal()}
              className="mt-4 px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-xs font-semibold shadow-sm transition-all inline-flex items-center gap-1.5"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Registrar tu Primera Tarjeta</span>
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-2 gap-5">
            {cardSummaries.map(card => {
            const rawCard = creditCards.find(c => c.id === card.cardId);

            return (
              <div
                key={card.cardId}
                className="relative overflow-hidden rounded-2xl p-6 bg-gradient-to-br from-slate-900 to-slate-950 text-white shadow-xl border border-slate-800 flex flex-col justify-between min-h-[220px]"
              >
                {/* Decorative chip */}
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-7 rounded-md bg-amber-400/80 border border-amber-300 shadow-inner flex items-center justify-center">
                      <div className="w-6 h-4 border border-amber-700/50 rounded-sm" />
                    </div>
                    <div>
                      <span className="text-xs font-bold text-slate-300 tracking-wider uppercase block">
                        {card.bankName}
                      </span>
                      <h3 className="text-sm font-extrabold text-white">
                        {card.cardName}
                      </h3>
                    </div>
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      onClick={() => toggleCreditCardFavorite(card.cardId)}
                      title={rawCard?.isFavorite ? 'Quitar de favoritas' : 'Marcar tarjeta como favorita'}
                      className={`p-1.5 rounded-lg transition-colors ${
                        rawCard?.isFavorite ? 'text-amber-400 bg-amber-400/20' : 'text-slate-400 hover:text-amber-400 hover:bg-white/10'
                      }`}
                    >
                      <Star className={`w-3.5 h-3.5 ${rawCard?.isFavorite ? 'fill-amber-400' : ''}`} />
                    </button>
                    <span className="text-[11px] sm:text-xs font-mono font-bold uppercase tracking-wider text-slate-300">
                      {card.cardType}
                    </span>
                    <button
                      onClick={() => rawCard && openNewCardModal(rawCard)}
                      className="p-1.5 text-slate-400 hover:text-white rounded-lg hover:bg-white/10 transition-colors"
                      title="Editar tarjeta"
                    >
                      <Edit3 className="w-3.5 h-3.5" />
                    </button>
                    {deletingCardId === card.cardId ? (
                      <div className="flex items-center gap-1 animate-in fade-in">
                        <button
                          onClick={() => {
                            deleteCreditCard(card.cardId);
                            setDeletingCardId(null);
                          }}
                          className="px-2 py-0.5 text-[10px] font-bold text-white bg-rose-600 rounded hover:bg-rose-700"
                        >
                          Eliminar
                        </button>
                        <button
                          onClick={() => setDeletingCardId(null)}
                          className="px-1 text-[10px] text-slate-400 hover:text-white"
                        >
                          No
                        </button>
                      </div>
                    ) : (
                      <button
                        onClick={() => setDeletingCardId(card.cardId)}
                        className="p-1.5 text-slate-400 hover:text-rose-400 rounded-lg hover:bg-white/10 transition-colors"
                        title="Eliminar tarjeta"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </div>

                {/* Card Number & Available Quota Highlight */}
                <div className="my-4">
                  <span className="font-mono text-sm tracking-widest text-slate-300 block mb-1">
                    •••• •••• •••• {card.lastFourDigits}
                  </span>
                  
                  {/* Quota bar */}
                  <div className="space-y-1">
                    <div className="flex justify-between text-xs">
                      <span className="text-slate-400">
                        Usado: <strong className="font-mono text-white">{formatCurrency(card.usedAmount)}</strong>
                      </span>
                      <span className="text-emerald-400 font-semibold font-mono">
                        Disp: {formatCurrency(card.availableAmount)}
                      </span>
                    </div>
                    <div className="w-full h-2 bg-slate-800 rounded-full overflow-hidden">
                      <div
                        className={`h-full rounded-full ${
                          card.usagePercentage > 75 
                            ? 'bg-rose-500' 
                            : card.usagePercentage > 40 
                              ? 'bg-amber-400' 
                              : 'bg-emerald-400'
                        }`}
                        style={{ width: `${card.usagePercentage}%` }}
                      />
                    </div>
                  </div>
                </div>

                {/* Bottom billing info */}
                <div className="flex flex-wrap items-center justify-between gap-1 text-[11px] sm:text-xs text-slate-400 pt-2 border-t border-slate-800">
                  <div className="truncate min-w-0">
                    <span>Cupo Total: </span>
                    <strong className="text-slate-200 font-mono">{formatCurrency(card.totalLimit)}</strong>
                  </div>
                  <div className="truncate min-w-0">
                    <span>Corte: Día {card.cutoffDay} · Pago: Día {card.paymentDay}</span>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
      </div>

      {/* Credit Card Movement History */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h3 className="text-base font-bold text-slate-900 dark:text-white">
              Historial de Costos & Pagos de Tarjetas
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Compras en cuotas, cargos recurrentes y pagos de cupo
            </p>
          </div>

          <div className="flex items-center gap-2 w-full sm:w-auto">
            <div className="relative w-full sm:w-auto">
              <select
                value={selectedCardId}
                onChange={e => setSelectedCardId(e.target.value)}
                className="w-full sm:w-auto pl-3 pr-8 py-2 bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-xl text-xs font-medium text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-indigo-500 appearance-none truncate"
              >
                <option value="all">Todas las tarjetas</option>
                {creditCards.map(c => (
                  <option key={c.id} value={c.id}>
                    {c.bankName} • {c.cardName}
                  </option>
                ))}
              </select>
              <ChevronDown className="w-3.5 h-3.5 text-slate-400 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            </div>
          </div>
        </div>

        {creditTransactions.length === 0 ? (
          <div className="text-center py-12 text-slate-400">
            <CreditCardIcon className="w-10 h-10 mx-auto mb-2 opacity-40" />
            <p className="text-xs">No hay movimientos registrados para esta tarjeta de crédito.</p>
          </div>
        ) : (
          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {creditTransactions.map(tx => {
              const card = creditCards.find(c => c.id === tx.creditCardId);
              const isPayment = tx.movementType === 'credito_pago';

              return (
                <div
                  key={tx.id}
                  className="py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-slate-50/50 dark:hover:bg-slate-800/30 transition-colors"
                >
                  <div className="flex items-start gap-3 min-w-0 flex-1">
                    <div className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 mt-0.5 ${
                      isPayment 
                        ? 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400' 
                        : 'bg-indigo-50 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-400'
                    }`}>
                      {isPayment ? (
                        <ArrowDownLeft className="w-4 h-4" />
                      ) : (
                        <ArrowUpRight className="w-4 h-4" />
                      )}
                    </div>

                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="text-xs font-bold text-slate-900 dark:text-white truncate">
                          {tx.detalle}
                        </span>
                        <span className={`text-[10px] font-semibold px-2 py-0.5 rounded ${
                          tx.estado === 'vigente'
                            ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300'
                            : 'bg-amber-50 text-amber-700 dark:bg-amber-950 dark:text-amber-300'
                        }`}>
                          {tx.estado === 'vigente' ? 'Vigente' : 'Borrador'}
                        </span>
                      </div>

                      <div className="flex items-center gap-2 text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                        <span className="font-semibold text-slate-700 dark:text-slate-300">
                          {card?.cardName || 'Tarjeta'}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span>{tx.categoria}</span>
                        <span aria-hidden="true">·</span>
                        <span>{tx.subcategoria}</span>
                        {tx.cuotas && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="font-semibold text-indigo-600 dark:text-indigo-400">
                              Cuota {tx.cuotas.actual}/{tx.cuotas.total}
                            </span>
                          </>
                        )}
                      </div>

                      {/* Date Capsules */}
                      <div className="flex flex-wrap items-center gap-1.5 mt-2">
                        {/* Reg Capsule */}
                        <div 
                          className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[11px] font-medium transition-all shadow-2xs ${
                            dateMode === 'registro'
                              ? 'bg-blue-50 dark:bg-blue-950/70 text-blue-700 dark:text-blue-200 border border-blue-400/80 dark:border-blue-600 ring-1 ring-blue-500/20'
                              : 'bg-blue-50/50 dark:bg-blue-950/30 text-blue-800/80 dark:text-blue-300/80 border border-blue-200/60 dark:border-blue-900/60'
                          }`}
                          title={`Fecha y hora de Registro: ${formatDateSpanish(tx.fechaRegistro)}${tx.horaRegistro ? ` a las ${tx.horaRegistro}` : ''}`}
                        >
                          <Clock className="w-3 h-3 text-blue-500 shrink-0" />
                          <span className="text-[9px] font-extrabold uppercase tracking-wider text-blue-600 dark:text-blue-400">Reg:</span>
                          <span className="font-semibold text-slate-800 dark:text-slate-100">{formatDateSpanish(tx.fechaRegistro)}</span>
                          {tx.horaRegistro && (
                            <span className="text-[10px] font-mono font-bold text-blue-700 dark:text-blue-300 bg-blue-100 dark:bg-blue-900/80 px-1 py-0.2 rounded border border-blue-200 dark:border-blue-700/60">
                              {tx.horaRegistro.slice(0, 5)}
                            </span>
                          )}
                        </div>

                        {/* Cont Capsule */}
                        <div 
                          className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[11px] font-medium transition-all shadow-2xs ${
                            dateMode === 'contable'
                              ? 'bg-purple-50 dark:bg-purple-950/70 text-purple-700 dark:text-purple-200 border border-purple-400/80 dark:border-purple-600 ring-1 ring-purple-500/20'
                              : 'bg-purple-50/50 dark:bg-purple-950/30 text-purple-800/80 dark:text-purple-300/80 border border-purple-200/60 dark:border-purple-900/60'
                          }`}
                          title={`Fecha Contable (Cartola): ${formatDateSpanish(tx.fechaContable)}`}
                        >
                          <Calendar className="w-3 h-3 text-purple-500 shrink-0" />
                          <span className="text-[9px] font-extrabold uppercase tracking-wider text-purple-600 dark:text-purple-400">Cont:</span>
                          <span className="font-semibold text-slate-800 dark:text-slate-100">{formatDateSpanish(tx.fechaContable)}</span>
                        </div>
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center justify-between sm:justify-end gap-3 self-end sm:self-center">
                    {tx.comprobanteUrl && (
                      <button
                        type="button"
                        onClick={() => setSelectedReceiptTx(tx)}
                        aria-label={`Comprobante de ${tx.detalle || 'movimiento'}`}
                        className="px-2.5 py-1 min-h-6 text-xs text-indigo-600 dark:text-indigo-400 bg-indigo-50 dark:bg-indigo-950/60 rounded-lg hover:bg-indigo-100 dark:hover:bg-indigo-900/60 transition-colors flex items-center gap-1"
                      >
                        <FileText className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>Comprobante</span>
                      </button>
                    )}

                    <span className={`font-mono font-bold text-sm tabular-nums ${
                      isPayment ? 'text-emerald-600 dark:text-emerald-400' : 'text-slate-900 dark:text-white'
                    }`}>
                      {isPayment ? '+' : '-'}{formatCurrency(tx.monto)}
                    </span>

                    {deletingTxId === tx.id ? (
                      <div className="flex items-center gap-1.5 animate-in fade-in">
                        <button
                          type="button"
                          onClick={() => {
                            deleteTransaction(tx.id);
                            setDeletingTxId(null);
                          }}
                          aria-label={`Eliminar ${tx.detalle || 'movimiento'}`}
                          className="px-2.5 py-1 min-h-6 text-xs font-bold text-white bg-rose-600 rounded-lg hover:bg-rose-700 transition-colors shadow-2xs"
                        >
                          Eliminar
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeletingTxId(null)}
                          aria-label={`No eliminar ${tx.detalle || 'movimiento'}`}
                          className="px-2 py-1 min-h-6 text-xs font-medium text-slate-500 hover:text-slate-700 dark:text-slate-400 dark:hover:text-slate-200 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                        >
                          No
                        </button>
                      </div>
                    ) : (
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => onEditTransaction(tx)}
                          aria-label={`Editar ${tx.detalle || 'movimiento'}`}
                          title="Editar movimiento"
                          className="p-1.5 min-w-6 min-h-6 inline-flex items-center justify-center text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                        >
                          <Edit3 className="w-3.5 h-3.5" aria-hidden="true" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeletingTxId(tx.id)}
                          aria-label={`Eliminar ${tx.detalle || 'movimiento'}`}
                          title="Eliminar movimiento"
                          className="p-1.5 min-w-6 min-h-6 inline-flex items-center justify-center text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 rounded-lg hover:bg-rose-50 dark:hover:bg-rose-950/40 transition-colors"
                        >
                          <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* New/Edit Credit Card Modal */}
      {isNewCardModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-sm animate-in fade-in duration-200">
          <div 
            className="w-full max-w-md bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-2xl p-6"
            onClick={e => e.stopPropagation()}
          >
            <div className="flex items-center justify-between pb-3 border-b border-slate-200 dark:border-slate-800">
              <h3 className="text-base font-bold text-slate-900 dark:text-white">
                {editingCard ? 'Editar Tarjeta de Crédito' : 'Nueva Tarjeta de Crédito'}
              </h3>
              <button 
                onClick={() => setIsNewCardModalOpen(false)}
                className="text-slate-400 hover:text-slate-600"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveCard} className="space-y-4 mt-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Nombre del Banco *
                </label>
                <div className="relative">
                  <select
                    required
                    value={bankName}
                    onChange={e => {
                      const selected = e.target.value;
                      setBankName(selected);
                      const matchedAcc = accounts.find(
                        a => a.bankName?.trim().toLowerCase() === selected.trim().toLowerCase()
                      );
                      if (matchedAcc && (!editingCard || color === '#1E293B')) {
                        setColor(matchedAcc.color);
                      }
                    }}
                    className="w-full pl-3 pr-8 py-2 bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-xl text-xs text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500 appearance-none truncate"
                  >
                    <option value="" disabled>
                      Selecciona un banco...
                    </option>

                    {registeredBanks.length > 0 && (
                      <optgroup label="Bancos Registrados (Cuentas)">
                        {registeredBanks.map(b => (
                          <option key={`reg-${b}`} value={b}>
                            {b}
                          </option>
                        ))}
                      </optgroup>
                    )}

                    {otherAvailableBanks.length > 0 && (
                      <optgroup label={registeredBanks.length > 0 ? "Otros Bancos Disponibles" : "Bancos Disponibles"}>
                        {otherAvailableBanks.map(b => (
                          <option key={`other-${b}`} value={b}>
                            {b}
                          </option>
                        ))}
                      </optgroup>
                    )}

                    {isCustomBank && bankName && (
                      <optgroup label="Banco Actual">
                        <option value={bankName}>{bankName}</option>
                      </optgroup>
                    )}
                  </select>
                  <ChevronDown className="w-3.5 h-3.5 text-slate-400 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Nombre de la Tarjeta / Tipo *
                </label>
                <input
                  type="text"
                  required
                  placeholder="Ej: Visa Platinum Latam, Mastercard Black..."
                  value={cardName}
                  onChange={e => setCardName(e.target.value)}
                  className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-xl text-xs text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Franquicia
                  </label>
                  <div className="relative">
                    <select
                      value={cardType}
                      onChange={e => setCardType(e.target.value as any)}
                      className="w-full pl-3 pr-8 py-2 bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-xl text-xs text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500 appearance-none truncate"
                    >
                      <option value="visa">Visa</option>
                      <option value="mastercard">Mastercard</option>
                      <option value="amex">American Express</option>
                      <option value="otra">Otra</option>
                    </select>
                    <ChevronDown className="w-3.5 h-3.5 text-slate-400 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Últimos 4 Dígitos
                  </label>
                  <input
                    type="text"
                    maxLength={4}
                    placeholder="Ej: 5412"
                    value={lastFourDigits}
                    onChange={e => setLastFourDigits(e.target.value)}
                    className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-xl text-xs font-mono text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  />
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                    Cupo Total Otorgado ($ CLP) *
                  </label>
                  <span className="text-[10px] text-slate-400 dark:text-slate-500 font-medium">
                    Miles sin decimales
                  </span>
                </div>
                <div className="relative">
                  <span className="absolute left-3 top-1/2 -translate-y-1/2 text-xs font-semibold text-slate-400">
                    $
                  </span>
                  <NumericInput
                    required
                    placeholder="3.000.000"
                    value={totalLimit}
                    onChange={val => setTotalLimit(val)}
                    className="w-full pl-7 pr-3 py-2 bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-xl text-xs font-mono font-bold text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Día de Corte (1-31)
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={31}
                    value={cutoffDay}
                    onChange={e => setCutoffDay(e.target.value)}
                    className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-xl text-xs font-mono text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Día de Pago (1-31)
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={31}
                    value={paymentDay}
                    onChange={e => setPaymentDay(e.target.value)}
                    className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-xl text-xs font-mono text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  />
                </div>
              </div>

              <div className="pt-3 border-t border-slate-200 dark:border-slate-800 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setIsNewCardModalOpen(false)}
                  className="px-4 py-2 text-xs font-medium text-slate-600 dark:text-slate-400 bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl hover:bg-slate-50"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 text-xs font-semibold text-white bg-indigo-600 rounded-xl hover:bg-indigo-700"
                >
                  {editingCard ? 'Actualizar' : 'Crear Tarjeta'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Receipt Viewer */}
      {selectedReceiptTx && (
        <ReceiptViewerModal
          isOpen={!!selectedReceiptTx}
          onClose={() => setSelectedReceiptTx(null)}
          imageUrl={selectedReceiptTx.comprobanteUrl}
          fileName={selectedReceiptTx.comprobanteNombre}
          title="Comprobante Tarjeta de Crédito"
          detail={selectedReceiptTx.detalle}
          amount={formatCurrency(selectedReceiptTx.monto)}
          transactionId={selectedReceiptTx.id}
          fechaContable={selectedReceiptTx.fechaContable}
        />
      )}
    </div>
  );
};
