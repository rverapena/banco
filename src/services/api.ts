import { BankAccount, Category, CreditCard, ImputationConfig, SubcategoryBudget, Transaction } from '../types/finance';
import { InvestmentRecord, InvestmentSummary } from '../types/investments';
import { FuelRecord, FuelSummary } from '../types/fuel';

const BASE_URL = import.meta.env.VITE_API_URL || '/api';

function getAuthHeader(): Record<string, string> {
  const token = typeof window !== 'undefined' ? localStorage.getItem('gafinan_token') : null;
  return token ? { Authorization: `Bearer ${token}` } : {};
}

async function fetchJson<T>(endpoint: string, options?: RequestInit): Promise<T> {
  const res = await fetch(`${BASE_URL}${endpoint}`, {
    headers: {
      'Content-Type': 'application/json',
      ...getAuthHeader(),
      ...options?.headers,
    },
    ...options,
  });

  const data = await res.json();
  if (!res.ok || data.success === false) {
    throw new Error(data.error || `HTTP ${res.status}: Error al procesar solicitud`);
  }
  return data;
}

export const api = {
  // Health
  health: () => fetchJson<{ status: string; project: string; dataset: string; timestamp: string }>('/health'),

  // Auth (Credenciales de acceso local)
  auth: {
    login: (email: string, password: string) =>
      fetchJson<{ success: boolean; token: string; user: { email: string; name: string } }>('/auth/login', {
        method: 'POST',
        body: JSON.stringify({ email, password }),
      }),
    verify: (token?: string) =>
      fetchJson<{ success: boolean; user: { email: string; name: string } }>('/auth/verify', {
        headers: token ? { Authorization: `Bearer ${token}` } : getAuthHeader(),
      }),
    logout: () =>
      fetchJson<{ success: boolean; message: string }>('/auth/logout', {
        method: 'POST',
      }),
  },

  // Accounts (dim_bancos_cuentas)
  accounts: {
    getAll: () => fetchJson<{ success: boolean; count: number; data: any[] }>('/accounts'),
    getById: (id: string) => fetchJson<{ success: boolean; data: any }>(`/accounts/${id}`),
    create: (account: Partial<BankAccount>) =>
      fetchJson<{ success: boolean; data: any }>('/accounts', {
        method: 'POST',
        body: JSON.stringify(account),
      }),
    update: (id: string, account: Partial<BankAccount>) =>
      fetchJson<{ success: boolean; data: any }>(`/accounts/${id}`, {
        method: 'PUT',
        body: JSON.stringify(account),
      }),
    delete: (id: string, hard = false) =>
      fetchJson<{ success: boolean; message: string }>(`/accounts/${id}?hard=${hard}`, {
        method: 'DELETE',
      }),
  },

  // Credit Cards (dim_tarjetas_credito)
  cards: {
    getAll: () => fetchJson<{ success: boolean; count: number; data: any[] }>('/cards'),
    getById: (id: string) => fetchJson<{ success: boolean; data: any }>(`/cards/${id}`),
    create: (card: Partial<CreditCard>) =>
      fetchJson<{ success: boolean; data: any }>('/cards', {
        method: 'POST',
        body: JSON.stringify(card),
      }),
    update: (id: string, card: Partial<CreditCard>) =>
      fetchJson<{ success: boolean; data: any }>(`/cards/${id}`, {
        method: 'PUT',
        body: JSON.stringify(card),
      }),
    delete: (id: string, hard = false) =>
      fetchJson<{ success: boolean; message: string }>(`/cards/${id}?hard=${hard}`, {
        method: 'DELETE',
      }),
  },

  // Categories (dim_categorias)
  categories: {
    getAll: () => fetchJson<{ success: boolean; count: number; data: any[] }>('/categories'),
    getById: (id: string) => fetchJson<{ success: boolean; data: any }>(`/categories/${id}`),
    create: (category: Partial<Category>) =>
      fetchJson<{ success: boolean; data: any }>('/categories', {
        method: 'POST',
        body: JSON.stringify({
          ...category,
          nombre_categoria: category.name,
          tipo_flujo: category.type,
          icono: category.icon,
          color_hex: category.color,
          es_favorita: category.isFavorite,
          subcategorias: category.subcategories,
          subcategorias_favoritas: category.favoriteSubcategories,
        }),
      }),
    update: (id: string, category: Partial<Category>) =>
      fetchJson<{ success: boolean; data: any }>(`/categories/${id}`, {
        method: 'PUT',
        body: JSON.stringify({
          ...category,
          ...(category.name !== undefined && { nombre_categoria: category.name }),
          ...(category.type !== undefined && { tipo_flujo: category.type }),
          ...(category.icon !== undefined && { icono: category.icon }),
          ...(category.color !== undefined && { color_hex: category.color }),
          ...(category.isFavorite !== undefined && { es_favorita: category.isFavorite }),
          ...(category.subcategories !== undefined && { subcategorias: category.subcategories }),
          ...(category.favoriteSubcategories !== undefined && { subcategorias_favoritas: category.favoriteSubcategories }),
        }),
      }),
    delete: (id: string, hard = false) =>
      fetchJson<{ success: boolean; message: string }>(`/categories/${id}?hard=${hard}`, {
        method: 'DELETE',
      }),
  },

  // Imputations (dim_tipos_imputacion)
  imputations: {
    getAll: () => fetchJson<{ success: boolean; count: number; data: any[] }>('/imputations'),
    getById: (id: string) => fetchJson<{ success: boolean; data: any }>(`/imputations/${id}`),
    create: (imputation: Partial<ImputationConfig>) =>
      fetchJson<{ success: boolean; data: any }>('/imputations', {
        method: 'POST',
        body: JSON.stringify({
          ...imputation,
          nombre_imputacion: imputation.name,
          tipo_flujo: imputation.type,
          icono: imputation.icon,
          descripcion: imputation.description,
          es_favorita: imputation.isFavorite,
        }),
      }),
    update: (id: string, imputation: Partial<ImputationConfig>) =>
      fetchJson<{ success: boolean; data: any }>(`/imputations/${id}`, {
        method: 'PUT',
        body: JSON.stringify({
          ...imputation,
          ...(imputation.name !== undefined && { nombre_imputacion: imputation.name }),
          ...(imputation.type !== undefined && { tipo_flujo: imputation.type }),
          ...(imputation.icon !== undefined && { icono: imputation.icon }),
          ...(imputation.description !== undefined && { descripcion: imputation.description }),
          ...(imputation.isFavorite !== undefined && { es_favorita: imputation.isFavorite }),
        }),
      }),
    delete: (id: string, hard = false) =>
      fetchJson<{ success: boolean; message: string }>(`/imputations/${id}?hard=${hard}`, {
        method: 'DELETE',
      }),
  },

  // Transactions (fact_transacciones)
  transactions: {
    getAll: (params?: {
      from?: string;
      to?: string;
      dateMode?: 'contable' | 'registro';
      movementType?: string;
      accountId?: string;
      creditCardId?: string;
      categoria?: string;
      limit?: number;
      offset?: number;
      sortOrder?: 'asc' | 'desc';
    }) => {
      const search = new URLSearchParams();
      if (params) {
        Object.entries(params).forEach(([k, v]) => {
          if (v !== undefined && v !== null) search.set(k, String(v));
        });
      }
      const query = search.toString();
      return fetchJson<{ success: boolean; total: number; data: any[] }>(
        `/transactions${query ? `?${query}` : ''}`
      );
    },
    getById: (id: string, fechaContable?: string) => {
      const query = fechaContable ? `?fechaContable=${encodeURIComponent(fechaContable)}` : '';
      return fetchJson<{ success: boolean; data: any }>(`/transactions/${encodeURIComponent(id)}${query}`);
    },
    create: (tx: Partial<Transaction>) =>
      fetchJson<{ success: boolean; data: any }>('/transactions', {
        method: 'POST',
        body: JSON.stringify(tx),
      }),
    update: (id: string, tx: Partial<Transaction>) =>
      fetchJson<{ success: boolean; data: any }>(`/transactions/${id}`, {
        method: 'PUT',
        body: JSON.stringify(tx),
      }),
    delete: (id: string, fechaContable?: string) => {
      const query = fechaContable ? `?fechaContable=${encodeURIComponent(fechaContable)}` : '';
      return fetchJson<{ success: boolean; message: string }>(`/transactions/${id}${query}`, {
        method: 'DELETE',
      });
    },
    analyzeReceipt: (imageBase64: string, mimeType?: string) =>
      fetchJson<{ success: boolean; data: { detalle: string } }>('/transactions/analyze-receipt', {
        method: 'POST',
        body: JSON.stringify({ imageBase64, mimeType }),
      }),
    analyzeStatement: (params: {
      fileBase64: string;
      mimeType?: string;
      fileName?: string;
      bankName?: string;
      accountNumber?: string;
    }) =>
      fetchJson<{
        success: boolean;
        data: {
          resumenCartola: {
            bancoDetectado?: string;
            numeroCuenta?: string;
            fechaDesde: string;
            fechaHasta: string;
            saldoInicial?: number | null;
            totalAbonos?: number | null;
            totalCargos?: number | null;
            saldoFinal?: number | null;
          };
          movimientos: Array<{
            fecha: string;
            descripcion: string;
            monto: number;
            tipo: 'ingreso' | 'egreso';
            numeroOperacion?: string;
            saldoLinea?: number | null;
          }>;
        };
      }>('/transactions/analyze-statement', {
        method: 'POST',
        body: JSON.stringify(params),
      }),
  },

  // Canonical Analytics & Views
  analytics: {
    getBalances: () => fetchJson<{ success: boolean; count: number; data: any[] }>('/analytics/saldos'),
    getCardsSummary: () => fetchJson<{ success: boolean; count: number; data: any[] }>('/analytics/tarjetas'),
    getCashFlow: () => fetchJson<{ success: boolean; count: number; data: any[] }>('/analytics/flujo-caja'),
    getExpensesByCategory: () =>
      fetchJson<{ success: boolean; count: number; data: any[] }>('/analytics/gastos-categoria'),
    getDateMismatches: () =>
      fetchJson<{ success: boolean; count: number; data: any[] }>('/analytics/descalces'),
    generateSnapshot: (mesPeriodo?: string) =>
      fetchJson<{ success: boolean; message: string; mes: string }>('/analytics/snapshot', {
        method: 'POST',
        body: JSON.stringify({ mesPeriodo }),
      }),
  },

  // Investments (rvera-507123.Finan.inversion)
  investments: {
    getAll: (params?: { origen?: string; tipo?: string; startDate?: string; endDate?: string }) => {
      const search = new URLSearchParams();
      if (params) {
        Object.entries(params).forEach(([k, v]) => {
          if (v !== undefined && v !== null && v !== '') search.set(k, String(v));
        });
      }
      const query = search.toString();
      return fetchJson<{ success: boolean; count: number; data: InvestmentRecord[] }>(
        `/investments${query ? `?${query}` : ''}`
      );
    },
    getSummary: () =>
      fetchJson<{ success: boolean; data: InvestmentSummary }>('/investments/summary'),
    getById: (id: string) =>
      fetchJson<{ success: boolean; data: InvestmentRecord }>(`/investments/${id}`),
    create: (data: Partial<InvestmentRecord>) =>
      fetchJson<{ success: boolean; data: InvestmentRecord }>('/investments', {
        method: 'POST',
        body: JSON.stringify(data),
      }),
    update: (id: string, data: Partial<InvestmentRecord>) =>
      fetchJson<{ success: boolean; data: InvestmentRecord }>(`/investments/${id}`, {
        method: 'PUT',
        body: JSON.stringify(data),
      }),
    delete: (id: string) =>
      fetchJson<{ success: boolean; message: string }>(`/investments/${id}`, {
        method: 'DELETE',
      }),
  },

  // Monthly Budgets (rvera-507123.Finan.fact_presupuestos_mensuales)
  budgets: {
    getByMonth: (month: string, includeHistory = false) =>
      fetchJson<{
        success: boolean;
        periodoMes: string;
        count: number;
        data: SubcategoryBudget[];
      }>(`/budgets?month=${encodeURIComponent(month)}${includeHistory ? '&history=true' : ''}`),
    saveBatch: (
      month: string,
      items: Array<{ categoria: string; subcategoria: string; montoPresupuesto: number }>
    ) =>
      fetchJson<{
        success: boolean;
        periodoMes: string;
        createdCount: number;
        updatedCount: number;
        count: number;
        data: SubcategoryBudget[];
      }>('/budgets', {
        method: 'POST',
        body: JSON.stringify({ month, items }),
      }),
    copyFromMonth: (sourceMonth: string, targetMonth: string) =>
      fetchJson<{
        success: boolean;
        periodoMes: string;
        copiedCount: number;
        count: number;
        data: SubcategoryBudget[];
      }>('/budgets/copy', {
        method: 'POST',
        body: JSON.stringify({ sourceMonth, targetMonth }),
      }),
  },

  // Fuel Log (rvera-507123.Finan.registro_combustible)
  fuel: {
    getAll: (params?: { vehiculo?: string; startDate?: string; endDate?: string }) => {
      const search = new URLSearchParams();
      if (params) {
        Object.entries(params).forEach(([k, v]) => {
          if (v !== undefined && v !== null && v !== '') search.set(k, String(v));
        });
      }
      const query = search.toString();
      return fetchJson<{ success: boolean; count: number; data: FuelRecord[] }>(
        `/fuel${query ? `?${query}` : ''}`
      );
    },
    getSummary: () =>
      fetchJson<{ success: boolean; data: FuelSummary }>('/fuel/summary'),
    create: (data: Partial<FuelRecord>) =>
      fetchJson<{ success: boolean; data: FuelRecord }>('/fuel', {
        method: 'POST',
        body: JSON.stringify(data),
      }),
    update: (id: string, data: Partial<FuelRecord>) =>
      fetchJson<{ success: boolean; data: FuelRecord }>(`/fuel/${encodeURIComponent(id)}`, {
        method: 'PUT',
        body: JSON.stringify(data),
      }),
    delete: (id: string) =>
      fetchJson<{ success: boolean; message: string }>(`/fuel/${encodeURIComponent(id)}`, {
        method: 'DELETE',
      }),
  },

  // Economic Indicators (Banco Central de Chile - UF diaria)
  indicators: {
    getUfByDate: (date: string) =>
      fetchJson<{
        success: boolean;
        data: {
          date: string;
          ufValue: number;
          rawText: string;
          sourceUrl: string;
          fromCache: boolean;
        };
      }>(`/indicators/uf?date=${encodeURIComponent(date)}`),
  },
};


