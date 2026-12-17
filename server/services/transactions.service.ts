import { queryBigQuery, getTablePath, GCP_PROJECT_ID, BIGQUERY_DATASET } from '../config/bigquery';
import { TransactionEntity, TransactionFilterParams } from '../types/entities';
import crypto from 'crypto';

const TABLE = getTablePath('fact_transacciones');
const PROCEDURE_UPSERT = `\`${GCP_PROJECT_ID}.${BIGQUERY_DATASET}.sp_upsert_transaccion\``;
export const LAZY_RECEIPT_MARKER = '__LAZY_RECEIPT__';

export class TransactionsService {
  private mapToDto(row: any): any {
    if (!row) return null;
    return {
      id: row.id_transaccion,
      movementType: row.tipo_movimiento,
      accountId: row.id_cuenta_origen,
      destinationAccountId: row.id_cuenta_destino,
      creditCardId: row.id_tarjeta_credito,
      monto: Number(row.monto || 0),
      tipoImputacion: row.id_imputacion,
      categoria: row.nombre_categoria,
      subcategoria: row.nombre_subcategoria,
      fechaRegistro: typeof row.fecha_registro === 'object' ? row.fecha_registro?.value : row.fecha_registro,
      horaRegistro: typeof row.hora_registro === 'object' ? row.hora_registro?.value : row.hora_registro,
      fechaContable: typeof row.fecha_contable === 'object' ? row.fecha_contable?.value : row.fecha_contable,
      detalle: row.detalle,
      comprobanteUrl: row.comprobante_url,
      comprobanteNombre: row.comprobante_nombre,
      estado: row.estado,
      cuotas: row.cuota_actual ? { actual: Number(row.cuota_actual), total: Number(row.cuotas_totales || row.cuota_actual) } : undefined,
      createdAt: typeof row.fecha_creacion_registro === 'object' ? row.fecha_creacion_registro?.value : row.fecha_creacion_registro,
      // Snake_case support
      id_transaccion: row.id_transaccion,
      tipo_movimiento: row.tipo_movimiento,
      id_cuenta_origen: row.id_cuenta_origen,
      id_cuenta_destino: row.id_cuenta_destino,
      id_tarjeta_credito: row.id_tarjeta_credito,
      id_imputacion: row.id_imputacion,
      nombre_categoria: row.nombre_categoria,
      nombre_subcategoria: row.nombre_subcategoria,
      fecha_registro: row.fecha_registro,
      hora_registro: row.hora_registro,
      fecha_contable: row.fecha_contable,
      comprobante_nombre: row.comprobante_nombre,
      cuota_actual: row.cuota_actual,
      cuotas_totales: row.cuotas_totales,
    };
  }

