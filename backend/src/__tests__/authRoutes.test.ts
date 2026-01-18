import mongoose from 'mongoose';
import { MongoMemoryServer } from 'mongodb-memory-server';
import request from 'supertest';
import { createApp } from '../app';
import { User } from '../models/User';
import { verifyToken } from '../middleware/auth';
import { Application } from 'express';

describe('Auth Routes', () => {
  let mongoServer: MongoMemoryServer;
  let app: Application;

  beforeAll(async () => {
    mongoServer = await MongoMemoryServer.create();
    const uri = mongoServer.getUri();
    await mongoose.connect(uri);
    app = createApp();
  });

  afterAll(async () => {
    await mongoose.disconnect();
    await mongoServer.stop();
  });

  afterEach(async () => {
    await User.deleteMany({});
  });

  describe('POST /api/auth/register', () => {
    describe('successful registration', () => {
      it('should register a new user with valid credentials', async () => {
        const response = await request(app).post('/api/auth/register').send({
          email: 'test@example.com',
          password: 'securePassword123',
        });

        expect(response.status).toBe(201);
        expect(response.body.message).toBe('User registered successfully');
        expect(response.body.user).toBeDefined();
        expect(response.body.user.email).toBe('test@example.com');
        expect(response.body.user.id).toBeDefined();
        expect(response.body.user.createdAt).toBeDefined();
        expect(response.body.token).toBeDefined();
      });

      it('should return a valid JWT token', async () => {
        const response = await request(app).post('/api/auth/register').send({
          email: 'test@example.com',
          password: 'securePassword123',
        });

        expect(response.status).toBe(201);

        const decoded = verifyToken(response.body.token);
        expect(decoded.email).toBe('test@example.com');
        expect(decoded.userId).toBe(response.body.user.id);
      });

      it('should store the user in the database', async () => {
        const response = await request(app).post('/api/auth/register').send({
          email: 'test@example.com',
          password: 'securePassword123',
        });

        expect(response.status).toBe(201);

        const user = await User.findOne({ email: 'test@example.com' });
        expect(user).toBeDefined();
        expect(user?.email).toBe('test@example.com');
      });

      it('should store hashed password, not plaintext', async () => {
        const password = 'securePassword123';
        const response = await request(app).post('/api/auth/register').send({
          email: 'test@example.com',
          password,
        });

        expect(response.status).toBe(201);

        const user = await User.findOne({ email: 'test@example.com' });
        expect(user?.passwordHash).not.toBe(password);
        expect(user?.passwordHash).toMatch(/^\$2[aby]\$/);
      });

      it('should normalize email to lowercase', async () => {
        const response = await request(app).post('/api/auth/register').send({
          email: 'TEST@EXAMPLE.COM',
          password: 'securePassword123',
        });

        expect(response.status).toBe(201);
        expect(response.body.user.email).toBe('test@example.com');

        const user = await User.findOne({ email: 'test@example.com' });
        expect(user).toBeDefined();
      });

      it('should trim whitespace from email', async () => {
        const response = await request(app).post('/api/auth/register').send({
          email: '  test@example.com  ',
          password: 'securePassword123',
        });

        expect(response.status).toBe(201);
        expect(response.body.user.email).toBe('test@example.com');
      });

      it('should not expose password hash in response', async () => {
        const response = await request(app).post('/api/auth/register').send({
          email: 'test@example.com',
          password: 'securePassword123',
        });

        expect(response.status).toBe(201);
        expect(response.body.user.passwordHash).toBeUndefined();
        expect(response.body.user.password).toBeUndefined();
      });
    });

    describe('validation errors', () => {
      it('should return 400 when email is missing', async () => {
        const response = await request(app).post('/api/auth/register').send({
          password: 'securePassword123',
        });

        expect(response.status).toBe(400);
        expect(response.body.error).toBe('Email is required');
      });

      it('should return 400 when password is missing', async () => {
        const response = await request(app).post('/api/auth/register').send({
          email: 'test@example.com',
        });

        expect(response.status).toBe(400);
        expect(response.body.error).toBe('Password is required');
      });

      it('should return 400 when both email and password are missing', async () => {
        const response = await request(app).post('/api/auth/register').send({});

        expect(response.status).toBe(400);
        expect(response.body.error).toBe('Email is required');
      });

      it('should return 400 for invalid email format', async () => {
        const response = await request(app).post('/api/auth/register').send({
          email: 'not-an-email',
          password: 'securePassword123',
        });

        expect(response.status).toBe(400);
        expect(response.body.error).toBe('Please provide a valid email address');
      });

      it('should return 400 for email without domain', async () => {
        const response = await request(app).post('/api/auth/register').send({
          email: 'test@',
          password: 'securePassword123',
        });

        expect(response.status).toBe(400);
        expect(response.body.error).toBe('Please provide a valid email address');
      });

      it('should return 400 for password less than 8 characters', async () => {
        const response = await request(app).post('/api/auth/register').send({
          email: 'test@example.com',
          password: 'short',
        });

        expect(response.status).toBe(400);
        expect(response.body.error).toBe('Password must be at least 8 characters long');
      });

      it('should return 400 for empty email string', async () => {
        const response = await request(app).post('/api/auth/register').send({
          email: '',
          password: 'securePassword123',
        });

        expect(response.status).toBe(400);
        expect(response.body.error).toBe('Email is required');
      });

      it('should return 400 for empty password string', async () => {
        const response = await request(app).post('/api/auth/register').send({
          email: 'test@example.com',
          password: '',
        });

        expect(response.status).toBe(400);
        expect(response.body.error).toBe('Password is required');
      });
    });

    describe('duplicate email handling', () => {
      it('should return 409 when email is already registered', async () => {
        // Register first user
        await request(app).post('/api/auth/register').send({
          email: 'test@example.com',
          password: 'securePassword123',
        });

        // Try to register with same email
        const response = await request(app).post('/api/auth/register').send({
          email: 'test@example.com',
          password: 'differentPassword123',
        });

        expect(response.status).toBe(409);
        expect(response.body.error).toBe('Email already registered');
      });

      it('should detect duplicate email regardless of case', async () => {
        // Register with lowercase
        await request(app).post('/api/auth/register').send({
          email: 'test@example.com',
          password: 'securePassword123',
        });

        // Try to register with uppercase
        const response = await request(app).post('/api/auth/register').send({
          email: 'TEST@EXAMPLE.COM',
          password: 'differentPassword123',
        });

        expect(response.status).toBe(409);
        expect(response.body.error).toBe('Email already registered');
      });
    });

    describe('content type handling', () => {
      it('should accept application/json content type', async () => {
        const response = await request(app)
          .post('/api/auth/register')
          .set('Content-Type', 'application/json')
          .send({
            email: 'test@example.com',
            password: 'securePassword123',
          });

        expect(response.status).toBe(201);
      });
    });
  });

  describe('POST /api/auth/login', () => {
    const testUser = {
      email: 'test@example.com',
      password: 'securePassword123',
    };

    beforeEach(async () => {
      // Register a user before each login test
      await request(app).post('/api/auth/register').send(testUser);
    });

    describe('successful login', () => {
      it('should login with valid credentials', async () => {
        const response = await request(app).post('/api/auth/login').send({
          email: testUser.email,
          password: testUser.password,
        });

        expect(response.status).toBe(200);
        expect(response.body.message).toBe('Login successful');
        expect(response.body.user).toBeDefined();
        expect(response.body.user.email).toBe(testUser.email);
        expect(response.body.user.id).toBeDefined();
        expect(response.body.token).toBeDefined();
      });

      it('should return a valid JWT token', async () => {
        const response = await request(app).post('/api/auth/login').send({
          email: testUser.email,
          password: testUser.password,
        });

        expect(response.status).toBe(200);

        const decoded = verifyToken(response.body.token);
        expect(decoded.email).toBe(testUser.email);
        expect(decoded.userId).toBe(response.body.user.id);
      });

      it('should login with case-insensitive email', async () => {
        const response = await request(app).post('/api/auth/login').send({
          email: 'TEST@EXAMPLE.COM',
          password: testUser.password,
        });

        expect(response.status).toBe(200);
        expect(response.body.user.email).toBe('test@example.com');
      });

      it('should login with trimmed email', async () => {
        const response = await request(app).post('/api/auth/login').send({
          email: '  test@example.com  ',
          password: testUser.password,
        });

        expect(response.status).toBe(200);
        expect(response.body.user.email).toBe('test@example.com');
      });

      it('should not expose password hash in response', async () => {
        const response = await request(app).post('/api/auth/login').send({
          email: testUser.email,
          password: testUser.password,
        });

        expect(response.status).toBe(200);
        expect(response.body.user.passwordHash).toBeUndefined();
        expect(response.body.user.password).toBeUndefined();
      });
    });

    describe('validation errors', () => {
      it('should return 400 when email is missing', async () => {
        const response = await request(app).post('/api/auth/login').send({
          password: testUser.password,
        });

        expect(response.status).toBe(400);
        expect(response.body.error).toBe('Email is required');
      });

      it('should return 400 when password is missing', async () => {
        const response = await request(app).post('/api/auth/login').send({
          email: testUser.email,
        });

        expect(response.status).toBe(400);
        expect(response.body.error).toBe('Password is required');
      });

      it('should return 400 when both email and password are missing', async () => {
        const response = await request(app).post('/api/auth/login').send({});

        expect(response.status).toBe(400);
        expect(response.body.error).toBe('Email is required');
      });

      it('should return 400 for empty email string', async () => {
        const response = await request(app).post('/api/auth/login').send({
          email: '',
          password: testUser.password,
        });

        expect(response.status).toBe(400);
        expect(response.body.error).toBe('Email is required');
      });

      it('should return 400 for empty password string', async () => {
        const response = await request(app).post('/api/auth/login').send({
          email: testUser.email,
          password: '',
        });

        expect(response.status).toBe(400);
        expect(response.body.error).toBe('Password is required');
      });
    });

    describe('authentication errors', () => {
      it('should return 401 for non-existent email', async () => {
        const response = await request(app).post('/api/auth/login').send({
          email: 'nonexistent@example.com',
          password: testUser.password,
        });

        expect(response.status).toBe(401);
        expect(response.body.error).toBe('Invalid email or password');
      });

      it('should return 401 for wrong password', async () => {
        const response = await request(app).post('/api/auth/login').send({
          email: testUser.email,
          password: 'wrongPassword123',
        });

        expect(response.status).toBe(401);
        expect(response.body.error).toBe('Invalid email or password');
      });

      it('should return same error for wrong email and wrong password (security)', async () => {
        const wrongEmailResponse = await request(app).post('/api/auth/login').send({
          email: 'wrong@example.com',
          password: testUser.password,
        });

        const wrongPasswordResponse = await request(app).post('/api/auth/login').send({
          email: testUser.email,
          password: 'wrongPassword123',
        });

        expect(wrongEmailResponse.body.error).toBe(wrongPasswordResponse.body.error);
        expect(wrongEmailResponse.body.error).toBe('Invalid email or password');
      });
    });

    describe('content type handling', () => {
      it('should accept application/json content type', async () => {
        const response = await request(app)
          .post('/api/auth/login')
          .set('Content-Type', 'application/json')
          .send({
            email: testUser.email,
            password: testUser.password,
          });

        expect(response.status).toBe(200);
      });
    });
  });

  describe('GET /api/auth/me', () => {
    const testUser = {
      email: 'test@example.com',
      password: 'securePassword123',
    };

    let authToken: string;
    let userId: string;

    beforeEach(async () => {
      // Register a user and get token before each test
      const registerResponse = await request(app).post('/api/auth/register').send(testUser);
      authToken = registerResponse.body.token;
      userId = registerResponse.body.user.id;
    });

    describe('successful requests', () => {
      it('should return current user data with valid token', async () => {
        const response = await request(app)
          .get('/api/auth/me')
          .set('Authorization', `Bearer ${authToken}`);

        expect(response.status).toBe(200);
        expect(response.body.user).toBeDefined();
        expect(response.body.user.id).toBe(userId);
        expect(response.body.user.email).toBe(testUser.email);
        expect(response.body.user.createdAt).toBeDefined();
      });

      it('should not expose password hash in response', async () => {
        const response = await request(app)
          .get('/api/auth/me')
          .set('Authorization', `Bearer ${authToken}`);

        expect(response.status).toBe(200);
        expect(response.body.user.passwordHash).toBeUndefined();
        expect(response.body.user.password).toBeUndefined();
      });

      it('should return fresh user data from database', async () => {
        const response = await request(app)
          .get('/api/auth/me')
          .set('Authorization', `Bearer ${authToken}`);

        expect(response.status).toBe(200);

        // Verify user exists in database
        const user = await User.findById(userId);
        expect(user).toBeDefined();
        expect(response.body.user.email).toBe(user?.email);
      });
    });

    describe('authentication errors', () => {
      it('should return 401 without Authorization header', async () => {
        const response = await request(app).get('/api/auth/me');

        expect(response.status).toBe(401);
        expect(response.body.error).toBe('Authorization header is required');
      });

      it('should return 401 with invalid token', async () => {
        const response = await request(app)
          .get('/api/auth/me')
          .set('Authorization', 'Bearer invalid-token');

        expect(response.status).toBe(401);
        expect(response.body.error).toBe('Invalid token');
      });

      it('should return 401 with malformed Authorization header', async () => {
        const response = await request(app)
          .get('/api/auth/me')
          .set('Authorization', 'InvalidScheme token');

        expect(response.status).toBe(401);
        expect(response.body.error).toBe('Authorization header must use Bearer scheme');
      });

      it('should return 401 with empty Bearer token', async () => {
        const response = await request(app).get('/api/auth/me').set('Authorization', 'Bearer ');

        expect(response.status).toBe(401);
        // Empty token after Bearer results in split not having 2 parts
        expect(response.body.error).toBe('Authorization header must use Bearer scheme');
      });

      it('should return 404 when user no longer exists', async () => {
        // Delete the user from database after getting token
        await User.findByIdAndDelete(userId);

        const response = await request(app)
          .get('/api/auth/me')
          .set('Authorization', `Bearer ${authToken}`);

        expect(response.status).toBe(404);
        expect(response.body.error).toBe('User not found');
      });
    });

    describe('token expiration', () => {
      it('should return 401 with expired token', async () => {
        // Create a token that expires immediately using very short expiration
        const { issueToken } = await import('../middleware/auth');
        const expiredToken = issueToken(userId, testUser.email, { expiresIn: '1ms' });

        // Wait for token to expire
        await new Promise((resolve) => setTimeout(resolve, 10));

        const response = await request(app)
          .get('/api/auth/me')
          .set('Authorization', `Bearer ${expiredToken}`);

        expect(response.status).toBe(401);
        expect(response.body.error).toBe('Token has expired');
      });
    });
  });
});
