import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Activity, ArrowLeft, KeyRound, ShieldAlert, Sparkles } from 'lucide-react';
import { isSupabaseClientEnabled } from '../../lib/supabase';
import { useAuthStore } from '../../store/authStore';
import { Badge, Button, Card } from '../../components/ui';

export function AuthPage() {
  const navigate = useNavigate();
  const { signInDemo, signInWithEmail, loading, error } = useAuthStore();
  const [mode, setMode] = useState<'signin' | 'signup'>('signin');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');

  const handleDemo = async () => {
    await signInDemo();
    navigate('/dashboard');
  };

  const handleEmailSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    await signInWithEmail(email, password, mode);
    if (useAuthStore.getState().user) {
      navigate('/dashboard');
    }
  };

  return (
    <div className="min-h-screen bg-[#070b14] px-6 py-10 text-slate-100">
      <div className="mx-auto max-w-4xl">
        <button
          type="button"
          onClick={() => navigate('/')}
          className="mb-8 inline-flex items-center gap-2 text-sm text-slate-400 hover:text-white cursor-pointer"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to Overview
        </button>

        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-indigo-600/20 ring-1 ring-indigo-500/40">
            <Activity className="h-5 w-5 text-indigo-400" />
          </div>
          <div>
            <h1 className="text-2xl font-bold text-white">Sign in to StateSync Web</h1>
            <p className="text-sm text-slate-400">
              Associate workspaces, device sessions, and version history with your account.
            </p>
          </div>
        </div>

        {error && (
          <div className="mt-6 rounded-xl border border-rose-500/40 bg-rose-500/10 px-4 py-3 text-sm text-rose-200">
            {error}
          </div>
        )}

        <div className="mt-8 grid gap-6 md:grid-cols-2">
          <Card className="flex flex-col justify-between border-indigo-500/40 bg-indigo-950/20 p-6">
            <div>
              <Badge tone="indigo">
                <Sparkles className="h-3.5 w-3.5" />
                Hackathon Judge Demo Account
              </Badge>
              <h2 className="mt-4 text-xl font-semibold text-white">Try Demo Mode Instantly</h2>
              <p className="mt-2 text-sm leading-relaxed text-slate-300">
                Uses a clearly labelled isolated demo account (<code className="text-indigo-300">demo-judge@statesync.local</code>)
                with real IndexedDB offline persistence, cloud API sync, SSE cross-device updates, and conflict detection.
              </p>
              <div className="mt-4 rounded-lg border border-amber-500/30 bg-amber-500/10 p-3 text-xs text-amber-200">
                <div className="flex items-center gap-1.5 font-medium">
                  <ShieldAlert className="h-4 w-4 text-amber-400" />
                  Transparent Demo Identity
                </div>
                <p className="mt-1 text-amber-200/80">
                  Demo Mode is for quick evaluation and is strictly separated from Supabase-authenticated user accounts.
                </p>
              </div>
            </div>

            <Button size="lg" className="mt-6 w-full" onClick={handleDemo} disabled={loading}>
              {loading ? 'Preparing Demo Workspace…' : 'Enter Demo Mode'}
            </Button>
          </Card>

          <Card className="p-6">
            <div className="flex items-center justify-between">
              <Badge tone={isSupabaseClientEnabled ? 'emerald' : 'slate'}>
                <KeyRound className="h-3.5 w-3.5" />
                {isSupabaseClientEnabled ? 'Supabase Auth Active' : 'Supabase Auth (Setup Required)'}
              </Badge>
            </div>
            <h2 className="mt-4 text-xl font-semibold text-white">
              {mode === 'signin' ? 'Email & Password Sign In' : 'Create Account'}
            </h2>
            <p className="mt-1 text-sm text-slate-400">
              {isSupabaseClientEnabled
                ? 'Authenticated via Supabase Auth with PostgreSQL Row Level Security.'
                : 'Add VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY in .env to enable personal Supabase accounts.'}
            </p>

            <form onSubmit={handleEmailSubmit} className="mt-5 space-y-4">
              <div>
                <label className="block text-xs font-medium text-slate-300" htmlFor="auth-email">
                  Email address
                </label>
                <input
                  id="auth-email"
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@example.com"
                  className="mt-1.5 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white placeholder:text-slate-500 focus:border-indigo-500 focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-300" htmlFor="auth-password">
                  Password
                </label>
                <input
                  id="auth-password"
                  type="password"
                  required
                  minLength={6}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="mt-1.5 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white placeholder:text-slate-500 focus:border-indigo-500 focus:outline-none"
                />
              </div>
              <Button
                type="submit"
                variant="secondary"
                className="w-full"
                disabled={loading || !isSupabaseClientEnabled}
              >
                {mode === 'signin' ? 'Sign In with Supabase' : 'Create Supabase Account'}
              </Button>
            </form>

            <button
              type="button"
              onClick={() => setMode(mode === 'signin' ? 'signup' : 'signin')}
              className="mt-4 text-xs text-indigo-400 hover:text-indigo-300 cursor-pointer"
            >
              {mode === 'signin' ? 'Need an account? Switch to Sign Up' : 'Already have an account? Switch to Sign In'}
            </button>
          </Card>
        </div>
      </div>
    </div>
  );
}
