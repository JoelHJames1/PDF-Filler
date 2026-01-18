import fs from 'fs';
import path from 'path';
import { FileStorageService } from '../services/FileStorageService';

describe('FileStorageService', () => {
  let service: FileStorageService;
  const testUploadDir = './test-uploads';
  const maxFileSize = 10 * 1024 * 1024; // 10MB for tests

  beforeAll(() => {
    service = new FileStorageService(testUploadDir, maxFileSize);
  });

  afterAll(async () => {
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

  describe('validateMimeType', () => {
    it('should accept valid PDF MIME type', () => {
      expect(service.validateMimeType('application/pdf', ['pdf'])).toBe(true);
    });

    it('should accept valid image MIME types', () => {
      expect(service.validateMimeType('image/jpeg', ['image'])).toBe(true);
      expect(service.validateMimeType('image/png', ['image'])).toBe(true);
      expect(service.validateMimeType('image/gif', ['image'])).toBe(true);
      expect(service.validateMimeType('image/webp', ['image'])).toBe(true);
    });

    it('should accept PDF when both pdf and image are allowed', () => {
      expect(service.validateMimeType('application/pdf', ['pdf', 'image'])).toBe(true);
    });

    it('should accept image when both pdf and image are allowed', () => {
      expect(service.validateMimeType('image/png', ['pdf', 'image'])).toBe(true);
    });

    it('should reject PDF when only image is allowed', () => {
      expect(service.validateMimeType('application/pdf', ['image'])).toBe(false);
    });

    it('should reject image when only pdf is allowed', () => {
      expect(service.validateMimeType('image/png', ['pdf'])).toBe(false);
    });

    it('should reject invalid MIME type', () => {
      expect(service.validateMimeType('text/plain', ['pdf', 'image'])).toBe(false);
      expect(service.validateMimeType('application/json', ['pdf', 'image'])).toBe(false);
    });

    it('should handle case-insensitive MIME types', () => {
      expect(service.validateMimeType('APPLICATION/PDF', ['pdf'])).toBe(true);
      expect(service.validateMimeType('IMAGE/JPEG', ['image'])).toBe(true);
    });

    it('should return false for empty MIME type', () => {
      expect(service.validateMimeType('', ['pdf'])).toBe(false);
    });

    it('should return false for null/undefined MIME type', () => {
      expect(service.validateMimeType(null as unknown as string, ['pdf'])).toBe(false);
      expect(service.validateMimeType(undefined as unknown as string, ['pdf'])).toBe(false);
    });

    it('should return false for empty allowed types array', () => {
      expect(service.validateMimeType('application/pdf', [])).toBe(false);
    });
  });

  describe('validateFileSize', () => {
    it('should accept file size within limit', () => {
      expect(service.validateFileSize(1000)).toBe(true);
      expect(service.validateFileSize(maxFileSize)).toBe(true);
    });

    it('should reject file size exceeding limit', () => {
      expect(service.validateFileSize(maxFileSize + 1)).toBe(false);
    });

    it('should reject zero size', () => {
      expect(service.validateFileSize(0)).toBe(false);
    });

    it('should reject negative size', () => {
      expect(service.validateFileSize(-1)).toBe(false);
    });

    it('should reject NaN', () => {
      expect(service.validateFileSize(NaN)).toBe(false);
    });

    it('should reject non-number input', () => {
      expect(service.validateFileSize('100' as unknown as number)).toBe(false);
    });
  });

  describe('generateFileName', () => {
    it('should generate unique filenames for same input', () => {
      const name1 = service.generateFileName('test.pdf', 'application/pdf');
      const name2 = service.generateFileName('test.pdf', 'application/pdf');
      expect(name1).not.toBe(name2);
    });

    it('should use correct extension for PDF', () => {
      const name = service.generateFileName('test.pdf', 'application/pdf');
      expect(name).toMatch(/\.pdf$/);
    });

    it('should use correct extension for JPEG', () => {
      const name = service.generateFileName('test.jpg', 'image/jpeg');
      expect(name).toMatch(/\.jpg$/);
    });

    it('should use correct extension for PNG', () => {
      const name = service.generateFileName('test.png', 'image/png');
      expect(name).toMatch(/\.png$/);
    });

    it('should use correct extension for GIF', () => {
      const name = service.generateFileName('test.gif', 'image/gif');
      expect(name).toMatch(/\.gif$/);
    });

    it('should use correct extension for WebP', () => {
      const name = service.generateFileName('test.webp', 'image/webp');
      expect(name).toMatch(/\.webp$/);
    });

    it('should use original extension for unknown MIME type', () => {
      const name = service.generateFileName('test.custom', 'application/custom');
      expect(name).toMatch(/\.custom$/);
    });

    it('should include timestamp in filename', () => {
      const before = Date.now();
      const name = service.generateFileName('test.pdf', 'application/pdf');
      const after = Date.now();
      const timestamp = parseInt(name.split('-')[0], 10);
      expect(timestamp).toBeGreaterThanOrEqual(before);
      expect(timestamp).toBeLessThanOrEqual(after);
    });
  });

  describe('saveFile', () => {
    const validPdfBuffer = Buffer.from('%PDF-1.4 test content');
    const validImageBuffer = Buffer.alloc(100, 0xff);

    it('should save a valid PDF file', async () => {
      const result = await service.saveFile(validPdfBuffer, 'test.pdf', 'application/pdf', ['pdf']);

      expect(result.fileName).toBeDefined();
      expect(result.fileName).toMatch(/\.pdf$/);
      expect(result.originalName).toBe('test.pdf');
      expect(result.size).toBe(validPdfBuffer.length);
      expect(result.mimeType).toBe('application/pdf');
      expect(result.filePath).toContain('test-uploads');

      // Verify file was actually written
      const absolutePath = path.resolve(result.filePath);
      expect(fs.existsSync(absolutePath)).toBe(true);
    });

    it('should save a valid JPEG image', async () => {
      const result = await service.saveFile(validImageBuffer, 'test.jpg', 'image/jpeg', ['image']);

      expect(result.fileName).toBeDefined();
      expect(result.fileName).toMatch(/\.jpg$/);
      expect(result.originalName).toBe('test.jpg');
      expect(result.mimeType).toBe('image/jpeg');
    });

    it('should save a valid PNG image', async () => {
      const result = await service.saveFile(validImageBuffer, 'test.png', 'image/png', ['image']);

      expect(result.fileName).toMatch(/\.png$/);
      expect(result.mimeType).toBe('image/png');
    });

    it('should trim whitespace from original filename', async () => {
      const result = await service.saveFile(validPdfBuffer, '  test.pdf  ', 'application/pdf', [
        'pdf',
      ]);

      expect(result.originalName).toBe('test.pdf');
    });

    it('should throw error for missing buffer', async () => {
      await expect(
        service.saveFile(null as unknown as Buffer, 'test.pdf', 'application/pdf', ['pdf'])
      ).rejects.toThrow('File buffer is required');
    });

    it('should throw error for non-buffer input', async () => {
      await expect(
        service.saveFile('not a buffer' as unknown as Buffer, 'test.pdf', 'application/pdf', [
          'pdf',
        ])
      ).rejects.toThrow('File buffer is required');
    });

    it('should throw error for missing original name', async () => {
      await expect(
        service.saveFile(validPdfBuffer, '', 'application/pdf', ['pdf'])
      ).rejects.toThrow('Original filename is required');
    });

    it('should throw error for null original name', async () => {
      await expect(
        service.saveFile(validPdfBuffer, null as unknown as string, 'application/pdf', ['pdf'])
      ).rejects.toThrow('Original filename is required');
    });

    it('should throw error for missing MIME type', async () => {
      await expect(service.saveFile(validPdfBuffer, 'test.pdf', '', ['pdf'])).rejects.toThrow(
        'MIME type is required'
      );
    });

    it('should throw error for null MIME type', async () => {
      await expect(
        service.saveFile(validPdfBuffer, 'test.pdf', null as unknown as string, ['pdf'])
      ).rejects.toThrow('MIME type is required');
    });

    it('should throw error for invalid MIME type', async () => {
      await expect(
        service.saveFile(validPdfBuffer, 'test.txt', 'text/plain', ['pdf', 'image'])
      ).rejects.toThrow('Invalid file type');
    });

    it('should throw error for PDF when only image allowed', async () => {
      await expect(
        service.saveFile(validPdfBuffer, 'test.pdf', 'application/pdf', ['image'])
      ).rejects.toThrow('Invalid file type');
    });

    it('should throw error for empty file', async () => {
      await expect(
        service.saveFile(Buffer.alloc(0), 'test.pdf', 'application/pdf', ['pdf'])
      ).rejects.toThrow('File cannot be empty');
    });

    it('should throw error for file exceeding size limit', async () => {
      const largeBuffer = Buffer.alloc(maxFileSize + 1);
      await expect(
        service.saveFile(largeBuffer, 'test.pdf', 'application/pdf', ['pdf'])
      ).rejects.toThrow('File size exceeds');
    });

    it('should normalize MIME type to lowercase', async () => {
      const result = await service.saveFile(validPdfBuffer, 'test.pdf', 'APPLICATION/PDF', ['pdf']);

      expect(result.mimeType).toBe('application/pdf');
    });
  });

  describe('getFile', () => {
    let savedFileName: string;
    const testContent = Buffer.from('test file content for retrieval');

    beforeAll(async () => {
      const result = await service.saveFile(testContent, 'retrieve-test.pdf', 'application/pdf', [
        'pdf',
      ]);
      savedFileName = result.fileName;
    });

    it('should retrieve a saved file', async () => {
      const content = await service.getFile(savedFileName);
      expect(content).toEqual(testContent);
    });

    it('should throw error for non-existent file', async () => {
      await expect(service.getFile('non-existent-file.pdf')).rejects.toThrow('File not found');
    });

    it('should throw error for empty filename', async () => {
      await expect(service.getFile('')).rejects.toThrow('Filename is required');
    });

    it('should throw error for null filename', async () => {
      await expect(service.getFile(null as unknown as string)).rejects.toThrow(
        'Filename is required'
      );
    });

    it('should prevent directory traversal attacks', async () => {
      await expect(service.getFile('../../../etc/passwd')).rejects.toThrow();
    });

    it('should sanitize filename with path separators', async () => {
      // Should only use the basename, not traverse
      await expect(service.getFile('/absolute/path/file.pdf')).rejects.toThrow();
    });
  });

  describe('deleteFile', () => {
    it('should delete an existing file', async () => {
      // First save a file
      const content = Buffer.from('file to delete');
      const result = await service.saveFile(content, 'delete-test.pdf', 'application/pdf', ['pdf']);

      // Verify it exists
      expect(service.fileExists(result.fileName)).toBe(true);

      // Delete it
      await service.deleteFile(result.fileName);

      // Verify it's gone
      expect(service.fileExists(result.fileName)).toBe(false);
    });

    it('should throw error for non-existent file', async () => {
      await expect(service.deleteFile('non-existent.pdf')).rejects.toThrow('File not found');
    });

    it('should throw error for empty filename', async () => {
      await expect(service.deleteFile('')).rejects.toThrow('Filename is required');
    });

    it('should throw error for null filename', async () => {
      await expect(service.deleteFile(null as unknown as string)).rejects.toThrow(
        'Filename is required'
      );
    });

    it('should prevent directory traversal attacks', async () => {
      await expect(service.deleteFile('../../../etc/passwd')).rejects.toThrow();
    });
  });

  describe('fileExists', () => {
    it('should return true for existing file', async () => {
      const content = Buffer.from('existence check content');
      const result = await service.saveFile(content, 'exists-test.pdf', 'application/pdf', ['pdf']);

      expect(service.fileExists(result.fileName)).toBe(true);
    });

    it('should return false for non-existent file', () => {
      expect(service.fileExists('non-existent.pdf')).toBe(false);
    });

    it('should return false for empty filename', () => {
      expect(service.fileExists('')).toBe(false);
    });

    it('should return false for null filename', () => {
      expect(service.fileExists(null as unknown as string)).toBe(false);
    });

    it('should return false for directory traversal attempt', () => {
      expect(service.fileExists('../../../etc/passwd')).toBe(false);
    });
  });

  describe('getMaxFileSize', () => {
    it('should return configured max file size', () => {
      expect(service.getMaxFileSize()).toBe(maxFileSize);
    });
  });

  describe('getAllowedMimeTypes', () => {
    it('should return PDF MIME types', () => {
      const mimes = service.getAllowedMimeTypes('pdf');
      expect(mimes).toContain('application/pdf');
    });

    it('should return image MIME types', () => {
      const mimes = service.getAllowedMimeTypes('image');
      expect(mimes).toContain('image/jpeg');
      expect(mimes).toContain('image/png');
      expect(mimes).toContain('image/gif');
      expect(mimes).toContain('image/webp');
    });

    it('should return empty array for invalid type', () => {
      const mimes = service.getAllowedMimeTypes('invalid' as 'pdf');
      expect(mimes).toEqual([]);
    });
  });

  describe('ensureUploadDir', () => {
    it('should create upload directory if it does not exist', async () => {
      const customService = new FileStorageService('./test-new-uploads', maxFileSize);
      const dirPath = path.resolve('./test-new-uploads');

      // Ensure it doesn't exist first
      if (fs.existsSync(dirPath)) {
        fs.rmdirSync(dirPath);
      }

      await customService.ensureUploadDir();

      expect(fs.existsSync(dirPath)).toBe(true);

      // Clean up
      fs.rmdirSync(dirPath);
    });

    it('should not throw if directory already exists', async () => {
      await expect(service.ensureUploadDir()).resolves.not.toThrow();
    });
  });
});
