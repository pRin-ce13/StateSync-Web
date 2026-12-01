import { Router } from 'express';
import { z } from 'zod';
import { requireAuth } from '../middleware/auth.js';
import type { StateStore } from '../services/store.js';

const HeartbeatSchema = z.object({
  deviceId: z.string().min(1).max(120),
  deviceName: z.string().min(1).max(120),
  activeWorkspaceId: z.string().nullable().default(null),
  status: z.enum(['online', 'offline']).default('online'),
});

export function createDevicesRouter(store: StateStore): Router {
  const router = Router();
  router.use(requireAuth);

  router.get('/', async (req, res, next) => {
    try {
      const devices = await store.listDeviceSessions(req.user!.id);
      res.json({ devices });
    } catch (err) {
      next(err);
    }
  });

  router.post('/heartbeat', async (req, res, next) => {
    try {
      const parsed = HeartbeatSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({ error: 'Invalid device heartbeat', details: parsed.error.flatten() });
        return;
      }

      await store.upsertDeviceSession({
        userId: req.user!.id,
        deviceId: parsed.data.deviceId,
        deviceName: parsed.data.deviceName,
        activeWorkspaceId: parsed.data.activeWorkspaceId,
        status: parsed.data.status,
        lastSeenAt: new Date().toISOString(),
      });

      res.json({ ok: true });
    } catch (err) {
      next(err);
    }
  });

  return router;
}
