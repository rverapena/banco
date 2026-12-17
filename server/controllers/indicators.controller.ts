import { Request, Response, NextFunction } from 'express';
import { indicatorsService } from '../services/indicators.service';

export class IndicatorsController {
  async getUfByDate(req: Request, res: Response, next: NextFunction) {
    try {
      const dateParam = String(req.query.date || '').trim();
      if (!dateParam) {
        return res.status(400).json({
          success: false,
          error: 'El parámetro "date" (YYYY-MM-DD) es obligatorio.',
        });
      }

      const data = await indicatorsService.getUfByDate(dateParam);
      return res.json({
        success: true,
        data,
      });
    } catch (err) {
      next(err);
    }
  }
}

export const indicatorsController = new IndicatorsController();
