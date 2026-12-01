import path from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
// Load root .env first, then server/.env if present
dotenv.config({ path: path.resolve(__dirname, '../../../.env') });
dotenv.config({ path: path.resolve(__dirname, '../../.env') });

function normalizeSupabaseUrl(val: string | undefined): string | null {
  if (!val) return null;
  const trimmed = val.trim();
  if (!trimmed || trimmed.includes('your-project-id') || trimmed.includes('your-supabase-')) {
    return null;
  }
  try {
    const parsed = new URL(trimmed);
    const dashboardMatch = parsed.pathname.match(/^\/dashboard\/project\/([a-z0-9]+)/i);
    if (parsed.hostname === 'supabase.com' && dashboardMatch) {
      return `https://${dashboardMatch[1]}.supabase.co`;
    }
    return parsed.origin;
  } catch {
    return null;
  }
}

function isRealSupabaseValue(val: string | undefined): val is string {
  if (!val) return false;
  const trimmed = val.trim();
  return Boolean(trimmed) && !trimmed.includes('your-project-id') && !trimmed.includes('your-supabase-');
}

const supabaseUrl = normalizeSupabaseUrl(process.env.SUPABASE_URL);
const supabaseAnonKey = process.env.SUPABASE_ANON_KEY?.trim();
const supabaseServiceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim();

export const env = {
  port: Number(process.env.PORT ?? 4000),
  corsOrigin:
    process.env.CORS_ORIGIN ??
    'http://localhost:5173,http://localhost:4173,http://127.0.0.1:5173,http://127.0.0.1:4173',
  enableDemoMode: (process.env.ENABLE_DEMO_MODE ?? 'true').toLowerCase() === 'true',
  supabaseUrl,
  supabaseAnonKey: isRealSupabaseValue(supabaseAnonKey) ? supabaseAnonKey : null,
  supabaseServiceRoleKey: isRealSupabaseValue(supabaseServiceRoleKey) ? supabaseServiceRoleKey : null,
  dataFilePath: process.env.LOCAL_DATA_FILE ?? path.resolve(__dirname, '../../.data/statesync-dev.json'),
};

export const isSupabaseConfigured = Boolean(
  env.supabaseUrl && env.supabaseAnonKey && env.supabaseServiceRoleKey
);
