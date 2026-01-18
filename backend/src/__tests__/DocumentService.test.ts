import mongoose, { Types } from 'mongoose';
import { MongoMemoryServer } from 'mongodb-memory-server';
import { DocumentService, documentService, DocumentData } from '../services/DocumentService';
import { DocumentModel } from '../models/Document';

describe('DocumentService', () => {
  let mongoServer: MongoMemoryServer;
  let service: DocumentService;

  beforeAll(async () => {
    mongoServer = await MongoMemoryServer.create();
    const mongoUri = mongoServer.getUri();
    await mongoose.connect(mongoUri);
  });

  afterAll(async () => {
    await mongoose.disconnect();
    await mongoServer.stop();
  });

  beforeEach(async () => {
    await DocumentModel.deleteMany({});
    service = new DocumentService();
  });

  describe('createDocument', () => {
    const validOwnerId = new Types.ObjectId().toString();
    const validInput = {
      ownerId: validOwnerId,
      fileName: 'test-file.pdf',
      originalName: 'My Document.pdf',
      filePath: '/uploads/test-file.pdf',
      size: 12345,
      mimeType: 'application/pdf',
    };

    it('should create a document with valid input', async () => {
      const result = await service.createDocument(validInput);

      expect(result).toBeDefined();
      expect(result.id).toBeDefined();
      expect(result.ownerId).toBe(validOwnerId);
      expect(result.fileName).toBe('test-file.pdf');
      expect(result.originalName).toBe('My Document.pdf');
      expect(result.filePath).toBe('/uploads/test-file.pdf');
      expect(result.size).toBe(12345);
      expect(result.mimeType).toBe('application/pdf');
      expect(result.uploadedAt).toBeDefined();
      expect(result.versions).toEqual([]);
    });

    it('should create a document with optional pagesCount', async () => {
      const inputWithPages = { ...validInput, pagesCount: 5 };
      const result = await service.createDocument(inputWithPages);

      expect(result.pagesCount).toBe(5);
    });

    it('should store document in database', async () => {
      const result = await service.createDocument(validInput);

      const dbDocument = await DocumentModel.findById(result.id);
      expect(dbDocument).toBeDefined();
      expect(dbDocument?.ownerId.toString()).toBe(validOwnerId);
    });

    it('should throw error for missing ownerId', async () => {
      const input = { ...validInput, ownerId: '' };
      await expect(service.createDocument(input)).rejects.toThrow('Owner ID is required');
    });

    it('should throw error for invalid ownerId format', async () => {
      const input = { ...validInput, ownerId: 'invalid-id' };
      await expect(service.createDocument(input)).rejects.toThrow('Invalid owner ID format');
    });

    it('should throw error for missing fileName', async () => {
      const input = { ...validInput, fileName: '' };
      await expect(service.createDocument(input)).rejects.toThrow('File name is required');
    });

    it('should throw error for missing originalName', async () => {
      const input = { ...validInput, originalName: '' };
      await expect(service.createDocument(input)).rejects.toThrow('Original name is required');
    });

    it('should throw error for missing filePath', async () => {
      const input = { ...validInput, filePath: '' };
      await expect(service.createDocument(input)).rejects.toThrow('File path is required');
    });

    it('should throw error for negative file size', async () => {
      const input = { ...validInput, size: -1 };
      await expect(service.createDocument(input)).rejects.toThrow('Valid file size is required');
    });

    it('should throw error for missing mimeType', async () => {
      const input = { ...validInput, mimeType: '' };
      await expect(service.createDocument(input)).rejects.toThrow('MIME type is required');
    });
  });

  describe('getDocumentById', () => {
    const ownerId = new Types.ObjectId().toString();
    let createdDoc: DocumentData;

    beforeEach(async () => {
      createdDoc = await service.createDocument({
        ownerId,
        fileName: 'test.pdf',
        originalName: 'Test.pdf',
        filePath: '/uploads/test.pdf',
        size: 1000,
        mimeType: 'application/pdf',
      });
    });

    it('should retrieve document by ID for owner', async () => {
      const result = await service.getDocumentById(createdDoc.id, ownerId);

      expect(result).toBeDefined();
      expect(result?.id).toBe(createdDoc.id);
      expect(result?.ownerId).toBe(ownerId);
    });

    it('should return null for non-existent document', async () => {
      const fakeId = new Types.ObjectId().toString();
      const result = await service.getDocumentById(fakeId, ownerId);

      expect(result).toBeNull();
    });

    it('should throw error when accessing document owned by another user', async () => {
      const otherUserId = new Types.ObjectId().toString();

      await expect(service.getDocumentById(createdDoc.id, otherUserId)).rejects.toThrow(
        'Access denied: You do not own this document'
      );
    });

    it('should throw error for missing documentId', async () => {
      await expect(service.getDocumentById('', ownerId)).rejects.toThrow('Document ID is required');
    });

    it('should throw error for missing ownerId', async () => {
      await expect(service.getDocumentById(createdDoc.id, '')).rejects.toThrow(
        'Owner ID is required'
      );
    });

    it('should throw error for invalid documentId format', async () => {
      await expect(service.getDocumentById('invalid-id', ownerId)).rejects.toThrow(
        'Invalid document ID format'
      );
    });

    it('should throw error for invalid ownerId format', async () => {
      await expect(service.getDocumentById(createdDoc.id, 'invalid-id')).rejects.toThrow(
        'Invalid owner ID format'
      );
    });
  });

  describe('getDocumentsByOwner', () => {
    const ownerId = new Types.ObjectId().toString();
    const otherOwnerId = new Types.ObjectId().toString();

    beforeEach(async () => {
      // Create documents for the owner
      await service.createDocument({
        ownerId,
        fileName: 'doc1.pdf',
        originalName: 'Document 1.pdf',
        filePath: '/uploads/doc1.pdf',
        size: 1000,
        mimeType: 'application/pdf',
      });

      // Wait a bit to ensure different timestamps
      await new Promise((resolve) => setTimeout(resolve, 10));

      await service.createDocument({
        ownerId,
        fileName: 'doc2.pdf',
        originalName: 'Document 2.pdf',
        filePath: '/uploads/doc2.pdf',
        size: 2000,
        mimeType: 'application/pdf',
      });

      // Create document for another user
      await service.createDocument({
        ownerId: otherOwnerId,
        fileName: 'other.pdf',
        originalName: 'Other.pdf',
        filePath: '/uploads/other.pdf',
        size: 3000,
        mimeType: 'application/pdf',
      });
    });

    it('should retrieve all documents for owner', async () => {
      const results = await service.getDocumentsByOwner(ownerId);

      expect(results).toHaveLength(2);
      expect(results.every((doc) => doc.ownerId === ownerId)).toBe(true);
    });

    it('should return documents sorted by uploadedAt descending', async () => {
      const results = await service.getDocumentsByOwner(ownerId);

      expect(results[0].fileName).toBe('doc2.pdf'); // Most recent first
      expect(results[1].fileName).toBe('doc1.pdf');
    });

    it('should return empty array for user with no documents', async () => {
      const newUserId = new Types.ObjectId().toString();
      const results = await service.getDocumentsByOwner(newUserId);

      expect(results).toEqual([]);
    });

    it('should not include documents from other users', async () => {
      const ownerResults = await service.getDocumentsByOwner(ownerId);
      const otherResults = await service.getDocumentsByOwner(otherOwnerId);

      expect(ownerResults).toHaveLength(2);
      expect(otherResults).toHaveLength(1);
      expect(otherResults[0].fileName).toBe('other.pdf');
    });

    it('should throw error for missing ownerId', async () => {
      await expect(service.getDocumentsByOwner('')).rejects.toThrow('Owner ID is required');
    });

    it('should throw error for invalid ownerId format', async () => {
      await expect(service.getDocumentsByOwner('invalid-id')).rejects.toThrow(
        'Invalid owner ID format'
      );
    });
  });

  describe('updateDocument', () => {
    const ownerId = new Types.ObjectId().toString();
    let createdDoc: DocumentData;

    beforeEach(async () => {
      createdDoc = await service.createDocument({
        ownerId,
        fileName: 'original.pdf',
        originalName: 'Original.pdf',
        filePath: '/uploads/original.pdf',
        size: 1000,
        mimeType: 'application/pdf',
      });
    });

    it('should update document fileName', async () => {
      const result = await service.updateDocument(createdDoc.id, ownerId, {
        fileName: 'renamed.pdf',
      });

      expect(result?.fileName).toBe('renamed.pdf');
    });

    it('should update document pagesCount', async () => {
      const result = await service.updateDocument(createdDoc.id, ownerId, {
        pagesCount: 10,
      });

      expect(result?.pagesCount).toBe(10);
    });

    it('should update multiple fields at once', async () => {
      const result = await service.updateDocument(createdDoc.id, ownerId, {
        fileName: 'updated.pdf',
        pagesCount: 5,
      });

      expect(result?.fileName).toBe('updated.pdf');
      expect(result?.pagesCount).toBe(5);
    });

    it('should return null for non-existent document', async () => {
      const fakeId = new Types.ObjectId().toString();
      const result = await service.updateDocument(fakeId, ownerId, { fileName: 'test.pdf' });

      expect(result).toBeNull();
    });

    it('should throw error when updating document owned by another user', async () => {
      const otherUserId = new Types.ObjectId().toString();

      await expect(
        service.updateDocument(createdDoc.id, otherUserId, { fileName: 'hacked.pdf' })
      ).rejects.toThrow('Access denied: You do not own this document');
    });

    it('should throw error for missing documentId', async () => {
      await expect(service.updateDocument('', ownerId, { fileName: 'test.pdf' })).rejects.toThrow(
        'Document ID is required'
      );
    });

    it('should throw error for missing ownerId', async () => {
      await expect(
        service.updateDocument(createdDoc.id, '', { fileName: 'test.pdf' })
      ).rejects.toThrow('Owner ID is required');
    });

    it('should throw error for invalid documentId format', async () => {
      await expect(
        service.updateDocument('invalid-id', ownerId, { fileName: 'test.pdf' })
      ).rejects.toThrow('Invalid document ID format');
    });

    it('should throw error for invalid ownerId format', async () => {
      await expect(
        service.updateDocument(createdDoc.id, 'invalid-id', { fileName: 'test.pdf' })
      ).rejects.toThrow('Invalid owner ID format');
    });

    it('should persist updates to database', async () => {
      await service.updateDocument(createdDoc.id, ownerId, { fileName: 'persisted.pdf' });

      const dbDocument = await DocumentModel.findById(createdDoc.id);
      expect(dbDocument?.fileName).toBe('persisted.pdf');
    });
  });

  describe('deleteDocument', () => {
    const ownerId = new Types.ObjectId().toString();
    let createdDoc: DocumentData;

    beforeEach(async () => {
      createdDoc = await service.createDocument({
        ownerId,
        fileName: 'to-delete.pdf',
        originalName: 'To Delete.pdf',
        filePath: '/uploads/to-delete.pdf',
        size: 1000,
        mimeType: 'application/pdf',
      });
    });

    it('should delete document and return true', async () => {
      const result = await service.deleteDocument(createdDoc.id, ownerId);

      expect(result).toBe(true);

      const dbDocument = await DocumentModel.findById(createdDoc.id);
      expect(dbDocument).toBeNull();
    });

    it('should return false for non-existent document', async () => {
      const fakeId = new Types.ObjectId().toString();
      const result = await service.deleteDocument(fakeId, ownerId);

      expect(result).toBe(false);
    });

    it('should throw error when deleting document owned by another user', async () => {
      const otherUserId = new Types.ObjectId().toString();

      await expect(service.deleteDocument(createdDoc.id, otherUserId)).rejects.toThrow(
        'Access denied: You do not own this document'
      );

      // Verify document still exists
      const dbDocument = await DocumentModel.findById(createdDoc.id);
      expect(dbDocument).toBeDefined();
    });

    it('should throw error for missing documentId', async () => {
      await expect(service.deleteDocument('', ownerId)).rejects.toThrow('Document ID is required');
    });

    it('should throw error for missing ownerId', async () => {
      await expect(service.deleteDocument(createdDoc.id, '')).rejects.toThrow(
        'Owner ID is required'
      );
    });

    it('should throw error for invalid documentId format', async () => {
      await expect(service.deleteDocument('invalid-id', ownerId)).rejects.toThrow(
        'Invalid document ID format'
      );
    });

    it('should throw error for invalid ownerId format', async () => {
      await expect(service.deleteDocument(createdDoc.id, 'invalid-id')).rejects.toThrow(
        'Invalid owner ID format'
      );
    });
  });

  describe('addVersion', () => {
    const ownerId = new Types.ObjectId().toString();
    let createdDoc: DocumentData;

    beforeEach(async () => {
      createdDoc = await service.createDocument({
        ownerId,
        fileName: 'versioned.pdf',
        originalName: 'Versioned.pdf',
        filePath: '/uploads/versioned.pdf',
        size: 1000,
        mimeType: 'application/pdf',
      });
    });

    it('should add first version to document', async () => {
      const result = await service.addVersion(createdDoc.id, ownerId, {
        fileName: 'versioned-v1.pdf',
        filePath: '/uploads/versioned-v1.pdf',
        size: 1100,
        changes: 'Added text annotations',
      });

      expect(result?.versions).toHaveLength(1);
      expect(result?.versions[0].version).toBe(1);
      expect(result?.versions[0].fileName).toBe('versioned-v1.pdf');
      expect(result?.versions[0].filePath).toBe('/uploads/versioned-v1.pdf');
      expect(result?.versions[0].size).toBe(1100);
      expect(result?.versions[0].changes).toBe('Added text annotations');
      expect(result?.versions[0].timestamp).toBeDefined();
    });

    it('should increment version number for subsequent versions', async () => {
      await service.addVersion(createdDoc.id, ownerId, {
        fileName: 'v1.pdf',
        filePath: '/uploads/v1.pdf',
        size: 1000,
      });

      const result = await service.addVersion(createdDoc.id, ownerId, {
        fileName: 'v2.pdf',
        filePath: '/uploads/v2.pdf',
        size: 1200,
      });

      expect(result?.versions).toHaveLength(2);
      expect(result?.versions[0].version).toBe(1);
      expect(result?.versions[1].version).toBe(2);
    });

    it('should add version without changes description', async () => {
      const result = await service.addVersion(createdDoc.id, ownerId, {
        fileName: 'v1.pdf',
        filePath: '/uploads/v1.pdf',
        size: 1000,
      });

      expect(result?.versions[0].changes).toBeUndefined();
    });

    it('should return null for non-existent document', async () => {
      const fakeId = new Types.ObjectId().toString();
      const result = await service.addVersion(fakeId, ownerId, {
        fileName: 'v1.pdf',
        filePath: '/uploads/v1.pdf',
        size: 1000,
      });

      expect(result).toBeNull();
    });

    it('should throw error when adding version to document owned by another user', async () => {
      const otherUserId = new Types.ObjectId().toString();

      await expect(
        service.addVersion(createdDoc.id, otherUserId, {
          fileName: 'v1.pdf',
          filePath: '/uploads/v1.pdf',
          size: 1000,
        })
      ).rejects.toThrow('Access denied: You do not own this document');
    });

    it('should throw error for missing documentId', async () => {
      await expect(
        service.addVersion('', ownerId, {
          fileName: 'v1.pdf',
          filePath: '/uploads/v1.pdf',
          size: 1000,
        })
      ).rejects.toThrow('Document ID is required');
    });

    it('should throw error for missing ownerId', async () => {
      await expect(
        service.addVersion(createdDoc.id, '', {
          fileName: 'v1.pdf',
          filePath: '/uploads/v1.pdf',
          size: 1000,
        })
      ).rejects.toThrow('Owner ID is required');
    });

    it('should throw error for missing version fileName', async () => {
      await expect(
        service.addVersion(createdDoc.id, ownerId, {
          fileName: '',
          filePath: '/uploads/v1.pdf',
          size: 1000,
        })
      ).rejects.toThrow('Version file name is required');
    });

    it('should throw error for missing version filePath', async () => {
      await expect(
        service.addVersion(createdDoc.id, ownerId, {
          fileName: 'v1.pdf',
          filePath: '',
          size: 1000,
        })
      ).rejects.toThrow('Version file path is required');
    });

    it('should throw error for negative version size', async () => {
      await expect(
        service.addVersion(createdDoc.id, ownerId, {
          fileName: 'v1.pdf',
          filePath: '/uploads/v1.pdf',
          size: -1,
        })
      ).rejects.toThrow('Valid version file size is required');
    });

    it('should persist versions to database', async () => {
      await service.addVersion(createdDoc.id, ownerId, {
        fileName: 'v1.pdf',
        filePath: '/uploads/v1.pdf',
        size: 1000,
      });

      const dbDocument = await DocumentModel.findById(createdDoc.id);
      expect(dbDocument?.versions).toHaveLength(1);
      expect(dbDocument?.versions[0].version).toBe(1);
    });
  });

  describe('singleton instance', () => {
    it('should export a singleton instance', () => {
      expect(documentService).toBeDefined();
      expect(documentService).toBeInstanceOf(DocumentService);
    });

    it('should use singleton for creating documents', async () => {
      const ownerId = new Types.ObjectId().toString();
      const result = await documentService.createDocument({
        ownerId,
        fileName: 'singleton-test.pdf',
        originalName: 'Singleton Test.pdf',
        filePath: '/uploads/singleton-test.pdf',
        size: 1000,
        mimeType: 'application/pdf',
      });

      expect(result.fileName).toBe('singleton-test.pdf');
    });
  });

  describe('ownership enforcement integration', () => {
    const user1Id = new Types.ObjectId().toString();
    const user2Id = new Types.ObjectId().toString();

    it('should prevent cross-user document access in all operations', async () => {
      // User 1 creates a document
      const doc = await service.createDocument({
        ownerId: user1Id,
        fileName: 'user1-doc.pdf',
        originalName: 'User 1 Document.pdf',
        filePath: '/uploads/user1-doc.pdf',
        size: 1000,
        mimeType: 'application/pdf',
      });

      // User 2 should not be able to read
      await expect(service.getDocumentById(doc.id, user2Id)).rejects.toThrow('Access denied');

      // User 2 should not be able to update
      await expect(
        service.updateDocument(doc.id, user2Id, { fileName: 'hacked.pdf' })
      ).rejects.toThrow('Access denied');

      // User 2 should not be able to delete
      await expect(service.deleteDocument(doc.id, user2Id)).rejects.toThrow('Access denied');

      // User 2 should not be able to add versions
      await expect(
        service.addVersion(doc.id, user2Id, {
          fileName: 'hacked-v1.pdf',
          filePath: '/uploads/hacked-v1.pdf',
          size: 1000,
        })
      ).rejects.toThrow('Access denied');

      // User 2's documents list should not include User 1's document
      const user2Docs = await service.getDocumentsByOwner(user2Id);
      expect(user2Docs).toHaveLength(0);

      // Document should remain unchanged after all failed attempts
      const originalDoc = await service.getDocumentById(doc.id, user1Id);
      expect(originalDoc?.fileName).toBe('user1-doc.pdf');
      expect(originalDoc?.versions).toHaveLength(0);
    });

    it('should allow owner full access to their document', async () => {
      // User creates a document
      const doc = await service.createDocument({
        ownerId: user1Id,
        fileName: 'my-doc.pdf',
        originalName: 'My Document.pdf',
        filePath: '/uploads/my-doc.pdf',
        size: 1000,
        mimeType: 'application/pdf',
      });

      // Owner can read
      const readDoc = await service.getDocumentById(doc.id, user1Id);
      expect(readDoc).toBeDefined();

      // Owner can update
      const updatedDoc = await service.updateDocument(doc.id, user1Id, {
        fileName: 'renamed.pdf',
      });
      expect(updatedDoc?.fileName).toBe('renamed.pdf');

      // Owner can add versions
      const versionedDoc = await service.addVersion(doc.id, user1Id, {
        fileName: 'v1.pdf',
        filePath: '/uploads/v1.pdf',
        size: 1100,
      });
      expect(versionedDoc?.versions).toHaveLength(1);

      // Owner's documents list includes the document
      const docs = await service.getDocumentsByOwner(user1Id);
      expect(docs.some((d) => d.id === doc.id)).toBe(true);

      // Owner can delete
      const deleted = await service.deleteDocument(doc.id, user1Id);
      expect(deleted).toBe(true);
    });
  });
});
