import { useState } from 'react';
import { Cloud, HardDrive, History, RotateCcw } from 'lucide-react';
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
      title="Recovery & Version History"
      subtitle="Inspect cloud-synced revisions and local IndexedDB checkpoints. Restoring never auto-publishes."
      maxWidth="max-w-2xl"
    >
      {confirmVersion ? (
        <div className="space-y-4 rounded-xl border border-amber-500/40 bg-amber-950/20 p-5">
          <h3 className="text-base font-semibold text-white">
            Confirm restore to v{confirmVersion.version}?
          </h3>
          <p className="text-sm text-slate-300">
            This will create a new revision (v{currentVersion + 1}) containing the snapshot from{' '}
            <strong>{confirmVersion.deviceName}</strong> saved at{' '}
            {new Date(confirmVersion.createdAt).toLocaleString()} (Step {confirmVersion.snapshot.workflowStep}).
            Publishing stays disabled until you explicitly confirm in Step 5.
          </p>
          <div className="flex justify-end gap-3">
            <Button variant="secondary" onClick={() => setConfirmVersion(null)} disabled={restoring}>
              Cancel
            </Button>
            <Button variant="amber" onClick={handleConfirmRestore} disabled={restoring}>
              <RotateCcw className="h-4 w-4" />
              {restoring ? 'Restoring…' : `Restore v${confirmVersion.version}`}
            </Button>
          </div>
        </div>
      ) : versions.length === 0 ? (
        <div className="py-10 text-center text-sm text-slate-400">
          <History className="mx-auto mb-3 h-8 w-8 text-slate-600" />
          No saved snapshots yet. Edit any field to create your first checkpoint.
        </div>
      ) : (
        <div className="space-y-3">
          {versions.map((v) => {
            const isCloud = v.source === 'cloud';
            const isCurrent = isCloud && v.version === currentVersion;

            return (
              <div
                key={v.id}
                className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-800 bg-slate-950/60 p-4"
              >
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono text-sm font-semibold text-white">
                      {isCloud ? `v${v.version}` : `Local (base v${v.version})`}
                    </span>
                    <Badge tone={isCloud ? 'emerald' : 'amber'}>
                      {isCloud ? (
                        <>
                          <Cloud className="h-3 w-3" /> Cloud Synced
                        </>
                      ) : (
                        <>
                          <HardDrive className="h-3 w-3" /> Local IndexedDB
                        </>
                      )}
                    </Badge>
                    <Badge tone="indigo">Step {v.snapshot.workflowStep}</Badge>
                    {isCurrent && <Badge tone="cyan">Current</Badge>}
                  </div>
                  <p className="mt-1 text-sm text-slate-300">{v.summary}</p>
                  <p className="mt-0.5 text-xs text-slate-500">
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
                    <RotateCcw className="h-3.5 w-3.5" />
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
