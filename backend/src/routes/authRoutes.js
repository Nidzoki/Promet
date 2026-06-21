import { Router } from 'express';
import {
  adminLogin,
  changePassword,
  getMe,
  passengerLogin,
  register,
  updateProfile
} from '../controllers/authController.js';
import { requirePassenger } from '../middleware/requirePassenger.js';

const router = Router();

router.post('/admin/login', adminLogin);
router.post('/passenger/login', passengerLogin);
router.post('/register', register);

router.get('/me', requirePassenger, getMe);
router.patch('/profile', requirePassenger, updateProfile);
router.patch('/password', requirePassenger, changePassword);

export default router;
