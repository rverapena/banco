import { Router } from 'express';
import { fuelController } from '../controllers/fuel.controller';

const router = Router();

router.get('/', (req, res, next) => fuelController.getAll(req, res, next));
router.get('/summary', (req, res, next) => fuelController.getSummary(req, res, next));
router.post('/', (req, res, next) => fuelController.create(req, res, next));
router.put('/:id', (req, res, next) => fuelController.update(req, res, next));
router.delete('/:id', (req, res, next) => fuelController.delete(req, res, next));

export default router;
