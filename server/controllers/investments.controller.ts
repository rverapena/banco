import { Request, Response, NextFunction } from 'express';
import { investmentsService } from '../services/investments.service';

export class InvestmentsController {
  async getAll(req: Request, res: Response, next: NextFunction) {
    try {
      const { origen, tipo, startDate, endDate } = req.query;
      const result = await investmentsService.getAll({
        origen: origen as string,
        tipo: tipo as string,
        startDate: startDate as string,
        endDate: endDate as string,
      });
      return res.json({ success: true, count: result.total, data: result.data });
    } catch (err) {
      next(err);
    }
  }

  async getSummary(req: Request, res: Response, next: NextFunction) {
    try {
      const summary = await investmentsService.getSummary();
      return res.json({ success: true, data: summary });
    } catch (err) {
      next(err);
    }
  }

  async getById(req: Request, res: Response, next: NextFunction) {
    try {
      const { id } = req.params;
      const item = await investmentsService.getById(id);
      if (!item) {
        return res.status(404).json({ success: false, error: 'Registro de inversión no encontrado' });
      }
      return res.json({ success: true, data: item });
    } catch (err) {
      next(err);
    }
  }

  async create(req: Request, res: Response, next: NextFunction) {
    try {
      const { importe, fecha, origen, tipo } = req.body;
      if (importe === undefined || importe === null || isNaN(Number(importe))) {
        return res.status(400).json({ success: false, error: 'El campo importe es obligatorio y debe ser numérico.' });
      }
      if (!fecha) {
        return res.status(400).json({ success: false, error: 'El campo fecha es obligatorio.' });
      }
      if (!origen) {
        return res.status(400).json({ success: false, error: 'El campo origen es obligatorio.' });
      }
      if (!tipo) {
        return res.status(400).json({ success: false, error: 'El campo tipo es obligatorio.' });
      }

      const item = await investmentsService.create(req.body);
      return res.status(201).json({ success: true, data: item });
    } catch (err) {
      next(err);
    }
  }

  async update(req: Request, res: Response, next: NextFunction) {
    try {
      const { id } = req.params;
      const updated = await investmentsService.update(id, req.body);
      return res.json({ success: true, data: updated });
    } catch (err) {
      next(err);
    }
  }

  async delete(req: Request, res: Response, next: NextFunction) {
    try {
      const { id } = req.params;
      await investmentsService.delete(id);
      return res.json({ success: true, message: 'Registro de inversión eliminado con éxito' });
    } catch (err) {
      next(err);
    }
  }
}

export const investmentsController = new InvestmentsController();
