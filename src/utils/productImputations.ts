import { BankAccount, ImputationConfig } from '../types/finance';

/**
 * Normaliza un texto removiendo acentos y convirtiendo a minúsculas.
 */
function normalizeText(text: string): string {
  return text
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim();
}

/**
 * Determina si un Tipo de Imputación está habilitado según los productos
 * bancarios configurados y activos en la cuenta bancaria seleccionada.
 */
export function isImputationAvailableForAccount(
  imp: ImputationConfig,
  account?: BankAccount
): boolean {
  // Si no hay cuenta (o no es un movimiento bancario), permitir
  if (!account) return true;

  const products = account.associatedProducts || [];

  // Si la cuenta no tiene ningún producto configurado en su lista, se muestran todas
  if (products.length === 0) return true;

  const normProds = products.map(normalizeText);
  const hasProduct = (keywords: string[]) => {
    return normProds.some(prod => keywords.some(kw => prod.includes(normalizeText(kw))));
  };

  const id = normalizeText(imp.id);
  const name = normalizeText(imp.name);

  // 1. Cheque (Cheque Cobrado / Depósito con Cheque)
  if (id.includes('cheque') || name.includes('cheque')) {
    return hasProduct(['cheque', 'chequera']);
  }

  // 2. Tarjeta de Débito
  if (
    id === 'tarjeta_debito' ||
    name.includes('tarjeta de debito') ||
    name.includes('debito') ||
    name.includes('redcompra')
  ) {
    return hasProduct(['tarjeta de debito', 'debito', 'redcompra']);
  }

  // 3. Giro / Retiro en Cajero Automático (requiere tarjeta de débito o cajero)
  if (id === 'giro_cajero' || name.includes('cajero') || name.includes('giro')) {
    return hasProduct(['tarjeta de debito', 'debito', 'cajero', 'retiro']);
  }

  // 4. PAC / PAT / Cargo Automático en Cuenta Corriente
  if (
    id === 'cargo_cuenta_corriente' ||
    name.includes('pac') ||
    name.includes('pat') ||
    name.includes('cargo automatico') ||
    name.includes('automatico')
  ) {
    return hasProduct(['pac', 'pat', 'cargo automatico', 'cargos directos']);
  }

  // 5. Transferencias Electrónicas (Emitida o Recibida)
  if (id.includes('transferencia') || name.includes('transferencia')) {
    return hasProduct(['banca movil', 'transferencia', 'banca en linea', 'internet']);
  }

  // 6. Pago de Servicios / Cuentas
  if (
    id === 'pago_servicios' ||
    name.includes('pago de servicios') ||
    name.includes('pago de cuentas')
  ) {
    return hasProduct(['banca movil', 'pago', 'servicios', 'pac']);
  }

  // 7. Tarjeta de Crédito (en imputaciones bancarias)
  if (id === 'tarjeta_credito' || name.includes('tarjeta de credito')) {
    return hasProduct(['tarjeta de credito', 'credito asociado']);
  }

  // 8. Inversiones / Depósitos a Plazo
  if (
    id.includes('inversion') ||
    name.includes('inversion') ||
    name.includes('deposito a plazo') ||
    name.includes('plazo')
  ) {
    return hasProduct(['deposito a plazo', 'inversion', 'dap']);
  }

  // 9. Sobregiro / Línea de Crédito
  if (
    id.includes('sobregiro') ||
    name.includes('sobregiro') ||
    name.includes('linea de credito')
  ) {
    return hasProduct(['linea de credito', 'sobregiro']);
  }

  // 10. Coincidencia directa con producto personalizado creado por el usuario
  const matchesCustom = normProds.some(prod => prod === name || name.includes(prod) || prod.includes(name));
  if (matchesCustom) return true;

  // 11. Operaciones inherentes a cualquier cuenta bancaria:
  // Comisiones de mantención, otros cargos/abonos generales, depósitos en ventanilla, sueldo, etc.
  if (
    id === 'comision_banco' ||
    id === 'otro_egreso' ||
    id === 'abono_sueldo' ||
    id === 'deposito_efectivo' ||
    id === 'reembolso' ||
    id === 'otro_ingreso'
  ) {
    return true;
  }

  return false;
}
