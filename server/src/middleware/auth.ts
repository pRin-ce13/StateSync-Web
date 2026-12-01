import type { NextFunction, Request, Response } from 'express';
import { env } from '../config/env.js';
import { getSupabaseAdmin } from '../config/supabase.js';

export interface AuthenticatedUser {
  id: string;
  email: string;
  displayName: string;
  isDemo: boolean;
}

declare global {
  namespace Express {
    interface Request {
      user?: AuthenticatedUser;
    }
  }
}

export const DEMO_USERS: Record<string, AuthenticatedUser> = {
  'demo-judge': {
    id: '00000000-0000-4000-8000-000000000001',
    email: 'demo-judge@statesync.local',
    displayName: 'Hackathon Judge (Demo)',
    isDemo: true,
  },
};

function extractToken(req: Request): string | null {
  const authHeader = req.headers.authorization;
  if (authHeader && authHeader.startsWith('Bearer ')) {
    return authHeader.slice(7).trim();
  }
  if (typeof req.query.token === 'string' && req.query.token.trim().length > 0) {
    return req.query.token.trim();
  }
  return null;
}

export async function requireAuth(req: Request, res: Response, next: NextFunction): Promise<void> {
  const token = extractToken(req);
  if (!token) {
    res.status(401).json({ error: 'Authentication required. Sign in or enter Demo Mode.' });
    return;
  }

  // Explicitly labelled Demo Mode identity (never masquerades as real Supabase auth)
  if (token.startsWith('demo:')) {
    if (!env.enableDemoMode) {
      res.status(403).json({ error: 'Demo mode is disabled on this server.' });
      return;
    }
    const key = token.slice(5);
    const demoUser = DEMO_USERS[key];
    if (!demoUser) {
      res.status(401).json({ error: 'Invalid demo account identifier.' });
      return;
    }
    req.user = demoUser;
    next();
    return;
  }

  // Real Supabase JWT verification
  const supabase = getSupabaseAdmin();
  if (!supabase) {
    res.status(401).json({
      error: 'Supabase authentication is not configured on this server. Use Demo Mode or configure SUPABASE_* env vars.',
    });
    return;
  }

  try {
    const { data, error } = await supabase.auth.getUser(token);
    if (error || !data.user) {
      res.status(401).json({ error: 'Invalid or expired authentication token.' });
      return;
    }

    req.user = {
      id: data.user.id,
      email: data.user.email ?? 'user@supabase.local',
      displayName: (data.user.user_metadata?.full_name as string | undefined) ?? data.user.email ?? 'Signed-in User',
      isDemo: false,
    };
    next();
  } catch {
    res.status(500).json({ error: 'Failed to verify authentication session.' });
  }
}
