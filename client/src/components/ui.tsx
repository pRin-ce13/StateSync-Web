import type { ReactNode } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Cloud,
  CloudOff,
  HardDrive,
  Loader2,
  RefreshCw,
} from 'lucide-react';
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
    'inline-flex items-center justify-center gap-2 rounded-lg font-medium transition-all focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-400 disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer';

  const variants = {
    primary: 'bg-indigo-600 text-white hover:bg-indigo-500 shadow-sm shadow-indigo-950/50',
    secondary: 'bg-slate-800 text-slate-100 border border-slate-700 hover:bg-slate-700/80',
    ghost: 'text-slate-300 hover:bg-slate-800/70 hover:text-white',
    danger: 'bg-rose-600/90 text-white hover:bg-rose-500',
    amber: 'bg-amber-500 text-slate-950 hover:bg-amber-400 font-semibold',
  };

  const sizes = {
    sm: 'px-2.5 py-1.5 text-xs',
    md: 'px-4 py-2 text-sm',
    lg: 'px-5 py-2.5 text-base',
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
  return (
    <div className={`rounded-xl border border-slate-800/90 bg-slate-900/75 backdrop-blur-sm ${className}`}>
      {children}
    </div>
  );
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
    slate: 'bg-slate-800 text-slate-300 border-slate-700',
    indigo: 'bg-indigo-500/15 text-indigo-300 border-indigo-500/30',
    emerald: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30',
    amber: 'bg-amber-500/15 text-amber-300 border-amber-500/30',
    rose: 'bg-rose-500/15 text-rose-300 border-rose-500/30',
    cyan: 'bg-cyan-500/15 text-cyan-300 border-cyan-500/30',
  };
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-medium ${tones[tone]} ${className}`}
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
  switch (status) {
    case 'saving_local':
      return (
        <Badge tone="cyan">
          <Loader2 className="h-3.5 w-3.5 animate-spin" />
          Saving locally…
        </Badge>
      );
    case 'saved_local':
      return (
        <Badge tone="indigo">
          <HardDrive className="h-3.5 w-3.5" />
          Saved locally {queuedCount > 0 ? `(${queuedCount} queued)` : ''}
        </Badge>
      );
    case 'syncing':
      return (
        <Badge tone="cyan">
          <RefreshCw className="h-3.5 w-3.5 animate-spin" />
          Syncing to cloud…
        </Badge>
      );
    case 'synced':
      return (
        <Badge tone="emerald">
          <CheckCircle2 className="h-3.5 w-3.5" />
          Synced
        </Badge>
      );
    case 'offline':
      return (
        <Badge tone="amber">
          <CloudOff className="h-3.5 w-3.5" />
          Offline · Local IndexedDB {queuedCount > 0 ? `(${queuedCount} queued)` : ''}
        </Badge>
      );
    case 'conflict':
      return (
        <Badge tone="rose">
          <AlertTriangle className="h-3.5 w-3.5" />
          Conflict detected
        </Badge>
      );
    case 'error':
      return (
        <Badge tone="rose">
          <AlertTriangle className="h-3.5 w-3.5" />
          Sync retry pending
        </Badge>
      );
    default:
      return (
        <Badge tone="slate">
          <Cloud className="h-3.5 w-3.5" />
          Ready
        </Badge>
      );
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
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-label={title}
    >
      <div
        className={`w-full ${maxWidth} max-h-[90vh] overflow-y-auto rounded-2xl border border-slate-700/80 bg-slate-900 shadow-2xl`}
      >
        <div className="flex items-start justify-between border-b border-slate-800 px-6 py-4">
          <div>
            <h2 className="text-lg font-semibold text-white">{title}</h2>
            {subtitle && <p className="mt-0.5 text-sm text-slate-400">{subtitle}</p>}
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg px-2 py-1 text-sm text-slate-400 hover:bg-slate-800 hover:text-white cursor-pointer"
            aria-label="Close modal"
          >
            ✕
          </button>
        </div>
        <div className="p-6">{children}</div>
      </div>
    </div>
  );
}
