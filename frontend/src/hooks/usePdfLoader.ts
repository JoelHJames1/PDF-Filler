import { useState, useEffect, useCallback } from 'react';
import { PDFDocumentProxy } from 'pdfjs-dist';
import { loadPdfDocument, loadPdfFromFile } from '../lib/pdfjs';

/**
 * Source types for loading a PDF document
 */
export interface PdfSource {
  /** URL to load PDF from */
  url?: string;
  /** File object to load PDF from */
  file?: File;
  /** ArrayBuffer or Uint8Array of PDF data */
  data?: ArrayBuffer | Uint8Array;
}

/**
 * Options for the usePdfLoader hook
 */
export interface UsePdfLoaderOptions {
  /** Callback when PDF is loaded successfully */
  onLoad?: (document: PDFDocumentProxy) => void;
  /** Callback when PDF loading fails */
  onError?: (error: Error) => void;
}

/**
 * State returned by the usePdfLoader hook
 */
export interface PdfLoaderState {
  /** The loaded PDF document proxy */
  document: PDFDocumentProxy | null;
  /** Whether the PDF is currently loading */
  isLoading: boolean;
  /** Error that occurred during loading, if any */
  error: Error | null;
  /** Total number of pages in the document */
  totalPages: number;
}

/**
 * Result returned by the usePdfLoader hook
 */
export interface UsePdfLoaderResult extends PdfLoaderState {
  /** Reload the PDF document from the current source */
  reload: () => Promise<void>;
  /** Check if any source is provided */
  hasSource: boolean;
}

/**
 * Custom hook for loading PDF documents
 *
 * Supports loading from URL, File object, or raw data (ArrayBuffer/Uint8Array).
 * Handles loading state, errors, and cleanup automatically.
 *
 * @param source - The PDF source (url, file, or data)
 * @param options - Optional callbacks for load and error events
 * @returns The loader state and control methods
 *
 * @example
 * ```tsx
 * // Load from URL
 * const { document, isLoading, error } = usePdfLoader({ url: 'https://example.com/doc.pdf' });
 *
 * // Load from File
 * const { document, isLoading, error } = usePdfLoader({ file: selectedFile });
 *
 * // Load from data
 * const { document, isLoading, error } = usePdfLoader({ data: arrayBuffer });
 * ```
 */
export function usePdfLoader(source: PdfSource, options?: UsePdfLoaderOptions): UsePdfLoaderResult {
  const { url, file, data } = source;
  const { onLoad, onError } = options || {};

  const [state, setState] = useState<PdfLoaderState>({
    document: null,
    isLoading: false,
    error: null,
    totalPages: 0,
  });

  /**
   * Check if any source is provided
   */
  const hasSource = Boolean(url || file || data);

  /**
   * Load the PDF document
   */
  const loadDocument = useCallback(async (): Promise<void> => {
    // If no source provided, reset state
    if (!url && !file && !data) {
      setState({
        document: null,
        isLoading: false,
        error: null,
        totalPages: 0,
      });
      return;
    }

    setState((prev) => ({ ...prev, isLoading: true, error: null }));

    try {
      let loadedDocument: PDFDocumentProxy;

      // Priority: file > url > data
      if (file) {
        loadedDocument = await loadPdfFromFile(file);
      } else if (url) {
        loadedDocument = await loadPdfDocument(url);
      } else if (data) {
        loadedDocument = await loadPdfDocument(data);
      } else {
        throw new Error('No PDF source provided');
      }

      const totalPages = loadedDocument.numPages;

      setState({
        document: loadedDocument,
        isLoading: false,
        error: null,
        totalPages,
      });

      if (onLoad) {
        onLoad(loadedDocument);
      }
    } catch (err) {
      const error = err instanceof Error ? err : new Error('Failed to load PDF');

      setState({
        document: null,
        isLoading: false,
        error,
        totalPages: 0,
      });

      if (onError) {
        onError(error);
      }
    }
  }, [url, file, data, onLoad, onError]);

  /**
   * Load document when source changes
   */
  useEffect(() => {
    let isMounted = true;
    let previousDocument: PDFDocumentProxy | null = null;

    const load = async (): Promise<void> => {
      // Store reference to current document before loading new one
      previousDocument = state.document;

      // If no source provided, reset state
      if (!url && !file && !data) {
        if (isMounted) {
          setState({
            document: null,
            isLoading: false,
            error: null,
            totalPages: 0,
          });
        }
        return;
      }

      if (isMounted) {
        setState((prev) => ({ ...prev, isLoading: true, error: null }));
      }

      try {
        let loadedDocument: PDFDocumentProxy;

        // Priority: file > url > data
        if (file) {
          loadedDocument = await loadPdfFromFile(file);
        } else if (url) {
          loadedDocument = await loadPdfDocument(url);
        } else if (data) {
          loadedDocument = await loadPdfDocument(data);
        } else {
          throw new Error('No PDF source provided');
        }

        if (!isMounted) {
          // Component unmounted during load, destroy the document
          loadedDocument.destroy();
          return;
        }

        const totalPages = loadedDocument.numPages;

        setState({
          document: loadedDocument,
          isLoading: false,
          error: null,
          totalPages,
        });

        // Destroy previous document after setting new one
        if (previousDocument && previousDocument !== loadedDocument) {
          previousDocument.destroy();
        }

        if (onLoad) {
          onLoad(loadedDocument);
        }
      } catch (err) {
        if (!isMounted) {
          return;
        }

        const error = err instanceof Error ? err : new Error('Failed to load PDF');

        setState({
          document: null,
          isLoading: false,
          error,
          totalPages: 0,
        });

        if (onError) {
          onError(error);
        }
      }
    };

    load();

    return () => {
      isMounted = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [url, file, data]);

  /**
   * Cleanup document on unmount
   */
  useEffect(() => {
    return () => {
      if (state.document) {
        state.document.destroy();
      }
    };
    // Only run cleanup on unmount, not on every state change
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return {
    ...state,
    reload: loadDocument,
    hasSource,
  };
}

export default usePdfLoader;
