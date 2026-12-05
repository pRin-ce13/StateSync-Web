import { useState } from 'react';
import { RotateCcw, Trash2 } from 'lucide-react';
import type { StateVersionRecord } from '@statesync/shared';
import { Badge, Button, Modal } from '../../components/ui';

export function VersionHistoryDrawer({
  open,
  onClose,
  versions,
  currentVersion,
  isOnline,
  onRestoreCloudVersion,
  onClearOldHistory,
}: {
  open: boolean;
  onClose: () => void;
  versions: StateVersionRecord[];
  currentVersion: number;
  isOnline: boolean;
  onRestoreCloudVersion: (version: number) => Promise<void>;
  onClearOldHistory: () => Promise<void>;
}) {
  const [confirmVersion, setConfirmVersion] = useState<StateVersionRecord | null>(null);
  const [confirmClear, setConfirmClear] = useState(false);
  const [busy, setBusy] = useState(false);

  const handleConfirmRestore = async () => {
    if (!confirmVersion) return;
    setBusy(true);
    await onRestoreCloudVersion(confirmVersion.version);
    setBusy(false);
    setConfirmVersion(null);
    onClose();
  };

  const handleConfirmClear = async () => {
    setBusy(true);
    await onClearOldHistory();
    setBusy(false);
    setConfirmClear(false);
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Version History"
      subtitle="Restore any prior cloud revision or clear old history while keeping the current version."
      maxWidth="max-w-2xl"
    >
      {confirmClear ? (
        <div className="space-y-4 rounded-lg border border-red-200 bg-red-50 p-4">
          <h3 className="text-sm font-semibold text-zinc-900">Clear old version history?</h3>
          <p className="text-sm text-zinc-700">
            This removes all older local checkpoints and cloud revisions, while safely keeping your current active
            version (<strong>v{currentVersion}</strong>).
          </p>
          <div className="flex justify-end gap-2">
            <Button variant="secondary" size="sm" onClick={() => setConfirmClear(false)} disabled={busy}>
              Cancel
            </Button>
            <Button variant="danger" size="sm" onClick={handleConfirmClear} disabled={busy}>
              <Trash2 className="h-3.5 w-3.5" />
              {busy ? 'Clearing…' : 'Clear Old History'}
            </Button>
          </div>
        </div>
      ) : confirmVersion ? (
        <div className="space-y-4 rounded-lg border border-amber-200 bg-amber-50 p-4">
          <h3 className="text-sm font-semibold text-zinc-900">Restore v{confirmVersion.version}?</h3>
          <p className="text-sm text-zinc-700">
            This creates v{currentVersion + 1} from <strong>{confirmVersion.deviceName}</strong> (saved{' '}
            {new Date(confirmVersion.createdAt).toLocaleString()}, Step {confirmVersion.snapshot.workflowStep}).
          </p>
          <div className="flex justify-end gap-2">
            <Button variant="secondary" size="sm" onClick={() => setConfirmVersion(null)} disabled={busy}>
              Cancel
            </Button>
            <Button size="sm" onClick={handleConfirmRestore} disabled={busy}>
              <RotateCcw className="h-3.5 w-3.5" />
              {busy ? 'Restoring…' : `Restore v${confirmVersion.version}`}
            </Button>
          </div>
        </div>
      ) : versions.length === 0 ? (
        <p className="py-8 text-center text-sm text-zinc-500">No saved versions yet.</p>
      ) : (
        <div className="space-y-3">
          {versions.length > 1 && (
            <div className="flex justify-end">
              <Button variant="secondary" size="sm" onClick={() => setConfirmClear(true)}>
                <Trash2 className="h-3.5 w-3.5" />
                Clear Old History
              </Button>
            </div>
          )}

          <div className="divide-y divide-zinc-200 rounded-lg border border-zinc-200">
            {versions.map((v) => {
              const isCloud = v.source === 'cloud';
              const isCurrent = isCloud && v.version === currentVersion;

              return (
                <div key={v.id} className="flex flex-wrap items-center justify-between gap-3 p-3.5">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-xs font-semibold text-zinc-900">
                        {isCloud ? `v${v.version}` : `Local (base v${v.version})`}
                      </span>
                      <Badge tone={isCloud ? 'emerald' : 'amber'}>{isCloud ? 'Cloud' : 'Local'}</Badge>
                      <span className="text-xs text-zinc-500">Step {v.snapshot.workflowStep}</span>
                      {isCurrent && <Badge tone="slate">Current</Badge>}
                    </div>
                    <p className="mt-1 text-sm text-zinc-700">{v.summary}</p>
                    <p className="mt-0.5 text-xs text-zinc-500">
                      {v.deviceName} · {new Date(v.createdAt).toLocaleString()}
                    </p>
                  </div>

                  {isCloud && !isCurrent && (
                    <Button
                      variant="secondary"
                      size="sm"
                      disabled={!isOnline}
                      onClick={() => setConfirmVersion(v)}
                    >
                      Restore
                    </Button>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}
    </Modal>
  );
}
