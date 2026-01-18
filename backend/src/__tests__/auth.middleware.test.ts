import { Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';
import {
  issueToken,
  verifyToken,
  authenticateJWT,
  JwtUserPayload,
  AuthenticatedRequest,
} from '../middleware/auth';
import { env } from '../config';

describe('JWT Authentication Middleware', () => {
  const testUserId = '507f1f77bcf86cd799439011';
  const testEmail = 'test@example.com';

  describe('issueToken', () => {
    it('should issue a valid JWT token', () => {
      const token = issueToken(testUserId, testEmail);

      expect(token).toBeDefined();
      expect(typeof token).toBe('string');
      expect(token.split('.')).toHaveLength(3); // JWT has 3 parts
    });

    it('should include userId and email in token payload', () => {
      const token = issueToken(testUserId, testEmail);
      const decoded = jwt.decode(token) as JwtUserPayload;

      expect(decoded.userId).toBe(testUserId);
      expect(decoded.email).toBe(testEmail);
    });

    it('should include expiration in token', () => {
      const token = issueToken(testUserId, testEmail);
      const decoded = jwt.decode(token) as JwtUserPayload;

      expect(decoded.exp).toBeDefined();
      expect(decoded.iat).toBeDefined();
    });

    it('should allow custom expiration time', () => {
      const token = issueToken(testUserId, testEmail, { expiresIn: '1h' });
      const decoded = jwt.decode(token) as JwtUserPayload;

      expect(decoded.exp).toBeDefined();
      // Token should expire in approximately 1 hour
      const oneHourFromNow = Math.floor(Date.now() / 1000) + 3600;
      expect(decoded.exp).toBeGreaterThan(oneHourFromNow - 10);
      expect(decoded.exp).toBeLessThan(oneHourFromNow + 10);
    });

    it('should throw error for empty userId', () => {
      expect(() => issueToken('', testEmail)).toThrow('User ID must be a non-empty string');
    });

    it('should throw error for null userId', () => {
      expect(() => issueToken(null as unknown as string, testEmail)).toThrow(
        'User ID must be a non-empty string'
      );
    });

    it('should throw error for undefined userId', () => {
      expect(() => issueToken(undefined as unknown as string, testEmail)).toThrow(
        'User ID must be a non-empty string'
      );
    });

    it('should throw error for empty email', () => {
      expect(() => issueToken(testUserId, '')).toThrow('Email must be a non-empty string');
    });

    it('should throw error for null email', () => {
      expect(() => issueToken(testUserId, null as unknown as string)).toThrow(
        'Email must be a non-empty string'
      );
    });

    it('should throw error for undefined email', () => {
      expect(() => issueToken(testUserId, undefined as unknown as string)).toThrow(
        'Email must be a non-empty string'
      );
    });
  });

  describe('verifyToken', () => {
    it('should verify and decode a valid token', () => {
      const token = issueToken(testUserId, testEmail);
      const decoded = verifyToken(token);

      expect(decoded.userId).toBe(testUserId);
      expect(decoded.email).toBe(testEmail);
    });

    it('should throw error for empty token', () => {
      expect(() => verifyToken('')).toThrow('Token must be a non-empty string');
    });

    it('should throw error for null token', () => {
      expect(() => verifyToken(null as unknown as string)).toThrow(
        'Token must be a non-empty string'
      );
    });

    it('should throw error for undefined token', () => {
      expect(() => verifyToken(undefined as unknown as string)).toThrow(
        'Token must be a non-empty string'
      );
    });

    it('should throw error for invalid token format', () => {
      expect(() => verifyToken('not-a-valid-token')).toThrow();
    });

    it('should throw error for token signed with different secret', () => {
      const fakeToken = jwt.sign({ userId: testUserId, email: testEmail }, 'wrong-secret');
      expect(() => verifyToken(fakeToken)).toThrow();
    });

    it('should throw error for expired token', () => {
      // Create a token that expired 1 hour ago
      const expiredToken = jwt.sign({ userId: testUserId, email: testEmail }, env.jwtSecret, {
        expiresIn: '-1h',
      });

      expect(() => verifyToken(expiredToken)).toThrow();
    });

    it('should throw error for tampered token payload', () => {
      const token = issueToken(testUserId, testEmail);
      const parts = token.split('.');

      // Tamper with the payload
      const payload = JSON.parse(Buffer.from(parts[1], 'base64').toString());
      payload.userId = 'tampered-id';
      parts[1] = Buffer.from(JSON.stringify(payload)).toString('base64');

      const tamperedToken = parts.join('.');
      expect(() => verifyToken(tamperedToken)).toThrow();
    });
  });

  describe('authenticateJWT middleware', () => {
    let mockRequest: Partial<AuthenticatedRequest>;
    let mockResponse: Partial<Response>;
    let nextFunction: NextFunction;
    let jsonMock: jest.Mock;
    let statusMock: jest.Mock;

    beforeEach(() => {
      jsonMock = jest.fn();
      statusMock = jest.fn().mockReturnValue({ json: jsonMock });

      mockRequest = {
        headers: {},
      };
      mockResponse = {
        status: statusMock,
        json: jsonMock,
      };
      nextFunction = jest.fn();
    });

    it('should call next() and attach user for valid token', () => {
      const token = issueToken(testUserId, testEmail);
      mockRequest.headers = { authorization: `Bearer ${token}` };

      authenticateJWT(mockRequest as AuthenticatedRequest, mockResponse as Response, nextFunction);

      expect(nextFunction).toHaveBeenCalled();
      expect(mockRequest.user).toBeDefined();
      expect(mockRequest.user?.userId).toBe(testUserId);
      expect(mockRequest.user?.email).toBe(testEmail);
    });

    it('should return 401 when authorization header is missing', () => {
      mockRequest.headers = {};

      authenticateJWT(mockRequest as AuthenticatedRequest, mockResponse as Response, nextFunction);

      expect(statusMock).toHaveBeenCalledWith(401);
      expect(jsonMock).toHaveBeenCalledWith({ error: 'Authorization header is required' });
      expect(nextFunction).not.toHaveBeenCalled();
    });

    it('should return 401 for non-Bearer scheme', () => {
      mockRequest.headers = { authorization: 'Basic sometoken' };

      authenticateJWT(mockRequest as AuthenticatedRequest, mockResponse as Response, nextFunction);

      expect(statusMock).toHaveBeenCalledWith(401);
      expect(jsonMock).toHaveBeenCalledWith({
        error: 'Authorization header must use Bearer scheme',
      });
      expect(nextFunction).not.toHaveBeenCalled();
    });

    it('should return 401 for malformed authorization header', () => {
      mockRequest.headers = { authorization: 'Bearer' };

      authenticateJWT(mockRequest as AuthenticatedRequest, mockResponse as Response, nextFunction);

      expect(statusMock).toHaveBeenCalledWith(401);
      expect(jsonMock).toHaveBeenCalledWith({
        error: 'Authorization header must use Bearer scheme',
      });
      expect(nextFunction).not.toHaveBeenCalled();
    });

    it('should return 401 for invalid token', () => {
      mockRequest.headers = { authorization: 'Bearer invalid-token' };

      authenticateJWT(mockRequest as AuthenticatedRequest, mockResponse as Response, nextFunction);

      expect(statusMock).toHaveBeenCalledWith(401);
      expect(jsonMock).toHaveBeenCalledWith({ error: 'Invalid token' });
      expect(nextFunction).not.toHaveBeenCalled();
    });

    it('should return 401 for expired token', () => {
      const expiredToken = jwt.sign({ userId: testUserId, email: testEmail }, env.jwtSecret, {
        expiresIn: '-1h',
      });
      mockRequest.headers = { authorization: `Bearer ${expiredToken}` };

      authenticateJWT(mockRequest as AuthenticatedRequest, mockResponse as Response, nextFunction);

      expect(statusMock).toHaveBeenCalledWith(401);
      expect(jsonMock).toHaveBeenCalledWith({ error: 'Token has expired' });
      expect(nextFunction).not.toHaveBeenCalled();
    });

    it('should return 401 for token with wrong signature', () => {
      const wrongSecretToken = jwt.sign({ userId: testUserId, email: testEmail }, 'wrong-secret');
      mockRequest.headers = { authorization: `Bearer ${wrongSecretToken}` };

      authenticateJWT(mockRequest as AuthenticatedRequest, mockResponse as Response, nextFunction);

      expect(statusMock).toHaveBeenCalledWith(401);
      expect(jsonMock).toHaveBeenCalledWith({ error: 'Invalid token' });
      expect(nextFunction).not.toHaveBeenCalled();
    });

    it('should handle authorization header with extra spaces', () => {
      mockRequest.headers = { authorization: 'Bearer  token  extra' };

      authenticateJWT(mockRequest as AuthenticatedRequest, mockResponse as Response, nextFunction);

      expect(statusMock).toHaveBeenCalledWith(401);
      expect(jsonMock).toHaveBeenCalledWith({
        error: 'Authorization header must use Bearer scheme',
      });
      expect(nextFunction).not.toHaveBeenCalled();
    });

    it('should work with lowercase bearer', () => {
      const token = issueToken(testUserId, testEmail);
      mockRequest.headers = { authorization: `bearer ${token}` };

      authenticateJWT(mockRequest as AuthenticatedRequest, mockResponse as Response, nextFunction);

      // Should fail because we expect exact 'Bearer' match
      expect(statusMock).toHaveBeenCalledWith(401);
      expect(nextFunction).not.toHaveBeenCalled();
    });
  });

  describe('Token integration', () => {
    it('should issue and verify token in round trip', () => {
      const token = issueToken(testUserId, testEmail);
      const decoded = verifyToken(token);

      expect(decoded.userId).toBe(testUserId);
      expect(decoded.email).toBe(testEmail);
    });

    it('should work with special characters in email', () => {
      const specialEmail = 'user+tag@example.com';
      const token = issueToken(testUserId, specialEmail);
      const decoded = verifyToken(token);

      expect(decoded.email).toBe(specialEmail);
    });

    it('should work with MongoDB ObjectId format userId', () => {
      const objectId = '507f1f77bcf86cd799439011';
      const token = issueToken(objectId, testEmail);
      const decoded = verifyToken(token);

      expect(decoded.userId).toBe(objectId);
    });
  });
});
