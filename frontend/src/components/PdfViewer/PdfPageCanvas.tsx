import {
  useEffect,
  useRef,
  useState,
  useCallback,
  forwardRef,
  useImperativeHandle,
  JSX,
} from 'react';
import { PDFPageProxy } from 'pdfjs-dist';

/**
 * Props for the PdfPageCanvas component
 */
export interface PdfPageCanvasProps {
  /** PDF page proxy object to render */
  page: PDFPageProxy | null;
  /** Scale factor for rendering (1.0 = 100%) */
  scale?: number;
  /** Callback when page rendering starts */
  onRenderStart?: () => void;
  /** Callback when page is rendered successfully */
  onRenderComplete?: () => void;
  /** Callback when page rendering fails */
  onRenderError?: (error: Error) => void;
  /** CSS class name for the canvas */
  className?: string;
  /** Page number for accessibility label (1-based) */
  pageNumber?: number;
  /** Total pages for accessibility label */
  totalPages?: number;
}

/**
 * State for the PDF page canvas
 */
interface PdfPageCanvasState {
  isRendering: boolean;
  error: Error | null;
  width: number;
  height: number;
}

/**
 * Ref interface for PdfPageCanvas
 */
export interface PdfPageCanvasRef {
  /** Get the canvas element */
  getCanvas: () => HTMLCanvasElement | null;
  /** Get current rendering state */
  isRendering: () => boolean;
  /** Get current error state */
  getError: () => Error | null;
  /** Get canvas dimensions */
  getDimensions: () => { width: number; height: number };
  /** Force re-render of the page */
  rerender: () => Promise<void>;
}

/**
 * PdfPageCanvas component that renders a single PDF page to a canvas element
 *
 * This is a lower-level component that handles the actual canvas rendering.
 * It can be used independently or as part of the PdfViewer component.
 */
const PdfPageCanvas = forwardRef<PdfPageCanvasRef, PdfPageCanvasProps>(function PdfPageCanvas(
  {
    page,
    scale = 1.0,
    onRenderStart,
    onRenderComplete,
    onRenderError,
    className,
    pageNumber = 1,
    totalPages = 1,
  }: PdfPageCanvasProps,
  ref
): JSX.Element {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const renderTaskRef = useRef<ReturnType<PDFPageProxy['render']> | null>(null);

  const [state, setState] = useState<PdfPageCanvasState>({
    isRendering: false,
    error: null,
    width: 0,
    height: 0,
  });

  /**
   * Render the page to the canvas
   */
  const renderPage = useCallback(async (): Promise<void> => {
    if (!page || !canvasRef.current) {
      return;
    }

    // Cancel any existing render task
    if (renderTaskRef.current) {
      renderTaskRef.current.cancel();
      renderTaskRef.current = null;
    }

    setState((prev) => ({ ...prev, isRendering: true, error: null }));

    if (onRenderStart) {
      onRenderStart();
    }

    try {
      const viewport = page.getViewport({ scale });
      const canvas = canvasRef.current;
      const context = canvas.getContext('2d');

      if (!context) {
        throw new Error('Could not get canvas 2D context');
      }

      // Set canvas dimensions to match the viewport
      canvas.width = viewport.width;
      canvas.height = viewport.height;

      // Update state with dimensions
      setState((prev) => ({
        ...prev,
        width: viewport.width,
        height: viewport.height,
      }));

      // Render the page
      const renderContext = {
        canvasContext: context,
        viewport,
      };

      renderTaskRef.current = page.render(renderContext);
      await renderTaskRef.current.promise;

      setState((prev) => ({ ...prev, isRendering: false }));

      if (onRenderComplete) {
        onRenderComplete();
      }
    } catch (err) {
      // Ignore cancel errors
      if (err instanceof Error && err.name === 'RenderingCancelledException') {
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
    }
  }, [page, scale, onRenderStart, onRenderComplete, onRenderError]);

  /**
   * Render when page or scale changes
   */
  useEffect(() => {
    if (page) {
      renderPage();
    }

    return () => {
      // Cancel any pending render task on unmount or when dependencies change
      if (renderTaskRef.current) {
        renderTaskRef.current.cancel();
        renderTaskRef.current = null;
      }
    };
  }, [page, scale, renderPage]);

  /**
   * Expose methods via ref
   */
  useImperativeHandle(
    ref,
    () => ({
      getCanvas: () => canvasRef.current,
      isRendering: () => state.isRendering,
      getError: () => state.error,
      getDimensions: () => ({ width: state.width, height: state.height }),
      rerender: renderPage,
    }),
    [state.isRendering, state.error, state.width, state.height, renderPage]
  );

  // Build CSS class name
  const canvasClassName = ['pdf-page-canvas', className].filter(Boolean).join(' ');

  return (
    <div className="pdf-page-canvas-container" data-testid="pdf-page-canvas-container">
      <canvas
        ref={canvasRef}
        className={canvasClassName}
        data-testid="pdf-page-canvas"
        aria-label={`PDF page ${pageNumber} of ${totalPages}`}
      />
      {state.isRendering && (
        <div className="pdf-page-canvas-rendering" data-testid="pdf-page-canvas-rendering">
          <span>Rendering...</span>
        </div>
      )}
      {state.error && (
        <div className="pdf-page-canvas-error" role="alert" data-testid="pdf-page-canvas-error">
          <span>Error: {state.error.message}</span>
        </div>
      )}
    </div>
  );
});

export default PdfPageCanvas;
