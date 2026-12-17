import { Router } from 'express';
import { categoriesController } from '../controllers/categories.controller';
import { validateRequiredFields } from '../middlewares/validateRequest';

const router = Router();

router.get('/', (req, res, next) => categoriesController.getAll(req, res, next));
router.get('/:id', (req, res, next) => categoriesController.getById(req, res, next));
router.post(
  '/',
  validateRequiredFields([
    ['nombre_categoria', 'name'],
    ['tipo_flujo', 'type'],
  ]),
  (req, res, next) => categoriesController.create(req, res, next)
);
router.put('/:id', (req, res, next) => categoriesController.update(req, res, next));
router.post('/:id/subcategories', (req, res, next) => categoriesController.addSubcategory(req, res, next));
router.delete('/:id/subcategories/:subName', (req, res, next) => categoriesController.removeSubcategory(req, res, next));
router.delete('/:id', (req, res, next) => categoriesController.delete(req, res, next));

export default router;
