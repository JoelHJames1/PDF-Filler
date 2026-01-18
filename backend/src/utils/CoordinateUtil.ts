/**
 * Utility for converting coordinates between DOM (browser) and PDF coordinate systems.
 *
 * DOM coordinate system:
 * - Origin (0,0) is at the top-left corner
 * - Y increases downward
 * - Coordinates are typically in pixels
 *
 * PDF coordinate system:
 * - Origin (0,0) is at the bottom-left corner
 * - Y increases upward
 * - Coordinates are in points (1/72 inch)
 */

export interface DomCoordinates {
  x: number;
  y: number;
  width?: number;
  height?: number;
}

export interface PdfCoordinates {
  x: number;
  y: number;
  width?: number;
  height?: number;
}

export interface CoordinateConversionOptions {
  pageHeight: number;
  scale?: number;
}

export class CoordinateUtil {
  /**
   * Converts DOM coordinates to PDF coordinates.
   *
   * @param domCoords - The DOM coordinates (top-left origin)
   * @param pageHeight - The height of the PDF page in points
   * @param scale - The scale factor applied to the DOM rendering (default: 1.0)
   * @returns PDF coordinates (bottom-left origin)
   *
   * @example
   * // DOM coordinates: x=100, y=200, height=50 on a page of height 842 at scale 1.5
   * const pdfCoords = CoordinateUtil.domToPdf(
   *   { x: 100, y: 200, width: 200, height: 50 },
   *   842,
   *   1.5
   * );
   * // Result: { x: 66.67, y: 592, width: 133.33, height: 33.33 }
   */
  static domToPdf(
    domCoords: DomCoordinates,
    pageHeight: number,
    scale: number = 1.0,
  ): PdfCoordinates {
    // Validate inputs
    if (typeof domCoords.x !== 'number' || !isFinite(domCoords.x)) {
      throw new Error('Invalid x coordinate: must be a finite number');
    }
    if (typeof domCoords.y !== 'number' || !isFinite(domCoords.y)) {
      throw new Error('Invalid y coordinate: must be a finite number');
    }
    if (typeof pageHeight !== 'number' || !isFinite(pageHeight) || pageHeight <= 0) {
      throw new Error('Invalid pageHeight: must be a positive finite number');
    }
    if (typeof scale !== 'number' || !isFinite(scale) || scale <= 0) {
      throw new Error('Invalid scale: must be a positive finite number');
    }

    // Convert coordinates from DOM (scaled pixels) to PDF points
    const x = domCoords.x / scale;
    const y = domCoords.y / scale;

    // Convert y coordinate from top-left origin to bottom-left origin
    // If height is provided, position is at the bottom of the element
    const height = domCoords.height !== undefined ? domCoords.height / scale : 0;
    const pdfY = pageHeight - y - height;

    const result: PdfCoordinates = {
      x: Math.round(x * 100) / 100, // Round to 2 decimal places
      y: Math.round(pdfY * 100) / 100,
    };

    // Convert width and height if provided
    if (domCoords.width !== undefined) {
      if (typeof domCoords.width !== 'number' || !isFinite(domCoords.width) || domCoords.width < 0) {
        throw new Error('Invalid width: must be a non-negative finite number');
      }
      result.width = Math.round((domCoords.width / scale) * 100) / 100;
    }

    if (domCoords.height !== undefined) {
      if (
        typeof domCoords.height !== 'number' ||
        !isFinite(domCoords.height) ||
        domCoords.height < 0
      ) {
        throw new Error('Invalid height: must be a non-negative finite number');
      }
      result.height = Math.round((domCoords.height / scale) * 100) / 100;
    }

    return result;
  }

