import { Router, Request, Response, NextFunction } from 'express';
import { budgetsService } from '../services/budgets.service';

const router = Router();

/**
 * GET /api/budgets?month=YYYY-MM&history=true|false
 */
router.get('/', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const month = typeof req.query.month === 'string' ? req.query.month : undefined;
    const includeHistory = req.query.history === 'true';
    const data = await budgetsService.getByMonth(month || '', includeHistory);
    res.json({
      success: true,
      periodoMes: budgetsService.normalizeMonthDate(month),
      count: data.length,
      data,
    });
  } catch (err) {
    next(err);
  }
});

/**
 * POST /api/budgets
 * Body: { month: 'YYYY-MM', items: Array<{ categoria, subcategoria, montoPresupuesto }> }
 */
router.post('/', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { month, periodoMes, items } = req.body || {};
    const targetMonth = month || periodoMes;
    if (!targetMonth) {
      return res.status(400).json({
        success: false,
        error: 'Se requiere especificar el mes (month o periodoMes) en formato YYYY-MM o YYYY-MM-01.',
      });
    }
    if (!Array.isArray(items)) {
      return res.status(400).json({
        success: false,
        error: 'Se requiere un arreglo de presupuestos (items).',
      });
    }

    const result = await budgetsService.upsertBatch(targetMonth, items);
    res.json({
      success: true,
      periodoMes: result.periodoMes,
      createdCount: result.createdCount,
      updatedCount: result.updatedCount,
      count: result.data.length,
      data: result.data,
    });
  } catch (err) {
    next(err);
  }
});

/**
 * POST /api/budgets/copy
 * Body: { sourceMonth: 'YYYY-MM', targetMonth: 'YYYY-MM' }
 */
router.post('/copy', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { sourceMonth, targetMonth } = req.body || {};
    if (!sourceMonth || !targetMonth) {
      return res.status(400).json({
        success: false,
        error: 'Se requieren sourceMonth y targetMonth en formato YYYY-MM.',
      });
    }

    const result = await budgetsService.copyFromMonth(sourceMonth, targetMonth);
    res.json({
      success: true,
      periodoMes: result.periodoMes,
      copiedCount: result.copiedCount,
      count: result.data.length,
      data: result.data,
    });
  } catch (err) {
    next(err);
  }
});

export default router;
