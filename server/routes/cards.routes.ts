import { Router } from 'express';
import { cardsController } from '../controllers/cards.controller';
import { validateRequiredFields } from '../middlewares/validateRequest';

const router = Router();

router.get('/', (req, res, next) => cardsController.getAll(req, res, next));
router.get('/:id', (req, res, next) => cardsController.getById(req, res, next));
router.post(
  '/',
  validateRequiredFields([
    ['nombre_banco', 'bankName'],
    ['nombre_tarjeta', 'cardName'],
    ['tipo_franquicia', 'cardType'],
    ['ultimos_cuatro_digitos', 'lastFourDigits'],
    ['cupo_total', 'totalLimit'],
  ]),
  (req, res, next) => cardsController.create(req, res, next)
);
router.put('/:id', (req, res, next) => cardsController.update(req, res, next));
router.delete('/:id', (req, res, next) => cardsController.delete(req, res, next));

export default router;
