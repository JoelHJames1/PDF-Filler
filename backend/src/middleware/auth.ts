import { Request, Response, NextFunction } from 'express';
import jwt, { JwtPayload, SignOptions } from 'jsonwebtoken';
import { env } from '../config';

/**
 * JWT payload interface for user authentication
 */
export interface JwtUserPayload extends JwtPayload {
  userId: string;
  email: string;
}

/**
 * Extended Express Request interface with user information
 */
export interface AuthenticatedRequest extends Request {
  user?: JwtUserPayload;
}

/**
 * Options for JWT token generation
 */
export interface TokenOptions {
  expiresIn?: string;
}

/**
 * Issues a JWT token for a user
 * @param userId - The user's unique identifier
 * @param email - The user's email address
 * @param options - Optional token configuration
 * @returns Signed JWT token string
 */
export function issueToken(userId: string, email: string, options?: TokenOptions): string {
  if (!userId || typeof userId !== 'string') {
    throw new Error('User ID must be a non-empty string');
  }

  if (!email || typeof email !== 'string') {
    throw new Error('Email must be a non-empty string');
  }

  const payload: JwtUserPayload = {
    userId,
    email,
  };

  const signOptions: SignOptions = {
    expiresIn: options?.expiresIn || env.jwtExpiresIn,
  } as SignOptions;

  return jwt.sign(payload, env.jwtSecret, signOptions);
}

/**
 * Verifies a JWT token and returns the decoded payload
 * @param token - The JWT token to verify
 * @returns Decoded JWT payload
 * @throws Error if token is invalid or expired
 */
export function verifyToken(token: string): JwtUserPayload {
  if (!token || typeof token !== 'string') {
    throw new Error('Token must be a non-empty string');
  }

  const decoded = jwt.verify(token, env.jwtSecret) as JwtUserPayload;
  return decoded;
}

/**
 * Express middleware that authenticates requests using JWT
 * Extracts token from Authorization header (Bearer scheme)
 * Attaches decoded user payload to request object
 */
export function authenticateJWT(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): void {
  const authHeader = req.headers.authorization;

  if (!authHeader) {
    res.status(401).json({ error: 'Authorization header is required' });
    return;
  }

  const parts = authHeader.split(' ');

  if (parts.length !== 2 || parts[0] !== 'Bearer') {
    res.status(401).json({ error: 'Authorization header must use Bearer scheme' });
    return;
  }

  const token = parts[1];

  try {
    const decoded = verifyToken(token);
    req.user = decoded;
    next();
  } catch (error) {
    if (error instanceof jwt.TokenExpiredError) {
      res.status(401).json({ error: 'Token has expired' });
      return;
    }

    if (error instanceof jwt.JsonWebTokenError) {
      res.status(401).json({ error: 'Invalid token' });
      return;
    }

    res.status(401).json({ error: 'Authentication failed' });
  }
}
