import { useState, useEffect, useCallback, useRef } from 'react';
import { PDFDocumentProxy, PDFPageProxy } from 'pdfjs-dist';

/**
 * Options for the usePdfRenderer hook
 */
export interface UsePdfRendererOptions {
  /** Scale factor for rendering (1.0 = 100%) */
  scale?: number;
  /** Callback when page is fetched successfully */
  onPageLoad?: (page: PDFPageProxy) => void;
  /** Callback when page fetch fails */
  onPageError?: (error: Error) => void;
  /** Callback when rendering starts */
  onRenderStart?: () => void;
  /** Callback when rendering completes successfully */
  onRenderComplete?: () => void;
  /** Callback when rendering fails */
  onRenderError?: (error: Error) => void;
}

/**
 * State returned by the usePdfRenderer hook
 */
export interface PdfRendererState {
  /** The current PDF page proxy */
  page: PDFPageProxy | null;
  /** Whether the page is currently being fetched */
  isLoadingPage: boolean;
  /** Whether the page is currently being rendered */
  isRendering: boolean;
  /** Error that occurred during page fetch or render */
  error: Error | null;
  /** Current page viewport width */
  width: number;
  /** Current page viewport height */
  height: number;
}

/**
 * Result returned by the usePdfRenderer hook
 */
export interface UsePdfRendererResult extends PdfRendererState {
  /** Render the page to a canvas element */
  renderToCanvas: (canvas: HTMLCanvasElement) => Promise<void>;
  /** Re-fetch the current page */
  reloadPage: () => Promise<void>;
  /** Get viewport dimensions for the current scale */
  getViewport: () => { width: number; height: number } | null;
  /** Cancel any ongoing render task */
  cancelRender: () => void;
}

/**
 * Custom hook for rendering PDF pages to canvas
 *
 * Handles fetching pages from a PDF document and rendering them to canvas elements.
 * Manages rendering state, cancellation, and cleanup automatically.
 *
 * @param document - The PDF document proxy (from usePdfLoader)
 * @param pageNumber - The page number to render (1-based)
 * @param options - Optional settings and callbacks
 * @returns The renderer state and control methods
 *
 * @example
 * ```tsx
 * const { document } = usePdfLoader({ url: 'doc.pdf' });
 * const { page, isRendering, renderToCanvas } = usePdfRenderer(document, 1, { scale: 1.5 });
 *
 * useEffect(() => {
 *   if (canvasRef.current && page) {
 *     renderToCanvas(canvasRef.current);
 *   }
 * }, [page, renderToCanvas]);
 * ```
 */
