import { useEffect } from 'react';
import { BrowserRouter, Navigate, Route, Routes, useNavigate } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';
import { useAuthStore } from './store/authStore';
import { useSyncListeners } from './hooks/useSyncListeners';
import { Button } from './components/ui';
import { AuthPage } from './features/auth/AuthPage';
import { DashboardPage } from './features/dashboard/DashboardPage';
import { WorkspaceStudioPage } from './features/studio/WorkspaceStudioPage';

function LandingPage() {
  const navigate = useNavigate();
  const { user, signInDemo, loading, error } = useAuthStore();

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
          <span className="text-sm font-semibold tracking-tight text-zinc-900">StateSync Web</span>
          <Button variant="secondary" size="sm" onClick={() => navigate(user ? '/dashboard' : '/auth')}>
            {user ? 'Dashboard' : 'Sign In'}
          </Button>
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
            Pick up unfinished work from the exact step and edits you left behind—across devices or offline.
          </p>

          <div className="mt-7">
            <Button size="lg" onClick={handleTryDemo} disabled={loading}>
              {loading ? 'Opening Demo…' : 'Open Demo Workspace'}
              <ArrowRight className="h-4 w-4" />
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
            <h3 className="text-sm font-semibold text-zinc-900">Works Offline</h3>
            <p className="mt-1.5 text-sm text-zinc-600">
              Edits save locally right away and sync automatically when you reconnect.
            </p>
          </div>
          <div>
            <h3 className="text-sm font-semibold text-zinc-900">Cross-Device Recovery</h3>
            <p className="mt-1.5 text-sm text-zinc-600">
              Open your account on another browser to restore your exact step and unsaved work.
            </p>
          </div>
          <div>
            <h3 className="text-sm font-semibold text-zinc-900">Safe Conflict Resolution</h3>
            <p className="mt-1.5 text-sm text-zinc-600">
              Review competing edits side by side and choose what to keep or merge.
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
