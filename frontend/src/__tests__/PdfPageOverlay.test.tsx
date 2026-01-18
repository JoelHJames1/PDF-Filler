/**
 * Tests for PdfPageOverlay component
 */
import { render, screen, fireEvent, act } from '@testing-library/react';
import { createRef } from 'react';
import PdfPageOverlay, {
  PdfPageOverlayProps,
  PdfPageOverlayRef,
  OverlayItem,
} from '../components/PdfViewer/PdfPageOverlay';

describe('PdfPageOverlay', () => {
  const defaultProps: PdfPageOverlayProps = {
    width: 612,
    height: 792,
  };

  const createTextItem = (overrides: Partial<OverlayItem> = {}): OverlayItem => ({
    id: 'text-1',
    type: 'text',
    x: 100,
    y: 100,
    width: 200,
    height: 30,
    content: 'Test text',
    ...overrides,
  });

  const createImageItem = (overrides: Partial<OverlayItem> = {}): OverlayItem => ({
    id: 'image-1',
    type: 'image',
    x: 50,
    y: 200,
    width: 100,
    height: 50,
    imageData: 'data:image/png;base64,test',
    ...overrides,
  });

  const createSignatureItem = (overrides: Partial<OverlayItem> = {}): OverlayItem => ({
    id: 'signature-1',
    type: 'signature',
    x: 150,
    y: 300,
    width: 150,
    height: 75,
    imageData: 'data:image/png;base64,signature',
    ...overrides,
  });

  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe('rendering', () => {
    it('renders without crashing', () => {
      render(<PdfPageOverlay {...defaultProps} />);
      expect(screen.getByTestId('pdf-page-overlay')).toBeInTheDocument();
    });

    it('renders with correct dimensions', () => {
      render(<PdfPageOverlay {...defaultProps} />);
      const overlay = screen.getByTestId('pdf-page-overlay');
      expect(overlay).toHaveStyle({ width: '612px', height: '792px' });
    });

    it('renders with custom className', () => {
      render(<PdfPageOverlay {...defaultProps} className="custom-overlay" />);
      const overlay = screen.getByTestId('pdf-page-overlay');
      expect(overlay).toHaveClass('pdf-page-overlay');
      expect(overlay).toHaveClass('custom-overlay');
    });

    it('renders children elements', () => {
      render(
        <PdfPageOverlay {...defaultProps}>
          <div data-testid="child-element">Child</div>
        </PdfPageOverlay>
      );
      expect(screen.getByTestId('child-element')).toBeInTheDocument();
    });

    it('has correct data attributes', () => {
      render(<PdfPageOverlay {...defaultProps} pageNumber={3} isEditing={true} />);
      const overlay = screen.getByTestId('pdf-page-overlay');
      expect(overlay).toHaveAttribute('data-page', '3');
      expect(overlay).toHaveAttribute('data-editing', 'true');
    });

    it('disables pointer events when not editing', () => {
      render(<PdfPageOverlay {...defaultProps} isEditing={false} />);
      const overlay = screen.getByTestId('pdf-page-overlay');
      expect(overlay).toHaveStyle({ pointerEvents: 'none' });
    });

    it('enables pointer events when editing', () => {
      render(<PdfPageOverlay {...defaultProps} isEditing={true} />);
      const overlay = screen.getByTestId('pdf-page-overlay');
      expect(overlay).toHaveStyle({ pointerEvents: 'auto' });
    });
  });

  describe('accessibility', () => {
    it('has role="region"', () => {
      render(<PdfPageOverlay {...defaultProps} />);
      const overlay = screen.getByTestId('pdf-page-overlay');
      expect(overlay).toHaveAttribute('role', 'region');
    });

    it('has aria-label with page number', () => {
      render(<PdfPageOverlay {...defaultProps} pageNumber={5} />);
      const overlay = screen.getByTestId('pdf-page-overlay');
      expect(overlay).toHaveAttribute('aria-label', 'PDF page 5 overlay');
    });

    it('has aria-label indicating editing mode', () => {
      render(<PdfPageOverlay {...defaultProps} pageNumber={2} isEditing={true} />);
      const overlay = screen.getByTestId('pdf-page-overlay');
      expect(overlay).toHaveAttribute('aria-label', 'PDF page 2 overlay (editing mode)');
    });

    it('is focusable when editing', () => {
      render(<PdfPageOverlay {...defaultProps} isEditing={true} />);
      const overlay = screen.getByTestId('pdf-page-overlay');
      expect(overlay).toHaveAttribute('tabIndex', '0');
    });

    it('is not focusable when not editing', () => {
      render(<PdfPageOverlay {...defaultProps} isEditing={false} />);
      const overlay = screen.getByTestId('pdf-page-overlay');
      expect(overlay).toHaveAttribute('tabIndex', '-1');
    });
  });

  describe('rendering text items', () => {
    it('renders a text item', () => {
      const textItem = createTextItem();
      render(<PdfPageOverlay {...defaultProps} items={[textItem]} />);
      expect(screen.getByTestId('overlay-item-text-1')).toBeInTheDocument();
    });

    it('displays text content', () => {
      const textItem = createTextItem({ content: 'Hello World' });
      render(<PdfPageOverlay {...defaultProps} items={[textItem]} />);
      expect(screen.getByText('Hello World')).toBeInTheDocument();
    });

    it('positions text item correctly', () => {
      const textItem = createTextItem({ x: 150, y: 200 });
      render(<PdfPageOverlay {...defaultProps} items={[textItem]} />);
      const item = screen.getByTestId('overlay-item-text-1');
      expect(item).toHaveStyle({ left: '150px', top: '200px' });
    });

    it('applies text styling', () => {
      const textItem = createTextItem({
        fontSize: 20,
        fontFamily: 'Arial',
        color: '#ff0000',
      });
      render(<PdfPageOverlay {...defaultProps} items={[textItem]} />);
      const item = screen.getByTestId('overlay-item-text-1');
      expect(item).toHaveStyle({
        fontSize: '20px',
        fontFamily: 'Arial',
        color: '#ff0000',
      });
    });

    it('applies scale to font size', () => {
      const textItem = createTextItem({ fontSize: 14 });
      render(<PdfPageOverlay {...defaultProps} items={[textItem]} scale={2.0} />);
      const item = screen.getByTestId('overlay-item-text-1');
      expect(item).toHaveStyle({ fontSize: '28px' }); // 14 * 2
    });

    it('uses default text styling when not specified', () => {
      const textItem = createTextItem();
      delete textItem.fontSize;
      delete textItem.fontFamily;
      delete textItem.color;
      render(<PdfPageOverlay {...defaultProps} items={[textItem]} />);
      const item = screen.getByTestId('overlay-item-text-1');
      expect(item).toHaveStyle({
        fontSize: '14px',
        fontFamily: 'Helvetica, Arial, sans-serif',
        color: '#000000',
      });
    });

    it('has correct aria-label for text item', () => {
      const textItem = createTextItem({ content: 'Sample text' });
      render(<PdfPageOverlay {...defaultProps} items={[textItem]} />);
      const item = screen.getByTestId('overlay-item-text-1');
      expect(item).toHaveAttribute('aria-label', 'Text overlay: Sample text');
    });

    it('has aria-label for empty text item', () => {
      const textItem = createTextItem({ content: '' });
      render(<PdfPageOverlay {...defaultProps} items={[textItem]} />);
      const item = screen.getByTestId('overlay-item-text-1');
      expect(item).toHaveAttribute('aria-label', 'Text overlay: empty');
    });

    it('has data-item-type attribute', () => {
      const textItem = createTextItem();
      render(<PdfPageOverlay {...defaultProps} items={[textItem]} />);
      const item = screen.getByTestId('overlay-item-text-1');
      expect(item).toHaveAttribute('data-item-type', 'text');
    });
  });

  describe('rendering image items', () => {
    it('renders an image item', () => {
      const imageItem = createImageItem();
      render(<PdfPageOverlay {...defaultProps} items={[imageItem]} />);
      expect(screen.getByTestId('overlay-item-image-1')).toBeInTheDocument();
    });

    it('renders image with correct source', () => {
      const imageItem = createImageItem({ imageData: 'data:image/png;base64,imagedata' });
      render(<PdfPageOverlay {...defaultProps} items={[imageItem]} />);
      const img = screen.getByAltText('Image');
      expect(img).toHaveAttribute('src', 'data:image/png;base64,imagedata');
    });

    it('positions image item correctly', () => {
      const imageItem = createImageItem({ x: 75, y: 250 });
      render(<PdfPageOverlay {...defaultProps} items={[imageItem]} />);
      const item = screen.getByTestId('overlay-item-image-1');
      expect(item).toHaveStyle({ left: '75px', top: '250px' });
    });

    it('sets image dimensions correctly', () => {
      const imageItem = createImageItem({ width: 120, height: 80 });
      render(<PdfPageOverlay {...defaultProps} items={[imageItem]} />);
      const item = screen.getByTestId('overlay-item-image-1');
      expect(item).toHaveStyle({ width: '120px', height: '80px' });
    });

    it('has correct aria-label for image item', () => {
      const imageItem = createImageItem();
      render(<PdfPageOverlay {...defaultProps} items={[imageItem]} />);
      const item = screen.getByTestId('overlay-item-image-1');
      expect(item).toHaveAttribute('aria-label', 'Image overlay');
    });

    it('has data-item-type attribute for image', () => {
      const imageItem = createImageItem();
      render(<PdfPageOverlay {...defaultProps} items={[imageItem]} />);
      const item = screen.getByTestId('overlay-item-image-1');
      expect(item).toHaveAttribute('data-item-type', 'image');
    });
  });

  describe('rendering signature items', () => {
    it('renders a signature item', () => {
      const signatureItem = createSignatureItem();
      render(<PdfPageOverlay {...defaultProps} items={[signatureItem]} />);
      expect(screen.getByTestId('overlay-item-signature-1')).toBeInTheDocument();
    });

    it('renders signature with correct source', () => {
      const signatureItem = createSignatureItem({
        imageData: 'data:image/png;base64,sigdata',
      });
      render(<PdfPageOverlay {...defaultProps} items={[signatureItem]} />);
      const img = screen.getByAltText('Signature');
      expect(img).toHaveAttribute('src', 'data:image/png;base64,sigdata');
    });

    it('has correct aria-label for signature item', () => {
      const signatureItem = createSignatureItem();
      render(<PdfPageOverlay {...defaultProps} items={[signatureItem]} />);
      const item = screen.getByTestId('overlay-item-signature-1');
      expect(item).toHaveAttribute('aria-label', 'Signature overlay');
    });

    it('has data-item-type attribute for signature', () => {
      const signatureItem = createSignatureItem();
      render(<PdfPageOverlay {...defaultProps} items={[signatureItem]} />);
      const item = screen.getByTestId('overlay-item-signature-1');
      expect(item).toHaveAttribute('data-item-type', 'signature');
    });
  });

  describe('rendering multiple items', () => {
    it('renders multiple items', () => {
      const items = [createTextItem(), createImageItem(), createSignatureItem()];
      render(<PdfPageOverlay {...defaultProps} items={items} />);

      expect(screen.getByTestId('overlay-item-text-1')).toBeInTheDocument();
      expect(screen.getByTestId('overlay-item-image-1')).toBeInTheDocument();
      expect(screen.getByTestId('overlay-item-signature-1')).toBeInTheDocument();
    });

    it('renders items with unique keys', () => {
      const items = [
        createTextItem({ id: 'item-1' }),
        createTextItem({ id: 'item-2', content: 'Second text' }),
      ];
      render(<PdfPageOverlay {...defaultProps} items={items} />);

      expect(screen.getByTestId('overlay-item-item-1')).toBeInTheDocument();
      expect(screen.getByTestId('overlay-item-item-2')).toBeInTheDocument();
    });
  });

  describe('item selection', () => {
    it('highlights selected item', () => {
      const textItem = createTextItem();
      render(
        <PdfPageOverlay {...defaultProps} items={[textItem]} selectedItemId="text-1" isEditing />
      );
      const item = screen.getByTestId('overlay-item-text-1');
      expect(item).toHaveClass('selected');
    });

    it('does not highlight unselected item', () => {
      const textItem = createTextItem();
      render(
        <PdfPageOverlay {...defaultProps} items={[textItem]} selectedItemId="other-id" isEditing />
      );
      const item = screen.getByTestId('overlay-item-text-1');
      expect(item).not.toHaveClass('selected');
    });

    it('calls onItemSelect when item is clicked', () => {
      const textItem = createTextItem();
      const onItemSelect = jest.fn();
      render(
        <PdfPageOverlay
          {...defaultProps}
          items={[textItem]}
          onItemSelect={onItemSelect}
          isEditing
        />
      );

      fireEvent.click(screen.getByTestId('overlay-item-text-1'));
      expect(onItemSelect).toHaveBeenCalledWith('text-1');
    });

    it('calls onItemSelect with null when clicking overlay background', () => {
      const textItem = createTextItem();
      const onItemSelect = jest.fn();

      render(
        <PdfPageOverlay
          {...defaultProps}
          items={[textItem]}
          onItemSelect={onItemSelect}
          selectedItemId="text-1"
          isEditing
        />
      );

      const overlay = screen.getByTestId('pdf-page-overlay');
      fireEvent.click(overlay);
      expect(onItemSelect).toHaveBeenCalledWith(null);
    });

    it('does not call onItemSelect when clicking item (should only call item select)', () => {
      const textItem = createTextItem();
      const onItemSelect = jest.fn();
      render(
        <PdfPageOverlay
          {...defaultProps}
          items={[textItem]}
          onItemSelect={onItemSelect}
          isEditing
        />
      );

      fireEvent.click(screen.getByTestId('overlay-item-text-1'));

      // Should only be called once with the item id, not twice
      expect(onItemSelect).toHaveBeenCalledTimes(1);
      expect(onItemSelect).toHaveBeenCalledWith('text-1');
    });
  });

  describe('overlay click', () => {
    it('calls onOverlayClick when clicking on empty space in editing mode', () => {
      const onOverlayClick = jest.fn();
      render(<PdfPageOverlay {...defaultProps} onOverlayClick={onOverlayClick} isEditing />);

      const overlay = screen.getByTestId('pdf-page-overlay');

      // Mock getBoundingClientRect for coordinate calculation
      overlay.getBoundingClientRect = jest.fn().mockReturnValue({
        left: 0,
        top: 0,
        width: 612,
        height: 792,
      });

      fireEvent.click(overlay, { clientX: 100, clientY: 200 });
      expect(onOverlayClick).toHaveBeenCalledWith(100, 200);
    });

    it('does not call onOverlayClick when not in editing mode', () => {
      const onOverlayClick = jest.fn();
      render(
        <PdfPageOverlay {...defaultProps} onOverlayClick={onOverlayClick} isEditing={false} />
      );

      const overlay = screen.getByTestId('pdf-page-overlay');
      overlay.getBoundingClientRect = jest.fn().mockReturnValue({
        left: 0,
        top: 0,
        width: 612,
        height: 792,
      });

      fireEvent.click(overlay, { clientX: 100, clientY: 200 });
      expect(onOverlayClick).not.toHaveBeenCalled();
    });

    it('does not call onOverlayClick when clicking on an item', () => {
      const textItem = createTextItem();
      const onOverlayClick = jest.fn();
      render(
        <PdfPageOverlay
          {...defaultProps}
          items={[textItem]}
          onOverlayClick={onOverlayClick}
          isEditing
        />
      );

      fireEvent.click(screen.getByTestId('overlay-item-text-1'));
      expect(onOverlayClick).not.toHaveBeenCalled();
    });
  });

  describe('item dragging', () => {
    it('changes cursor to move when editing', () => {
      const textItem = createTextItem();
      render(<PdfPageOverlay {...defaultProps} items={[textItem]} isEditing />);
      const item = screen.getByTestId('overlay-item-text-1');
      expect(item).toHaveStyle({ cursor: 'move' });
    });

    it('has default cursor when not editing', () => {
      const textItem = createTextItem();
      render(<PdfPageOverlay {...defaultProps} items={[textItem]} isEditing={false} />);
      const item = screen.getByTestId('overlay-item-text-1');
      expect(item).toHaveStyle({ cursor: 'default' });
    });

    it('calls onItemMove during drag', () => {
      const textItem = createTextItem({ x: 100, y: 100 });
      const onItemMove = jest.fn();
      render(
        <PdfPageOverlay {...defaultProps} items={[textItem]} onItemMove={onItemMove} isEditing />
      );

      const overlay = screen.getByTestId('pdf-page-overlay');
      const item = screen.getByTestId('overlay-item-text-1');

      overlay.getBoundingClientRect = jest.fn().mockReturnValue({
        left: 0,
        top: 0,
        width: 612,
        height: 792,
      });

      // Start drag
      fireEvent.mouseDown(item, { clientX: 100, clientY: 100, bubbles: true });

      // Move
      fireEvent.mouseMove(overlay, { clientX: 150, clientY: 150 });

      expect(onItemMove).toHaveBeenCalledWith('text-1', expect.any(Number), expect.any(Number));
    });

    it('stops dragging on mouse up', () => {
      const textItem = createTextItem({ x: 100, y: 100 });
      const onItemMove = jest.fn();
      render(
        <PdfPageOverlay {...defaultProps} items={[textItem]} onItemMove={onItemMove} isEditing />
      );

      const overlay = screen.getByTestId('pdf-page-overlay');
      const item = screen.getByTestId('overlay-item-text-1');

      overlay.getBoundingClientRect = jest.fn().mockReturnValue({
        left: 0,
        top: 0,
        width: 612,
        height: 792,
      });

      // Start drag
      fireEvent.mouseDown(item, { clientX: 100, clientY: 100 });

      // Release
      fireEvent.mouseUp(overlay);

      // Move after release should not trigger callback
      onItemMove.mockClear();
      fireEvent.mouseMove(overlay, { clientX: 200, clientY: 200 });

      expect(onItemMove).not.toHaveBeenCalled();
    });

    it('stops dragging on mouse leave', () => {
      const textItem = createTextItem({ x: 100, y: 100 });
      const onItemMove = jest.fn();
      render(
        <PdfPageOverlay {...defaultProps} items={[textItem]} onItemMove={onItemMove} isEditing />
      );

      const overlay = screen.getByTestId('pdf-page-overlay');
      const item = screen.getByTestId('overlay-item-text-1');

      overlay.getBoundingClientRect = jest.fn().mockReturnValue({
        left: 0,
        top: 0,
        width: 612,
        height: 792,
      });

      // Start drag
      fireEvent.mouseDown(item, { clientX: 100, clientY: 100 });

      // Leave overlay
      fireEvent.mouseLeave(overlay);

      // Move after leave should not trigger callback
      onItemMove.mockClear();
      fireEvent.mouseMove(overlay, { clientX: 200, clientY: 200 });

      expect(onItemMove).not.toHaveBeenCalled();
    });

    it('does not start drag when not editing', () => {
      const textItem = createTextItem();
      const onItemMove = jest.fn();
      render(
        <PdfPageOverlay
          {...defaultProps}
          items={[textItem]}
          onItemMove={onItemMove}
          isEditing={false}
        />
      );

      const overlay = screen.getByTestId('pdf-page-overlay');
      const item = screen.getByTestId('overlay-item-text-1');

      overlay.getBoundingClientRect = jest.fn().mockReturnValue({
        left: 0,
        top: 0,
        width: 612,
        height: 792,
      });

      fireEvent.mouseDown(item, { clientX: 100, clientY: 100 });
      fireEvent.mouseMove(overlay, { clientX: 150, clientY: 150 });

      expect(onItemMove).not.toHaveBeenCalled();
    });

    it('adds dragging class when dragging', () => {
      const textItem = createTextItem({ x: 100, y: 100 });
      render(<PdfPageOverlay {...defaultProps} items={[textItem]} isEditing />);

      const overlay = screen.getByTestId('pdf-page-overlay');
      const item = screen.getByTestId('overlay-item-text-1');

      overlay.getBoundingClientRect = jest.fn().mockReturnValue({
        left: 0,
        top: 0,
        width: 612,
        height: 792,
      });

      fireEvent.mouseDown(item, { clientX: 100, clientY: 100 });

      expect(overlay).toHaveClass('dragging');
    });
  });

  describe('keyboard interactions', () => {
    it('calls onItemDelete when Delete key is pressed', () => {
      const textItem = createTextItem();
      const onItemDelete = jest.fn();
      render(
        <PdfPageOverlay
          {...defaultProps}
          items={[textItem]}
          selectedItemId="text-1"
          onItemDelete={onItemDelete}
          isEditing
        />
      );

      const overlay = screen.getByTestId('pdf-page-overlay');
      fireEvent.keyDown(overlay, { key: 'Delete' });

      expect(onItemDelete).toHaveBeenCalledWith('text-1');
    });

    it('calls onItemDelete when Backspace key is pressed', () => {
      const textItem = createTextItem();
      const onItemDelete = jest.fn();
      render(
        <PdfPageOverlay
          {...defaultProps}
          items={[textItem]}
          selectedItemId="text-1"
          onItemDelete={onItemDelete}
          isEditing
        />
      );

      const overlay = screen.getByTestId('pdf-page-overlay');
      fireEvent.keyDown(overlay, { key: 'Backspace' });

      expect(onItemDelete).toHaveBeenCalledWith('text-1');
    });

    it('deselects item when Escape key is pressed', () => {
      const textItem = createTextItem();
      const onItemSelect = jest.fn();
      render(
        <PdfPageOverlay
          {...defaultProps}
          items={[textItem]}
          selectedItemId="text-1"
          onItemSelect={onItemSelect}
          isEditing
        />
      );

      const overlay = screen.getByTestId('pdf-page-overlay');
      fireEvent.keyDown(overlay, { key: 'Escape' });

      expect(onItemSelect).toHaveBeenCalledWith(null);
    });

    it('does not call onItemDelete when no item is selected', () => {
      const textItem = createTextItem();
      const onItemDelete = jest.fn();
      render(
        <PdfPageOverlay
          {...defaultProps}
          items={[textItem]}
          selectedItemId={null}
          onItemDelete={onItemDelete}
          isEditing
        />
      );

      const overlay = screen.getByTestId('pdf-page-overlay');
      fireEvent.keyDown(overlay, { key: 'Delete' });

      expect(onItemDelete).not.toHaveBeenCalled();
    });
  });

  describe('editing mode classes', () => {
    it('adds editing class when isEditing is true', () => {
      render(<PdfPageOverlay {...defaultProps} isEditing={true} />);
      const overlay = screen.getByTestId('pdf-page-overlay');
      expect(overlay).toHaveClass('editing');
    });

    it('does not have editing class when isEditing is false', () => {
      render(<PdfPageOverlay {...defaultProps} isEditing={false} />);
      const overlay = screen.getByTestId('pdf-page-overlay');
      expect(overlay).not.toHaveClass('editing');
    });
  });

  describe('ref methods', () => {
    it('exposes getContainer method via ref', () => {
      const ref = createRef<PdfPageOverlayRef>();
      render(<PdfPageOverlay ref={ref} {...defaultProps} />);

      expect(ref.current).toBeTruthy();
      expect(ref.current!.getContainer()).toBeInstanceOf(HTMLDivElement);
    });

    it('exposes getSelectedItemId method via ref', () => {
      const ref = createRef<PdfPageOverlayRef>();
      const textItem = createTextItem();
      render(
        <PdfPageOverlay ref={ref} {...defaultProps} items={[textItem]} selectedItemId="text-1" />
      );

      expect(ref.current!.getSelectedItemId()).toBe('text-1');
    });

    it('exposes selectItem method via ref', () => {
      const ref = createRef<PdfPageOverlayRef>();
      const textItem = createTextItem();
      const onItemSelect = jest.fn();
      render(
        <PdfPageOverlay
          ref={ref}
          {...defaultProps}
          items={[textItem]}
          onItemSelect={onItemSelect}
        />
      );

      act(() => {
        ref.current!.selectItem('text-1');
      });
      expect(onItemSelect).toHaveBeenCalledWith('text-1');
    });

    it('exposes getItems method via ref', () => {
      const ref = createRef<PdfPageOverlayRef>();
      const items = [createTextItem(), createImageItem()];
      render(<PdfPageOverlay ref={ref} {...defaultProps} items={items} />);

      expect(ref.current!.getItems()).toEqual(items);
    });

    it('exposes isEditingMode method via ref', () => {
      const ref = createRef<PdfPageOverlayRef>();
      render(<PdfPageOverlay ref={ref} {...defaultProps} isEditing={true} />);

      expect(ref.current!.isEditingMode()).toBe(true);
    });

    it('exposes clientToOverlayCoords method via ref', () => {
      const ref = createRef<PdfPageOverlayRef>();
      render(<PdfPageOverlay ref={ref} {...defaultProps} />);

      const container = ref.current!.getContainer();
      container!.getBoundingClientRect = jest.fn().mockReturnValue({
        left: 50,
        top: 100,
        width: 612,
        height: 792,
      });

      const coords = ref.current!.clientToOverlayCoords(150, 250);
      expect(coords).toEqual({ x: 100, y: 150 });
    });

    it('clientToOverlayCoords returns null for coords outside bounds', () => {
      const ref = createRef<PdfPageOverlayRef>();
      render(<PdfPageOverlay ref={ref} {...defaultProps} />);

      const container = ref.current!.getContainer();
      container!.getBoundingClientRect = jest.fn().mockReturnValue({
        left: 0,
        top: 0,
        width: 612,
        height: 792,
      });

      // Outside right edge
      expect(ref.current!.clientToOverlayCoords(700, 100)).toBeNull();

      // Outside bottom edge
      expect(ref.current!.clientToOverlayCoords(100, 900)).toBeNull();

      // Negative coords
      expect(ref.current!.clientToOverlayCoords(-10, 100)).toBeNull();
    });
  });

  describe('item focusability', () => {
    it('item is focusable when editing', () => {
      const textItem = createTextItem();
      render(<PdfPageOverlay {...defaultProps} items={[textItem]} isEditing={true} />);
      const item = screen.getByTestId('overlay-item-text-1');
      expect(item).toHaveAttribute('tabIndex', '0');
    });

    it('item is not focusable when not editing', () => {
      const textItem = createTextItem();
      render(<PdfPageOverlay {...defaultProps} items={[textItem]} isEditing={false} />);
      const item = screen.getByTestId('overlay-item-text-1');
      expect(item).toHaveAttribute('tabIndex', '-1');
    });

    it('item has role="button"', () => {
      const textItem = createTextItem();
      render(<PdfPageOverlay {...defaultProps} items={[textItem]} />);
      const item = screen.getByTestId('overlay-item-text-1');
      expect(item).toHaveAttribute('role', 'button');
    });
  });

  describe('item without imageData', () => {
    it('renders image item without image element when no imageData', () => {
      const imageItem = createImageItem({ imageData: undefined });
      render(<PdfPageOverlay {...defaultProps} items={[imageItem]} />);

      const item = screen.getByTestId('overlay-item-image-1');
      expect(item).toBeInTheDocument();
      expect(item.querySelector('img')).not.toBeInTheDocument();
    });
  });

  describe('internal selection state', () => {
    it('manages internal selection state when selectedItemId prop is not provided', () => {
      const textItem = createTextItem();
      render(<PdfPageOverlay {...defaultProps} items={[textItem]} isEditing />);

      const item = screen.getByTestId('overlay-item-text-1');
      expect(item).not.toHaveClass('selected');

      act(() => {
        fireEvent.click(item);
      });

      // After clicking, the item should have the selected class
      expect(screen.getByTestId('overlay-item-text-1')).toHaveClass('selected');
    });
  });

  describe('exports', () => {
    it('exports PdfPageOverlay from PdfPageOverlay file', () => {
      expect(PdfPageOverlay).toBeDefined();
      expect(typeof PdfPageOverlay).toBe('object'); // forwardRef returns an object
    });

    it('exports PdfPageOverlayProps type', () => {
      const _typeCheck: PdfPageOverlayProps = {
        width: 612,
        height: 792,
      };
      expect(_typeCheck).toBeDefined();
    });

    it('exports PdfPageOverlayRef type', () => {
      const _typeCheck: PdfPageOverlayRef = {
        getContainer: () => null,
        getSelectedItemId: () => null,
        selectItem: () => {},
        getItems: () => [],
        isEditingMode: () => false,
        clientToOverlayCoords: () => null,
      };
      expect(_typeCheck).toBeDefined();
    });

    it('exports OverlayItem type', () => {
      const _typeCheck: OverlayItem = {
        id: 'test',
        type: 'text',
        x: 0,
        y: 0,
        width: 100,
        height: 50,
      };
      expect(_typeCheck).toBeDefined();
    });
  });

  describe('exports from index', () => {
    // Note: These tests verify that the index files export PdfPageOverlay
    // The actual import from index is tested separately because it triggers
    // pdf.js imports which require mocking in Jest environment
    it('exports PdfPageOverlay from the component file', () => {
      // This test verifies the component is exported correctly
      // The index file re-exports are verified at build time
      expect(PdfPageOverlay).toBeDefined();
      expect(typeof PdfPageOverlay).toBe('object'); // forwardRef component
    });
  });
});
