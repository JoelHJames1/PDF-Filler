import { Request, Response } from 'express';
import { authService } from '../services/AuthService';

export const login = async (req: Request, res: Response): Promise<void> => {
  try {
    const { email, password } = req.body;

    if (!email || !password) {
      res.status(400).json({ error: 'Email and password are required' });
      return;
    }

    if (typeof email !== 'string' || typeof password !== 'string') {
      res.status(400).json({ error: 'Invalid input types' });
      return;
    }

    const result = await authService.loginUser(email, password);

    res.status(200).json({
      message: 'Login successful',
      token: result.token,
      user: result.user
    });
  } catch (error) {
    if (error instanceof Error && error.message === 'Invalid credentials') {
      res.status(401).json({ error: 'Invalid credentials' });
      return;
    }
    console.error('Login error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
};

export const register = async (req: Request, res: Response): Promise<void> => {
  try {
    const { email, username, password } = req.body;

    if (!email || !username || !password) {
      res.status(400).json({ error: 'Email, username, and password are required' });
      return;
    }

    if (typeof email !== 'string' || typeof username !== 'string' || typeof password !== 'string') {
      res.status(400).json({ error: 'Invalid input types' });
      return;
    }

    if (password.length < 6) {
      res.status(400).json({ error: 'Password must be at least 6 characters' });
      return;
    }

    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(email)) {
      res.status(400).json({ error: 'Invalid email format' });
      return;
    }

    const result = await authService.registerUser(email, username, password);

    res.status(201).json({
      message: 'Registration successful',
      token: result.token,
      user: result.user
    });
  } catch (error) {
    if (error instanceof Error) {
      if (error.message === 'Email already registered' || error.message === 'Username already taken') {
        res.status(409).json({ error: error.message });
        return;
      }
    }
    console.error('Registration error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
};
