import {
  useRef,
  useState,
  useCallback,
  forwardRef,
  useImperativeHandle,
  JSX,
  MouseEvent,
  ReactNode,
} from 'react';

/**
 * Represents an overlay item that can be placed on a PDF page
 */
export interface OverlayItem {
  /** Unique identifier for the overlay item */
  id: string;
  /** Type of overlay item */
  type: 'text' | 'image' | 'signature';
  /** X position from left edge in pixels (scaled to current view) */
  x: number;
  /** Y position from top edge in pixels (scaled to current view) */
  y: number;
  /** Width of the overlay item in pixels */
  width: number;
  /** Height of the overlay item in pixels */
  height: number;
  /** Content for text overlays */
  content?: string;
  /** Image data URL for image/signature overlays */
  imageData?: string;
  /** Font size for text overlays */
  fontSize?: number;
  /** Font family for text overlays */
  fontFamily?: string;
  /** Color for text overlays */
  color?: string;
}

/**
 * Props for the PdfPageOverlay component
 */
export interface PdfPageOverlayProps {
  /** Width of the overlay container in pixels */
  width: number;
  /** Height of the overlay container in pixels */
  height: number;
  /** Current scale factor (1.0 = 100%) */
  scale?: number;
  /** Array of overlay items to render */
  items?: OverlayItem[];
  /** Currently selected item ID */
  selectedItemId?: string | null;
  /** Whether editing mode is active */
  isEditing?: boolean;
  /** Callback when an item is selected */
  onItemSelect?: (itemId: string | null) => void;
  /** Callback when an item position changes */
  onItemMove?: (itemId: string, x: number, y: number) => void;
  /** Callback when an item is resized */
  onItemResize?: (itemId: string, width: number, height: number) => void;
  /** Callback when an item content changes */
  onItemContentChange?: (itemId: string, content: string) => void;
  /** Callback when clicking on empty space (for adding new items) */
  onOverlayClick?: (x: number, y: number) => void;
  /** Callback when an item is deleted */
  onItemDelete?: (itemId: string) => void;
  /** CSS class name for the overlay */
  className?: string;
  /** Child elements to render inside the overlay */
  children?: ReactNode;
  /** Page number for accessibility (1-based) */
  pageNumber?: number;
}

/**
 * Ref interface for PdfPageOverlay
 */
export interface PdfPageOverlayRef {
  /** Get the overlay container element */
  getContainer: () => HTMLDivElement | null;
  /** Get the currently selected item ID */
  getSelectedItemId: () => string | null;
  /** Select an item by ID */
  selectItem: (itemId: string | null) => void;
  /** Get all items */
  getItems: () => OverlayItem[];
  /** Check if editing mode is active */
  isEditingMode: () => boolean;
  /** Convert client coordinates to overlay coordinates */
  clientToOverlayCoords: (clientX: number, clientY: number) => { x: number; y: number } | null;
}

/**
 * Dragging state for overlay items
 */
interface DragState {
  itemId: string;
  startX: number;
  startY: number;
  offsetX: number;
  offsetY: number;
}

/**
 * Default styles for overlay items
 */
const DEFAULT_FONT_SIZE = 14;
const DEFAULT_FONT_FAMILY = 'Helvetica, Arial, sans-serif';
const DEFAULT_COLOR = '#000000';

/**
 * PdfPageOverlay component that provides an overlay layer for editing on PDF pages
 *
 * This component creates a transparent layer positioned over the PDF canvas
 * that allows users to add and manipulate text, images, and signatures.
 */
