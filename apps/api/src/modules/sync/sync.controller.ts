import { Request, Response, NextFunction } from 'express';
import { SyncService } from './sync.service';

const service = new SyncService();

export class SyncController {
  sync = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const userId = req.user!.id;
      const results = await service.syncEvents(userId, req.body.events);
      res.status(200).json({ results });
    } catch (err) {
      next(err);
    }
  };
}