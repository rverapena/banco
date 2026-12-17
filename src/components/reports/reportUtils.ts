import { Transaction, BankAccount, CreditCard } from '../../types/finance';

/**
 * Normaliza nombres de banco colapsando espacios múltiples y convirtiendo a minúsculas
 */
export const normalizeBankName = (name?: string): string => {
  return (name || '').trim().replace(/\s+/g, ' ').toLowerCase();
};

export type ReportProductMode = 'cuentas' | 'tarjetas';

/**
 * Determina si una transacción cuenta como ingreso/abono bajo el filtro y modo activo
 */
export const isReportIncome = (
  tx: Transaction,
  selectedAccount: string = 'all',
  accounts: BankAccount[] = [],
  productMode: ReportProductMode = 'cuentas'
): boolean => {
  // Modo Tarjetas de Crédito: los pagos de tarjeta son abonos a favor del cupo/deuda
  if (productMode === 'tarjetas') {
    return tx.movementType === 'credito_pago';
  }

  // Modo Cuentas Bancarias (Flujo de Caja): nunca incluye compras con tarjeta
  if (tx.movementType === 'credito_compra' || tx.movementType === 'credito_pago') {
    return false;
  }

  if (tx.movementType === 'ingreso') return true;

  if (selectedAccount.startsWith('bank:')) {
    const targetBank = normalizeBankName(selectedAccount.replace('bank:', ''));
    if (tx.movementType === 'transferencia') {
      const origAcc = accounts.find(a => a.id === tx.accountId);
      const destAcc = accounts.find(a => a.id === tx.destinationAccountId);
      const origBank = normalizeBankName(origAcc?.bankName);
      const destBank = normalizeBankName(destAcc?.bankName);
      // Es abono si llegó a una cuenta de este banco proveniente de otro banco
      return destBank === targetBank && origBank !== targetBank;
    }
    return false;
  }

  if (selectedAccount !== 'all') {
    // Si se filtra una cuenta corriente específica, transferencia recibida es ingreso
    if (tx.movementType === 'transferencia' && tx.destinationAccountId === selectedAccount) {
      return true;
    }
  }

  return false;
};

/**
 * Determina si una transacción cuenta como egreso/cargo/compra bajo el filtro y modo activo
 */
export const isReportExpense = (
  tx: Transaction,
  selectedAccount: string = 'all',
  accounts: BankAccount[] = [],
  creditCards: CreditCard[] = [],
  productMode: ReportProductMode = 'cuentas'
): boolean => {
  // Modo Tarjetas de Crédito: solo las compras con tarjeta de crédito son cargos/gastos en tarjeta
  if (productMode === 'tarjetas') {
    return tx.movementType === 'credito_compra';
  }

  // Modo Cuentas Bancarias (Flujo de Caja): las compras con tarjeta de crédito NO son flujo de caja
  if (tx.movementType === 'credito_compra') {
    return false;
  }

  if (tx.movementType === 'egreso') return true;

  if (selectedAccount.startsWith('bank:')) {
    const targetBank = normalizeBankName(selectedAccount.replace('bank:', ''));
    if (tx.movementType === 'credito_pago') {
      const origAcc = accounts.find(a => a.id === tx.accountId);
      const origBank = normalizeBankName(origAcc?.bankName);
      // En Flujo de Caja, el pago de tarjeta es egreso de la cuenta corriente de donde salió el dinero
      return origBank === targetBank;
    }
    if (tx.movementType === 'transferencia') {
      const origAcc = accounts.find(a => a.id === tx.accountId);
      const destAcc = accounts.find(a => a.id === tx.destinationAccountId);
      const origBank = normalizeBankName(origAcc?.bankName);
      const destBank = normalizeBankName(destAcc?.bankName);
      // Transferencia que salió de este banco hacia otro banco
      return origBank === targetBank && destBank !== targetBank;
    }
    return false;
  }

  if (selectedAccount !== 'all') {
    // Cuenta bancaria específica: pagos de tarjeta desde esta cuenta o transferencias salientes son egresos
    if (tx.accountId === selectedAccount) {
      if (tx.movementType === 'credito_pago' || tx.movementType === 'transferencia') {
        return true;
      }
    }
    return false;
  }

  // Vista global de Cuentas Bancarias ('all'):
  // El pago de tarjeta de crédito es salida efectiva de caja desde cuenta corriente
  if (tx.movementType === 'credito_pago') return true;

  return false;
};

/**
 * Evalúa si una transacción cumple los filtros de modo producto, estado y cuenta/banco/tarjeta
 */
export const matchesReportBaseFilters = (
  tx: Transaction,
  selectedStatus: string,
  selectedAccount: string,
  accounts: BankAccount[],
  creditCards: CreditCard[],
  productMode: ReportProductMode
): boolean => {
  if (selectedStatus !== 'all' && tx.estado !== selectedStatus) return false;

  if (productMode === 'cuentas') {
    if (tx.movementType === 'credito_compra') return false;
  } else {
    if (tx.movementType !== 'credito_compra' && tx.movementType !== 'credito_pago') return false;
  }

  if (selectedAccount !== 'all') {
    const acc = accounts.find(a => a.id === tx.accountId);
    const destAcc = accounts.find(a => a.id === tx.destinationAccountId);
    const card = creditCards.find(c => c.id === tx.creditCardId);

    if (selectedAccount.startsWith('bank:')) {
      const targetBank = normalizeBankName(selectedAccount.replace('bank:', ''));

      if (productMode === 'tarjetas') {
        if (normalizeBankName(card?.bankName) !== targetBank) return false;
      } else {
        if (tx.movementType === 'transferencia') {
          const origMatch = normalizeBankName(acc?.bankName) === targetBank;
          const destMatch = normalizeBankName(destAcc?.bankName) === targetBank;
          if (!origMatch && !destMatch) return false;
        } else {
          if (normalizeBankName(acc?.bankName) !== targetBank) return false;
        }
      }
    } else {
      if (productMode === 'tarjetas') {
        if (tx.creditCardId !== selectedAccount) return false;
      } else {
        if (tx.movementType === 'transferencia') {
          if (tx.accountId !== selectedAccount && tx.destinationAccountId !== selectedAccount) {
            return false;
          }
        } else {
          if (tx.accountId !== selectedAccount) return false;
        }
      }
    }
  }

  return true;
};

/**
 * Obtiene el texto representativo del detalle cuando este viene vacío
 */
export const getTransactionDisplayDetail = (
  tx: Transaction,
  creditCards: CreditCard[] = [],
  accounts: BankAccount[] = []
): string => {
  if (tx.detalle && tx.detalle.trim()) return tx.detalle.trim();
  if (tx.movementType === 'credito_pago') {
    const card = creditCards.find(c => c.id === tx.creditCardId);
    return `Pago Tarjeta ${card?.cardName || card?.bankName || ''}`.trim();
  }
  if (tx.movementType === 'transferencia') {
    const destAcc = accounts.find(a => a.id === tx.destinationAccountId);
    return `Transferencia a ${destAcc?.accountName || destAcc?.bankName || 'otra cuenta'}`.trim();
  }
  return tx.categoria?.trim() || 'Sin detalle';
};
