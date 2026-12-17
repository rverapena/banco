import { Router } from 'express';
import { indicatorsController } from '../controllers/indicators.controller';

const router = Router();

router.get('/uf', (req, res, next) => indicatorsController.getUfByDate(req, res, next));

export default router;
