import { Router } from 'express';
import { imputationsController } from '../controllers/imputations.controller';
import { validateRequiredFields } from '../middlewares/validateRequest';

const router = Router();

router.get('/', (req, res, next) => imputationsController.getAll(req, res, next));
router.get('/:id', (req, res, next) => imputationsController.getById(req, res, next));
router.post(
  '/',
  validateRequiredFields([
    ['nombre_imputacion', 'name'],
    ['tipo_flujo', 'type'],
  ]),
  (req, res, next) => imputationsController.create(req, res, next)
);
router.put('/:id', (req, res, next) => imputationsController.update(req, res, next));
router.delete('/:id', (req, res, next) => imputationsController.delete(req, res, next));

export default router;
