import { queryBigQuery, getTablePath } from '../config/bigquery';
import { ImputationEntity } from '../types/entities';
import crypto from 'crypto';

const TABLE = getTablePath('dim_tipos_imputacion');

export class ImputationsService {
  private mapToDto(row: any): any {
    if (!row) return null;
    return {
      id: row.id_imputacion,
      name: row.nombre_imputacion,
      type: row.tipo_flujo,
      icon: row.icono || 'Tag',
      description: row.descripcion || '',
      isFavorite: Boolean(row.es_favorita),
      // Snake_case support
      id_imputacion: row.id_imputacion,
      nombre_imputacion: row.nombre_imputacion,
      tipo_flujo: row.tipo_flujo,
      icono: row.icono,
      descripcion: row.descripcion,
      es_favorita: Boolean(row.es_favorita),
    };
  }

  async getAll(tipoFlujo?: string): Promise<any[]> {
    let whereClause = 'WHERE TRUE';
    const params: Record<string, any> = {};

    if (tipoFlujo && tipoFlujo !== 'todos') {
      whereClause = 'WHERE tipo_flujo = @tipoFlujo OR tipo_flujo = "ambos"';
      params.tipoFlujo = tipoFlujo;
    }

    const sql = `
      SELECT 
        id_imputacion,
        nombre_imputacion,
        tipo_flujo,
        icono,
        descripcion,
        es_favorita,
        CAST(fecha_creacion AS STRING) AS fecha_creacion,
        CAST(fecha_actualizacion AS STRING) AS fecha_actualizacion
      FROM ${TABLE}
      ${whereClause}
      ORDER BY es_favorita DESC, nombre_imputacion ASC
    `;
    const rows = await queryBigQuery<ImputationEntity>(sql, params);
    if (rows.length === 0 && !tipoFlujo) {
      await this.seedDefaults();
      const recheck = await queryBigQuery<ImputationEntity>(sql, params);
      return recheck.map(r => this.mapToDto(r));
    }
    return rows.map(r => this.mapToDto(r));
  }

  async seedDefaults(): Promise<number> {
    const checkSql = `SELECT COUNT(1) AS cnt FROM ${TABLE}`;
    const cntRes = await queryBigQuery<{ cnt: number }>(checkSql);
    if (Number(cntRes[0]?.cnt || 0) > 0) return 0;

    const defaultImps = [
      { id: 'transferencia_recibida', name: 'Transferencia Electrónica Recibida', type: 'ingreso', icon: 'ArrowDownLeft', desc: 'Abonos y transferencias entrantes de terceros o clientes', fav: false },
      { id: 'abono_sueldo', name: 'Abono Remuneración / Sueldo', type: 'ingreso', icon: 'Briefcase', desc: 'Depósito mensual de salario o remuneraciones', fav: false },
      { id: 'deposito_efectivo', name: 'Depósito en Efectivo por Caja/Cajero', type: 'ingreso', icon: 'Banknote', desc: 'Abono presencial en sucursal o cajero automático', fav: false },
      { id: 'deposito_cheque', name: 'Depósito con Cheque', type: 'ingreso', icon: 'FileText', desc: 'Abono mediante documento cheque en custodia o cámara', fav: false },
      { id: 'reembolso', name: 'Reembolso / Devolución', type: 'ingreso', icon: 'RotateCcw', desc: 'Devolución de compras o reembolsos de seguros médicos', fav: false },
      { id: 'intereses_inversion', name: 'Rentas / Intereses de Inversión', type: 'ingreso', icon: 'TrendingUp', desc: 'Ganancias de depósitos a plazo, fondos mutuos o dividendos', fav: false },
      { id: 'otro_ingreso', name: 'Otro Abono Bancario', type: 'ingreso', icon: 'Plus', desc: 'Otros abonos o ingresos en cuenta', fav: false },
      { id: 'tarjeta_debito', name: 'Tarjeta de Débito', type: 'egreso', icon: 'CreditCard', desc: 'Compras y pagos con tarjeta de débito presencial o Redcompra', fav: false },
      { id: 'transferencia_emitida', name: 'Transferencia Electrónica Emitida', type: 'egreso', icon: 'ArrowUpRight', desc: 'Transferencias interbancarias hacia terceros o cuentas externas', fav: false },
      { id: 'cargo_cuenta_corriente', name: 'Cargo Automático Cta. Cte. (PAC / PAT)', type: 'egreso', icon: 'Repeat', desc: 'Cobros bancarios por PAC, dividendos o pagos automáticos', fav: false },
      { id: 'pago_servicios', name: 'Pago de Servicios / Cuentas', type: 'egreso', icon: 'FileText', desc: 'Pago de servicios básicos y suministros (luz, agua, gas, telco)', fav: false },
      { id: 'giro_cajero', name: 'Giro / Retiro en Cajero Automático', type: 'egreso', icon: 'Banknote', desc: 'Retiros de efectivo en cajeros automáticos (ATM)', fav: false },
      { id: 'comision_banco', name: 'Comisión / Cargo de Mantención', type: 'egreso', icon: 'Building2', desc: 'Comisiones de mantención mensual de cuenta corriente o cheques', fav: false },
      { id: 'cheque_cobrado', name: 'Cheque Cobrado', type: 'egreso', icon: 'FileText', desc: 'Cheques girados y cobrados por ventanilla bancaria', fav: false },
      { id: 'otro_egreso', name: 'Otro Cargo', type: 'egreso', icon: 'ArrowUpRight', desc: 'Otros cobros varios debitados en la cartola', fav: false },
      { id: 'tarjeta_credito', name: 'Tarjeta de Crédito', type: 'egreso', icon: 'CreditCard', desc: 'Consumos y compras con línea de tarjeta de crédito', fav: false },
    ];

    for (const imp of defaultImps) {
      const insertSql = `
        INSERT INTO ${TABLE} (
          id_imputacion, nombre_imputacion, tipo_flujo, icono, descripcion,
          es_favorita, fecha_creacion, fecha_actualizacion
        ) VALUES (
          @id, @nombre, @tipo, @icono, @desc,
          @fav, CURRENT_TIMESTAMP(), CURRENT_TIMESTAMP()
        )
      `;
      await queryBigQuery(insertSql, {
        id: imp.id,
        nombre: imp.name,
        tipo: imp.type,
        icono: imp.icon,
        desc: imp.desc,
        fav: imp.fav,
      });
    }
    return defaultImps.length;
  }

