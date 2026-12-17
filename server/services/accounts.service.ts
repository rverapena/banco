import { queryBigQuery, getTablePath } from '../config/bigquery';
import { BankAccountEntity } from '../types/entities';
import crypto from 'crypto';

const TABLE = getTablePath('dim_bancos_cuentas');
const TX_TABLE = getTablePath('fact_transacciones');

export class AccountsService {
  private mapToDto(row: any): any {
    if (!row) return null;
    return {
      id: row.id_cuenta,
      bankName: row.nombre_banco,
      accountType: row.tipo_cuenta,
      accountNumber: row.numero_cuenta,
      accountName: row.nombre_cuenta,
      currency: row.moneda || 'CLP',
      initialBalance: Number(row.saldo_inicial || 0),
      color: row.color_hex || '#3b82f6',
      icon: row.icono || 'Landmark',
      isFavorite: Boolean(row.es_favorita),
      overdraftLimit: Number(row.cupo_sobregiro || 0),
      associatedProducts: row.productos_asociados || [],
      esta_activa: row.esta_activa ?? true,
      // Snake_case support
      id_cuenta: row.id_cuenta,
      nombre_banco: row.nombre_banco,
      nombre_cuenta: row.nombre_cuenta,
      tipo_cuenta: row.tipo_cuenta,
      numero_cuenta: row.numero_cuenta,
      saldo_inicial: Number(row.saldo_inicial || 0),
      color_hex: row.color_hex,
      icono: row.icono,
      es_favorita: Boolean(row.es_favorita),
      cupo_sobregiro: Number(row.cupo_sobregiro || 0),
      productos_asociados: row.productos_asociados || [],
    };
  }

  /**
   * Obtiene todas las cuentas bancarias (por defecto sólo las activas).
   */
  async getAll(includeInactive = false): Promise<any[]> {
    const whereClause = includeInactive ? 'WHERE TRUE' : 'WHERE esta_activa = TRUE';
    const sql = `
      SELECT 
        id_cuenta,
        nombre_banco,
        nombre_cuenta,
        tipo_cuenta,
        numero_cuenta,
        moneda,
        CAST(saldo_inicial AS FLOAT64) AS saldo_inicial,
        color_hex,
        icono,
        es_favorita,
        productos_asociados,
        CAST(cupo_sobregiro AS FLOAT64) AS cupo_sobregiro,
        esta_activa,
        CAST(fecha_creacion AS STRING) AS fecha_creacion,
        CAST(fecha_actualizacion AS STRING) AS fecha_actualizacion
      FROM ${TABLE}
      ${whereClause}
      ORDER BY es_favorita DESC, nombre_banco ASC, nombre_cuenta ASC
    `;
    const rows = await queryBigQuery<BankAccountEntity>(sql);
    return rows.map(r => this.mapToDto(r));
  }

  /**
   * Obtiene una cuenta específica por ID.
   */
  async getById(id: string): Promise<any | null> {
    const sql = `
      SELECT 
        id_cuenta,
        nombre_banco,
        nombre_cuenta,
        tipo_cuenta,
        numero_cuenta,
        moneda,
        CAST(saldo_inicial AS FLOAT64) AS saldo_inicial,
        color_hex,
        icono,
        es_favorita,
        productos_asociados,
        CAST(cupo_sobregiro AS FLOAT64) AS cupo_sobregiro,
        esta_activa,
        CAST(fecha_creacion AS STRING) AS fecha_creacion,
        CAST(fecha_actualizacion AS STRING) AS fecha_actualizacion
      FROM ${TABLE}
      WHERE id_cuenta = @id
      LIMIT 1
    `;
    const rows = await queryBigQuery<BankAccountEntity>(sql, { id });
    return this.mapToDto(rows[0]);
  }

