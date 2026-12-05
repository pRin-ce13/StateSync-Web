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
          <h1 className="text-3xl font-semibold tracking-tight text-zinc-900 sm:text-4xl">
            Never lose your unfinished work—even offline or on another device.
          </h1>
          <p className="mt-4 text-base leading-relaxed text-zinc-600">
            StateSync saves your progress automatically as you work. If your internet drops or you switch to another
            laptop or phone, you can continue from the exact same step and edits.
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
              Keep editing without internet; your changes sync automatically once you&apos;re back online.
            </p>
          </div>
          <div>
            <h3 className="text-sm font-semibold text-zinc-900">Switch Devices Anytime</h3>
            <p className="mt-1.5 text-sm text-zinc-600">
              Open your account on another browser or device and pick up right where you left off.
            </p>
          </div>
          <div>
            <h3 className="text-sm font-semibold text-zinc-900">No Lost Edits</h3>
            <p className="mt-1.5 text-sm text-zinc-600">
              If two devices edit the same thing, compare both versions side by side and choose what to keep.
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
