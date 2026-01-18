import { Router } from 'express';
import { register, registerValidation } from '../controllers/authController';

const router = Router();

// POST /api/auth/register - Register a new user
router.post('/register', registerValidation, register);

export default router;
