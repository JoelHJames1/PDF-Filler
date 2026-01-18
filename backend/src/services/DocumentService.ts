import { Types } from 'mongoose';
import { DocumentModel, IDocument, IDocumentVersion } from '../models/Document';

/**
 * Input for creating a new document
 */
export interface CreateDocumentInput {
  ownerId: string;
  fileName: string;
  originalName: string;
  filePath: string;
  size: number;
  mimeType: string;
  pagesCount?: number;
}

/**
 * Input for updating a document
 */
export interface UpdateDocumentInput {
  fileName?: string;
  pagesCount?: number;
}

/**
 * Result returned when retrieving document data
 */
export interface DocumentData {
  id: string;
  ownerId: string;
  fileName: string;
  originalName: string;
  filePath: string;
  size: number;
  mimeType: string;
  pagesCount?: number;
  uploadedAt: Date;
  versions: IDocumentVersion[];
}

/**
 * Input for adding a new version to a document
 */
export interface AddVersionInput {
  fileName: string;
  filePath: string;
  size: number;
  changes?: string;
}

/**
 * Service for managing documents with ownership enforcement
 * Ensures users can only access their own documents
 */
export class DocumentService {
  /**
   * Creates a new document record in the database
   * @param input - Document creation parameters
   * @returns Created document data
   * @throws Error if ownerId is invalid or required fields are missing
   */
  async createDocument(input: CreateDocumentInput): Promise<DocumentData> {
    if (!input.ownerId || typeof input.ownerId !== 'string') {
      throw new Error('Owner ID is required');
    }

    if (!Types.ObjectId.isValid(input.ownerId)) {
      throw new Error('Invalid owner ID format');
    }

    if (!input.fileName || typeof input.fileName !== 'string') {
      throw new Error('File name is required');
    }

    if (!input.originalName || typeof input.originalName !== 'string') {
      throw new Error('Original name is required');
    }

    if (!input.filePath || typeof input.filePath !== 'string') {
      throw new Error('File path is required');
    }

    if (typeof input.size !== 'number' || input.size < 0) {
      throw new Error('Valid file size is required');
    }

    if (!input.mimeType || typeof input.mimeType !== 'string') {
      throw new Error('MIME type is required');
    }

    const document = new DocumentModel({
      ownerId: new Types.ObjectId(input.ownerId),
      fileName: input.fileName,
      originalName: input.originalName,
      filePath: input.filePath,
      size: input.size,
      mimeType: input.mimeType,
      pagesCount: input.pagesCount,
    });

    const savedDocument = await document.save();
    return this.toDocumentData(savedDocument);
  }

  /**
   * Retrieves a document by ID with ownership verification
   * @param documentId - The document's unique identifier
   * @param ownerId - The requesting user's ID for ownership verification
   * @returns Document data or null if not found
   * @throws Error if user doesn't own the document
   */
  async getDocumentById(documentId: string, ownerId: string): Promise<DocumentData | null> {
    if (!documentId || typeof documentId !== 'string') {
      throw new Error('Document ID is required');
    }

    if (!ownerId || typeof ownerId !== 'string') {
      throw new Error('Owner ID is required');
    }

    if (!Types.ObjectId.isValid(documentId)) {
      throw new Error('Invalid document ID format');
    }

    if (!Types.ObjectId.isValid(ownerId)) {
      throw new Error('Invalid owner ID format');
    }

    const document = await DocumentModel.findById(documentId);

    if (!document) {
      return null;
    }

    // Ownership enforcement: check if the document belongs to the requesting user
    if (document.ownerId.toString() !== ownerId) {
      throw new Error('Access denied: You do not own this document');
    }

    return this.toDocumentData(document);
  }

  /**
   * Retrieves all documents for a specific user
   * @param ownerId - The user's ID
   * @returns Array of document data sorted by upload date (newest first)
   */
  async getDocumentsByOwner(ownerId: string): Promise<DocumentData[]> {
    if (!ownerId || typeof ownerId !== 'string') {
      throw new Error('Owner ID is required');
    }

    if (!Types.ObjectId.isValid(ownerId)) {
      throw new Error('Invalid owner ID format');
    }

    const documents = await DocumentModel.find({
      ownerId: new Types.ObjectId(ownerId),
    }).sort({ uploadedAt: -1 });

    return documents.map((doc) => this.toDocumentData(doc));
  }

