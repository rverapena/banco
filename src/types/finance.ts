export type AccountType = 'corriente' | 'vista' | 'ahorro';

export type ImputationType = string;

export interface ImputationConfig {
  id: string;
  name: string;
  type: 'ingreso' | 'egreso' | 'ambos';
  icon?: string;
  description?: string;
  isFavorite?: boolean;
}

export type TransactionStatus = 'vigente' | 'borrador';

export type MovementType = 
  | 'ingreso'            // Income to bank account
  | 'egreso'             // Expense from bank account
  | 'transferencia'      // Transfer between own accounts
  | 'credito_compra'     // Credit card purchase/cost
  | 'credito_pago';      // Credit card payment

export interface BankAccount {
  id: string;
  bankName: string;
  accountType: AccountType;
  accountNumber: string;
  accountName: string;
  currency: string;
  initialBalance: number;
  color: string;
  icon?: string;
  isFavorite?: boolean;
  associatedProducts?: string[]; // e.g. Línea de Sobregiro, Tarjeta Débito, Chequera
  overdraftLimit?: number;       // Cupo línea de crédito asociada
}

export interface CreditCard {
  id: string;
  bankName: string;
  cardName: string;
  cardType: 'visa' | 'mastercard' | 'amex' | 'otra';
  lastFourDigits: string;
  totalLimit: number;       // Cupo total
  cutoffDay: number;        // Día de corte (1-31)
  paymentDay: number;       // Día de pago (1-31)
  color: string;
  currency: string;
  isFavorite?: boolean;
}

export interface Category {
  id: string;
  name: string;
  type: 'ingreso' | 'egreso' | 'ambos';
  icon: string;
  color: string;
  subcategories: string[];
  isFavorite?: boolean;
  favoriteSubcategories?: string[];
}

export interface Transaction {
  id: string;
  movementType: MovementType;
  accountId?: string;           // Bank account ID
  destinationAccountId?: string; // For transfers
  creditCardId?: string;        // Credit card ID
  
  monto: number;
  
  // Imputation type for bank accounts
  tipoImputacion?: ImputationType;
  
  // Category & Subcategory
  categoria: string;
  subcategoria: string;
  
  // Dual Dates & Time
  fechaRegistro: string;        // YYYY-MM-DD
  horaRegistro?: string;        // HH:mm (hora de la compra/operación)
  fechaContable: string;        // YYYY-MM-DD (fecha en cartola bancaria)
  
  // Free text detail
  detalle: string;
  
  // Voucher / Receipt
  comprobanteUrl?: string;      // Base64 or image URL
  comprobanteNombre?: string;
  
  // Status: Default 'vigente'
  estado: TransactionStatus;
  
  // Installments for credit cards (optional)
  cuotas?: {
    total: number;
    actual: number;
  };

  createdAt: string;
}

export type DateFilterMode = 'contable' | 'registro';
export type PeriodFilter = 'current_month' | 'prev_month' | 'last_3_months' | 'current_year' | 'custom';

export interface SubcategoryBudget {
  periodoMes: string;       // YYYY-MM-01
  yearMonth: string;        // YYYY-MM
  categoria: string;
  subcategoria: string;
  version: number;
  montoPresupuesto: number;
  esVersionActiva: boolean;
  fechaActualizacion?: string;
}

export interface BudgetInputItem {
  categoria: string;
  subcategoria: string;
  montoPresupuesto: number;
}

