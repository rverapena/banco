import React, { createContext, useContext, useState, useEffect, useRef, useCallback } from 'react';
import { 
  BankAccount, 
  CreditCard, 
  Transaction, 
  Category, 
  DateFilterMode,
  ImputationType,
  ImputationConfig,
  MovementType
} from '../types/finance';
import { api } from '../services/api';
import { useToast } from './ToastContext';
import { LAZY_RECEIPT_MARKER } from '../utils/fileUtils';

// Helper to get formatted date string YYYY-MM-DD
export const getTodayStr = (): string => {
  const d = new Date();
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
};

export const getCurrentTimeStr = (): string => {
  const d = new Date();
  const hours = String(d.getHours()).padStart(2, '0');
  const minutes = String(d.getMinutes()).padStart(2, '0');
  return `${hours}:${minutes}`;
};

export const getOffsetDateStr = (daysOffset: number): string => {
  const d = new Date();
  d.setDate(d.getDate() + daysOffset);
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
};

export const getCycleCutoffDates = (refDateStr: string, cutoffDay: number): { prevCutoffStr: string; currCutoffStr: string } => {
  const parts = refDateStr.split('-').map(Number);
  const year = parts[0] || new Date().getFullYear();
  const month = parts[1] || (new Date().getMonth() + 1);
  const day = parts[2] || new Date().getDate();

  let prevCutoffYear = year;
  let prevCutoffMonth = month;
  let currCutoffYear = year;
  let currCutoffMonth = month;

  if (day <= cutoffDay) {
    if (month === 1) {
      prevCutoffYear = year - 1;
      prevCutoffMonth = 12;
    } else {
      prevCutoffMonth = month - 1;
    }
  } else {
    if (month === 12) {
      currCutoffYear = year + 1;
      currCutoffMonth = 1;
    } else {
      currCutoffMonth = month + 1;
    }
  }

  const getMaxDay = (y: number, m: number) => new Date(y, m, 0).getDate();
  const prevDay = Math.min(cutoffDay, getMaxDay(prevCutoffYear, prevCutoffMonth));
  const currDay = Math.min(cutoffDay, getMaxDay(currCutoffYear, currCutoffMonth));

  const pad = (n: number) => String(n).padStart(2, '0');
  const prevCutoffStr = `${prevCutoffYear}-${pad(prevCutoffMonth)}-${pad(prevDay)}`;
  const currCutoffStr = `${currCutoffYear}-${pad(currCutoffMonth)}-${pad(currDay)}`;

  return { prevCutoffStr, currCutoffStr };
};

export const DEFAULT_CATEGORIES: Category[] = [
  {
    id: 'cat-sueldo',
    name: 'Sueldo & Honorarios',
    type: 'ingreso',
    icon: 'Briefcase',
    color: '#10B981',
    isFavorite: false,
    subcategories: ['Empleador Principal', 'Honorarios Freelance', 'Bonos & Gratificaciones'],
    favoriteSubcategories: [],
  },
  {
    id: 'cat-inversiones',
    name: 'Inversiones & Rentas',
    type: 'ingreso',
    icon: 'TrendingUp',
    color: '#059669',
    isFavorite: false,
    subcategories: ['Depósitos a Plazo', 'Dividendos Acciones', 'Arriendo de Inmuebles'],
    favoriteSubcategories: [],
  },
  {
    id: 'cat-otros-ingresos',
    name: 'Otros Ingresos',
    type: 'ingreso',
    icon: 'PiggyBank',
    color: '#34D399',
    isFavorite: false,
    subcategories: ['Reembolso Gastos Médicos', 'Devolución Impuestos', 'Venta Usados'],
    favoriteSubcategories: [],
  },
  {
    id: 'cat-vivienda',
    name: 'Vivienda & Servicios',
    type: 'egreso',
    icon: 'Home',
    color: '#6366F1',
    isFavorite: false,
    subcategories: ['Dividendo Hipotecario', 'Gastos Comunes', 'Luz & Electricidad', 'Agua Potable', 'Gas Natural', 'Internet & Telefonía'],
    favoriteSubcategories: [],
  },
  {
    id: 'cat-alimentacion',
    name: 'Alimentación & Bebidas',
    type: 'egreso',
    icon: 'ShoppingCart',
    color: '#F59E0B',
    isFavorite: false,
    subcategories: ['Supermercado', 'Feria & Frutería', 'Restaurantes', 'Cafetería & Delivery'],
    favoriteSubcategories: [],
  },
  {
    id: 'cat-transporte',
    name: 'Transporte & Movilidad',
    type: 'egreso',
    icon: 'Car',
    color: '#EF4444',
    isFavorite: false,
    subcategories: ['Combustible Gasolina', 'TAG / Peajes Autopista', 'Mantenimiento & Taller', 'Estacionamiento', 'Uber / Taxi'],
    favoriteSubcategories: [],
  },
  {
    id: 'cat-salud',
    name: 'Salud & Bienestar',
    type: 'egreso',
    icon: 'HeartPulse',
    color: '#EC4899',
    isFavorite: false,
    subcategories: ['Farmacia & Medicamentos', 'Consultas Médicas', 'Isapre / Fonasa Adicional', 'Gimnasio & Deporte'],
    favoriteSubcategories: [],
  },
  {
    id: 'cat-educacion',
    name: 'Educación & Cursos',
    type: 'egreso',
    icon: 'GraduationCap',
    color: '#8B5CF6',
    isFavorite: false,
    subcategories: ['Mensualidad Colegio/Universidad', 'Cursos Online & Certificaciones', 'Libros & Materiales'],
    favoriteSubcategories: [],
  },
  {
    id: 'cat-ocio',
    name: 'Ocio & Suscripciones',
    type: 'egreso',
    icon: 'Film',
    color: '#06B6D4',
    isFavorite: false,
    subcategories: ['Suscripciones Streaming (Netflix, Spotify)', 'Salidas & Entretención', 'Viajes & Vacaciones'],
    favoriteSubcategories: [],
  },
  {
    id: 'cat-financiero',
    name: 'Costos Bancarios & Seguros',
    type: 'egreso',
    icon: 'ShieldAlert',
    color: '#64748B',
    isFavorite: false,
    subcategories: ['Comisión Mantención Cuenta', 'Seguro de Desgravamen', 'Intereses Crédito'],
    favoriteSubcategories: [],
  },
];