  /**
   * Obtiene movimientos con filtros optimizados para poda de particiones.
   */
  async getAll(filters: TransactionFilterParams = {}): Promise<{ total: number; data: any[] }> {
    const whereConditions: string[] = ['WHERE TRUE'];
    const params: Record<string, any> = {};

    const dateCol = filters.dateField === 'fecha_registro' ? 'fecha_registro' : 'fecha_contable';

    if (filters.startDate) {
      whereConditions.push(`${dateCol} >= DATE(@startDate)`);
      params.startDate = filters.startDate;
    }

    if (filters.endDate) {
      whereConditions.push(`${dateCol} <= DATE(@endDate)`);
      params.endDate = filters.endDate;
    }

    if (filters.tipoMovimiento) {
      whereConditions.push('tipo_movimiento = @tipoMovimiento');
      params.tipoMovimiento = filters.tipoMovimiento;
    }

    if (filters.accountId) {
      whereConditions.push('(id_cuenta_origen = @accountId OR id_cuenta_destino = @accountId)');
      params.accountId = filters.accountId;
    }

    if (filters.creditCardId) {
      whereConditions.push('id_tarjeta_credito = @creditCardId');
      params.creditCardId = filters.creditCardId;
    }

    if (filters.categoria) {
      whereConditions.push('nombre_categoria = @categoria');
      params.categoria = filters.categoria;
    }

    if (filters.estado) {
      whereConditions.push('estado = @estado');
      params.estado = filters.estado;
    }

    if (filters.search) {
      whereConditions.push('LOWER(detalle) LIKE LOWER(@search)');
      params.search = `%${filters.search}%`;
    }

    const whereClause = whereConditions.join(' AND ');

    const limit = Math.min(Math.max(filters.limit || 50, 1), 500);
    const offset = Math.max(filters.offset || 0, 0);

    const sortDir = (filters.sortOrder && filters.sortOrder.toUpperCase() === 'ASC') ? 'ASC' : 'DESC';

    // Consulta unificada (1 solo viaje a BigQuery) y sin transferir Base64 pesados en listados
    const querySql = `
      WITH deduplicated AS (
        SELECT 
          id_transaccion,
          tipo_movimiento,
          id_cuenta_origen,
          id_cuenta_destino,
          id_tarjeta_credito,
          CAST(monto AS FLOAT64) AS monto,
          id_imputacion,
          nombre_categoria,
          nombre_subcategoria,
          CAST(fecha_registro AS STRING) AS fecha_registro,
          CAST(hora_registro AS STRING) AS hora_registro,
          CAST(fecha_contable AS STRING) AS fecha_contable,
          detalle,
          CASE
            WHEN STARTS_WITH(comprobante_url, 'data:') THEN '${LAZY_RECEIPT_MARKER}'
            ELSE comprobante_url
          END AS comprobante_url,
          comprobante_nombre,
          estado,
          cuota_actual,
          cuotas_totales,
          CAST(fecha_creacion_registro AS STRING) AS fecha_creacion_registro,
          CAST(fecha_actualizacion_registro AS STRING) AS fecha_actualizacion_registro
        FROM ${TABLE}
        ${whereClause}
        QUALIFY ROW_NUMBER() OVER(
          PARTITION BY id_transaccion 
          ORDER BY fecha_actualizacion_registro DESC, fecha_creacion_registro DESC
        ) = 1
      )
      SELECT *, COUNT(*) OVER() AS total_count
      FROM deduplicated
      ORDER BY ${dateCol} ${sortDir}, hora_registro ${sortDir}, id_transaccion ${sortDir}
      LIMIT ${limit} OFFSET ${offset}
    `;

    const rawRows = await queryBigQuery<TransactionEntity & { total_count?: number }>(querySql, params);
    let total = rawRows.length > 0 ? Number(rawRows[0]?.total_count || rawRows.length) : 0;

    if (rawRows.length === 0 && offset > 0) {
      const countSql = `
        SELECT COUNT(DISTINCT id_transaccion) AS total
        FROM ${TABLE}
        ${whereClause}
      `;
      const countResult = await queryBigQuery<{ total: number }>(countSql, params);
      total = Number(countResult[0]?.total || 0);
    }

    const data = rawRows.map(r => this.mapToDto(r));
    return { total, data };
  }

  /**
   * Obtiene una transacción por su ID (buscando la fecha contable para optimización).
   */
  async getById(id: string, fechaContable?: string): Promise<any | null> {
    let partitionFilter = '';
    const params: Record<string, any> = { id };

    if (fechaContable) {
      partitionFilter = 'AND fecha_contable = DATE(@fechaContable)';
      params.fechaContable = fechaContable;
    }

    const sql = `
      SELECT 
        id_transaccion,
        tipo_movimiento,
        id_cuenta_origen,
        id_cuenta_destino,
        id_tarjeta_credito,
        CAST(monto AS FLOAT64) AS monto,
        id_imputacion,
        nombre_categoria,
        nombre_subcategoria,
        CAST(fecha_registro AS STRING) AS fecha_registro,
        CAST(hora_registro AS STRING) AS hora_registro,
        CAST(fecha_contable AS STRING) AS fecha_contable,
        detalle,
        comprobante_url,
        comprobante_nombre,
        estado,
        cuota_actual,
        cuotas_totales,
        CAST(fecha_creacion_registro AS STRING) AS fecha_creacion_registro,
        CAST(fecha_actualizacion_registro AS STRING) AS fecha_actualizacion_registro
      FROM ${TABLE}
      WHERE id_transaccion = @id
      ${partitionFilter}
      ORDER BY fecha_actualizacion_registro DESC, fecha_creacion_registro DESC
      LIMIT 1
    `;

    const rows = await queryBigQuery<TransactionEntity>(sql, params);
    return this.mapToDto(rows[0]);
  }

