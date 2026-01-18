import { Router } from 'express';
import { register, login, getMe } from '../controllers';
import { authenticateJWT } from '../middleware';

const router = Router();

/**
 * @route   POST /api/auth/register
 * @desc    Register a new user
 * @access  Public
 */
router.post('/register', register);

/**
 * @route   POST /api/auth/login
 * @desc    Authenticate user and return JWT
 * @access  Public
 */
router.post('/login', login);

/**
 * @route   GET /api/auth/me
 * @desc    Get current authenticated user
 * @access  Private (requires JWT)
 */
router.get('/me', authenticateJWT, getMe);

export default router;
