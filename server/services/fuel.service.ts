import { queryBigQuery, getTablePath } from '../config/bigquery';

const TABLE = getTablePath('registro_combustible');

export interface FuelEntity {
  id: string;
  vehiculo: string;
  fecha: string;
  hora: string;
  kilometraje: number;
  litros: number;
  createdAt: string | null;
  deltaKm?: number | null;
  deltaDays?: number | null;
  kmPorDia?: number | null;
  rendimientoKmL?: number | null;
}

export interface FuelFilterParams {
  vehiculo?: string;
  startDate?: string;
  endDate?: string;
}

interface DecodedFuelKey {
  v: string;
  f: string;
  h: string;
  k: number;
  l: string;
  c?: string | null;
}

export class FuelService {
  private encodeKey(row: {
    vehiculo: string;
    fecha: string;
    hora: string;
    kilometraje: number;
    litros: number;
    createdAt?: string | null;
  }): string {
    const payload: DecodedFuelKey = {
      v: String(row.vehiculo || '').trim(),
      f: String(row.fecha || '').trim(),
      h: this.normalizeTime(row.hora),
      k: Math.round(Number(row.kilometraje || 0)),
      l: Number(row.litros || 0).toFixed(2),
      c: row.createdAt || null,
    };
    return Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  }

  private decodeKey(id: string): DecodedFuelKey {
    try {
      const json = Buffer.from(id, 'base64url').toString('utf8');
      const parsed = JSON.parse(json);
      if (!parsed || typeof parsed.v !== 'string' || typeof parsed.f !== 'string') {
        throw new Error('Identificador de registro de combustible inválido');
      }
      return parsed;
    } catch {
      throw new Error('Identificador de registro de combustible inválido o corrupto');
    }
  }

  private normalizeTime(hora?: string): string {
    if (!hora) {
      const now = new Date();
      return `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}:00`;
    }
    const clean = String(hora).trim().split('.')[0];
    const parts = clean.split(':');
    if (parts.length === 2) {
      return `${parts[0].padStart(2, '0')}:${parts[1].padStart(2, '0')}:00`;
    }
    if (parts.length >= 3) {
      return `${parts[0].padStart(2, '0')}:${parts[1].padStart(2, '0')}:${parts[2].slice(0, 2).padStart(2, '0')}`;
    }
    return '00:00:00';
  }

  private diffDaysBetween(fechaStart: string, fechaEnd: string): number {
    const [y1, m1, d1] = String(fechaStart).split('T')[0].split('-').map(Number);
    const [y2, m2, d2] = String(fechaEnd).split('T')[0].split('-').map(Number);
    if (!y1 || !m1 || !d1 || !y2 || !m2 || !d2) return 0;
    const utc1 = Date.UTC(y1, m1 - 1, d1);
    const utc2 = Date.UTC(y2, m2 - 1, d2);
    const diffMs = utc2 - utc1;
    return Math.max(0, Math.round(diffMs / (1000 * 60 * 60 * 24)));
  }

  private mapToDto(row: any): FuelEntity | null {
    if (!row) return null;
    const vehiculo = String(row.vehiculo || '').trim().toUpperCase();
    const fecha = typeof row.fecha === 'object' ? row.fecha?.value : String(row.fecha || '');
    const rawHora = typeof row.hora === 'object' ? row.hora?.value : String(row.hora || '00:00:00');
    const hora = this.normalizeTime(rawHora);
    const kilometraje = Math.round(Number(row.kilometraje || 0));
    const litros = Number(Number(row.litros || 0).toFixed(2));
    const createdAt = row.created_at
      ? typeof row.created_at === 'object'
        ? row.created_at?.value
        : String(row.created_at)
      : null;

    const id = this.encodeKey({
      vehiculo,
      fecha,
      hora,
      kilometraje,
      litros,
      createdAt,
    });

    return {
      id,
      vehiculo,
      fecha,
      hora,
      kilometraje,
      litros,
      createdAt,
      deltaKm: null,
      deltaDays: null,
      kmPorDia: null,
      rendimientoKmL: null,
    };
  }

