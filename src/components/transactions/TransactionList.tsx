import React, { useState, useMemo, useEffect } from 'react';
import { 
  Search, 
  Filter, 
  Plus, 
  Calendar, 
  FileText, 
  Trash2, 
  Edit3, 
  ArrowDownLeft, 
  ArrowUpRight, 
  CreditCard as CreditCardIcon,
  CheckCircle2,
  Clock,
  Sparkles,
  ChevronDown,
  ArrowUpDown,
  ArrowDown,
  ArrowUp,
  DollarSign,
  Tag,
  X,
  RotateCcw,
  Eye
} from 'lucide-react';
import { useFinance, formatCurrency, formatDateSpanish, getTodayStr } from '../../context/FinanceContext';
import { Transaction, DateFilterMode } from '../../types/finance';
import { ReceiptViewerModal } from '../receipts/ReceiptViewerModal';
import { TransactionDetailModal } from './TransactionDetailModal';

interface TransactionListProps {
  onOpenNewTransaction: () => void;
  onEditTransaction: (tx: Transaction) => void;
}

export const TransactionList: React.FC<TransactionListProps> = ({
  onOpenNewTransaction,
  onEditTransaction,
}) => {
  const { 
    transactions, 
    accounts, 
    creditCards, 
    categories,
    deleteTransaction, 
    toggleTransactionStatus,
    dateMode,
    setDateMode,
    getImputationLabel
  } = useFinance();

  const [searchTerm, setSearchTerm] = useState('');
  const [filterType, setFilterType] = useState<string>('todos');
  const [filterCategory, setFilterCategory] = useState<string>('todos');
  const [filterSubcategory, setFilterSubcategory] = useState<string>('todas');
  const [filterAccount, setFilterAccount] = useState<string>('todos');
  const [filterStatus, setFilterStatus] = useState<string>('todos');
  const [filterPeriod, setFilterPeriod] = useState<string>('all');
  const [sortField, setSortField] = useState<'registro' | 'contable' | 'monto'>(dateMode || 'registro');
  const [dateSortOrder, setDateSortOrder] = useState<'desc' | 'asc'>('desc');
  const [deletingTxId, setDeletingTxId] = useState<string | null>(null);

  // Sincronizar sortField si dateMode cambia desde el contexto global (salvo que esté ordenando por monto)
  useEffect(() => {
    if (dateMode && (dateMode === 'registro' || dateMode === 'contable')) {
      setSortField(prev => (prev === 'monto' ? 'monto' : dateMode));
    }
  }, [dateMode]);

  const handleSetSortField = (field: 'registro' | 'contable' | 'monto') => {
    setSortField(field);
    if (field === 'registro' || field === 'contable') {
      setDateMode(field);
    }
  };
  
  const [receiptTx, setReceiptTx] = useState<Transaction | null>(null);
  const [viewingTx, setViewingTx] = useState<Transaction | null>(null);

  // Available categories (from context + existing in transactions)
  const availableCategories = useMemo(() => {
    const list: Array<{ name: string; type: string; isFavorite: boolean }> = [];
    const seen = new Set<string>();

    // 1. Registered categories
    categories.forEach(c => {
      const name = c.name?.trim();
      if (name && !seen.has(name.toLowerCase())) {
        seen.add(name.toLowerCase());
        list.push({
          name,
          type: c.type || 'egreso',
          isFavorite: Boolean(c.isFavorite),
        });
      }
    });

    // 2. Extra categories found in transactions
    transactions.forEach(tx => {
      const name = tx.categoria?.trim();
      if (name && !seen.has(name.toLowerCase())) {
        seen.add(name.toLowerCase());
        list.push({
          name,
          type: tx.movementType === 'ingreso' ? 'ingreso' : 'egreso',
          isFavorite: false,
        });
      }
    });

    return list.sort((a, b) => a.name.localeCompare(b.name, 'es', { sensitivity: 'base' }));
  }, [categories, transactions]);

  // Available subcategories for the selected category
  const availableSubcategories = useMemo(() => {
    if (filterCategory === 'todos') return [];
    const catObj = categories.find(c => c.name.toLowerCase() === filterCategory.toLowerCase());
    const subs = new Set<string>();

    if (catObj && catObj.subcategories) {
      catObj.subcategories.forEach(s => {
        if (s?.trim()) subs.add(s.trim());
      });
    }

    transactions.forEach(tx => {
      if (tx.categoria?.toLowerCase() === filterCategory.toLowerCase() && tx.subcategoria?.trim()) {
        subs.add(tx.subcategoria.trim());
      }
    });

    return Array.from(subs).sort((a, b) => a.localeCompare(b, 'es', { sensitivity: 'base' }));
  }, [filterCategory, categories, transactions]);

  // Available distinct banks from accounts and credit cards
  const availableBanks = useMemo(() => {
    const set = new Set<string>();
    accounts.forEach(a => a.bankName?.trim() && set.add(a.bankName.trim()));
    creditCards.forEach(c => c.bankName?.trim() && set.add(c.bankName.trim()));
    return Array.from(set).sort((a, b) => a.localeCompare(b, 'es', { sensitivity: 'base' }));
  }, [accounts, creditCards]);

  // Check if any filter is active
  const hasActiveFilters = 
    searchTerm.trim() !== '' ||
    filterType !== 'todos' ||
    filterCategory !== 'todos' ||
    filterSubcategory !== 'todas' ||
    filterAccount !== 'todos' ||
    filterStatus !== 'todos' ||
    filterPeriod !== 'all';

  const handleResetFilters = () => {
    setSearchTerm('');
    setFilterType('todos');
    setFilterCategory('todos');
    setFilterSubcategory('todas');
    setFilterAccount('todos');
    setFilterStatus('todos');
    setFilterPeriod('all');
  };

  // Filter and sort logic
  const filteredTransactions = useMemo(() => {
    const list = transactions.filter(tx => {
      const acc = accounts.find(a => a.id === tx.accountId);
      const destAcc = accounts.find(a => a.id === tx.destinationAccountId);
      const card = creditCards.find(c => c.id === tx.creditCardId);

      // Search term
      if (searchTerm.trim()) {
        const query = searchTerm.toLowerCase().trim();
        const matchesDetail = (tx.detalle || '').toLowerCase().includes(query);
        const matchesCat = (tx.categoria || '').toLowerCase().includes(query);
        const matchesSubcat = (tx.subcategoria || '').toLowerCase().includes(query);
        const impLabel = tx.tipoImputacion ? getImputationLabel(tx.tipoImputacion).toLowerCase() : '';
        const matchesImp = impLabel.includes(query) || (tx.tipoImputacion || '').toLowerCase().includes(query);
        const matchesAmount = (tx.monto || '').toString().includes(query);
        const matchesBank = 
          (acc?.bankName || '').toLowerCase().includes(query) ||
          (acc?.accountName || '').toLowerCase().includes(query) ||
          (destAcc?.bankName || '').toLowerCase().includes(query) ||
          (destAcc?.accountName || '').toLowerCase().includes(query) ||
          (card?.bankName || '').toLowerCase().includes(query) ||
          (card?.cardName || '').toLowerCase().includes(query);

        if (!matchesDetail && !matchesCat && !matchesSubcat && !matchesBank && !matchesImp && !matchesAmount) return false;
      }

      // Movement Type
      if (filterType !== 'todos') {
        if (filterType === 'ingreso' && tx.movementType !== 'ingreso') return false;
        if (filterType === 'egreso' && tx.movementType !== 'egreso') return false;
        if (filterType === 'credito' && tx.movementType !== 'credito_compra' && tx.movementType !== 'credito_pago') return false;
        if (filterType === 'transferencia' && tx.movementType !== 'transferencia') return false;
      }

      // Category filter
      if (filterCategory !== 'todos') {
        if ((tx.categoria || '').trim().toLowerCase() !== filterCategory.trim().toLowerCase()) return false;
        if (filterSubcategory !== 'todas' && (tx.subcategoria || '').trim().toLowerCase() !== filterSubcategory.trim().toLowerCase()) return false;
      }

      // Account / Bank filter
      if (filterAccount !== 'todos') {
        if (filterAccount.startsWith('bank:')) {
          const targetBank = filterAccount.replace('bank:', '').toLowerCase().trim();

          if (tx.movementType === 'credito_compra') {
            // Purchases with credit card must strictly match the card's bank
            if ((card?.bankName || '').toLowerCase().trim() !== targetBank) return false;
          } else if (tx.movementType === 'transferencia') {
            // Transfers match if origin or destination bank matches
            const origMatch = (acc?.bankName || '').toLowerCase().trim() === targetBank;
            const destMatch = (destAcc?.bankName || '').toLowerCase().trim() === targetBank;
            if (!origMatch && !destMatch) return false;
          } else if (tx.movementType === 'credito_pago') {
            // Card payment matches if origin account matches target bank OR target card matches target bank
            const origMatch = (acc?.bankName || '').toLowerCase().trim() === targetBank;
            const cardMatch = (card?.bankName || '').toLowerCase().trim() === targetBank;
            if (!origMatch && !cardMatch) return false;
          } else {
            // Regular income / expense must match account's bank
            if ((acc?.bankName || '').toLowerCase().trim() !== targetBank) return false;
          }
        } else {
          // Specific account or credit card selected
          if (tx.movementType === 'credito_compra') {
            // Credit purchase ONLY matches if it was made with this specific credit card
            if (tx.creditCardId !== filterAccount) return false;
          } else if (tx.movementType === 'transferencia') {
            // Transfer matches if it is either origin or destination account
            if (tx.accountId !== filterAccount && tx.destinationAccountId !== filterAccount) {
              return false;
            }
          } else if (tx.movementType === 'credito_pago') {
            // Payment matches if it was paid from this account OR paid to this card
            if (tx.accountId !== filterAccount && tx.creditCardId !== filterAccount) {
              return false;
            }
          } else {
            // Normal income / expense: must match accountId
            if (tx.accountId !== filterAccount) return false;
          }
        }
      }

      // Status filter
      if (filterStatus !== 'todos') {
        if (tx.estado !== filterStatus) return false;
      }

      // Period filter (based on active dateMode)
      const activeDateMode = sortField === 'monto' ? (dateMode || 'contable') : sortField;
      const txDate = (activeDateMode === 'contable' 
        ? (tx.fechaContable || tx.fechaRegistro || '') 
        : (tx.fechaRegistro || tx.fechaContable || '')).trim().split('T')[0];
      const currentYM = getTodayStr().slice(0, 7);
      
      if (filterPeriod === 'current_month') {
        if (!txDate.startsWith(currentYM)) return false;
      } else if (filterPeriod === 'current_year') {
        const currentYear = getTodayStr().slice(0, 4);
        if (!txDate.startsWith(currentYear)) return false;
      }

      return true;
    });

    // Helper to normalize time to 2-digit zero-padded HH:MM:SS for accurate chronological ordering
    const normalizeTimeString = (t?: string): string => {
      if (!t) return '00:00:00';
      const parts = t.trim().split(':');
      const h = (parts[0] || '0').padStart(2, '0');
      const m = (parts[1] || '0').padStart(2, '0');
      const s = (parts[2] || '0').padStart(2, '0');
      return `${h}:${m}:${s}`;
    };

    // Sort by selected field (date or amount) and direction
    list.sort((a, b) => {
      if (sortField === 'monto') {
        const montoA = Number(a.monto) || 0;
        const montoB = Number(b.monto) || 0;
        if (montoA !== montoB) {
          return dateSortOrder === 'desc' ? montoB - montoA : montoA - montoB;
        }
      }

      const isContable = (sortField === 'monto' ? dateMode : sortField) === 'contable';

      // 1. Primary Date comparison (YYYY-MM-DD)
      const dateA = (isContable
        ? (a.fechaContable || a.fechaRegistro || '')
        : (a.fechaRegistro || a.fechaContable || '')
      ).trim().split('T')[0];

      const dateB = (isContable
        ? (b.fechaContable || b.fechaRegistro || '')
        : (b.fechaRegistro || b.fechaContable || '')
      ).trim().split('T')[0];

      if (dateSortOrder === 'desc') {
        const dateComp = dateB.localeCompare(dateA);
        if (dateComp !== 0) return dateComp;

        // If primary dates are identical and sorting by contable, tie-break by registration date
        if (isContable) {
          const regA = (a.fechaRegistro || '').trim().split('T')[0];
          const regB = (b.fechaRegistro || '').trim().split('T')[0];
          const regComp = regB.localeCompare(regA);
          if (regComp !== 0) return regComp;
        }

        // Compare time (horaRegistro) with zero-padded normalization
        const timeA = normalizeTimeString(a.horaRegistro);
        const timeB = normalizeTimeString(b.horaRegistro);
        const timeComp = timeB.localeCompare(timeA);
        if (timeComp !== 0) return timeComp;

        // Final tie-breaker
        const idA = a.createdAt || a.id || '';
        const idB = b.createdAt || b.id || '';
        return idB.localeCompare(idA);
      } else {
        const dateComp = dateA.localeCompare(dateB);
        if (dateComp !== 0) return dateComp;

        if (isContable) {
          const regA = (a.fechaRegistro || '').trim().split('T')[0];
          const regB = (b.fechaRegistro || '').trim().split('T')[0];
          const regComp = regA.localeCompare(regB);
          if (regComp !== 0) return regComp;
        }

        const timeA = normalizeTimeString(a.horaRegistro);
        const timeB = normalizeTimeString(b.horaRegistro);
        const timeComp = timeA.localeCompare(timeB);
        if (timeComp !== 0) return timeComp;

        const idA = a.createdAt || a.id || '';
        const idB = b.createdAt || b.id || '';
        return idA.localeCompare(idB);
      }
    });

    return list;
  }, [
    transactions,
    searchTerm,
    filterType,
    filterCategory,
    filterSubcategory,
    filterAccount,
    filterStatus,
    filterPeriod,
    sortField,
    dateMode,
    dateSortOrder
  ]);

  const imputationLabels: Record<string, string> = {
    tarjeta_debito: 'Tarjeta Débito',
    transferencia: 'Transferencia Electrónica',
    cargo_cuenta_corriente: 'Cargo Automático Cta. Cte.',
    pago_servicios: 'Pago de Servicios',
    deposito_efectivo: 'Depósito Efectivo',
    otro: 'Otro',
  };

  return (
    <div className="space-y-6 pb-20 md:pb-10">
      {/* Title & Actions Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-white">
            Registro de Movimientos
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Ingresos, egresos de cuentas bancarias y tarjetas de crédito
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={onOpenNewTransaction}
            className="flex items-center gap-1.5 px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-xs font-semibold shadow-sm transition-all"
          >
            <Plus className="w-4 h-4" />
            <span>Nuevo Registro</span>
          </button>
        </div>
      </div>

      {/* Filter Toolbar */}
      <div className="bg-white dark:bg-slate-900 p-4 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm space-y-4">
        {/* Date Mode Toggle & Sort Order Bar */}
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 p-3 bg-slate-50 dark:bg-slate-950/60 rounded-xl border border-slate-100 dark:border-slate-800/80">
          {/* Criterio de Orden */}
          <div className="flex flex-col sm:flex-row sm:items-center gap-2">
            <div className="flex items-center gap-2 text-xs font-semibold text-slate-700 dark:text-slate-300 shrink-0">
              <Calendar className="w-4 h-4 text-indigo-500 shrink-0" />
              <span>Ordenar por:</span>
            </div>

            <div className="grid grid-cols-3 gap-1 p-1 bg-slate-200/70 dark:bg-slate-800 rounded-lg w-full sm:w-auto">
              <button
                type="button"
                onClick={() => handleSetSortField('contable')}
                className={`flex items-center justify-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-md transition-all text-center truncate ${
                  sortField === 'contable'
                    ? 'bg-purple-600 text-white shadow-sm'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                }`}
                title="Ordenar y filtrar según la fecha contable en cartola bancaria"
              >
                <Calendar className="w-3.5 h-3.5 shrink-0" />
                <span>Fecha Contable</span>
                <span className="text-[10px] opacity-80 hidden sm:inline">(Cartola)</span>
              </button>
              <button
                type="button"
                onClick={() => handleSetSortField('registro')}
                className={`flex items-center justify-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-md transition-all text-center truncate ${
                  sortField === 'registro'
                    ? 'bg-blue-600 text-white shadow-sm'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                }`}
                title="Ordenar y filtrar según la fecha y hora de registro de la operación"
              >
                <Clock className="w-3.5 h-3.5 shrink-0" />
                <span>Fecha Registro</span>
                <span className="text-[10px] opacity-80 hidden sm:inline">(Operación)</span>
              </button>
              <button
                type="button"
                onClick={() => handleSetSortField('monto')}
                className={`flex items-center justify-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-md transition-all text-center truncate ${
                  sortField === 'monto'
                    ? 'bg-emerald-600 text-white shadow-sm'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                }`}
                title="Ordenar movimientos por monto (mayor a menor o menor a mayor)"
              >
                <DollarSign className="w-3.5 h-3.5 shrink-0" />
                <span>Monto</span>
                <span className="text-[10px] opacity-80 hidden sm:inline">($)</span>
              </button>
            </div>
          </div>

          {/* Dirección de Orden */}
          <div className="flex flex-col sm:flex-row sm:items-center gap-2">
            <div className="flex items-center gap-2 text-xs font-semibold text-slate-700 dark:text-slate-300 shrink-0">
              <ArrowUpDown className="w-4 h-4 text-indigo-500 shrink-0" />
              <span>Dirección:</span>
            </div>

            <div className="grid grid-cols-2 gap-1 p-1 bg-slate-200/70 dark:bg-slate-800 rounded-lg w-full sm:w-auto">
              <button
                type="button"
                onClick={() => setDateSortOrder('desc')}
                className={`flex items-center justify-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-md transition-all ${
                  dateSortOrder === 'desc'
                    ? 'bg-white dark:bg-slate-700 text-indigo-600 dark:text-indigo-300 shadow-sm font-bold'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                }`}
                title={sortField === 'monto' ? 'De mayor a menor monto (Descendente)' : 'Más recientes primero (Descendente)'}
              >
                <ArrowDown className="w-3.5 h-3.5" />
                <span>Descendente</span>
                <span className="text-[10px] opacity-75 hidden sm:inline">
                  {sortField === 'monto' ? '(Mayor)' : '(Recientes)'}
                </span>
              </button>
              <button
                type="button"
                onClick={() => setDateSortOrder('asc')}
                className={`flex items-center justify-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-md transition-all ${
                  dateSortOrder === 'asc'
                    ? 'bg-white dark:bg-slate-700 text-indigo-600 dark:text-indigo-300 shadow-sm font-bold'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                }`}
                title={sortField === 'monto' ? 'De menor a mayor monto (Ascendente)' : 'Más antiguos primero (Ascendente)'}
              >
                <ArrowUp className="w-3.5 h-3.5" />
                <span>Ascendente</span>
                <span className="text-[10px] opacity-75 hidden sm:inline">
                  {sortField === 'monto' ? '(Menor)' : '(Antiguos)'}
                </span>
              </button>
            </div>
          </div>
        </div>

        {/* Quick Type Filter Pills for Mobile */}
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1 no-scrollbar sm:hidden">
          {[
            { id: 'todos', label: 'Todos' },
            { id: 'egreso', label: 'Gastos Débito' },
            { id: 'ingreso', label: 'Ingresos' },
            { id: 'credito', label: 'Tarjetas Crédito' },
            { id: 'transferencia', label: 'Transferencias' },
          ].map(t => (
            <button
              key={`pill-${t.id}`}
              onClick={() => setFilterType(t.id)}
              className={`px-2.5 py-1 text-[11px] font-semibold rounded-lg shrink-0 transition-colors ${
                filterType === t.id
                  ? 'bg-indigo-600 text-white shadow-2xs'
                  : 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        {/* Search & Selectors */}
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3">
          {/* Search text */}
          <div className="relative sm:col-span-2 md:col-span-3 lg:col-span-2">
            <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              placeholder="Buscar detalle o categoría..."
              value={searchTerm}
              onChange={e => setSearchTerm(e.target.value)}
              className="w-full pl-9 pr-8 py-2 bg-slate-50 dark:bg-slate-950/60 border border-slate-300 dark:border-slate-700 rounded-xl text-xs font-medium text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-indigo-500"
            />
            {searchTerm && (
              <button
                type="button"
                onClick={() => setSearchTerm('')}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 p-0.5"
                title="Borrar búsqueda"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          {/* Category Filter */}
          <div className="relative">
            <select
              value={filterCategory}
              onChange={e => {
                setFilterCategory(e.target.value);
                setFilterSubcategory('todas');
              }}
              className={`w-full pl-3 pr-8 py-2 border rounded-xl text-xs font-medium focus:outline-none focus:ring-2 focus:ring-indigo-500 appearance-none truncate transition-colors ${
                filterCategory !== 'todos'
                  ? 'bg-indigo-50 dark:bg-indigo-950/40 border-indigo-300 dark:border-indigo-700 text-indigo-900 dark:text-indigo-200 font-semibold'
                  : 'bg-slate-50 dark:bg-slate-950/60 border-slate-300 dark:border-slate-700 text-slate-900 dark:text-slate-100'
              }`}
            >
              <option value="todos">Todas las Categorías</option>
              {availableCategories.some(c => c.isFavorite) && (
                <optgroup label="⭐ Categorías Favoritas">
                  {availableCategories.filter(c => c.isFavorite).map(c => (
                    <option key={`fav-cat-${c.name}`} value={c.name}>
                      ⭐ {c.name}
                    </option>
                  ))}
                </optgroup>
              )}
              {availableCategories.some(c => c.type === 'ingreso') && (
                <optgroup label="Ingresos">
                  {availableCategories.filter(c => c.type === 'ingreso').map(c => (
                    <option key={`cat-ing-${c.name}`} value={c.name}>
                      {c.name}
                    </option>
                  ))}
                </optgroup>
              )}
              {availableCategories.some(c => c.type === 'egreso') && (
                <optgroup label="Egresos / Gastos">
                  {availableCategories.filter(c => c.type === 'egreso').map(c => (
                    <option key={`cat-egr-${c.name}`} value={c.name}>
                      {c.name}
                    </option>
                  ))}
                </optgroup>
              )}
              {availableCategories.some(c => c.type !== 'ingreso' && c.type !== 'egreso') && (
                <optgroup label="Otras Categorías">
                  {availableCategories.filter(c => c.type !== 'ingreso' && c.type !== 'egreso').map(c => (
                    <option key={`cat-oth-${c.name}`} value={c.name}>
                      {c.name}
                    </option>
                  ))}
                </optgroup>
              )}
            </select>
            <ChevronDown className="w-3.5 h-3.5 text-slate-400 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          </div>

          {/* Subcategory Filter (shown if selected category has subcategories) */}
          {availableSubcategories.length > 0 && (
            <div className="relative animate-in fade-in">
              <select
                value={filterSubcategory}
                onChange={e => setFilterSubcategory(e.target.value)}
                className={`w-full pl-3 pr-8 py-2 border rounded-xl text-xs font-medium focus:outline-none focus:ring-2 focus:ring-indigo-500 appearance-none truncate transition-colors ${
                  filterSubcategory !== 'todas'
                    ? 'bg-indigo-50 dark:bg-indigo-950/40 border-indigo-300 dark:border-indigo-700 text-indigo-900 dark:text-indigo-200 font-semibold'
                    : 'bg-slate-50 dark:bg-slate-950/60 border-slate-300 dark:border-slate-700 text-slate-900 dark:text-slate-100'
                }`}
              >
                <option value="todas">Todas las subcategorías</option>
                {availableSubcategories.map(sub => (
                  <option key={`sub-${sub}`} value={sub}>
                    {sub}
                  </option>
                ))}
              </select>
              <ChevronDown className="w-3.5 h-3.5 text-slate-400 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            </div>
          )}

          {/* Movement Type Filter */}
          <div className="relative">
            <select
              value={filterType}
              onChange={e => setFilterType(e.target.value)}
              className="w-full pl-3 pr-8 py-2 bg-slate-50 dark:bg-slate-950/60 border border-slate-300 dark:border-slate-700 rounded-xl text-xs font-medium text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-indigo-500 appearance-none truncate"
            >
              <option value="todos">Todos los tipos</option>
              <option value="ingreso">Solo Ingresos</option>
              <option value="egreso">Solo Egresos (Cuentas)</option>
              <option value="credito">Tarjetas de Crédito</option>
              <option value="transferencia">Transferencias</option>
            </select>
            <ChevronDown className="w-3.5 h-3.5 text-slate-400 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          </div>

          {/* Account Filter */}
          <div className="relative">
            <select
              value={filterAccount}
              onChange={e => setFilterAccount(e.target.value)}
              className="w-full pl-3 pr-8 py-2 bg-slate-50 dark:bg-slate-950/60 border border-slate-300 dark:border-slate-700 rounded-xl text-xs font-medium text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-indigo-500 appearance-none truncate"
            >
              <option value="todos">Todos los Bancos y Cuentas</option>
              
              {/* Bancos disponibles */}
              {availableBanks.length > 0 && (
                <optgroup label="🏛️ Filtrar por Banco">
                  {availableBanks.map(bank => (
                    <option key={`bank-${bank}`} value={`bank:${bank}`}>
                      🏛️ Todo {bank}
                    </option>
                  ))}
                </optgroup>
              )}

              {accounts.some(a => a.isFavorite) && (
                <optgroup label="⭐ Cuentas Favoritas">
                  {accounts.filter(a => a.isFavorite).map(a => (
                    <option key={`fav-acc-${a.id}`} value={a.id}>
                      ⭐ {a.bankName} • {a.accountName}
                    </option>
                  ))}
                </optgroup>
              )}
              <optgroup label="Cuentas Bancarias">
                {accounts.map(a => (
                  <option key={a.id} value={a.id}>
                    {a.isFavorite ? '⭐ ' : ''}{a.bankName} • {a.accountName}
                  </option>
                ))}
              </optgroup>
              <optgroup label="Tarjetas de Crédito">
                {creditCards.map(c => (
                  <option key={c.id} value={c.id}>
                    {c.isFavorite ? '⭐ ' : ''}{c.bankName} • {c.cardName}
                  </option>
                ))}
              </optgroup>
            </select>
            <ChevronDown className="w-3.5 h-3.5 text-slate-400 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          </div>

          {/* Status Filter */}
          <div className="relative">
            <select
              value={filterStatus}
              onChange={e => setFilterStatus(e.target.value)}
              className="w-full pl-3 pr-8 py-2 bg-slate-50 dark:bg-slate-950/60 border border-slate-300 dark:border-slate-700 rounded-xl text-xs font-medium text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-indigo-500 appearance-none truncate"
            >
              <option value="todos">Todos los estados</option>
              <option value="vigente">Solo Vigentes</option>
              <option value="borrador">Solo Borradores</option>
            </select>
            <ChevronDown className="w-3.5 h-3.5 text-slate-400 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          </div>

          {/* Sort Order Selector (dropdown) */}
          <div className="relative">
            <select
              value={`${sortField}_${dateSortOrder}`}
              onChange={e => {
                const val = e.target.value;
                if (val.startsWith('registro_')) {
                  const order = val.replace('registro_', '') as 'desc' | 'asc';
                  handleSetSortField('registro');
                  setDateSortOrder(order);
                } else if (val.startsWith('contable_')) {
                  const order = val.replace('contable_', '') as 'desc' | 'asc';
                  handleSetSortField('contable');
                  setDateSortOrder(order);
                } else if (val.startsWith('monto_')) {
                  const order = val.replace('monto_', '') as 'desc' | 'asc';
                  handleSetSortField('monto');
                  setDateSortOrder(order);
                }
              }}
              className="w-full pl-3 pr-8 py-2 bg-slate-50 dark:bg-slate-950/60 border border-slate-300 dark:border-slate-700 rounded-xl text-xs font-semibold text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-indigo-500 appearance-none truncate"
            >
              <optgroup label="📅 Ordenar por Fecha Registro">
                <option value="registro_desc">📅 Reg: Más recientes (Desc)</option>
                <option value="registro_asc">📅 Reg: Más antiguos (Asc)</option>
              </optgroup>
              <optgroup label="🏦 Ordenar por Fecha Contable">
                <option value="contable_desc">🏦 Contable: Más recientes (Desc)</option>
                <option value="contable_asc">🏦 Contable: Más antiguos (Asc)</option>
              </optgroup>
              <optgroup label="💰 Ordenar por Monto">
                <option value="monto_desc">💰 Monto: Mayor a menor (Desc)</option>
                <option value="monto_asc">💰 Monto: Menor a mayor (Asc)</option>
              </optgroup>
            </select>
            <ChevronDown className="w-3.5 h-3.5 text-slate-400 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          </div>
        </div>

        {/* Active Filters Summary Chips */}
        {hasActiveFilters && (
          <div className="flex flex-wrap items-center gap-1.5 pt-2 border-t border-slate-100 dark:border-slate-800/60 text-xs">
            <span className="text-[11px] font-medium text-slate-400 mr-1">Filtros activos:</span>
            
            {filterCategory !== 'todos' && (
              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300 border border-indigo-200 dark:border-indigo-800">
                <Tag className="w-3 h-3" />
                <span>{filterCategory}</span>
                <button
                  type="button"
                  onClick={() => {
                    setFilterCategory('todos');
                    setFilterSubcategory('todas');
                  }}
                  className="hover:text-indigo-900 dark:hover:text-white ml-0.5"
                  title="Quitar filtro de categoría"
                >
                  <X className="w-3 h-3" />
                </button>
              </span>
            )}

            {filterSubcategory !== 'todas' && (
              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300 border border-indigo-200 dark:border-indigo-800">
                <span>Subcat: {filterSubcategory}</span>
                <button
                  type="button"
                  onClick={() => setFilterSubcategory('todas')}
                  className="hover:text-indigo-900 dark:hover:text-white ml-0.5"
                  title="Quitar filtro de subcategoría"
                >
                  <X className="w-3 h-3" />
                </button>
              </span>
            )}

            {filterType !== 'todos' && (
              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300">
                <span>Tipo: {filterType}</span>
                <button
                  type="button"
                  onClick={() => setFilterType('todos')}
                  className="hover:text-slate-900 dark:hover:text-white ml-0.5"
                >
                  <X className="w-3 h-3" />
                </button>
              </span>
            )}

            {filterAccount !== 'todos' && (
              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300 border border-indigo-200 dark:border-indigo-800">
                <span>
                  {filterAccount.startsWith('bank:')
                    ? `Banco: ${filterAccount.replace('bank:', '')}`
                    : (accounts.find(a => a.id === filterAccount)?.bankName ? `${accounts.find(a => a.id === filterAccount)?.bankName} • ${accounts.find(a => a.id === filterAccount)?.accountName}` : creditCards.find(c => c.id === filterAccount)?.cardName || 'Cuenta filtrada')}
                </span>
                <button
                  type="button"
                  onClick={() => setFilterAccount('todos')}
                  className="hover:text-indigo-900 dark:hover:text-white ml-0.5"
                >
                  <X className="w-3 h-3" />
                </button>
              </span>
            )}

            {filterStatus !== 'todos' && (
              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300">
                <span>Estado: {filterStatus}</span>
                <button
                  type="button"
                  onClick={() => setFilterStatus('todos')}
                  className="hover:text-slate-900 dark:hover:text-white ml-0.5"
                >
                  <X className="w-3 h-3" />
                </button>
              </span>
            )}

            {searchTerm && (
              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300">
                <span>Texto: "{searchTerm}"</span>
                <button
                  type="button"
                  onClick={() => setSearchTerm('')}
                  className="hover:text-slate-900 dark:hover:text-white ml-0.5"
                >
                  <X className="w-3 h-3" />
                </button>
              </span>
            )}

            <button
              type="button"
              onClick={handleResetFilters}
              className="inline-flex items-center gap-1 text-[11px] font-semibold text-rose-600 dark:text-rose-400 hover:underline ml-auto"
            >
              <RotateCcw className="w-3 h-3" />
              <span>Limpiar filtros</span>
            </button>
          </div>
        )}

        {/* Quick Period Tabs & Counter */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 pt-1.5 border-t border-slate-100 dark:border-slate-800/80">
          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
            <span className="text-[11px] font-medium text-slate-400 mr-1 shrink-0">Período:</span>
            {[
              { id: 'all', label: 'Todo el Historial' },
              { id: 'current_month', label: 'Mes Actual' },
              { id: 'current_year', label: 'Año en Curso' },
            ].map(p => (
              <button
                key={p.id}
                onClick={() => setFilterPeriod(p.id)}
                className={`px-3 py-1 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 ${
                  filterPeriod === p.id
                    ? 'bg-indigo-600 text-white shadow-sm'
                    : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 hover:text-slate-900'
                }`}
              >
                {p.label}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-2 self-end sm:self-auto shrink-0">
            <button
              type="button"
              onClick={() => setDateSortOrder(prev => prev === 'desc' ? 'asc' : 'desc')}
              className="flex items-center gap-1.5 text-[11px] font-semibold text-slate-600 dark:text-slate-300 hover:text-indigo-600 dark:hover:text-indigo-400 px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 transition-colors"
              title="Alternar orden ascendente / descendente"
            >
              {dateSortOrder === 'desc' ? (
                <>
                  <ArrowDown className="w-3.5 h-3.5 text-indigo-500" />
                  <span>
                    Orden: {sortField === 'monto' ? 'Monto (Mayor ↓)' : sortField === 'contable' ? 'Contable (Recientes ↓)' : 'Reg (Recientes ↓)'}
                  </span>
                </>
              ) : (
                <>
                  <ArrowUp className="w-3.5 h-3.5 text-indigo-500" />
                  <span>
                    Orden: {sortField === 'monto' ? 'Monto (Menor ↑)' : sortField === 'contable' ? 'Contable (Antiguos ↑)' : 'Reg (Antiguos ↑)'}
                  </span>
                </>
              )}
            </button>
            <span className="text-slate-300 dark:text-slate-700">·</span>
            <span className="text-xs text-slate-400 font-mono tabular-nums shrink-0">
              {filteredTransactions.length} registros encontrados
            </span>
          </div>
        </div>
      </div>

      {/* Transactions Table / List */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm overflow-hidden">
        {filteredTransactions.length === 0 ? (
          <div className="text-center py-16 px-4">
            <p className="text-sm font-semibold text-slate-700 dark:text-slate-300">
              No se encontraron movimientos con los filtros seleccionados
            </p>
            <p className="text-xs text-slate-400 mt-1">
              Prueba cambiando la categoría, el criterio de búsqueda o restableciendo los filtros.
            </p>
            <div className="mt-4 flex items-center justify-center gap-2">
              {hasActiveFilters && (
                <button
                  onClick={handleResetFilters}
                  className="px-4 py-2 bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 text-xs font-semibold rounded-xl hover:bg-slate-200 dark:hover:bg-slate-700 transition-colors inline-flex items-center gap-1.5"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>Restablecer Filtros</span>
                </button>
              )}
              <button
                onClick={onOpenNewTransaction}
                className="px-4 py-2 bg-indigo-600 text-white text-xs font-semibold rounded-xl hover:bg-indigo-700 transition-colors inline-flex items-center gap-1.5"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Registrar Movimiento</span>
              </button>
            </div>
          </div>
        ) : (
          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {filteredTransactions.map((tx, idx) => {
              const isIncome = tx.movementType === 'ingreso';
              const isCredit = tx.movementType === 'credito_compra' || tx.movementType === 'credito_pago';
              const account = accounts.find(a => a.id === tx.accountId);
              const destAccount = accounts.find(a => a.id === tx.destinationAccountId);
              const card = creditCards.find(c => c.id === tx.creditCardId);

              return (
                <div 
                  key={tx.id ? `${tx.id}-${tx.fechaContable || ''}-${idx}` : `tx-${idx}`}
                  className="p-3.5 sm:p-4 hover:bg-slate-50 dark:hover:bg-slate-800/40 transition-colors flex flex-col justify-between gap-2.5"
                >
                  {/* Top Row: Icon + Title + Status + Amount */}
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-start gap-2.5 min-w-0 flex-1">
                      <div className={`w-8 h-8 sm:w-10 sm:h-10 rounded-xl flex items-center justify-center shrink-0 mt-0.5 ${
                        isIncome 
                          ? 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400' 
                          : isCredit 
                            ? 'bg-indigo-50 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-400'
                            : 'bg-rose-50 dark:bg-rose-950/60 text-rose-600 dark:text-rose-400'
                      }`}>
                        {isIncome ? (
                          <ArrowDownLeft className="w-4 h-4 sm:w-5 sm:h-5" />
                        ) : isCredit ? (
                          <CreditCardIcon className="w-4 h-4 sm:w-5 sm:h-5" />
                        ) : (
                          <ArrowUpRight className="w-4 h-4 sm:w-5 sm:h-5" />
                        )}
                      </div>

                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <button
                            type="button"
                            onClick={() => setViewingTx(tx)}
                            className="text-xs sm:text-sm font-bold text-slate-900 dark:text-white hover:text-indigo-600 dark:hover:text-indigo-400 transition-colors truncate text-left max-w-full cursor-pointer"
                            title="Ver detalle completo del movimiento"
                          >
                            {tx.detalle}
                          </button>
                          
                          {/* Status Toggle clickable badge */}
                          <button
                            type="button"
                            onClick={() => toggleTransactionStatus(tx.id)}
                            className={`text-[9px] sm:text-[10px] font-semibold px-1.5 py-0.5 rounded transition-colors ${
                              tx.estado === 'vigente'
                                ? 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800/60'
                                : 'bg-amber-50 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300 border border-amber-200 dark:border-amber-800/60'
                            }`}
                            title="Cambiar estado"
                          >
                            {tx.estado === 'vigente' ? '✓ Vigente' : '⏳ Borrador'}
                          </button>
                        </div>

                        {/* Quiet metadata with separators */}
                        <div className="flex items-center gap-1.5 text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 truncate">
                          <span className="font-medium text-slate-700 dark:text-slate-300">
                            {tx.movementType === 'credito_pago' ? (
                              `${account?.bankName || 'Cuenta'} ➔ Tarjeta ${card?.cardName || card?.bankName || 'Crédito'}`
                            ) : tx.movementType === 'transferencia' ? (
                              `${account?.bankName || 'Origen'} ➔ ${destAccount?.bankName || 'Destino'}`
                            ) : tx.movementType === 'credito_compra' ? (
                              card ? `${card.bankName} • ${card.cardName}` : 'Tarjeta de Crédito'
                            ) : (
                              account ? `${account.bankName} • ${account.accountName}` : 'Cuenta Bancaria'
                            )}
                          </span>
                          <span aria-hidden="true">·</span>
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              if (filterCategory === tx.categoria) {
                                setFilterCategory('todos');
                                setFilterSubcategory('todas');
                              } else {
                                setFilterCategory(tx.categoria);
                                setFilterSubcategory('todas');
                              }
                            }}
                            className={`hover:underline font-medium transition-colors text-left truncate ${
                              filterCategory === tx.categoria
                                ? 'text-indigo-600 dark:text-indigo-400 font-bold underline'
                                : 'text-slate-600 dark:text-slate-300 hover:text-indigo-600 dark:hover:text-indigo-400'
                            }`}
                            title={`Filtrar por categoría: ${tx.categoria}`}
                          >
                            {tx.categoria}
                          </button>
                          {tx.subcategoria && (
                            <>
                              <span aria-hidden="true">·</span>
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  setFilterCategory(tx.categoria);
                                  setFilterSubcategory(tx.subcategoria);
                                }}
                                className={`hover:underline transition-colors text-left truncate ${
                                  filterSubcategory === tx.subcategoria
                                    ? 'text-indigo-600 dark:text-indigo-400 font-bold underline'
                                    : 'text-slate-500 dark:text-slate-400 hover:text-indigo-600 dark:hover:text-indigo-400'
                                }`}
                                title={`Filtrar por subcategoría: ${tx.subcategoria}`}
                              >
                                {tx.subcategoria}
                              </button>
                            </>
                          )}
                          {tx.tipoImputacion && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span className="font-semibold text-indigo-600 dark:text-indigo-400">
                                {getImputationLabel(tx.tipoImputacion)}
                              </span>
                            </>
                          )}
                          {tx.cuotas && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span className="font-semibold text-amber-600 dark:text-amber-400">
                                Cuota {tx.cuotas.actual}/{tx.cuotas.total}
                              </span>
                            </>
                          )}
                        </div>
                      </div>
                    </div>

                    {/* Amount */}
                    <div className="text-right shrink-0">
                      <span className={`font-mono font-bold text-sm sm:text-base tabular-nums ${
                        isIncome 
                          ? 'text-emerald-600 dark:text-emerald-400' 
                          : 'text-slate-900 dark:text-slate-100'
                      }`}>
                        {isIncome ? '+' : '-'}{formatCurrency(tx.monto)}
                      </span>
                    </div>
                  </div>

                  {/* Bottom Sub-row: Date Capsules, Voucher and Edit/Delete Actions */}
                  <div className="flex flex-wrap items-center justify-between gap-2.5 pt-2.5 mt-1 border-t border-slate-100 dark:border-slate-800/60">
                    {/* Date Capsules: Prominent, larger, colorful pills */}
                    <div className="flex flex-wrap items-center gap-2 min-w-0">
                      {/* Cápsula Fecha de Registro (Operación) */}
                      <div 
                        className={`inline-flex items-center gap-1.5 sm:gap-2 px-2.5 sm:px-3 py-1 sm:py-1.5 rounded-xl text-xs font-medium transition-all shadow-2xs ${
                          sortField === 'registro'
                            ? 'bg-blue-50 dark:bg-blue-950/70 text-blue-700 dark:text-blue-200 border-2 border-blue-400/80 dark:border-blue-600 ring-2 ring-blue-500/20'
                            : 'bg-blue-50/50 dark:bg-blue-950/30 text-blue-800/80 dark:text-blue-300/80 border border-blue-200/60 dark:border-blue-900/60'
                        }`}
                        title={`Fecha y hora de Registro (Operación): ${formatDateSpanish(tx.fechaRegistro)}${tx.horaRegistro ? ` a las ${tx.horaRegistro}` : ''}${sortField === 'registro' ? ' • Criterio activo de ordenamiento' : ''}`}
                      >
                        <div className="flex items-center gap-1 text-blue-600 dark:text-blue-400 shrink-0">
                          <Clock className="w-3.5 h-3.5" />
                          <span className="text-[10px] font-extrabold uppercase tracking-wider">Reg:</span>
                        </div>
                        <span className="font-semibold text-slate-800 dark:text-slate-100">
                          {formatDateSpanish(tx.fechaRegistro)}
                        </span>
                        {tx.horaRegistro && (
                          <span className="text-[11px] font-mono font-bold text-blue-700 dark:text-blue-300 bg-blue-100 dark:bg-blue-900/80 px-1.5 py-0.5 rounded-md border border-blue-200 dark:border-blue-700/60">
                            {tx.horaRegistro.slice(0, 5)}
                          </span>
                        )}
                      </div>

                      {/* Cápsula Fecha Contable (Cartola Bancaria) */}
                      <div 
                        className={`inline-flex items-center gap-1.5 sm:gap-2 px-2.5 sm:px-3 py-1 sm:py-1.5 rounded-xl text-xs font-medium transition-all shadow-2xs ${
                          sortField === 'contable'
                            ? 'bg-purple-50 dark:bg-purple-950/70 text-purple-700 dark:text-purple-200 border-2 border-purple-400/80 dark:border-purple-600 ring-2 ring-purple-500/20'
                            : 'bg-purple-50/50 dark:bg-purple-950/30 text-purple-800/80 dark:text-purple-300/80 border border-purple-200/60 dark:border-purple-900/60'
                        }`}
                        title={`Fecha Contable (Cartola bancaria): ${formatDateSpanish(tx.fechaContable)}${sortField === 'contable' ? ' • Criterio activo de ordenamiento' : ''}`}
                      >
                        <div className="flex items-center gap-1 text-purple-600 dark:text-purple-400 shrink-0">
                          <Calendar className="w-3.5 h-3.5" />
                          <span className="text-[10px] font-extrabold uppercase tracking-wider">Cont:</span>
                        </div>
                        <span className="font-semibold text-slate-800 dark:text-slate-100">
                          {formatDateSpanish(tx.fechaContable)}
                        </span>
                      </div>

                      {/* Indicador visual de Descalce de Fechas */}
                      {tx.fechaRegistro && tx.fechaContable && tx.fechaRegistro !== tx.fechaContable && (
                        <span 
                          className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl text-[11px] font-bold bg-amber-50 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300 border border-amber-300 dark:border-amber-700/70 shadow-2xs"
                          title={`Descalce contable: Registrado el ${formatDateSpanish(tx.fechaRegistro)}, en cartola el ${formatDateSpanish(tx.fechaContable)}`}
                        >
                          <span className="w-2 h-2 rounded-full bg-amber-500 animate-pulse shrink-0" />
                          <span>Descalce Fechas</span>
                        </span>
                      )}
                    </div>

                    {/* Actions: Comprobante, Edit, Delete */}
                    <div className="flex items-center gap-2 shrink-0 ml-auto">
                      {tx.comprobanteUrl && (
                        <button
                          type="button"
                          onClick={() => setReceiptTx(tx)}
                          className="px-2.5 py-1 text-xs font-semibold text-indigo-600 dark:text-indigo-400 bg-indigo-50 dark:bg-indigo-950/60 hover:bg-indigo-100 dark:hover:bg-indigo-900/60 border border-indigo-200/80 dark:border-indigo-800/60 rounded-xl transition-colors flex items-center gap-1.5 shadow-2xs font-sans"
                        >
                          <FileText className="w-3.5 h-3.5" />
                          <span className="hidden sm:inline">Comprobante</span>
                        </button>
                      )}

                      {deletingTxId === tx.id ? (
                        <div className="flex items-center gap-1.5 animate-in fade-in">
                          <button
                            type="button"
                            onClick={() => {
                              deleteTransaction(tx.id);
                              setDeletingTxId(null);
                            }}
                            className="px-2.5 py-1 text-xs font-bold text-white bg-rose-600 rounded-xl hover:bg-rose-700 transition-colors shadow-2xs"
                          >
                            Eliminar
                          </button>
                          <button
                            type="button"
                            onClick={() => setDeletingTxId(null)}
                            className="px-2 py-1 text-xs font-medium text-slate-500 hover:text-slate-700 dark:hover:text-slate-300"
                          >
                            No
                          </button>
                        </div>
                      ) : (
                        <div className="flex items-center gap-1 bg-slate-100 dark:bg-slate-800/80 p-0.5 rounded-xl border border-slate-200/60 dark:border-slate-700/60">
                          <button
                            type="button"
                            onClick={() => setViewingTx(tx)}
                            className="p-1.5 text-slate-500 hover:text-indigo-600 dark:hover:text-indigo-300 rounded-lg hover:bg-white dark:hover:bg-slate-700 transition-colors"
                            title="Ver movimiento (solo lectura)"
                          >
                            <Eye className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => onEditTransaction(tx)}
                            className="p-1.5 text-slate-500 hover:text-indigo-600 dark:hover:text-indigo-300 rounded-lg hover:bg-white dark:hover:bg-slate-700 transition-colors"
                            title="Editar movimiento"
                          >
                            <Edit3 className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setDeletingTxId(tx.id)}
                            className="p-1.5 text-slate-500 hover:text-rose-600 dark:hover:text-rose-400 rounded-lg hover:bg-white dark:hover:bg-slate-700 transition-colors"
                            title="Eliminar movimiento"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Receipt Viewer Modal */}
      {receiptTx && (
        <ReceiptViewerModal
          isOpen={!!receiptTx}
          onClose={() => setReceiptTx(null)}
          imageUrl={receiptTx.comprobanteUrl}
          fileName={receiptTx.comprobanteNombre}
          title="Comprobante de Movimiento"
          detail={receiptTx.detalle}
          amount={formatCurrency(receiptTx.monto)}
          transactionId={receiptTx.id}
          fechaContable={receiptTx.fechaContable}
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
