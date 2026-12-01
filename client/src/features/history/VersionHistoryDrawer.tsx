import { useState } from 'react';
import { RotateCcw } from 'lucide-react';
import type { StateVersionRecord } from '@statesync/shared';
import { Badge, Button, Modal } from '../../components/ui';

export function VersionHistoryDrawer({
  open,
  onClose,
  versions,
  currentVersion,
  isOnline,
  onRestoreCloudVersion,
}: {
  open: boolean;
  onClose: () => void;
  versions: StateVersionRecord[];
  currentVersion: number;
  isOnline: boolean;
  onRestoreCloudVersion: (version: number) => Promise<void>;
}) {
  const [confirmVersion, setConfirmVersion] = useState<StateVersionRecord | null>(null);
  const [restoring, setRestoring] = useState(false);

  const handleConfirmRestore = async () => {
    if (!confirmVersion) return;
    setRestoring(true);
    await onRestoreCloudVersion(confirmVersion.version);
    setRestoring(false);
    setConfirmVersion(null);
    onClose();
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Version History"
      subtitle="Restore any prior cloud revision. Restoring never auto-publishes."
      maxWidth="max-w-2xl"
    >
      {confirmVersion ? (
        <div className="space-y-4 rounded-lg border border-amber-200 bg-amber-50 p-4">
          <h3 className="text-sm font-semibold text-zinc-900">Restore v{confirmVersion.version}?</h3>
          <p className="text-sm text-zinc-700">
            This creates v{currentVersion + 1} from <strong>{confirmVersion.deviceName}</strong> (saved{' '}
            {new Date(confirmVersion.createdAt).toLocaleString()}, Step {confirmVersion.snapshot.workflowStep}).
          </p>
          <div className="flex justify-end gap-2">
            <Button variant="secondary" size="sm" onClick={() => setConfirmVersion(null)} disabled={restoring}>
              Cancel
            </Button>
            <Button size="sm" onClick={handleConfirmRestore} disabled={restoring}>
              <RotateCcw className="h-3.5 w-3.5" />
              {restoring ? 'Restoring…' : `Restore v${confirmVersion.version}`}
            </Button>
          </div>
        </div>
      ) : versions.length === 0 ? (
        <p className="py-8 text-center text-sm text-zinc-500">No saved versions yet.</p>
      ) : (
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
      )}
    </Modal>
  );
}
