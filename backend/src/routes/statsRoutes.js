import { Router } from 'express';
import { getFleetStats, getSalesStats, getSummary } from '../controllers/statsController.js';

const router = Router();

router.get('/summary', getSummary);
router.get('/fleet', getFleetStats);
router.get('/sales', getSalesStats);

export default router;
