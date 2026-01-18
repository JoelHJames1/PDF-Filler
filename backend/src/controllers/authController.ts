import { Request, Response } from 'express';
import { authService } from '../services';

/**
 * Request body for user registration
 */
interface RegisterRequestBody {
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
