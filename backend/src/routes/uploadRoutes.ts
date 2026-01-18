import { Router } from 'express';
import multer from 'multer';
import { uploadFile } from '../controllers';
import { authenticateJWT } from '../middleware';
import { env } from '../config';

const router = Router();

// Configure multer for memory storage (buffer)
const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: env.maxFileSize,
  },
});

/**
 * @route   POST /api/upload
 * @desc    Upload a file (PDF or image)
 * @access  Private (requires JWT)
 * @query   type - Optional: 'pdf' | 'image' to restrict allowed file types
 */
router.post('/', authenticateJWT, upload.single('file'), uploadFile);

export default router;
