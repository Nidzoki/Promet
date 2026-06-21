import { Router } from 'express';
import {
  createLine,
  deleteLine,
  getLine,
  listLines,
  updateLine
} from '../controllers/lineController.js';
import { requireAdmin } from '../middleware/requireAdmin.js';
import { validateObjectId } from '../middleware/validateObjectId.js';

const router = Router();

router.route('/').get(listLines).post(requireAdmin, createLine);
router.route('/:id').get(validateObjectId('id'), getLine);
router.route('/:id').put(validateObjectId('id'), requireAdmin, updateLine);
router.route('/:id').delete(validateObjectId('id'), requireAdmin, deleteLine);

export default router;
