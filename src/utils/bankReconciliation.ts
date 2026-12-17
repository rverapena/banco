import { Transaction, DateFilterMode } from '../types/finance';

export interface StatementMovement {
  id: string;
  fecha: string; // YYYY-MM-DD
  descripcion: string;
  monto: number;
  tipo: 'ingreso' | 'egreso';
  numeroOperacion?: string;
  saldoLinea?: number | null;
}

export interface StatementSummary {
  bancoDetectado?: string;
  numeroCuenta?: string;
  fechaDesde: string; // YYYY-MM-DD
  fechaHasta: string; // YYYY-MM-DD
  saldoInicial?: number | null;
  totalAbonos?: number | null;
  totalCargos?: number | null;
  saldoFinal?: number | null;
}

export interface NormalizedAppMovement {
  tx: Transaction;
  direction: 'ingreso' | 'egreso';
  monto: number;
  fechaContable: string;
  fechaRegistro: string;
  effectiveDate: string;
  isstrictlyInPeriod: boolean;
}

export interface MatchedMovementPair {
  statementItem: StatementMovement;
  appItem: NormalizedAppMovement;
  daysDiff: number;
  hasDateMismatch: boolean; // true cuando tx.fechaContable !== statementItem.fecha
}

export interface AmountDiscrepancyPair {
  statementItem: StatementMovement;
  appItem: NormalizedAppMovement;
  amountDiff: number; // appItem.monto - statementItem.monto
  daysDiff: number;
}

export interface ReconciliationReport {
  startDate: string;
  endDate: string;
  // Saldos
  statementFinalBalance: number | null;
  appCurrentBalance: number;
  balanceDiff: number | null; // appCurrentBalance - statementFinalBalance
  // Flujos en el rango [startDate, endDate]
  statementIncomes: number;
  statementExpenses: number;
  statementNet: number;
  appIncomes: number;
  appExpenses: number;
  appNet: number;
  incomesDiff: number; // appIncomes - statementIncomes
  expensesDiff: number; // appExpenses - statementExpenses
  // Listas clasificadas
  matched: MatchedMovementPair[];
  amountDiscrepancies: AmountDiscrepancyPair[];
  missingInApp: StatementMovement[]; // Están en la cartola pero NO en la App
  extraInApp: NormalizedAppMovement[]; // Están en la App pero NO en la cartola
}

/**
 * Calcula diferencia en días absolutos (con signo) entre dos fechas YYYY-MM-DD
 */
export function diffDaysISO(dateA: string, dateB: string): number {
  const [y1, m1, d1] = dateA.split('-').map(Number);
  const [y2, m2, d2] = dateB.split('-').map(Number);
  if (!y1 || !m1 || !d1 || !y2 || !m2 || !d2) return 999;
  const utc1 = Date.UTC(y1, m1 - 1, d1);
  const utc2 = Date.UTC(y2, m2 - 1, d2);
  return Math.round((utc1 - utc2) / (1000 * 60 * 60 * 24));
}

/**
 * Desplaza una fecha YYYY-MM-DD en N días
 */
export function addDaysISO(dateStr: string, days: number): string {
  const [y, m, d] = dateStr.split('-').map(Number);
  if (!y || !m || !d) return dateStr;
  const dt = new Date(Date.UTC(y, m - 1, d + days));
  const ry = dt.getUTCFullYear();
  const rm = String(dt.getUTCMonth() + 1).padStart(2, '0');
  const rd = String(dt.getUTCDate()).padStart(2, '0');
  return `${ry}-${rm}-${rd}`;
}

/**
 * Similitud léxica simple entre glosa de cartola y detalle/categoría de la app (0 a 1)
 */
function computeTextSimilarity(a: string, b: string): number {
  const tokenize = (s: string) =>
    s
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-z0-9\s]/g, ' ')
      .split(/\s+/)
      .filter(w => w.length >= 3 && !['compra', 'pago', 'cargo', 'abono', 'traspaso', 'transferencia', 'tarjeta', 'debito'].includes(w));

  const tokensA = tokenize(a);
  const tokensB = tokenize(b);
  if (tokensA.length === 0 || tokensB.length === 0) return 0;

  let matches = 0;
  for (const tA of tokensA) {
    if (tokensB.some(tB => tB.includes(tA) || tA.includes(tB))) {
      matches++;
    }
  }
  return matches / Math.max(tokensA.length, tokensB.length);
}

/**
 * Ejecuta la conciliación bancaria comparando los registros de la cartola (Vertex AI)
 * contra los movimientos de la cuenta en GA_Finan dentro del rango de fechas detectado.
 */
