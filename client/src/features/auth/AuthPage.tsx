import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import { isSupabaseClientEnabled } from '../../lib/supabase';
import { useAuthStore } from '../../store/authStore';
import { Button, Card } from '../../components/ui';

export function AuthPage() {
  const navigate = useNavigate();
  const { signInDemo, signInWithEmail, loading, error } = useAuthStore();
  const [mode, setMode] = useState<'signin' | 'signup'>('signin');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');

  const handleDemo = async () => {
    await signInDemo();
    if (useAuthStore.getState().user) {
      navigate('/dashboard');
    }
  };

  const handleEmailSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    await signInWithEmail(email, password, mode);
    if (useAuthStore.getState().user) {
      navigate('/dashboard');
    }
  };

  return (
    <div className="min-h-screen bg-zinc-50 px-6 py-10 text-zinc-900">
      <div className="mx-auto max-w-3xl">
        <button
          type="button"
          onClick={() => navigate('/')}
          className="mb-6 inline-flex items-center gap-1.5 text-sm text-zinc-500 hover:text-zinc-900 cursor-pointer"
        >
          <ArrowLeft className="h-4 w-4" />
          Back
        </button>

        <h1 className="text-xl font-semibold text-zinc-900">Sign in to StateSync Web</h1>
        <p className="mt-1 text-sm text-zinc-500">
          Choose Demo Mode for quick testing or sign in with your Supabase account.
        </p>

        {error && (
          <div className="mt-5 rounded-md border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm text-red-700">
            {error}
          </div>
        )}

        <div className="mt-6 grid gap-5 md:grid-cols-2">
          <Card className="flex flex-col justify-between p-5">
            <div>
              <p className="text-xs font-medium uppercase tracking-wide text-zinc-500">Demo Account</p>
              <h2 className="mt-1.5 text-base font-semibold text-zinc-900">Enter Demo Mode</h2>
              <p className="mt-2 text-sm text-zinc-600">
                Signs in as <code className="text-xs text-zinc-800">demo-judge@statesync.local</code> using the same
                IndexedDB, cloud sync, and conflict resolution logic.
              </p>
            </div>
            <Button className="mt-6 w-full" onClick={handleDemo} disabled={loading}>
              {loading ? 'Signing in…' : 'Enter Demo Mode'}
            </Button>
          </Card>

          <Card className="p-5">
            <p className="text-xs font-medium uppercase tracking-wide text-zinc-500">
              {isSupabaseClientEnabled ? 'Supabase Auth' : 'Supabase Auth (Not Configured)'}
            </p>
            <h2 className="mt-1.5 text-base font-semibold text-zinc-900">
              {mode === 'signin' ? 'Email Sign In' : 'Create Account'}
            </h2>

            <form onSubmit={handleEmailSubmit} className="mt-4 space-y-3.5">
              <div>
                <label className="block text-xs font-medium text-zinc-700" htmlFor="auth-email">
                  Email
                </label>
                <input
                  id="auth-email"
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@example.com"
                  className="mt-1 w-full rounded-md border border-zinc-300 bg-white px-3 py-2 text-sm text-zinc-900 placeholder:text-zinc-400 focus:border-zinc-500 focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-zinc-700" htmlFor="auth-password">
                  Password
                </label>
                <input
                  id="auth-password"
                  type="password"
                  required
                  minLength={6}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Minimum 6 characters"
                  className="mt-1 w-full rounded-md border border-zinc-300 bg-white px-3 py-2 text-sm text-zinc-900 placeholder:text-zinc-400 focus:border-zinc-500 focus:outline-none"
                />
              </div>
              <Button
                type="submit"
                variant="secondary"
                className="w-full"
                disabled={loading || !isSupabaseClientEnabled}
              >
                {mode === 'signin' ? 'Sign In' : 'Create Account'}
              </Button>
            </form>

            <button
              type="button"
              onClick={() => setMode(mode === 'signin' ? 'signup' : 'signin')}
              className="mt-3 text-xs text-zinc-600 underline hover:text-zinc-900 cursor-pointer"
            >
              {mode === 'signin' ? 'Create a new account instead' : 'Already have an account? Sign in'}
            </button>
          </Card>
        </div>
      </div>
    </div>
  );
}