  /**
   * Updates a document with ownership verification
   * @param documentId - The document's unique identifier
   * @param ownerId - The requesting user's ID for ownership verification
   * @param updates - Fields to update
   * @returns Updated document data or null if not found
   * @throws Error if user doesn't own the document
   */
  async updateDocument(
    documentId: string,
    ownerId: string,
    updates: UpdateDocumentInput
  ): Promise<DocumentData | null> {
    if (!documentId || typeof documentId !== 'string') {
      throw new Error('Document ID is required');
    }

    if (!ownerId || typeof ownerId !== 'string') {
      throw new Error('Owner ID is required');
    }

    if (!Types.ObjectId.isValid(documentId)) {
      throw new Error('Invalid document ID format');
    }

    if (!Types.ObjectId.isValid(ownerId)) {
      throw new Error('Invalid owner ID format');
    }

    const document = await DocumentModel.findById(documentId);

    if (!document) {
      return null;
    }

    // Ownership enforcement
    if (document.ownerId.toString() !== ownerId) {
      throw new Error('Access denied: You do not own this document');
    }

    // Apply updates
    if (updates.fileName !== undefined) {
      document.fileName = updates.fileName;
    }
    if (updates.pagesCount !== undefined) {
      document.pagesCount = updates.pagesCount;
    }

    const updatedDocument = await document.save();
    return this.toDocumentData(updatedDocument);
  }

  /**
   * Deletes a document with ownership verification
   * @param documentId - The document's unique identifier
   * @param ownerId - The requesting user's ID for ownership verification
   * @returns True if deleted, false if not found
   * @throws Error if user doesn't own the document
   */
  async deleteDocument(documentId: string, ownerId: string): Promise<boolean> {
    if (!documentId || typeof documentId !== 'string') {
      throw new Error('Document ID is required');
    }

    if (!ownerId || typeof ownerId !== 'string') {
      throw new Error('Owner ID is required');
    }

    if (!Types.ObjectId.isValid(documentId)) {
      throw new Error('Invalid document ID format');
    }

    if (!Types.ObjectId.isValid(ownerId)) {
      throw new Error('Invalid owner ID format');
    }

    const document = await DocumentModel.findById(documentId);

    if (!document) {
      return false;
    }

    // Ownership enforcement
    if (document.ownerId.toString() !== ownerId) {
      throw new Error('Access denied: You do not own this document');
    }

    await DocumentModel.findByIdAndDelete(documentId);
    return true;
  }

  /**
   * Adds a new version to a document with ownership verification
   * @param documentId - The document's unique identifier
   * @param ownerId - The requesting user's ID for ownership verification
   * @param versionInput - Version data to add
   * @returns Updated document data or null if not found
   * @throws Error if user doesn't own the document
   */
  async addVersion(
    documentId: string,
    ownerId: string,
    versionInput: AddVersionInput
  ): Promise<DocumentData | null> {
    if (!documentId || typeof documentId !== 'string') {
      throw new Error('Document ID is required');
    }

    if (!ownerId || typeof ownerId !== 'string') {
      throw new Error('Owner ID is required');
    }

    if (!Types.ObjectId.isValid(documentId)) {
      throw new Error('Invalid document ID format');
    }

    if (!Types.ObjectId.isValid(ownerId)) {
      throw new Error('Invalid owner ID format');
    }

    if (!versionInput.fileName || typeof versionInput.fileName !== 'string') {
      throw new Error('Version file name is required');
    }

    if (!versionInput.filePath || typeof versionInput.filePath !== 'string') {
      throw new Error('Version file path is required');
    }

    if (typeof versionInput.size !== 'number' || versionInput.size < 0) {
      throw new Error('Valid version file size is required');
    }

    const document = await DocumentModel.findById(documentId);

    if (!document) {
      return null;
    }

    // Ownership enforcement
    if (document.ownerId.toString() !== ownerId) {
      throw new Error('Access denied: You do not own this document');
    }

    // Calculate next version number
    const nextVersion =
      document.versions.length > 0 ? Math.max(...document.versions.map((v) => v.version)) + 1 : 1;

    const newVersion: IDocumentVersion = {
      version: nextVersion,
      fileName: versionInput.fileName,
      filePath: versionInput.filePath,
      size: versionInput.size,
      timestamp: new Date(),
      changes: versionInput.changes,
    };

    document.versions.push(newVersion);
    const updatedDocument = await document.save();
    return this.toDocumentData(updatedDocument);
  }

  /**
   * Converts a MongoDB document to DocumentData
   * @param document - MongoDB document
   * @returns DocumentData object
   */
  private toDocumentData(document: IDocument): DocumentData {
    return {
      id: document._id.toString(),
      ownerId: document.ownerId.toString(),
      fileName: document.fileName,
      originalName: document.originalName,
      filePath: document.filePath,
      size: document.size,
      mimeType: document.mimeType,
      pagesCount: document.pagesCount,
      uploadedAt: document.uploadedAt,
      versions: document.versions,
    };
  }
}

/**
 * Singleton instance of DocumentService
 */
export const documentService = new DocumentService();
