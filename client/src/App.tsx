import { useEffect, useState } from 'react';
import { BrowserRouter, Navigate, Route, Routes, useNavigate } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';
import { api, type HealthResponse } from './lib/api';
import { useAuthStore } from './store/authStore';
import { useSyncListeners } from './hooks/useSyncListeners';
import { Button } from './components/ui';
import { AuthPage } from './features/auth/AuthPage';
import { DashboardPage } from './features/dashboard/DashboardPage';
import { WorkspaceStudioPage } from './features/studio/WorkspaceStudioPage';

function LandingPage() {
  const navigate = useNavigate();
  const { user, signInDemo, loading, error } = useAuthStore();
  const [health, setHealth] = useState<HealthResponse | null>(null);

  useEffect(() => {
    api.health().then(setHealth).catch(() => setHealth(null));
  }, []);

  const handleTryDemo = async () => {
    if (!user) {
      await signInDemo();
    }
    if (useAuthStore.getState().user) {
      navigate('/dashboard');
    }
  };

  return (
    <div className="min-h-screen bg-zinc-50 text-zinc-900">
      <header className="border-b border-zinc-200 bg-white">
        <div className="mx-auto flex max-w-5xl items-center justify-between px-6 py-3.5">
          <div className="flex items-center gap-2.5">
            <span className="text-sm font-semibold tracking-tight text-zinc-900">StateSync Web</span>
            <span className="text-xs font-mono text-zinc-400">SNH-WD-01</span>
          </div>
          <div className="flex items-center gap-3">
            {health && (
              <span className="text-xs text-zinc-500">
                API: {health.storageMode === 'supabase' ? 'Supabase' : 'Local'}
              </span>
            )}
            <Button variant="secondary" size="sm" onClick={() => navigate(user ? '/dashboard' : '/auth')}>
              {user ? 'Dashboard' : 'Sign In'}
            </Button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-5xl px-6 py-16">
        <div className="max-w-2xl">
          <p className="text-xs font-medium uppercase tracking-wider text-zinc-500">
            Websites That Resume Themselves
          </p>
          <h1 className="mt-3 text-3xl font-semibold tracking-tight text-zinc-900 sm:text-4xl">
            Resume your exact working state across devices and offline sessions.
          </h1>
          <p className="mt-4 text-base leading-relaxed text-zinc-600">
            StateSync Web captures your workflow step, unsaved notes, form fields, selected widgets, filters, and
            temporary calculations in IndexedDB, syncs versioned snapshots to the cloud, and resolves multi-device
            conflicts without losing edits.
          </p>

          <div className="mt-7 flex flex-wrap items-center gap-3">
            <Button size="lg" onClick={handleTryDemo} disabled={loading}>
              {loading ? 'Opening Demo…' : 'Open Demo Workspace'}
              <ArrowRight className="h-4 w-4" />
            </Button>
            <Button variant="secondary" size="lg" onClick={() => navigate('/auth')}>
              Sign In
            </Button>
          </div>

          {error && (
            <div className="mt-4 rounded-md border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm text-red-700">
              {error}
            </div>
          )}
        </div>

        <div className="mt-14 grid gap-6 border-t border-zinc-200 pt-10 md:grid-cols-3">
          <div>
            <h3 className="text-sm font-semibold text-zinc-900">Offline IndexedDB Capture</h3>
            <p className="mt-1.5 text-sm text-zinc-600">
              Changes save locally as you work and queue for automatic cloud retry when you reconnect.
            </p>
          </div>
          <div>
            <h3 className="text-sm font-semibold text-zinc-900">Cross-Device Recovery</h3>
            <p className="mt-1.5 text-sm text-zinc-600">
              Open the same account on another browser or device to pick up at the exact workflow stage and inputs.
            </p>
          </div>
          <div>
            <h3 className="text-sm font-semibold text-zinc-900">Version-Aware Conflict Handling</h3>
            <p className="mt-1.5 text-sm text-zinc-600">
              Stale writes never overwrite newer cloud changes. Review field differences and pick or merge safely.
            </p>
          </div>
        </div>
      </main>
    </div>
  );
}

function AppRoutes() {
  const { initAuth, user } = useAuthStore();
  useSyncListeners();

  useEffect(() => {
    void initAuth();
  }, [initAuth]);

  return (
    <Routes>
      <Route path="/" element={<LandingPage />} />
      <Route path="/auth" element={user ? <Navigate to="/dashboard" replace /> : <AuthPage />} />
      <Route path="/dashboard" element={user ? <DashboardPage /> : <Navigate to="/auth" replace />} />
      <Route path="/studio/:workspaceId" element={user ? <WorkspaceStudioPage /> : <Navigate to="/auth" replace />} />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}

export function App() {
  return (
    <BrowserRouter>
      <AppRoutes />
    </BrowserRouter>
  );
}

export default App;
