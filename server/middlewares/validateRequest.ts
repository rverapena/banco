import { Request, Response, NextFunction } from 'express';

export function validateRequiredFields(fields: (string | string[])[]) {
  return (req: Request, res: Response, next: NextFunction) => {
    const missing: string[] = [];
    for (const field of fields) {
      if (Array.isArray(field)) {
        const hasAny = field.some(f => req.body[f] !== undefined && req.body[f] !== null && req.body[f] !== '');
        if (!hasAny) {
          missing.push(field[0]);
        }
      } else {
        if (req.body[field] === undefined || req.body[field] === null || req.body[field] === '') {
          missing.push(field);
        }
      }
    }

    if (missing.length > 0) {
      return res.status(400).json({
        success: false,
        error: `Faltan campos obligatorios: ${missing.join(', ')}`,
        missingFields: missing,
      });
    }

    next();
  };
}

export function validateDateFormat(dateFields: (string | string[])[]) {
  const dateRegex = /^\d{4}-\d{2}-\d{2}$/;
  return (req: Request, res: Response, next: NextFunction) => {
    for (const field of dateFields) {
      const fieldList = Array.isArray(field) ? field : [field];
      for (const f of fieldList) {
        const val = req.body[f] || req.query[f];
        if (val && !dateRegex.test(String(val))) {
          return res.status(400).json({
            success: false,
            error: `El campo '${f}' debe tener el formato de fecha ISO YYYY-MM-DD (recibido: ${val})`,
          });
        }
      }
    }
    next();
  };
}
