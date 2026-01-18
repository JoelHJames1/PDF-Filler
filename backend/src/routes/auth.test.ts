import request from 'supertest';
import app from '../app';
import { User } from '../models/User';

describe('POST /api/auth/register', () => {
  const validUser = {
    email: 'test@example.com',
    username: 'testuser',
    password: 'Password123',
  };

  describe('successful registration', () => {
    it('should register a new user and return token', async () => {
      const response = await request(app)
        .post('/api/auth/register')
        .send(validUser)
        .expect(201);

      expect(response.body).toHaveProperty('message', 'User registered successfully');
      expect(response.body).toHaveProperty('token');
      expect(response.body).toHaveProperty('user');
      expect(response.body.user).toHaveProperty('id');
      expect(response.body.user).toHaveProperty('email', validUser.email.toLowerCase());
      expect(response.body.user).toHaveProperty('username', validUser.username);
      expect(response.body.user).not.toHaveProperty('password');
      expect(response.body.user).not.toHaveProperty('passwordHash');
    });

    it('should create user in database with hashed password', async () => {
      await request(app)
        .post('/api/auth/register')
        .send(validUser)
        .expect(201);

      const user = await User.findOne({ email: validUser.email.toLowerCase() });
      expect(user).toBeTruthy();
      expect(user?.username).toBe(validUser.username);
      expect(user?.passwordHash).not.toBe(validUser.password);
      expect(user?.passwordHash).toMatch(/^\$2[aby]?\$/); // bcrypt hash pattern
    });

    it('should normalize email to lowercase', async () => {
      const response = await request(app)
        .post('/api/auth/register')
        .send({
          ...validUser,
          email: 'TEST@EXAMPLE.COM',
        })
        .expect(201);

      expect(response.body.user.email).toBe('test@example.com');
    });
  });

  describe('validation errors', () => {
    it('should reject invalid email', async () => {
      const response = await request(app)
        .post('/api/auth/register')
        .send({
          ...validUser,
          email: 'invalid-email',
        })
        .expect(400);

      expect(response.body).toHaveProperty('errors');
      expect(response.body.errors).toEqual(
        expect.arrayContaining([
          expect.objectContaining({
            path: 'email',
          }),
        ])
      );
    });

    it('should reject short username', async () => {
      const response = await request(app)
        .post('/api/auth/register')
        .send({
          ...validUser,
          username: 'ab',
        })
        .expect(400);

      expect(response.body).toHaveProperty('errors');
      expect(response.body.errors).toEqual(
        expect.arrayContaining([
          expect.objectContaining({
            path: 'username',
          }),
        ])
      );
    });

    it('should reject username with special characters', async () => {
      const response = await request(app)
        .post('/api/auth/register')
        .send({
          ...validUser,
          username: 'user@name!',
        })
        .expect(400);

      expect(response.body).toHaveProperty('errors');
      expect(response.body.errors).toEqual(
        expect.arrayContaining([
          expect.objectContaining({
            path: 'username',
          }),
        ])
      );
    });

    it('should reject weak password (too short)', async () => {
      const response = await request(app)
        .post('/api/auth/register')
        .send({
          ...validUser,
          password: 'Short1',
        })
        .expect(400);

      expect(response.body).toHaveProperty('errors');
      expect(response.body.errors).toEqual(
        expect.arrayContaining([
          expect.objectContaining({
            path: 'password',
          }),
        ])
      );
    });

    it('should reject password without uppercase', async () => {
      const response = await request(app)
        .post('/api/auth/register')
        .send({
          ...validUser,
          password: 'password123',
        })
        .expect(400);

      expect(response.body).toHaveProperty('errors');
    });

    it('should reject password without lowercase', async () => {
      const response = await request(app)
        .post('/api/auth/register')
        .send({
          ...validUser,
          password: 'PASSWORD123',
        })
        .expect(400);

      expect(response.body).toHaveProperty('errors');
    });

    it('should reject password without number', async () => {
      const response = await request(app)
        .post('/api/auth/register')
        .send({
          ...validUser,
          password: 'PasswordABC',
        })
        .expect(400);

      expect(response.body).toHaveProperty('errors');
    });

    it('should reject missing fields', async () => {
      const response = await request(app)
        .post('/api/auth/register')
        .send({})
        .expect(400);

      expect(response.body).toHaveProperty('errors');
      expect(response.body.errors.length).toBeGreaterThanOrEqual(3);
    });
  });

  describe('duplicate user handling', () => {
    beforeEach(async () => {
      await request(app)
        .post('/api/auth/register')
        .send(validUser);
    });

    it('should reject duplicate email', async () => {
      const response = await request(app)
        .post('/api/auth/register')
        .send({
          ...validUser,
          username: 'differentuser',
        })
        .expect(409);

      expect(response.body).toHaveProperty('error', 'Email already registered');
    });

    it('should reject duplicate username', async () => {
      const response = await request(app)
        .post('/api/auth/register')
        .send({
          ...validUser,
          email: 'different@example.com',
        })
        .expect(409);

      expect(response.body).toHaveProperty('error', 'Username already taken');
    });

    it('should reject duplicate email case-insensitively', async () => {
      const response = await request(app)
        .post('/api/auth/register')
        .send({
          ...validUser,
          email: 'TEST@EXAMPLE.COM',
          username: 'differentuser',
        })
        .expect(409);

      expect(response.body).toHaveProperty('error', 'Email already registered');
    });
  });

  describe('JWT token', () => {
    it('should return a valid JWT token', async () => {
      const response = await request(app)
        .post('/api/auth/register')
        .send(validUser)
        .expect(201);

      const token = response.body.token;
      expect(token).toBeTruthy();
      expect(typeof token).toBe('string');

      // JWT has 3 parts separated by dots
      const parts = token.split('.');
      expect(parts.length).toBe(3);
    });
  });
});
