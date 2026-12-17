export type AccountType = 'corriente' | 'vista' | 'ahorro';

export type MovementType = 
  | 'ingreso'
  | 'egreso'
  | 'transferencia'
  | 'credito_compra'
  | 'credito_pago';

export type TransactionStatus = 'vigente' | 'borrador';
export type DateFilterMode = 'contable' | 'registro';

export interface BankAccountEntity {
  id_cuenta: string;
  nombre_banco: string;
  nombre_cuenta: string;
  tipo_cuenta: AccountType;
  numero_cuenta: string;
  moneda: string;
  saldo_inicial: number;
  color_hex?: string;
  icono?: string;
  es_favorita: boolean;
  productos_asociados?: string[];
  cupo_sobregiro?: number;
  esta_activa: boolean;
  fecha_creacion?: string;
  fecha_actualizacion?: string;
}

export interface CreditCardEntity {
  id_tarjeta: string;
  nombre_banco: string;
  nombre_tarjeta: string;
  tipo_franquicia: 'visa' | 'mastercard' | 'amex' | 'otra';
  ultimos_cuatro_digitos: string;
  cupo_total: number;
  dia_corte: number;
  dia_pago: number;
  color_hex?: string;
  moneda: string;
  es_favorita: boolean;
  esta_activa: boolean;
  fecha_creacion?: string;
  fecha_actualizacion?: string;
}

export interface CategoryEntity {
  id_categoria: string;
  nombre_categoria: string;
  tipo_flujo: 'ingreso' | 'egreso' | 'ambos';
  icono?: string;
  color_hex?: string;
  es_favorita: boolean;
  subcategorias?: string[];
  subcategorias_favoritas?: string[];
  fecha_creacion?: string;
  fecha_actualizacion?: string;
}

export interface ImputationEntity {
  id_imputacion: string;
  nombre_imputacion: string;
  tipo_flujo: 'ingreso' | 'egreso' | 'ambos';
  icono?: string;
  descripcion?: string;
  es_favorita: boolean;
  fecha_creacion?: string;
  fecha_actualizacion?: string;
}

export interface TransactionEntity {
  id_transaccion: string;
  tipo_movimiento: MovementType;
  id_cuenta_origen?: string | null;
  id_cuenta_destino?: string | null;
  id_tarjeta_credito?: string | null;
  monto: number;
  id_imputacion?: string | null;
  nombre_categoria: string;
  nombre_subcategoria?: string | null;
  fecha_registro: string; // YYYY-MM-DD
  hora_registro?: string | null; // HH:mm:ss
  fecha_contable: string; // YYYY-MM-DD
  detalle: string;
  comprobante_url?: string | null;
  comprobante_nombre?: string | null;
  estado: TransactionStatus;
  cuota_actual?: number | null;
  cuotas_totales?: number | null;
  fecha_creacion_registro?: string;
  fecha_actualizacion_registro?: string;
}

export interface TransactionFilterParams {
  startDate?: string;
  endDate?: string;
  dateField?: 'fecha_contable' | 'fecha_registro';
  tipoMovimiento?: MovementType;
  accountId?: string;
  creditCardId?: string;
  categoria?: string;
  estado?: TransactionStatus;
  search?: string;
  limit?: number;
  offset?: number;
  sortOrder?: 'asc' | 'desc' | 'ASC' | 'DESC';
}

export interface BudgetEntity {
  periodo_mes: string;
  categoria: string;
  subcategoria: string;
  version: number;
  monto_presupuesto: number;
  es_version_activa: boolean;
  fecha_actualizacion?: string;
}

export interface BudgetInputItem {
  categoria: string;
  subcategoria: string;
  montoPresupuesto: number;
}

