import { Router } from 'express';
import { SyncRequestSchema } from '@envio/shared';
import { authenticateJwt, requireRole } from '../../middlewares/auth.middleware';
import { validateBody } from '../../middlewares/validate';
import { SyncController } from './sync.controller';

const router = Router();
const controller = new SyncController();

router.post(
  '/',
  authenticateJwt,
  requireRole('REPARTIDOR'),
  validateBody(SyncRequestSchema),
  controller.sync,
);

export const syncRouter = router;