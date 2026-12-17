import { Router } from 'express';
import { authController } from '../controllers/auth.controller';
import { validateRequiredFields } from '../middlewares/validateRequest';

const router = Router();

router.post('/login', validateRequiredFields(['email', 'password']), (req, res, next) =>
  authController.login(req, res, next)
);

router.get('/verify', (req, res, next) => authController.verify(req, res, next));
router.post('/verify', (req, res, next) => authController.verify(req, res, next));
router.post('/logout', (req, res) => authController.logout(req, res));

export default router;
