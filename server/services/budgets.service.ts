import { queryBigQuery, getTablePath } from '../config/bigquery';
import { BudgetEntity, BudgetInputItem } from '../types/entities';

const TABLE = getTablePath('fact_presupuestos_mensuales');

export class BudgetsService {
  /**
   * Normaliza un mes ('YYYY-MM' o 'YYYY-MM-DD') al primer día del mes ('YYYY-MM-01')
   */
  public normalizeMonthDate(input?: string): string {
    if (!input || !input.trim()) {
      const now = new Date();
      const y = now.getFullYear();
      const m = String(now.getMonth() + 1).padStart(2, '0');
      return `${y}-${m}-01`;
    }
    const clean = input.trim().split('T')[0];
    const parts = clean.split('-');
    if (parts.length >= 2) {
      const year = parts[0].padStart(4, '0');
      const month = parts[1].padStart(2, '0');
      return `${year}-${month}-01`;
    }
    return clean;
  }

  private mapToDto(row: any) {
    if (!row) return null;
    const rawDate = typeof row.periodo_mes === 'object' ? row.periodo_mes?.value : row.periodo_mes;
    const rawUpdated = typeof row.fecha_actualizacion === 'object' ? row.fecha_actualizacion?.value : row.fecha_actualizacion;
    return {
      periodoMes: String(rawDate || ''),
      yearMonth: String(rawDate || '').slice(0, 7),
      categoria: row.categoria,
      subcategoria: row.subcategoria,
      version: Number(row.version || 1),
      montoPresupuesto: Number(row.monto_presupuesto || 0),
      esVersionActiva: Boolean(row.es_version_activa),
      fechaActualizacion: rawUpdated ? String(rawUpdated) : undefined,
      // Snake_case compatibility
      periodo_mes: String(rawDate || ''),
      monto_presupuesto: Number(row.monto_presupuesto || 0),
      es_version_activa: Boolean(row.es_version_activa),
      fecha_actualizacion: rawUpdated ? String(rawUpdated) : undefined,
    };
  }

  /**
   * Obtiene los presupuestos de un mes específico con poda de partición por periodo_mes
   */
  async getByMonth(monthOrDate: string, includeHistory = false): Promise<any[]> {
    const periodoMes = this.normalizeMonthDate(monthOrDate);

    const sql = includeHistory
      ? `
        SELECT
          CAST(periodo_mes AS STRING) AS periodo_mes,
          categoria,
          subcategoria,
          CAST(version AS INT64) AS version,
          CAST(monto_presupuesto AS FLOAT64) AS monto_presupuesto,
          es_version_activa,
          CAST(fecha_actualizacion AS STRING) AS fecha_actualizacion
        FROM ${TABLE}
        WHERE periodo_mes = DATE(@periodoMes)
        ORDER BY categoria ASC, subcategoria ASC, version DESC
      `
      : `
        SELECT
          CAST(periodo_mes AS STRING) AS periodo_mes,
          categoria,
          subcategoria,
          CAST(version AS INT64) AS version,
          CAST(monto_presupuesto AS FLOAT64) AS monto_presupuesto,
          es_version_activa,
          CAST(fecha_actualizacion AS STRING) AS fecha_actualizacion
        FROM ${TABLE}
        WHERE periodo_mes = DATE(@periodoMes)
          AND es_version_activa = TRUE
        QUALIFY ROW_NUMBER() OVER(
          PARTITION BY categoria, subcategoria
          ORDER BY version DESC, fecha_actualizacion DESC
        ) = 1
        ORDER BY categoria ASC, subcategoria ASC
      `;

    const rows = await queryBigQuery<BudgetEntity>(sql, { periodoMes });
    return rows.map(r => this.mapToDto(r));
  }

