import { queryBigQuery, getTablePath } from '../config/bigquery';
import { CreditCardEntity } from '../types/entities';
import crypto from 'crypto';

const TABLE = getTablePath('dim_tarjetas_credito');
const TX_TABLE = getTablePath('fact_transacciones');

export class CardsService {
  private mapToDto(row: any): any {
    if (!row) return null;
    return {
      id: row.id_tarjeta,
      bankName: row.nombre_banco,
      cardName: row.nombre_tarjeta,
      cardType: row.tipo_franquicia,
      lastFourDigits: row.ultimos_cuatro_digitos,
      totalLimit: Number(row.cupo_total || 0),
      cutoffDay: Number(row.dia_corte || 1),
      paymentDay: Number(row.dia_pago || 1),
      color: row.color_hex || '#6366F1',
      currency: row.moneda || 'CLP',
      isFavorite: Boolean(row.es_favorita),
      esta_activa: row.esta_activa ?? true,
      // Snake_case support
      id_tarjeta: row.id_tarjeta,
      nombre_banco: row.nombre_banco,
      nombre_tarjeta: row.nombre_tarjeta,
      tipo_franquicia: row.tipo_franquicia,
      ultimos_cuatro_digitos: row.ultimos_cuatro_digitos,
      cupo_total: Number(row.cupo_total || 0),
      dia_corte: Number(row.dia_corte || 1),
      dia_pago: Number(row.dia_pago || 1),
      color_hex: row.color_hex,
      es_favorita: Boolean(row.es_favorita),
    };
  }

  async getAll(includeInactive = false): Promise<any[]> {
    const whereClause = includeInactive ? 'WHERE TRUE' : 'WHERE esta_activa = TRUE';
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
        moneda,
        es_favorita,
        esta_activa,
        CAST(fecha_creacion AS STRING) AS fecha_creacion,
        CAST(fecha_actualizacion AS STRING) AS fecha_actualizacion
      FROM ${TABLE}
      ${whereClause}
      ORDER BY es_favorita DESC, nombre_banco ASC, nombre_tarjeta ASC
    `;
    const rows = await queryBigQuery<CreditCardEntity>(sql);
    return rows.map(r => this.mapToDto(r));
  }

  async getById(id: string): Promise<any | null> {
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
        moneda,
        es_favorita,
        esta_activa,
        CAST(fecha_creacion AS STRING) AS fecha_creacion,
        CAST(fecha_actualizacion AS STRING) AS fecha_actualizacion
      FROM ${TABLE}
      WHERE id_tarjeta = @id
      LIMIT 1
    `;
    const rows = await queryBigQuery<CreditCardEntity>(sql, { id });
    return this.mapToDto(rows[0]);
  }

  private getCycleCurrCutoffStr(refDateStr: string, cutoffDay: number): string {
    const parts = refDateStr.split('-').map(Number);
    const year = parts[0] || new Date().getFullYear();
    const month = parts[1] || (new Date().getMonth() + 1);
    const day = parts[2] || new Date().getDate();

    let currCutoffYear = year;
    let currCutoffMonth = month;

    if (day > cutoffDay) {
      if (month === 12) {
        currCutoffYear = year + 1;
        currCutoffMonth = 1;
      } else {
        currCutoffMonth = month + 1;
      }
    }

    const getMaxDay = (y: number, m: number) => new Date(y, m, 0).getDate();
    const currDay = Math.min(cutoffDay, getMaxDay(currCutoffYear, currCutoffMonth));
    const pad = (n: number) => String(n).padStart(2, '0');
    return `${currCutoffYear}-${pad(currCutoffMonth)}-${pad(currDay)}`;
  }

