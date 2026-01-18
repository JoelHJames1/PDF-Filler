/**
 * Tests for PDF.js library integration
 */

// Mock pdfjs-dist before importing our module
const mockGetDocument = jest.fn();
const mockGlobalWorkerOptions = {
  workerSrc: '',
};

jest.mock('pdfjs-dist', () => ({
  getDocument: mockGetDocument,
  GlobalWorkerOptions: mockGlobalWorkerOptions,
  version: '4.0.379',
}));

// Import the module after mocking
import {
  pdfjsLib,
  initializePdfJsWorker,
  configurePdfJs,
  getWorkerSrc,
  isPdfJsInitialized,
  getPdfJsVersion,
  loadPdfDocument,
  loadPdfFromFile,
} from '../lib/pdfjs';

describe('PDF.js Integration', () => {
  beforeEach(() => {
    // Reset mocks before each test
    mockGetDocument.mockReset();
    mockGlobalWorkerOptions.workerSrc = '';
  });

  describe('initializePdfJsWorker', () => {
    const originalEnv = process.env.NODE_ENV;

    afterEach(() => {
      process.env.NODE_ENV = originalEnv;
    });

    it('should not set worker source in test environment', () => {
      process.env.NODE_ENV = 'test';
      mockGlobalWorkerOptions.workerSrc = '';
      initializePdfJsWorker();
      expect(mockGlobalWorkerOptions.workerSrc).toBe('');
    });

    it('should not overwrite existing worker source', () => {
      process.env.NODE_ENV = 'development';
      mockGlobalWorkerOptions.workerSrc = '/existing/worker.js';
      initializePdfJsWorker();
      expect(mockGlobalWorkerOptions.workerSrc).toBe('/existing/worker.js');
    });

    it('should set CDN worker source in non-test environment when not configured', () => {
      process.env.NODE_ENV = 'development';
      mockGlobalWorkerOptions.workerSrc = '';
      initializePdfJsWorker();
      expect(mockGlobalWorkerOptions.workerSrc).toContain('cdnjs.cloudflare.com');
      expect(mockGlobalWorkerOptions.workerSrc).toContain('4.0.379');
      expect(mockGlobalWorkerOptions.workerSrc).toContain('pdf.worker.min.mjs');
    });

    it('should include version number in CDN URL', () => {
      process.env.NODE_ENV = 'production';
      mockGlobalWorkerOptions.workerSrc = '';
      initializePdfJsWorker();
      expect(mockGlobalWorkerOptions.workerSrc).toMatch(/pdf\.js\/4\.0\.379/);
    });
  });

  describe('configurePdfJs', () => {
    it('should set custom worker source when provided', () => {
      const customWorkerSrc = '/custom/worker.js';
      configurePdfJs({ workerSrc: customWorkerSrc });
      expect(getWorkerSrc()).toBe(customWorkerSrc);
    });

    it('should not change worker source when not provided', () => {
      const originalWorkerSrc = '/original/worker.js';
      mockGlobalWorkerOptions.workerSrc = originalWorkerSrc;
      configurePdfJs({});
      expect(getWorkerSrc()).toBe(originalWorkerSrc);
    });

    it('should accept empty config object', () => {
      expect(() => configurePdfJs({})).not.toThrow();
    });

    it('should overwrite previous worker source', () => {
      configurePdfJs({ workerSrc: '/first/worker.js' });
      configurePdfJs({ workerSrc: '/second/worker.js' });
      expect(getWorkerSrc()).toBe('/second/worker.js');
    });
  });

  describe('getWorkerSrc', () => {
    it('should return the current worker source', () => {
      const customWorkerSrc = '/test/worker.js';
      mockGlobalWorkerOptions.workerSrc = customWorkerSrc;
      expect(getWorkerSrc()).toBe(customWorkerSrc);
    });

    it('should return empty string when not configured', () => {
      mockGlobalWorkerOptions.workerSrc = '';
      expect(getWorkerSrc()).toBe('');
    });
  });

  describe('isPdfJsInitialized', () => {
    it('should return true when worker source is configured', () => {
      mockGlobalWorkerOptions.workerSrc = '/worker.js';
      expect(isPdfJsInitialized()).toBe(true);
    });

    it('should return false when worker source is empty', () => {
      mockGlobalWorkerOptions.workerSrc = '';
      expect(isPdfJsInitialized()).toBe(false);
    });

    it('should return false when worker source is undefined', () => {
      // @ts-expect-error - testing edge case
      mockGlobalWorkerOptions.workerSrc = undefined;
      expect(isPdfJsInitialized()).toBe(false);
    });

    it('should return true for CDN worker source', () => {
      mockGlobalWorkerOptions.workerSrc =
        'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/4.0.379/pdf.worker.min.mjs';
      expect(isPdfJsInitialized()).toBe(true);
    });
  });

  describe('getPdfJsVersion', () => {
    it('should return the PDF.js version string', () => {
      expect(getPdfJsVersion()).toBe('4.0.379');
    });

    it('should return a non-empty string', () => {
      const version = getPdfJsVersion();
      expect(typeof version).toBe('string');
      expect(version.length).toBeGreaterThan(0);
    });
  });

  describe('loadPdfDocument', () => {
    it('should call getDocument with URL source', async () => {
      const mockDocProxy = { numPages: 5 };
      mockGetDocument.mockReturnValue({
        promise: Promise.resolve(mockDocProxy),
      });

      const result = await loadPdfDocument('http://example.com/test.pdf');

      expect(mockGetDocument).toHaveBeenCalledWith(
        expect.objectContaining({
          url: 'http://example.com/test.pdf',
          data: undefined,
        })
      );
      expect(result).toBe(mockDocProxy);
    });

    it('should call getDocument with ArrayBuffer source', async () => {
      const mockDocProxy = { numPages: 3 };
      mockGetDocument.mockReturnValue({
        promise: Promise.resolve(mockDocProxy),
      });

      const arrayBuffer = new ArrayBuffer(100);
      const result = await loadPdfDocument(arrayBuffer);

      expect(mockGetDocument).toHaveBeenCalledWith(
        expect.objectContaining({
          data: arrayBuffer,
          url: undefined,
        })
      );
      expect(result).toBe(mockDocProxy);
    });

    it('should call getDocument with Uint8Array source', async () => {
      const mockDocProxy = { numPages: 7 };
      mockGetDocument.mockReturnValue({
        promise: Promise.resolve(mockDocProxy),
      });

      const uint8Array = new Uint8Array([1, 2, 3, 4, 5]);
      const result = await loadPdfDocument(uint8Array);

      expect(mockGetDocument).toHaveBeenCalledWith(
        expect.objectContaining({
          data: uint8Array,
          url: undefined,
        })
      );
      expect(result).toBe(mockDocProxy);
    });

    it('should pass additional options to getDocument', async () => {
      const mockDocProxy = { numPages: 1 };
      mockGetDocument.mockReturnValue({
        promise: Promise.resolve(mockDocProxy),
      });

      await loadPdfDocument('http://example.com/test.pdf', {
        password: 'secret123',
        cMapPacked: true,
      });

      expect(mockGetDocument).toHaveBeenCalledWith(
        expect.objectContaining({
          password: 'secret123',
          cMapPacked: true,
          url: 'http://example.com/test.pdf',
        })
      );
    });

    it('should reject when PDF loading fails', async () => {
      const error = new Error('Failed to load PDF');
      mockGetDocument.mockReturnValue({
        promise: Promise.reject(error),
      });

      await expect(loadPdfDocument('http://example.com/invalid.pdf')).rejects.toThrow(
        'Failed to load PDF'
      );
    });

    it('should handle password-protected PDFs with correct password', async () => {
      const mockDocProxy = { numPages: 10 };
      mockGetDocument.mockReturnValue({
        promise: Promise.resolve(mockDocProxy),
      });

      const result = await loadPdfDocument('http://example.com/protected.pdf', {
        password: 'correctPassword',
      });

      expect(result).toBe(mockDocProxy);
    });

    it('should handle relative URLs', async () => {
      const mockDocProxy = { numPages: 2 };
      mockGetDocument.mockReturnValue({
        promise: Promise.resolve(mockDocProxy),
      });

      await loadPdfDocument('/documents/test.pdf');

      expect(mockGetDocument).toHaveBeenCalledWith(
        expect.objectContaining({
          url: '/documents/test.pdf',
        })
      );
    });
  });

  describe('loadPdfFromFile', () => {
    // Helper to create a mock File with arrayBuffer method
    function createMockFile(content: Uint8Array, name: string): File {
      const blob = new Blob([content]);
      const file = new File([blob], name, { type: 'application/pdf' });
      // Mock arrayBuffer since JSDOM doesn't fully support it
      file.arrayBuffer = jest.fn().mockResolvedValue(content.buffer);
      return file;
    }

    it('should load PDF from File object', async () => {
      const mockDocProxy = { numPages: 2 };
      mockGetDocument.mockReturnValue({
        promise: Promise.resolve(mockDocProxy),
      });

      const fileContent = new Uint8Array([37, 80, 68, 70]); // %PDF
      const file = createMockFile(fileContent, 'test.pdf');

      const result = await loadPdfFromFile(file);

      expect(mockGetDocument).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.any(ArrayBuffer),
          url: undefined,
        })
      );
      expect(result).toBe(mockDocProxy);
    });

    it('should pass additional options when loading from file', async () => {
      const mockDocProxy = { numPages: 5 };
      mockGetDocument.mockReturnValue({
        promise: Promise.resolve(mockDocProxy),
      });

      const file = createMockFile(new Uint8Array([37, 80, 68, 70]), 'protected.pdf');

      await loadPdfFromFile(file, { password: 'filePassword' });

      expect(mockGetDocument).toHaveBeenCalledWith(
        expect.objectContaining({
          password: 'filePassword',
        })
      );
    });

    it('should reject when file reading fails', async () => {
      // Create a file that will fail to read
      const mockFile = {
        arrayBuffer: jest.fn().mockRejectedValue(new Error('Read error')),
      } as unknown as File;

      await expect(loadPdfFromFile(mockFile)).rejects.toThrow('Read error');
    });

    it('should handle large files', async () => {
      const mockDocProxy = { numPages: 100 };
      mockGetDocument.mockReturnValue({
        promise: Promise.resolve(mockDocProxy),
      });

      // Simulate a larger file (1MB)
      const largeContent = new Uint8Array(1024 * 1024);
      const file = createMockFile(largeContent, 'large.pdf');

      const result = await loadPdfFromFile(file);
      expect(result).toBe(mockDocProxy);
    });
  });

  describe('module exports', () => {
    it('should export pdfjsLib', () => {
      expect(pdfjsLib).toBeDefined();
    });

    it('should export initializePdfJsWorker function', () => {
      expect(typeof initializePdfJsWorker).toBe('function');
    });

    it('should export configurePdfJs function', () => {
      expect(typeof configurePdfJs).toBe('function');
    });

    it('should export getWorkerSrc function', () => {
      expect(typeof getWorkerSrc).toBe('function');
    });

    it('should export isPdfJsInitialized function', () => {
      expect(typeof isPdfJsInitialized).toBe('function');
    });

    it('should export getPdfJsVersion function', () => {
      expect(typeof getPdfJsVersion).toBe('function');
    });

    it('should export loadPdfDocument function', () => {
      expect(typeof loadPdfDocument).toBe('function');
    });

    it('should export loadPdfFromFile function', () => {
      expect(typeof loadPdfFromFile).toBe('function');
    });
  });

  describe('index exports', () => {
    it('should export pdfjsLib from index', async () => {
      const lib = await import('../lib/index');
      expect(lib.pdfjsLib).toBeDefined();
    });

    it('should export initializePdfJsWorker from index', async () => {
      const lib = await import('../lib/index');
      expect(typeof lib.initializePdfJsWorker).toBe('function');
    });

    it('should export configurePdfJs from index', async () => {
      const lib = await import('../lib/index');
      expect(typeof lib.configurePdfJs).toBe('function');
    });

    it('should export getWorkerSrc from index', async () => {
      const lib = await import('../lib/index');
      expect(typeof lib.getWorkerSrc).toBe('function');
    });

    it('should export isPdfJsInitialized from index', async () => {
      const lib = await import('../lib/index');
      expect(typeof lib.isPdfJsInitialized).toBe('function');
    });

    it('should export getPdfJsVersion from index', async () => {
      const lib = await import('../lib/index');
      expect(typeof lib.getPdfJsVersion).toBe('function');
    });

    it('should export loadPdfDocument from index', async () => {
      const lib = await import('../lib/index');
      expect(typeof lib.loadPdfDocument).toBe('function');
    });

    it('should export loadPdfFromFile from index', async () => {
      const lib = await import('../lib/index');
      expect(typeof lib.loadPdfFromFile).toBe('function');
    });
  });
});
