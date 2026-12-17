import { Router } from 'express';
import { accountsController } from '../controllers/accounts.controller';
import { validateRequiredFields } from '../middlewares/validateRequest';

const router = Router();

router.get('/', (req, res, next) => accountsController.getAll(req, res, next));
router.get('/:id', (req, res, next) => accountsController.getById(req, res, next));
router.post(
  '/',
  validateRequiredFields([
    ['nombre_banco', 'bankName'],
    ['nombre_cuenta', 'accountName'],
    ['tipo_cuenta', 'accountType'],
    ['numero_cuenta', 'accountNumber'],
  ]),
  (req, res, next) => accountsController.create(req, res, next)
);
router.put('/:id', (req, res, next) => accountsController.update(req, res, next));
router.delete('/:id', (req, res, next) => accountsController.delete(req, res, next));

export default router;