  async getById(id: string): Promise<any | null> {
    const sql = `
      SELECT 
        id_imputacion,
        nombre_imputacion,
        tipo_flujo,
        icono,
        descripcion,
        es_favorita,
        CAST(fecha_creacion AS STRING) AS fecha_creacion,
        CAST(fecha_actualizacion AS STRING) AS fecha_actualizacion
      FROM ${TABLE}
      WHERE id_imputacion = @id
      LIMIT 1
    `;
    const rows = await queryBigQuery<ImputationEntity>(sql, { id });
    return this.mapToDto(rows[0]);
  }

  async create(data: any): Promise<any> {
    const id = data.id_imputacion || data.id || `imp-${crypto.randomUUID()}`;
    const nombreImputacion = data.nombre_imputacion || data.name;
    const tipoFlujo = data.tipo_flujo || data.type || 'egreso';
    const icono = data.icono || data.icon || 'Tag';
    const descripcion = data.descripcion ?? data.description ?? '';
    const esFavorita = Boolean(data.es_favorita ?? data.isFavorite ?? false);

    const sql = `
      INSERT INTO ${TABLE} (
        id_imputacion, nombre_imputacion, tipo_flujo, icono, descripcion,
        es_favorita, fecha_creacion, fecha_actualizacion
      ) VALUES (
        @id, @nombre_imputacion, @tipo_flujo, @icono, @descripcion,
        @es_favorita, CURRENT_TIMESTAMP(), CURRENT_TIMESTAMP()
      )
    `;

    await queryBigQuery(sql, {
      id,
      nombre_imputacion: nombreImputacion,
      tipo_flujo: tipoFlujo,
      icono,
      descripcion,
      es_favorita: esFavorita,
    });

    const created = await this.getById(id);
    if (!created) throw new Error('Error al verificar medio de imputación creado en BigQuery.');
    return created;
  }

  async update(id: string, data: any): Promise<any> {
    const existing = await this.getById(id);
    if (!existing) throw new Error(`Medio de imputación no encontrado: ${id}`);

    const updates: string[] = ['fecha_actualizacion = CURRENT_TIMESTAMP()'];
    const params: Record<string, any> = { id };

    const nombreImputacion = data.nombre_imputacion ?? data.name;
    if (nombreImputacion !== undefined) {
      updates.push('nombre_imputacion = @nombre_imputacion');
      params.nombre_imputacion = nombreImputacion;
    }
    const tipoFlujo = data.tipo_flujo ?? data.type;
    if (tipoFlujo !== undefined) {
      updates.push('tipo_flujo = @tipo_flujo');
      params.tipo_flujo = tipoFlujo;
    }
    const icono = data.icono ?? data.icon;
    if (icono !== undefined) {
      updates.push('icono = @icono');
      params.icono = icono;
    }
    const descripcion = data.descripcion ?? data.description;
    if (descripcion !== undefined) {
      updates.push('descripcion = @descripcion');
      params.descripcion = descripcion;
    }
    const esFavorita = data.es_favorita ?? data.isFavorite;
    if (esFavorita !== undefined) {
      updates.push('es_favorita = @es_favorita');
      params.es_favorita = Boolean(esFavorita);
    }

    const sql = `
      UPDATE ${TABLE}
      SET ${updates.join(', ')}
      WHERE id_imputacion = @id
    `;

    await queryBigQuery(sql, params);
    const updated = await this.getById(id);
    return updated!;
  }

  async delete(id: string): Promise<{ id: string; deleted: boolean }> {
    const existing = await this.getById(id);
    if (!existing) throw new Error(`Medio de imputación no encontrado para eliminar: ${id}`);

    const sql = `DELETE FROM ${TABLE} WHERE id_imputacion = @id`;
    await queryBigQuery(sql, { id });
    return { id, deleted: true };
  }
}

export const imputationsService = new ImputationsService();
