import { Router } from 'express';
import { SyncRequestSchema, WorkspaceSnapshotPayloadSchema } from '@statesync/shared';
import { z } from 'zod';
import { requireAuth } from '../middleware/auth.js';
import type { StateStore } from '../services/store.js';
import { SyncService } from '../services/syncService.js';

const CreateWorkspaceBodySchema = z.object({
  name: z.string().min(1).max(140),
  description: z.string().max(1000).default(''),
  deviceId: z.string().min(1).max(120),
  deviceName: z.string().min(1).max(120),
  snapshot: WorkspaceSnapshotPayloadSchema.optional(),
});

const RestoreVersionBodySchema = z.object({
  version: z.number().int().min(1),
  deviceId: z.string().min(1).max(120),
  deviceName: z.string().min(1).max(120),
});

export function createWorkspacesRouter(store: StateStore): Router {
  const router = Router();
  const syncService = new SyncService(store);

  router.use(requireAuth);

  router.get('/', async (req, res, next) => {
    try {
      const user = req.user!;
      const workspaces = user.isDemo
        ? await syncService.ensureDemoWorkspace(user.id)
        : await store.listWorkspaces(user.id);
      res.json({ workspaces });
    } catch (err) {
      next(err);
    }
  });

  router.post('/', async (req, res, next) => {
    try {
      const parsed = CreateWorkspaceBodySchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({ error: 'Invalid workspace payload', details: parsed.error.flatten() });
        return;
      }

      const workspace = await store.createWorkspace({
        userId: req.user!.id,
        name: parsed.data.name,
        description: parsed.data.description,
        isDemo: false,
        deviceId: parsed.data.deviceId,
        deviceName: parsed.data.deviceName,
        snapshot: parsed.data.snapshot,
      });

      res.status(201).json({ workspace });
    } catch (err) {
      next(err);
    }
  });

  router.get('/:id', async (req, res, next) => {
    try {
      const workspace = await store.getWorkspace(req.params.id, req.user!.id);
      if (!workspace) {
        res.status(404).json({ error: 'Workspace not found' });
        return;
      }
      res.json({ workspace });
    } catch (err) {
      next(err);
    }
  });

  router.delete('/:id', async (req, res, next) => {
    try {
      const deleted = await store.deleteWorkspace(req.params.id, req.user!.id);
      if (!deleted) {
        res.status(404).json({ error: 'Workspace not found' });
        return;
      }
      res.json({ ok: true });
    } catch (err) {
      next(err);
    }
  });

  router.put('/:id/sync', async (req, res, next) => {
    try {
      const parsed = SyncRequestSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({ error: 'Invalid sync payload', details: parsed.error.flatten() });
        return;
      }

      const outcome = await syncService.syncWorkspace(req.params.id, req.user!.id, parsed.data);
      if (outcome.kind === 'not_found') {
        res.status(404).json({ error: 'Workspace not found' });
        return;
      }
      if (outcome.kind === 'conflict') {
        res.status(409).json({
          error: 'Version conflict detected. Resolve differences before syncing.',
          conflict: outcome.conflict,
        });
        return;
      }

      res.json({ workspace: outcome.workspace });
    } catch (err) {
      next(err);
    }
  });

  router.get('/:id/versions', async (req, res, next) => {
    try {
      const workspace = await store.getWorkspace(req.params.id, req.user!.id);
      if (!workspace) {
        res.status(404).json({ error: 'Workspace not found' });
        return;
      }
      const versions = await store.listVersions(req.params.id, req.user!.id);
      res.json({ versions });
    } catch (err) {
      next(err);
    }
  });

  router.delete('/:id/versions', async (req, res, next) => {
    try {
      const workspace = await store.getWorkspace(req.params.id, req.user!.id);
      if (!workspace) {
        res.status(404).json({ error: 'Workspace not found' });
        return;
      }
      const deletedCount = await store.clearOldVersions(
        req.params.id,
        req.user!.id,
        workspace.currentVersion
      );
      res.json({ ok: true, deletedCount, keptVersion: workspace.currentVersion });
    } catch (err) {
      next(err);
    }
  });

  router.post('/:id/restore', async (req, res, next) => {
    try {
      const parsed = RestoreVersionBodySchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({ error: 'Invalid restore payload', details: parsed.error.flatten() });
        return;
      }

      const workspace = await syncService.restoreVersion(
        req.params.id,
        req.user!.id,
        parsed.data.version,
        parsed.data.deviceId,
        parsed.data.deviceName
      );

      if (!workspace) {
        res.status(404).json({ error: 'Workspace or target version not found' });
        return;
      }

      res.json({ workspace });
    } catch (err) {
      next(err);
    }
  });

  return router;
}
