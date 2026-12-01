import { useEffect, useState } from 'react';
import { Check } from 'lucide-react';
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
      title="Sync Conflict"
      subtitle="Both this device and the cloud have unmerged changes. Choose how to resolve them."
      maxWidth="max-w-4xl"
    >
      <div className="space-y-4">
        <div className="grid gap-3 text-xs sm:grid-cols-2">
          <div className="rounded-md border border-zinc-200 bg-zinc-50 p-3">
            <div className="font-semibold text-zinc-900">This Device · {currentDeviceName}</div>
            <div className="mt-0.5 text-zinc-500">
              Base v{conflict.baseVersion} · Step {conflict.localSnapshot.workflowStep}
            </div>
          </div>
          <div className="rounded-md border border-zinc-200 bg-zinc-50 p-3">
            <div className="font-semibold text-zinc-900">
              Cloud · v{conflict.cloudVersion} ({conflict.cloudDeviceName})
            </div>
            <div className="mt-0.5 text-zinc-500">
              Updated {new Date(conflict.cloudUpdatedAt).toLocaleTimeString()} · Step{' '}
              {conflict.cloudSnapshot.workflowStep}
            </div>
          </div>
        </div>

        <div className="space-y-3">
          {changedDiffs.map((diff) => {
            const selected = choices[diff.field] ?? (diff.status === 'cloud_only' ? 'cloud' : 'local');
            return (
              <div key={diff.field} className="rounded-lg border border-zinc-200 p-3.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-medium text-zinc-900">{diff.label}</span>
                    <Badge
                      tone={
                        diff.status === 'conflict'
                          ? 'rose'
                          : diff.status === 'local_only'
                            ? 'slate'
                            : diff.status === 'cloud_only'
                              ? 'cyan'
                              : 'emerald'
                      }
                    >
                      {diff.status === 'conflict'
                        ? 'Conflict'
                        : diff.status === 'local_only'
                          ? 'Local edit'
                          : diff.status === 'cloud_only'
                            ? 'Cloud edit'
                            : 'Identical'}
                    </Badge>
                  </div>

                  {diff.status === 'conflict' && (
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => setChoices((c) => ({ ...c, [diff.field]: 'local' }))}
                        className={`rounded border px-2.5 py-1 text-xs font-medium cursor-pointer ${
                          selected === 'local'
                            ? 'border-zinc-900 bg-zinc-900 text-white'
                            : 'border-zinc-300 bg-white text-zinc-700 hover:bg-zinc-50'
                        }`}
                      >
                        {selected === 'local' && <Check className="mr-1 inline h-3 w-3" />}
                        Keep Local
                      </button>
                      <button
                        type="button"
                        onClick={() => setChoices((c) => ({ ...c, [diff.field]: 'cloud' }))}
                        className={`rounded border px-2.5 py-1 text-xs font-medium cursor-pointer ${
                          selected === 'cloud'
                            ? 'border-zinc-900 bg-zinc-900 text-white'
                            : 'border-zinc-300 bg-white text-zinc-700 hover:bg-zinc-50'
                        }`}
                      >
                        {selected === 'cloud' && <Check className="mr-1 inline h-3 w-3" />}
                        Use Cloud
                      </button>
                    </div>
                  )}
                </div>

                <div className="mt-2.5 grid gap-2.5 sm:grid-cols-2">
                  <div className="rounded border border-zinc-200 bg-zinc-50 p-2.5">
                    <div className="text-[11px] font-medium text-zinc-500">This Device</div>
                    <pre className="mt-1 whitespace-pre-wrap break-words font-mono text-xs text-zinc-800">
                      {formatFieldPreview(diff.localValue)}
                    </pre>
                  </div>
                  <div className="rounded border border-zinc-200 bg-zinc-50 p-2.5">
                    <div className="text-[11px] font-medium text-zinc-500">Cloud (v{conflict.cloudVersion})</div>
                    <pre className="mt-1 whitespace-pre-wrap break-words font-mono text-xs text-zinc-800">
                      {formatFieldPreview(diff.cloudValue)}
                    </pre>
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center justify-end gap-2 border-t border-zinc-200 pt-4">
          <Button variant="secondary" onClick={handleUseCloud} disabled={submitting}>
            Use Cloud (v{conflict.cloudVersion})
          </Button>
          <Button variant="secondary" onClick={handleKeepLocal} disabled={submitting}>
            Keep This Device
          </Button>
          <Button onClick={handleMergeSelected} disabled={submitting}>
            Apply Merge
          </Button>
        </div>
      </div>
    </Modal>
  );
}
