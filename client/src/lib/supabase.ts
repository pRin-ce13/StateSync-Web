import { createClient, type SupabaseClient } from '@supabase/supabase-js';

const rawUrl = import.meta.env.VITE_SUPABASE_URL as string | undefined;
const anonKey = (import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined)?.trim();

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

function isConfiguredValue(val: string | undefined): val is string {
  return Boolean(val && !val.includes('your-project-id') && !val.includes('your-supabase-'));
}

const url = normalizeSupabaseUrl(rawUrl);

export const isSupabaseClientEnabled = Boolean(url) && isConfiguredValue(anonKey);

export const supabaseClient: SupabaseClient | null = isSupabaseClientEnabled
  ? createClient(url!, anonKey!)
  : null;
