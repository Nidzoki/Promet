import { Router } from 'express';
import { requireAdmin } from '../middleware/requireAdmin.js';
import { validateObjectId } from '../middleware/validateObjectId.js';
import {
  createTicketType,
  deleteTicketType,
  getTicketType,
  listTicketTypes,
  updateTicketType
} from '../controllers/ticketTypeController.js';

const router = Router();

router.route('/').get(listTicketTypes).post(requireAdmin, createTicketType);
router.route('/:id')
  .get(validateObjectId('id'), getTicketType)
  .put(validateObjectId('id'), requireAdmin, updateTicketType)
  .delete(validateObjectId('id'), requireAdmin, deleteTicketType);

export default router;