  /**
   * Inserción o actualización idempotente mediante el procedimiento canónico sp_upsert_transaccion.
   */
  async upsert(data: any): Promise<any> {
    const id = data.id || data.id_transaccion || `tx-${crypto.randomUUID()}`;
    const tipoMovimiento = data.movementType || data.tipo_movimiento;
    const idCuentaOrigen = data.accountId || data.id_cuenta_origen || null;
    const idCuentaDestino = data.destinationAccountId || data.id_cuenta_destino || null;
    const idTarjetaCredito = data.creditCardId || data.id_tarjeta_credito || null;
    const monto = Number(data.monto || 0);
    const idImputacion = data.tipoImputacion || data.id_imputacion || null;
    const categoria = data.categoria || data.nombre_categoria;
    const idCategoria = data.categoryId || data.id_categoria || (categoria ? `cat-${categoria.toLowerCase().replace(/[^a-z0-9]/g, '-')}` : null);
    const subcategoria = data.subcategoria || data.nombre_subcategoria || '';
    const fechaRegistro = data.fechaRegistro || data.fecha_registro;
    const rawHora = data.horaRegistro || data.hora_registro;
    const hora = rawHora ? (rawHora.length === 5 ? `${rawHora}:00` : rawHora) : null;
    const fechaContable = data.fechaContable || data.fecha_contable;
    const detalle = data.detalle || '';
    let comprobanteUrl = data.comprobanteUrl !== undefined ? data.comprobanteUrl : (data.comprobante_url !== undefined ? data.comprobante_url : null);
    const comprobanteNombre = data.comprobanteNombre || data.comprobante_nombre || null;
    const estado = data.estado || 'vigente';
    const cuotaActual = Number(data.cuotas?.actual || data.cuota_actual || 0) || null;
    const cuotasTotales = Number(data.cuotas?.total || data.cuotas_totales || 0) || null;

    // Si la fecha contable cambió respecto al registro existente en BigQuery, eliminar la partición anterior
    // Y si el cliente envió el marcador lazy (__LAZY_RECEIPT__), preservar el Base64 original almacenado en BigQuery
    try {
      const existing = await this.getById(id);
      if (comprobanteUrl === LAZY_RECEIPT_MARKER || comprobanteUrl === undefined) {
        comprobanteUrl = existing?.comprobanteUrl || null;
      }
      const existingDate = existing?.fechaContable || existing?.fecha_contable;
      if (existingDate && existingDate !== fechaContable) {
        await this.delete(id, existingDate);
      }
    } catch (checkErr) {
      if (comprobanteUrl === LAZY_RECEIPT_MARKER) {
        comprobanteUrl = null;
      }
      console.warn(`[TransactionsService] No se pudo verificar o purgar partición previa para ${id}:`, checkErr);
    }

    // Invocación al Stored Procedure canónico sp_upsert_transaccion (19 parámetros)
    const sql = `
      CALL ${PROCEDURE_UPSERT}(
        @id_transaccion,
        @tipo_movimiento,
        @id_cuenta_origen,
        @id_cuenta_destino,
        @id_tarjeta_credito,
        CAST(@monto AS NUMERIC),
        @id_imputacion,
        @id_categoria,
        @nombre_categoria,
        @nombre_subcategoria,
        DATE(@fecha_registro),
        ${hora ? `TIME '${hora}'` : 'CAST(NULL AS TIME)'},
        DATE(@fecha_contable),
        @detalle,
        @comprobante_url,
        @comprobante_nombre,
        @estado,
        CAST(@cuota_actual AS INT64),
        CAST(@cuotas_totales AS INT64)
      )
    `;

    await queryBigQuery(
      sql,
      {
        id_transaccion: id,
        tipo_movimiento: tipoMovimiento,
        id_cuenta_origen: idCuentaOrigen,
        id_cuenta_destino: idCuentaDestino,
        id_tarjeta_credito: idTarjetaCredito,
        monto,
        id_imputacion: idImputacion,
        id_categoria: idCategoria,
        nombre_categoria: categoria,
        nombre_subcategoria: subcategoria,
        fecha_registro: fechaRegistro,
        fecha_contable: fechaContable,
        detalle,
        comprobante_url: comprobanteUrl,
        comprobante_nombre: comprobanteNombre,
        estado,
        cuota_actual: cuotaActual,
        cuotas_totales: cuotasTotales,
      },
      {
        id_transaccion: 'STRING',
        tipo_movimiento: 'STRING',
        id_cuenta_origen: 'STRING',
        id_cuenta_destino: 'STRING',
        id_tarjeta_credito: 'STRING',
        monto: 'FLOAT64',
        id_imputacion: 'STRING',
        id_categoria: 'STRING',
        nombre_categoria: 'STRING',
        nombre_subcategoria: 'STRING',
        fecha_registro: 'STRING',
        fecha_contable: 'STRING',
        detalle: 'STRING',
        comprobante_url: 'STRING',
        comprobante_nombre: 'STRING',
        estado: 'STRING',
        cuota_actual: 'INT64',
        cuotas_totales: 'INT64',
      }
    );

    const saved = await this.getById(id, fechaContable);
    if (!saved) throw new Error('Error al recuperar la transacción guardada en BigQuery');
    return saved;
  }

