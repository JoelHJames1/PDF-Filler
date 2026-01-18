import { Router } from 'express';
import { register } from '../controllers';

const router = Router();

/**
 * @route   POST /api/auth/register
 * @desc    Register a new user
 * @access  Public
 */
router.post('/register', register);

export default router;
