import * as pdfjsLib from 'pdfjs-dist';

/**
 * PDF.js library integration module
 *
 * This module handles the initialization and configuration of PDF.js library
 * for rendering PDF documents in the browser.
 */

/**
 * Initialize the PDF.js worker source
 * This function sets up the worker source URL for PDF.js
 * It should be called once when the application starts
 */
export function initializePdfJsWorker(): void {
  // Skip initialization in test environment or if already configured
  if (process.env.NODE_ENV === 'test' || pdfjsLib.GlobalWorkerOptions.workerSrc) {
    return;
  }

  // Use CDN for the worker in browser environment
  // This is the recommended approach for production
  const workerSrc = `https://cdnjs.cloudflare.com/ajax/libs/pdf.js/${pdfjsLib.version}/pdf.worker.min.mjs`;
  pdfjsLib.GlobalWorkerOptions.workerSrc = workerSrc;
}

/**
 * PDF.js configuration options
 */
export interface PdfJsConfig {
  workerSrc?: string;
  cMapUrl?: string;
  cMapPacked?: boolean;
  standardFontDataUrl?: string;
}

/**
 * Configure PDF.js with custom options
 * @param config - Configuration options for PDF.js
 */
export function configurePdfJs(config: PdfJsConfig): void {
  if (config.workerSrc) {
    pdfjsLib.GlobalWorkerOptions.workerSrc = config.workerSrc;
  }
}

/**
 * Get the current PDF.js worker source
 * @returns The current worker source URL
 */
export function getWorkerSrc(): string {
  return pdfjsLib.GlobalWorkerOptions.workerSrc;
}

/**
 * Check if PDF.js is properly initialized with a worker
 * @returns true if worker is configured, false otherwise
 */
export function isPdfJsInitialized(): boolean {
  return !!pdfjsLib.GlobalWorkerOptions.workerSrc;
}

/**
 * Get PDF.js version
 * @returns The PDF.js version string
 */
export function getPdfJsVersion(): string {
  return pdfjsLib.version;
}

// Re-export commonly used PDF.js types and functions
export { pdfjsLib };
export type { PDFDocumentProxy, PDFPageProxy } from 'pdfjs-dist';
export type { DocumentInitParameters } from 'pdfjs-dist/types/src/display/api';

/**
 * Load a PDF document from various sources
 * @param source - The PDF source (URL, ArrayBuffer, or typed array)
 * @param options - Additional loading options
 * @returns Promise resolving to PDFDocumentProxy
 */
export async function loadPdfDocument(
  source: string | ArrayBuffer | Uint8Array,
  options?: Partial<pdfjsLib.DocumentInitParameters>
): Promise<pdfjsLib.PDFDocumentProxy> {
  const loadingTask = pdfjsLib.getDocument({
    ...options,
    data: source instanceof ArrayBuffer || source instanceof Uint8Array ? source : undefined,
    url: typeof source === 'string' ? source : undefined,
  });

  return loadingTask.promise;
}

/**
 * Load a PDF document from a File object
 * @param file - The PDF file
 * @param options - Additional loading options
 * @returns Promise resolving to PDFDocumentProxy
 */
export async function loadPdfFromFile(
  file: File,
  options?: Partial<pdfjsLib.DocumentInitParameters>
): Promise<pdfjsLib.PDFDocumentProxy> {
  const arrayBuffer = await file.arrayBuffer();
  return loadPdfDocument(arrayBuffer, options);
}

/**
 * Default export for convenience
 */
export default pdfjsLib;
