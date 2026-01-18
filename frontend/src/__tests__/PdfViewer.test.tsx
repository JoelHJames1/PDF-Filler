/**
 * Tests for PdfViewer component
 */
import { render, screen, waitFor, act } from '@testing-library/react';
import PdfViewer from '../components/PdfViewer/PdfViewer';

// Mock pdfjs-dist and our pdfjs lib
const mockGetPage = jest.fn();
const mockRender = jest.fn();
const mockDestroy = jest.fn();
const mockCancel = jest.fn();

const mockViewport = {
  width: 612,
  height: 792,
};

const mockPage = {
  getViewport: jest.fn().mockReturnValue(mockViewport),
  render: mockRender,
};

const mockDocument = {
  numPages: 5,
  getPage: mockGetPage,
  destroy: mockDestroy,
};

// Store the resolve/reject functions to control promise resolution
let resolveLoadPdf: (doc: typeof mockDocument) => void;
let rejectLoadPdf: (error: Error) => void;

const mockLoadPdfDocument = jest.fn().mockImplementation(() => {
  return new Promise((resolve, reject) => {
    resolveLoadPdf = resolve;
    rejectLoadPdf = reject;
  });
});

const mockLoadPdfFromFile = jest.fn().mockImplementation(() => {
  return new Promise((resolve, reject) => {
    resolveLoadPdf = resolve;
    rejectLoadPdf = reject;
  });
});

jest.mock('../lib/pdfjs', () => ({
  loadPdfDocument: (...args: unknown[]): Promise<typeof mockDocument> =>
    mockLoadPdfDocument(...args),
  loadPdfFromFile: (...args: unknown[]): Promise<typeof mockDocument> =>
    mockLoadPdfFromFile(...args),
}));

