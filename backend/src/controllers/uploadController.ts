import { Response, Request } from 'express';
import { fileStorageService, AllowedFileType } from '../services';
import { JwtUserPayload } from '../middleware';

/**
 * Multer file interface for memory storage
 */
interface MulterMemoryFile {
  fieldname: string;
  originalname: string;
  encoding: string;
  mimetype: string;
  size: number;
  buffer: Buffer;
}

/**
 * Request with file upload - uses intersection type to avoid interface conflicts
 */
type UploadRequest = Request & {
  user?: JwtUserPayload;
  file?: MulterMemoryFile;
};

/**
 * Handles single file upload for PDF or images
 * POST /api/upload
 */
export async function uploadFile(req: UploadRequest, res: Response): Promise<void> {
  try {
    const file = req.file;

    // Check if file was provided
    if (!file) {
      res.status(400).json({ error: 'No file uploaded' });
      return;
    }

    // Determine allowed types from query parameter or default to both
    const typeParam = req.query.type as string | undefined;
    let allowedTypes: AllowedFileType[];

    if (typeParam === 'pdf') {
      allowedTypes = ['pdf'];
    } else if (typeParam === 'image') {
      allowedTypes = ['image'];
    } else {
      // Default: allow both PDF and images
      allowedTypes = ['pdf', 'image'];
    }

    // Save the file using FileStorageService
    const result = await fileStorageService.saveFile(
      file.buffer,
      file.originalname,
      file.mimetype,
      allowedTypes
    );

    // Return success response with file metadata
    res.status(201).json({
      message: 'File uploaded successfully',
      file: {
        fileName: result.fileName,
        originalName: result.originalName,
        size: result.size,
        mimeType: result.mimeType,
      },
    });
  } catch (error) {
    // Handle known error cases
    if (error instanceof Error) {
      if (
        error.message.startsWith('Invalid file type') ||
        error.message === 'File buffer is required' ||
        error.message === 'Original filename is required' ||
        error.message === 'MIME type is required' ||
        error.message === 'File cannot be empty' ||
        error.message.startsWith('File size exceeds')
      ) {
        res.status(400).json({ error: error.message });
        return;
      }
    }

    // Log unexpected errors
    // eslint-disable-next-line no-console
    console.error('File upload error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
}