export function usePdfRenderer(
  document: PDFDocumentProxy | null,
  pageNumber: number,
  options?: UsePdfRendererOptions
): UsePdfRendererResult {
  const {
    scale = 1.0,
    onPageLoad,
    onPageError,
    onRenderStart,
    onRenderComplete,
    onRenderError,
  } = options || {};

  const [state, setState] = useState<PdfRendererState>({
    page: null,
    isLoadingPage: false,
    isRendering: false,
    error: null,
    width: 0,
    height: 0,
  });

  // Ref to track current render task for cancellation
  const renderTaskRef = useRef<ReturnType<PDFPageProxy['render']> | null>(null);

  // Ref to track if component is mounted
  const isMountedRef = useRef(true);

  /**
   * Validate and clamp page number
   */
  const getValidPageNumber = useCallback((): number => {
    if (!document) {
      return 1;
    }
    const totalPages = document.numPages;
    return Math.max(1, Math.min(pageNumber, totalPages));
  }, [document, pageNumber]);

  /**
   * Cancel any ongoing render task
   */
  const cancelRender = useCallback((): void => {
    if (renderTaskRef.current) {
      renderTaskRef.current.cancel();
      renderTaskRef.current = null;
    }
  }, []);

  /**
   * Get viewport dimensions for the current scale
   */
  const getViewport = useCallback((): { width: number; height: number } | null => {
    if (!state.page) {
      return null;
    }
    const viewport = state.page.getViewport({ scale });
    return {
      width: viewport.width,
      height: viewport.height,
    };
  }, [state.page, scale]);

  /**
   * Fetch the page from the document
   */
  const fetchPage = useCallback(async (): Promise<void> => {
    if (!document) {
      setState({
        page: null,
        isLoadingPage: false,
        isRendering: false,
        error: null,
        width: 0,
        height: 0,
      });
      return;
    }

    const validPageNumber = getValidPageNumber();

    setState((prev) => ({ ...prev, isLoadingPage: true, error: null }));

    try {
      const page = await document.getPage(validPageNumber);

      if (!isMountedRef.current) {
        return;
      }

      // Get viewport dimensions
      const viewport = page.getViewport({ scale });

      setState({
        page,
        isLoadingPage: false,
        isRendering: false,
        error: null,
        width: viewport.width,
        height: viewport.height,
      });

      if (onPageLoad) {
        onPageLoad(page);
      }
    } catch (err) {
      if (!isMountedRef.current) {
        return;
      }

      const error = err instanceof Error ? err : new Error('Failed to load page');

      setState({
        page: null,
        isLoadingPage: false,
        isRendering: false,
        error,
        width: 0,
        height: 0,
      });

      if (onPageError) {
        onPageError(error);
      }
    }
  }, [document, getValidPageNumber, scale, onPageLoad, onPageError]);

  /**
   * Render the page to a canvas element
   */
  const renderToCanvas = useCallback(
    async (canvas: HTMLCanvasElement): Promise<void> => {
      if (!state.page) {
        const error = new Error('No page to render');
        if (onRenderError) {
          onRenderError(error);
        }
        throw error;
      }

      // Cancel any existing render task
      cancelRender();

      setState((prev) => ({ ...prev, isRendering: true, error: null }));

      if (onRenderStart) {
        onRenderStart();
      }

      try {
        const viewport = state.page.getViewport({ scale });
        const context = canvas.getContext('2d');

        if (!context) {
          throw new Error('Could not get canvas 2D context');
        }

        // Set canvas dimensions to match viewport
        canvas.width = viewport.width;
        canvas.height = viewport.height;

        // Update dimensions in state
        setState((prev) => ({
          ...prev,
          width: viewport.width,
          height: viewport.height,
        }));

        // Create render context
        const renderContext = {
          canvasContext: context,
          viewport,
        };

        // Start rendering
        renderTaskRef.current = state.page.render(renderContext);
        await renderTaskRef.current.promise;

        if (!isMountedRef.current) {
          return;
        }

        setState((prev) => ({ ...prev, isRendering: false }));

        if (onRenderComplete) {
          onRenderComplete();
        }
      } catch (err) {
        // Ignore cancel errors
        if (err instanceof Error && err.name === 'RenderingCancelledException') {
          return;
        }

        if (!isMountedRef.current) {
          return;
        }

        const error = err instanceof Error ? err : new Error('Failed to render page');

        setState((prev) => ({
          ...prev,
          isRendering: false,
          error,
        }));

        if (onRenderError) {
          onRenderError(error);
        }

        throw error;
      }
    },
    [state.page, scale, cancelRender, onRenderStart, onRenderComplete, onRenderError]
  );

  /**
   * Fetch page when document or page number changes
   */
  useEffect(() => {
    isMountedRef.current = true;

    fetchPage();

    return () => {
      isMountedRef.current = false;
      cancelRender();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [document, pageNumber]);

  /**
   * Update dimensions when scale changes (without re-fetching page)
   * Note: We don't clear the error here as it should persist until next operation
   */
  useEffect(() => {
    if (state.page && !state.isLoadingPage) {
      const viewport = state.page.getViewport({ scale });
      setState((prev) => ({
        ...prev,
        width: viewport.width,
        height: viewport.height,
      }));
    }
  }, [scale, state.page, state.isLoadingPage]);

  /**
   * Cleanup on unmount
   */
  useEffect(() => {
    return () => {
      isMountedRef.current = false;
      cancelRender();
    };
  }, [cancelRender]);

  return {
    ...state,
    renderToCanvas,
    reloadPage: fetchPage,
    getViewport,
    cancelRender,
  };
}

export default usePdfRenderer;
