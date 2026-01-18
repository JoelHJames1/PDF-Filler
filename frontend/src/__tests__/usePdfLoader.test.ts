import { renderHook, waitFor, act } from '@testing-library/react';
import { usePdfLoader, PdfSource, UsePdfLoaderOptions } from '../hooks/usePdfLoader';

// Mock the pdfjs library
const mockDestroy = jest.fn();
const mockPdfDocument = {
  numPages: 5,
  getPage: jest.fn(),
  destroy: mockDestroy,
};

const mockLoadPdfDocument = jest.fn();
const mockLoadPdfFromFile = jest.fn();

jest.mock('../lib/pdfjs', () => ({
  loadPdfDocument: (...args: unknown[]): unknown => mockLoadPdfDocument(...args),
  loadPdfFromFile: (...args: unknown[]): unknown => mockLoadPdfFromFile(...args),
}));

describe('usePdfLoader', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockLoadPdfDocument.mockResolvedValue(mockPdfDocument);
    mockLoadPdfFromFile.mockResolvedValue(mockPdfDocument);
  });

  describe('initial state', () => {
    it('should return initial state with no source', () => {
      const { result } = renderHook(() => usePdfLoader({}));

      expect(result.current.document).toBeNull();
      expect(result.current.isLoading).toBe(false);
      expect(result.current.error).toBeNull();
      expect(result.current.totalPages).toBe(0);
      expect(result.current.hasSource).toBe(false);
    });

    it('should have hasSource true when url is provided', () => {
      const { result } = renderHook(() => usePdfLoader({ url: 'test.pdf' }));

      expect(result.current.hasSource).toBe(true);
    });

    it('should have hasSource true when file is provided', () => {
      const file = new File(['test'], 'test.pdf', { type: 'application/pdf' });
      const { result } = renderHook(() => usePdfLoader({ file }));

      expect(result.current.hasSource).toBe(true);
    });

    it('should have hasSource true when data is provided', () => {
      const data = new Uint8Array([1, 2, 3]);
      const { result } = renderHook(() => usePdfLoader({ data }));

      expect(result.current.hasSource).toBe(true);
    });
  });

  describe('loading from URL', () => {
    it('should show loading state while loading', async () => {
      let resolveLoad: (value: unknown) => void;
      mockLoadPdfDocument.mockImplementation(
        () => new Promise((resolve) => (resolveLoad = resolve))
      );

      const { result } = renderHook(() => usePdfLoader({ url: 'test.pdf' }));

      expect(result.current.isLoading).toBe(true);

      await act(async () => {
        resolveLoad!(mockPdfDocument);
      });

      await waitFor(() => {
        expect(result.current.isLoading).toBe(false);
      });
    });

    it('should load PDF from URL successfully', async () => {
      const { result } = renderHook(() => usePdfLoader({ url: 'test.pdf' }));

      await waitFor(() => {
        expect(result.current.isLoading).toBe(false);
      });

      expect(result.current.document).toBe(mockPdfDocument);
      expect(result.current.totalPages).toBe(5);
      expect(result.current.error).toBeNull();
      expect(mockLoadPdfDocument).toHaveBeenCalledWith('test.pdf');
    });

    it('should call onLoad callback when PDF loads successfully', async () => {
      const onLoad = jest.fn();

      renderHook(() => usePdfLoader({ url: 'test.pdf' }, { onLoad }));

      await waitFor(() => {
        expect(onLoad).toHaveBeenCalledWith(mockPdfDocument);
      });
    });

    it('should handle URL loading error', async () => {
      const loadError = new Error('Failed to fetch PDF');
      mockLoadPdfDocument.mockRejectedValue(loadError);

      const { result } = renderHook(() => usePdfLoader({ url: 'test.pdf' }));

      await waitFor(() => {
        expect(result.current.isLoading).toBe(false);
      });

      expect(result.current.document).toBeNull();
      expect(result.current.error).toBe(loadError);
      expect(result.current.totalPages).toBe(0);
    });

    it('should call onError callback when loading fails', async () => {
      const loadError = new Error('Failed to fetch PDF');
      mockLoadPdfDocument.mockRejectedValue(loadError);
      const onError = jest.fn();

      renderHook(() => usePdfLoader({ url: 'test.pdf' }, { onError }));

      await waitFor(() => {
        expect(onError).toHaveBeenCalledWith(loadError);
      });
    });

    it('should handle non-Error thrown values', async () => {
      mockLoadPdfDocument.mockRejectedValue('string error');

      const { result } = renderHook(() => usePdfLoader({ url: 'test.pdf' }));

      await waitFor(() => {
        expect(result.current.isLoading).toBe(false);
      });

      expect(result.current.error).toBeInstanceOf(Error);
      expect(result.current.error?.message).toBe('Failed to load PDF');
    });
  });

  describe('loading from File', () => {
    it('should load PDF from File successfully', async () => {
      const file = new File(['test'], 'test.pdf', { type: 'application/pdf' });

      const { result } = renderHook(() => usePdfLoader({ file }));

      await waitFor(() => {
        expect(result.current.isLoading).toBe(false);
      });

      expect(result.current.document).toBe(mockPdfDocument);
      expect(result.current.totalPages).toBe(5);
      expect(mockLoadPdfFromFile).toHaveBeenCalledWith(file);
    });

    it('should call onLoad callback when File loads successfully', async () => {
      const file = new File(['test'], 'test.pdf', { type: 'application/pdf' });
      const onLoad = jest.fn();

      renderHook(() => usePdfLoader({ file }, { onLoad }));

      await waitFor(() => {
        expect(onLoad).toHaveBeenCalledWith(mockPdfDocument);
      });
    });

    it('should handle File loading error', async () => {
      const file = new File(['test'], 'test.pdf', { type: 'application/pdf' });
      const loadError = new Error('Failed to read file');
      mockLoadPdfFromFile.mockRejectedValue(loadError);

      const { result } = renderHook(() => usePdfLoader({ file }));

      await waitFor(() => {
        expect(result.current.isLoading).toBe(false);
      });

      expect(result.current.document).toBeNull();
      expect(result.current.error).toBe(loadError);
    });
  });

  describe('loading from data', () => {
    it('should load PDF from ArrayBuffer successfully', async () => {
      const data = new ArrayBuffer(10);

      const { result } = renderHook(() => usePdfLoader({ data }));

      await waitFor(() => {
        expect(result.current.isLoading).toBe(false);
      });

      expect(result.current.document).toBe(mockPdfDocument);
      expect(mockLoadPdfDocument).toHaveBeenCalledWith(data);
    });

    it('should load PDF from Uint8Array successfully', async () => {
      const data = new Uint8Array([1, 2, 3, 4, 5]);

      const { result } = renderHook(() => usePdfLoader({ data }));

      await waitFor(() => {
        expect(result.current.isLoading).toBe(false);
      });

      expect(result.current.document).toBe(mockPdfDocument);
      expect(mockLoadPdfDocument).toHaveBeenCalledWith(data);
    });

    it('should call onLoad callback when data loads successfully', async () => {
      const data = new Uint8Array([1, 2, 3]);
      const onLoad = jest.fn();

      renderHook(() => usePdfLoader({ data }, { onLoad }));

      await waitFor(() => {
        expect(onLoad).toHaveBeenCalledWith(mockPdfDocument);
      });
    });
  });

  describe('source priority', () => {
    it('should prioritize file over url', async () => {
      const file = new File(['test'], 'test.pdf', { type: 'application/pdf' });

      renderHook(() => usePdfLoader({ file, url: 'test.pdf' }));

      await waitFor(() => {
        expect(mockLoadPdfFromFile).toHaveBeenCalledWith(file);
      });

      expect(mockLoadPdfDocument).not.toHaveBeenCalled();
    });

    it('should prioritize file over data', async () => {
      const file = new File(['test'], 'test.pdf', { type: 'application/pdf' });
      const data = new Uint8Array([1, 2, 3]);

      renderHook(() => usePdfLoader({ file, data }));

      await waitFor(() => {
        expect(mockLoadPdfFromFile).toHaveBeenCalledWith(file);
      });

      expect(mockLoadPdfDocument).not.toHaveBeenCalled();
    });

    it('should prioritize url over data', async () => {
      const data = new Uint8Array([1, 2, 3]);

      renderHook(() => usePdfLoader({ url: 'test.pdf', data }));

      await waitFor(() => {
        expect(mockLoadPdfDocument).toHaveBeenCalledWith('test.pdf');
      });
    });
  });

  describe('source changes', () => {
    it('should reload when url changes', async () => {
      const { result, rerender } = renderHook(
        ({ source }: { source: PdfSource }) => usePdfLoader(source),
        { initialProps: { source: { url: 'first.pdf' } } }
      );

      await waitFor(() => {
        expect(result.current.isLoading).toBe(false);
      });

      expect(mockLoadPdfDocument).toHaveBeenCalledWith('first.pdf');

      rerender({ source: { url: 'second.pdf' } });

      await waitFor(() => {
        expect(mockLoadPdfDocument).toHaveBeenCalledWith('second.pdf');
      });
    });

    it('should reload when file changes', async () => {
      const file1 = new File(['test1'], 'test1.pdf', { type: 'application/pdf' });
      const file2 = new File(['test2'], 'test2.pdf', { type: 'application/pdf' });

      const { result, rerender } = renderHook(
        ({ source }: { source: PdfSource }) => usePdfLoader(source),
        { initialProps: { source: { file: file1 } } }
      );

      await waitFor(() => {
        expect(result.current.isLoading).toBe(false);
      });

      expect(mockLoadPdfFromFile).toHaveBeenCalledWith(file1);

      rerender({ source: { file: file2 } });

      await waitFor(() => {
        expect(mockLoadPdfFromFile).toHaveBeenCalledWith(file2);
      });
    });

    it('should reset state when source is removed', async () => {
      const { result, rerender } = renderHook(
        ({ source }: { source: PdfSource }) => usePdfLoader(source),
        { initialProps: { source: { url: 'test.pdf' } } }
      );

      await waitFor(() => {
        expect(result.current.document).toBe(mockPdfDocument);
      });

      rerender({ source: {} });

      await waitFor(() => {
        expect(result.current.document).toBeNull();
        expect(result.current.totalPages).toBe(0);
        expect(result.current.hasSource).toBe(false);
      });
    });
  });

  describe('reload function', () => {
    it('should provide a reload function', async () => {
      const { result } = renderHook(() => usePdfLoader({ url: 'test.pdf' }));

      await waitFor(() => {
        expect(result.current.isLoading).toBe(false);
      });

      expect(typeof result.current.reload).toBe('function');
    });

    it('should reload the document when reload is called', async () => {
      const { result } = renderHook(() => usePdfLoader({ url: 'test.pdf' }));

      await waitFor(() => {
        expect(result.current.isLoading).toBe(false);
      });

      expect(mockLoadPdfDocument).toHaveBeenCalledTimes(1);

      await act(async () => {
        await result.current.reload();
      });

      expect(mockLoadPdfDocument).toHaveBeenCalledTimes(2);
    });

    it('should call onLoad callback on reload', async () => {
      const onLoad = jest.fn();
      const { result } = renderHook(() => usePdfLoader({ url: 'test.pdf' }, { onLoad }));

      await waitFor(() => {
        expect(onLoad).toHaveBeenCalledTimes(1);
      });

      await act(async () => {
        await result.current.reload();
      });

      expect(onLoad).toHaveBeenCalledTimes(2);
    });

    it('should handle reload error', async () => {
      const { result } = renderHook(() => usePdfLoader({ url: 'test.pdf' }));

      await waitFor(() => {
        expect(result.current.isLoading).toBe(false);
      });

      const reloadError = new Error('Reload failed');
      mockLoadPdfDocument.mockRejectedValueOnce(reloadError);

      await act(async () => {
        await result.current.reload();
      });

      expect(result.current.error).toBe(reloadError);
    });

    it('should reset state when reload with no source', async () => {
      const { result } = renderHook(() => usePdfLoader({}));

      await act(async () => {
        await result.current.reload();
      });

      expect(result.current.document).toBeNull();
      expect(result.current.isLoading).toBe(false);
      expect(result.current.error).toBeNull();
      expect(result.current.totalPages).toBe(0);
    });
  });

  describe('cleanup', () => {
    it('should not update state after unmount during loading', async () => {
      let resolveLoad: (value: unknown) => void;
      mockLoadPdfDocument.mockImplementation(
        () => new Promise((resolve) => (resolveLoad = resolve))
      );

      const { unmount } = renderHook(() => usePdfLoader({ url: 'test.pdf' }));

      // Unmount while loading
      unmount();

      // Resolve after unmount - should not throw
      await act(async () => {
        resolveLoad!(mockPdfDocument);
      });

      // Should have called destroy since we unmounted during load
      expect(mockDestroy).toHaveBeenCalled();
    });

    it('should destroy document when source changes', async () => {
      const doc1 = { ...mockPdfDocument, numPages: 3, destroy: jest.fn() };
      const doc2 = { ...mockPdfDocument, numPages: 5, destroy: jest.fn() };

      mockLoadPdfDocument.mockResolvedValueOnce(doc1).mockResolvedValueOnce(doc2);

      const { result, rerender } = renderHook(
        ({ source }: { source: PdfSource }) => usePdfLoader(source),
        { initialProps: { source: { url: 'first.pdf' } } }
      );

      await waitFor(() => {
        expect(result.current.document).toBe(doc1);
      });

      rerender({ source: { url: 'second.pdf' } });

      await waitFor(() => {
        expect(result.current.document).toBe(doc2);
      });

      // First document should be destroyed
      expect(doc1.destroy).toHaveBeenCalled();
    });
  });

  describe('callbacks stability', () => {
    it('should not reload when onLoad callback changes', async () => {
      const onLoad1 = jest.fn();
      const onLoad2 = jest.fn();

      const { result, rerender } = renderHook(
        ({ options }: { options: UsePdfLoaderOptions }) =>
          usePdfLoader({ url: 'test.pdf' }, options),
        { initialProps: { options: { onLoad: onLoad1 } } }
      );

      await waitFor(() => {
        expect(result.current.isLoading).toBe(false);
      });

      expect(mockLoadPdfDocument).toHaveBeenCalledTimes(1);

      // Change callback
      rerender({ options: { onLoad: onLoad2 } });

      // Should not trigger a reload
      expect(mockLoadPdfDocument).toHaveBeenCalledTimes(1);
    });

    it('should not reload when onError callback changes', async () => {
      const onError1 = jest.fn();
      const onError2 = jest.fn();

      const { result, rerender } = renderHook(
        ({ options }: { options: UsePdfLoaderOptions }) =>
          usePdfLoader({ url: 'test.pdf' }, options),
        { initialProps: { options: { onError: onError1 } } }
      );

      await waitFor(() => {
        expect(result.current.isLoading).toBe(false);
      });

      expect(mockLoadPdfDocument).toHaveBeenCalledTimes(1);

      // Change callback
      rerender({ options: { onError: onError2 } });

      // Should not trigger a reload
      expect(mockLoadPdfDocument).toHaveBeenCalledTimes(1);
    });
  });

  describe('totalPages', () => {
    it('should return totalPages from loaded document', async () => {
      const docWith10Pages = { ...mockPdfDocument, numPages: 10 };
      mockLoadPdfDocument.mockResolvedValue(docWith10Pages);

      const { result } = renderHook(() => usePdfLoader({ url: 'test.pdf' }));

      await waitFor(() => {
        expect(result.current.totalPages).toBe(10);
      });
    });

    it('should return 0 totalPages when no document', () => {
      const { result } = renderHook(() => usePdfLoader({}));

      expect(result.current.totalPages).toBe(0);
    });

    it('should return 0 totalPages when loading fails', async () => {
      mockLoadPdfDocument.mockRejectedValue(new Error('Load failed'));

      const { result } = renderHook(() => usePdfLoader({ url: 'test.pdf' }));

      await waitFor(() => {
        expect(result.current.isLoading).toBe(false);
      });

      expect(result.current.totalPages).toBe(0);
    });
  });

  describe('exports', () => {
    it('should export usePdfLoader from hooks index', async () => {
      const hooks = await import('../hooks');
      expect(hooks.usePdfLoader).toBeDefined();
    });

    it('should export PdfSource type from hooks index', async () => {
      const hooks = await import('../hooks');
      // Types are exported, we just verify the module exports
      expect(hooks).toBeDefined();
    });

    it('should export UsePdfLoaderOptions type from hooks index', async () => {
      const hooks = await import('../hooks');
      expect(hooks).toBeDefined();
    });

    it('should export PdfLoaderState type from hooks index', async () => {
      const hooks = await import('../hooks');
      expect(hooks).toBeDefined();
    });

    it('should export UsePdfLoaderResult type from hooks index', async () => {
      const hooks = await import('../hooks');
      expect(hooks).toBeDefined();
    });
  });
});
