import type { ReactNode } from 'react';
import type { SyncStatus } from '@statesync/shared';

export function Button({
  children,
  variant = 'primary',
  size = 'md',
  className = '',
  disabled,
  ...props
}: React.ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: 'primary' | 'secondary' | 'ghost' | 'danger' | 'amber';
  size?: 'sm' | 'md' | 'lg';
}) {
  const base =
    'inline-flex items-center justify-center gap-1.5 rounded-md font-medium transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-zinc-400 disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer';

  const variants = {
    primary: 'bg-zinc-900 text-white hover:bg-zinc-800',
    secondary: 'bg-white text-zinc-800 border border-zinc-300 hover:bg-zinc-50',
    ghost: 'text-zinc-600 hover:bg-zinc-100 hover:text-zinc-900',
    danger: 'bg-red-600 text-white hover:bg-red-700',
    amber: 'bg-amber-100 text-amber-900 border border-amber-300 hover:bg-amber-200',
  };

  const sizes = {
    sm: 'px-2.5 py-1.5 text-xs',
    md: 'px-3.5 py-2 text-sm',
    lg: 'px-4 py-2.5 text-sm',
  };

  return (
    <button className={`${base} ${variants[variant]} ${sizes[size]} ${className}`} disabled={disabled} {...props}>
      {children}
    </button>
  );
}

export function Card({
  children,
  className = '',
}: {
  children: ReactNode;
  className?: string;
}) {
  return <div className={`rounded-lg border border-zinc-200 bg-white ${className}`}>{children}</div>;
}

export function Badge({
  children,
  tone = 'slate',
  className = '',
}: {
  children: ReactNode;
  tone?: 'slate' | 'indigo' | 'emerald' | 'amber' | 'rose' | 'cyan';
  className?: string;
}) {
  const tones = {
    slate: 'bg-zinc-100 text-zinc-700 border-zinc-200',
    indigo: 'bg-zinc-100 text-zinc-800 border-zinc-300',
    emerald: 'bg-emerald-50 text-emerald-800 border-emerald-200',
    amber: 'bg-amber-50 text-amber-800 border-amber-200',
    rose: 'bg-red-50 text-red-800 border-red-200',
    cyan: 'bg-sky-50 text-sky-800 border-sky-200',
  };
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded border px-2 py-0.5 text-xs font-medium ${tones[tone]} ${className}`}
    >
      {children}
    </span>
  );
}

export function SyncStatusBadge({
  status,
  queuedCount = 0,
}: {
  status: SyncStatus;
  queuedCount?: number;
}) {
  const dot = (color: string) => <span className={`inline-block h-2 w-2 rounded-full ${color}`} />;

  switch (status) {
    case 'saving_local':
      return <Badge tone="slate">{dot('bg-zinc-400 animate-pulse')} Saving locally…</Badge>;
    case 'saved_local':
      return (
        <Badge tone="slate">
          {dot('bg-zinc-600')} Saved locally {queuedCount > 0 ? `(${queuedCount} queued)` : ''}
        </Badge>
      );
    case 'syncing':
      return <Badge tone="cyan">{dot('bg-sky-500 animate-pulse')} Syncing…</Badge>;
    case 'synced':
      return <Badge tone="emerald">{dot('bg-emerald-500')} Synced</Badge>;
    case 'offline':
      return (
        <Badge tone="amber">
          {dot('bg-amber-500')} Offline {queuedCount > 0 ? `(${queuedCount} queued)` : ''}
        </Badge>
      );
    case 'conflict':
      return <Badge tone="rose">{dot('bg-red-500')} Conflict</Badge>;
    case 'error':
      return <Badge tone="rose">{dot('bg-red-500')} Sync retry pending</Badge>;
    default:
      return <Badge tone="slate">{dot('bg-zinc-400')} Ready</Badge>;
  }
}

export function Modal({
  open,
  onClose,
  title,
  subtitle,
  children,
  maxWidth = 'max-w-2xl',
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  children: ReactNode;
  maxWidth?: string;
}) {
  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4"
      role="dialog"
      aria-modal="true"
      aria-label={title}
    >
      <div
        className={`w-full ${maxWidth} max-h-[90vh] overflow-y-auto rounded-lg border border-zinc-200 bg-white shadow-lg`}
      >
        <div className="flex items-start justify-between border-b border-zinc-200 px-5 py-4">
          <div>
            <h2 className="text-base font-semibold text-zinc-900">{title}</h2>
            {subtitle && <p className="mt-0.5 text-sm text-zinc-500">{subtitle}</p>}
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded px-2 py-1 text-sm text-zinc-400 hover:bg-zinc-100 hover:text-zinc-700 cursor-pointer"
            aria-label="Close modal"
          >
            ✕
          </button>
        </div>
        <div className="p-5">{children}</div>
      </div>
    </div>
  );
}
