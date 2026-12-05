import { useEffect, useState, type ReactNode } from 'react';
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

export function validateNumericInput(
  raw: string,
  opts: { allowDecimal?: boolean; min?: number; max?: number } = {}
): { valid: true; value: number } | { valid: false; error: string } {
  const { allowDecimal = false, min = 0, max } = opts;
  const trimmed = raw.trim();

  if (trimmed === '') {
    return { valid: true, value: min };
  }
  if (trimmed.startsWith('-')) {
    return { valid: false, error: 'Invalid input: negative values are not allowed' };
  }
  if (/[a-zA-Z]/.test(trimmed)) {
    return { valid: false, error: 'Invalid input: letters (A-Z, a-z) are not allowed' };
  }

  const pattern = allowDecimal ? /^\d+(\.\d+)?$/ : /^\d+$/;
  if (!pattern.test(trimmed)) {
    return {
      valid: false,
      error: allowDecimal ? 'Invalid input: enter a valid number' : 'Invalid input: enter a whole number',
    };
  }

  const num = Number(trimmed);
  if (!Number.isFinite(num) || num < min) {
    return { valid: false, error: `Invalid input: must be at least ${min}` };
  }
  if (max !== undefined && num > max) {
    return { valid: false, error: `Invalid input: maximum allowed is ${max.toLocaleString()}` };
  }

  return { valid: true, value: num };
}

export function ValidatedNumberInput({
  id,
  value,
  onValidChange,
  allowDecimal = false,
  min = 0,
  max,
  placeholder = 'e.g. 0',
  className = '',
}: {
  id?: string;
  value: number;
  onValidChange: (next: number) => void;
  allowDecimal?: boolean;
  min?: number;
  max?: number;
  placeholder?: string;
  className?: string;
}) {
  const [text, setText] = useState(value === 0 ? '' : String(value));
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!error) {
      setText((prev) => {
        if (prev === '' && value === min) return '';
        return String(value);
      });
    }
  }, [value, min, error]);

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const raw = e.target.value;
    setText(raw);
    const result = validateNumericInput(raw, { allowDecimal, min, max });
    if (result.valid) {
      setError(null);
      onValidChange(result.value);
    } else {
      setError(result.error);
    }
  };

  return (
    <div>
      <input
        id={id}
        type="text"
        inputMode={allowDecimal ? 'decimal' : 'numeric'}
        value={text}
        placeholder={placeholder}
        onChange={handleChange}
        aria-invalid={Boolean(error)}
        className={`w-full rounded-md border bg-white px-3 py-2 text-sm text-zinc-900 placeholder:text-zinc-400 focus:outline-none ${
          error ? 'border-red-500 focus:border-red-600' : 'border-zinc-300 focus:border-zinc-500'
        } ${className}`}
      />
      {error && (
        <p role="alert" className="mt-1 text-xs font-medium text-red-600">
          {error}
        </p>
      )}
    </div>
  );
}

export function validateEmailAddress(raw: string): { valid: true; value: string } | { valid: false; error: string } {
  // Remove leading/trailing spaces and automatically convert uppercase to lowercase
  const email = raw.trim().toLowerCase();

  if (!email) {
    return { valid: false, error: 'Invalid email: email address is required' };
  }
  if (email.length > 254) {
    return { valid: false, error: 'Invalid email: maximum 254 characters allowed' };
  }
  if (/\s/.test(email)) {
    return { valid: false, error: 'Invalid email: spaces are not allowed' };
  }
  if (email.includes('..')) {
    return { valid: false, error: 'Invalid email: consecutive dots (..) are not allowed' };
  }

  const parts = email.split('@');
  if (parts.length !== 2 || !parts[0] || !parts[1]) {
    return { valid: false, error: 'Invalid email: must contain exactly one @ symbol' };
  }

  const [localPart, domain] = parts;
  if (!/^[a-z]/.test(localPart)) {
    return { valid: false, error: 'Invalid email: username before @ must start with a letter (a-z)' };
  }
  if (!/^[a-z][a-z0-9]*$/.test(localPart)) {
    return {
      valid: false,
      error: 'Invalid email: only lowercase letters and numbers allowed before @ (no special characters)',
    };
  }
  if (!/^[a-z0-9-]+(\.[a-z0-9-]+)*\.[a-z]{2,}$/.test(domain)) {
    return { valid: false, error: 'Invalid email: domain name must have a valid extension (e.g. gmail.com)' };
  }

  return { valid: true, value: email };
}

export function validateStrongPassword(
  password: string
): { valid: true } | { valid: false; error: string } {
  if (password.length < 8) {
    return { valid: false, error: 'Invalid password: minimum 8 characters required' };
  }
  if (!/^[a-zA-Z_]/.test(password)) {
    return {
      valid: false,
      error: 'Invalid password: must start with a letter (A-Z, a-z) or underscore (_), not a number or symbol',
    };
  }
  if (!/[A-Z]/.test(password)) {
    return { valid: false, error: 'Invalid password: include at least 1 uppercase letter (A-Z)' };
  }
  if (!/[a-z]/.test(password)) {
    return { valid: false, error: 'Invalid password: include at least 1 lowercase letter (a-z)' };
  }
  if (!/[0-9]/.test(password)) {
    return { valid: false, error: 'Invalid password: include at least 1 number (0-9)' };
  }
  if (!/[^a-zA-Z0-9\s]/.test(password)) {
    return { valid: false, error: 'Invalid password: include at least 1 special character (e.g. @, #, $, !)' };
  }
  return { valid: true };
}
