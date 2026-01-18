import mongoose, { Types } from 'mongoose';
import { MongoMemoryServer } from 'mongodb-memory-server';
import { DocumentModel, IDocumentVersion } from '../models/Document';
import { User } from '../models/User';

describe('Document Model', () => {
  let mongoServer: MongoMemoryServer;
  let testUserId: Types.ObjectId;

  beforeAll(async () => {
    mongoServer = await MongoMemoryServer.create();
    const uri = mongoServer.getUri();
    await mongoose.connect(uri);

    // Create a test user to use as owner
    const testUser = await User.create({
      email: 'docowner@example.com',
      passwordHash: 'hashedPassword123',
    });
    testUserId = testUser._id as Types.ObjectId;
  });

  afterAll(async () => {
    await mongoose.disconnect();
    await mongoServer.stop();
  });

  afterEach(async () => {
    await DocumentModel.deleteMany({});
  });

  describe('Document creation', () => {
    it('should create a document with valid fields', async () => {
      const docData = {
        ownerId: testUserId,
        fileName: '1705555555555-abc123.pdf',
        originalName: 'tax_form.pdf',
        filePath: '/uploads/1705555555555-abc123.pdf',
        size: 240183,
        mimeType: 'application/pdf',
      };

      const doc = await DocumentModel.create(docData);

      expect(doc.ownerId.toString()).toBe(testUserId.toString());
      expect(doc.fileName).toBe('1705555555555-abc123.pdf');
      expect(doc.originalName).toBe('tax_form.pdf');
      expect(doc.filePath).toBe('/uploads/1705555555555-abc123.pdf');
      expect(doc.size).toBe(240183);
      expect(doc.mimeType).toBe('application/pdf');
      expect(doc.uploadedAt).toBeInstanceOf(Date);
      expect(doc.versions).toEqual([]);
      expect(doc._id).toBeDefined();
    });

    it('should create a document with optional pagesCount', async () => {
      const docData = {
        ownerId: testUserId,
        fileName: '1705555555555-abc123.pdf',
        originalName: 'document.pdf',
        filePath: '/uploads/1705555555555-abc123.pdf',
        size: 100000,
        mimeType: 'application/pdf',
        pagesCount: 5,
      };

      const doc = await DocumentModel.create(docData);

      expect(doc.pagesCount).toBe(5);
    });

    it('should create a document with image MIME types', async () => {
      const imageTypes = ['image/jpeg', 'image/png', 'image/gif', 'image/webp'];

      for (const mimeType of imageTypes) {
        const doc = await DocumentModel.create({
          ownerId: testUserId,
          fileName: `test.${mimeType.split('/')[1]}`,
          originalName: `test.${mimeType.split('/')[1]}`,
          filePath: `/uploads/test.${mimeType.split('/')[1]}`,
          size: 50000,
          mimeType,
        });

        expect(doc.mimeType).toBe(mimeType);
        await DocumentModel.deleteOne({ _id: doc._id });
      }
    });

    it('should trim whitespace from fileName', async () => {
      const docData = {
        ownerId: testUserId,
        fileName: '  trimmed.pdf  ',
        originalName: 'test.pdf',
        filePath: '/uploads/test.pdf',
        size: 1000,
        mimeType: 'application/pdf',
      };

      const doc = await DocumentModel.create(docData);

      expect(doc.fileName).toBe('trimmed.pdf');
    });

    it('should trim whitespace from originalName', async () => {
      const docData = {
        ownerId: testUserId,
        fileName: 'test.pdf',
        originalName: '  original.pdf  ',
        filePath: '/uploads/test.pdf',
        size: 1000,
        mimeType: 'application/pdf',
      };

      const doc = await DocumentModel.create(docData);

      expect(doc.originalName).toBe('original.pdf');
    });

    it('should set uploadedAt to current date by default', async () => {
      const before = new Date();

      const doc = await DocumentModel.create({
        ownerId: testUserId,
        fileName: 'test.pdf',
        originalName: 'test.pdf',
        filePath: '/uploads/test.pdf',
        size: 1000,
        mimeType: 'application/pdf',
      });

      const after = new Date();

      expect(doc.uploadedAt.getTime()).toBeGreaterThanOrEqual(before.getTime());
      expect(doc.uploadedAt.getTime()).toBeLessThanOrEqual(after.getTime());
    });

    it('should initialize versions as empty array', async () => {
      const doc = await DocumentModel.create({
        ownerId: testUserId,
        fileName: 'test.pdf',
        originalName: 'test.pdf',
        filePath: '/uploads/test.pdf',
        size: 1000,
        mimeType: 'application/pdf',
      });

      expect(Array.isArray(doc.versions)).toBe(true);
      expect(doc.versions.length).toBe(0);
    });
  });

  describe('Validation', () => {
    it('should require ownerId', async () => {
      const doc = new DocumentModel({
        fileName: 'test.pdf',
        originalName: 'test.pdf',
        filePath: '/uploads/test.pdf',
        size: 1000,
        mimeType: 'application/pdf',
      });

      await expect(doc.validate()).rejects.toThrow(/owner.*required/i);
    });

    it('should require fileName', async () => {
      const doc = new DocumentModel({
        ownerId: testUserId,
        originalName: 'test.pdf',
        filePath: '/uploads/test.pdf',
        size: 1000,
        mimeType: 'application/pdf',
      });

      await expect(doc.validate()).rejects.toThrow(/file name.*required/i);
    });

    it('should require originalName', async () => {
      const doc = new DocumentModel({
        ownerId: testUserId,
        fileName: 'test.pdf',
        filePath: '/uploads/test.pdf',
        size: 1000,
        mimeType: 'application/pdf',
      });

      await expect(doc.validate()).rejects.toThrow(/original file name.*required/i);
    });

    it('should require filePath', async () => {
      const doc = new DocumentModel({
        ownerId: testUserId,
        fileName: 'test.pdf',
        originalName: 'test.pdf',
        size: 1000,
        mimeType: 'application/pdf',
      });

      await expect(doc.validate()).rejects.toThrow(/file path.*required/i);
    });

    it('should require size', async () => {
      const doc = new DocumentModel({
        ownerId: testUserId,
        fileName: 'test.pdf',
        originalName: 'test.pdf',
        filePath: '/uploads/test.pdf',
        mimeType: 'application/pdf',
      });

      await expect(doc.validate()).rejects.toThrow(/file size.*required/i);
    });

    it('should reject negative size', async () => {
      const doc = new DocumentModel({
        ownerId: testUserId,
        fileName: 'test.pdf',
        originalName: 'test.pdf',
        filePath: '/uploads/test.pdf',
        size: -100,
        mimeType: 'application/pdf',
      });

      await expect(doc.validate()).rejects.toThrow(/size cannot be negative/i);
    });

    it('should require mimeType', async () => {
      const doc = new DocumentModel({
        ownerId: testUserId,
        fileName: 'test.pdf',
        originalName: 'test.pdf',
        filePath: '/uploads/test.pdf',
        size: 1000,
      });

      await expect(doc.validate()).rejects.toThrow(/mime type.*required/i);
    });

    it('should reject invalid mimeType', async () => {
      const doc = new DocumentModel({
        ownerId: testUserId,
        fileName: 'test.pdf',
        originalName: 'test.pdf',
        filePath: '/uploads/test.pdf',
        size: 1000,
        mimeType: 'text/plain',
      });

      await expect(doc.validate()).rejects.toThrow(/invalid mime type/i);
    });

    it('should reject negative pagesCount', async () => {
      const doc = new DocumentModel({
        ownerId: testUserId,
        fileName: 'test.pdf',
        originalName: 'test.pdf',
        filePath: '/uploads/test.pdf',
        size: 1000,
        mimeType: 'application/pdf',
        pagesCount: -1,
      });

      await expect(doc.validate()).rejects.toThrow(/pages count cannot be negative/i);
    });
  });

  describe('Versions subdocument', () => {
    it('should create a document with versions', async () => {
      const versions: IDocumentVersion[] = [
        {
          version: 1,
          fileName: 'test-v1.pdf',
          filePath: '/uploads/test-v1.pdf',
          size: 1000,
          timestamp: new Date(),
          changes: 'original upload',
        },
        {
          version: 2,
          fileName: 'test-v2.pdf',
          filePath: '/uploads/test-v2.pdf',
          size: 1200,
          timestamp: new Date(),
          changes: 'filled form fields',
        },
      ];

      const doc = await DocumentModel.create({
        ownerId: testUserId,
        fileName: 'test.pdf',
        originalName: 'test.pdf',
        filePath: '/uploads/test.pdf',
        size: 1200,
        mimeType: 'application/pdf',
        versions,
      });

      expect(doc.versions.length).toBe(2);
      expect(doc.versions[0].version).toBe(1);
      expect(doc.versions[0].changes).toBe('original upload');
      expect(doc.versions[1].version).toBe(2);
      expect(doc.versions[1].changes).toBe('filled form fields');
    });

    it('should validate version number minimum', async () => {
      const doc = new DocumentModel({
        ownerId: testUserId,
        fileName: 'test.pdf',
        originalName: 'test.pdf',
        filePath: '/uploads/test.pdf',
        size: 1000,
        mimeType: 'application/pdf',
        versions: [
          {
            version: 0,
            fileName: 'test-v0.pdf',
            filePath: '/uploads/test-v0.pdf',
            size: 1000,
            timestamp: new Date(),
          },
        ],
      });

      await expect(doc.validate()).rejects.toThrow(/version must be at least 1/i);
    });

    it('should require version fileName', async () => {
      const doc = new DocumentModel({
        ownerId: testUserId,
        fileName: 'test.pdf',
        originalName: 'test.pdf',
        filePath: '/uploads/test.pdf',
        size: 1000,
        mimeType: 'application/pdf',
        versions: [
          {
            version: 1,
            filePath: '/uploads/test-v1.pdf',
            size: 1000,
            timestamp: new Date(),
          },
        ],
      });

      await expect(doc.validate()).rejects.toThrow(/file name.*required/i);
    });

    it('should require version filePath', async () => {
      const doc = new DocumentModel({
        ownerId: testUserId,
        fileName: 'test.pdf',
        originalName: 'test.pdf',
        filePath: '/uploads/test.pdf',
        size: 1000,
        mimeType: 'application/pdf',
        versions: [
          {
            version: 1,
            fileName: 'test-v1.pdf',
            size: 1000,
            timestamp: new Date(),
          },
        ],
      });

      await expect(doc.validate()).rejects.toThrow(/file path.*required/i);
    });

    it('should require version size', async () => {
      const doc = new DocumentModel({
        ownerId: testUserId,
        fileName: 'test.pdf',
        originalName: 'test.pdf',
        filePath: '/uploads/test.pdf',
        size: 1000,
        mimeType: 'application/pdf',
        versions: [
          {
            version: 1,
            fileName: 'test-v1.pdf',
            filePath: '/uploads/test-v1.pdf',
            timestamp: new Date(),
          },
        ],
      });

      await expect(doc.validate()).rejects.toThrow(/file size.*required/i);
    });

    it('should reject negative version size', async () => {
      const doc = new DocumentModel({
        ownerId: testUserId,
        fileName: 'test.pdf',
        originalName: 'test.pdf',
        filePath: '/uploads/test.pdf',
        size: 1000,
        mimeType: 'application/pdf',
        versions: [
          {
            version: 1,
            fileName: 'test-v1.pdf',
            filePath: '/uploads/test-v1.pdf',
            size: -100,
            timestamp: new Date(),
          },
        ],
      });

      await expect(doc.validate()).rejects.toThrow(/size cannot be negative/i);
    });

    it('should allow optional changes field in version', async () => {
      const doc = await DocumentModel.create({
        ownerId: testUserId,
        fileName: 'test.pdf',
        originalName: 'test.pdf',
        filePath: '/uploads/test.pdf',
        size: 1000,
        mimeType: 'application/pdf',
        versions: [
          {
            version: 1,
            fileName: 'test-v1.pdf',
            filePath: '/uploads/test-v1.pdf',
            size: 1000,
            timestamp: new Date(),
          },
        ],
      });

      expect(doc.versions[0].changes).toBeUndefined();
    });
  });

  describe('Querying', () => {
    beforeEach(async () => {
      // Create multiple documents for the test user
      await DocumentModel.create([
        {
          ownerId: testUserId,
          fileName: 'doc1.pdf',
          originalName: 'first.pdf',
          filePath: '/uploads/doc1.pdf',
          size: 1000,
          mimeType: 'application/pdf',
          uploadedAt: new Date('2024-01-01'),
        },
        {
          ownerId: testUserId,
          fileName: 'doc2.pdf',
          originalName: 'second.pdf',
          filePath: '/uploads/doc2.pdf',
          size: 2000,
          mimeType: 'application/pdf',
          uploadedAt: new Date('2024-01-02'),
        },
      ]);
    });

    it('should find documents by ownerId', async () => {
      const docs = await DocumentModel.find({ ownerId: testUserId });

      expect(docs.length).toBe(2);
    });

    it('should find document by id', async () => {
      const created = await DocumentModel.create({
        ownerId: testUserId,
        fileName: 'findme.pdf',
        originalName: 'findme.pdf',
        filePath: '/uploads/findme.pdf',
        size: 500,
        mimeType: 'application/pdf',
      });

      const found = await DocumentModel.findById(created._id);

      expect(found).not.toBeNull();
      expect(found?.fileName).toBe('findme.pdf');
    });

    it('should find documents sorted by uploadedAt descending', async () => {
      const docs = await DocumentModel.find({ ownerId: testUserId }).sort({ uploadedAt: -1 });

      expect(docs.length).toBe(2);
      expect(docs[0].originalName).toBe('second.pdf');
      expect(docs[1].originalName).toBe('first.pdf');
    });

    it('should return empty array for non-existent owner', async () => {
      const nonExistentId = new Types.ObjectId();
      const docs = await DocumentModel.find({ ownerId: nonExistentId });

      expect(docs).toEqual([]);
    });

    it('should return null for non-existent document id', async () => {
      const nonExistentId = new Types.ObjectId();
      const doc = await DocumentModel.findById(nonExistentId);

      expect(doc).toBeNull();
    });
  });

  describe('Ownership enforcement', () => {
    let otherUserId: Types.ObjectId;

    beforeAll(async () => {
      const otherUser = await User.create({
        email: 'otheruser@example.com',
        passwordHash: 'hashedPassword456',
      });
      otherUserId = otherUser._id as Types.ObjectId;
    });

    it('should not find documents belonging to other users', async () => {
      await DocumentModel.create({
        ownerId: testUserId,
        fileName: 'private.pdf',
        originalName: 'private.pdf',
        filePath: '/uploads/private.pdf',
        size: 1000,
        mimeType: 'application/pdf',
      });

      const docs = await DocumentModel.find({ ownerId: otherUserId });

      expect(docs.length).toBe(0);
    });

    it('should find document only when ownerId matches', async () => {
      const doc = await DocumentModel.create({
        ownerId: testUserId,
        fileName: 'owned.pdf',
        originalName: 'owned.pdf',
        filePath: '/uploads/owned.pdf',
        size: 1000,
        mimeType: 'application/pdf',
      });

      // Query with wrong owner should return null
      const wrongOwner = await DocumentModel.findOne({
        _id: doc._id,
        ownerId: otherUserId,
      });
      expect(wrongOwner).toBeNull();

      // Query with correct owner should find it
      const rightOwner = await DocumentModel.findOne({
        _id: doc._id,
        ownerId: testUserId,
      });
      expect(rightOwner).not.toBeNull();
      expect(rightOwner?.fileName).toBe('owned.pdf');
    });
  });

  describe('Update operations', () => {
    it('should update document fields', async () => {
      const doc = await DocumentModel.create({
        ownerId: testUserId,
        fileName: 'original.pdf',
        originalName: 'original.pdf',
        filePath: '/uploads/original.pdf',
        size: 1000,
        mimeType: 'application/pdf',
      });

      await DocumentModel.findByIdAndUpdate(doc._id, {
        pagesCount: 10,
      });

      const updated = await DocumentModel.findById(doc._id);
      expect(updated?.pagesCount).toBe(10);
    });

    it('should add version to document', async () => {
      const doc = await DocumentModel.create({
        ownerId: testUserId,
        fileName: 'versioned.pdf',
        originalName: 'versioned.pdf',
        filePath: '/uploads/versioned.pdf',
        size: 1000,
        mimeType: 'application/pdf',
      });

      await DocumentModel.findByIdAndUpdate(doc._id, {
        $push: {
          versions: {
            version: 1,
            fileName: 'versioned-v1.pdf',
            filePath: '/uploads/versioned-v1.pdf',
            size: 1000,
            timestamp: new Date(),
            changes: 'initial version',
          },
        },
      });

      const updated = await DocumentModel.findById(doc._id);
      expect(updated?.versions.length).toBe(1);
      expect(updated?.versions[0].changes).toBe('initial version');
    });
  });

  describe('Delete operations', () => {
    it('should delete document by id', async () => {
      const doc = await DocumentModel.create({
        ownerId: testUserId,
        fileName: 'todelete.pdf',
        originalName: 'todelete.pdf',
        filePath: '/uploads/todelete.pdf',
        size: 1000,
        mimeType: 'application/pdf',
      });

      await DocumentModel.findByIdAndDelete(doc._id);

      const deleted = await DocumentModel.findById(doc._id);
      expect(deleted).toBeNull();
    });

    it('should delete all documents for an owner', async () => {
      await DocumentModel.create([
        {
          ownerId: testUserId,
          fileName: 'bulk1.pdf',
          originalName: 'bulk1.pdf',
          filePath: '/uploads/bulk1.pdf',
          size: 1000,
          mimeType: 'application/pdf',
        },
        {
          ownerId: testUserId,
          fileName: 'bulk2.pdf',
          originalName: 'bulk2.pdf',
          filePath: '/uploads/bulk2.pdf',
          size: 2000,
          mimeType: 'application/pdf',
        },
      ]);

      const result = await DocumentModel.deleteMany({ ownerId: testUserId });

      expect(result.deletedCount).toBe(2);

      const remaining = await DocumentModel.find({ ownerId: testUserId });
      expect(remaining.length).toBe(0);
    });
  });
});
