import { queryBigQuery, getTablePath } from '../config/bigquery';
import crypto from 'crypto';

const TABLE = getTablePath('inversion');

export interface InvestmentEntity {
  id: string;
  fecha: string;
  hora: string;
  origen: string;
  importe: number;
  detalle: string | null;
  tipo: 'REGISTRO' | 'APORTE' | 'RETIRO' | string;
}

export interface InvestmentFilterParams {
  origen?: string;
  tipo?: string;
  startDate?: string;
  endDate?: string;
}

export class InvestmentsService {
  private mapToDto(row: any): InvestmentEntity | null {
    if (!row) return null;
    return {
      id: row.id,
      fecha: typeof row.fecha === 'object' ? row.fecha?.value : String(row.fecha),
      hora: typeof row.hora === 'object' ? row.hora?.value : String(row.hora || '00:00:00'),
      origen: row.origen,
      importe: Number(row.importe || 0),
      detalle: row.detalle || null,
      tipo: row.tipo,
    };
  }

  private normalizeTime(hora?: string): string {
    if (!hora) {
      const now = new Date();
      return `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}:00`;
    }
    const parts = hora.trim().split(':');
    if (parts.length === 2) {
      return `${parts[0].padStart(2, '0')}:${parts[1].padStart(2, '0')}:00`;
    }
    if (parts.length >= 3) {
      return `${parts[0].padStart(2, '0')}:${parts[1].padStart(2, '0')}:${parts[2].slice(0, 2).padStart(2, '0')}`;
    }
    return '00:00:00';
  }

  /**
   * Obtiene todos los movimientos de inversión ordenados cronológicamente
   */
  async getAll(filters: InvestmentFilterParams = {}): Promise<{ total: number; data: InvestmentEntity[] }> {
    const whereConditions: string[] = ['WHERE TRUE'];
    const params: Record<string, any> = {};

    if (filters.origen && filters.origen !== 'TODOS') {
      whereConditions.push('origen = @origen');
      params.origen = filters.origen;
    }

    if (filters.tipo && filters.tipo !== 'TODOS') {
      whereConditions.push('tipo = @tipo');
      params.tipo = filters.tipo;
    }

    if (filters.startDate) {
      whereConditions.push('fecha >= DATE(@startDate)');
      params.startDate = filters.startDate;
    }

    if (filters.endDate) {
      whereConditions.push('fecha <= DATE(@endDate)');
      params.endDate = filters.endDate;
    }

    const whereClause = whereConditions.join(' AND ');

    const countSql = `SELECT COUNT(1) AS total FROM ${TABLE} ${whereClause}`;
    const countRes = await queryBigQuery<{ total: number }>(countSql, params);
    const total = Number(countRes[0]?.total || 0);

    const querySql = `
      SELECT 
        id,
        CAST(fecha AS STRING) AS fecha,
        CAST(hora AS STRING) AS hora,
        origen,
        CAST(importe AS FLOAT64) AS importe,
        detalle,
        tipo
      FROM ${TABLE}
      ${whereClause}
      ORDER BY fecha DESC, hora DESC, id DESC
    `;

    const rawRows = await queryBigQuery(querySql, params);
    const data = rawRows.map(r => this.mapToDto(r)).filter((r): r is InvestmentEntity => r !== null);
    return { total, data };
  }

  /**
   * Obtiene un registro individual por ID
   */
  async getById(id: string): Promise<InvestmentEntity | null> {
    const sql = `
      SELECT 
        id,
        CAST(fecha AS STRING) AS fecha,
        CAST(hora AS STRING) AS hora,
        origen,
        CAST(importe AS FLOAT64) AS importe,
        detalle,
        tipo
      FROM ${TABLE}
      WHERE id = @id
      LIMIT 1
    `;
    const rows = await queryBigQuery(sql, { id });
    return this.mapToDto(rows[0]);
  }

  /**
   * Inserta un nuevo movimiento en la tabla inversion
   */
  async create(data: Partial<InvestmentEntity>): Promise<InvestmentEntity> {
    const id = data.id || `inv-${crypto.randomUUID()}`;
    const fecha = data.fecha || new Date().toISOString().slice(0, 10);
    const hora = this.normalizeTime(data.hora);
    const origen = (data.origen || 'APV').toUpperCase().trim();
    const importe = Number(data.importe || 0);
    const detalle = data.detalle?.trim() || null;
    const tipo = (data.tipo || 'REGISTRO').toUpperCase().trim();

    const sql = `
      INSERT INTO ${TABLE} (
        id, fecha, hora, origen, importe, detalle, tipo
      ) VALUES (
        @id,
        DATE(@fecha),
        PARSE_TIME('%H:%M:%S', @hora),
        @origen,
        CAST(@importe AS NUMERIC),
        @detalle,
        @tipo
      )
    `;

    const types = {
      id: 'STRING',
      fecha: 'STRING',
      hora: 'STRING',
      origen: 'STRING',
      importe: 'NUMERIC',
      detalle: 'STRING',
      tipo: 'STRING',
    };

    await queryBigQuery(
      sql,
      {
        id,
        fecha,
        hora,
        origen,
        importe,
        detalle,
        tipo,
      },
      types
    );

    return {
      id,
      fecha,
      hora,
      origen,
      importe,
      detalle,
      tipo,
    };
  }