export const DEFAULT_IMPUTATION_TYPES: ImputationConfig[] = [
  // Ingresos
  { id: 'transferencia_recibida', name: 'Transferencia Electrónica Recibida', type: 'ingreso', isFavorite: false },
  { id: 'abono_sueldo', name: 'Abono Remuneración / Sueldo', type: 'ingreso', isFavorite: false },
  { id: 'deposito_efectivo', name: 'Depósito en Efectivo por Caja/Cajero', type: 'ingreso', isFavorite: false },
  { id: 'deposito_cheque', name: 'Depósito con Cheque', type: 'ingreso', isFavorite: false },
  { id: 'reembolso', name: 'Reembolso / Devolución', type: 'ingreso', isFavorite: false },
  { id: 'intereses_inversion', name: 'Rentas / Intereses de Inversión', type: 'ingreso', isFavorite: false },
  { id: 'otro_ingreso', name: 'Otro Abono Bancario', type: 'ingreso', isFavorite: false },

  // Egresos
  { id: 'tarjeta_debito', name: 'Tarjeta de Débito', type: 'egreso', isFavorite: false },
  { id: 'transferencia_emitida', name: 'Transferencia Electrónica Emitida', type: 'egreso', isFavorite: false },
  { id: 'cargo_cuenta_corriente', name: 'Cargo Automático Cta. Cte. (PAC / PAT)', type: 'egreso', isFavorite: false },
  { id: 'pago_servicios', name: 'Pago de Servicios / Cuentas', type: 'egreso', isFavorite: false },
  { id: 'giro_cajero', name: 'Giro / Retiro en Cajero Automático', type: 'egreso', isFavorite: false },
  { id: 'comision_banco', name: 'Comisión / Cargo de Mantención', type: 'egreso', isFavorite: false },
  { id: 'cheque_cobrado', name: 'Cheque Cobrado', type: 'egreso', isFavorite: false },
  { id: 'otro_egreso', name: 'Otro Cargo', type: 'egreso', isFavorite: false },
  { id: 'tarjeta_credito', name: 'Tarjeta de Crédito', type: 'egreso', isFavorite: false },
];



interface MonthlyCheckingBalance {
  accountId: string;
  accountName: string;
  bankName: string;
  accountNumber: string;
  color: string;
  initialBalance: number;
  monthIncomes: number;
  monthExpenses: number;
  monthlyNet: number;
  calculatedBalance: number;
}

interface CreditCardUsageSummary {
  cardId: string;
  cardName: string;
  bankName: string;
  cardType: string;
  lastFourDigits: string;
  color: string;
  totalLimit: number;
  usedAmount: number;
  availableAmount: number;
  usagePercentage: number;
  cutoffDay: number;
  paymentDay: number;
}

interface FinanceContextType {
  accounts: BankAccount[];
  creditCards: CreditCard[];
  transactions: Transaction[];
  categories: Category[];
  
  // Date analysis mode preference (Contable vs Registro)
  dateMode: DateFilterMode;
  setDateMode: (mode: DateFilterMode) => void;
  
  // CRUD accounts
  addAccount: (acc: Omit<BankAccount, 'id'>) => void;
  updateAccount: (id: string, acc: Partial<BankAccount>) => void;
  deleteAccount: (id: string) => void;
  
  // CRUD credit cards
  addCreditCard: (card: Omit<CreditCard, 'id'>) => void;
  updateCreditCard: (id: string, card: Partial<CreditCard>) => void;
  deleteCreditCard: (id: string) => void;
  
  // CRUD transactions
  addTransaction: (tx: Omit<Transaction, 'id' | 'createdAt'>) => void;
  updateTransaction: (id: string, tx: Partial<Transaction>) => void;
  deleteTransaction: (id: string) => void;
  toggleTransactionStatus: (id: string) => void;
  
  // Categories
  addCategory: (cat: Omit<Category, 'id'>) => void;
  updateCategory: (id: string, cat: Partial<Category>) => void;
  deleteCategory: (id: string) => void;
  addSubcategory: (catId: string, subName: string) => void;
  updateSubcategory: (catId: string, oldName: string, newName: string) => void;
  deleteSubcategory: (catId: string, subName: string) => void;

  // Imputation Types (Tipos de Imputación)
  imputationTypes: ImputationConfig[];
  addImputationType: (item: Omit<ImputationConfig, 'id'>) => void;
  updateImputationType: (id: string, item: Partial<ImputationConfig>) => void;
  deleteImputationType: (id: string) => void;
  getImputationLabel: (id?: string) => string;

  // Favorites Toggles
  toggleAccountFavorite: (accountId: string) => void;
  toggleCreditCardFavorite: (cardId: string) => void;
  toggleImputationFavorite: (imputationId: string) => void;
  toggleCategoryFavorite: (categoryId: string) => void;
  toggleSubcategoryFavorite: (categoryId: string, subcategoryName: string) => void;

  // Calculators
  getMonthlyCheckingBalances: (yearMonth?: string, modeOverride?: DateFilterMode) => MonthlyCheckingBalance[];
  getCreditCardUsageSummaries: (dateModeOverride?: DateFilterMode) => CreditCardUsageSummary[];
  getAccountCurrentBalance: (accountId: string, mode?: DateFilterMode) => number;
  
  // Sincronización BigQuery
  isLoadingData: boolean;
  isSyncing: boolean;
  refreshFromBigQuery: (isManual?: boolean) => Promise<void>;
  loadTransactionReceipt: (txId: string, fechaContable?: string) => Promise<string | undefined>;

  // Reset data or clear all
  clearAllData: () => void;
  resetToSampleData: () => void;
}

const FAV_STORAGE_KEYS = {
  ACCOUNTS: 'financontrol_fav_accounts',
  CARDS: 'financontrol_fav_cards',
  IMPUTATIONS: 'financontrol_fav_imputations',
  CATEGORIES: 'financontrol_fav_categories',
  SUBCATEGORIES: 'financontrol_fav_subcategories',
};

const getStoredFavIds = (key: string): string[] => {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
};

const setStoredFavIds = (key: string, ids: string[]) => {
  try {
    localStorage.setItem(key, JSON.stringify(ids));
  } catch {}
};

const safeSetItem = (key: string, value: string) => {
  try {
    localStorage.setItem(key, value);
  } catch (err) {
    console.warn(`No se pudo guardar ${key} en localStorage (cuota excedida):`, err);
    try {
      localStorage.removeItem('financontrol_transactions');
      if (key !== 'financontrol_transactions') {
        localStorage.setItem(key, value);
      }
    } catch {}
  }
};

const stripTransactionsForStorage = (txs: Transaction[]): Transaction[] =>
  txs.map((tx: any) => {
    const { comprobanteUrl, comprobante_url, ...rest } = tx;
    const rawUrl = comprobanteUrl || comprobante_url;
    // Evitar guardar comprobantes Base64 pesados en localStorage, pero conservar el marcador lazy
    // para que el botón "Comprobante" se muestre instantáneamente desde la caché local
    if (rawUrl) {
      if (String(rawUrl).startsWith('data:')) {
        return { ...rest, comprobanteUrl: LAZY_RECEIPT_MARKER };
      }
      if (String(rawUrl).length < 500) {
        return { ...rest, comprobanteUrl: rawUrl };
      }
    }
    return rest;
  });

