import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowRight, Edit3, LogIn, LogOut, Plus, RefreshCw, Trash2 } from 'lucide-react';
import { WORKFLOW_STEPS } from '@statesync/shared';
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

  const [createOpen, setCreateOpen] = useState(false);
  const [newName, setNewName] = useState('');
  const [newDesc, setNewDesc] = useState('');
  const [creating, setCreating] = useState(false);

  const [editingDevice, setEditingDevice] = useState(false);
  const [deviceDraftName, setDeviceDraftName] = useState(deviceName);
  const [deviceNameError, setDeviceNameError] = useState<string | null>(null);
  const [createNameError, setCreateNameError] = useState<string | null>(null);

  useEffect(() => {
    void loadWorkspaces();
    void loadDevices();
  }, [loadWorkspaces, loadDevices]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName.trim()) {
      setCreateNameError('Invalid input: workspace name cannot be empty');
      return;
    }
    setCreateNameError(null);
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
    if (!deviceDraftName.trim()) {
      setDeviceNameError('Invalid input: device name cannot be empty');
      return;
    }
    setDeviceNameError(null);
    renameDevice(deviceDraftName);
    setEditingDevice(false);
  };

  const visibleWorkspaces = user?.isDemo
    ? workspaces.filter((w) => w.name === 'Q4 Revenue & Resilience Telemetry').slice(0, 1)
    : workspaces;
  const latestWorkspace = visibleWorkspaces[0] ?? null;
  const otherDevices = devices.filter((d) => d.deviceId !== deviceId);

  return (
    <div className="min-h-screen bg-zinc-50 text-zinc-900">
      <header className="border-b border-zinc-200 bg-white">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-6 py-3.5">
          <div className="flex items-center gap-2.5">
            <span className="text-sm font-semibold text-zinc-900">StateSync Web</span>
            <span className="text-xs text-zinc-400">/</span>
            <span className="text-xs text-zinc-600">{user?.email}</span>
            {user?.isDemo && <Badge tone="amber">Demo</Badge>}
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <SyncStatusBadge status={isOnline ? syncStatus : 'offline'} queuedCount={queuedCount} />
            {user?.isDemo ? (
              <Button
                variant="secondary"
                size="sm"
                onClick={async () => {
                  await signOut();
                  navigate('/auth');
                }}
              >
                <LogIn className="h-3.5 w-3.5" />
                Sign In
              </Button>
            ) : (
              <Button variant="ghost" size="sm" onClick={() => void signOut()}>
                <LogOut className="h-3.5 w-3.5" />
                Sign Out
              </Button>
            )}
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl space-y-6 px-6 py-8">
        {error && (
          <div className="rounded-md border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
            API Error: {error}
          </div>
        )}

        {!isOnline && (
          <div className="rounded-md border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
            Offline mode active. Cached workspaces remain editable in IndexedDB and sync when you reconnect.
          </div>
        )}

        {!user?.isDemo && latestWorkspace && (visibleWorkspaces.length > 1 || latestWorkspace.currentVersion > 1) && (
          <Card className="p-5">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div>
                <p className="text-xs font-medium uppercase tracking-wide text-zinc-500">Resume Last Session</p>
                <h2 className="mt-1 text-base font-semibold text-zinc-900">{latestWorkspace.name}</h2>
                <p className="mt-0.5 text-sm text-zinc-600">
                  Step {latestWorkspace.snapshot.workflowStep} (
                  {WORKFLOW_STEPS.find((s) => s.step === latestWorkspace.snapshot.workflowStep)?.label}) ·{' '}
                  {latestWorkspace.lastDeviceName} · v{latestWorkspace.currentVersion}
                </p>
              </div>
              <Button onClick={() => navigate(`/studio/${latestWorkspace.id}`)}>
                Resume Studio
                <ArrowRight className="h-4 w-4" />
              </Button>
            </div>
          </Card>
        )}

        <div className="grid gap-6 lg:grid-cols-3">
          <div className="space-y-4 lg:col-span-2">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h1 className="text-lg font-semibold text-zinc-900">Workspaces</h1>
              <div className="flex items-center gap-2">
                {queuedCount > 0 && isOnline && (
                  <Button variant="amber" size="sm" onClick={() => void flushOutbox()}>
                    <RefreshCw className="h-3.5 w-3.5" />
                    Flush Queue ({queuedCount})
                  </Button>
                )}
                {!user?.isDemo && (
                  <Button size="sm" onClick={() => setCreateOpen(true)} disabled={!isOnline}>
                    <Plus className="h-4 w-4" />
                    New Workspace
                  </Button>
                )}
              </div>
            </div>

            {user?.isDemo && (
              <p className="text-xs text-zinc-500">
                Demo includes 1 sample workspace. <strong>Sign in</strong> to create and save your own personal
                workspaces.
              </p>
            )}

            {loadingList ? (
              <Card className="p-8 text-center text-sm text-zinc-500">Loading workspaces…</Card>
            ) : visibleWorkspaces.length === 0 ? (
              <Card className="p-8 text-center">
                <p className="text-sm text-zinc-500">No workspaces yet.</p>
                {!user?.isDemo && (
                  <Button className="mt-3" size="sm" onClick={() => setCreateOpen(true)} disabled={!isOnline}>
                    Create Workspace
                  </Button>
                )}
              </Card>
            ) : (
              <Card className="divide-y divide-zinc-200">
                {visibleWorkspaces.map((ws) => {
                  const stepLabel =
                    WORKFLOW_STEPS.find((s) => s.step === ws.snapshot.workflowStep)?.label ??
                    `Step ${ws.snapshot.workflowStep}`;
                  return (
                    <div key={ws.id} className="flex flex-wrap items-center justify-between gap-4 p-4">
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <h3 className="text-sm font-semibold text-zinc-900">{ws.name}</h3>
                          <span className="font-mono text-xs text-zinc-500">v{ws.currentVersion}</span>
                          <span className="text-xs text-zinc-500">
                            Step {ws.snapshot.workflowStep}: {stepLabel}
                          </span>
                        </div>
                        <p className="mt-1 text-sm text-zinc-600">{ws.description || 'No description'}</p>
                        <p className="mt-1 text-xs text-zinc-400">
                          {ws.lastDeviceName} · {new Date(ws.updatedAt).toLocaleString()}
                        </p>
                      </div>

                      <div className="flex items-center gap-2">
                        <Button size="sm" variant="secondary" onClick={() => navigate(`/studio/${ws.id}`)}>
                          Open
                          <ArrowRight className="h-3.5 w-3.5" />
                        </Button>
                        {ws.name !== 'Q4 Revenue & Resilience Telemetry' && (
                          <Button
                            variant="ghost"
                            size="sm"
                            aria-label={`Delete ${ws.name}`}
                            onClick={() => void deleteWorkspace(ws.id)}
                          >
                            <Trash2 className="h-4 w-4 text-zinc-400 hover:text-red-600" />
                          </Button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </Card>
            )}
          </div>

          <div>
            <Card className="p-4">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-semibold text-zinc-900">Devices</h2>
                <button
                  type="button"
                  onClick={() => {
                    setDeviceDraftName(deviceName);
                    setEditingDevice((v) => !v);
                  }}
                  className="inline-flex items-center gap-1 text-xs text-zinc-600 hover:text-zinc-900 cursor-pointer"
                >
                  <Edit3 className="h-3 w-3" />
                  Rename
                </button>
              </div>

              <div className="mt-3 space-y-2">
                <div className="flex items-center justify-between rounded border border-zinc-200 bg-zinc-50 px-3 py-2 text-xs">
                  <span className="font-medium text-zinc-900">{deviceName} (This device)</span>
                  <Badge tone={isOnline ? 'emerald' : 'amber'}>{isOnline ? 'online' : 'offline'}</Badge>
                </div>

                {editingDevice && (
                  <div className="space-y-2 pt-1">
                    <input
                      type="text"
                      value={deviceDraftName}
                      onChange={(e) => {
                        setDeviceDraftName(e.target.value);
                        if (e.target.value.trim()) setDeviceNameError(null);
                      }}
                      placeholder="e.g. Laptop A"
                      className={`w-full rounded-md border bg-white px-2.5 py-1.5 text-xs text-zinc-900 focus:outline-none ${
                        deviceNameError ? 'border-red-500' : 'border-zinc-300 focus:border-zinc-500'
                      }`}
                    />
                    {deviceNameError && (
                      <p role="alert" className="text-xs font-medium text-red-600">
                        {deviceNameError}
                      </p>
                    )}
                    <Button size="sm" className="w-full" onClick={handleSaveDeviceName}>
                      Save Name
                    </Button>
                  </div>
                )}

                {otherDevices.slice(0, 4).map((d) => (
                  <div
                    key={d.deviceId}
                    className="flex items-center justify-between rounded border border-zinc-200 px-3 py-2 text-xs"
                  >
                    <div>
                      <div className="font-medium text-zinc-800">{d.deviceName}</div>
                      <div className="text-[11px] text-zinc-500">
                        {new Date(d.lastSeenAt).toLocaleTimeString()}
                      </div>
                    </div>
                    <Badge tone={d.status === 'online' ? 'emerald' : 'slate'}>{d.status}</Badge>
                  </div>
                ))}
              </div>
            </Card>
          </div>
        </div>
      </main>

      <Modal
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        title="New Workspace"
        maxWidth="max-w-md"
      >
        <form onSubmit={handleCreate} className="space-y-4">
          <div>
            <label className="block text-xs font-medium text-zinc-700" htmlFor="ws-name">
              Name
            </label>
            <input
              id="ws-name"
              required
              value={newName}
              onChange={(e) => {
                setNewName(e.target.value);
                if (e.target.value.trim()) setCreateNameError(null);
              }}
              placeholder="e.g. Checkout Optimization"
              className={`mt-1 w-full rounded-md border bg-white px-3 py-2 text-sm text-zinc-900 focus:outline-none ${
                createNameError ? 'border-red-500' : 'border-zinc-300 focus:border-zinc-500'
              }`}
            />
            {createNameError && (
              <p role="alert" className="mt-1 text-xs font-medium text-red-600">
                {createNameError}
              </p>
            )}
          </div>
          <div>
            <label className="block text-xs font-medium text-zinc-700" htmlFor="ws-desc">
              Description
            </label>
            <textarea
              id="ws-desc"
              rows={3}
              value={newDesc}
              onChange={(e) => setNewDesc(e.target.value)}
              placeholder="Short project description…"
              className="mt-1 w-full rounded-md border border-zinc-300 bg-white px-3 py-2 text-sm text-zinc-900 focus:border-zinc-500 focus:outline-none"
            />
          </div>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="secondary" onClick={() => setCreateOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={creating}>
              {creating ? 'Creating…' : 'Create'}
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
