import fs from 'fs';
import path from 'path';
import { env } from '../config';

/**
 * Supported file types for upload
 */
export type AllowedFileType = 'pdf' | 'image';

/**
 * Result of a successful file save operation
 */
export interface SaveFileResult {
  fileName: string;
  originalName: string;
  filePath: string;
  size: number;
  mimeType: string;
}

/**
 * Allowed MIME types for different file categories
 */
const ALLOWED_MIME_TYPES: Record<AllowedFileType, string[]> = {
  pdf: ['application/pdf'],
  image: ['image/jpeg', 'image/png', 'image/gif', 'image/webp'],
};

/**
 * File extensions for MIME types
 */
const MIME_TO_EXTENSION: Record<string, string> = {
  'application/pdf': '.pdf',
  'image/jpeg': '.jpg',
  'image/png': '.png',
  'image/gif': '.gif',
  'image/webp': '.webp',
};

/**
 * Service for handling file storage operations
 */
export class FileStorageService {
  private uploadDir: string;
  private maxFileSize: number;

  constructor(uploadDir?: string, maxFileSize?: number) {
    this.uploadDir = uploadDir || env.uploadDir;
    this.maxFileSize = maxFileSize || env.maxFileSize;
  }

  /**
   * Ensures the upload directory exists
   */
  async ensureUploadDir(): Promise<void> {
    const absolutePath = path.resolve(this.uploadDir);
    if (!fs.existsSync(absolutePath)) {
      await fs.promises.mkdir(absolutePath, { recursive: true });
    }
  }

  /**
   * Validates a file's MIME type against allowed types
   */
  validateMimeType(mimeType: string, allowedTypes: AllowedFileType[]): boolean {
    if (!mimeType || typeof mimeType !== 'string') {
      return false;
    }

    const normalizedMimeType = mimeType.toLowerCase();

    for (const type of allowedTypes) {
      const allowedMimes = ALLOWED_MIME_TYPES[type];
      if (allowedMimes && allowedMimes.includes(normalizedMimeType)) {
        return true;
      }
    }

    return false;
  }

  /**
   * Validates file size against maximum allowed size
   */
  validateFileSize(size: number): boolean {
    if (typeof size !== 'number' || isNaN(size)) {
      return false;
    }
    return size > 0 && size <= this.maxFileSize;
  }

  /**
   * Generates a unique filename for storage
   */
  generateFileName(originalName: string, mimeType: string): string {
    const timestamp = Date.now();
    const random = Math.random().toString(36).substring(2, 15);
    const extension = MIME_TO_EXTENSION[mimeType.toLowerCase()] || path.extname(originalName);
    return `${timestamp}-${random}${extension}`;
  }

  /**
   * Saves a file buffer to disk
   */
  async saveFile(
    buffer: Buffer,
    originalName: string,
    mimeType: string,
    allowedTypes: AllowedFileType[]
  ): Promise<SaveFileResult> {
    // Validate inputs
    if (!buffer || !Buffer.isBuffer(buffer)) {
      throw new Error('File buffer is required');
    }

    if (!originalName || typeof originalName !== 'string') {
      throw new Error('Original filename is required');
    }

    if (!mimeType || typeof mimeType !== 'string') {
      throw new Error('MIME type is required');
    }

    // Validate MIME type
    if (!this.validateMimeType(mimeType, allowedTypes)) {
      const allowedMimes = allowedTypes.flatMap((t) => ALLOWED_MIME_TYPES[t] || []);
      throw new Error(`Invalid file type. Allowed types: ${allowedMimes.join(', ')}`);
    }

    // Validate file size
    if (!this.validateFileSize(buffer.length)) {
      if (buffer.length <= 0) {
        throw new Error('File cannot be empty');
      }
      throw new Error(`File size exceeds maximum allowed size of ${this.maxFileSize} bytes`);
    }

    // Ensure upload directory exists
    await this.ensureUploadDir();

    // Generate unique filename and save
    const fileName = this.generateFileName(originalName, mimeType);
    const filePath = path.join(this.uploadDir, fileName);
    const absolutePath = path.resolve(filePath);

    await fs.promises.writeFile(absolutePath, buffer);

    return {
      fileName,
      originalName: originalName.trim(),
      filePath,
      size: buffer.length,
      mimeType: mimeType.toLowerCase(),
    };
  }

  /**
   * Retrieves a file from disk
   */
  async getFile(fileName: string): Promise<Buffer> {
    if (!fileName || typeof fileName !== 'string') {
      throw new Error('Filename is required');
    }

    // Prevent directory traversal attacks
    const sanitizedFileName = path.basename(fileName);
    const filePath = path.join(this.uploadDir, sanitizedFileName);
    const absolutePath = path.resolve(filePath);

    // Ensure the resolved path is within the upload directory
    const uploadDirAbsolute = path.resolve(this.uploadDir);
    if (!absolutePath.startsWith(uploadDirAbsolute)) {
      throw new Error('Invalid file path');
    }

    if (!fs.existsSync(absolutePath)) {
      throw new Error('File not found');
    }

    return fs.promises.readFile(absolutePath);
  }

  /**
   * Deletes a file from disk
   */
  async deleteFile(fileName: string): Promise<void> {
    if (!fileName || typeof fileName !== 'string') {
      throw new Error('Filename is required');
    }

    // Prevent directory traversal attacks
    const sanitizedFileName = path.basename(fileName);
    const filePath = path.join(this.uploadDir, sanitizedFileName);
    const absolutePath = path.resolve(filePath);

    // Ensure the resolved path is within the upload directory
    const uploadDirAbsolute = path.resolve(this.uploadDir);
    if (!absolutePath.startsWith(uploadDirAbsolute)) {
      throw new Error('Invalid file path');
    }

    if (!fs.existsSync(absolutePath)) {
      throw new Error('File not found');
    }

    await fs.promises.unlink(absolutePath);
  }

  /**
   * Checks if a file exists
   */
  fileExists(fileName: string): boolean {
    if (!fileName || typeof fileName !== 'string') {
      return false;
    }

    const sanitizedFileName = path.basename(fileName);
    const filePath = path.join(this.uploadDir, sanitizedFileName);
    const absolutePath = path.resolve(filePath);

    // Ensure the resolved path is within the upload directory
    const uploadDirAbsolute = path.resolve(this.uploadDir);
    if (!absolutePath.startsWith(uploadDirAbsolute)) {
      return false;
    }

    return fs.existsSync(absolutePath);
  }

  /**
   * Gets the maximum allowed file size
   */
  getMaxFileSize(): number {
    return this.maxFileSize;
  }

  /**
   * Gets allowed MIME types for a file type category
   */
  getAllowedMimeTypes(fileType: AllowedFileType): string[] {
    return ALLOWED_MIME_TYPES[fileType] || [];
  }
}

// Export singleton instance
export const fileStorageService = new FileStorageService();
