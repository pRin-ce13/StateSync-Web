import { useEffect } from 'react';
import { X } from 'lucide-react';
import type { RecoveryNotice } from '../../store/workspaceStore';

export function RecoveryBanner({
  notice,
  onDismiss,
}: {
  notice: RecoveryNotice;
  onDismiss: () => void;
}) {
  useEffect(() => {
    const timer = setTimeout(onDismiss, 1500);
    return () => clearTimeout(timer);
  }, [notice, onDismiss]);

  const formattedTime = new Date(notice.timestamp).toLocaleTimeString([], {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  });

  return (
    <div
      role="status"
      className="flex items-start justify-between gap-3 rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-950"
    >
      <div>
        <div className="font-medium">
          State restored · Step {notice.workflowStep} ({notice.workflowLabel})
        </div>
        <p className="mt-0.5 text-emerald-900">{notice.message}</p>
        <p className="mt-1 text-xs text-emerald-700">
          Source: {notice.source === 'local_draft' ? 'Local IndexedDB' : 'Cloud'} · {notice.deviceName} ·{' '}
          {formattedTime}
        </p>
      </div>
      <button
        type="button"
        onClick={onDismiss}
        className="rounded p-1 text-emerald-700 hover:bg-emerald-100 cursor-pointer"
        aria-label="Dismiss recovery notice"
      >
        <X className="h-4 w-4" />
      </button>
    </div>
  );
}
