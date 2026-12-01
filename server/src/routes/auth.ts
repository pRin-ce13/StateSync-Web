import { Router } from 'express';
import { env } from '../config/env.js';
import { DEMO_USERS, requireAuth } from '../middleware/auth.js';

export const authRouter = Router();

authRouter.post('/demo', (_req, res) => {
  if (!env.enableDemoMode) {
    res.status(403).json({ error: 'Demo mode is disabled.' });
    return;
  }
  const user = DEMO_USERS['demo-judge'];
  res.json({
    token: 'demo:demo-judge',
    user,
    notice: 'Demo Mode session (isolated demo identity for hackathon evaluation).',
  });
});

authRouter.get('/me', requireAuth, (req, res) => {
  res.json({ user: req.user });
});
