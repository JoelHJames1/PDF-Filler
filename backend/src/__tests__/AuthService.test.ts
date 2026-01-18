import mongoose from 'mongoose';
import { MongoMemoryServer } from 'mongodb-memory-server';
import { AuthService, authService } from '../services/AuthService';
import { User } from '../models/User';
import { verifyToken } from '../middleware/auth';

describe('AuthService', () => {
  let mongoServer: MongoMemoryServer;

  beforeAll(async () => {
    mongoServer = await MongoMemoryServer.create();
    const uri = mongoServer.getUri();
    await mongoose.connect(uri);
  });

  afterAll(async () => {
    await mongoose.disconnect();
    await mongoServer.stop();
  });

  afterEach(async () => {
    await User.deleteMany({});
  });
  describe('hashPassword', () => {
    it('should hash a valid password', async () => {
      const service = new AuthService();
      const password = 'securePassword123';

      const hashedPassword = await service.hashPassword(password);

      expect(hashedPassword).toBeDefined();
      expect(typeof hashedPassword).toBe('string');
      expect(hashedPassword).not.toBe(password);
      // bcrypt hashes start with $2b$ (or $2a$, $2y$)
      expect(hashedPassword).toMatch(/^\$2[aby]\$/);
    });

    it('should generate different hashes for the same password', async () => {
      const service = new AuthService();
      const password = 'securePassword123';

      const hash1 = await service.hashPassword(password);
      const hash2 = await service.hashPassword(password);

      expect(hash1).not.toBe(hash2);
    });

    it('should throw error for empty password', async () => {
      const service = new AuthService();

      await expect(service.hashPassword('')).rejects.toThrow('Password must be a non-empty string');
    });

    it('should throw error for null password', async () => {
      const service = new AuthService();

      await expect(service.hashPassword(null as unknown as string)).rejects.toThrow(
        'Password must be a non-empty string'
      );
    });

    it('should throw error for undefined password', async () => {
      const service = new AuthService();

      await expect(service.hashPassword(undefined as unknown as string)).rejects.toThrow(
        'Password must be a non-empty string'
      );
    });

    it('should throw error for password shorter than 8 characters', async () => {
      const service = new AuthService();

      await expect(service.hashPassword('short')).rejects.toThrow(
        'Password must be at least 8 characters long'
      );
    });

    it('should accept password exactly 8 characters long', async () => {
      const service = new AuthService();
      const password = '12345678';

      const hashedPassword = await service.hashPassword(password);

      expect(hashedPassword).toBeDefined();
      expect(hashedPassword).toMatch(/^\$2[aby]\$/);
    });

    it('should handle long passwords', async () => {
      const service = new AuthService();
      const longPassword = 'a'.repeat(100);

      const hashedPassword = await service.hashPassword(longPassword);

      expect(hashedPassword).toBeDefined();
    });

    it('should handle special characters in password', async () => {
      const service = new AuthService();
      const password = 'P@$$w0rd!#%&*()';

      const hashedPassword = await service.hashPassword(password);

      expect(hashedPassword).toBeDefined();
      expect(hashedPassword).toMatch(/^\$2[aby]\$/);
    });

    it('should handle unicode characters in password', async () => {
      const service = new AuthService();
      const password = 'secureP@ss\u00f1\u00e9';

      const hashedPassword = await service.hashPassword(password);

      expect(hashedPassword).toBeDefined();
    });

    it('should use custom salt rounds', async () => {
      const lowSaltService = new AuthService(4);
      const password = 'securePassword123';

      const hashedPassword = await lowSaltService.hashPassword(password);

      expect(hashedPassword).toBeDefined();
      // Cost factor should be 04 (padded)
      expect(hashedPassword).toMatch(/^\$2[aby]\$04\$/);
    });
  });

  describe('verifyPassword', () => {
    it('should return true for matching password and hash', async () => {
      const service = new AuthService();
      const password = 'securePassword123';
      const hashedPassword = await service.hashPassword(password);

      const isMatch = await service.verifyPassword(password, hashedPassword);

      expect(isMatch).toBe(true);
    });

    it('should return false for non-matching password', async () => {
      const service = new AuthService();
      const password = 'securePassword123';
      const wrongPassword = 'wrongPassword456';
      const hashedPassword = await service.hashPassword(password);

      const isMatch = await service.verifyPassword(wrongPassword, hashedPassword);

      expect(isMatch).toBe(false);
    });

    it('should return false for similar but different password', async () => {
      const service = new AuthService();
      const password = 'securePassword123';
      const similarPassword = 'securePassword124';
      const hashedPassword = await service.hashPassword(password);

      const isMatch = await service.verifyPassword(similarPassword, hashedPassword);

      expect(isMatch).toBe(false);
    });

    it('should throw error for empty password', async () => {
      const service = new AuthService();
      const hashedPassword = await service.hashPassword('validPassword123');

      await expect(service.verifyPassword('', hashedPassword)).rejects.toThrow(
        'Password must be a non-empty string'
      );
    });

    it('should throw error for empty hashed password', async () => {
      const service = new AuthService();

      await expect(service.verifyPassword('validPassword123', '')).rejects.toThrow(
        'Hashed password must be a non-empty string'
      );
    });

    it('should throw error for null password', async () => {
      const service = new AuthService();
      const hashedPassword = await service.hashPassword('validPassword123');

      await expect(
        service.verifyPassword(null as unknown as string, hashedPassword)
      ).rejects.toThrow('Password must be a non-empty string');
    });

    it('should throw error for null hashed password', async () => {
      const service = new AuthService();

      await expect(
        service.verifyPassword('validPassword123', null as unknown as string)
      ).rejects.toThrow('Hashed password must be a non-empty string');
    });

    it('should handle special characters correctly', async () => {
      const service = new AuthService();
      const password = 'P@$$w0rd!#%&*()';
      const hashedPassword = await service.hashPassword(password);

      const isMatch = await service.verifyPassword(password, hashedPassword);

      expect(isMatch).toBe(true);
    });

    it('should work across different AuthService instances', async () => {
      const service1 = new AuthService();
      const service2 = new AuthService();
      const password = 'securePassword123';

      const hashedPassword = await service1.hashPassword(password);
      const isMatch = await service2.verifyPassword(password, hashedPassword);

      expect(isMatch).toBe(true);
    });
  });

  describe('singleton instance', () => {
    it('should export a singleton authService instance', () => {
      expect(authService).toBeDefined();
      expect(authService).toBeInstanceOf(AuthService);
    });

    it('should hash and verify password using singleton', async () => {
      const password = 'singletonTest123';

      const hashedPassword = await authService.hashPassword(password);
      const isMatch = await authService.verifyPassword(password, hashedPassword);

      expect(isMatch).toBe(true);
    });
  });

  describe('registerUser', () => {
    it('should register a new user with valid email and password', async () => {
      const service = new AuthService();
      const email = 'newuser@example.com';
      const password = 'securePassword123';

      const result = await service.registerUser(email, password);

      expect(result.user.email).toBe(email);
      expect(result.user.id).toBeDefined();
      expect(result.user.createdAt).toBeInstanceOf(Date);
      expect(result.token).toBeDefined();
      expect(typeof result.token).toBe('string');
    });

    it('should store the user in the database', async () => {
      const service = new AuthService();
      const email = 'stored@example.com';
      const password = 'securePassword123';

      await service.registerUser(email, password);

      const user = await User.findOne({ email });
      expect(user).not.toBeNull();
      expect(user?.email).toBe(email);
    });

    it('should hash the password before storing', async () => {
      const service = new AuthService();
      const email = 'hashed@example.com';
      const password = 'securePassword123';

      await service.registerUser(email, password);

      const user = await User.findOne({ email });
      expect(user?.passwordHash).not.toBe(password);
      expect(user?.passwordHash).toMatch(/^\$2[aby]\$/);
    });

    it('should return a valid JWT token', async () => {
      const service = new AuthService();
      const email = 'tokenuser@example.com';
      const password = 'securePassword123';

      const result = await service.registerUser(email, password);

      const decoded = verifyToken(result.token);
      expect(decoded.email).toBe(email);
      expect(decoded.userId).toBe(result.user.id);
    });

    it('should normalize email to lowercase', async () => {
      const service = new AuthService();
      const email = 'UPPERCASE@EXAMPLE.COM';
      const password = 'securePassword123';

      const result = await service.registerUser(email, password);

      expect(result.user.email).toBe('uppercase@example.com');
    });

    it('should trim whitespace from email', async () => {
      const service = new AuthService();
      const email = '  trimmed@example.com  ';
      const password = 'securePassword123';

      const result = await service.registerUser(email, password);

      expect(result.user.email).toBe('trimmed@example.com');
    });

    it('should throw error for empty email', async () => {
      const service = new AuthService();

      await expect(service.registerUser('', 'securePassword123')).rejects.toThrow(
        'Email must be a non-empty string'
      );
    });

    it('should throw error for null email', async () => {
      const service = new AuthService();

      await expect(
        service.registerUser(null as unknown as string, 'securePassword123')
      ).rejects.toThrow('Email must be a non-empty string');
    });

    it('should throw error for invalid email format', async () => {
      const service = new AuthService();

      await expect(service.registerUser('invalid-email', 'securePassword123')).rejects.toThrow(
        'Please provide a valid email address'
      );
    });

    it('should throw error for email without domain', async () => {
      const service = new AuthService();

      await expect(service.registerUser('test@', 'securePassword123')).rejects.toThrow(
        'Please provide a valid email address'
      );
    });

    it('should throw error for short password', async () => {
      const service = new AuthService();

      await expect(service.registerUser('test@example.com', 'short')).rejects.toThrow(
        'Password must be at least 8 characters long'
      );
    });

    it('should throw error for empty password', async () => {
      const service = new AuthService();

      await expect(service.registerUser('test@example.com', '')).rejects.toThrow(
        'Password must be a non-empty string'
      );
    });

    it('should throw error if email already registered', async () => {
      const service = new AuthService();
      const email = 'duplicate@example.com';
      const password = 'securePassword123';

      await service.registerUser(email, password);

      await expect(service.registerUser(email, 'differentPassword123')).rejects.toThrow(
        'Email already registered'
      );
    });

    it('should throw error for duplicate email with different casing', async () => {
      const service = new AuthService();

      await service.registerUser('duplicate@example.com', 'securePassword123');

      await expect(
        service.registerUser('DUPLICATE@EXAMPLE.COM', 'differentPassword123')
      ).rejects.toThrow('Email already registered');
    });
  });

  describe('loginUser', () => {
    const testEmail = 'login@example.com';
    const testPassword = 'securePassword123';

    beforeEach(async () => {
      const service = new AuthService();
      await service.registerUser(testEmail, testPassword);
    });

    it('should login with valid credentials', async () => {
      const service = new AuthService();

      const result = await service.loginUser(testEmail, testPassword);

      expect(result.user.email).toBe(testEmail);
      expect(result.user.id).toBeDefined();
      expect(result.token).toBeDefined();
    });

    it('should return a valid JWT token on login', async () => {
      const service = new AuthService();

      const result = await service.loginUser(testEmail, testPassword);

      const decoded = verifyToken(result.token);
      expect(decoded.email).toBe(testEmail);
      expect(decoded.userId).toBe(result.user.id);
    });

    it('should login with uppercase email', async () => {
      const service = new AuthService();

      const result = await service.loginUser('LOGIN@EXAMPLE.COM', testPassword);

      expect(result.user.email).toBe(testEmail);
    });

    it('should login with whitespace-trimmed email', async () => {
      const service = new AuthService();

      const result = await service.loginUser('  login@example.com  ', testPassword);

      expect(result.user.email).toBe(testEmail);
    });

    it('should throw error for non-existent email', async () => {
      const service = new AuthService();

      await expect(
        service.loginUser('nonexistent@example.com', testPassword)
      ).rejects.toThrow('Invalid email or password');
    });

    it('should throw error for wrong password', async () => {
      const service = new AuthService();

      await expect(service.loginUser(testEmail, 'wrongPassword123')).rejects.toThrow(
        'Invalid email or password'
      );
    });

    it('should throw error for empty email', async () => {
      const service = new AuthService();

      await expect(service.loginUser('', testPassword)).rejects.toThrow(
        'Email must be a non-empty string'
      );
    });

    it('should throw error for null email', async () => {
      const service = new AuthService();

      await expect(
        service.loginUser(null as unknown as string, testPassword)
      ).rejects.toThrow('Email must be a non-empty string');
    });

    it('should throw error for empty password', async () => {
      const service = new AuthService();

      await expect(service.loginUser(testEmail, '')).rejects.toThrow(
        'Password must be a non-empty string'
      );
    });

    it('should throw error for null password', async () => {
      const service = new AuthService();

      await expect(
        service.loginUser(testEmail, null as unknown as string)
      ).rejects.toThrow('Password must be a non-empty string');
    });

    it('should not reveal whether email exists for wrong password', async () => {
      const service = new AuthService();

      // Both should have the same generic error message
      await expect(
        service.loginUser('nonexistent@example.com', 'anyPassword123')
      ).rejects.toThrow('Invalid email or password');

      await expect(service.loginUser(testEmail, 'wrongPassword123')).rejects.toThrow(
        'Invalid email or password'
      );
    });
  });

  describe('registerUser and loginUser integration', () => {
    it('should allow login after registration', async () => {
      const service = new AuthService();
      const email = 'integration@example.com';
      const password = 'securePassword123';

      await service.registerUser(email, password);
      const loginResult = await service.loginUser(email, password);

      expect(loginResult.user.email).toBe(email);
      expect(loginResult.token).toBeDefined();
    });

    it('should issue valid tokens for both register and login', async () => {
      const service = new AuthService();
      const email = 'tokens@example.com';
      const password = 'securePassword123';

      const registerResult = await service.registerUser(email, password);
      const loginResult = await service.loginUser(email, password);

      // Both tokens should be valid for the same user
      const registerDecoded = verifyToken(registerResult.token);
      const loginDecoded = verifyToken(loginResult.token);
      expect(registerDecoded.userId).toBe(loginDecoded.userId);
      expect(registerDecoded.email).toBe(loginDecoded.email);
      expect(registerDecoded.email).toBe(email);
    });

    it('should use singleton for register and login', async () => {
      const email = 'singleton@example.com';
      const password = 'securePassword123';

      await authService.registerUser(email, password);
      const loginResult = await authService.loginUser(email, password);

      expect(loginResult.user.email).toBe(email);
    });
  });
});
