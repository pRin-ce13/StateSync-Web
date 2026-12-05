import { create } from 'zustand';
import { api, type AuthUser } from '../lib/api';
import { getDeviceId, getDeviceName, setDeviceName } from '../lib/device';
import { isSupabaseClientEnabled, supabaseClient } from '../lib/supabase';

const TOKEN_STORAGE_KEY = 'statesync_auth_token';
const USER_STORAGE_KEY = 'statesync_auth_user';

interface AuthState {
  token: string | null;
  user: AuthUser | null;
  loading: boolean;
  error: string | null;
  deviceId: string;
  deviceName: string;
  initAuth: () => Promise<void>;
  signInDemo: () => Promise<void>;
  signInWithEmail: (email: string, password: string, mode: 'signin' | 'signup') => Promise<void>;
  signOut: () => Promise<void>;
  renameDevice: (name: string) => void;
}

function loadCachedUser(): AuthUser | null {
  try {
    const raw = localStorage.getItem(USER_STORAGE_KEY);
    return raw ? (JSON.parse(raw) as AuthUser) : null;
  } catch {
    return null;
  }
}

export const useAuthStore = create<AuthState>((set) => ({
  token: localStorage.getItem(TOKEN_STORAGE_KEY),
  user: loadCachedUser(),
  loading: false,
  error: null,
  deviceId: getDeviceId(),
  deviceName: getDeviceName(),

  initAuth: async () => {
    const existingToken = localStorage.getItem(TOKEN_STORAGE_KEY);
    const cachedUser = loadCachedUser();
    if (existingToken && cachedUser) {
      set({ token: existingToken, user: cachedUser });
    }

    if (isSupabaseClientEnabled && supabaseClient) {
      const { data } = await supabaseClient.auth.getSession();
      if (data.session) {
        const sbUser = data.session.user;
        const user: AuthUser = {
          id: sbUser.id,
          email: sbUser.email ?? 'user@supabase.local',
          displayName: (sbUser.user_metadata?.full_name as string | undefined) ?? sbUser.email ?? 'User',
          isDemo: false,
        };
        localStorage.setItem(TOKEN_STORAGE_KEY, data.session.access_token);
        localStorage.setItem(USER_STORAGE_KEY, JSON.stringify(user));
        set({ token: data.session.access_token, user });
        return;
      }
    }

    // Verify cached token when online; if offline, keep cached identity so local IndexedDB recovery still works!
    if (existingToken && navigator.onLine) {
      try {
        const { user } = await api.me(existingToken);
        localStorage.setItem(USER_STORAGE_KEY, JSON.stringify(user));
        set({ token: existingToken, user });
      } catch {
        // Keep demo session offline-safe; only clear if explicitly rejected with 401 while online
      }
    }
  },

  signInDemo: async () => {
    set({ loading: true, error: null });
    try {
      const res = await api.loginDemo();
      localStorage.setItem(TOKEN_STORAGE_KEY, res.token);
      localStorage.setItem(USER_STORAGE_KEY, JSON.stringify(res.user));
      set({ token: res.token, user: res.user, loading: false });
    } catch (err) {
      set({
        loading: false,
        error: err instanceof Error ? err.message : 'Unable to enter Demo Mode.',
      });
    }
  },

  signInWithEmail: async (email, password, mode) => {
    if (!supabaseClient) {
      set({
        error: 'Supabase Auth is not configured yet. Use Demo Mode or add VITE_SUPABASE_URL & VITE_SUPABASE_ANON_KEY.',
      });
      return;
    }

    set({ loading: true, error: null });
    const normalizedEmail = email.trim().toLowerCase();
    try {
      const result =
        mode === 'signup'
          ? await supabaseClient.auth.signUp({ email: normalizedEmail, password })
          : await supabaseClient.auth.signInWithPassword({ email: normalizedEmail, password });

      if (result.error) {
        if (/already registered|already exists/i.test(result.error.message)) {
          throw new Error('This email is already registered. Please sign in instead.');
        }
        throw new Error(result.error.message);
      }

      // Supabase returns an obfuscated user with empty identities[] when signing up with an existing email
      if (
        mode === 'signup' &&
        result.data.user &&
        Array.isArray(result.data.user.identities) &&
        result.data.user.identities.length === 0
      ) {
        throw new Error('This email is already registered. Please sign in instead.');
      }

      const session = result.data.session;
      if (!session) {
        set({
          loading: false,
          error: 'Account created! Check your email to confirm before signing in.',
        });
        return;
      }

      const user: AuthUser = {
        id: session.user.id,
        email: session.user.email ?? email,
        displayName: (session.user.user_metadata?.full_name as string | undefined) ?? email,
        isDemo: false,
      };
      localStorage.setItem(TOKEN_STORAGE_KEY, session.access_token);
      localStorage.setItem(USER_STORAGE_KEY, JSON.stringify(user));
      set({ token: session.access_token, user, loading: false });
    } catch (err) {
      set({
        loading: false,
        error: err instanceof Error ? err.message : 'Authentication failed.',
      });
    }
  },

  signOut: async () => {
    if (supabaseClient) {
      await supabaseClient.auth.signOut().catch(() => {});
    }
    localStorage.removeItem(TOKEN_STORAGE_KEY);
    localStorage.removeItem(USER_STORAGE_KEY);
    set({ token: null, user: null, error: null });
  },

  renameDevice: (name: string) => {
    const clean = setDeviceName(name);
    set({ deviceName: clean });
  },
}));
