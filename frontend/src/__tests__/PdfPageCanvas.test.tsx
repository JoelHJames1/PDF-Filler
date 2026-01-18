/**
 * Tests for PdfPageCanvas component
 */
import { render, screen, waitFor, act } from '@testing-library/react';
import { createRef } from 'react';
import PdfPageCanvas, {
  PdfPageCanvasProps,
  PdfPageCanvasRef,
} from '../components/PdfViewer/PdfPageCanvas';

// Mock PDF page rendering
const mockRender = jest.fn();
const mockCancel = jest.fn();

const mockViewport = {
  width: 612,
  height: 792,
};

interface MockPage {
  getViewport: jest.Mock;
  render: jest.Mock;
}

const createMockPage = (viewport = mockViewport): MockPage => ({
  getViewport: jest.fn().mockReturnValue(viewport),
  render: mockRender,
});

describe('PdfPageCanvas', () => {
  beforeEach(() => {
    jest.clearAllMocks();

    // Reset mock implementation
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

  describe('rendering without page', () => {
    it('renders without crashing when no page is provided', () => {
      render(<PdfPageCanvas page={null} />);
      expect(screen.getByTestId('pdf-page-canvas-container')).toBeInTheDocument();
    });

    it('renders canvas element when no page is provided', () => {
      render(<PdfPageCanvas page={null} />);
      expect(screen.getByTestId('pdf-page-canvas')).toBeInTheDocument();
    });

    it('does not show rendering indicator when no page is provided', () => {
      render(<PdfPageCanvas page={null} />);
      expect(screen.queryByTestId('pdf-page-canvas-rendering')).not.toBeInTheDocument();
    });

    it('does not show error when no page is provided', () => {
      render(<PdfPageCanvas page={null} />);
      expect(screen.queryByTestId('pdf-page-canvas-error')).not.toBeInTheDocument();
    });
  });

  describe('rendering with page', () => {
    it('renders the page to canvas when page is provided', async () => {
      const mockPage = createMockPage();

      render(<PdfPageCanvas page={mockPage as unknown as PdfPageCanvasProps['page']} />);

      await waitFor(() => {
        expect(mockPage.getViewport).toHaveBeenCalledWith({ scale: 1.0 });
        expect(mockRender).toHaveBeenCalled();
      });
    });

    it('uses the provided scale when rendering', async () => {
      const mockPage = createMockPage();

      render(
        <PdfPageCanvas page={mockPage as unknown as PdfPageCanvasProps['page']} scale={2.0} />
      );

      await waitFor(() => {
        expect(mockPage.getViewport).toHaveBeenCalledWith({ scale: 2.0 });
      });
    });

    it('sets canvas dimensions based on viewport', async () => {
      const mockPage = createMockPage();

      render(<PdfPageCanvas page={mockPage as unknown as PdfPageCanvasProps['page']} />);

      await waitFor(() => {
        const canvas = screen.getByTestId('pdf-page-canvas') as HTMLCanvasElement;
        expect(canvas.width).toBe(612);
        expect(canvas.height).toBe(792);
      });
    });

    it('calls onRenderStart when rendering begins', async () => {
      const mockPage = createMockPage();
      const onRenderStart = jest.fn();

      render(
        <PdfPageCanvas
          page={mockPage as unknown as PdfPageCanvasProps['page']}
          onRenderStart={onRenderStart}
        />
      );

      await waitFor(() => {
        expect(onRenderStart).toHaveBeenCalled();
      });
    });

    it('calls onRenderComplete when rendering completes', async () => {
      const mockPage = createMockPage();
      const onRenderComplete = jest.fn();

      render(
        <PdfPageCanvas
          page={mockPage as unknown as PdfPageCanvasProps['page']}
          onRenderComplete={onRenderComplete}
        />
      );

      await waitFor(() => {
        expect(onRenderComplete).toHaveBeenCalled();
      });
    });
  });

  describe('scale changes', () => {
    it('re-renders when scale changes', async () => {
      const mockPage = createMockPage();

      const { rerender } = render(
        <PdfPageCanvas page={mockPage as unknown as PdfPageCanvasProps['page']} scale={1.0} />
      );

      await waitFor(() => {
        expect(mockPage.getViewport).toHaveBeenCalledWith({ scale: 1.0 });
      });

      mockPage.getViewport.mockClear();
      mockRender.mockClear();

      rerender(
        <PdfPageCanvas page={mockPage as unknown as PdfPageCanvasProps['page']} scale={1.5} />
      );

      await waitFor(() => {
        expect(mockPage.getViewport).toHaveBeenCalledWith({ scale: 1.5 });
      });
    });

    it('updates canvas dimensions when scale changes', async () => {
      const customViewport = { width: 612, height: 792 };
      const mockPage = {
        getViewport: jest.fn().mockImplementation(({ scale }) => ({
          width: customViewport.width * scale,
          height: customViewport.height * scale,
        })),
        render: mockRender,
      };

      const { rerender } = render(
        <PdfPageCanvas page={mockPage as unknown as PdfPageCanvasProps['page']} scale={1.0} />
      );

      await waitFor(() => {
        const canvas = screen.getByTestId('pdf-page-canvas') as HTMLCanvasElement;
        expect(canvas.width).toBe(612);
        expect(canvas.height).toBe(792);
      });

      rerender(
        <PdfPageCanvas page={mockPage as unknown as PdfPageCanvasProps['page']} scale={2.0} />
      );

      await waitFor(() => {
        const canvas = screen.getByTestId('pdf-page-canvas') as HTMLCanvasElement;
        expect(canvas.width).toBe(1224);
        expect(canvas.height).toBe(1584);
      });
    });
  });

  describe('error handling', () => {
    it('displays error when rendering fails', async () => {
      const mockPage = createMockPage();
      mockRender.mockReturnValue({
        promise: Promise.reject(new Error('Render failed')),
        cancel: mockCancel,
      });

      render(<PdfPageCanvas page={mockPage as unknown as PdfPageCanvasProps['page']} />);

      await waitFor(() => {
        expect(screen.getByTestId('pdf-page-canvas-error')).toBeInTheDocument();
        expect(screen.getByText('Error: Render failed')).toBeInTheDocument();
      });
    });

    it('calls onRenderError when rendering fails', async () => {
      const mockPage = createMockPage();
      const error = new Error('Render failed');
      mockRender.mockReturnValue({
        promise: Promise.reject(error),
        cancel: mockCancel,
      });
      const onRenderError = jest.fn();

      render(
        <PdfPageCanvas
          page={mockPage as unknown as PdfPageCanvasProps['page']}
          onRenderError={onRenderError}
        />
      );

      await waitFor(() => {
        expect(onRenderError).toHaveBeenCalledWith(expect.any(Error));
        expect(onRenderError.mock.calls[0][0].message).toBe('Render failed');
      });
    });

    it('handles non-Error objects thrown during rendering', async () => {
      const mockPage = createMockPage();
      mockRender.mockReturnValue({
        promise: Promise.reject('String error'),
        cancel: mockCancel,
      });

      render(<PdfPageCanvas page={mockPage as unknown as PdfPageCanvasProps['page']} />);

      await waitFor(() => {
        expect(screen.getByTestId('pdf-page-canvas-error')).toBeInTheDocument();
        expect(screen.getByText('Error: Failed to render page')).toBeInTheDocument();
      });
    });

    it('does not show error for cancelled renders', async () => {
      const mockPage = createMockPage();
      const cancelError = new Error('Cancelled');
      cancelError.name = 'RenderingCancelledException';
      mockRender.mockReturnValue({
        promise: Promise.reject(cancelError),
        cancel: mockCancel,
      });

      render(<PdfPageCanvas page={mockPage as unknown as PdfPageCanvasProps['page']} />);

      // Wait a bit to ensure no error appears
      await new Promise((resolve) => setTimeout(resolve, 50));

      expect(screen.queryByTestId('pdf-page-canvas-error')).not.toBeInTheDocument();
    });

    it('error element has alert role for accessibility', async () => {
      const mockPage = createMockPage();
      mockRender.mockReturnValue({
        promise: Promise.reject(new Error('Render failed')),
        cancel: mockCancel,
      });

      render(<PdfPageCanvas page={mockPage as unknown as PdfPageCanvasProps['page']} />);

      await waitFor(() => {
        const errorElement = screen.getByTestId('pdf-page-canvas-error');
        expect(errorElement).toHaveAttribute('role', 'alert');
      });
    });
  });

  describe('rendering state', () => {
    it('shows rendering indicator while rendering', async () => {
      const mockPage = createMockPage();
      let resolveRender: () => void;
      mockRender.mockReturnValue({
        promise: new Promise<void>((resolve) => {
          resolveRender = resolve;
        }),
        cancel: mockCancel,
      });

      render(<PdfPageCanvas page={mockPage as unknown as PdfPageCanvasProps['page']} />);

      await waitFor(() => {
        expect(screen.getByTestId('pdf-page-canvas-rendering')).toBeInTheDocument();
        expect(screen.getByText('Rendering...')).toBeInTheDocument();
      });

      // Complete rendering
      await act(async () => {
        resolveRender!();
      });

      await waitFor(() => {
        expect(screen.queryByTestId('pdf-page-canvas-rendering')).not.toBeInTheDocument();
      });
    });
  });

  describe('canvas context', () => {
    it('throws error when canvas context is not available', async () => {
      const mockPage = createMockPage();
      HTMLCanvasElement.prototype.getContext = jest.fn().mockReturnValue(null);
      const onRenderError = jest.fn();

      render(
        <PdfPageCanvas
          page={mockPage as unknown as PdfPageCanvasProps['page']}
          onRenderError={onRenderError}
        />
      );

      await waitFor(() => {
        expect(onRenderError).toHaveBeenCalledWith(expect.any(Error));
        expect(onRenderError.mock.calls[0][0].message).toBe('Could not get canvas 2D context');
      });
    });
  });

  describe('accessibility', () => {
    it('has aria-label with page information', () => {
      render(<PdfPageCanvas page={null} pageNumber={3} totalPages={10} />);
      const canvas = screen.getByTestId('pdf-page-canvas');
      expect(canvas).toHaveAttribute('aria-label', 'PDF page 3 of 10');
    });

    it('uses default page numbers when not provided', () => {
      render(<PdfPageCanvas page={null} />);
      const canvas = screen.getByTestId('pdf-page-canvas');
      expect(canvas).toHaveAttribute('aria-label', 'PDF page 1 of 1');
    });
  });

  describe('custom className', () => {
    it('applies custom className to canvas', () => {
      render(<PdfPageCanvas page={null} className="custom-canvas" />);
      const canvas = screen.getByTestId('pdf-page-canvas');
      expect(canvas).toHaveClass('pdf-page-canvas');
      expect(canvas).toHaveClass('custom-canvas');
    });
  });

  describe('cleanup', () => {
    it('cancels render task on unmount', async () => {
      const mockPage = createMockPage();
      let resolveRender: () => void;
      mockRender.mockReturnValue({
        promise: new Promise<void>((resolve) => {
          resolveRender = resolve;
        }),
        cancel: mockCancel,
      });

      const { unmount } = render(
        <PdfPageCanvas page={mockPage as unknown as PdfPageCanvasProps['page']} />
      );

      await waitFor(() => {
        expect(mockRender).toHaveBeenCalled();
      });

      unmount();

      expect(mockCancel).toHaveBeenCalled();

      // Resolve to avoid unhandled promise
      resolveRender!();
    });

    it('cancels render task when page changes', async () => {
      const mockPage1 = createMockPage();
      const mockPage2 = createMockPage({ width: 800, height: 600 });

      let resolveRender: () => void;
      mockRender.mockReturnValue({
        promise: new Promise<void>((resolve) => {
          resolveRender = resolve;
        }),
        cancel: mockCancel,
      });

      const { rerender } = render(
        <PdfPageCanvas page={mockPage1 as unknown as PdfPageCanvasProps['page']} />
      );

      await waitFor(() => {
        expect(mockRender).toHaveBeenCalled();
      });

      // Change to a different page
      rerender(<PdfPageCanvas page={mockPage2 as unknown as PdfPageCanvasProps['page']} />);

      expect(mockCancel).toHaveBeenCalled();

      // Resolve to avoid unhandled promise
      resolveRender!();
    });
  });

  describe('ref methods', () => {
    it('exposes getCanvas method via ref', async () => {
      const ref = createRef<PdfPageCanvasRef>();
      const mockPage = createMockPage();

      render(<PdfPageCanvas ref={ref} page={mockPage as unknown as PdfPageCanvasProps['page']} />);

      await waitFor(() => {
        expect(ref.current).toBeTruthy();
        expect(ref.current!.getCanvas()).toBeInstanceOf(HTMLCanvasElement);
      });
    });

    it('exposes isRendering method via ref', async () => {
      const ref = createRef<PdfPageCanvasRef>();
      const mockPage = createMockPage();
      let resolveRender: () => void;
      mockRender.mockReturnValue({
        promise: new Promise<void>((resolve) => {
          resolveRender = resolve;
        }),
        cancel: mockCancel,
      });

      render(<PdfPageCanvas ref={ref} page={mockPage as unknown as PdfPageCanvasProps['page']} />);

      await waitFor(() => {
        expect(ref.current!.isRendering()).toBe(true);
      });

      await act(async () => {
        resolveRender!();
      });

      await waitFor(() => {
        expect(ref.current!.isRendering()).toBe(false);
      });
    });

    it('exposes getError method via ref', async () => {
      const ref = createRef<PdfPageCanvasRef>();
      const mockPage = createMockPage();
      mockRender.mockReturnValue({
        promise: Promise.reject(new Error('Test error')),
        cancel: mockCancel,
      });

      render(<PdfPageCanvas ref={ref} page={mockPage as unknown as PdfPageCanvasProps['page']} />);

      await waitFor(() => {
        expect(ref.current!.getError()).toBeInstanceOf(Error);
        expect(ref.current!.getError()!.message).toBe('Test error');
      });
    });

    it('exposes getDimensions method via ref', async () => {
      const ref = createRef<PdfPageCanvasRef>();
      const mockPage = createMockPage();

      render(<PdfPageCanvas ref={ref} page={mockPage as unknown as PdfPageCanvasProps['page']} />);

      await waitFor(() => {
        const dimensions = ref.current!.getDimensions();
        expect(dimensions.width).toBe(612);
        expect(dimensions.height).toBe(792);
      });
    });

    it('exposes rerender method via ref', async () => {
      const ref = createRef<PdfPageCanvasRef>();
      const mockPage = createMockPage();
      const onRenderComplete = jest.fn();

      render(
        <PdfPageCanvas
          ref={ref}
          page={mockPage as unknown as PdfPageCanvasProps['page']}
          onRenderComplete={onRenderComplete}
        />
      );

      await waitFor(() => {
        expect(onRenderComplete).toHaveBeenCalledTimes(1);
      });

      await act(async () => {
        await ref.current!.rerender();
      });

      expect(onRenderComplete).toHaveBeenCalledTimes(2);
    });
  });

  describe('page changes', () => {
    it('renders new page when page prop changes', async () => {
      const mockPage1 = createMockPage();
      const mockPage2 = createMockPage({ width: 800, height: 600 });

      const { rerender } = render(
        <PdfPageCanvas page={mockPage1 as unknown as PdfPageCanvasProps['page']} />
      );

      await waitFor(() => {
        expect(mockPage1.getViewport).toHaveBeenCalled();
      });

      rerender(<PdfPageCanvas page={mockPage2 as unknown as PdfPageCanvasProps['page']} />);

      await waitFor(() => {
        expect(mockPage2.getViewport).toHaveBeenCalled();
      });
    });
  });

  describe('exports', () => {
    it('exports PdfPageCanvas from PdfPageCanvas file', () => {
      // Direct import test - the component is imported at the top of the file
      expect(PdfPageCanvas).toBeDefined();
      expect(typeof PdfPageCanvas).toBe('object'); // forwardRef returns an object
    });

    it('exports PdfPageCanvasProps type', () => {
      // Type check - this will fail at compile time if the type is not exported
      const _typeCheck: PdfPageCanvasProps = {
        page: null,
      };
      expect(_typeCheck).toBeDefined();
    });

    it('exports PdfPageCanvasRef type', () => {
      // Type check - this will fail at compile time if the type is not exported
      const _typeCheck: PdfPageCanvasRef = {
        getCanvas: () => null,
        isRendering: () => false,
        getError: () => null,
        getDimensions: () => ({ width: 0, height: 0 }),
        rerender: async () => {},
      };
      expect(_typeCheck).toBeDefined();
    });
  });
});
