import mongoose from 'mongoose';
import { MongoMemoryServer } from 'mongodb-memory-server';
import { User, IUser } from '../models/User';

describe('User Model', () => {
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

  describe('User creation', () => {
    it('should create a user with valid fields', async () => {
      const userData = {
        email: 'test@example.com',
        passwordHash: 'hashedPassword123',
      };

      const user = await User.create(userData);

      expect(user.email).toBe('test@example.com');
      expect(user.passwordHash).toBe('hashedPassword123');
      expect(user.createdAt).toBeInstanceOf(Date);
      expect(user._id).toBeDefined();
    });

    it('should convert email to lowercase', async () => {
      const userData = {
        email: 'TEST@EXAMPLE.COM',
        passwordHash: 'hashedPassword123',
      };

      const user = await User.create(userData);

      expect(user.email).toBe('test@example.com');
    });

    it('should trim whitespace from email', async () => {
      const userData = {
        email: '  test@example.com  ',
        passwordHash: 'hashedPassword123',
      };

      const user = await User.create(userData);

      expect(user.email).toBe('test@example.com');
    });

    it('should set createdAt to current date by default', async () => {
      const before = new Date();

      const user = await User.create({
        email: 'test@example.com',
        passwordHash: 'hashedPassword123',
      });

      const after = new Date();

      expect(user.createdAt.getTime()).toBeGreaterThanOrEqual(before.getTime());
      expect(user.createdAt.getTime()).toBeLessThanOrEqual(after.getTime());
    });
  });

  describe('Validation', () => {
    it('should require email', async () => {
      const user = new User({
        passwordHash: 'hashedPassword123',
      });

      await expect(user.validate()).rejects.toThrow(/email.*required/i);
    });

    it('should require passwordHash', async () => {
      const user = new User({
        email: 'test@example.com',
      });

      await expect(user.validate()).rejects.toThrow(/password.*required/i);
    });

    it('should reject invalid email format', async () => {
      const user = new User({
        email: 'invalid-email',
        passwordHash: 'hashedPassword123',
      });

      await expect(user.validate()).rejects.toThrow(/valid email/i);
    });

    it('should reject email without @ symbol', async () => {
      const user = new User({
        email: 'testexample.com',
        passwordHash: 'hashedPassword123',
      });

      await expect(user.validate()).rejects.toThrow(/valid email/i);
    });

    it('should reject email without domain', async () => {
      const user = new User({
        email: 'test@',
        passwordHash: 'hashedPassword123',
      });

      await expect(user.validate()).rejects.toThrow(/valid email/i);
    });
  });

  describe('Unique email constraint', () => {
    it('should not allow duplicate emails', async () => {
      await User.create({
        email: 'test@example.com',
        passwordHash: 'hashedPassword123',
      });

      await expect(
        User.create({
          email: 'test@example.com',
          passwordHash: 'anotherHash456',
        })
      ).rejects.toThrow();
    });

    it('should not allow duplicate emails with different casing', async () => {
      await User.create({
        email: 'test@example.com',
        passwordHash: 'hashedPassword123',
      });

      await expect(
        User.create({
          email: 'TEST@EXAMPLE.COM',
          passwordHash: 'anotherHash456',
        })
      ).rejects.toThrow();
    });
  });

  describe('Querying', () => {
    it('should find user by email', async () => {
      await User.create({
        email: 'findme@example.com',
        passwordHash: 'hashedPassword123',
      });

      const foundUser = await User.findOne({ email: 'findme@example.com' });

      expect(foundUser).not.toBeNull();
      expect(foundUser?.email).toBe('findme@example.com');
    });

    it('should return null for non-existent email', async () => {
      const foundUser = await User.findOne({ email: 'nonexistent@example.com' });

      expect(foundUser).toBeNull();
    });
  });
});