  /**
   * Calcula deltaKm, deltaDays, kmPorDia y rendimiento (km/L) entre cargas sucesivas por vehículo
   */
  private enrichWithMetrics(recordsDesc: FuelEntity[]): FuelEntity[] {
    const byVehicle: Record<string, FuelEntity[]> = {};
    for (const r of recordsDesc) {
      const key = r.vehiculo || 'SIN_VEHICULO';
      if (!byVehicle[key]) byVehicle[key] = [];
      byVehicle[key].push(r);
    }

    const metricsById: Record<
      string,
      {
        deltaKm: number | null;
        deltaDays: number | null;
        kmPorDia: number | null;
        rendimientoKmL: number | null;
      }
    > = {};

    for (const veh of Object.keys(byVehicle)) {
      const listAsc = [...byVehicle[veh]].sort((a, b) => {
        const cmpF = a.fecha.localeCompare(b.fecha);
        if (cmpF !== 0) return cmpF;
        const cmpH = (a.hora || '').localeCompare(b.hora || '');
        if (cmpH !== 0) return cmpH;
        return a.kilometraje - b.kilometraje;
      });

      for (let i = 0; i < listAsc.length; i++) {
        const curr = listAsc[i];
        if (i === 0) {
          metricsById[curr.id] = {
            deltaKm: null,
            deltaDays: null,
            kmPorDia: null,
            rendimientoKmL: null,
          };
        } else {
          const prev = listAsc[i - 1];
          const delta = curr.kilometraje - prev.kilometraje;
          const rawDays = this.diffDaysBetween(prev.fecha, curr.fecha);
          const effectiveDays = delta > 0 ? Math.max(1, rawDays) : null;

          metricsById[curr.id] = {
            deltaKm: delta > 0 ? delta : null,
            deltaDays: effectiveDays,
            kmPorDia:
              delta > 0 && effectiveDays
                ? Number((delta / effectiveDays).toFixed(2))
                : null,
            rendimientoKmL:
              delta > 0 && curr.litros > 0
                ? Number((delta / curr.litros).toFixed(2))
                : null,
          };
        }
      }
    }

    return recordsDesc.map(r => ({
      ...r,
      deltaKm: metricsById[r.id]?.deltaKm ?? null,
      deltaDays: metricsById[r.id]?.deltaDays ?? null,
      kmPorDia: metricsById[r.id]?.kmPorDia ?? null,
      rendimientoKmL: metricsById[r.id]?.rendimientoKmL ?? null,
    }));
  }

  /**
   * Obtiene todos los registros de combustible ordenados de más reciente a más antiguo
   */
  async getAll(filters: FuelFilterParams = {}): Promise<{ total: number; data: FuelEntity[] }> {
    const querySql = `
      SELECT
        vehiculo,
        CAST(fecha AS STRING) AS fecha,
        FORMAT_TIME('%H:%M:%S', hora) AS hora,
        CAST(kilometraje AS INT64) AS kilometraje,
        CAST(litros AS FLOAT64) AS litros,
        CAST(created_at AS STRING) AS created_at
      FROM ${TABLE}
      ORDER BY fecha DESC, hora DESC, kilometraje DESC, created_at DESC
    `;

    const rawRows = await queryBigQuery(querySql);
    const allMapped = rawRows
      .map(r => this.mapToDto(r))
      .filter((r): r is FuelEntity => r !== null);

    const enriched = this.enrichWithMetrics(allMapped);

    const filtered = enriched.filter(item => {
      if (filters.vehiculo && filters.vehiculo !== 'TODOS') {
        if (item.vehiculo.toUpperCase() !== filters.vehiculo.trim().toUpperCase()) return false;
      }
      if (filters.startDate && item.fecha < filters.startDate) return false;
      if (filters.endDate && item.fecha > filters.endDate) return false;
      return true;
    });

    return {
      total: filtered.length,
      data: filtered,
    };
  }

