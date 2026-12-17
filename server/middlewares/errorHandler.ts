import { Request, Response, NextFunction } from 'express';

export interface AppError extends Error {
  statusCode?: number;
  code?: string;
  errors?: any[];
}

export function errorHandler(
  err: AppError,
  req: Request,
  res: Response,
  next: NextFunction
) {
  const statusCode = err.statusCode || 500;
  const message = err.message || 'Error interno del servidor';

  console.error(`[Error Handler] ${req.method} ${req.originalUrl}:`, {
    name: err.name,
    message: err.message,
    statusCode,
    code: err.code,
    stack: process.env.NODE_ENV === 'development' ? err.stack : undefined,
  });

  // Handle BigQuery common errors
  if (err.message && err.message.includes('streaming buffer')) {
    return res.status(409).json({
      success: false,
      error: 'Conflicto de buffer BigQuery: El registro se encuentra en el streaming buffer temporal y no puede modificarse de inmediato. Intente nuevamente en unos minutos.',
      code: 'BIGQUERY_STREAMING_BUFFER_LOCK',
    });
  }

  if (err.message && err.message.includes('Syntax error: Expected keyword WHERE')) {
    return res.status(400).json({
      success: false,
      error: 'Restricción BigQuery: Cláusula WHERE mandatoria omitida en operación DML.',
      code: 'BIGQUERY_WHERE_REQUIRED',
    });
  }

  return res.status(statusCode).json({
    success: false,
    error: message,
    code: err.code || 'INTERNAL_SERVER_ERROR',
  });
}
