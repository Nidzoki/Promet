import { Router } from 'express';
import {
  createRide,
  deleteRide,
  getRide,
  listRides,
  updateRide
} from '../controllers/rideController.js';
import { requireAdmin } from '../middleware/requireAdmin.js';
import { validateObjectId } from '../middleware/validateObjectId.js';
import { validateRideRequest } from '../middleware/validateRideRequest.js';

const router = Router();

router.route('/').get(listRides).post(requireAdmin, validateRideRequest, createRide);
router.route('/:id').get(validateObjectId('id'), getRide);
router.route('/:id').put(validateObjectId('id'), requireAdmin, validateRideRequest, updateRide);
router.route('/:id').delete(validateObjectId('id'), requireAdmin, deleteRide);

export default router;