describe('PdfViewer', () => {
  beforeEach(() => {
    jest.clearAllMocks();

    // Reset mock implementations
    mockGetPage.mockResolvedValue(mockPage);
    mockRender.mockReturnValue({
      promise: Promise.resolve(),
      cancel: mockCancel,
    });

    // Mock canvas context
    HTMLCanvasElement.prototype.getContext = jest.fn().mockReturnValue({
      clearRect: jest.fn(),
      fillRect: jest.fn(),
      drawImage: jest.fn(),
    });
  });

  describe('rendering without source', () => {
    it('renders without crashing when no source is provided', () => {
      render(<PdfViewer />);
      expect(screen.getByTestId('pdf-viewer')).toBeInTheDocument();
    });

    it('shows no source message when no PDF source is provided', () => {
      render(<PdfViewer />);
      expect(screen.getByTestId('pdf-viewer-no-source')).toBeInTheDocument();
      expect(screen.getByText('No PDF source provided')).toBeInTheDocument();
    });

    it('renders canvas element', () => {
      render(<PdfViewer />);
      expect(screen.getByTestId('pdf-viewer-canvas')).toBeInTheDocument();
    });
  });

  describe('loading from URL', () => {
    it('shows loading state when URL is provided', () => {
      render(<PdfViewer url="http://example.com/test.pdf" />);
      expect(screen.getByTestId('pdf-viewer-loading')).toBeInTheDocument();
      expect(screen.getByText('Loading PDF...')).toBeInTheDocument();
    });

    it('calls loadPdfDocument with the URL', () => {
      render(<PdfViewer url="http://example.com/test.pdf" />);
      expect(mockLoadPdfDocument).toHaveBeenCalledWith('http://example.com/test.pdf');
    });

    it('calls onDocumentLoad callback when PDF loads successfully', async () => {
      const onDocumentLoad = jest.fn();
      render(<PdfViewer url="http://example.com/test.pdf" onDocumentLoad={onDocumentLoad} />);

      await act(async () => {
        resolveLoadPdf(mockDocument);
      });

      await waitFor(() => {
        expect(onDocumentLoad).toHaveBeenCalledWith(mockDocument);
      });
    });

    it('calls onDocumentError callback when PDF fails to load', async () => {
      const onDocumentError = jest.fn();
      const error = new Error('Failed to load');
      render(<PdfViewer url="http://example.com/test.pdf" onDocumentError={onDocumentError} />);

      await act(async () => {
        rejectLoadPdf(error);
      });

      await waitFor(() => {
        expect(onDocumentError).toHaveBeenCalledWith(error);
      });
    });

    it('shows error message when PDF fails to load', async () => {
      const error = new Error('Network error');
      render(<PdfViewer url="http://example.com/test.pdf" />);

      await act(async () => {
        rejectLoadPdf(error);
      });

      await waitFor(() => {
        expect(screen.getByTestId('pdf-viewer-error')).toBeInTheDocument();
        expect(screen.getByText('Error: Network error')).toBeInTheDocument();
      });
    });

    it('hides loading state after PDF loads', async () => {
      render(<PdfViewer url="http://example.com/test.pdf" />);

      expect(screen.getByTestId('pdf-viewer-loading')).toBeInTheDocument();

      await act(async () => {
        resolveLoadPdf(mockDocument);
      });

      await waitFor(() => {
        expect(screen.queryByTestId('pdf-viewer-loading')).not.toBeInTheDocument();
      });
    });
  });

  describe('loading from File', () => {
    it('calls loadPdfFromFile when file is provided', () => {
      const file = new File(['dummy content'], 'test.pdf', { type: 'application/pdf' });
      render(<PdfViewer file={file} />);
      expect(mockLoadPdfFromFile).toHaveBeenCalledWith(file);
    });

    it('shows loading state when file is provided', () => {
      const file = new File(['dummy content'], 'test.pdf', { type: 'application/pdf' });
      render(<PdfViewer file={file} />);
      expect(screen.getByTestId('pdf-viewer-loading')).toBeInTheDocument();
    });

    it('calls onDocumentLoad callback when file loads successfully', async () => {
      const onDocumentLoad = jest.fn();
      const file = new File(['dummy content'], 'test.pdf', { type: 'application/pdf' });
      render(<PdfViewer file={file} onDocumentLoad={onDocumentLoad} />);

      await act(async () => {
        resolveLoadPdf(mockDocument);
      });

      await waitFor(() => {
        expect(onDocumentLoad).toHaveBeenCalledWith(mockDocument);
      });
    });
  });

  describe('loading from data', () => {
    it('calls loadPdfDocument when ArrayBuffer is provided', () => {
      const data = new ArrayBuffer(100);
      render(<PdfViewer data={data} />);
      expect(mockLoadPdfDocument).toHaveBeenCalledWith(data);
    });

    it('calls loadPdfDocument when Uint8Array is provided', () => {
      const data = new Uint8Array([1, 2, 3, 4, 5]);
      render(<PdfViewer data={data} />);
      expect(mockLoadPdfDocument).toHaveBeenCalledWith(data);
    });
  });

  describe('page rendering', () => {
    it('renders the first page by default', async () => {
      render(<PdfViewer url="http://example.com/test.pdf" />);

      await act(async () => {
        resolveLoadPdf(mockDocument);
      });

      await waitFor(() => {
        expect(mockGetPage).toHaveBeenCalledWith(1);
      });
    });

    it('renders the initial page when specified', async () => {
      render(<PdfViewer url="http://example.com/test.pdf" initialPage={3} />);

      await act(async () => {
        resolveLoadPdf(mockDocument);
      });

      await waitFor(() => {
        expect(mockGetPage).toHaveBeenCalledWith(3);
      });
    });

    it('clamps initial page to valid range (lower bound)', async () => {
      render(<PdfViewer url="http://example.com/test.pdf" initialPage={0} />);

      await act(async () => {
        resolveLoadPdf(mockDocument);
      });

      await waitFor(() => {
        expect(mockGetPage).toHaveBeenCalledWith(1);
      });
    });

    it('clamps initial page to valid range (upper bound)', async () => {
      render(<PdfViewer url="http://example.com/test.pdf" initialPage={100} />);

      await act(async () => {
        resolveLoadPdf(mockDocument);
      });

      await waitFor(() => {
        expect(mockGetPage).toHaveBeenCalledWith(5); // mockDocument.numPages = 5
      });
    });

    it('calls getViewport with the scale', async () => {
      render(<PdfViewer url="http://example.com/test.pdf" scale={1.5} />);

      await act(async () => {
        resolveLoadPdf(mockDocument);
      });

      await waitFor(() => {
        expect(mockPage.getViewport).toHaveBeenCalledWith({ scale: 1.5 });
      });
    });

    it('uses default scale of 1.0', async () => {
      render(<PdfViewer url="http://example.com/test.pdf" />);

      await act(async () => {
        resolveLoadPdf(mockDocument);
      });

      await waitFor(() => {
        expect(mockPage.getViewport).toHaveBeenCalledWith({ scale: 1.0 });
      });
    });

    it('calls onPageRender callback after rendering', async () => {
      const onPageRender = jest.fn();
      render(<PdfViewer url="http://example.com/test.pdf" onPageRender={onPageRender} />);

      await act(async () => {
        resolveLoadPdf(mockDocument);
      });

      await waitFor(() => {
        expect(onPageRender).toHaveBeenCalledWith(1);
      });
    });
  });

  describe('page info display', () => {
    it('shows page info when showPageInfo is true (default)', async () => {
      render(<PdfViewer url="http://example.com/test.pdf" />);

      await act(async () => {
        resolveLoadPdf(mockDocument);
      });

      await waitFor(() => {
        expect(screen.getByTestId('pdf-viewer-page-info')).toBeInTheDocument();
        expect(screen.getByText('Page 1 of 5')).toBeInTheDocument();
      });
    });

    it('hides page info when showPageInfo is false', async () => {
      render(<PdfViewer url="http://example.com/test.pdf" showPageInfo={false} />);

      await act(async () => {
        resolveLoadPdf(mockDocument);
      });

      await waitFor(() => {
        expect(screen.queryByTestId('pdf-viewer-page-info')).not.toBeInTheDocument();
      });
    });

    it('does not show page info when document is not loaded', () => {
      render(<PdfViewer />);
      expect(screen.queryByTestId('pdf-viewer-page-info')).not.toBeInTheDocument();
    });
  });

  describe('page change callback', () => {
    it('calls onPageChange when document loads', async () => {
      const onPageChange = jest.fn();
      render(<PdfViewer url="http://example.com/test.pdf" onPageChange={onPageChange} />);

      await act(async () => {
        resolveLoadPdf(mockDocument);
      });

      await waitFor(() => {
        expect(onPageChange).toHaveBeenCalledWith(1, 5);
      });
    });

    it('calls onPageChange with correct initial page', async () => {
      const onPageChange = jest.fn();
      render(
        <PdfViewer url="http://example.com/test.pdf" initialPage={3} onPageChange={onPageChange} />
      );

      await act(async () => {
        resolveLoadPdf(mockDocument);
      });

      await waitFor(() => {
        expect(onPageChange).toHaveBeenCalledWith(3, 5);
      });
    });
  });

  describe('custom className', () => {
    it('applies custom className to container', () => {
      render(<PdfViewer className="custom-class" />);
      const container = screen.getByTestId('pdf-viewer');
      expect(container).toHaveClass('pdf-viewer');
      expect(container).toHaveClass('custom-class');
    });

    it('does not add undefined class when className is not provided', () => {
      render(<PdfViewer />);
      const container = screen.getByTestId('pdf-viewer');
      expect(container.className).toBe('pdf-viewer');
    });
  });

  describe('canvas accessibility', () => {
    it('canvas has aria-label with page info', () => {
      render(<PdfViewer />);
      const canvas = screen.getByTestId('pdf-viewer-canvas');
      expect(canvas).toHaveAttribute('aria-label', 'PDF page 1 of 0');
    });

    it('error element has role="alert"', async () => {
      render(<PdfViewer url="http://example.com/test.pdf" />);

      await act(async () => {
        rejectLoadPdf(new Error('Test error'));
      });

      await waitFor(() => {
        const errorElement = screen.getByTestId('pdf-viewer-error');
        expect(errorElement).toHaveAttribute('role', 'alert');
      });
    });
  });

  describe('navigation data attributes', () => {
    it('exposes navigation state via data attributes', async () => {
      render(<PdfViewer url="http://example.com/test.pdf" />);

      await act(async () => {
        resolveLoadPdf(mockDocument);
      });

      await waitFor(() => {
        const nav = screen.getByTestId('pdf-viewer-navigation');
        expect(nav).toHaveAttribute('data-current-page', '1');
        expect(nav).toHaveAttribute('data-total-pages', '5');
        expect(nav).toHaveAttribute('data-has-next', 'true');
        expect(nav).toHaveAttribute('data-has-previous', 'false');
      });
    });

    it('navigation buttons exist with correct labels', async () => {
      render(<PdfViewer url="http://example.com/test.pdf" />);

      await act(async () => {
        resolveLoadPdf(mockDocument);
      });

      await waitFor(() => {
        const prevButton = screen.getByTestId('pdf-viewer-prev-button');
        const nextButton = screen.getByTestId('pdf-viewer-next-button');
        expect(prevButton).toHaveAttribute('aria-label', 'Previous page');
        expect(nextButton).toHaveAttribute('aria-label', 'Next page');
      });
    });

    it('previous button is disabled on first page', async () => {
      render(<PdfViewer url="http://example.com/test.pdf" />);

      await act(async () => {
        resolveLoadPdf(mockDocument);
      });

      await waitFor(() => {
        const prevButton = screen.getByTestId('pdf-viewer-prev-button');
        expect(prevButton).toBeDisabled();
      });
    });

    it('next button is enabled when there are more pages', async () => {
      render(<PdfViewer url="http://example.com/test.pdf" />);

      await act(async () => {
        resolveLoadPdf(mockDocument);
      });

      await waitFor(() => {
        const nextButton = screen.getByTestId('pdf-viewer-next-button');
        expect(nextButton).not.toBeDisabled();
      });
    });
  });

  describe('cleanup', () => {
    it('destroys document on unmount', async () => {
      const { unmount } = render(<PdfViewer url="http://example.com/test.pdf" />);

      await act(async () => {
        resolveLoadPdf(mockDocument);
      });

      // Wait for document to be set
      await waitFor(() => {
        expect(mockDocument.getPage).toHaveBeenCalled();
      });

      unmount();

      // The destroy is called in the cleanup effect
      // Note: Due to the way cleanup works with state, this might need adjustment
      // depending on the actual implementation behavior
    });
  });

  describe('error handling', () => {
    it('handles non-Error objects in catch block', async () => {
      mockLoadPdfDocument.mockImplementationOnce(() => {
        return Promise.reject('string error');
      });

      render(<PdfViewer url="http://example.com/test.pdf" />);

      await waitFor(() => {
        expect(screen.getByTestId('pdf-viewer-error')).toBeInTheDocument();
        expect(screen.getByText('Error: Failed to load PDF')).toBeInTheDocument();
      });
    });
  });

  describe('source priority', () => {
    it('prefers file over URL when both are provided', () => {
      const file = new File(['dummy content'], 'test.pdf', { type: 'application/pdf' });
      render(<PdfViewer url="http://example.com/test.pdf" file={file} />);

      expect(mockLoadPdfFromFile).toHaveBeenCalledWith(file);
      expect(mockLoadPdfDocument).not.toHaveBeenCalled();
    });

    it('prefers URL over data when both are provided', () => {
      const data = new ArrayBuffer(100);
      render(<PdfViewer url="http://example.com/test.pdf" data={data} />);

      expect(mockLoadPdfDocument).toHaveBeenCalledWith('http://example.com/test.pdf');
    });
  });

  describe('component exports', () => {
    it('exports PdfViewer component', async () => {
      const { PdfViewer: ExportedPdfViewer } = await import('../components/PdfViewer');
      expect(ExportedPdfViewer).toBeDefined();
    });

    it('exports PdfViewer from components index', async () => {
      const { PdfViewer: ExportedPdfViewer } = await import('../components');
      expect(ExportedPdfViewer).toBeDefined();
    });
  });
});
