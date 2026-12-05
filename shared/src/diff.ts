import type { CalculatorState, CurrencyCode, FieldDiff, WorkspaceSnapshotPayload } from './schema.js';

export const CURRENCY_META: Record<CurrencyCode, { symbol: string; label: string }> = {
  USD: { symbol: '$', label: 'USD ($)' },
  INR: { symbol: '₹', label: 'INR (₹)' },
  EUR: { symbol: '€', label: 'EUR (€)' },
  GBP: { symbol: '£', label: 'GBP (£)' },
};

export function formatCurrency(amount: number, currency: CurrencyCode = 'USD'): string {
  const symbol = CURRENCY_META[currency]?.symbol ?? '$';
  return `${symbol}${amount.toLocaleString()}`;
}

export const FIELD_LABELS: Record<keyof WorkspaceSnapshotPayload, string> = {
  name: 'Workspace Title',
  description: 'Workspace Description',
  currentRoute: 'Active Route',
  workflowStep: 'Workflow Stage',
  formValues: 'Configuration Form',
  unsavedNotes: 'Unsaved Notes',
  widgets: 'Selected Widgets & Layout',
  filters: 'Data & Query Filters',
  calculator: 'ROI Calculator Inputs',
  uiSelection: 'Active Panel & UI Selection',
  publishChecklist: 'Review Checklist',
  isPublished: 'Publish Status',
  publishedAt: 'Published Timestamp',
};

function deepEqual(a: unknown, b: unknown): boolean {
  if (Object.is(a, b)) return true;
  if (typeof a !== typeof b || a === null || b === null) return false;
  if (typeof a !== 'object') return false;

  if (Array.isArray(a) || Array.isArray(b)) {
    if (!Array.isArray(a) || !Array.isArray(b) || a.length !== b.length) return false;
    return a.every((item, idx) => deepEqual(item, b[idx]));
  }

  const keysA = Object.keys(a as Record<string, unknown>);
  const keysB = Object.keys(b as Record<string, unknown>);
  if (keysA.length !== keysB.length) return false;

  return keysA.every(
    (key) =>
      Object.prototype.hasOwnProperty.call(b, key) &&
      deepEqual((a as Record<string, unknown>)[key], (b as Record<string, unknown>)[key])
  );
}

function stableEqual(a: unknown, b: unknown): boolean {
  return deepEqual(a, b);
}

export { deepEqual };

/**
 * Computes field-level differences between local edits, current cloud state,
 * and (when available) the common ancestor snapshot at baseVersion.
 *
 * Strategy:
 * - If baseSnapshot exists (3-way comparison):
 *   - Only local changed -> safe to keep local ('local_only')
 *   - Only cloud changed -> safe to accept cloud ('cloud_only')
 *   - Both changed identically -> 'both_same'
 *   - Both changed differently -> true 'conflict' requiring user choice
 * - If baseSnapshot is missing (2-way fallback):
 *   - Any difference between local and cloud is marked 'conflict' so nothing is silently lost.
 */
export function computeStateDiffs(
  local: WorkspaceSnapshotPayload,
  cloud: WorkspaceSnapshotPayload,
  base: WorkspaceSnapshotPayload | null
): FieldDiff[] {
  const fields = Object.keys(FIELD_LABELS) as Array<keyof WorkspaceSnapshotPayload>;

  return fields.map((field) => {
    const localVal = local[field];
    const cloudVal = cloud[field];
    const baseVal = base ? base[field] : undefined;

    if (stableEqual(localVal, cloudVal)) {
      const changedFromBase = base ? !stableEqual(localVal, baseVal) : false;
      return {
        field,
        label: FIELD_LABELS[field],
        baseValue: baseVal,
        localValue: localVal,
        cloudValue: cloudVal,
        status: changedFromBase ? 'both_same' : 'unchanged',
      };
    }

    if (!base) {
      return {
        field,
        label: FIELD_LABELS[field],
        baseValue: undefined,
        localValue: localVal,
        cloudValue: cloudVal,
        status: 'conflict',
      };
    }

    const localChanged = !stableEqual(localVal, baseVal);
    const cloudChanged = !stableEqual(cloudVal, baseVal);

    if (localChanged && !cloudChanged) {
      return {
        field,
        label: FIELD_LABELS[field],
        baseValue: baseVal,
        localValue: localVal,
        cloudValue: cloudVal,
        status: 'local_only',
      };
    }

    if (!localChanged && cloudChanged) {
      return {
        field,
        label: FIELD_LABELS[field],
        baseValue: baseVal,
        localValue: localVal,
        cloudValue: cloudVal,
        status: 'cloud_only',
      };
    }

    return {
      field,
      label: FIELD_LABELS[field],
      baseValue: baseVal,
      localValue: localVal,
      cloudValue: cloudVal,
      status: 'conflict',
    };
  });
}

/**
 * Performs a safe 3-way merge for non-conflicting fields, letting the caller
 * specify how each conflicting field should be resolved ('local' or 'cloud').
 */
export function mergeSnapshots(
  local: WorkspaceSnapshotPayload,
  cloud: WorkspaceSnapshotPayload,
  base: WorkspaceSnapshotPayload | null,
  conflictChoices: Partial<Record<keyof WorkspaceSnapshotPayload, 'local' | 'cloud'>> = {}
): WorkspaceSnapshotPayload {
  const diffs = computeStateDiffs(local, cloud, base);
  const merged = { ...cloud } as Record<string, unknown>;

  for (const diff of diffs) {
    if (diff.status === 'local_only' || diff.status === 'both_same' || diff.status === 'unchanged') {
      merged[diff.field] = local[diff.field];
    } else if (diff.status === 'cloud_only') {
      merged[diff.field] = cloud[diff.field];
    } else if (diff.status === 'conflict') {
      const choice = conflictChoices[diff.field] ?? 'local';
      merged[diff.field] = choice === 'local' ? local[diff.field] : cloud[diff.field];
    }
  }

  return merged as WorkspaceSnapshotPayload;
}

export function computeCalculatorMetrics(calc: CalculatorState) {
  const conversions = Math.round(calc.monthlyVisitors * (calc.conversionRatePct / 100));
  const grossRevenueUsd = Math.round(conversions * calc.avgOrderValueUsd);
  const netProfitUsd = Math.round(grossRevenueUsd - calc.infraCostMonthlyUsd);
  const roiPct =
    calc.infraCostMonthlyUsd > 0
      ? Number((((grossRevenueUsd - calc.infraCostMonthlyUsd) / calc.infraCostMonthlyUsd) * 100).toFixed(1))
      : 0;

  return {
    conversions,
    grossRevenueUsd,
    netProfitUsd,
    roiPct,
  };
}
