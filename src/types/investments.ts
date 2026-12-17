export type InvestmentOrigin = 'APV' | 'AFP' | 'POLIZA' | string;

export type InvestmentMovementType = 'REGISTRO' | 'APORTE' | 'RETIRO';

export interface InvestmentRecord {
  id: string;
  fecha: string;        // YYYY-MM-DD
  hora: string;         // HH:mm o HH:mm:ss
  origen: InvestmentOrigin;
  importe: number;
  detalle: string | null;
  tipo: InvestmentMovementType;
}

export interface InvestmentOriginSummary {
  origen: string;
  currentBalance: number;
  lastDate: string | null;
  lastTime: string | null;
  totalAportes: number;
  totalRetiros: number;
  count: number;
  history: InvestmentRecord[];
}

export interface InvestmentSummary {
  totalPortfolio: number;
  totalMovements: number;
  byOrigin: Record<string, InvestmentOriginSummary>;
  recentMovements: InvestmentRecord[];
}

export interface InvestmentFilterState {
  origen: string;       // 'TODOS' | 'APV' | 'AFP' | 'POLIZA'
  tipo: string;         // 'TODOS' | 'REGISTRO' | 'APORTE' | 'RETIRO'
  startDate?: string;
  endDate?: string;
  searchTerm?: string;
}
