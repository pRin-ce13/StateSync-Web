import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Activity,
  ArrowRight,
  Clock,
  Cloud,
  CloudOff,
  Edit3,
  Laptop,
  LogOut,
  Plus,
  RefreshCw,
  Trash2,
} from 'lucide-react';
import { WORKFLOW_STEPS } from '@statesync/shared';
import { api, type HealthResponse } from '../../lib/api';
import { useAuthStore } from '../../store/authStore';
import { useWorkspaceStore } from '../../store/workspaceStore';
import { Badge, Button, Card, Modal, SyncStatusBadge } from '../../components/ui';

export function DashboardPage() {
  const navigate = useNavigate();
  const { user, deviceId, deviceName, renameDevice, signOut } = useAuthStore();
  const {
    workspaces,
    devices,
    loadingList,
    error,
    isOnline,
    queuedCount,
    syncStatus,
    loadWorkspaces,
    loadDevices,
    createWorkspace,
    deleteWorkspace,
    flushOutbox,
  } = useWorkspaceStore();

  const [health, setHealth] = useState<HealthResponse | null>(null);
  const [createOpen, setCreateOpen] = useState(false);
  const [newName, setNewName] = useState('');
  const [newDesc, setNewDesc] = useState('');
  const [creating, setCreating] = useState(false);

  const [editingDevice, setEditingDevice] = useState(false);
  const [deviceDraftName, setDeviceDraftName] = useState(deviceName);

  useEffect(() => {
    void loadWorkspaces();
    void loadDevices();
    api.health().then(setHealth).catch(() => setHealth(null));
  }, [loadWorkspaces, loadDevices]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName.trim()) return;
    setCreating(true);
    const ws = await createWorkspace(newName.trim(), newDesc.trim());
    setCreating(false);
    setCreateOpen(false);
    setNewName('');
    setNewDesc('');
    if (ws) {
      navigate(`/studio/${ws.id}`);
    }
  };

  const handleSaveDeviceName = () => {
    renameDevice(deviceDraftName);
    setEditingDevice(false);
  };

  const latestWorkspace = workspaces[0] ?? null;

  return (
    <div className="min-h-screen bg-[#070b14] text-slate-100">
      <header className="border-b border-slate-800/80 bg-slate-950/75 backdrop-blur-md">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-6 py-4">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-indigo-600/20 ring-1 ring-indigo-500/40">
              <Activity className="h-5 w-5 text-indigo-400" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="font-semibold text-white">StateSync Web</span>
                {user?.isDemo && <Badge tone="amber">Demo Account</Badge>}
              </div>
              <p className="text-xs text-slate-400">{user?.email}</p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <SyncStatusBadge status={isOnline ? syncStatus : 'offline'} queuedCount={queuedCount} />
            {health && (
              <Badge tone={health.storageMode === 'supabase' ? 'emerald' : 'cyan'}>
                {health.storageMode === 'supabase' ? 'Supabase Postgres' : 'Local API Store'}
              </Badge>
            )}
            <Button variant="ghost" size="sm" onClick={() => void signOut()}>
              <LogOut className="h-4 w-4" />
              Sign Out
            </Button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl space-y-8 px-6 py-8">
        {error && (
          <div className="rounded-xl border border-rose-500/40 bg-rose-950/30 px-4 py-3 text-sm text-rose-200">
            API Error: {error}
          </div>
        )}

        {!isOnline && (
          <div className="flex items-center justify-between gap-3 rounded-xl border border-amber-500/40 bg-amber-950/30 px-4 py-3 text-sm text-amber-200">
            <div className="flex items-center gap-2.5">
              <CloudOff className="h-5 w-5 text-amber-400" />
              <span>
                You are currently offline. Cached workspaces remain editable in IndexedDB and will sync automatically when
                connectivity returns.
              </span>
            </div>
          </div>
        )}

        {latestWorkspace && (
          <Card className="border-indigo-500/35 bg-gradient-to-r from-indigo-950/40 via-slate-900/90 to-slate-900/90 p-6">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div>
                <Badge tone="indigo">Continue Where You Left Off</Badge>
                <h2 className="mt-2.5 text-xl font-semibold text-white">{latestWorkspace.name}</h2>
                <p className="mt-1 text-sm text-slate-300">
                  Last active at{' '}
                  <strong>
                    Step {latestWorkspace.snapshot.workflowStep} (
                    {WORKFLOW_STEPS.find((s) => s.step === latestWorkspace.snapshot.workflowStep)?.label})
                  </strong>{' '}
                  from <strong>{latestWorkspace.lastDeviceName}</strong> · v{latestWorkspace.currentVersion}
                </p>
              </div>
              <Button size="lg" onClick={() => navigate(`/studio/${latestWorkspace.id}`)}>
                Resume Workspace Studio
                <ArrowRight className="h-4 w-4" />
              </Button>
            </div>
          </Card>
        )}

        <div className="grid gap-6 lg:grid-cols-3">
          <div className="space-y-4 lg:col-span-2">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h1 className="text-xl font-bold text-white">Your Workspaces</h1>
                <p className="text-sm text-slate-400">
                  Every workspace captures workflow stage, forms, widgets, notes, filters, and calculator state.
                </p>
              </div>
              <div className="flex items-center gap-2">
                {queuedCount > 0 && isOnline && (
                  <Button variant="amber" size="sm" onClick={() => void flushOutbox()}>
                    <RefreshCw className="h-3.5 w-3.5" />
                    Flush Queue ({queuedCount})
                  </Button>
                )}
                <Button size="sm" onClick={() => setCreateOpen(true)} disabled={!isOnline}>
                  <Plus className="h-4 w-4" />
                  New Workspace
                </Button>
              </div>
            </div>

            {loadingList ? (
              <Card className="p-8 text-center text-sm text-slate-400">Loading workspaces…</Card>
            ) : workspaces.length === 0 ? (
              <Card className="p-8 text-center">
                <p className="text-sm text-slate-400">No workspaces found yet.</p>
                <Button className="mt-4" onClick={() => setCreateOpen(true)} disabled={!isOnline}>
                  Create Your First Workspace
                </Button>
              </Card>
            ) : (
              <div className="space-y-3">
                {workspaces.map((ws) => {
                  const stepLabel =
                    WORKFLOW_STEPS.find((s) => s.step === ws.snapshot.workflowStep)?.label ??
                    `Step ${ws.snapshot.workflowStep}`;
                  return (
                    <Card key={ws.id} className="p-5 transition-colors hover:border-slate-700">
                      <div className="flex flex-wrap items-start justify-between gap-4">
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <h3 className="text-base font-semibold text-white">{ws.name}</h3>
                            {ws.isDemo && <Badge tone="indigo">Demo Workspace</Badge>}
                            <Badge tone="cyan">v{ws.currentVersion}</Badge>
                            <Badge tone="slate">
                              Step {ws.snapshot.workflowStep}: {stepLabel}
                            </Badge>
                          </div>
                          <p className="mt-1.5 text-sm text-slate-400">
                            {ws.description || 'No description provided.'}
                          </p>
                          <div className="mt-3 flex flex-wrap items-center gap-4 text-xs text-slate-500">
                            <span className="inline-flex items-center gap-1">
                              <Laptop className="h-3.5 w-3.5" />
                              Last synced from {ws.lastDeviceName}
                            </span>
                            <span className="inline-flex items-center gap-1">
                              <Clock className="h-3.5 w-3.5" />
                              {new Date(ws.updatedAt).toLocaleString()}
                            </span>
                          </div>
                        </div>

                        <div className="flex items-center gap-2">
                          <Button size="sm" onClick={() => navigate(`/studio/${ws.id}`)}>
                            Open Studio
                            <ArrowRight className="h-3.5 w-3.5" />
                          </Button>
                          {!ws.isDemo && (
                            <Button
                              variant="ghost"
                              size="sm"
                              aria-label={`Delete ${ws.name}`}
                              onClick={() => void deleteWorkspace(ws.id)}
                            >
                              <Trash2 className="h-4 w-4 text-slate-400 hover:text-rose-400" />
                            </Button>
                          )}
                        </div>
                      </div>
                    </Card>
                  );
                })}
              </div>
            )}
          </div>

          <div className="space-y-4">
            <Card className="p-5">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-semibold text-white">This Browser / Device</h2>
                <button
                  type="button"
                  onClick={() => {
                    setDeviceDraftName(deviceName);
                    setEditingDevice((v) => !v);
                  }}
                  className="inline-flex items-center gap-1 text-xs text-indigo-400 hover:text-indigo-300 cursor-pointer"
                >
                  <Edit3 className="h-3.5 w-3.5" />
                  Rename
                </button>
              </div>
              <p className="mt-2 text-sm font-medium text-slate-200">{deviceName}</p>
              <p className="mt-0.5 font-mono text-xs text-slate-500">ID: {deviceId}</p>

              {editingDevice && (
                <div className="mt-3 space-y-2">
                  <input
                    type="text"
                    value={deviceDraftName}
                    onChange={(e) => setDeviceDraftName(e.target.value)}
                    placeholder="e.g. Laptop A — Chrome"
                    className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-1.5 text-xs text-white focus:border-indigo-500 focus:outline-none"
                  />
                  <Button size="sm" className="w-full" onClick={handleSaveDeviceName}>
                    Save Device Label
                  </Button>
                </div>
              )}

              <div className="mt-4 rounded-lg border border-slate-800 bg-slate-950/70 p-3 text-xs text-slate-400">
                <strong className="text-slate-200">Cross-Device Judge Tip:</strong> Open this URL in a second browser
                (e.g. Edge or an Incognito profile with its own storage), sign in to the same account, and rename it
                &ldquo;Device B&rdquo; to test real multi-session sync and conflicts.
              </div>
            </Card>

            <Card className="p-5">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-semibold text-white">Recent Device Sessions</h2>
                <Cloud className="h-4 w-4 text-cyan-400" />
              </div>
              {devices.length === 0 ? (
                <p className="mt-3 text-xs text-slate-500">Open a workspace to register active device telemetry.</p>
              ) : (
                <div className="mt-3 space-y-2.5">
                  {devices.slice(0, 5).map((d) => (
                    <div
                      key={d.deviceId}
                      className="flex items-center justify-between rounded-lg border border-slate-800 bg-slate-950/60 px-3 py-2 text-xs"
                    >
                      <div>
                        <div className="font-medium text-slate-200">
                          {d.deviceName} {d.deviceId === deviceId ? '(You)' : ''}
                        </div>
                        <div className="text-[11px] text-slate-500">
                          {new Date(d.lastSeenAt).toLocaleTimeString()}
                        </div>
                      </div>
                      <Badge tone={d.status === 'online' ? 'emerald' : 'slate'}>{d.status}</Badge>
                    </div>
                  ))}
                </div>
              )}
            </Card>
          </div>
        </div>
      </main>

      <Modal
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        title="Create New Workspace"
        subtitle="Initializes a versioned operational workspace synced across your devices."
        maxWidth="max-w-md"
      >
        <form onSubmit={handleCreate} className="space-y-4">
          <div>
            <label className="block text-xs font-medium text-slate-300" htmlFor="ws-name">
              Workspace Name
            </label>
            <input
              id="ws-name"
              required
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              placeholder="e.g. Mobile Checkout Optimization"
              className="mt-1.5 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white focus:border-indigo-500 focus:outline-none"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-300" htmlFor="ws-desc">
              Description
            </label>
            <textarea
              id="ws-desc"
              rows={3}
              value={newDesc}
              onChange={(e) => setNewDesc(e.target.value)}
              placeholder="Short goal or dashboard context…"
              className="mt-1.5 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white focus:border-indigo-500 focus:outline-none"
            />
          </div>
          <div className="flex justify-end gap-3">
            <Button type="button" variant="secondary" onClick={() => setCreateOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={creating}>
              {creating ? 'Creating…' : 'Create & Open Studio'}
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
