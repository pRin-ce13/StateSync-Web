import { useEffect, useState } from 'react';
import { BrowserRouter, Navigate, Route, Routes, useNavigate } from 'react-router-dom';
import { Activity, ArrowRight, Laptop, ShieldCheck, Smartphone, WifiOff } from 'lucide-react';
import { api, type HealthResponse } from './lib/api';
import { useAuthStore } from './store/authStore';
import { useSyncListeners } from './hooks/useSyncListeners';
import { Badge, Button, Card } from './components/ui';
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
    <div className="min-h-screen bg-[#070b14] text-slate-100">
      <header className="border-b border-slate-800/80 bg-slate-950/70 backdrop-blur-md">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-6 py-4">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-indigo-600/20 ring-1 ring-indigo-500/40">
              <Activity className="h-5 w-5 text-indigo-400" />
            </div>
            <div>
              <span className="text-base font-semibold tracking-tight text-white">StateSync Web</span>
              <span className="ml-2 rounded-md bg-slate-800 px-1.5 py-0.5 text-[11px] font-mono text-slate-400">
                SNH-WD-01
              </span>
            </div>
          </div>
          <div className="flex items-center gap-3">
            {health && (
              <Badge tone={health.storageMode === 'supabase' ? 'emerald' : 'cyan'}>
                API Online · {health.storageMode === 'supabase' ? 'Supabase Cloud' : 'Local Dev Store'}
              </Badge>
            )}
            <Button variant="secondary" size="sm" onClick={() => navigate(user ? '/dashboard' : '/auth')}>
              {user ? 'Open Dashboard' : 'Sign In'}
            </Button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-6 py-16">
        <div className="max-w-3xl">
          <Badge tone="indigo">Websites That Resume Themselves</Badge>
          <h1 className="mt-5 text-4xl font-bold tracking-tight text-white sm:text-5xl">
            Pick up your exact working state on any device—even after going offline.
          </h1>
          <p className="mt-5 text-lg leading-relaxed text-slate-300">
            Modern web apps lose your active workflow step, unsaved edits, selected components, and temporary
            calculations the moment you switch laptops or lose Wi-Fi. StateSync captures operational state in
            IndexedDB, syncs versioned snapshots to the cloud, and resolves multi-device conflicts safely.
          </p>
          <div className="mt-8 flex flex-wrap items-center gap-4">
            <Button size="lg" onClick={handleTryDemo} disabled={loading}>
              {loading ? 'Starting Demo…' : 'Try Demo Workspace'}
              <ArrowRight className="h-4 w-4" />
            </Button>
            <Button variant="secondary" size="lg" onClick={() => navigate('/auth')}>
              Sign In / Configure Account
            </Button>
          </div>
          {error && (
            <div className="mt-4 rounded-xl border border-rose-500/40 bg-rose-500/10 px-4 py-3 text-sm text-rose-200">
              {error}
            </div>
          )}
        </div>

        <div className="mt-14 grid gap-5 md:grid-cols-3">
          <Card className="p-6">
            <WifiOff className="h-6 w-6 text-amber-400" />
            <h3 className="mt-4 text-base font-semibold text-white">True Offline Continuity</h3>
            <p className="mt-2 text-sm text-slate-400">
              Every keystroke, filter, and workflow transition saves to IndexedDB and queues for automatic cloud retry
              when connectivity returns.
            </p>
          </Card>
          <Card className="p-6">
            <div className="flex items-center gap-2 text-cyan-400">
              <Laptop className="h-5 w-5" />
              <ArrowRight className="h-4 w-4" />
              <Smartphone className="h-5 w-5" />
            </div>
            <h3 className="mt-4 text-base font-semibold text-white">Cross-Device Context Recovery</h3>
            <p className="mt-2 text-sm text-slate-400">
              Open your workspace on Device B and immediately see where you left off—step, unsaved notes, active
              widgets, and calculator inputs.
            </p>
          </Card>
          <Card className="p-6">
            <ShieldCheck className="h-6 w-6 text-emerald-400" />
            <h3 className="mt-4 text-base font-semibold text-white">Version-Aware Conflict Resolution</h3>
            <p className="mt-2 text-sm text-slate-400">
              Stale writes never silently overwrite newer cloud versions. Inspect field-level diffs and choose what to
              keep or merge.
            </p>
          </Card>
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
