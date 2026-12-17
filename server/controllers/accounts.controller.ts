import { Request, Response, NextFunction } from 'express';
import { accountsService } from '../services/accounts.service';

export class AccountsController {
  async getAll(req: Request, res: Response, next: NextFunction) {
    try {
      const includeInactive = req.query.includeInactive === 'true';
      const accounts = await accountsService.getAll(includeInactive);
      return res.json({ success: true, count: accounts.length, data: accounts });
    } catch (err) {
      next(err);
    }
  }

  async getById(req: Request, res: Response, next: NextFunction) {
    try {
      const { id } = req.params;
      const account = await accountsService.getById(id);
      if (!account) {
        return res.status(404).json({ success: false, error: 'Cuenta bancaria no encontrada' });
      }
      const currentBalance = await accountsService.getCurrentBalance(id);
      return res.json({ success: true, data: { ...account, saldo_actual: currentBalance } });
    } catch (err) {
      next(err);
    }
  }

  async create(req: Request, res: Response, next: NextFunction) {
    try {
      const newAccount = await accountsService.create(req.body);
      return res.status(201).json({ success: true, data: newAccount });
    } catch (err) {
      next(err);
    }
  }

  async update(req: Request, res: Response, next: NextFunction) {
    try {
      const { id } = req.params;
      const updated = await accountsService.update(id, req.body);
      return res.json({ success: true, data: updated });
    } catch (err) {
      next(err);
    }
  }

  async delete(req: Request, res: Response, next: NextFunction) {
    try {
      const { id } = req.params;
      const force = req.query.force === 'true' || req.query.hard === 'true';
      const result = await accountsService.delete(id, force);
      return res.json({ success: true, ...result });
    } catch (err) {
      next(err);
    }
  }
}

export const accountsController = new AccountsController();