  async getUsageSummary(id: string): Promise<{ usedAmount: number; availableAmount: number; usagePercentage: number }> {
    const card = await this.getById(id);
    if (!card) throw new Error(`Tarjeta no encontrada: ${id}`);

    const cutoffDay = Number(card.cutoffDay) || 20;

    const sql = `
      SELECT 
        tipo_movimiento,
        CAST(monto AS FLOAT64) AS monto,
        CAST(fecha_contable AS STRING) AS fecha_contable,
        CAST(hora_registro AS STRING) AS hora_registro
      FROM ${TX_TABLE}
      WHERE id_tarjeta_credito = @id
        AND estado = 'vigente'
      ORDER BY fecha_contable ASC, hora_registro ASC
    `;
    const rows = await queryBigQuery<{ tipo_movimiento: string; monto: number; fecha_contable: string; hora_registro: string }>(sql, { id });

    const cyclesMap = new Map<string, Array<{ tipo_movimiento: string; monto: number }>>();
    for (const tx of rows) {
      const txDate = tx.fecha_contable || '';
      if (!txDate) continue;
      const cycleKey = this.getCycleCurrCutoffStr(txDate, cutoffDay);
      const list = cyclesMap.get(cycleKey) || [];
      list.push(tx);
      cyclesMap.set(cycleKey, list);
    }

    const sortedCycleKeys = Array.from(cyclesMap.keys()).sort();
    let billedDebt = 0;
    let hadPriorPurchases = false;

    for (const cycleKey of sortedCycleKeys) {
      const cycleTxs = cyclesMap.get(cycleKey) || [];
      let cyclePurchases = 0;
      let statementPayment = 0;
      let hasStatementPayment = false;
      let intraCyclePayments = 0;

      for (const tx of cycleTxs) {
        const monto = Number(tx.monto) || 0;
        if (tx.tipo_movimiento === 'credito_compra') {
          cyclePurchases += monto;
        } else if (tx.tipo_movimiento === 'credito_pago') {
          if (!hasStatementPayment) {
            statementPayment += monto;
            hasStatementPayment = true;
          } else {
            intraCyclePayments += monto;
          }
        }
      }

      const remainingPrevDebt = Math.max(0, billedDebt - statementPayment);
      let excessPaymentToCurrent = 0;
      if (hadPriorPurchases && statementPayment > billedDebt) {
        excessPaymentToCurrent = statementPayment - billedDebt;
      }

      const currentCycleDebt = Math.max(0, cyclePurchases - intraCyclePayments - excessPaymentToCurrent);
      billedDebt = remainingPrevDebt + currentCycleDebt;
      if (cyclePurchases > 0) {
        hadPriorPurchases = true;
      }
    }

    const usedAmount = billedDebt;
    const availableAmount = Math.max(0, card.totalLimit - usedAmount);
    const usagePercentage = card.totalLimit > 0 ? Math.round((usedAmount / card.totalLimit) * 100) : 0;

    return { usedAmount, availableAmount, usagePercentage };
  }

  async create(data: any): Promise<any> {
    const id = data.id || data.id_tarjeta || `cc-${crypto.randomUUID()}`;
    const nombreBanco = data.nombre_banco || data.bankName || '';
    const nombreTarjeta = data.nombre_tarjeta || data.cardName || '';
    const tipoFranquicia = data.tipo_franquicia || data.cardType || 'visa';
    const ultimosCuatroDigitos = data.ultimos_cuatro_digitos || data.lastFourDigits || '';
    const cupoTotal = Number(data.cupo_total ?? data.totalLimit ?? 0);
    const diaCorte = Number(data.dia_corte ?? data.cutoffDay ?? 20);
    const diaPago = Number(data.dia_pago ?? data.paymentDay ?? 5);
    const colorHex = data.color_hex || data.color || '#1E293B';
    const moneda = data.moneda || data.currency || 'CLP';
    const esFavorita = Boolean(data.es_favorita ?? data.isFavorite ?? false);
    const estaActiva = Boolean(data.esta_activa ?? true);

    const sql = `
      INSERT INTO ${TABLE} (
        id_tarjeta, nombre_banco, nombre_tarjeta, tipo_franquicia, ultimos_cuatro_digitos,
        cupo_total, dia_corte, dia_pago, color_hex, moneda, es_favorita, esta_activa,
        fecha_creacion, fecha_actualizacion
      ) VALUES (
        @id, @nombre_banco, @nombre_tarjeta, @tipo_franquicia, @ultimos_cuatro_digitos,
        CAST(@cupo_total AS NUMERIC), @dia_corte, @dia_pago, @color_hex, @moneda, @es_favorita,
        @esta_activa, CURRENT_TIMESTAMP(), CURRENT_TIMESTAMP()
      )
    `;

    await queryBigQuery(sql, {
      id,
      nombre_banco: nombreBanco,
      nombre_tarjeta: nombreTarjeta,
      tipo_franquicia: tipoFranquicia,
      ultimos_cuatro_digitos: ultimosCuatroDigitos,
      cupo_total: cupoTotal,
      dia_corte: diaCorte,
      dia_pago: diaPago,
      color_hex: colorHex,
      moneda,
      es_favorita: esFavorita,
      esta_activa: estaActiva,
    });

    const created = await this.getById(id);
    if (!created) throw new Error('Error al verificar la tarjeta creada en BigQuery.');
    return created;
  }

