import { Request, Response, NextFunction } from 'express';
import { cardsService } from '../services/cards.service';

export class CardsController {
  async getAll(req: Request, res: Response, next: NextFunction) {
    try {
      const includeInactive = req.query.includeInactive === 'true';
      const cards = await cardsService.getAll(includeInactive);
      return res.json({ success: true, count: cards.length, data: cards });
    } catch (err) {
      next(err);
    }
  }

  async getById(req: Request, res: Response, next: NextFunction) {
    try {
      const { id } = req.params;
      const card = await cardsService.getById(id);
      if (!card) {
        return res.status(404).json({ success: false, error: 'Tarjeta de crédito no encontrada' });
      }
      const usage = await cardsService.getUsageSummary(id);
      return res.json({ success: true, data: { ...card, ...usage } });
    } catch (err) {
      next(err);
    }
  }

  async create(req: Request, res: Response, next: NextFunction) {
    try {
      const newCard = await cardsService.create(req.body);
      return res.status(201).json({ success: true, data: newCard });
    } catch (err) {
      next(err);
    }
  }

  async update(req: Request, res: Response, next: NextFunction) {
    try {
      const { id } = req.params;
      const updated = await cardsService.update(id, req.body);
      return res.json({ success: true, data: updated });
    } catch (err) {
      next(err);
    }
  }

  async delete(req: Request, res: Response, next: NextFunction) {
    try {
      const { id } = req.params;
      const force = req.query.force === 'true';
      const result = await cardsService.delete(id, force);
      return res.json({ success: true, ...result });
    } catch (err) {
      next(err);
    }
  }
}

export const cardsController = new CardsController();
