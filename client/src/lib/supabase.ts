import { createClient, type SupabaseClient } from '@supabase/supabase-js';

const url = import.meta.env.VITE_SUPABASE_URL as string | undefined;
const anonKey = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined;

function isConfiguredValue(val: string | undefined): val is string {
  return Boolean(val && !val.includes('your-project-id') && !val.includes('your-supabase-'));
}

export const isSupabaseClientEnabled = isConfiguredValue(url) && isConfiguredValue(anonKey);

export const supabaseClient: SupabaseClient | null = isSupabaseClientEnabled
  ? createClient(url!, anonKey!)
  : null;
