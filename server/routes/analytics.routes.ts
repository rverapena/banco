import { Router } from 'express';
import { analyticsController } from '../controllers/analytics.controller';

const router = Router();

router.get('/saldos', (req, res, next) => analyticsController.getConsolidatedAccounts(req, res, next));
router.get('/tarjetas', (req, res, next) => analyticsController.getCreditCardsSummary(req, res, next));
router.get('/flujo-caja', (req, res, next) => analyticsController.getCashFlow(req, res, next));
router.get('/gastos-categoria', (req, res, next) => analyticsController.getExpensesByCategory(req, res, next));
router.get('/descalces', (req, res, next) => analyticsController.getDateMismatches(req, res, next));
router.post('/snapshot', (req, res, next) => analyticsController.generateSnapshot(req, res, next));

export default router;
