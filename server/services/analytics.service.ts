import { queryBigQuery, getTablePath, GCP_PROJECT_ID, BIGQUERY_DATASET } from '../config/bigquery';

const VW_SALDOS = getTablePath('vw_saldos_cuentas_consolidado');
const VW_TARJETAS = getTablePath('vw_resumen_tarjetas_credito');
const VW_FLUJO = getTablePath('vw_flujo_caja_mensual');
const VW_CATEGORIAS = getTablePath('vw_gastos_por_categoria');
const VW_DESCALCES = getTablePath('vw_auditoria_descalce_fechas');
const PROC_SNAPSHOT = `\`${GCP_PROJECT_ID}.${BIGQUERY_DATASET}.sp_generar_snapshot_mensual\``;

export class AnalyticsService {
  /**
   * Consulta los saldos consolidados por cuenta desde la vista canónica.
   */
  async getConsolidatedAccounts(periodoMes?: string): Promise<any[]> {
    let whereClause = 'WHERE TRUE';
    const params: Record<string, any> = {};

    if (periodoMes) {
      whereClause = 'WHERE periodo_mes = @periodoMes';
      params.periodoMes = periodoMes;
    }

    const sql = `
      SELECT 
        id_cuenta,
        nombre_banco,
        nombre_cuenta,
        numero_cuenta,
        tipo_cuenta,
        moneda,
        CAST(saldo_inicial AS FLOAT64) AS saldo_inicial,
        CAST(cupo_sobregiro AS FLOAT64) AS cupo_sobregiro,
        periodo_mes,
        CAST(total_abonos_mes AS FLOAT64) AS total_abonos_mes,
        CAST(total_cargos_mes AS FLOAT64) AS total_cargos_mes,
        CAST(flujo_neto_mes AS FLOAT64) AS flujo_neto_mes,
        CAST(saldo_calculado AS FLOAT64) AS saldo_calculado
      FROM ${VW_SALDOS}
      ${whereClause}
      ORDER BY nombre_banco ASC, nombre_cuenta ASC
    `;
    return queryBigQuery(sql, params);
  }

  /**
   * Consulta el resumen analítico de cupos y alertas de tarjetas de crédito.
   */
  async getCreditCardsSummary(): Promise<any[]> {
    const sql = `
      SELECT 
        id_tarjeta,
        nombre_banco,
        nombre_tarjeta,
        tipo_franquicia,
        ultimos_cuatro_digitos,
        CAST(cupo_total AS FLOAT64) AS cupo_total,
        dia_corte,
        dia_pago,
        color_hex,
        CAST(cupo_usado AS FLOAT64) AS cupo_usado,
        CAST(cupo_disponible AS FLOAT64) AS cupo_disponible,
        CAST(porcentaje_uso AS FLOAT64) AS porcentaje_uso,
        nivel_alerta
      FROM ${VW_TARJETAS}
      ORDER BY porcentaje_uso DESC, nombre_banco ASC
    `;
    return queryBigQuery(sql);
  }

  /**
   * Consulta el flujo de caja mensual consolidado (Superávit/Déficit).
   */
  async getCashFlow(periodoMes?: string): Promise<any[]> {
    let whereClause = 'WHERE TRUE';
    const params: Record<string, any> = {};

    if (periodoMes) {
      whereClause = 'WHERE periodo_mes = @periodoMes';
      params.periodoMes = periodoMes;
    }

    const sql = `
      SELECT 
        periodo_mes,
        anio,
        mes,
        CAST(total_ingresos AS FLOAT64) AS total_ingresos,
        CAST(total_egresos_reales AS FLOAT64) AS total_egresos_reales,
        CAST(total_compras_credito AS FLOAT64) AS total_compras_credito,
        CAST(resultado_neto_liquido AS FLOAT64) AS resultado_neto_liquido,
        condicion_resultado,
        cantidad_transacciones
      FROM ${VW_FLUJO}
      ${whereClause}
      ORDER BY periodo_mes DESC
    `;
    return queryBigQuery(sql, params);
  }

  /**
   * Consulta la matriz de desglose por categoría y subcategoría.
   */
  async getExpensesByCategory(periodoMes?: string, tipoMovimiento?: string): Promise<any[]> {
    const whereConditions: string[] = ['WHERE TRUE'];
    const params: Record<string, any> = {};

    if (periodoMes) {
      whereConditions.push('periodo_mes = @periodoMes');
      params.periodoMes = periodoMes;
    }

    if (tipoMovimiento && tipoMovimiento !== 'todos') {
      whereConditions.push('tipo_movimiento = @tipoMovimiento');
      params.tipoMovimiento = tipoMovimiento;
    }

    const sql = `
      SELECT 
        periodo_mes,
        tipo_movimiento,
        nombre_categoria,
        nombre_subcategoria,
        CAST(total_monto AS FLOAT64) AS total_monto,
        cantidad_movimientos,
        CAST(ticket_promedio AS FLOAT64) AS ticket_promedio
      FROM ${VW_CATEGORIAS}
      ${whereConditions.join(' AND ')}
      ORDER BY total_monto DESC
    `;
    return queryBigQuery(sql, params);
  }

  /**
   * Consulta la auditoría de descalces entre fecha de compra y fecha de cartola.
   */
  async getDateMismatches(): Promise<any[]> {
    const sql = `
      SELECT 
        id_transaccion,
        tipo_movimiento,
        detalle,
        CAST(monto AS FLOAT64) AS monto,
        CAST(fecha_registro AS STRING) AS fecha_registro,
        CAST(fecha_contable AS STRING) AS fecha_contable,
        dias_diferencia_cartola,
        periodo_registro,
        periodo_contable,
        cruza_mes_calendario
      FROM ${VW_DESCALCES}
      ORDER BY dias_diferencia_cartola DESC, fecha_contable DESC
      LIMIT 100
    `;
    return queryBigQuery(sql);
  }

  /**
   * Dispara el procedimiento almacenado para generar y materializar el snapshot mensual.
   */
  async generateMonthlySnapshot(periodoMes: string, criterioFecha = 'contable'): Promise<{ success: boolean; periodoMes: string; criterioFecha: string }> {
    const sql = `CALL ${PROC_SNAPSHOT}(@periodoMes, @criterioFecha)`;
    await queryBigQuery(sql, { periodoMes, criterioFecha });
    return { success: true, periodoMes, criterioFecha };
  }
}

export const analyticsService = new AnalyticsService();
