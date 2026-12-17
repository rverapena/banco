import { Router } from 'express';
import accountsRoutes from './accounts.routes';
import cardsRoutes from './cards.routes';
import categoriesRoutes from './categories.routes';
import imputationsRoutes from './imputations.routes';
import transactionsRoutes from './transactions.routes';
import analyticsRoutes from './analytics.routes';
import authRoutes from './auth.routes';
import investmentsRoutes from './investments.routes';
import budgetsRoutes from './budgets.routes';
import fuelRoutes from './fuel.routes';
import indicatorsRoutes from './indicators.routes';

const router = Router();

router.use('/auth', authRoutes);
router.use('/accounts', accountsRoutes);
router.use('/cards', cardsRoutes);
router.use('/categories', categoriesRoutes);
router.use('/imputations', imputationsRoutes);
router.use('/transactions', transactionsRoutes);
router.use('/analytics', analyticsRoutes);
router.use('/investments', investmentsRoutes);
router.use('/budgets', budgetsRoutes);
router.use('/fuel', fuelRoutes);
router.use('/indicators', indicatorsRoutes);

// Health check endpoint
router.get('/health', (req, res) => {
  res.json({
    status: 'ok',
    project: 'rvera-507123',
    dataset: 'Finan',
    timestamp: new Date().toISOString(),
  });
});

// Version endpoint: construido con el cast del timestamp del evento de despliegue
const serverEventTimestamp = Date.now();
const serverVersion = `1.${String(serverEventTimestamp % 1000).padStart(3, '0')}`;

router.get('/version', (req, res) => {
  res.json({
    success: true,
    version: serverVersion,
    timestamp: serverEventTimestamp,
    iso: new Date(serverEventTimestamp).toISOString(),
    service: process.env.K_SERVICE || 'rvpbtg',
    revision: process.env.K_REVISION || 'local-dev',
  });
});

export default router;
