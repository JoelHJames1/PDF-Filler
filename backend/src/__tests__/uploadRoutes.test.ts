import mongoose from 'mongoose';
import { MongoMemoryServer } from 'mongodb-memory-server';
import request from 'supertest';
import fs from 'fs';
import path from 'path';
import { createApp } from '../app';
import { Application } from 'express';

describe('Upload Routes', () => {
  let mongoServer: MongoMemoryServer;
  let app: Application;
  let authToken: string;
  const testUploadDir = './uploads';

  beforeAll(async () => {
    mongoServer = await MongoMemoryServer.create();
    const uri = mongoServer.getUri();
    await mongoose.connect(uri);
    app = createApp();

    // Register a user and get auth token
    const registerResponse = await request(app).post('/api/auth/register').send({
      email: 'testuser@example.com',
      password: 'securePassword123',
    });
    authToken = registerResponse.body.token;
  });

  afterAll(async () => {
    await mongoose.disconnect();
    await mongoServer.stop();

    // Clean up test upload directory
    const absolutePath = path.resolve(testUploadDir);
    if (fs.existsSync(absolutePath)) {
      const files = await fs.promises.readdir(absolutePath);
      for (const file of files) {
        await fs.promises.unlink(path.join(absolutePath, file));
      }
      await fs.promises.rmdir(absolutePath);
    }
  });

  afterEach(async () => {
    // Keep the test user, just clean up documents
  });

  describe('POST /api/upload', () => {
    describe('authentication', () => {
      it('should return 401 without Authorization header', async () => {
        const response = await request(app)
          .post('/api/upload')
          .attach('file', Buffer.from('%PDF-1.4'), 'test.pdf');

        expect(response.status).toBe(401);
        expect(response.body.error).toBe('Authorization header is required');
      });

      it('should return 401 with invalid token', async () => {
        const response = await request(app)
          .post('/api/upload')
          .set('Authorization', 'Bearer invalid-token')
          .attach('file', Buffer.from('%PDF-1.4'), 'test.pdf');

        expect(response.status).toBe(401);
        expect(response.body.error).toBe('Invalid token');
      });

      it('should return 401 with malformed Authorization header', async () => {
        const response = await request(app)
          .post('/api/upload')
          .set('Authorization', 'InvalidScheme token')
          .attach('file', Buffer.from('%PDF-1.4'), 'test.pdf');

        expect(response.status).toBe(401);
        expect(response.body.error).toBe('Authorization header must use Bearer scheme');
      });
    });

    describe('successful uploads', () => {
      it('should upload a valid PDF file', async () => {
        const pdfContent = Buffer.from('%PDF-1.4 test content');

        const response = await request(app)
          .post('/api/upload')
          .set('Authorization', `Bearer ${authToken}`)
          .attach('file', pdfContent, {
            filename: 'test.pdf',
            contentType: 'application/pdf',
          });

        expect(response.status).toBe(201);
        expect(response.body.message).toBe('File uploaded successfully');
        expect(response.body.file).toBeDefined();
        expect(response.body.file.fileName).toBeDefined();
        expect(response.body.file.fileName).toMatch(/\.pdf$/);
        expect(response.body.file.originalName).toBe('test.pdf');
        expect(response.body.file.size).toBe(pdfContent.length);
        expect(response.body.file.mimeType).toBe('application/pdf');
      });

      it('should upload a valid JPEG image', async () => {
        const imageContent = Buffer.alloc(100, 0xff);

        const response = await request(app)
          .post('/api/upload')
          .set('Authorization', `Bearer ${authToken}`)
          .attach('file', imageContent, {
            filename: 'test.jpg',
            contentType: 'image/jpeg',
          });

        expect(response.status).toBe(201);
        expect(response.body.file.fileName).toMatch(/\.jpg$/);
        expect(response.body.file.originalName).toBe('test.jpg');
        expect(response.body.file.mimeType).toBe('image/jpeg');
      });

      it('should upload a valid PNG image', async () => {
        const imageContent = Buffer.alloc(100, 0xff);

        const response = await request(app)
          .post('/api/upload')
          .set('Authorization', `Bearer ${authToken}`)
          .attach('file', imageContent, {
            filename: 'test.png',
            contentType: 'image/png',
          });

        expect(response.status).toBe(201);
        expect(response.body.file.fileName).toMatch(/\.png$/);
        expect(response.body.file.mimeType).toBe('image/png');
      });

      it('should upload a valid GIF image', async () => {
        const imageContent = Buffer.alloc(100, 0xff);

        const response = await request(app)
          .post('/api/upload')
          .set('Authorization', `Bearer ${authToken}`)
          .attach('file', imageContent, {
            filename: 'test.gif',
            contentType: 'image/gif',
          });

        expect(response.status).toBe(201);
        expect(response.body.file.fileName).toMatch(/\.gif$/);
        expect(response.body.file.mimeType).toBe('image/gif');
      });

      it('should upload a valid WebP image', async () => {
        const imageContent = Buffer.alloc(100, 0xff);

        const response = await request(app)
          .post('/api/upload')
          .set('Authorization', `Bearer ${authToken}`)
          .attach('file', imageContent, {
            filename: 'test.webp',
            contentType: 'image/webp',
          });

        expect(response.status).toBe(201);
        expect(response.body.file.fileName).toMatch(/\.webp$/);
        expect(response.body.file.mimeType).toBe('image/webp');
      });

      it('should not expose file path in response', async () => {
        const pdfContent = Buffer.from('%PDF-1.4 test content');

        const response = await request(app)
          .post('/api/upload')
          .set('Authorization', `Bearer ${authToken}`)
          .attach('file', pdfContent, {
            filename: 'test.pdf',
            contentType: 'application/pdf',
          });

        expect(response.status).toBe(201);
        expect(response.body.file.filePath).toBeUndefined();
      });
    });

    describe('file type filtering', () => {
      it('should accept PDF when type=pdf', async () => {
        const pdfContent = Buffer.from('%PDF-1.4 test content');

        const response = await request(app)
          .post('/api/upload?type=pdf')
          .set('Authorization', `Bearer ${authToken}`)
          .attach('file', pdfContent, {
            filename: 'test.pdf',
            contentType: 'application/pdf',
          });

        expect(response.status).toBe(201);
      });

      it('should reject image when type=pdf', async () => {
        const imageContent = Buffer.alloc(100, 0xff);

        const response = await request(app)
          .post('/api/upload?type=pdf')
          .set('Authorization', `Bearer ${authToken}`)
          .attach('file', imageContent, {
            filename: 'test.jpg',
            contentType: 'image/jpeg',
          });

        expect(response.status).toBe(400);
        expect(response.body.error).toContain('Invalid file type');
      });

      it('should accept image when type=image', async () => {
        const imageContent = Buffer.alloc(100, 0xff);

        const response = await request(app)
          .post('/api/upload?type=image')
          .set('Authorization', `Bearer ${authToken}`)
          .attach('file', imageContent, {
            filename: 'test.jpg',
            contentType: 'image/jpeg',
          });

        expect(response.status).toBe(201);
      });

      it('should reject PDF when type=image', async () => {
        const pdfContent = Buffer.from('%PDF-1.4 test content');

        const response = await request(app)
          .post('/api/upload?type=image')
          .set('Authorization', `Bearer ${authToken}`)
          .attach('file', pdfContent, {
            filename: 'test.pdf',
            contentType: 'application/pdf',
          });

        expect(response.status).toBe(400);
        expect(response.body.error).toContain('Invalid file type');
      });

      it('should accept both PDF and image without type parameter', async () => {
        const pdfContent = Buffer.from('%PDF-1.4 test content');
        const imageContent = Buffer.alloc(100, 0xff);

        const pdfResponse = await request(app)
          .post('/api/upload')
          .set('Authorization', `Bearer ${authToken}`)
          .attach('file', pdfContent, {
            filename: 'test.pdf',
            contentType: 'application/pdf',
          });

        const imageResponse = await request(app)
          .post('/api/upload')
          .set('Authorization', `Bearer ${authToken}`)
          .attach('file', imageContent, {
            filename: 'test.jpg',
            contentType: 'image/jpeg',
          });

        expect(pdfResponse.status).toBe(201);
        expect(imageResponse.status).toBe(201);
      });
    });

    describe('validation errors', () => {
      it('should return 400 when no file is uploaded', async () => {
        const response = await request(app)
          .post('/api/upload')
          .set('Authorization', `Bearer ${authToken}`);

        expect(response.status).toBe(400);
        expect(response.body.error).toBe('No file uploaded');
      });

      it('should return 400 for invalid file type', async () => {
        const textContent = Buffer.from('plain text content');

        const response = await request(app)
          .post('/api/upload')
          .set('Authorization', `Bearer ${authToken}`)
          .attach('file', textContent, {
            filename: 'test.txt',
            contentType: 'text/plain',
          });

        expect(response.status).toBe(400);
        expect(response.body.error).toContain('Invalid file type');
      });

      it('should return 400 for JSON file', async () => {
        const jsonContent = Buffer.from('{"test": "data"}');

        const response = await request(app)
          .post('/api/upload')
          .set('Authorization', `Bearer ${authToken}`)
          .attach('file', jsonContent, {
            filename: 'test.json',
            contentType: 'application/json',
          });

        expect(response.status).toBe(400);
        expect(response.body.error).toContain('Invalid file type');
      });

      it('should return 400 for HTML file', async () => {
        const htmlContent = Buffer.from('<html><body>test</body></html>');

        const response = await request(app)
          .post('/api/upload')
          .set('Authorization', `Bearer ${authToken}`)
          .attach('file', htmlContent, {
            filename: 'test.html',
            contentType: 'text/html',
          });

        expect(response.status).toBe(400);
        expect(response.body.error).toContain('Invalid file type');
      });

      it('should return 400 for executable file', async () => {
        const exeContent = Buffer.from('MZ executable content');

        const response = await request(app)
          .post('/api/upload')
          .set('Authorization', `Bearer ${authToken}`)
          .attach('file', exeContent, {
            filename: 'test.exe',
            contentType: 'application/x-msdownload',
          });

        expect(response.status).toBe(400);
        expect(response.body.error).toContain('Invalid file type');
      });
    });

    describe('file field name', () => {
      it('should accept file with field name "file"', async () => {
        const pdfContent = Buffer.from('%PDF-1.4 test content');

        const response = await request(app)
          .post('/api/upload')
          .set('Authorization', `Bearer ${authToken}`)
          .attach('file', pdfContent, {
            filename: 'test.pdf',
            contentType: 'application/pdf',
          });

        expect(response.status).toBe(201);
      });

      it('should return 500 when file uses wrong field name (multer rejects unexpected fields)', async () => {
        const pdfContent = Buffer.from('%PDF-1.4 test content');

        const response = await request(app)
          .post('/api/upload')
          .set('Authorization', `Bearer ${authToken}`)
          .attach('wrongField', pdfContent, {
            filename: 'test.pdf',
            contentType: 'application/pdf',
          });

        // Multer throws LIMIT_UNEXPECTED_FILE error for wrong field names
        // This is caught by the global error handler and returns 500
        expect(response.status).toBe(500);
        expect(response.body.error).toBe('Internal server error');
      });
    });

    describe('unique filename generation', () => {
      it('should generate unique filenames for duplicate uploads', async () => {
        const pdfContent = Buffer.from('%PDF-1.4 test content');

        const response1 = await request(app)
          .post('/api/upload')
          .set('Authorization', `Bearer ${authToken}`)
          .attach('file', pdfContent, {
            filename: 'duplicate.pdf',
            contentType: 'application/pdf',
          });

        const response2 = await request(app)
          .post('/api/upload')
          .set('Authorization', `Bearer ${authToken}`)
          .attach('file', pdfContent, {
            filename: 'duplicate.pdf',
            contentType: 'application/pdf',
          });

        expect(response1.status).toBe(201);
        expect(response2.status).toBe(201);
        expect(response1.body.file.fileName).not.toBe(response2.body.file.fileName);
      });
    });

    describe('content type handling', () => {
      it('should accept multipart/form-data content type', async () => {
        const pdfContent = Buffer.from('%PDF-1.4 test content');

        const response = await request(app)
          .post('/api/upload')
          .set('Authorization', `Bearer ${authToken}`)
          .attach('file', pdfContent, {
            filename: 'test.pdf',
            contentType: 'application/pdf',
          });

        expect(response.status).toBe(201);
      });
    });
  });
});