export function reconcileBankStatement(params: {
  accountId: string;
  appCurrentBalance: number;
  transactions: Transaction[];
  statementSummary: StatementSummary;
  statementMovements: StatementMovement[];
  customStartDate?: string;
  customEndDate?: string;
  dateMode?: DateFilterMode;
}): ReconciliationReport {
  const {
    accountId,
    appCurrentBalance,
    transactions,
    statementSummary,
    statementMovements,
    customStartDate,
    customEndDate,
    dateMode = 'contable',
  } = params;

  // 1. Determinar el alcance de fechas [startDate, endDate]
  const movDates = statementMovements.map(m => m.fecha).filter(Boolean).sort();
  const defaultStart =
    statementSummary.fechaDesde || movDates[0] || new Date().toISOString().split('T')[0];
  const defaultEnd =
    statementSummary.fechaHasta || movDates[movDates.length - 1] || defaultStart;

  const startDate = customStartDate || defaultStart;
  const endDate = customEndDate || defaultEnd;

  // Ventana extendida de ±4 días en los bordes para capturar movimientos en tránsito al inicio/fin del corte
  const extendedStart = addDaysISO(startDate, -4);
  const extendedEnd = addDaysISO(endDate, 4);

  // 2. Filtrar movimientos de la cartola dentro de [startDate, endDate]
  const activeStatementMovements = statementMovements.filter(
    m => m.fecha >= startDate && m.fecha <= endDate
  );

  // 3. Extraer y normalizar los movimientos vigentes de GA_Finan para esta cuenta bancaria
  const accountAppMovements: NormalizedAppMovement[] = [];

  for (const tx of transactions) {
    if (tx.estado !== 'vigente') continue;

    let direction: 'ingreso' | 'egreso' | null = null;
    if (tx.movementType === 'ingreso' && tx.accountId === accountId) {
      direction = 'ingreso';
    } else if (
      (tx.movementType === 'egreso' || tx.movementType === 'credito_pago') &&
      tx.accountId === accountId
    ) {
      direction = 'egreso';
    } else if (tx.movementType === 'transferencia') {
      if (tx.accountId === accountId) {
        direction = 'egreso';
      } else if (tx.destinationAccountId === accountId) {
        direction = 'ingreso';
      }
    }

    if (!direction) continue;

    const fechaContable = (tx.fechaContable || tx.fechaRegistro || '').split('T')[0];
    const fechaRegistro = (tx.fechaRegistro || tx.fechaContable || '').split('T')[0];
    const effectiveDate = dateMode === 'contable' ? fechaContable : fechaRegistro;

    const isStrictlyInPeriod = effectiveDate >= startDate && effectiveDate <= endDate;
    const isInExtendedWindow =
      (fechaContable >= extendedStart && fechaContable <= extendedEnd) ||
      (fechaRegistro >= extendedStart && fechaRegistro <= extendedEnd);

    if (!isStrictlyInPeriod && !isInExtendedWindow) continue;

    accountAppMovements.push({
      tx,
      direction,
      monto: Math.round(Math.abs(Number(tx.monto) || 0)),
      fechaContable,
      fechaRegistro,
      effectiveDate,
      isstrictlyInPeriod: isStrictlyInPeriod,
    });
  }

  const usedStmtIds = new Set<string>();
  const usedAppTxIds = new Set<string>();

  const matched: MatchedMovementPair[] = [];
  const amountDiscrepancies: AmountDiscrepancyPair[] = [];

  // PASE 1: Coincidencia exacta de Monto + Tipo + Fecha (Contable o Registro == Fecha Cartola)
  for (const stmt of activeStatementMovements) {
    if (usedStmtIds.has(stmt.id)) continue;

    const candidates = accountAppMovements.filter(
      app =>
        !usedAppTxIds.has(app.tx.id) &&
        app.direction === stmt.tipo &&
        app.monto === stmt.monto &&
        (app.fechaContable === stmt.fecha || app.fechaRegistro === stmt.fecha)
    );

    if (candidates.length > 0) {
      // Priorizar el que coincida exactamente en fechaContable y mayor similitud de glosa
      candidates.sort((a, b) => {
        const aExactContable = a.fechaContable === stmt.fecha ? 1 : 0;
        const bExactContable = b.fechaContable === stmt.fecha ? 1 : 0;
        if (bExactContable !== aExactContable) return bExactContable - aExactContable;
        const simA = computeTextSimilarity(
          stmt.descripcion,
          `${a.tx.detalle} ${a.tx.subcategoria} ${a.tx.categoria}`
        );
        const simB = computeTextSimilarity(
          stmt.descripcion,
          `${b.tx.detalle} ${b.tx.subcategoria} ${b.tx.categoria}`
        );
        return simB - simA;
      });

      const chosen = candidates[0];
      usedStmtIds.add(stmt.id);
      usedAppTxIds.add(chosen.tx.id);

      const daysDiff = Math.abs(diffDaysISO(stmt.fecha, chosen.fechaContable));
      matched.push({
        statementItem: stmt,
        appItem: chosen,
        daysDiff,
        hasDateMismatch: chosen.fechaContable !== stmt.fecha,
      });
    }
  }

  // PASE 2: Coincidencia de Monto + Tipo con Tolerancia de Fecha (±4 días)
  for (const stmt of activeStatementMovements) {
    if (usedStmtIds.has(stmt.id)) continue;

    const candidates = accountAppMovements
      .map(app => {
        const diffContable = Math.abs(diffDaysISO(stmt.fecha, app.fechaContable));
        const diffRegistro = Math.abs(diffDaysISO(stmt.fecha, app.fechaRegistro));
        const minDiff = Math.min(diffContable, diffRegistro);
        return { app, minDiff, diffContable };
      })
      .filter(
        item =>
          !usedAppTxIds.has(item.app.tx.id) &&
          item.app.direction === stmt.tipo &&
          item.app.monto === stmt.monto &&
          item.minDiff <= 4
      );

    if (candidates.length > 0) {
      candidates.sort((a, b) => {
        if (a.minDiff !== b.minDiff) return a.minDiff - b.minDiff;
        const simA = computeTextSimilarity(
          stmt.descripcion,
          `${a.app.tx.detalle} ${a.app.tx.subcategoria} ${a.app.tx.categoria}`
        );
        const simB = computeTextSimilarity(
          stmt.descripcion,
          `${b.app.tx.detalle} ${b.app.tx.subcategoria} ${b.app.tx.categoria}`
        );
        return simB - simA;
      });

      const chosen = candidates[0];
      usedStmtIds.add(stmt.id);
      usedAppTxIds.add(chosen.app.tx.id);

      matched.push({
        statementItem: stmt,
        appItem: chosen.app,
        daysDiff: chosen.diffContable,
        hasDateMismatch: chosen.app.fechaContable !== stmt.fecha,
      });
    }
  }

  // PASE 3: Posibles Diferencias de Monto (Mismo tipo, fecha igual o ±1 día, y similitud de glosa)
  for (const stmt of activeStatementMovements) {
    if (usedStmtIds.has(stmt.id)) continue;

    const candidates = accountAppMovements
      .filter(app => !usedAppTxIds.has(app.tx.id) && app.direction === stmt.tipo && app.isstrictlyInPeriod)
      .map(app => {
        const diffContable = Math.abs(diffDaysISO(stmt.fecha, app.fechaContable));
        const diffRegistro = Math.abs(diffDaysISO(stmt.fecha, app.fechaRegistro));
        const minDiff = Math.min(diffContable, diffRegistro);
        const sim = computeTextSimilarity(
          stmt.descripcion,
          `${app.tx.detalle} ${app.tx.subcategoria} ${app.tx.categoria}`
        );
        return { app, minDiff, diffContable, sim };
      })
      .filter(item => item.minDiff <= 1 && item.sim >= 0.35);

    if (candidates.length > 0) {
      candidates.sort((a, b) => b.sim - a.sim || a.minDiff - b.minDiff);
      const chosen = candidates[0];
      usedStmtIds.add(stmt.id);
      usedAppTxIds.add(chosen.app.tx.id);

      amountDiscrepancies.push({
        statementItem: stmt,
        appItem: chosen.app,
        amountDiff: chosen.app.monto - stmt.monto,
        daysDiff: chosen.diffContable,
      });
    }
  }

  // 4. Movimientos faltantes en App y sobrantes en App
  const missingInApp = activeStatementMovements.filter(stmt => !usedStmtIds.has(stmt.id));
  const extraInApp = accountAppMovements.filter(
    app => app.isstrictlyInPeriod && !usedAppTxIds.has(app.tx.id)
  );

  // 5. Cálculo de flujos dentro del período [startDate, endDate]
  const statementIncomes = activeStatementMovements
    .filter(m => m.tipo === 'ingreso')
    .reduce((sum, m) => sum + m.monto, 0);
  const statementExpenses = activeStatementMovements
    .filter(m => m.tipo === 'egreso')
    .reduce((sum, m) => sum + m.monto, 0);
  const statementNet = statementIncomes - statementExpenses;

  const strictlyInPeriodAppMovements = accountAppMovements.filter(a => a.isstrictlyInPeriod);
  const appIncomes = strictlyInPeriodAppMovements
    .filter(a => a.direction === 'ingreso')
    .reduce((sum, a) => sum + a.monto, 0);
  const appExpenses = strictlyInPeriodAppMovements
    .filter(a => a.direction === 'egreso')
    .reduce((sum, a) => sum + a.monto, 0);
  const appNet = appIncomes - appExpenses;

  const statementFinalBalance =
    statementSummary.saldoFinal !== undefined && statementSummary.saldoFinal !== null
      ? statementSummary.saldoFinal
      : null;

  const balanceDiff =
    statementFinalBalance !== null ? appCurrentBalance - statementFinalBalance : null;

  return {
    startDate,
    endDate,
    statementFinalBalance,
    appCurrentBalance,
    balanceDiff,
    statementIncomes,
    statementExpenses,
    statementNet,
    appIncomes,
    appExpenses,
    appNet,
    incomesDiff: appIncomes - statementIncomes,
    expensesDiff: appExpenses - statementExpenses,
    matched,
    amountDiscrepancies,
    missingInApp,
    extraInApp,
  };
}