  /**
   * Converts PDF coordinates to DOM coordinates.
   *
   * @param pdfCoords - The PDF coordinates (bottom-left origin)
   * @param pageHeight - The height of the PDF page in points
   * @param scale - The scale factor applied to the DOM rendering (default: 1.0)
   * @returns DOM coordinates (top-left origin)
   *
   * @example
   * // PDF coordinates: x=100, y=600, height=50 on a page of height 842 at scale 1.5
   * const domCoords = CoordinateUtil.pdfToDom(
   *   { x: 100, y: 600, width: 200, height: 50 },
   *   842,
   *   1.5
   * );
   * // Result: { x: 150, y: 288, width: 300, height: 75 }
   */
  static pdfToDom(
    pdfCoords: PdfCoordinates,
    pageHeight: number,
    scale: number = 1.0,
  ): DomCoordinates {
    // Validate inputs
    if (typeof pdfCoords.x !== 'number' || !isFinite(pdfCoords.x)) {
      throw new Error('Invalid x coordinate: must be a finite number');
    }
    if (typeof pdfCoords.y !== 'number' || !isFinite(pdfCoords.y)) {
      throw new Error('Invalid y coordinate: must be a finite number');
    }
    if (typeof pageHeight !== 'number' || !isFinite(pageHeight) || pageHeight <= 0) {
      throw new Error('Invalid pageHeight: must be a positive finite number');
    }
    if (typeof scale !== 'number' || !isFinite(scale) || scale <= 0) {
      throw new Error('Invalid scale: must be a positive finite number');
    }

    // Convert y coordinate from bottom-left origin to top-left origin
    const height = pdfCoords.height !== undefined ? pdfCoords.height : 0;
    const domY = pageHeight - pdfCoords.y - height;

    // Convert coordinates from PDF points to DOM (scaled pixels)
    const result: DomCoordinates = {
      x: Math.round(pdfCoords.x * scale * 100) / 100,
      y: Math.round(domY * scale * 100) / 100,
    };

    // Convert width and height if provided
    if (pdfCoords.width !== undefined) {
      if (typeof pdfCoords.width !== 'number' || !isFinite(pdfCoords.width) || pdfCoords.width < 0) {
        throw new Error('Invalid width: must be a non-negative finite number');
      }
      result.width = Math.round(pdfCoords.width * scale * 100) / 100;
    }

    if (pdfCoords.height !== undefined) {
      if (
        typeof pdfCoords.height !== 'number' ||
        !isFinite(pdfCoords.height) ||
        pdfCoords.height < 0
      ) {
        throw new Error('Invalid height: must be a non-negative finite number');
      }
      result.height = Math.round(pdfCoords.height * scale * 100) / 100;
    }

    return result;
  }

  /**
   * Validates if coordinates are within page bounds.
   *
   * @param coords - The coordinates to validate (PDF or DOM)
   * @param pageWidth - The width of the page
   * @param pageHeight - The height of the page
   * @returns true if coordinates are within bounds, false otherwise
   */
  static isWithinBounds(
    coords: { x: number; y: number; width?: number; height?: number },
    pageWidth: number,
    pageHeight: number,
  ): boolean {
    if (
      typeof pageWidth !== 'number' ||
      !isFinite(pageWidth) ||
      pageWidth <= 0 ||
      typeof pageHeight !== 'number' ||
      !isFinite(pageHeight) ||
      pageHeight <= 0
    ) {
      throw new Error('Invalid page dimensions: must be positive finite numbers');
    }

    const width = coords.width ?? 0;
    const height = coords.height ?? 0;

    return (
      coords.x >= 0 &&
      coords.y >= 0 &&
      coords.x + width <= pageWidth &&
      coords.y + height <= pageHeight
    );
  }

  /**
   * Clamps coordinates to be within page bounds.
   *
   * @param coords - The coordinates to clamp
   * @param pageWidth - The width of the page
   * @param pageHeight - The height of the page
   * @returns Clamped coordinates
   */
  static clampToBounds(
    coords: { x: number; y: number; width?: number; height?: number },
    pageWidth: number,
    pageHeight: number,
  ): { x: number; y: number; width?: number; height?: number } {
    if (
      typeof pageWidth !== 'number' ||
      !isFinite(pageWidth) ||
      pageWidth <= 0 ||
      typeof pageHeight !== 'number' ||
      !isFinite(pageHeight) ||
      pageHeight <= 0
    ) {
      throw new Error('Invalid page dimensions: must be positive finite numbers');
    }

    const width = coords.width ?? 0;
    const height = coords.height ?? 0;

    const clampedX = Math.max(0, Math.min(coords.x, pageWidth - width));
    const clampedY = Math.max(0, Math.min(coords.y, pageHeight - height));

    const result: { x: number; y: number; width?: number; height?: number } = {
      x: Math.round(clampedX * 100) / 100,
      y: Math.round(clampedY * 100) / 100,
    };

    if (coords.width !== undefined) {
      result.width = Math.round(Math.min(coords.width, pageWidth - clampedX) * 100) / 100;
    }

    if (coords.height !== undefined) {
      result.height = Math.round(Math.min(coords.height, pageHeight - clampedY) * 100) / 100;
    }

    return result;
  }
}
