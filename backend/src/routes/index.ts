import { Router } from 'express';
import authRoutes from './authRoutes';
import uploadRoutes from './uploadRoutes';

const router = Router();

router.use('/auth', authRoutes);
router.use('/upload', uploadRoutes);

export default router;