const FinanceContext = createContext<FinanceContextType | undefined>(undefined);

export const FinanceProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { showSuccess, showError } = useToast();
  const [accounts, setAccounts] = useState<BankAccount[]>(() => {
    const saved = localStorage.getItem('financontrol_accounts');
    const favIds = getStoredFavIds(FAV_STORAGE_KEYS.ACCOUNTS);
    if (saved) {
      try {
        const parsed: BankAccount[] = JSON.parse(saved);
        const cleaned = parsed
          .filter(a => a.id !== 'acc-santander-cte' && a.id !== 'acc-chile-cte' && a.id !== 'acc-bci-vista')
          .map(a => ({ ...a, isFavorite: Boolean(a.isFavorite || favIds.includes(a.id)) }));
        return cleaned;
      } catch {
        return [];
      }
    }
    return [];
  });

  const [creditCards, setCreditCards] = useState<CreditCard[]>(() => {
    const saved = localStorage.getItem('financontrol_credit_cards');
    const favIds = getStoredFavIds(FAV_STORAGE_KEYS.CARDS);
    if (saved) {
      try {
        const parsed: CreditCard[] = JSON.parse(saved);
        const cleaned = parsed
          .filter(c => c.id !== 'cc-santander-visa' && c.id !== 'cc-bci-mastercard')
          .map(c => ({ ...c, isFavorite: Boolean(c.isFavorite || favIds.includes(c.id)) }));
        return cleaned;
      } catch {
        return [];
      }
    }
    return [];
  });

  const [transactions, setTransactions] = useState<Transaction[]>(() => {
    const saved = localStorage.getItem('financontrol_transactions');
    if (saved) {
      try {
        const parsed: Transaction[] = JSON.parse(saved);
        const seen = new Set<string>();
        const cleaned: Transaction[] = [];
        for (const t of parsed) {
          if (t && t.id && (!t.id.startsWith('tx-') || t.id.length > 15)) {
            if (!seen.has(t.id)) {
              seen.add(t.id);
              cleaned.push(t);
            }
          }
        }
        return cleaned;
      } catch {
        return [];
      }
    }
    return [];
  });

  const [categories, setCategories] = useState<Category[]>(() => {
    const saved = localStorage.getItem('financontrol_categories');
    const favIds = getStoredFavIds(FAV_STORAGE_KEYS.CATEGORIES);
    let favSubs: Record<string, string[]> = {};
    try {
      favSubs = JSON.parse(localStorage.getItem(FAV_STORAGE_KEYS.SUBCATEGORIES) || '{}');
    } catch {}
    if (saved) {
      try {
        const parsed: Category[] = JSON.parse(saved);
        return parsed.map(c => ({
          ...c,
          isFavorite: Boolean(c.isFavorite || favIds.includes(c.id)),
          favoriteSubcategories: (c.favoriteSubcategories && c.favoriteSubcategories.length > 0)
            ? c.favoriteSubcategories
            : (favSubs[c.id] || []),
        }));
      } catch {
        return [];
      }
    }
    return [];
  });

  const [imputationTypes, setImputationTypes] = useState<ImputationConfig[]>(() => {
    const saved = localStorage.getItem('financontrol_imputation_types');
    const favIds = getStoredFavIds(FAV_STORAGE_KEYS.IMPUTATIONS);
    if (saved) {
      try {
        const parsed: ImputationConfig[] = JSON.parse(saved);
        return parsed.map(i => ({
          ...i,
          isFavorite: Boolean(i.isFavorite || favIds.includes(i.id)),
        }));
      } catch {
        return DEFAULT_IMPUTATION_TYPES;
      }
    }
    return DEFAULT_IMPUTATION_TYPES;
  });

  const [dateMode, setDateMode] = useState<DateFilterMode>(() => {
    const saved = localStorage.getItem('financontrol_datemode');
    return (saved === 'registro' || saved === 'contable') ? saved : 'contable';
  });

  // Estado de sincronización BigQuery
  const [isLoadingData, setIsLoadingData] = useState<boolean>(true);
  const [isSyncing, setIsSyncing] = useState<boolean>(false);

  // Evitar re-serializar a localStorage en el primer render cuando el estado acaba de leerse de localStorage
  const isMountedRef = useRef(false);

  // Sync to localStorage como respaldo/caché liviano
  useEffect(() => {
    if (!isMountedRef.current) return;
    safeSetItem('financontrol_accounts', JSON.stringify(accounts));
  }, [accounts]);

  useEffect(() => {
    if (!isMountedRef.current) return;
    safeSetItem('financontrol_credit_cards', JSON.stringify(creditCards));
  }, [creditCards]);

  useEffect(() => {
    if (!isMountedRef.current) return;
    safeSetItem('financontrol_transactions', JSON.stringify(stripTransactionsForStorage(transactions)));
  }, [transactions]);

  useEffect(() => {
    if (!isMountedRef.current) return;
    safeSetItem('financontrol_categories', JSON.stringify(categories));
  }, [categories]);

  useEffect(() => {
    if (!isMountedRef.current) return;
    safeSetItem('financontrol_imputation_types', JSON.stringify(imputationTypes));
  }, [imputationTypes]);

  useEffect(() => {
    if (!isMountedRef.current) return;
    safeSetItem('financontrol_datemode', dateMode);
  }, [dateMode]);

  useEffect(() => {
    isMountedRef.current = true;
  }, []);

  // Carga bajo demanda del comprobante Base64 completo de una transacción específica
  const loadTransactionReceipt = useCallback(async (txId: string, fechaContable?: string): Promise<string | undefined> => {
    if (!txId) return undefined;
    try {
      const res = await api.transactions.getById(txId, fechaContable);
      const fullUrl = res?.data?.comprobanteUrl || res?.data?.comprobante_url;
      if (fullUrl && fullUrl !== LAZY_RECEIPT_MARKER) {
        setTransactions(prev =>
          prev.map(t => (t.id === txId ? { ...t, comprobanteUrl: fullUrl } : t))
        );
        return fullUrl;
      }
      return undefined;
    } catch (err) {
      console.warn('Error al cargar comprobante bajo demanda:', err);
      return undefined;
    }
  }, []);

  // Carga inicial y refresco desde BigQuery
  const refreshFromBigQuery = async (isManual = false) => {
    try {
      setIsSyncing(true);
      const [accRes, cardRes, txRes, catRes, impRes] = await Promise.allSettled([
        api.accounts.getAll(),
        api.cards.getAll(),
        api.transactions.getAll({ limit: 500 }),
        api.categories.getAll(),
        api.imputations.getAll(),
      ]);

      if (accRes.status === 'fulfilled' && accRes.value.success && accRes.value.data) {
        const favIds = getStoredFavIds(FAV_STORAGE_KEYS.ACCOUNTS);
        const merged = accRes.value.data.map((a: any) => ({
          ...a,
          isFavorite: Boolean(a.isFavorite || a.es_favorita || favIds.includes(a.id)),
        }));
        const allFavIds = [...new Set([...favIds, ...merged.filter((a: any) => a.isFavorite).map((a: any) => a.id)])];
        setStoredFavIds(FAV_STORAGE_KEYS.ACCOUNTS, allFavIds);
        setAccounts(merged);
      }
      if (cardRes.status === 'fulfilled' && cardRes.value.success && cardRes.value.data) {
        const favIds = getStoredFavIds(FAV_STORAGE_KEYS.CARDS);
        const merged = cardRes.value.data.map((c: any) => ({
          ...c,
          isFavorite: Boolean(c.isFavorite || c.es_favorita || favIds.includes(c.id)),
        }));
        const allFavIds = [...new Set([...favIds, ...merged.filter((c: any) => c.isFavorite).map((c: any) => c.id)])];
        setStoredFavIds(FAV_STORAGE_KEYS.CARDS, allFavIds);
        setCreditCards(merged);
      }
      if (txRes.status === 'fulfilled' && txRes.value.success && Array.isArray(txRes.value.data)) {
        const seen = new Set<string>();
        const uniqueTx: Transaction[] = [];
        for (const t of txRes.value.data) {
          if (t && t.id) {
            if (!seen.has(t.id)) {
              seen.add(t.id);
              uniqueTx.push(t);
            }
          } else if (t) {
            uniqueTx.push(t);
          }
        }
        setTransactions(uniqueTx);
      }
      if (catRes.status === 'fulfilled' && catRes.value.success && Array.isArray(catRes.value.data)) {
        const favIds = getStoredFavIds(FAV_STORAGE_KEYS.CATEGORIES);
        let favSubs: Record<string, string[]> = {};
        try {
          favSubs = JSON.parse(localStorage.getItem(FAV_STORAGE_KEYS.SUBCATEGORIES) || '{}');
        } catch {}
        const merged = catRes.value.data.map((c: any) => ({
          ...c,
          isFavorite: Boolean(c.isFavorite || c.es_favorita || favIds.includes(c.id)),
          favoriteSubcategories: (c.favoriteSubcategories && c.favoriteSubcategories.length > 0)
            ? c.favoriteSubcategories
            : (favSubs[c.id] || []),
        }));
        const allFavIds = [...new Set([...favIds, ...merged.filter((c: any) => c.isFavorite).map((c: any) => c.id)])];
        setStoredFavIds(FAV_STORAGE_KEYS.CATEGORIES, allFavIds);
        setCategories(merged);
      }
      if (impRes.status === 'fulfilled' && impRes.value.success && Array.isArray(impRes.value.data)) {
        const favIds = getStoredFavIds(FAV_STORAGE_KEYS.IMPUTATIONS);
        const merged = impRes.value.data.map((i: any) => ({
          ...i,
          isFavorite: Boolean(i.isFavorite || i.es_favorita || favIds.includes(i.id)),
        }));
        const allFavIds = [...new Set([...favIds, ...merged.filter((i: any) => i.isFavorite).map((i: any) => i.id)])];
        setStoredFavIds(FAV_STORAGE_KEYS.IMPUTATIONS, allFavIds);
        setImputationTypes(merged);
      }

      if (isManual) {
        showSuccess('Datos sincronizados correctamente con Google BigQuery.', 'Sincronización exitosa');
      }
    } catch (err: any) {
      console.warn('Error al cargar datos desde BigQuery:', err);
      if (isManual) {
        showError(err?.message || 'Error al sincronizar datos con BigQuery.', 'Error de sincronización');
      }
    } finally {
      setIsLoadingData(false);
      setIsSyncing(false);
    }
  };

  useEffect(() => {
    refreshFromBigQuery();
  }, []);

  // Account operations
  const addAccount = async (acc: Omit<BankAccount, 'id'>) => {
    const tempId = `acc-${Date.now()}`;
    const newAcc: BankAccount = { ...acc, id: tempId };
    setAccounts(prev => [...prev, newAcc]);
    try {
      setIsSyncing(true);
      const res = await api.accounts.create(newAcc);
      if (res.data?.id && res.data.id !== tempId) {
        setAccounts(prev => prev.map(a => a.id === tempId ? { ...a, id: res.data.id } : a));
      }
      showSuccess(`Cuenta "${acc.accountName}" guardada exitosamente.`, 'Guardado exitoso');
    } catch (err: any) {
      console.error('Error al persistir cuenta en BigQuery:', err);
      showError(err?.message || 'Error al persistir la cuenta bancaria en BigQuery.', 'Error al guardar');
    } finally {
      setIsSyncing(false);
    }
  };

  const updateAccount = async (id: string, updated: Partial<BankAccount>) => {
    setAccounts(prev => prev.map(a => (a.id === id ? { ...a, ...updated } : a)));
    try {
      setIsSyncing(true);
      await api.accounts.update(id, updated);
      showSuccess('Cuenta bancaria actualizada exitosamente.', 'Guardado exitoso');
    } catch (err: any) {
      console.error('Error al actualizar cuenta en BigQuery:', err);
      showError(err?.message || 'Error al actualizar la cuenta en BigQuery.', 'Error al guardar');
    } finally {
      setIsSyncing(false);
    }
  };

  const deleteAccount = async (id: string) => {
    setAccounts(prev => prev.filter(a => a.id !== id));
    try {
      setIsSyncing(true);
      await api.accounts.delete(id);
      showSuccess('Cuenta bancaria eliminada exitosamente.', 'Operación exitosa');
    } catch (err: any) {
      console.error('Error al eliminar cuenta en BigQuery:', err);
      showError(err?.message || 'Error al eliminar la cuenta en BigQuery.', 'Error de persistencia');
    } finally {
      setIsSyncing(false);
    }
  };

  // Credit Card operations
  const addCreditCard = async (card: Omit<CreditCard, 'id'>) => {
    const tempId = `cc-${Date.now()}`;
    const newCard: CreditCard = { ...card, id: tempId };
    setCreditCards(prev => [...prev, newCard]);
    try {
      setIsSyncing(true);
      const res = await api.cards.create(newCard);
      if (res.data?.id && res.data.id !== tempId) {
        setCreditCards(prev => prev.map(c => c.id === tempId ? { ...c, id: res.data.id } : c));
      }
      showSuccess(`Tarjeta "${card.cardName}" guardada exitosamente.`, 'Guardado exitoso');
    } catch (err: any) {
      console.error('Error al guardar tarjeta en BigQuery:', err);
      showError(err?.message || 'Error al persistir la tarjeta en BigQuery.', 'Error al guardar');
    } finally {
      setIsSyncing(false);
    }
  };

  const updateCreditCard = async (id: string, updated: Partial<CreditCard>) => {
    setCreditCards(prev => prev.map(c => (c.id === id ? { ...c, ...updated } : c)));
    try {
      setIsSyncing(true);
      await api.cards.update(id, updated);
      showSuccess('Tarjeta de crédito actualizada exitosamente.', 'Guardado exitoso');
    } catch (err: any) {
      console.error('Error al actualizar tarjeta en BigQuery:', err);
      showError(err?.message || 'Error al actualizar la tarjeta en BigQuery.', 'Error al guardar');
    } finally {
      setIsSyncing(false);
    }
  };

  const deleteCreditCard = async (id: string) => {
    setCreditCards(prev => prev.filter(c => c.id !== id));
    try {
      setIsSyncing(true);
      await api.cards.delete(id);
      showSuccess('Tarjeta de crédito eliminada exitosamente.', 'Operación exitosa');
    } catch (err: any) {
      console.error('Error al eliminar tarjeta en BigQuery:', err);
      showError(err?.message || 'Error al eliminar la tarjeta en BigQuery.', 'Error de persistencia');
    } finally {
      setIsSyncing(false);
    }
  };

  // Transaction operations
  const addTransaction = async (tx: Omit<Transaction, 'id' | 'createdAt'>) => {
    const tempId = `tx-${Date.now()}-${Math.floor(Math.random() * 1000)}`;
    const newTx: Transaction = {
      ...tx,
      id: tempId,
      createdAt: new Date().toISOString(),
    };
    setTransactions(prev => [newTx, ...prev]);
    try {
      setIsSyncing(true);
      const res = await api.transactions.create(newTx);
      if (res.data?.id && res.data.id !== tempId) {
        setTransactions(prev => prev.map(t => t.id === tempId ? { ...t, id: res.data.id } : t));
      }
      showSuccess('Transacción registrada y guardada exitosamente.', 'Guardado exitoso');
    } catch (err: any) {
      console.error('Error al persistir transacción en BigQuery:', err);
      showError(err?.message || 'Error al persistir la transacción en BigQuery.', 'Error al guardar');
    } finally {
      setIsSyncing(false);
    }
  };

  const updateTransaction = async (id: string, updated: Partial<Transaction>) => {
    setTransactions(prev => prev.map(t => (t.id === id ? { ...t, ...updated } : t)));
    try {
      setIsSyncing(true);
      await api.transactions.update(id, updated);
      showSuccess('Transacción actualizada exitosamente.', 'Guardado exitoso');
    } catch (err: any) {
      console.error('Error al actualizar transacción en BigQuery:', err);
      showError(err?.message || 'Error al actualizar la transacción en BigQuery.', 'Error al guardar');
    } finally {
      setIsSyncing(false);
    }
  };

  const deleteTransaction = async (id: string) => {
    const tx = transactions.find(t => t.id === id);
    setTransactions(prev => prev.filter(t => t.id !== id));
    try {
      setIsSyncing(true);
      await api.transactions.delete(id, tx?.fechaContable);
      showSuccess('Transacción eliminada exitosamente.', 'Operación exitosa');
    } catch (err: any) {
      console.error('Error al eliminar transacción en BigQuery:', err);
      showError(err?.message || 'Error al eliminar la transacción en BigQuery.', 'Error de persistencia');
    } finally {
      setIsSyncing(false);
    }
  };

  const toggleTransactionStatus = async (id: string) => {
    const tx = transactions.find(t => t.id === id);
    if (!tx) return;
    const newStatus = tx.estado === 'vigente' ? 'borrador' : 'vigente';
    setTransactions(prev =>
      prev.map(t =>
        t.id === id
          ? { ...t, estado: newStatus }
          : t
      )
    );
    try {
      setIsSyncing(true);
      await api.transactions.update(id, { estado: newStatus });
      showSuccess(`Estado cambiado a "${newStatus === 'vigente' ? 'Vigente' : 'Borrador'}" exitosamente.`, 'Guardado exitoso');
    } catch (err: any) {
      console.error('Error al actualizar estado en BigQuery:', err);
      showError(err?.message || 'Error al actualizar estado en BigQuery.', 'Error de persistencia');
    } finally {
      setIsSyncing(false);
    }
  };

  // Categories
  const addCategory = async (cat: Omit<Category, 'id'>) => {
    const tempId = `cat-${Date.now()}`;
    const newCat: Category = { ...cat, id: tempId };
    setCategories(prev => [...prev, newCat]);
    try {
      setIsSyncing(true);
      const res = await api.categories.create(newCat);
      if (res?.data?.id && res.data.id !== tempId) {
        setCategories(prev => prev.map(c => (c.id === tempId ? { ...c, id: res.data.id } : c)));
      }
      showSuccess(`Categoría "${cat.name}" guardada exitosamente.`, 'Guardado exitoso');
    } catch (err: any) {
      console.error('Error al guardar categoría en BigQuery:', err);
      showError(err?.message || 'Error al persistir categoría en BigQuery.', 'Error al guardar');
    } finally {
      setIsSyncing(false);
    }
  };

  const updateCategory = async (id: string, updated: Partial<Category>) => {
    setCategories(prev => prev.map(c => (c.id === id ? { ...c, ...updated } : c)));
    try {
      setIsSyncing(true);
      await api.categories.update(id, updated);
      showSuccess('Categoría actualizada exitosamente.', 'Guardado exitoso');
    } catch (err: any) {
      console.error('Error al actualizar categoría en BigQuery:', err);
      showError(err?.message || 'Error al actualizar categoría en BigQuery.', 'Error al guardar');
    } finally {
      setIsSyncing(false);
    }
  };

  const deleteCategory = async (id: string) => {
    setCategories(prev => prev.filter(c => c.id !== id));
    try {
      setIsSyncing(true);
      await api.categories.delete(id);
      showSuccess('Categoría eliminada exitosamente.', 'Operación exitosa');
    } catch (err: any) {
      console.error('Error al eliminar categoría en BigQuery:', err);
      showError(err?.message || 'Error al eliminar categoría en BigQuery.', 'Error de persistencia');
    } finally {
      setIsSyncing(false);
    }
  };

  const addSubcategory = async (catId: string, subName: string) => {
    const cat = categories.find(c => c.id === catId);
    if (!cat) return;
    const updatedSubs = cat.subcategories.includes(subName) ? cat.subcategories : [...cat.subcategories, subName];
    setCategories(prev =>
      prev.map(c =>
        c.id === catId
          ? { ...c, subcategories: updatedSubs }
          : c
      )
    );
    try {
      setIsSyncing(true);
      await api.categories.update(catId, { subcategories: updatedSubs });
      showSuccess(`Subcategoría "${subName}" agregada exitosamente.`, 'Guardado exitoso');
    } catch (err: any) {
      console.error('Error al agregar subcategoría en BigQuery:', err);
      showError(err?.message || 'Error al agregar subcategoría en BigQuery.', 'Error al guardar');
    } finally {
      setIsSyncing(false);
    }
  };

  const updateSubcategory = async (catId: string, oldName: string, newName: string) => {
    const cat = categories.find(c => c.id === catId);
    if (!cat) return;
    const updatedSubs = cat.subcategories.map(s => (s === oldName ? newName : s));
    setCategories(prev =>
      prev.map(c => {
        if (c.id !== catId) return c;
        return {
          ...c,
          subcategories: updatedSubs,
        };
      })
    );
    try {
      setIsSyncing(true);
      await api.categories.update(catId, { subcategories: updatedSubs });
      showSuccess(`Subcategoría "${newName}" actualizada exitosamente.`, 'Guardado exitoso');
    } catch (err: any) {
      console.error('Error al actualizar subcategoría en BigQuery:', err);
      showError(err?.message || 'Error al actualizar subcategoría en BigQuery.', 'Error al guardar');
    } finally {
      setIsSyncing(false);
    }
  };

  const deleteSubcategory = async (catId: string, subName: string) => {
    const cat = categories.find(c => c.id === catId);
    if (!cat) return;
    const updatedSubs = cat.subcategories.filter(s => s !== subName);
    setCategories(prev =>
      prev.map(c => {
        if (c.id !== catId) return c;
        return {
          ...c,
          subcategories: updatedSubs,
        };
      })
    );
    try {
      setIsSyncing(true);
      await api.categories.update(catId, { subcategories: updatedSubs });
      showSuccess('Subcategoría eliminada exitosamente.', 'Operación exitosa');
    } catch (err: any) {
      console.error('Error al eliminar subcategoría en BigQuery:', err);
      showError(err?.message || 'Error al eliminar subcategoría en BigQuery.', 'Error de persistencia');
    } finally {
      setIsSyncing(false);
    }
  };

  // Imputation Type operations (Tipos de Imputación)
  const addImputationType = async (item: Omit<ImputationConfig, 'id'>) => {
    const tempId = `imp-${Date.now()}`;
    const newItem: ImputationConfig = { ...item, id: tempId };
    setImputationTypes(prev => [...prev, newItem]);
    try {
      setIsSyncing(true);
      const res = await api.imputations.create(newItem);
      if (res?.data?.id && res.data.id !== tempId) {
        setImputationTypes(prev => prev.map(i => (i.id === tempId ? { ...i, id: res.data.id } : i)));
      }
      showSuccess(`Tipo de imputación "${newItem.name}" guardado exitosamente.`, 'Guardado exitoso');
    } catch (err: any) {
      console.error('Error al guardar imputación en BigQuery:', err);
      showError(err?.message || 'Error al persistir tipo de imputación en BigQuery.', 'Error al guardar');
    } finally {
      setIsSyncing(false);
    }
  };

  const updateImputationType = async (id: string, updated: Partial<ImputationConfig>) => {
    setImputationTypes(prev => prev.map(i => (i.id === id ? { ...i, ...updated } : i)));
    try {
      setIsSyncing(true);
      await api.imputations.update(id, updated);
      showSuccess('Tipo de imputación actualizado exitosamente.', 'Guardado exitoso');
    } catch (err: any) {
      console.error('Error al actualizar imputación en BigQuery:', err);
      showError(err?.message || 'Error al actualizar tipo de imputación en BigQuery.', 'Error al guardar');
    } finally {
      setIsSyncing(false);
    }
  };

  const deleteImputationType = async (id: string) => {
    setImputationTypes(prev => prev.filter(i => i.id !== id));
    try {
      setIsSyncing(true);
      await api.imputations.delete(id);
      showSuccess('Tipo de imputación eliminado exitosamente.', 'Operación exitosa');
    } catch (err: any) {
      console.error('Error al eliminar imputación en BigQuery:', err);
      showError(err?.message || 'Error al eliminar tipo de imputación en BigQuery.', 'Error de persistencia');
    } finally {
      setIsSyncing(false);
    }
  };

  const getImputationLabel = (id?: string): string => {
    if (!id) return '';
    const item = imputationTypes.find(i => i.id === id);
    if (item) return item.name;
    const legacyMap: Record<string, string> = {
      tarjeta_debito: 'Tarjeta de Débito',
      transferencia: 'Transferencia Electrónica',
      cargo_cuenta_corriente: 'Cargo Automático Cta. Cte.',
      pago_servicios: 'Pago de Servicios / Cuentas',
      deposito_efectivo: 'Depósito en Efectivo',
      deposito_cheque: 'Depósito con Cheque',
      transferencia_recibida: 'Transferencia Recibida',
      abono_sueldo: 'Abono Remuneración / Sueldo',
      reembolso: 'Reembolso / Devolución',
      intereses_inversion: 'Rentas / Intereses',
      otro_ingreso: 'Otro Abono Bancario',
      transferencia_emitida: 'Transferencia Emitida',
      giro_cajero: 'Giro en Cajero',
      comision_banco: 'Comisión Mantención',
      cheque_cobrado: 'Cheque Cobrado',
      otro_egreso: 'Otro Cargo / Gasto Débito',
      otro: 'Otro',
    };
    return legacyMap[id] || id;
  };

  // Favorites toggles
  const toggleAccountFavorite = (id: string) => {
    const acc = accounts.find(a => a.id === id);
    if (!acc) return;
    const newFav = !acc.isFavorite;
    const currentFavIds = getStoredFavIds(FAV_STORAGE_KEYS.ACCOUNTS);
    const updatedFavIds = newFav ? [...new Set([...currentFavIds, id])] : currentFavIds.filter(x => x !== id);
    setStoredFavIds(FAV_STORAGE_KEYS.ACCOUNTS, updatedFavIds);
    setAccounts(prev => prev.map(a => a.id === id ? { ...a, isFavorite: newFav } : a));
    api.accounts.update(id, { isFavorite: newFav }).catch(e => console.error('Error al guardar favorito de cuenta:', e));
  };

  const toggleCreditCardFavorite = (id: string) => {
    const card = creditCards.find(c => c.id === id);
    if (!card) return;
    const newFav = !card.isFavorite;
    const currentFavIds = getStoredFavIds(FAV_STORAGE_KEYS.CARDS);
    const updatedFavIds = newFav ? [...new Set([...currentFavIds, id])] : currentFavIds.filter(x => x !== id);
    setStoredFavIds(FAV_STORAGE_KEYS.CARDS, updatedFavIds);
    setCreditCards(prev => prev.map(c => c.id === id ? { ...c, isFavorite: newFav } : c));
    api.cards.update(id, { isFavorite: newFav }).catch(e => console.error('Error al guardar favorito de tarjeta:', e));
  };

  const toggleImputationFavorite = (id: string) => {
    const imp = imputationTypes.find(i => i.id === id);
    if (!imp) return;
    const newFav = !imp.isFavorite;
    const currentFavIds = getStoredFavIds(FAV_STORAGE_KEYS.IMPUTATIONS);
    const updatedFavIds = newFav ? [...new Set([...currentFavIds, id])] : currentFavIds.filter(x => x !== id);
    setStoredFavIds(FAV_STORAGE_KEYS.IMPUTATIONS, updatedFavIds);
    setImputationTypes(prev => prev.map(i => i.id === id ? { ...i, isFavorite: newFav } : i));
    api.imputations.update(id, { isFavorite: newFav }).catch(e => console.error('Error al guardar favorito de imputación:', e));
  };

  const toggleCategoryFavorite = (id: string) => {
    const cat = categories.find(c => c.id === id);
    if (!cat) return;
    const newFav = !cat.isFavorite;
    const currentFavIds = getStoredFavIds(FAV_STORAGE_KEYS.CATEGORIES);
    const updatedFavIds = newFav ? [...new Set([...currentFavIds, id])] : currentFavIds.filter(x => x !== id);
    setStoredFavIds(FAV_STORAGE_KEYS.CATEGORIES, updatedFavIds);
    setCategories(prev => prev.map(c => c.id === id ? { ...c, isFavorite: newFav } : c));
    api.categories.update(id, { isFavorite: newFav }).catch(e => console.error('Error al guardar favorito de categoría:', e));
  };

  const toggleSubcategoryFavorite = (catId: string, subName: string) => {
    const cat = categories.find(c => c.id === catId);
    if (!cat) return;
    const favs = cat.favoriteSubcategories || [];
    const isFav = favs.includes(subName);
    const updatedFavs = isFav ? favs.filter(s => s !== subName) : [...favs, subName];
    try {
      const favSubs: Record<string, string[]> = JSON.parse(localStorage.getItem(FAV_STORAGE_KEYS.SUBCATEGORIES) || '{}');
      favSubs[catId] = updatedFavs;
      localStorage.setItem(FAV_STORAGE_KEYS.SUBCATEGORIES, JSON.stringify(favSubs));
    } catch {}
    setCategories(prev => prev.map(c => c.id === catId ? { ...c, favoriteSubcategories: updatedFavs } : c));
    api.categories.update(catId, { favoriteSubcategories: updatedFavs }).catch(e => console.error('Error al guardar favorito de subcategoría:', e));
  };

  // Calculate current liquid balance of an account
  const getAccountCurrentBalance = (accountId: string, mode: DateFilterMode = dateMode): number => {
    const account = accounts.find(a => a.id === accountId);
    if (!account) return 0;

    let bal = account.initialBalance;

    transactions.forEach(tx => {
      // Only count 'vigente' transactions for current bank balance
      if (tx.estado !== 'vigente') return;

      if (tx.movementType === 'ingreso' && tx.accountId === accountId) {
        bal += tx.monto;
      } else if (tx.movementType === 'egreso' && tx.accountId === accountId) {
        bal -= tx.monto;
      } else if (tx.movementType === 'credito_pago' && tx.accountId === accountId) {
        bal -= tx.monto;
      } else if (tx.movementType === 'transferencia') {
        if (tx.accountId === accountId) {
          bal -= tx.monto;
        }
        if (tx.destinationAccountId === accountId) {
          bal += tx.monto;
        }
      }
    });

    return bal;
  };

  // Monthly checking accounts balance (respects selected dateMode or override)
  const getMonthlyCheckingBalances = (yearMonth?: string, modeOverride?: DateFilterMode): MonthlyCheckingBalance[] => {
    const targetYM = yearMonth || getTodayStr().slice(0, 7); // e.g. "2026-10"
    const activeMode = modeOverride || dateMode;

    // Only checking accounts (cuenta corriente)
    const checkingAccounts = accounts.filter(a => a.accountType === 'corriente');

    return checkingAccounts.map(account => {
      let monthIncomes = 0;
      let monthExpenses = 0;

      // Filter transactions matching account and matching target month BY SELECTED DATE MODE!
      transactions.forEach(tx => {
        if (tx.estado !== 'vigente') return;

        const txDate = activeMode === 'contable' 
          ? (tx.fechaContable || tx.fechaRegistro) 
          : (tx.fechaRegistro || tx.fechaContable);
          
        const txYM = txDate.slice(0, 7);
        if (txYM !== targetYM) return;

        if (tx.movementType === 'ingreso' && tx.accountId === account.id) {
          monthIncomes += tx.monto;
        } else if (tx.movementType === 'egreso' && tx.accountId === account.id) {
          monthExpenses += tx.monto;
        } else if (tx.movementType === 'credito_pago' && tx.accountId === account.id) {
          monthExpenses += tx.monto;
        } else if (tx.movementType === 'transferencia') {
          if (tx.accountId === account.id) {
            monthExpenses += tx.monto;
          }
          if (tx.destinationAccountId === account.id) {
            monthIncomes += tx.monto;
          }
        }
      });

      const monthlyNet = monthIncomes - monthExpenses;
      // Total actual balance on the account
      const calculatedBalance = getAccountCurrentBalance(account.id, activeMode);

      return {
        accountId: account.id,
        accountName: account.accountName,
        bankName: account.bankName,
        accountNumber: account.accountNumber,
        color: account.color,
        initialBalance: account.initialBalance,
        monthIncomes,
        monthExpenses,
        monthlyNet,
        calculatedBalance,
      };
    });
  };

  // Credit card usage summaries (Total limit, used amount, available amount)
  const getCreditCardUsageSummaries = (dateModeOverride?: DateFilterMode): CreditCardUsageSummary[] => {
    const activeMode = dateModeOverride || dateMode;

    return creditCards.map(card => {
      const cutoffDay = Number(card.cutoffDay) || 20;
      const totalLimit = Number(card.totalLimit) || 0;

      const cardTxs = transactions.filter(tx => tx.creditCardId === card.id && tx.estado === 'vigente');

      // Orden cronológico
      const sortedTxs = [...cardTxs].sort((a, b) => {
        const dateA = (activeMode === 'contable' ? a.fechaContable : a.fechaRegistro) || a.fechaRegistro || a.fechaContable || '';
        const dateB = (activeMode === 'contable' ? b.fechaContable : b.fechaRegistro) || b.fechaRegistro || b.fechaContable || '';
        const c = dateA.localeCompare(dateB);
        if (c !== 0) return c;
        return (a.horaRegistro || '').localeCompare(b.horaRegistro || '');
      });

      // Agrupar movimientos por su ciclo de facturación (identificado por su fecha de corte currCutoffStr)
      // para que al cruzar un día de corte (ej. día 27), el pago de la facturación anterior no se reste
      // retroactivamente de las compras del ciclo que acaba de cerrar.
      const cyclesMap = new Map<string, Transaction[]>();
      for (const tx of sortedTxs) {
        const txDate = (activeMode === 'contable' ? tx.fechaContable : tx.fechaRegistro) || tx.fechaRegistro || tx.fechaContable || '';
        if (!txDate) continue;
        const { currCutoffStr } = getCycleCutoffDates(txDate, cutoffDay);
        const list = cyclesMap.get(currCutoffStr) || [];
        list.push(tx);
        cyclesMap.set(currCutoffStr, list);
      }

      const sortedCycleKeys = Array.from(cyclesMap.keys()).sort();
      let billedDebt = 0;
      let hadPriorPurchases = false;

      for (const cycleKey of sortedCycleKeys) {
        const cycleTxs = cyclesMap.get(cycleKey) || [];
        let cyclePurchases = 0;
        let statementPayment = 0;
        let hasStatementPayment = false;
        let intraCyclePayments = 0;

        for (const tx of cycleTxs) {
          const monto = Number(tx.monto) || 0;
          if (tx.movementType === 'credito_compra') {
            cyclePurchases += monto;
          } else if (tx.movementType === 'credito_pago') {
            // El primer pago dentro del ciclo salda la deuda facturada al cierre del ciclo anterior
            if (!hasStatementPayment) {
              statementPayment += monto;
              hasStatementPayment = true;
            } else {
              // Pagos adicionales en el mismo ciclo son abonos/prepagos directos al ciclo en curso
              intraCyclePayments += monto;
            }
          }
        }

        const remainingPrevDebt = Math.max(0, billedDebt - statementPayment);
        let excessPaymentToCurrent = 0;
        if (hadPriorPurchases && statementPayment > billedDebt) {
          excessPaymentToCurrent = statementPayment - billedDebt;
        }

        const currentCycleDebt = Math.max(0, cyclePurchases - intraCyclePayments - excessPaymentToCurrent);
        billedDebt = remainingPrevDebt + currentCycleDebt;
        if (cyclePurchases > 0) {
          hadPriorPurchases = true;
        }
      }

      const usedAmount = billedDebt;
      const availableAmount = Math.max(0, totalLimit - usedAmount);
      const usagePercentage = totalLimit > 0 
        ? Math.min(100, Math.round((usedAmount / totalLimit) * 100)) 
        : 0;

      return {
        cardId: card.id,
        cardName: card.cardName,
        bankName: card.bankName,
        cardType: card.cardType,
        lastFourDigits: card.lastFourDigits,
        color: card.color,
        totalLimit,
        usedAmount,
        availableAmount,
        usagePercentage,
        cutoffDay: card.cutoffDay,
        paymentDay: card.paymentDay,
      };
    });
  };

  const clearAllData = () => {
    setAccounts([]);
    setCreditCards([]);
    setTransactions([]);
    setCategories([]);
    setImputationTypes(DEFAULT_IMPUTATION_TYPES);
    setDateMode('contable');
    localStorage.removeItem('financontrol_accounts');
    localStorage.removeItem('financontrol_credit_cards');
    localStorage.removeItem('financontrol_transactions');
    localStorage.removeItem('financontrol_categories');
    localStorage.removeItem('financontrol_imputation_types');
    localStorage.removeItem('financontrol_datemode');
  };

  const resetToSampleData = () => {
    clearAllData();
  };

  return (
    <FinanceContext.Provider
      value={{
        accounts,
        creditCards,
        transactions,
        categories,
        dateMode,
        setDateMode,
        isLoadingData,
        isSyncing,
        refreshFromBigQuery,
        loadTransactionReceipt,
        addAccount,
        updateAccount,
        deleteAccount,
        addCreditCard,
        updateCreditCard,
        deleteCreditCard,
        addTransaction,
        updateTransaction,
        deleteTransaction,
        toggleTransactionStatus,
        addCategory,
        updateCategory,
        deleteCategory,
        addSubcategory,
        updateSubcategory,
        deleteSubcategory,
        imputationTypes,
        addImputationType,
        updateImputationType,
        deleteImputationType,
        getImputationLabel,
        toggleAccountFavorite,
        toggleCreditCardFavorite,
        toggleImputationFavorite,
        toggleCategoryFavorite,
        toggleSubcategoryFavorite,
        getMonthlyCheckingBalances,
        getCreditCardUsageSummaries,
        getAccountCurrentBalance,
        clearAllData,
        resetToSampleData,
      }}
    >
      {children}
    </FinanceContext.Provider>
  );
};

