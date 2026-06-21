import { Router } from 'express';
import {
  createOperator,
  deleteOperator,
  getOperator,
  listOperators,
  updateOperator
} from '../controllers/operatorController.js';
import { validateObjectId } from '../middleware/validateObjectId.js';

const router = Router();

router.route('/').get(listOperators).post(createOperator);
router.route('/:id').get(validateObjectId('id'), getOperator);
router.route('/:id').put(validateObjectId('id'), updateOperator);
router.route('/:id').delete(validateObjectId('id'), deleteOperator);

export default router;
