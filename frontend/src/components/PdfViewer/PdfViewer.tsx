import { useEffect, useRef, useState, useCallback, JSX, ChangeEvent, FormEvent } from 'react';
import { PDFDocumentProxy, PDFPageProxy } from 'pdfjs-dist';
import { loadPdfDocument, loadPdfFromFile } from '../../lib/pdfjs';
import './PdfViewer.css';

/**
 * Props for the PdfViewer component
 */
export interface PdfViewerProps {
  /** URL to load PDF from */
  url?: string;
  /** File object to load PDF from */
  file?: File;
  /** ArrayBuffer or Uint8Array of PDF data */
  data?: ArrayBuffer | Uint8Array;
  /** Initial page number to display (1-based) */
  initialPage?: number;
  /** Scale factor for rendering (1.0 = 100%) */
  scale?: number;
  /** Callback when PDF is loaded successfully */
  onDocumentLoad?: (document: PDFDocumentProxy) => void;
  /** Callback when PDF loading fails */
  onDocumentError?: (error: Error) => void;
  /** Callback when page changes */
  onPageChange?: (pageNumber: number, totalPages: number) => void;
  /** Callback when page is rendered */
  onPageRender?: (pageNumber: number) => void;
  /** CSS class name for the container */
  className?: string;
  /** Whether to show page info overlay */
  showPageInfo?: boolean;
  /** Whether to show navigation controls */
  showNavigation?: boolean;
}

/**
 * State for the PDF viewer
 */
interface PdfViewerState {
  document: PDFDocumentProxy | null;
  currentPage: number;
  totalPages: number;
  isLoading: boolean;
  error: Error | null;
  isRendering: boolean;
}

/**
 * PdfViewer component that renders PDF pages to canvas using PDF.js
 *
 * Supports loading PDF from URL, File object, or raw data (ArrayBuffer/Uint8Array)
 */
