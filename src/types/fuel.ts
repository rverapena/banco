export interface FuelRecord {
  id: string;
  vehiculo: string;
  fecha: string;
  hora: string;
  kilometraje: number;
  litros: number;
  createdAt?: string | null;
  deltaKm?: number | null;
  deltaDays?: number | null;
  kmPorDia?: number | null;
  rendimientoKmL?: number | null;
}

export interface VehicleFuelSummary {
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

export interface FuelSummary {
  totalCargas: number;
  totalLitros: number;
  totalDistanceKm: number;
  totalDaysTracked: number;
  avgKmPerDay: number | null;
  projectedMonthlyKm: number | null;
  projectedYearlyKm: number | null;
  avgRendimientoKmL: number | null;
  vehicles: string[];
  byVehicle: Record<string, VehicleFuelSummary>;
  recentRecords: FuelRecord[];
}
