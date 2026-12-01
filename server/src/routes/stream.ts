import { Router } from 'express';
import { requireAuth } from '../middleware/auth.js';
import { sseHub } from '../services/sseHub.js';

export const streamRouter = Router();

streamRouter.get('/', requireAuth, (req, res) => {
  const deviceId = typeof req.query.deviceId === 'string' ? req.query.deviceId : 'unknown';

  res.setHeader('Content-Type', 'text/event-stream');
  res.setHeader('Cache-Control', 'no-cache');
  res.setHeader('Connection', 'keep-alive');
  res.flushHeaders();

  const clientId = sseHub.addClient(req.user!.id, deviceId, res);
  res.write(`event: connected\ndata: ${JSON.stringify({ ok: true, clientId })}\n\n`);

  const keepAlive = setInterval(() => {
    res.write(': heartbeat\n\n');
  }, 20000);

  req.on('close', () => {
    clearInterval(keepAlive);
    sseHub.removeClient(clientId);
  });
});