  /**
   * Alterna el estado entre 'vigente' y 'borrador'.
   */
  async toggleStatus(id: string, fechaContable?: string): Promise<any> {
    const existing = await this.getById(id, fechaContable);
    if (!existing) throw new Error(`Transacción no encontrada: ${id}`);

    const newStatus = existing.estado === 'vigente' ? 'borrador' : 'vigente';
    const targetDate = existing.fechaContable || existing.fecha_contable;

    const sql = `
      UPDATE ${TABLE}
      SET estado = @newStatus, fecha_actualizacion_registro = CURRENT_TIMESTAMP()
      WHERE id_transaccion = @id AND fecha_contable = DATE(@targetDate)
    `;

    await queryBigQuery(sql, { id, newStatus, targetDate });
    return (await this.getById(id, targetDate))!;
  }

  /**
   * Eliminación segura con poda de partición obligatoria (Partition Pruning).
   */
  async delete(id: string, fechaContableParam?: string): Promise<{ id: string; deleted: boolean; partitionDate: string }> {
    let partitionDate = fechaContableParam;

    if (!partitionDate) {
      const existing = await this.getById(id);
      if (!existing) {
        throw new Error(`Transacción no encontrada para eliminar: ${id}`);
      }
      partitionDate = existing.fechaContable || existing.fecha_contable;
      if (!partitionDate) {
        throw new Error(`No se pudo determinar la fecha contable para la transacción: ${id}`);
      }
    }

    const sql = `
      DELETE FROM ${TABLE}
      WHERE id_transaccion = @id AND fecha_contable = DATE(@partitionDate)
    `;

    await queryBigQuery(sql, { id, partitionDate });
    return { id, deleted: true, partitionDate: partitionDate! };
  }
}

export const transactionsService = new TransactionsService();