  /**
   * Crea un nuevo registro de carga de combustible
   */
  async create(data: Partial<FuelEntity>): Promise<FuelEntity> {
    const vehiculo = String(data.vehiculo || '').trim().toUpperCase();
    const fecha = String(data.fecha || new Date().toISOString().slice(0, 10)).trim();
    const hora = this.normalizeTime(data.hora);
    const kilometraje = Math.round(Number(data.kilometraje || 0));
    const litros = Number(Number(data.litros || 0).toFixed(2));
    const createdAtIso = new Date().toISOString();

    const sql = `
      INSERT INTO ${TABLE} (
        vehiculo, fecha, hora, kilometraje, litros, created_at
      ) VALUES (
        @vehiculo,
        DATE(@fecha),
        PARSE_TIME('%H:%M:%S', @hora),
        CAST(@kilometraje AS INT64),
        ROUND(CAST(@litros AS NUMERIC), 2),
        TIMESTAMP(@createdAt)
      )
    `;

    const types = {
      vehiculo: 'STRING',
      fecha: 'STRING',
      hora: 'STRING',
      kilometraje: 'INT64',
      litros: 'NUMERIC',
      createdAt: 'STRING',
    };

    await queryBigQuery(
      sql,
      {
        vehiculo,
        fecha,
        hora,
        kilometraje,
        litros,
        createdAt: createdAtIso,
      },
      types
    );

    const id = this.encodeKey({
      vehiculo,
      fecha,
      hora,
      kilometraje,
      litros,
      createdAt: createdAtIso,
    });

    return {
      id,
      vehiculo,
      fecha,
      hora,
      kilometraje,
      litros,
      createdAt: createdAtIso,
      deltaKm: null,
      deltaDays: null,
      kmPorDia: null,
      rendimientoKmL: null,
    };
  }

  /**
   * Actualiza un registro existente identificándolo por su clave compuesta original
   */
  async update(id: string, data: Partial<FuelEntity>): Promise<FuelEntity> {
    const orig = this.decodeKey(id);

    const vehiculo =
      data.vehiculo !== undefined ? String(data.vehiculo).trim().toUpperCase() : orig.v.toUpperCase();
    const fecha = data.fecha !== undefined ? String(data.fecha).trim() : orig.f;
    const hora = data.hora !== undefined ? this.normalizeTime(data.hora) : this.normalizeTime(orig.h);
    const kilometraje =
      data.kilometraje !== undefined ? Math.round(Number(data.kilometraje)) : Math.round(Number(orig.k));
    const litros =
      data.litros !== undefined
        ? Number(Number(data.litros).toFixed(2))
        : Number(Number(orig.l).toFixed(2));

    const sql = `
      UPDATE ${TABLE}
      SET
        vehiculo = @vehiculo,
        fecha = DATE(@fecha),
        hora = PARSE_TIME('%H:%M:%S', @hora),
        kilometraje = CAST(@kilometraje AS INT64),
        litros = ROUND(CAST(@litros AS NUMERIC), 2)
      WHERE UPPER(TRIM(vehiculo)) = UPPER(TRIM(@origVehiculo))
        AND fecha = DATE(@origFecha)
        AND FORMAT_TIME('%H:%M:%S', hora) = @origHora
        AND kilometraje = CAST(@origKilometraje AS INT64)
        AND ABS(litros - CAST(@origLitros AS NUMERIC)) < 0.005
    `;

    const types = {
      vehiculo: 'STRING',
      fecha: 'STRING',
      hora: 'STRING',
      kilometraje: 'INT64',
      litros: 'NUMERIC',
      origVehiculo: 'STRING',
      origFecha: 'STRING',
      origHora: 'STRING',
      origKilometraje: 'INT64',
      origLitros: 'NUMERIC',
    };

    await queryBigQuery(
      sql,
      {
        vehiculo,
        fecha,
        hora,
        kilometraje,
        litros,
        origVehiculo: orig.v,
        origFecha: orig.f,
        origHora: this.normalizeTime(orig.h),
        origKilometraje: orig.k,
        origLitros: Number(orig.l),
      },
      types
    );

    const newId = this.encodeKey({
      vehiculo,
      fecha,
      hora,
      kilometraje,
      litros,
      createdAt: orig.c || null,
    });

    return {
      id: newId,
      vehiculo,
      fecha,
      hora,
      kilometraje,
      litros,
      createdAt: orig.c || null,
    };
  }

