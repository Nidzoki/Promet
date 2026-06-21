import { Router } from 'express';
import {
  activateTicket,
  listMyTickets,
  purchaseTicket
} from '../controllers/ticketController.js';

const router = Router();

router.route('/').get(listMyTickets).post(purchaseTicket);
router.post('/:ticketId/activate', activateTicket);

export default router;
