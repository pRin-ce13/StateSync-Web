import { Router } from 'express';
import { env, isSupabaseConfigured } from '../config/env.js';

export const healthRouter = Router();

healthRouter.get('/', (_req, res) => {
  res.json({
    ok: true,
    service: 'statesync-api',
    storageMode: isSupabaseConfigured ? 'supabase' : 'local-file',
    demoModeEnabled: env.enableDemoMode,
    timestamp: new Date().toISOString(),
  });
});