  /**
   * Inserta o actualiza presupuestos por subcategoría para un mes dado,
   * incrementando versión y desactivando la versión previa cuando cambia el monto.
   */
  async upsertBatch(
    monthOrDate: string,
    items: BudgetInputItem[]
  ): Promise<{ updatedCount: number; createdCount: number; periodoMes: string; data: any[] }> {
    const periodoMes = this.normalizeMonthDate(monthOrDate);

    if (!Array.isArray(items) || items.length === 0) {
      const current = await this.getByMonth(periodoMes);
      return { updatedCount: 0, createdCount: 0, periodoMes, data: current };
    }

    // 1. Obtener estado actual e historial máximo de versión en la partición del mes
    const existingSql = `
      SELECT
        categoria,
        subcategoria,
        MAX(CAST(version AS INT64)) AS max_version,
        MAX(IF(es_version_activa, CAST(monto_presupuesto AS FLOAT64), NULL)) AS active_monto,
        COUNTIF(es_version_activa) AS active_count
      FROM ${TABLE}
      WHERE periodo_mes = DATE(@periodoMes)
      GROUP BY categoria, subcategoria
    `;

    const existingRows = await queryBigQuery<{
      categoria: string;
      subcategoria: string;
      max_version: number;
      active_monto: number | null;
      active_count: number;
    }>(existingSql, { periodoMes });

    const existingMap = new Map<
      string,
      { maxVersion: number; activeMonto: number | null; hasActive: boolean }
    >();

    for (const r of existingRows) {
      const key = `${r.categoria.trim()}||${r.subcategoria.trim()}`;
      existingMap.set(key, {
        maxVersion: Number(r.max_version || 0),
        activeMonto: r.active_monto !== null && r.active_monto !== undefined ? Number(r.active_monto) : null,
        hasActive: Number(r.active_count || 0) > 0,
      });
    }

    // Deduplicar items de entrada por (categoria, subcategoria)
    const dedupedInput = new Map<string, { categoria: string; subcategoria: string; monto: number }>();
    for (const item of items) {
      const cat = (item.categoria || '').trim();
      const sub = (item.subcategoria || '').trim();
      if (!cat || !sub) continue;
      const monto = Math.max(0, Math.round(Number(item.montoPresupuesto) || 0));
      dedupedInput.set(`${cat}||${sub}`, { categoria: cat, subcategoria: sub, monto });
    }

    const keysToDeactivate: string[] = [];
    const rowsToInsert: Array<{
      categoria: string;
      subcategoria: string;
      version: number;
      monto: number;
    }> = [];

    let createdCount = 0;
    let updatedCount = 0;

    for (const [key, item] of dedupedInput.entries()) {
      const existing = existingMap.get(key);
      if (!existing) {
        // Solo insertar nuevas subcategorías si tienen monto > 0
        if (item.monto > 0) {
          rowsToInsert.push({
            categoria: item.categoria,
            subcategoria: item.subcategoria,
            version: 1,
            monto: item.monto,
          });
          createdCount++;
        }
      } else {
        const currentMonto = existing.activeMonto !== null ? Math.round(existing.activeMonto) : -1;
        if (currentMonto !== item.monto) {
          if (existing.hasActive) {
            keysToDeactivate.push(key);
          }
          rowsToInsert.push({
            categoria: item.categoria,
            subcategoria: item.subcategoria,
            version: existing.maxVersion + 1,
            monto: item.monto,
          });
          updatedCount++;
        }
      }
    }

    // 2. Desactivar versiones previas que cambiaron
    if (keysToDeactivate.length > 0) {
      const deactivateSql = `
        UPDATE ${TABLE}
        SET es_version_activa = FALSE,
            fecha_actualizacion = CURRENT_TIMESTAMP()
        WHERE periodo_mes = DATE(@periodoMes)
          AND es_version_activa = TRUE
          AND CONCAT(TRIM(categoria), '||', TRIM(subcategoria)) IN UNNEST(@modifiedKeys)
      `;
      await queryBigQuery(deactivateSql, {
        periodoMes,
        modifiedKeys: keysToDeactivate,
      });
    }

    // 3. Insertar nuevas versiones activas en bloque
    if (rowsToInsert.length > 0) {
      const valuesClauses: string[] = [];
      const insertParams: Record<string, any> = { periodoMes };
      const insertTypes: Record<string, any> = { periodoMes: 'STRING' };

      rowsToInsert.forEach((row, idx) => {
        valuesClauses.push(
          `(DATE(@periodoMes), @cat_${idx}, @sub_${idx}, CAST(@ver_${idx} AS INT64), CAST(@monto_${idx} AS NUMERIC), TRUE, CURRENT_TIMESTAMP())`
        );
        insertParams[`cat_${idx}`] = row.categoria;
        insertParams[`sub_${idx}`] = row.subcategoria;
        insertParams[`ver_${idx}`] = row.version;
        insertParams[`monto_${idx}`] = row.monto;

        insertTypes[`cat_${idx}`] = 'STRING';
        insertTypes[`sub_${idx}`] = 'STRING';
        insertTypes[`ver_${idx}`] = 'INT64';
        insertTypes[`monto_${idx}`] = 'FLOAT64';
      });

      const insertSql = `
        INSERT INTO ${TABLE} (
          periodo_mes,
          categoria,
          subcategoria,
          version,
          monto_presupuesto,
          es_version_activa,
          fecha_actualizacion
        )
        VALUES ${valuesClauses.join(',\n')}
      `;

      await queryBigQuery(insertSql, insertParams, insertTypes);
    }

    const updatedData = await this.getByMonth(periodoMes);
    return {
      updatedCount,
      createdCount,
      periodoMes,
      data: updatedData,
    };
  }

  /**
   * Copia los presupuestos activos de un mes origen hacia un mes destino
   */
  async copyFromMonth(
    sourceMonth: string,
    targetMonth: string
  ): Promise<{ copiedCount: number; periodoMes: string; data: any[] }> {
    const sourceRows = await this.getByMonth(sourceMonth, false);
    const activePositive = sourceRows.filter(r => r && Number(r.montoPresupuesto) > 0);

    if (activePositive.length === 0) {
      return {
        copiedCount: 0,
        periodoMes: this.normalizeMonthDate(targetMonth),
        data: await this.getByMonth(targetMonth, false),
      };
    }

    const items: BudgetInputItem[] = activePositive.map(r => ({
      categoria: r.categoria,
      subcategoria: r.subcategoria,
      montoPresupuesto: Number(r.montoPresupuesto),
    }));

    const result = await this.upsertBatch(targetMonth, items);
    return {
      copiedCount: result.createdCount + result.updatedCount,
      periodoMes: result.periodoMes,
      data: result.data,
    };
  }
}

export const budgetsService = new BudgetsService();
