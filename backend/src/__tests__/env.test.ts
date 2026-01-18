describe('Environment Configuration', () => {
  const originalEnv = process.env;

  beforeEach(() => {
    jest.resetModules();
    process.env = { ...originalEnv };
  });

  afterAll(() => {
    process.env = originalEnv;
  });

  describe('env validation', () => {
    it('should load with default values in test environment', async () => {
      process.env.NODE_ENV = 'test';
      const { env } = await import('../config/env');

      expect(env.nodeEnv).toBe('test');
      expect(env.port).toBe(3000);
      expect(env.jwtSecret).toBe('test-jwt-secret');
      expect(env.jwtExpiresIn).toBe('2h');
      expect(env.uploadDir).toBe('./uploads');
      expect(env.maxFileSize).toBe(52428800);
    });

    it('should use provided environment variables', async () => {
      process.env.NODE_ENV = 'production';
      process.env.PORT = '4000';
      process.env.MONGODB_URI = 'mongodb://custom:27017/test';
      process.env.JWT_SECRET = 'my-custom-secret';
      process.env.JWT_EXPIRES_IN = '1h';
      process.env.UPLOAD_DIR = '/custom/uploads';
      process.env.MAX_FILE_SIZE = '10485760';

      const { env } = await import('../config/env');

      expect(env.nodeEnv).toBe('production');
      expect(env.port).toBe(4000);
      expect(env.mongodbUri).toBe('mongodb://custom:27017/test');
      expect(env.jwtSecret).toBe('my-custom-secret');
      expect(env.jwtExpiresIn).toBe('1h');
      expect(env.uploadDir).toBe('/custom/uploads');
      expect(env.maxFileSize).toBe(10485760);
    });

    it('should throw error for missing required variables in production', async () => {
      process.env.NODE_ENV = 'production';
      delete process.env.MONGODB_URI;
      delete process.env.JWT_SECRET;

      await expect(import('../config/env')).rejects.toThrow(
        'Missing required environment variable'
      );
    });

    it('should throw error for invalid PORT number', async () => {
      process.env.NODE_ENV = 'test';
      process.env.PORT = 'not-a-number';

      await expect(import('../config/env')).rejects.toThrow(
        'Environment variable PORT must be a valid number'
      );
    });

    it('should throw error for invalid MAX_FILE_SIZE number', async () => {
      process.env.NODE_ENV = 'test';
      process.env.MAX_FILE_SIZE = 'invalid';

      await expect(import('../config/env')).rejects.toThrow(
        'Environment variable MAX_FILE_SIZE must be a valid number'
      );
    });

    it('should default NODE_ENV to development when not set', async () => {
      delete process.env.NODE_ENV;
      process.env.MONGODB_URI = 'mongodb://localhost:27017/test';
      process.env.JWT_SECRET = 'test-secret';

      const { env } = await import('../config/env');

      expect(env.nodeEnv).toBe('development');
    });
  });
});