  /**
   * Obtiene el saldo actual consolidado de una cuenta calculando sus transacciones.
   */
  async getCurrentBalance(id: string): Promise<number> {
    const account = await this.getById(id);
    if (!account) throw new Error(`Cuenta no encontrada: ${id}`);

    const sql = `
      SELECT
        COALESCE(SUM(CASE 
          WHEN (tipo_movimiento = 'ingreso' AND id_cuenta_origen = @id) 
            OR (tipo_movimiento = 'transferencia' AND id_cuenta_destino = @id) THEN monto 
          WHEN (tipo_movimiento = 'egreso' AND id_cuenta_origen = @id) 
            OR (tipo_movimiento = 'transferencia' AND id_cuenta_origen = @id)
            OR (tipo_movimiento = 'credito_pago' AND id_cuenta_origen = @id) THEN -monto
          ELSE 0 
        END), 0) AS flujo_total
      FROM ${TX_TABLE}
      WHERE (id_cuenta_origen = @id OR id_cuenta_destino = @id)
        AND estado = 'vigente'
    `;
    const rows = await queryBigQuery<{ flujo_total: number }>(sql, { id });
    const flujo = rows[0]?.flujo_total || 0;
    return account.initialBalance + flujo;
  }

  /**
   * Crea una nueva cuenta bancaria.
   */
  async create(data: any): Promise<any> {
    const id = data.id || data.id_cuenta || `acc-${crypto.randomUUID()}`;
    const nombreBanco = data.nombre_banco || data.bankName || '';
    const nombreCuenta = data.nombre_cuenta || data.accountName || '';
    const tipoCuenta = data.tipo_cuenta || data.accountType || 'corriente';
    const numeroCuenta = data.numero_cuenta || data.accountNumber || '';
    const moneda = data.moneda || data.currency || 'CLP';
    const saldoInicial = Number(data.saldo_inicial ?? data.initialBalance ?? 0);
    const colorHex = data.color_hex || data.color || '#4F46E5';
    const icono = data.icono || data.icon || 'Landmark';
    const esFavorita = Boolean(data.es_favorita ?? data.isFavorite ?? false);
    const productosAsociados = Array.isArray(data.productos_asociados || data.associatedProducts)
      ? data.productos_asociados || data.associatedProducts
      : [];
    const cupoSobregiro = Number(data.cupo_sobregiro ?? data.overdraftLimit ?? 0);
    const estaActiva = Boolean(data.esta_activa ?? true);

    const sql = `
      INSERT INTO ${TABLE} (
        id_cuenta, nombre_banco, nombre_cuenta, tipo_cuenta, numero_cuenta, moneda,
        saldo_inicial, color_hex, icono, es_favorita, productos_asociados, cupo_sobregiro,
        esta_activa, fecha_creacion, fecha_actualizacion
      ) VALUES (
        @id, @nombre_banco, @nombre_cuenta, @tipo_cuenta, @numero_cuenta, @moneda,
        CAST(@saldo_inicial AS NUMERIC), @color_hex, @icono, @es_favorita, @productos_asociados,
        CAST(@cupo_sobregiro AS NUMERIC), @esta_activa, CURRENT_TIMESTAMP(), CURRENT_TIMESTAMP()
      )
    `;

    await queryBigQuery(sql, {
      id,
      nombre_banco: nombreBanco,
      nombre_cuenta: nombreCuenta,
      tipo_cuenta: tipoCuenta,
      numero_cuenta: numeroCuenta,
      moneda,
      saldo_inicial: saldoInicial,
      color_hex: colorHex,
      icono,
      es_favorita: esFavorita,
      productos_asociados: productosAsociados,
      cupo_sobregiro: cupoSobregiro,
      esta_activa: estaActiva,
    });

    const created = await this.getById(id);
    if (!created) throw new Error('Error al verificar la cuenta creada en BigQuery.');
    return created;
  }

