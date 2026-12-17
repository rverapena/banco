import { Request, Response, NextFunction } from 'express';
import { analyticsService } from '../services/analytics.service';

export class AnalyticsController {
  async getConsolidatedAccounts(req: Request, res: Response, next: NextFunction) {
    try {
      const periodoMes = req.query.periodoMes as string | undefined;
      const data = await analyticsService.getConsolidatedAccounts(periodoMes);
      return res.json({ success: true, count: data.length, data });
    } catch (err) {
      next(err);
    }
  }

  async getCreditCardsSummary(req: Request, res: Response, next: NextFunction) {
    try {
      const data = await analyticsService.getCreditCardsSummary();
      return res.json({ success: true, count: data.length, data });
    } catch (err) {
      next(err);
    }
  }

  async getCashFlow(req: Request, res: Response, next: NextFunction) {
    try {
      const periodoMes = req.query.periodoMes as string | undefined;
      const data = await analyticsService.getCashFlow(periodoMes);
      return res.json({ success: true, count: data.length, data });
    } catch (err) {
      next(err);
    }
  }

  async getExpensesByCategory(req: Request, res: Response, next: NextFunction) {
    try {
      const periodoMes = req.query.periodoMes as string | undefined;
      const tipoMovimiento = req.query.tipoMovimiento as string | undefined;
      const data = await analyticsService.getExpensesByCategory(periodoMes, tipoMovimiento);
      return res.json({ success: true, count: data.length, data });
    } catch (err) {
      next(err);
    }
  }

  async getDateMismatches(req: Request, res: Response, next: NextFunction) {
    try {
      const data = await analyticsService.getDateMismatches();
      return res.json({ success: true, count: data.length, data });
    } catch (err) {
      next(err);
    }
  }

  async generateSnapshot(req: Request, res: Response, next: NextFunction) {
    try {
      const { periodoMes, criterioFecha } = req.body;
      if (!periodoMes) {
        return res.status(400).json({ success: false, error: 'Debe especificar el campo periodoMes (formato YYYY-MM)' });
      }
      const result = await analyticsService.generateMonthlySnapshot(periodoMes, criterioFecha || 'contable');
      return res.json({ message: 'Snapshot mensual generado correctamente', ...result });
    } catch (err) {
      next(err);
    }
  }
}

export const analyticsController = new AnalyticsController();
