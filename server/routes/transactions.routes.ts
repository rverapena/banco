import { Router } from 'express';
import { transactionsController } from '../controllers/transactions.controller';
import { validateRequiredFields, validateDateFormat } from '../middlewares/validateRequest';

const router = Router();

router.post('/analyze-receipt', (req, res, next) => transactionsController.analyzeReceipt(req, res, next));
router.post('/analyze-statement', (req, res, next) => transactionsController.analyzeStatement(req, res, next));
router.get('/', (req, res, next) => transactionsController.getAll(req, res, next));
router.get('/:id', (req, res, next) => transactionsController.getById(req, res, next));
router.post(
  '/',
  validateRequiredFields([
    ['tipo_movimiento', 'movementType'],
    ['monto'],
    ['fecha_registro', 'fechaRegistro'],
    ['fecha_contable', 'fechaContable'],
  ]),
  validateDateFormat([
    ['fecha_registro', 'fechaRegistro'],
    ['fecha_contable', 'fechaContable'],
  ]),
  (req, res, next) => transactionsController.upsert(req, res, next)
);
router.put(
  '/:id',
  validateRequiredFields([
    ['tipo_movimiento', 'movementType'],
    ['monto'],
    ['fecha_registro', 'fechaRegistro'],
    ['fecha_contable', 'fechaContable'],
  ]),
  validateDateFormat([
    ['fecha_registro', 'fechaRegistro'],
    ['fecha_contable', 'fechaContable'],
  ]),
  (req, res, next) => {
    req.body.id_transaccion = req.params.id;
    transactionsController.upsert(req, res, next);
  }
);
router.patch('/:id/toggle-status', (req, res, next) => transactionsController.toggleStatus(req, res, next));
router.delete('/:id', (req, res, next) => transactionsController.delete(req, res, next));

export default router;
