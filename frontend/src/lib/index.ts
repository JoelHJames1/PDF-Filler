export {
  pdfjsLib,
  initializePdfJsWorker,
  configurePdfJs,
  getWorkerSrc,
  isPdfJsInitialized,
  getPdfJsVersion,
  loadPdfDocument,
  loadPdfFromFile,
} from './pdfjs';

export type { PdfJsConfig, PDFDocumentProxy, PDFPageProxy, DocumentInitParameters } from './pdfjs';
