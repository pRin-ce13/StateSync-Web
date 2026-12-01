import cors from 'cors';
import express, { type NextFunction, type Request, type Response } from 'express';
import { env } from './config/env.js';
import { authRouter } from './routes/auth.js';
import { createDevicesRouter } from './routes/devices.js';
import { healthRouter } from './routes/health.js';
import { streamRouter } from './routes/stream.js';
import { createWorkspacesRouter } from './routes/workspaces.js';
import { createStore, type StateStore } from './services/store.js';

export function createApp(customStore?: StateStore) {
  const app = express();
  const store = customStore ?? createStore();

  const allowedOrigins = env.corsOrigin
    .split(',')
    .map((o) => o.trim())
    .filter(Boolean);

  app.use(
    cors({
      origin: (origin, cb) => {
        if (!origin || allowedOrigins.includes('*') || allowedOrigins.includes(origin)) {
          cb(null, true);
        } else {
          cb(new Error('Origin not allowed by CORS'));
        }
      },
      credentials: true,
    })
  );

  app.use(express.json({ limit: '1mb' }));

  app.use('/api/health', healthRouter);
  app.use('/api/auth', authRouter);
  app.use('/api/workspaces', createWorkspacesRouter(store));
  app.use('/api/devices', createDevicesRouter(store));
  app.use('/api/stream', streamRouter);

  app.use((err: unknown, _req: Request, res: Response, _next: NextFunction) => {
    const message = err instanceof Error ? err.message : 'Internal server error';
    console.error('[API Error]', message);
    res.status(500).json({ error: message });
  });

  return app;
}