export const useFinance = () => {
  const context = useContext(FinanceContext);
  if (!context) throw new Error('useFinance must be used within a FinanceProvider');
  return context;
};

// Currency format helper
export const formatCurrency = (val: number, currency: string = 'CLP'): string => {
  return new Intl.NumberFormat('es-CL', {
    style: 'currency',
    currency: currency,
    maximumFractionDigits: 0,
  }).format(val);
};

export const formatThousands = (val: number | string | undefined | null): string => {
  if (val === undefined || val === null || val === '') return '';
  let cleanStr = String(val).replace(/\D/g, '');
  if (!cleanStr) return '';
  cleanStr = cleanStr.replace(/^0+(?=\d)/, '');
  return cleanStr.replace(/\B(?=(\d{3})+(?!\d))/g, '.');
};

export const parseThousands = (formatted: string): number => {
  if (!formatted) return 0;
  const digits = String(formatted).replace(/\D/g, '');
  return digits ? parseInt(digits, 10) : 0;
};

export const formatDateSpanish = (dateStr?: string | null): string => {
  if (!dateStr) return '';
  const clean = dateStr.trim().split('T')[0];
  const parts = clean.split('-');
  if (parts.length === 3) {
    const [year, month, day] = parts;
    return `${day.padStart(2, '0')}-${month.padStart(2, '0')}-${year}`;
  }
  return dateStr;
};

export const formatDateDDMMYYYY = formatDateSpanish;

export const formatDateTimeSpanish = (dateStr?: string | null, timeStr?: string | null): string => {
  if (!dateStr) return '';
  const formattedDate = formatDateSpanish(dateStr);
  return timeStr ? `${formattedDate} ${timeStr.slice(0, 5)}` : formattedDate;
};
