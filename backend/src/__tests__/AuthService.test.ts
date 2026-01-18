import { AuthService, authService } from '../services/AuthService';

describe('AuthService', () => {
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
});