  /**
   * Actualiza una cuenta bancaria existente.
   */
  async update(id: string, data: any): Promise<any> {
    const existing = await this.getById(id);
    if (!existing) throw new Error(`Cuenta no encontrada para actualizar: ${id}`);

    const updates: string[] = ['fecha_actualizacion = CURRENT_TIMESTAMP()'];
    const params: Record<string, any> = { id };

    const nombreBanco = data.nombre_banco || data.bankName;
    if (nombreBanco !== undefined) {
      updates.push('nombre_banco = @nombre_banco');
      params.nombre_banco = nombreBanco;
    }

    const nombreCuenta = data.nombre_cuenta || data.accountName;
    if (nombreCuenta !== undefined) {
      updates.push('nombre_cuenta = @nombre_cuenta');
      params.nombre_cuenta = nombreCuenta;
    }

    const tipoCuenta = data.tipo_cuenta || data.accountType;
    if (tipoCuenta !== undefined) {
      updates.push('tipo_cuenta = @tipo_cuenta');
      params.tipo_cuenta = tipoCuenta;
    }

    const numeroCuenta = data.numero_cuenta || data.accountNumber;
    if (numeroCuenta !== undefined) {
      updates.push('numero_cuenta = @numero_cuenta');
      params.numero_cuenta = numeroCuenta;
    }

    const saldoInicial = data.saldo_inicial !== undefined ? data.saldo_inicial : data.initialBalance;
    if (saldoInicial !== undefined) {
      updates.push('saldo_inicial = CAST(@saldo_inicial AS NUMERIC)');
      params.saldo_inicial = Number(saldoInicial);
    }

    const colorHex = data.color_hex || data.color;
    if (colorHex !== undefined) {
      updates.push('color_hex = @color_hex');
      params.color_hex = colorHex;
    }

    const icono = data.icono || data.icon;
    if (icono !== undefined) {
      updates.push('icono = @icono');
      params.icono = icono;
    }

    const esFavorita = data.es_favorita !== undefined ? data.es_favorita : data.isFavorite;
    if (esFavorita !== undefined) {
      updates.push('es_favorita = @es_favorita');
      params.es_favorita = Boolean(esFavorita);
    }

    const productosAsociados = data.productos_asociados || data.associatedProducts;
    if (productosAsociados !== undefined) {
      updates.push('productos_asociados = @productos_asociados');
      params.productos_asociados = Array.isArray(productosAsociados) ? productosAsociados : [];
    }

    const cupoSobregiro = data.cupo_sobregiro !== undefined ? data.cupo_sobregiro : data.overdraftLimit;
    if (cupoSobregiro !== undefined) {
      updates.push('cupo_sobregiro = CAST(@cupo_sobregiro AS NUMERIC)');
      params.cupo_sobregiro = Number(cupoSobregiro);
    }

    if (data.esta_activa !== undefined) {
      updates.push('esta_activa = @esta_activa');
      params.esta_activa = Boolean(data.esta_activa);
    }

    const sql = `
      UPDATE ${TABLE}
      SET ${updates.join(', ')}
      WHERE id_cuenta = @id
    `;

    await queryBigQuery(sql, params);
    const updated = await this.getById(id);
    return updated!;
  }

  /**
   * Elimina una cuenta (Soft Delete por defecto).
   */
  async delete(id: string, forceHardDelete = false): Promise<{ id: string; deleted: boolean; mode: string }> {
    const existing = await this.getById(id);
    if (!existing) throw new Error(`Cuenta no encontrada para eliminar: ${id}`);

    if (forceHardDelete) {
      const sql = `DELETE FROM ${TABLE} WHERE id_cuenta = @id`;
      await queryBigQuery(sql, { id });
      return { id, deleted: true, mode: 'hard_delete' };
    } else {
      const sql = `
        UPDATE ${TABLE} 
        SET esta_activa = FALSE, fecha_actualizacion = CURRENT_TIMESTAMP() 
        WHERE id_cuenta = @id
      `;
      await queryBigQuery(sql, { id });
      return { id, deleted: true, mode: 'soft_delete' };
    }
  }
}

export const accountsService = new AccountsService();
