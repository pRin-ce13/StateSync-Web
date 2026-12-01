import { useEffect, useState } from 'react';
import { AlertTriangle, Check, GitMerge, Laptop, Server } from 'lucide-react';
import {
  mergeSnapshots,
  type ConflictPayload,
  type WorkspaceSnapshotPayload,
} from '@statesync/shared';
import { Badge, Button, Modal } from '../../components/ui';

function formatFieldPreview(value: unknown): string {
  if (typeof value === 'string') return value || '(empty)';
  if (typeof value === 'number' || typeof value === 'boolean') return String(value);
  if (Array.isArray(value)) return `${value.length} items (${value.filter((v) => v?.enabled).length} enabled)`;
  if (value && typeof value === 'object') {
    return JSON.stringify(value, null, 2);
  }
  return String(value ?? '—');
}

export function ConflictModal({
  conflict,
  currentDeviceName,
  onResolve,
  onClose,
}: {
  conflict: ConflictPayload | null;
  currentDeviceName: string;
  onResolve: (resolved: WorkspaceSnapshotPayload, summary: string) => Promise<void>;
  onClose: () => void;
}) {
  const [choices, setChoices] = useState<Partial<Record<keyof WorkspaceSnapshotPayload, 'local' | 'cloud'>>>({});
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!conflict) return;
    const initial: Partial<Record<keyof WorkspaceSnapshotPayload, 'local' | 'cloud'>> = {};
    for (const diff of conflict.diffs) {
      if (diff.status === 'conflict') {
        initial[diff.field] = 'local';
      }
    }
    setChoices(initial);
  }, [conflict]);

  if (!conflict) return null;

  const changedDiffs = conflict.diffs.filter((d) => d.status !== 'unchanged');
  const trueConflicts = changedDiffs.filter((d) => d.status === 'conflict');

  const handleKeepLocal = async () => {
    setSubmitting(true);
    await onResolve(
      conflict.localSnapshot,
      `Conflict resolved: kept edits from ${currentDeviceName} over v${conflict.cloudVersion}`
    );
    setSubmitting(false);
  };

  const handleUseCloud = async () => {
    setSubmitting(true);
    await onResolve(
      conflict.cloudSnapshot,
      `Conflict resolved: adopted v${conflict.cloudVersion} from ${conflict.cloudDeviceName}`
    );
    setSubmitting(false);
  };

  const handleMergeSelected = async () => {
    setSubmitting(true);
    const merged = mergeSnapshots(
      conflict.localSnapshot,
      conflict.cloudSnapshot,
      conflict.baseSnapshot,
      choices
    );
    await onResolve(
      merged,
      `Conflict resolved via field-level merge (${currentDeviceName} + ${conflict.cloudDeviceName})`
    );
    setSubmitting(false);
  };

  return (
    <Modal
      open={Boolean(conflict)}
      onClose={onClose}
      title="Sync Conflict Detected"
      subtitle="Another device updated the cloud state while this device had un-synced changes. Both versions are preserved."
      maxWidth="max-w-4xl"
    >
      <div className="space-y-5">
        <div className="grid gap-3 sm:grid-cols-2">
          <div className="rounded-xl border border-indigo-500/40 bg-indigo-950/25 p-4">
            <div className="flex items-center gap-2 text-sm font-semibold text-indigo-200">
              <Laptop className="h-4 w-4 text-indigo-400" />
              This Device ({currentDeviceName})
            </div>
            <p className="mt-1 text-xs text-slate-400">
              Edited from base v{conflict.baseVersion} · Step {conflict.localSnapshot.workflowStep}
            </p>
          </div>
          <div className="rounded-xl border border-cyan-500/40 bg-cyan-950/25 p-4">
            <div className="flex items-center gap-2 text-sm font-semibold text-cyan-200">
              <Server className="h-4 w-4 text-cyan-400" />
              Cloud Version (v{conflict.cloudVersion} · {conflict.cloudDeviceName})
            </div>
            <p className="mt-1 text-xs text-slate-400">
              Saved at {new Date(conflict.cloudUpdatedAt).toLocaleTimeString()} · Step{' '}
              {conflict.cloudSnapshot.workflowStep}
            </p>
          </div>
        </div>

        <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 px-4 py-3 text-xs text-amber-200">
          <div className="flex items-center gap-2 font-medium">
            <AlertTriangle className="h-4 w-4 text-amber-400" />
            {trueConflicts.length > 0
              ? `${trueConflicts.length} field(s) have incompatible edits. Choose per field below or pick one full version.`
              : 'All edits happened on independent fields and can be safely merged automatically.'}
          </div>
        </div>

        <div className="space-y-3">
          {changedDiffs.map((diff) => {
            const selected = choices[diff.field] ?? (diff.status === 'cloud_only' ? 'cloud' : 'local');
            return (
              <div key={diff.field} className="rounded-xl border border-slate-800 bg-slate-950/70 p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-semibold text-white">{diff.label}</span>
                    <Badge
                      tone={
                        diff.status === 'conflict'
                          ? 'rose'
                          : diff.status === 'local_only'
                            ? 'indigo'
                            : diff.status === 'cloud_only'
                              ? 'cyan'
                              : 'emerald'
                      }
                    >
                      {diff.status === 'conflict'
                        ? 'Conflicting edit'
                        : diff.status === 'local_only'
                          ? 'Only edited here'
                          : diff.status === 'cloud_only'
                            ? 'Only edited in cloud'
                            : 'Same change'}
                    </Badge>
                  </div>

                  {diff.status === 'conflict' && (
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => setChoices((c) => ({ ...c, [diff.field]: 'local' }))}
                        className={`rounded-lg px-2.5 py-1 text-xs font-medium cursor-pointer ${
                          selected === 'local'
                            ? 'bg-indigo-600 text-white'
                            : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
                        }`}
                      >
                        {selected === 'local' && <Check className="mr-1 inline h-3 w-3" />}
                        Use This Device
                      </button>
                      <button
                        type="button"
                        onClick={() => setChoices((c) => ({ ...c, [diff.field]: 'cloud' }))}
                        className={`rounded-lg px-2.5 py-1 text-xs font-medium cursor-pointer ${
                          selected === 'cloud'
                            ? 'bg-cyan-600 text-white'
                            : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
                        }`}
                      >
                        {selected === 'cloud' && <Check className="mr-1 inline h-3 w-3" />}
                        Use Cloud
                      </button>
                    </div>
                  )}
                </div>

                <div className="mt-3 grid gap-3 sm:grid-cols-2">
                  <div className="rounded-lg border border-slate-800 bg-slate-900/70 p-2.5">
                    <div className="text-[11px] font-medium uppercase tracking-wide text-indigo-300">
                      This Device
                    </div>
                    <pre className="mt-1 whitespace-pre-wrap break-words font-mono text-xs text-slate-200">
                      {formatFieldPreview(diff.localValue)}
                    </pre>
                  </div>
                  <div className="rounded-lg border border-slate-800 bg-slate-900/70 p-2.5">
                    <div className="text-[11px] font-medium uppercase tracking-wide text-cyan-300">
                      Cloud (v{conflict.cloudVersion})
                    </div>
                    <pre className="mt-1 whitespace-pre-wrap break-words font-mono text-xs text-slate-200">
                      {formatFieldPreview(diff.cloudValue)}
                    </pre>
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center justify-end gap-3 border-t border-slate-800 pt-4">
          <Button variant="secondary" onClick={handleUseCloud} disabled={submitting}>
            Use Cloud Version (v{conflict.cloudVersion})
          </Button>
          <Button variant="amber" onClick={handleKeepLocal} disabled={submitting}>
            Keep This Device&apos;s Version
          </Button>
          <Button variant="primary" onClick={handleMergeSelected} disabled={submitting}>
            <GitMerge className="h-4 w-4" />
            Apply Merged Selection
          </Button>
        </div>
      </div>
    </Modal>
  );
}
