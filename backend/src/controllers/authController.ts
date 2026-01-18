import { Request, Response } from 'express';
import { authService } from '../services';
import { AuthenticatedRequest } from '../middleware';

/**
 * Request body for user registration
 */
interface RegisterRequestBody {
  email?: string;
  password?: string;
}

/**
 * Request body for user login
 */
interface LoginRequestBody {
  email?: string;
  password?: string;
}

/**
 * Handles user registration
 * POST /api/auth/register
 */
export async function register(req: Request, res: Response): Promise<void> {
  try {
    const { email, password } = req.body as RegisterRequestBody;

    // Validate required fields
    if (!email) {
      res.status(400).json({ error: 'Email is required' });
      return;
    }

    if (!password) {
      res.status(400).json({ error: 'Password is required' });
      return;
    }

    // Register the user
    const result = await authService.registerUser(email, password);

    res.status(201).json({
      message: 'User registered successfully',
      user: result.user,
      token: result.token,
    });
  } catch (error) {
    // Handle known error cases
    if (error instanceof Error) {
      if (error.message === 'Email already registered') {
        res.status(409).json({ error: error.message });
        return;
      }

      if (
        error.message === 'Please provide a valid email address' ||
        error.message === 'Password must be at least 8 characters long' ||
        error.message === 'Email must be a non-empty string' ||
        error.message === 'Password must be a non-empty string'
      ) {
        res.status(400).json({ error: error.message });
        return;
      }
    }

    // Log unexpected errors (in production, use proper logging)
    // eslint-disable-next-line no-console
    console.error('Registration error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
}

/**
 * Handles user login
 * POST /api/auth/login
 */
export async function login(req: Request, res: Response): Promise<void> {
  try {
    const { email, password } = req.body as LoginRequestBody;

    // Validate required fields
    if (!email) {
      res.status(400).json({ error: 'Email is required' });
      return;
    }

    if (!password) {
      res.status(400).json({ error: 'Password is required' });
      return;
    }

    // Authenticate the user
    const result = await authService.loginUser(email, password);

    res.status(200).json({
      message: 'Login successful',
      user: result.user,
      token: result.token,
    });
  } catch (error) {
    // Handle known error cases
    if (error instanceof Error) {
      if (error.message === 'Invalid email or password') {
        res.status(401).json({ error: error.message });
        return;
      }

      if (
        error.message === 'Email must be a non-empty string' ||
        error.message === 'Password must be a non-empty string'
      ) {
        res.status(400).json({ error: error.message });
        return;
      }
    }

    // Log unexpected errors (in production, use proper logging)
    // eslint-disable-next-line no-console
    console.error('Login error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
}

/**
 * Gets the current authenticated user's information
 * GET /api/auth/me
 */
export async function getMe(req: AuthenticatedRequest, res: Response): Promise<void> {
  try {
    // User info is already attached by authenticateJWT middleware
    const user = req.user;

    if (!user) {
      res.status(401).json({ error: 'User not authenticated' });
      return;
    }

    // Fetch fresh user data from database to ensure it's up-to-date
    const userData = await authService.getUserById(user.userId);

    if (!userData) {
      res.status(404).json({ error: 'User not found' });
      return;
    }

    res.status(200).json({
      user: userData,
    });
  } catch (error) {
    // Log unexpected errors (in production, use proper logging)
    // eslint-disable-next-line no-console
    console.error('Get user error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
}