  async update(id: string, data: any): Promise<any> {
    const existing = await this.getById(id);
    if (!existing) throw new Error(`Tarjeta no encontrada para actualizar: ${id}`);

    const updates: string[] = ['fecha_actualizacion = CURRENT_TIMESTAMP()'];
    const params: Record<string, any> = { id };

    const nombreBanco = data.nombre_banco || data.bankName;
    if (nombreBanco !== undefined) {
      updates.push('nombre_banco = @nombre_banco');
      params.nombre_banco = nombreBanco;
    }

    const nombreTarjeta = data.nombre_tarjeta || data.cardName;
    if (nombreTarjeta !== undefined) {
      updates.push('nombre_tarjeta = @nombre_tarjeta');
      params.nombre_tarjeta = nombreTarjeta;
    }

    const tipoFranquicia = data.tipo_franquicia || data.cardType;
    if (tipoFranquicia !== undefined) {
      updates.push('tipo_franquicia = @tipo_franquicia');
      params.tipo_franquicia = tipoFranquicia;
    }

    const ultimosCuatroDigitos = data.ultimos_cuatro_digitos || data.lastFourDigits;
    if (ultimosCuatroDigitos !== undefined) {
      updates.push('ultimos_cuatro_digitos = @ultimos_cuatro_digitos');
      params.ultimos_cuatro_digitos = ultimosCuatroDigitos;
    }

    const cupoTotal = data.cupo_total !== undefined ? data.cupo_total : data.totalLimit;
    if (cupoTotal !== undefined) {
      updates.push('cupo_total = CAST(@cupo_total AS NUMERIC)');
      params.cupo_total = Number(cupoTotal);
    }

    const diaCorte = data.dia_corte !== undefined ? data.dia_corte : data.cutoffDay;
    if (diaCorte !== undefined) {
      updates.push('dia_corte = @dia_corte');
      params.dia_corte = Number(diaCorte);
    }

    const diaPago = data.dia_pago !== undefined ? data.dia_pago : data.paymentDay;
    if (diaPago !== undefined) {
      updates.push('dia_pago = @dia_pago');
      params.dia_pago = Number(diaPago);
    }

    const colorHex = data.color_hex || data.color;
    if (colorHex !== undefined) {
      updates.push('color_hex = @color_hex');
      params.color_hex = colorHex;
    }

    const moneda = data.moneda || data.currency;
    if (moneda !== undefined) {
      updates.push('moneda = @moneda');
      params.moneda = moneda;
    }

    const esFavorita = data.es_favorita !== undefined ? data.es_favorita : data.isFavorite;
    if (esFavorita !== undefined) {
      updates.push('es_favorita = @es_favorita');
      params.es_favorita = Boolean(esFavorita);
    }

    if (data.esta_activa !== undefined) {
      updates.push('esta_activa = @esta_activa');
      params.esta_activa = Boolean(data.esta_activa);
    }

    const sql = `
      UPDATE ${TABLE}
      SET ${updates.join(', ')}
      WHERE id_tarjeta = @id
    `;

    await queryBigQuery(sql, params);
    const updated = await this.getById(id);
    return updated!;
  }

  async delete(id: string, forceHardDelete = false): Promise<{ id: string; deleted: boolean; mode: string }> {
    const existing = await this.getById(id);
    if (!existing) throw new Error(`Tarjeta no encontrada para eliminar: ${id}`);

    if (forceHardDelete) {
      const sql = `DELETE FROM ${TABLE} WHERE id_tarjeta = @id`;
      await queryBigQuery(sql, { id });
      return { id, deleted: true, mode: 'hard_delete' };
    } else {
      const sql = `
        UPDATE ${TABLE} 
        SET esta_activa = FALSE, fecha_actualizacion = CURRENT_TIMESTAMP() 
        WHERE id_tarjeta = @id
      `;
      await queryBigQuery(sql, { id });
      return { id, deleted: true, mode: 'soft_delete' };
    }
  }
}

export const cardsService = new CardsService();
