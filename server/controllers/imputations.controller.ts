import { Request, Response, NextFunction } from 'express';
import { imputationsService } from '../services/imputations.service';

export class ImputationsController {
  async getAll(req: Request, res: Response, next: NextFunction) {
    try {
      const tipoFlujo = req.query.tipo_flujo as string | undefined;
      const list = await imputationsService.getAll(tipoFlujo);
      return res.json({ success: true, count: list.length, data: list });
    } catch (err) {
      next(err);
    }
  }

  async getById(req: Request, res: Response, next: NextFunction) {
    try {
      const { id } = req.params;
      const item = await imputationsService.getById(id);
      if (!item) {
        return res.status(404).json({ success: false, error: 'Medio de imputación no encontrado' });
      }
      return res.json({ success: true, data: item });
    } catch (err) {
      next(err);
    }
  }

  async create(req: Request, res: Response, next: NextFunction) {
    try {
      const newItem = await imputationsService.create(req.body);
      return res.status(201).json({ success: true, data: newItem });
    } catch (err) {
      next(err);
    }
  }

  async update(req: Request, res: Response, next: NextFunction) {
    try {
      const { id } = req.params;
      const updated = await imputationsService.update(id, req.body);
      return res.json({ success: true, data: updated });
    } catch (err) {
      next(err);
    }
  }

  async delete(req: Request, res: Response, next: NextFunction) {
    try {
      const { id } = req.params;
      const result = await imputationsService.delete(id);
      return res.json({ success: true, ...result });
    } catch (err) {
      next(err);
    }
  }
}

export const imputationsController = new ImputationsController();