  /**
   * Elimina un registro de combustible por su clave compuesta original
   */
  async delete(id: string): Promise<boolean> {
    const orig = this.decodeKey(id);

    const sql = `
      DELETE FROM ${TABLE}
      WHERE UPPER(TRIM(vehiculo)) = UPPER(TRIM(@origVehiculo))
        AND fecha = DATE(@origFecha)
        AND FORMAT_TIME('%H:%M:%S', hora) = @origHora
        AND kilometraje = CAST(@origKilometraje AS INT64)
        AND ABS(litros - CAST(@origLitros AS NUMERIC)) < 0.005
    `;

    const types = {
      origVehiculo: 'STRING',
      origFecha: 'STRING',
      origHora: 'STRING',
      origKilometraje: 'INT64',
      origLitros: 'NUMERIC',
    };

    await queryBigQuery(
      sql,
      {
        origVehiculo: orig.v,
        origFecha: orig.f,
        origHora: this.normalizeTime(orig.h),
        origKilometraje: orig.k,
        origLitros: Number(orig.l),
      },
      types
    );

    return true;
  }

  /**
   * Obtiene resumen consolidado y por vehículo
   */
  async getSummary(): Promise<any> {
    const { data } = await this.getAll();

    const vehiclesSet = new Set<string>();
    data.forEach(item => {
      if (item.vehiculo) vehiclesSet.add(item.vehiculo);
    });
    const vehicles = Array.from(vehiclesSet).sort();

    const byVehicle: Record<
      string,
      {
        vehiculo: string;
        totalLitros: number;
        totalCargas: number;
        lastKilometraje: number;
        minKilometraje: number;
        totalDistanceKm: number;
        totalDaysTracked: number;
        avgKmPerDay: number | null;
        projectedMonthlyKm: number | null;
        projectedYearlyKm: number | null;
        avgRendimientoKmL: number | null;
        lastFecha: string | null;
        lastHora: string | null;
      }
    > = {};

    let totalLitrosGlobal = 0;
    let totalDistanceGlobal = 0;
    let totalDaysGlobal = 0;
    let totalDistanceWithLitersGlobal = 0;
    let totalLitrosWithDeltaGlobal = 0;

    vehicles.forEach(v => {
      byVehicle[v] = {
        vehiculo: v,
        totalLitros: 0,
        totalCargas: 0,
        lastKilometraje: 0,
        minKilometraje: 0,
        totalDistanceKm: 0,
        totalDaysTracked: 0,
        avgKmPerDay: null,
        projectedMonthlyKm: null,
        projectedYearlyKm: null,
        avgRendimientoKmL: null,
        lastFecha: null,
        lastHora: null,
      };
    });

    const distanceWithLitersByVehicle: Record<string, number> = {};
    const litrosWithDeltaByVehicle: Record<string, number> = {};

    data.forEach(item => {
      const v = item.vehiculo;
      if (!byVehicle[v]) return;

      byVehicle[v].totalCargas += 1;
      byVehicle[v].totalLitros = Number((byVehicle[v].totalLitros + item.litros).toFixed(2));
      totalLitrosGlobal = Number((totalLitrosGlobal + item.litros).toFixed(2));

      if (!byVehicle[v].lastFecha) {
        byVehicle[v].lastFecha = item.fecha;
        byVehicle[v].lastHora = item.hora;
      }

      if (item.kilometraje > byVehicle[v].lastKilometraje) {
        byVehicle[v].lastKilometraje = item.kilometraje;
      }
      if (byVehicle[v].minKilometraje === 0 || item.kilometraje < byVehicle[v].minKilometraje) {
        byVehicle[v].minKilometraje = item.kilometraje;
      }

      // Acumular distancia recorrida y días siempre que exista deltaKm > 0
      if (item.deltaKm && item.deltaKm > 0) {
        byVehicle[v].totalDistanceKm += item.deltaKm;
        totalDistanceGlobal += item.deltaKm;

        if (item.deltaDays && item.deltaDays > 0) {
          byVehicle[v].totalDaysTracked += item.deltaDays;
          totalDaysGlobal += item.deltaDays;
        }

        // Acumular para rendimiento km/L solo cuando también se registraron litros > 0
        if (item.litros > 0) {
          distanceWithLitersByVehicle[v] = (distanceWithLitersByVehicle[v] || 0) + item.deltaKm;
          litrosWithDeltaByVehicle[v] = (litrosWithDeltaByVehicle[v] || 0) + item.litros;
          totalDistanceWithLitersGlobal += item.deltaKm;
          totalLitrosWithDeltaGlobal += item.litros;
        }
      }
    });

    Object.keys(byVehicle).forEach(v => {
      const distTotal = byVehicle[v].totalDistanceKm;
      const daysTotal = byVehicle[v].totalDaysTracked;
      if (distTotal > 0 && daysTotal > 0) {
        const daily = distTotal / daysTotal;
        byVehicle[v].avgKmPerDay = Number(daily.toFixed(2));
        byVehicle[v].projectedMonthlyKm = Math.round(daily * 30);
        byVehicle[v].projectedYearlyKm = Math.round(daily * 365);
      }

      const distWithLit = distanceWithLitersByVehicle[v] || 0;
      const lit = litrosWithDeltaByVehicle[v] || 0;
      if (distWithLit > 0 && lit > 0) {
        byVehicle[v].avgRendimientoKmL = Number((distWithLit / lit).toFixed(2));
      }
    });

    const avgKmPerDayGlobal =
      totalDistanceGlobal > 0 && totalDaysGlobal > 0
        ? Number((totalDistanceGlobal / totalDaysGlobal).toFixed(2))
        : null;

    const projectedMonthlyKmGlobal =
      totalDistanceGlobal > 0 && totalDaysGlobal > 0
        ? Math.round((totalDistanceGlobal / totalDaysGlobal) * 30)
        : null;

    const projectedYearlyKmGlobal =
      totalDistanceGlobal > 0 && totalDaysGlobal > 0
        ? Math.round((totalDistanceGlobal / totalDaysGlobal) * 365)
        : null;

    const avgRendimientoGlobal =
      totalDistanceWithLitersGlobal > 0 && totalLitrosWithDeltaGlobal > 0
        ? Number((totalDistanceWithLitersGlobal / totalLitrosWithDeltaGlobal).toFixed(2))
        : null;

    return {
      totalCargas: data.length,
      totalLitros: totalLitrosGlobal,
      totalDistanceKm: totalDistanceGlobal,
      totalDaysTracked: totalDaysGlobal,
      avgKmPerDay: avgKmPerDayGlobal,
      projectedMonthlyKm: projectedMonthlyKmGlobal,
      projectedYearlyKm: projectedYearlyKmGlobal,
      avgRendimientoKmL: avgRendimientoGlobal,
      vehicles,
      byVehicle,
      recentRecords: data.slice(0, 10),
    };
  }
}

export const fuelService = new FuelService();