  /**
   * Actualiza un movimiento existente
   */
  async update(id: string, data: Partial<InvestmentEntity>): Promise<InvestmentEntity> {
    const existing = await this.getById(id);
    if (!existing) {
      throw new Error(`Registro de inversión con ID '${id}' no encontrado.`);
    }

    const fecha = data.fecha || existing.fecha;
    const hora = this.normalizeTime(data.hora || existing.hora);
    const origen = (data.origen || existing.origen).toUpperCase().trim();
    const importe = data.importe !== undefined ? Number(data.importe) : existing.importe;
    const detalle = data.detalle !== undefined ? (data.detalle?.trim() || null) : existing.detalle;
    const tipo = (data.tipo || existing.tipo).toUpperCase().trim();

    const sql = `
      UPDATE ${TABLE}
      SET
        fecha = DATE(@fecha),
        hora = PARSE_TIME('%H:%M:%S', @hora),
        origen = @origen,
        importe = CAST(@importe AS NUMERIC),
        detalle = @detalle,
        tipo = @tipo
      WHERE id = @id
    `;

    const types = {
      id: 'STRING',
      fecha: 'STRING',
      hora: 'STRING',
      origen: 'STRING',
      importe: 'NUMERIC',
      detalle: 'STRING',
      tipo: 'STRING',
    };

    await queryBigQuery(
      sql,
      {
        id,
        fecha,
        hora,
        origen,
        importe,
        detalle,
        tipo,
      },
      types
    );

    return {
      id,
      fecha,
      hora,
      origen,
      importe,
      detalle,
      tipo,
    };
  }

  /**
   * Elimina un movimiento de inversión
   */
  async delete(id: string): Promise<boolean> {
    const sql = `DELETE FROM ${TABLE} WHERE id = @id`;
    await queryBigQuery(sql, { id });
    return true;
  }

  /**
   * Obtiene un resumen consolidado por origen y global
   */
  async getSummary(): Promise<any> {
    const { data } = await this.getAll();

    const origenes = ['APV', 'AFP', 'POLIZA'];
    // También recolectar orígenes adicionales si hubiese
    data.forEach(item => {
      if (item.origen && !origenes.includes(item.origen)) {
        origenes.push(item.origen);
      }
    });

    const summaryByOrigin: Record<string, {
      origen: string;
      currentBalance: number;
      lastDate: string | null;
      lastTime: string | null;
      totalAportes: number;
      totalRetiros: number;
      count: number;
      history: InvestmentEntity[];
    }> = {};

    origenes.forEach(orig => {
      summaryByOrigin[orig] = {
        origen: orig,
        currentBalance: 0,
        lastDate: null,
        lastTime: null,
        totalAportes: 0,
        totalRetiros: 0,
        count: 0,
        history: [],
      };
    });

    // Ordenar de más antiguo a más reciente para calcular la evolución temporal
    const chronological = [...data].reverse();

    data.forEach(item => {
      const orig = item.origen;
      if (!summaryByOrigin[orig]) {
        summaryByOrigin[orig] = {
          origen: orig,
          currentBalance: 0,
          lastDate: null,
          lastTime: null,
          totalAportes: 0,
          totalRetiros: 0,
          count: 0,
          history: [],
        };
      }

      summaryByOrigin[orig].count += 1;
      summaryByOrigin[orig].history.push(item);

      if (item.tipo === 'APORTE') {
        summaryByOrigin[orig].totalAportes += item.importe;
      } else if (item.tipo === 'RETIRO') {
        summaryByOrigin[orig].totalRetiros += item.importe;
      }
    });

    // Determinar el último balance registrado para cada origen:
    // El último REGISTRO define el valor del patrimonio a esa fecha.
    // Si no hay REGISTRO pero hay aportes/retiros, es sum(aportes - retiros).
    let totalPortfolio = 0;

    Object.keys(summaryByOrigin).forEach(orig => {
      const originRecords = summaryByOrigin[orig].history; // ya vienen de fecha DESC
      if (originRecords.length > 0) {
        summaryByOrigin[orig].lastDate = originRecords[0].fecha;
        summaryByOrigin[orig].lastTime = originRecords[0].hora;

        // Buscar el último movimiento de tipo 'REGISTRO'
        const lastSnapshot = originRecords.find(r => r.tipo === 'REGISTRO');
        if (lastSnapshot) {
          summaryByOrigin[orig].currentBalance = lastSnapshot.importe;
        } else {
          // Si no hay snapshot tipo REGISTRO, calculamos neto de aportes y retiros
          summaryByOrigin[orig].currentBalance = summaryByOrigin[orig].totalAportes - summaryByOrigin[orig].totalRetiros;
        }
      }
      totalPortfolio += summaryByOrigin[orig].currentBalance;
    });

    return {
      totalPortfolio,
      totalMovements: data.length,
      byOrigin: summaryByOrigin,
      recentMovements: data.slice(0, 10),
    };
  }
}

export const investmentsService = new InvestmentsService();