const PdfPageOverlay = forwardRef<PdfPageOverlayRef, PdfPageOverlayProps>(function PdfPageOverlay(
  {
    width,
    height,
    scale = 1.0,
    items = [],
    selectedItemId,
    isEditing = false,
    onItemSelect,
    onItemMove,
    onItemResize,
    onItemContentChange,
    onOverlayClick,
    onItemDelete,
    className,
    children,
    pageNumber = 1,
  }: PdfPageOverlayProps,
  ref
): JSX.Element {
  const containerRef = useRef<HTMLDivElement>(null);
  const [dragState, setDragState] = useState<DragState | null>(null);
  const [internalSelectedId, setInternalSelectedId] = useState<string | null>(null);

  // Use prop if provided, otherwise use internal state (controlled vs uncontrolled)
  const isControlled = selectedItemId !== undefined;
  const effectiveSelectedId = isControlled ? selectedItemId : internalSelectedId;

  /**
   * Convert client coordinates to overlay coordinates
   */
  const clientToOverlayCoords = useCallback(
    (clientX: number, clientY: number): { x: number; y: number } | null => {
      if (!containerRef.current) {
        return null;
      }

      const rect = containerRef.current.getBoundingClientRect();
      const x = clientX - rect.left;
      const y = clientY - rect.top;

      // Return null if outside bounds
      if (x < 0 || x > width || y < 0 || y > height) {
        return null;
      }

      return { x, y };
    },
    [width, height]
  );

  /**
   * Handle click on the overlay background
   */
  const handleOverlayClick = useCallback(
    (e: MouseEvent<HTMLDivElement>) => {
      // Only handle clicks directly on the overlay container
      if (e.target !== containerRef.current) {
        return;
      }

      const coords = clientToOverlayCoords(e.clientX, e.clientY);
      if (!coords) {
        return;
      }

      // Deselect any selected item
      setInternalSelectedId(null);
      if (onItemSelect) {
        onItemSelect(null);
      }

      // Notify about overlay click
      if (isEditing && onOverlayClick) {
        onOverlayClick(coords.x, coords.y);
      }
    },
    [isEditing, onOverlayClick, onItemSelect, clientToOverlayCoords]
  );

  /**
   * Handle item click (selection)
   */
  const handleItemClick = useCallback(
    (e: MouseEvent<HTMLDivElement>, itemId: string) => {
      e.stopPropagation();

      setInternalSelectedId(itemId);
      if (onItemSelect) {
        onItemSelect(itemId);
      }
    },
    [onItemSelect]
  );

  /**
   * Handle mouse down on an item (start dragging)
   */
  const handleItemMouseDown = useCallback(
    (e: MouseEvent<HTMLDivElement>, item: OverlayItem) => {
      if (!isEditing) {
        return;
      }

      e.preventDefault();
      e.stopPropagation();

      const coords = clientToOverlayCoords(e.clientX, e.clientY);
      if (!coords) {
        return;
      }

      setDragState({
        itemId: item.id,
        startX: item.x,
        startY: item.y,
        offsetX: coords.x - item.x,
        offsetY: coords.y - item.y,
      });

      // Select the item
      setInternalSelectedId(item.id);
      if (onItemSelect) {
        onItemSelect(item.id);
      }
    },
    [isEditing, clientToOverlayCoords, onItemSelect]
  );

  /**
   * Handle mouse move (dragging)
   */
  const handleMouseMove = useCallback(
    (e: MouseEvent<HTMLDivElement>) => {
      if (!dragState) {
        return;
      }

      const coords = clientToOverlayCoords(e.clientX, e.clientY);
      if (!coords) {
        return;
      }

      const newX = Math.max(0, Math.min(width - 10, coords.x - dragState.offsetX));
      const newY = Math.max(0, Math.min(height - 10, coords.y - dragState.offsetY));

      if (onItemMove) {
        onItemMove(dragState.itemId, newX, newY);
      }
    },
    [dragState, clientToOverlayCoords, width, height, onItemMove]
  );

  /**
   * Handle mouse up (stop dragging)
   */
  const handleMouseUp = useCallback(() => {
    setDragState(null);
  }, []);

  /**
   * Handle mouse leave (stop dragging if outside)
   */
  const handleMouseLeave = useCallback(() => {
    setDragState(null);
  }, []);

  /**
   * Handle key down for selected item
   */
  const handleKeyDown = useCallback(
    (e: React.KeyboardEvent<HTMLDivElement>) => {
      if (!effectiveSelectedId) {
        return;
      }

      if (e.key === 'Delete' || e.key === 'Backspace') {
        e.preventDefault();
        if (onItemDelete) {
          onItemDelete(effectiveSelectedId);
        }
      }

      if (e.key === 'Escape') {
        e.preventDefault();
        setInternalSelectedId(null);
        if (onItemSelect) {
          onItemSelect(null);
        }
      }
    },
    [effectiveSelectedId, onItemDelete, onItemSelect]
  );

  /**
   * Render a text overlay item
   */
  const renderTextItem = (item: OverlayItem): JSX.Element => {
    const isSelected = effectiveSelectedId === item.id;
    const fontSize = item.fontSize || DEFAULT_FONT_SIZE;
    const fontFamily = item.fontFamily || DEFAULT_FONT_FAMILY;
    const color = item.color || DEFAULT_COLOR;

    return (
      <div
        key={item.id}
        className={`pdf-overlay-item pdf-overlay-text ${isSelected ? 'selected' : ''}`}
        style={{
          position: 'absolute',
          left: item.x,
          top: item.y,
          width: item.width > 0 ? item.width : 'auto',
          height: item.height > 0 ? item.height : 'auto',
          minWidth: 20,
          minHeight: fontSize * 1.2,
          fontSize: fontSize * scale,
          fontFamily,
          color,
          cursor: isEditing ? 'move' : 'default',
          outline: isSelected ? '2px solid #4a90d9' : 'none',
          userSelect: isEditing ? 'none' : 'auto',
        }}
        data-testid={`overlay-item-${item.id}`}
        data-item-id={item.id}
        data-item-type="text"
        onClick={(e) => handleItemClick(e, item.id)}
        onMouseDown={(e) => handleItemMouseDown(e, item)}
        role="button"
        tabIndex={isEditing ? 0 : -1}
        aria-label={`Text overlay: ${item.content || 'empty'}`}
      >
        {item.content || ''}
      </div>
    );
  };

  /**
   * Render an image or signature overlay item
   */
  const renderImageItem = (item: OverlayItem): JSX.Element => {
    const isSelected = effectiveSelectedId === item.id;

    return (
      <div
        key={item.id}
        className={`pdf-overlay-item pdf-overlay-${item.type} ${isSelected ? 'selected' : ''}`}
        style={{
          position: 'absolute',
          left: item.x,
          top: item.y,
          width: item.width,
          height: item.height,
          cursor: isEditing ? 'move' : 'default',
          outline: isSelected ? '2px solid #4a90d9' : 'none',
        }}
        data-testid={`overlay-item-${item.id}`}
        data-item-id={item.id}
        data-item-type={item.type}
        onClick={(e) => handleItemClick(e, item.id)}
        onMouseDown={(e) => handleItemMouseDown(e, item)}
        role="button"
        tabIndex={isEditing ? 0 : -1}
        aria-label={`${item.type === 'signature' ? 'Signature' : 'Image'} overlay`}
      >
        {item.imageData && (
          <img
            src={item.imageData}
            alt={item.type === 'signature' ? 'Signature' : 'Image'}
            style={{
              width: '100%',
              height: '100%',
              objectFit: 'contain',
              pointerEvents: 'none',
            }}
            draggable={false}
          />
        )}
      </div>
    );
  };

  /**
   * Render an overlay item based on its type
   */
  const renderItem = (item: OverlayItem): JSX.Element => {
    switch (item.type) {
      case 'text':
        return renderTextItem(item);
      case 'image':
      case 'signature':
        return renderImageItem(item);
      default:
        return renderTextItem(item);
    }
  };

  /**
   * Expose methods via ref
   */
  useImperativeHandle(
    ref,
    () => ({
      getContainer: () => containerRef.current,
      getSelectedItemId: () => effectiveSelectedId,
      selectItem: (itemId: string | null) => {
        setInternalSelectedId(itemId);
        if (onItemSelect) {
          onItemSelect(itemId);
        }
      },
      getItems: () => items,
      isEditingMode: () => isEditing,
      clientToOverlayCoords,
    }),
    [effectiveSelectedId, items, isEditing, clientToOverlayCoords, onItemSelect]
  );

  // Build CSS class name
  const containerClassName = [
    'pdf-page-overlay',
    isEditing ? 'editing' : '',
    dragState ? 'dragging' : '',
    className,
  ]
    .filter(Boolean)
    .join(' ');

  return (
    <div
      ref={containerRef}
      className={containerClassName}
      style={{
        position: 'absolute',
        top: 0,
        left: 0,
        width,
        height,
        pointerEvents: isEditing ? 'auto' : 'none',
      }}
      data-testid="pdf-page-overlay"
      data-page={pageNumber}
      data-editing={isEditing}
      onClick={handleOverlayClick}
      onMouseMove={handleMouseMove}
      onMouseUp={handleMouseUp}
      onMouseLeave={handleMouseLeave}
      onKeyDown={handleKeyDown}
      role="region"
      aria-label={`PDF page ${pageNumber} overlay${isEditing ? ' (editing mode)' : ''}`}
      tabIndex={isEditing ? 0 : -1}
    >
      {items.map(renderItem)}
      {children}
    </div>
  );
});

export default PdfPageOverlay;
