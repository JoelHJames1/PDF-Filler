import { CoordinateUtil } from '../utils/CoordinateUtil';
import type { DomCoordinates, PdfCoordinates } from '../utils/CoordinateUtil';

describe('CoordinateUtil', () => {
  describe('domToPdf', () => {
    describe('basic conversion', () => {
      it('should convert DOM coordinates to PDF coordinates', () => {
        const domCoords: DomCoordinates = { x: 100, y: 200 };
        const pageHeight = 842; // A4 page height
        const pdfCoords = CoordinateUtil.domToPdf(domCoords, pageHeight);

        expect(pdfCoords.x).toBe(100);
        expect(pdfCoords.y).toBe(642); // 842 - 200 - 0
      });

      it('should convert DOM coordinates with width and height', () => {
        const domCoords: DomCoordinates = { x: 100, y: 200, width: 150, height: 50 };
        const pageHeight = 842;
        const pdfCoords = CoordinateUtil.domToPdf(domCoords, pageHeight);

        expect(pdfCoords.x).toBe(100);
        expect(pdfCoords.y).toBe(592); // 842 - 200 - 50
        expect(pdfCoords.width).toBe(150);
        expect(pdfCoords.height).toBe(50);
      });

      it('should convert with scale factor', () => {
        const domCoords: DomCoordinates = { x: 150, y: 300, width: 300, height: 75 };
        const pageHeight = 842;
        const scale = 1.5;
        const pdfCoords = CoordinateUtil.domToPdf(domCoords, pageHeight, scale);

        expect(pdfCoords.x).toBe(100); // 150 / 1.5
        expect(pdfCoords.y).toBe(592); // 842 - (300/1.5) - (75/1.5)
        expect(pdfCoords.width).toBe(200); // 300 / 1.5
        expect(pdfCoords.height).toBe(50); // 75 / 1.5
      });

      it('should handle scale factor less than 1', () => {
        const domCoords: DomCoordinates = { x: 50, y: 100, width: 100, height: 25 };
        const pageHeight = 842;
        const scale = 0.5;
        const pdfCoords = CoordinateUtil.domToPdf(domCoords, pageHeight, scale);

        expect(pdfCoords.x).toBe(100); // 50 / 0.5
        expect(pdfCoords.y).toBe(592); // 842 - (100/0.5) - (25/0.5) = 842 - 200 - 50
        expect(pdfCoords.width).toBe(200); // 100 / 0.5
        expect(pdfCoords.height).toBe(50); // 25 / 0.5
      });
    });

    describe('coordinate formula', () => {
      it('should implement pdfY = pageHeight - domY - height', () => {
        const pageHeight = 1000;
        const domY = 100;
        const height = 50;

        const domCoords: DomCoordinates = { x: 0, y: domY, height };
        const pdfCoords = CoordinateUtil.domToPdf(domCoords, pageHeight);

        expect(pdfCoords.y).toBe(850); // 1000 - 100 - 50
      });

      it('should implement pdfY = pageHeight - domY when height is not provided', () => {
        const pageHeight = 1000;
        const domY = 100;

        const domCoords: DomCoordinates = { x: 0, y: domY };
        const pdfCoords = CoordinateUtil.domToPdf(domCoords, pageHeight);

        expect(pdfCoords.y).toBe(900); // 1000 - 100 - 0
      });

      it('should handle coordinates at top-left corner (0, 0)', () => {
        const domCoords: DomCoordinates = { x: 0, y: 0 };
        const pageHeight = 842;
        const pdfCoords = CoordinateUtil.domToPdf(domCoords, pageHeight);

        expect(pdfCoords.x).toBe(0);
        expect(pdfCoords.y).toBe(842); // Top of page in PDF coords
      });

      it('should handle coordinates at bottom-left corner in DOM', () => {
        const domCoords: DomCoordinates = { x: 0, y: 842 };
        const pageHeight = 842;
        const pdfCoords = CoordinateUtil.domToPdf(domCoords, pageHeight);

        expect(pdfCoords.x).toBe(0);
        expect(pdfCoords.y).toBe(0); // Bottom of page in PDF coords
      });
    });

    describe('rounding', () => {
      it('should round coordinates to 2 decimal places', () => {
        const domCoords: DomCoordinates = { x: 100.6666, y: 200.3333, width: 150.7777, height: 50.1111 };
        const pageHeight = 842;
        const pdfCoords = CoordinateUtil.domToPdf(domCoords, pageHeight);

        expect(pdfCoords.x).toBe(100.67);
        expect(pdfCoords.y).toBe(591.56); // 842 - 200.3333 - 50.1111 = 591.5556
        expect(pdfCoords.width).toBe(150.78);
        expect(pdfCoords.height).toBe(50.11);
      });

      it('should round scaled coordinates to 2 decimal places', () => {
        const domCoords: DomCoordinates = { x: 100, y: 200, width: 150, height: 50 };
        const pageHeight = 842;
        const scale = 1.3;
        const pdfCoords = CoordinateUtil.domToPdf(domCoords, pageHeight, scale);

        expect(pdfCoords.x).toBe(76.92); // 100 / 1.3 = 76.923...
        expect(pdfCoords.y).toBe(649.69); // 842 - (200/1.3) - (50/1.3) = 842 - 153.85 - 38.46
        expect(pdfCoords.width).toBe(115.38); // 150 / 1.3 = 115.384...
        expect(pdfCoords.height).toBe(38.46); // 50 / 1.3 = 38.461...
      });
    });

    describe('validation', () => {
      it('should throw error for invalid x coordinate', () => {
        const domCoords = { x: NaN, y: 100 } as DomCoordinates;
        expect(() => CoordinateUtil.domToPdf(domCoords, 842)).toThrow('Invalid x coordinate');
      });

      it('should throw error for infinite x coordinate', () => {
        const domCoords = { x: Infinity, y: 100 } as DomCoordinates;
        expect(() => CoordinateUtil.domToPdf(domCoords, 842)).toThrow('Invalid x coordinate');
      });

      it('should throw error for invalid y coordinate', () => {
        const domCoords = { x: 100, y: NaN } as DomCoordinates;
        expect(() => CoordinateUtil.domToPdf(domCoords, 842)).toThrow('Invalid y coordinate');
      });

      it('should throw error for infinite y coordinate', () => {
        const domCoords = { x: 100, y: Infinity } as DomCoordinates;
        expect(() => CoordinateUtil.domToPdf(domCoords, 842)).toThrow('Invalid y coordinate');
      });

      it('should throw error for invalid pageHeight', () => {
        const domCoords = { x: 100, y: 100 };
        expect(() => CoordinateUtil.domToPdf(domCoords, NaN)).toThrow('Invalid pageHeight');
      });

      it('should throw error for zero pageHeight', () => {
        const domCoords = { x: 100, y: 100 };
        expect(() => CoordinateUtil.domToPdf(domCoords, 0)).toThrow('Invalid pageHeight');
      });

      it('should throw error for negative pageHeight', () => {
        const domCoords = { x: 100, y: 100 };
        expect(() => CoordinateUtil.domToPdf(domCoords, -842)).toThrow('Invalid pageHeight');
      });

      it('should throw error for invalid scale', () => {
        const domCoords = { x: 100, y: 100 };
        expect(() => CoordinateUtil.domToPdf(domCoords, 842, NaN)).toThrow('Invalid scale');
      });

      it('should throw error for zero scale', () => {
        const domCoords = { x: 100, y: 100 };
        expect(() => CoordinateUtil.domToPdf(domCoords, 842, 0)).toThrow('Invalid scale');
      });

      it('should throw error for negative scale', () => {
        const domCoords = { x: 100, y: 100 };
        expect(() => CoordinateUtil.domToPdf(domCoords, 842, -1.5)).toThrow('Invalid scale');
      });

      it('should throw error for invalid width', () => {
        const domCoords = { x: 100, y: 100, width: NaN };
        expect(() => CoordinateUtil.domToPdf(domCoords, 842)).toThrow('Invalid width');
      });

      it('should throw error for negative width', () => {
        const domCoords = { x: 100, y: 100, width: -150 };
        expect(() => CoordinateUtil.domToPdf(domCoords, 842)).toThrow('Invalid width');
      });

      it('should throw error for invalid height', () => {
        const domCoords = { x: 100, y: 100, height: NaN };
        expect(() => CoordinateUtil.domToPdf(domCoords, 842)).toThrow('Invalid height');
      });

      it('should throw error for negative height', () => {
        const domCoords = { x: 100, y: 100, height: -50 };
        expect(() => CoordinateUtil.domToPdf(domCoords, 842)).toThrow('Invalid height');
      });

      it('should allow zero width', () => {
        const domCoords = { x: 100, y: 100, width: 0 };
        const pdfCoords = CoordinateUtil.domToPdf(domCoords, 842);
        expect(pdfCoords.width).toBe(0);
      });

      it('should allow zero height', () => {
        const domCoords = { x: 100, y: 100, height: 0 };
        const pdfCoords = CoordinateUtil.domToPdf(domCoords, 842);
        expect(pdfCoords.height).toBe(0);
      });
    });

    describe('edge cases', () => {
      it('should handle very large coordinates', () => {
        const domCoords: DomCoordinates = { x: 10000, y: 10000 };
        const pageHeight = 842;
        const pdfCoords = CoordinateUtil.domToPdf(domCoords, pageHeight);

        expect(pdfCoords.x).toBe(10000);
        expect(pdfCoords.y).toBe(-9158); // 842 - 10000
      });

      it('should handle very small scale', () => {
        const domCoords: DomCoordinates = { x: 1, y: 1 };
        const pageHeight = 842;
        const scale = 0.01;
        const pdfCoords = CoordinateUtil.domToPdf(domCoords, pageHeight, scale);

        expect(pdfCoords.x).toBe(100); // 1 / 0.01
        expect(pdfCoords.y).toBe(742); // 842 - 100
      });

      it('should handle very large scale', () => {
        const domCoords: DomCoordinates = { x: 1000, y: 1000 };
        const pageHeight = 842;
        const scale = 100;
        const pdfCoords = CoordinateUtil.domToPdf(domCoords, pageHeight, scale);

        expect(pdfCoords.x).toBe(10); // 1000 / 100
        expect(pdfCoords.y).toBe(832); // 842 - 10
      });
    });
  });

  describe('pdfToDom', () => {
    describe('basic conversion', () => {
      it('should convert PDF coordinates to DOM coordinates', () => {
        const pdfCoords: PdfCoordinates = { x: 100, y: 642 };
        const pageHeight = 842;
        const domCoords = CoordinateUtil.pdfToDom(pdfCoords, pageHeight);

        expect(domCoords.x).toBe(100);
        expect(domCoords.y).toBe(200); // 842 - 642 - 0
      });

      it('should convert PDF coordinates with width and height', () => {
        const pdfCoords: PdfCoordinates = { x: 100, y: 592, width: 150, height: 50 };
        const pageHeight = 842;
        const domCoords = CoordinateUtil.pdfToDom(pdfCoords, pageHeight);

        expect(domCoords.x).toBe(100);
        expect(domCoords.y).toBe(200); // 842 - 592 - 50
        expect(domCoords.width).toBe(150);
        expect(domCoords.height).toBe(50);
      });

      it('should convert with scale factor', () => {
        const pdfCoords: PdfCoordinates = { x: 100, y: 592, width: 200, height: 50 };
        const pageHeight = 842;
        const scale = 1.5;
        const domCoords = CoordinateUtil.pdfToDom(pdfCoords, pageHeight, scale);

        expect(domCoords.x).toBe(150); // 100 * 1.5
        expect(domCoords.y).toBe(300); // (842 - 592 - 50) * 1.5
        expect(domCoords.width).toBe(300); // 200 * 1.5
        expect(domCoords.height).toBe(75); // 50 * 1.5
      });
    });

    describe('round-trip conversion', () => {
      it('should convert DOM -> PDF -> DOM with same result', () => {
        const originalDom: DomCoordinates = { x: 100, y: 200, width: 150, height: 50 };
        const pageHeight = 842;
        const scale = 1.0;

        const pdfCoords = CoordinateUtil.domToPdf(originalDom, pageHeight, scale);
        const resultDom = CoordinateUtil.pdfToDom(pdfCoords, pageHeight, scale);

        expect(resultDom.x).toBe(originalDom.x);
        expect(resultDom.y).toBe(originalDom.y);
        expect(resultDom.width).toBe(originalDom.width);
        expect(resultDom.height).toBe(originalDom.height);
      });

      it('should convert PDF -> DOM -> PDF with same result', () => {
        const originalPdf: PdfCoordinates = { x: 100, y: 592, width: 150, height: 50 };
        const pageHeight = 842;
        const scale = 1.0;

        const domCoords = CoordinateUtil.pdfToDom(originalPdf, pageHeight, scale);
        const resultPdf = CoordinateUtil.domToPdf(domCoords, pageHeight, scale);

        expect(resultPdf.x).toBe(originalPdf.x);
        expect(resultPdf.y).toBe(originalPdf.y);
        expect(resultPdf.width).toBe(originalPdf.width);
        expect(resultPdf.height).toBe(originalPdf.height);
      });

      it('should convert round-trip with scale factor', () => {
        const originalDom: DomCoordinates = { x: 150, y: 300, width: 300, height: 75 };
        const pageHeight = 842;
        const scale = 1.5;

        const pdfCoords = CoordinateUtil.domToPdf(originalDom, pageHeight, scale);
        const resultDom = CoordinateUtil.pdfToDom(pdfCoords, pageHeight, scale);

        expect(resultDom.x).toBe(originalDom.x);
        expect(resultDom.y).toBe(originalDom.y);
        expect(resultDom.width).toBe(originalDom.width);
        expect(resultDom.height).toBe(originalDom.height);
      });
    });

    describe('validation', () => {
      it('should throw error for invalid x coordinate', () => {
        const pdfCoords = { x: NaN, y: 100 } as PdfCoordinates;
        expect(() => CoordinateUtil.pdfToDom(pdfCoords, 842)).toThrow('Invalid x coordinate');
      });

      it('should throw error for invalid y coordinate', () => {
        const pdfCoords = { x: 100, y: NaN } as PdfCoordinates;
        expect(() => CoordinateUtil.pdfToDom(pdfCoords, 842)).toThrow('Invalid y coordinate');
      });

      it('should throw error for invalid pageHeight', () => {
        const pdfCoords = { x: 100, y: 100 };
        expect(() => CoordinateUtil.pdfToDom(pdfCoords, NaN)).toThrow('Invalid pageHeight');
      });

      it('should throw error for invalid scale', () => {
        const pdfCoords = { x: 100, y: 100 };
        expect(() => CoordinateUtil.pdfToDom(pdfCoords, 842, NaN)).toThrow('Invalid scale');
      });

      it('should throw error for invalid width', () => {
        const pdfCoords = { x: 100, y: 100, width: NaN };
        expect(() => CoordinateUtil.pdfToDom(pdfCoords, 842)).toThrow('Invalid width');
      });

      it('should throw error for invalid height', () => {
        const pdfCoords = { x: 100, y: 100, height: NaN };
        expect(() => CoordinateUtil.pdfToDom(pdfCoords, 842)).toThrow('Invalid height');
      });
    });
  });

  describe('isWithinBounds', () => {
    it('should return true for coordinates within bounds', () => {
      const coords = { x: 100, y: 200, width: 150, height: 50 };
      const result = CoordinateUtil.isWithinBounds(coords, 595, 842);
      expect(result).toBe(true);
    });

    it('should return false for x coordinate out of bounds', () => {
      const coords = { x: 600, y: 200, width: 150, height: 50 };
      const result = CoordinateUtil.isWithinBounds(coords, 595, 842);
      expect(result).toBe(false);
    });

    it('should return false for y coordinate out of bounds', () => {
      const coords = { x: 100, y: 850, width: 150, height: 50 };
      const result = CoordinateUtil.isWithinBounds(coords, 595, 842);
      expect(result).toBe(false);
    });

    it('should return false for width exceeding bounds', () => {
      const coords = { x: 500, y: 200, width: 150, height: 50 };
      const result = CoordinateUtil.isWithinBounds(coords, 595, 842);
      expect(result).toBe(false);
    });

    it('should return false for height exceeding bounds', () => {
      const coords = { x: 100, y: 800, width: 150, height: 50 };
      const result = CoordinateUtil.isWithinBounds(coords, 595, 842);
      expect(result).toBe(false);
    });

    it('should return true for coordinates at exact bounds', () => {
      const coords = { x: 0, y: 0, width: 595, height: 842 };
      const result = CoordinateUtil.isWithinBounds(coords, 595, 842);
      expect(result).toBe(true);
    });

    it('should return false for negative x coordinate', () => {
      const coords = { x: -10, y: 200, width: 150, height: 50 };
      const result = CoordinateUtil.isWithinBounds(coords, 595, 842);
      expect(result).toBe(false);
    });

    it('should return false for negative y coordinate', () => {
      const coords = { x: 100, y: -10, width: 150, height: 50 };
      const result = CoordinateUtil.isWithinBounds(coords, 595, 842);
      expect(result).toBe(false);
    });

    it('should handle coordinates without width and height', () => {
      const coords = { x: 100, y: 200 };
      const result = CoordinateUtil.isWithinBounds(coords, 595, 842);
      expect(result).toBe(true);
    });

    it('should throw error for invalid page dimensions', () => {
      const coords = { x: 100, y: 200 };
      expect(() => CoordinateUtil.isWithinBounds(coords, -595, 842)).toThrow(
        'Invalid page dimensions',
      );
      expect(() => CoordinateUtil.isWithinBounds(coords, 595, 0)).toThrow(
        'Invalid page dimensions',
      );
      expect(() => CoordinateUtil.isWithinBounds(coords, NaN, 842)).toThrow(
        'Invalid page dimensions',
      );
    });
  });

  describe('clampToBounds', () => {
    it('should not modify coordinates already within bounds', () => {
      const coords = { x: 100, y: 200, width: 150, height: 50 };
      const clamped = CoordinateUtil.clampToBounds(coords, 595, 842);

      expect(clamped.x).toBe(100);
      expect(clamped.y).toBe(200);
      expect(clamped.width).toBe(150);
      expect(clamped.height).toBe(50);
    });

    it('should clamp negative x to 0', () => {
      const coords = { x: -50, y: 200, width: 150, height: 50 };
      const clamped = CoordinateUtil.clampToBounds(coords, 595, 842);

      expect(clamped.x).toBe(0);
      expect(clamped.y).toBe(200);
    });

    it('should clamp negative y to 0', () => {
      const coords = { x: 100, y: -50, width: 150, height: 50 };
      const clamped = CoordinateUtil.clampToBounds(coords, 595, 842);

      expect(clamped.x).toBe(100);
      expect(clamped.y).toBe(0);
    });

    it('should clamp x exceeding page width', () => {
      const coords = { x: 500, y: 200, width: 150, height: 50 };
      const clamped = CoordinateUtil.clampToBounds(coords, 595, 842);

      expect(clamped.x).toBe(445); // 595 - 150
      expect(clamped.y).toBe(200);
    });

    it('should clamp y exceeding page height', () => {
      const coords = { x: 100, y: 800, width: 150, height: 50 };
      const clamped = CoordinateUtil.clampToBounds(coords, 595, 842);

      expect(clamped.x).toBe(100);
      expect(clamped.y).toBe(792); // 842 - 50
    });

    it('should clamp width if it exceeds available space', () => {
      const coords = { x: 500, y: 200, width: 200, height: 50 };
      const clamped = CoordinateUtil.clampToBounds(coords, 595, 842);

      expect(clamped.x).toBe(395); // 595 - 200
      expect(clamped.width).toBe(200);
    });

    it('should clamp height if it exceeds available space', () => {
      const coords = { x: 100, y: 800, width: 150, height: 100 };
      const clamped = CoordinateUtil.clampToBounds(coords, 595, 842);

      expect(clamped.y).toBe(742); // 842 - 100
      expect(clamped.height).toBe(100);
    });

    it('should handle coordinates without width and height', () => {
      const coords = { x: 600, y: 900 };
      const clamped = CoordinateUtil.clampToBounds(coords, 595, 842);

      expect(clamped.x).toBe(595);
      expect(clamped.y).toBe(842);
      expect(clamped.width).toBeUndefined();
      expect(clamped.height).toBeUndefined();
    });

    it('should round clamped values to 2 decimal places', () => {
      const coords = { x: -0.1234, y: 200.5678, width: 150.9999, height: 50.1111 };
      const clamped = CoordinateUtil.clampToBounds(coords, 595, 842);

      expect(clamped.x).toBe(0);
      expect(clamped.y).toBe(200.57);
      expect(clamped.width).toBe(151);
      expect(clamped.height).toBe(50.11);
    });

    it('should throw error for invalid page dimensions', () => {
      const coords = { x: 100, y: 200 };
      expect(() => CoordinateUtil.clampToBounds(coords, -595, 842)).toThrow(
        'Invalid page dimensions',
      );
      expect(() => CoordinateUtil.clampToBounds(coords, 595, 0)).toThrow('Invalid page dimensions');
      expect(() => CoordinateUtil.clampToBounds(coords, NaN, 842)).toThrow(
        'Invalid page dimensions',
      );
    });
  });
});
