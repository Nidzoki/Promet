import { Router } from 'express';
import {
  activatePassenger,
  createPassenger,
  deletePassenger,
  getPassenger,
  listPassengers,
  setPassengerPassword,
  updatePassenger
} from '../controllers/passengerController.js';
import { validateObjectId } from '../middleware/validateObjectId.js';

const router = Router();

router.route('/').get(listPassengers).post(createPassenger);
router.route('/:id/activate').patch(validateObjectId('id'), activatePassenger);
router.route('/:id/set-password').patch(validateObjectId('id'), setPassengerPassword);
router.route('/:id').get(validateObjectId('id'), getPassenger);
router.route('/:id').put(validateObjectId('id'), updatePassenger);
router.route('/:id').delete(validateObjectId('id'), deletePassenger);

export default router;
