import { CheckCircle2, Clock, Laptop, X } from 'lucide-react';
import type { RecoveryNotice } from '../../store/workspaceStore';
import { Badge } from '../../components/ui';

export function RecoveryBanner({
  notice,
  onDismiss,
}: {
  notice: RecoveryNotice;
  onDismiss: () => void;
}) {
  const formattedTime = new Date(notice.timestamp).toLocaleTimeString([], {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  });

  return (
    <div
      role="status"
      className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-emerald-500/35 bg-emerald-950/35 px-4 py-3 text-sm text-emerald-100"
    >
      <div className="flex items-start gap-3">
        <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-emerald-400" />
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-semibold text-white">Working State Restored</span>
            <Badge tone={notice.source === 'local_draft' ? 'amber' : 'emerald'}>
              {notice.source === 'local_draft' ? 'Local IndexedDB Draft' : 'Cloud Synced State'}
            </Badge>
            <Badge tone="indigo">
              Step {notice.workflowStep}: {notice.workflowLabel}
            </Badge>
          </div>
          <p className="mt-1 text-emerald-200/90">{notice.message}</p>
          <div className="mt-1.5 flex flex-wrap items-center gap-4 text-xs text-emerald-300/80">
            <span className="inline-flex items-center gap-1">
              <Laptop className="h-3.5 w-3.5" />
              Origin: {notice.deviceName}
            </span>
            <span className="inline-flex items-center gap-1">
              <Clock className="h-3.5 w-3.5" />
              Captured at {formattedTime}
            </span>
          </div>
        </div>
      </div>

      <button
        type="button"
        onClick={onDismiss}
        className="rounded-lg p-1.5 text-emerald-300 hover:bg-emerald-900/50 hover:text-white cursor-pointer"
        aria-label="Dismiss recovery notice"
      >
        <X className="h-4 w-4" />
      </button>
    </div>
  );
}