function PdfViewer({
  url,
  file,
  data,
  initialPage = 1,
  scale = 1.0,
  onDocumentLoad,
  onDocumentError,
  onPageChange,
  onPageRender,
  className,
  showPageInfo = true,
  showNavigation = true,
}: PdfViewerProps): JSX.Element {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const renderTaskRef = useRef<ReturnType<PDFPageProxy['render']> | null>(null);

  const [state, setState] = useState<PdfViewerState>({
    document: null,
    currentPage: initialPage,
    totalPages: 0,
    isLoading: false,
    error: null,
    isRendering: false,
  });

  // State for the go-to-page input
  const [pageInput, setPageInput] = useState<string>('');

  /**
   * Render a specific page to the canvas
   */
  const renderPage = useCallback(
    async (pageNumber: number): Promise<void> => {
      if (!state.document || !canvasRef.current) {
        return;
      }

      // Cancel any existing render task
      if (renderTaskRef.current) {
        renderTaskRef.current.cancel();
        renderTaskRef.current = null;
      }

      setState((prev) => ({ ...prev, isRendering: true }));

      try {
        const page = await state.document.getPage(pageNumber);
        const viewport = page.getViewport({ scale });
        const canvas = canvasRef.current;
        const context = canvas.getContext('2d');

        if (!context) {
          throw new Error('Could not get canvas 2D context');
        }

        // Set canvas dimensions to match the viewport
        canvas.width = viewport.width;
        canvas.height = viewport.height;

        // Render the page
        const renderContext = {
          canvasContext: context,
          viewport,
        };

        renderTaskRef.current = page.render(renderContext);
        await renderTaskRef.current.promise;

        setState((prev) => ({ ...prev, isRendering: false }));

        if (onPageRender) {
          onPageRender(pageNumber);
        }
      } catch (err) {
        // Ignore cancel errors
        if (err instanceof Error && err.name === 'RenderingCancelledException') {
          return;
        }
        setState((prev) => ({
          ...prev,
          isRendering: false,
          error: err instanceof Error ? err : new Error('Failed to render page'),
        }));
      }
    },
    [state.document, scale, onPageRender]
  );

  /**
   * Load PDF document from the provided source
   */
  useEffect(() => {
    let isMounted = true;

    const loadDocument = async (): Promise<void> => {
      // Determine the source
      const hasSource = url || file || data;
      if (!hasSource) {
        setState((prev) => ({
          ...prev,
          document: null,
          totalPages: 0,
          currentPage: 1,
          error: null,
          isLoading: false,
        }));
        return;
      }

      setState((prev) => ({ ...prev, isLoading: true, error: null }));

      try {
        let document: PDFDocumentProxy;

        if (file) {
          document = await loadPdfFromFile(file);
        } else if (url) {
          document = await loadPdfDocument(url);
        } else if (data) {
          document = await loadPdfDocument(data);
        } else {
          throw new Error('No PDF source provided');
        }

        if (!isMounted) {
          document.destroy();
          return;
        }

        const totalPages = document.numPages;
        const startPage = Math.min(Math.max(1, initialPage), totalPages);

        setState((prev) => ({
          ...prev,
          document,
          totalPages,
          currentPage: startPage,
          isLoading: false,
          error: null,
        }));

        if (onDocumentLoad) {
          onDocumentLoad(document);
        }

        if (onPageChange) {
          onPageChange(startPage, totalPages);
        }
      } catch (err) {
        if (!isMounted) {
          return;
        }

        const error = err instanceof Error ? err : new Error('Failed to load PDF');
        setState((prev) => ({
          ...prev,
          document: null,
          totalPages: 0,
          isLoading: false,
          error,
        }));

        if (onDocumentError) {
          onDocumentError(error);
        }
      }
    };

    loadDocument();

    return () => {
      isMounted = false;
      // Cleanup: destroy the document when unmounting or source changes
      if (state.document) {
        state.document.destroy();
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [url, file, data]);

  /**
   * Render the current page when document or page number changes
   */
  useEffect(() => {
    if (state.document && state.currentPage > 0) {
      renderPage(state.currentPage);
    }
  }, [state.document, state.currentPage, scale, renderPage]);

  /**
   * Navigate to a specific page
   */
  const goToPage = useCallback(
    (pageNumber: number): void => {
      if (!state.document) {
        return;
      }

      const newPage = Math.min(Math.max(1, pageNumber), state.totalPages);
      if (newPage !== state.currentPage) {
        setState((prev) => ({ ...prev, currentPage: newPage }));

        if (onPageChange) {
          onPageChange(newPage, state.totalPages);
        }
      }
    },
    [state.document, state.totalPages, state.currentPage, onPageChange]
  );

  /**
   * Navigate to the next page
   */
  const nextPage = useCallback((): void => {
    goToPage(state.currentPage + 1);
  }, [goToPage, state.currentPage]);

  /**
   * Navigate to the previous page
   */
  const previousPage = useCallback((): void => {
    goToPage(state.currentPage - 1);
  }, [goToPage, state.currentPage]);

  /**
   * Navigate to the first page
   */
  const firstPage = useCallback((): void => {
    goToPage(1);
  }, [goToPage]);

  /**
   * Navigate to the last page
   */
  const lastPage = useCallback((): void => {
    goToPage(state.totalPages);
  }, [goToPage, state.totalPages]);

  /**
   * Handle page input change
   */
  const handlePageInputChange = useCallback((e: ChangeEvent<HTMLInputElement>): void => {
    setPageInput(e.target.value);
  }, []);

  /**
   * Handle go-to-page form submission
   */
  const handleGoToPageSubmit = useCallback(
    (e: FormEvent<HTMLFormElement>): void => {
      e.preventDefault();
      const pageNum = parseInt(pageInput, 10);
      if (!isNaN(pageNum) && pageNum >= 1 && pageNum <= state.totalPages) {
        goToPage(pageNum);
        setPageInput('');
      }
    },
    [pageInput, state.totalPages, goToPage]
  );

  /**
   * Check if we can navigate to next page
   */
  const hasNextPage = state.currentPage < state.totalPages;

  /**
   * Check if we can navigate to previous page
   */
  const hasPreviousPage = state.currentPage > 1;

  // Build CSS class name
  const containerClassName = ['pdf-viewer', className].filter(Boolean).join(' ');

  return (
    <div className={containerClassName} data-testid="pdf-viewer">
      {state.isLoading && (
        <div className="pdf-viewer-loading" data-testid="pdf-viewer-loading">
          <span>Loading PDF...</span>
        </div>
      )}

      {state.error && (
        <div className="pdf-viewer-error" role="alert" data-testid="pdf-viewer-error">
          <span>Error: {state.error.message}</span>
        </div>
      )}

      {!state.isLoading && !state.error && !state.document && (url || file || data) && (
        <div className="pdf-viewer-empty" data-testid="pdf-viewer-empty">
          <span>No PDF loaded</span>
        </div>
      )}

      {!state.isLoading && !state.error && !url && !file && !data && (
        <div className="pdf-viewer-no-source" data-testid="pdf-viewer-no-source">
          <span>No PDF source provided</span>
        </div>
      )}

      <div className="pdf-viewer-canvas-container">
        <canvas
          ref={canvasRef}
          className="pdf-viewer-canvas"
          data-testid="pdf-viewer-canvas"
          aria-label={`PDF page ${state.currentPage} of ${state.totalPages}`}
        />
        {state.isRendering && (
          <div className="pdf-viewer-rendering" data-testid="pdf-viewer-rendering">
            <span>Rendering...</span>
          </div>
        )}
      </div>

      {showPageInfo && state.document && (
        <div className="pdf-viewer-page-info" data-testid="pdf-viewer-page-info">
          <span>
            Page {state.currentPage} of {state.totalPages}
          </span>
        </div>
      )}

      {/* Visible navigation controls */}
      {showNavigation && state.document && (
        <div className="pdf-viewer-toolbar" data-testid="pdf-viewer-toolbar">
          <div className="pdf-viewer-toolbar-nav">
            <button
              type="button"
              onClick={firstPage}
              disabled={!hasPreviousPage}
              className="pdf-viewer-nav-btn"
              data-testid="pdf-viewer-first-btn"
              aria-label="First page"
              title="First page"
            >
              &#171;
            </button>
            <button
              type="button"
              onClick={previousPage}
              disabled={!hasPreviousPage}
              className="pdf-viewer-nav-btn"
              data-testid="pdf-viewer-prev-btn"
              aria-label="Previous page"
              title="Previous page"
            >
              &#8249;
            </button>
            <span
              className="pdf-viewer-toolbar-page-info"
              data-testid="pdf-viewer-toolbar-page-info"
            >
              {state.currentPage} / {state.totalPages}
            </span>
            <button
              type="button"
              onClick={nextPage}
              disabled={!hasNextPage}
              className="pdf-viewer-nav-btn"
              data-testid="pdf-viewer-next-btn"
              aria-label="Next page"
              title="Next page"
            >
              &#8250;
            </button>
            <button
              type="button"
              onClick={lastPage}
              disabled={!hasNextPage}
              className="pdf-viewer-nav-btn"
              data-testid="pdf-viewer-last-btn"
              aria-label="Last page"
              title="Last page"
            >
              &#187;
            </button>
          </div>

          <form
            className="pdf-viewer-goto-form"
            onSubmit={handleGoToPageSubmit}
            data-testid="pdf-viewer-goto-form"
          >
            <label htmlFor="pdf-viewer-goto-input" className="pdf-viewer-goto-label">
              Go to:
            </label>
            <input
              id="pdf-viewer-goto-input"
              type="number"
              min={1}
              max={state.totalPages}
              value={pageInput}
              onChange={handlePageInputChange}
              placeholder="Page"
              className="pdf-viewer-goto-input"
              data-testid="pdf-viewer-goto-input"
              aria-label="Go to page number"
            />
            <button
              type="submit"
              className="pdf-viewer-goto-btn"
              data-testid="pdf-viewer-goto-btn"
              disabled={
                !pageInput ||
                isNaN(parseInt(pageInput, 10)) ||
                parseInt(pageInput, 10) < 1 ||
                parseInt(pageInput, 10) > state.totalPages
              }
            >
              Go
            </button>
          </form>
        </div>
      )}

      {/* Hidden navigation controls exposed via data attributes for external access */}
      <div
        className="pdf-viewer-navigation"
        data-testid="pdf-viewer-navigation"
        data-current-page={state.currentPage}
        data-total-pages={state.totalPages}
        data-has-next={hasNextPage}
        data-has-previous={hasPreviousPage}
        style={{ display: 'none' }}
      >
        <button
          onClick={previousPage}
          disabled={!hasPreviousPage}
          data-testid="pdf-viewer-prev-button"
          aria-label="Previous page"
        >
          Previous
        </button>
        <button
          onClick={nextPage}
          disabled={!hasNextPage}
          data-testid="pdf-viewer-next-button"
          aria-label="Next page"
        >
          Next
        </button>
      </div>
    </div>
  );
}

// Export navigation methods type for external use
export interface PdfViewerRef {
  goToPage: (pageNumber: number) => void;
  nextPage: () => void;
  previousPage: () => void;
  getCurrentPage: () => number;
  getTotalPages: () => number;
}

export default PdfViewer;
