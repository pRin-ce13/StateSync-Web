import { z } from 'zod';

export const WORKFLOW_STEPS = [
  { step: 1, key: 'setup', label: 'Project Setup', description: 'Define workspace identity, owner, and target environment.' },
  { step: 2, key: 'dashboard', label: 'Dashboard Configuration', description: 'Configure layout density, refresh cadence, and summary.' },
  { step: 3, key: 'components', label: 'Component Selection', description: 'Select, reorder, and customize dashboard widgets.' },
  { step: 4, key: 'filters', label: 'Data & Filters', description: 'Tune active filters, query scope, and ROI projections.' },
  { step: 5, key: 'review', label: 'Review & Publish', description: 'Verify checklist items before final publication.' },
] as const;

export type WorkflowStepNumber = 1 | 2 | 3 | 4 | 5;

export type SyncStatus =
  | 'idle'
  | 'saving_local'
  | 'saved_local'
  | 'syncing'
  | 'synced'
  | 'offline'
  | 'conflict'
  | 'error';

export const DashboardWidgetSchema = z.object({
  id: z.string().min(1),
  type: z.enum(['kpi_metric', 'traffic_chart', 'conversion_funnel', 'latency_gauge', 'alerts_feed', 'roi_summary']),
  title: z.string().min(1).max(120),
  enabled: z.boolean(),
  order: z.number().int().min(0),
  span: z.enum(['1', '2']).default('1'),
  threshold: z.number().optional(),
});

export type DashboardWidget = z.infer<typeof DashboardWidgetSchema>;

export const CurrencyCodeSchema = z.enum(['USD', 'INR', 'EUR', 'GBP']);
export type CurrencyCode = z.infer<typeof CurrencyCodeSchema>;

export const FormValuesSchema = z.object({
  projectOwner: z.string().max(120),
  environment: z.enum(['development', 'staging', 'production']).default('development'),
  layoutDensity: z.enum(['compact', 'comfortable', 'spacious']),
  refreshIntervalSec: z.number().int().min(5).max(3600),
  targetLaunchDate: z.string().max(40),
  currency: CurrencyCodeSchema.default('USD'),
  budgetLimitUsd: z.number().min(0).max(10_000_000),
  publicSummary: z.string().max(2000),
});

export type FormValues = z.infer<typeof FormValuesSchema>;

export const FiltersStateSchema = z.object({
  dateRange: z.enum(['24h', '7d', '30d', '90d']),
  region: z.enum(['global', 'us-east', 'eu-west', 'ap-south']),
  severity: z.enum(['all', 'warnings', 'critical']),
  searchQuery: z.string().max(200),
  sortBy: z.enum(['updated', 'impact', 'latency']),
});

export type FiltersState = z.infer<typeof FiltersStateSchema>;

export const CalculatorStateSchema = z.object({
  monthlyVisitors: z.number().min(0).max(100_000_000),
  conversionRatePct: z.number().min(0).max(100),
  avgOrderValueUsd: z.number().min(0).max(100_000),
  infraCostMonthlyUsd: z.number().min(0).max(1_000_000),
});

export type CalculatorState = z.infer<typeof CalculatorStateSchema>;

export const UiSelectionSchema = z.object({
  activePanel: z.enum(['editor', 'preview', 'notes', 'calculator']),
  selectedWidgetId: z.string().nullable(),
  inspectorOpen: z.boolean(),
  sidebarCollapsed: z.boolean(),
});

export type UiSelection = z.infer<typeof UiSelectionSchema>;

export const PublishChecklistSchema = z.object({
  dataSourcesVerified: z.boolean(),
  stakeholderSignoff: z.boolean(),
  alertsConfigured: z.boolean(),
});

export type PublishChecklist = z.infer<typeof PublishChecklistSchema>;

/**
 * Complete operational working state captured and synchronized by StateSync Web.
 * Note: Application state (workflow, forms, notes, widgets, filters, calculator)
 * is separated cleanly from transient sync/UI indicators.
 */
export const WorkspaceSnapshotPayloadSchema = z.object({
  name: z.string().min(1).max(140),
  description: z.string().max(1000),
  currentRoute: z.string().min(1).max(200),
  workflowStep: z.union([z.literal(1), z.literal(2), z.literal(3), z.literal(4), z.literal(5)]),
  formValues: FormValuesSchema,
  unsavedNotes: z.string().max(10000),
  widgets: z.array(DashboardWidgetSchema).max(20),
  filters: FiltersStateSchema,
  calculator: CalculatorStateSchema,
  uiSelection: UiSelectionSchema,
  publishChecklist: PublishChecklistSchema,
  isPublished: z.boolean(),
  publishedAt: z.string().nullable(),
});

export type WorkspaceSnapshotPayload = z.infer<typeof WorkspaceSnapshotPayloadSchema>;

export const SyncRequestSchema = z.object({
  baseVersion: z.number().int().min(0),
  deviceId: z.string().min(1).max(120),
  deviceName: z.string().min(1).max(120),
  clientUpdatedAt: z.string().min(1),
  snapshot: WorkspaceSnapshotPayloadSchema,
  forceOverwrite: z.boolean().optional(),
  summary: z.string().max(240).optional(),
});

export type SyncRequest = z.infer<typeof SyncRequestSchema>;

export interface WorkspaceRecord {
  id: string;
  userId: string;
  name: string;
  description: string;
  isDemo: boolean;
  currentVersion: number;
  lastDeviceId: string;
  lastDeviceName: string;
  updatedAt: string;
  createdAt: string;
  snapshot: WorkspaceSnapshotPayload;
}

export interface StateVersionRecord {
  id: string;
  workspaceId: string;
  version: number;
  deviceId: string;
  deviceName: string;
  source: 'cloud' | 'local';
  summary: string;
  createdAt: string;
  snapshot: WorkspaceSnapshotPayload;
}

export interface DeviceSession {
  deviceId: string;
  deviceName: string;
  userId: string;
  lastSeenAt: string;
  activeWorkspaceId: string | null;
  status: 'online' | 'offline';
}

export interface FieldDiff {
  field: keyof WorkspaceSnapshotPayload;
  label: string;
  baseValue: unknown;
  localValue: unknown;
  cloudValue: unknown;
  status: 'unchanged' | 'local_only' | 'cloud_only' | 'both_same' | 'conflict';
}

export interface ConflictPayload {
  workspaceId: string;
  baseVersion: number;
  cloudVersion: number;
  cloudDeviceId: string;
  cloudDeviceName: string;
  cloudUpdatedAt: string;
  cloudSnapshot: WorkspaceSnapshotPayload;
  localSnapshot: WorkspaceSnapshotPayload;
  baseSnapshot: WorkspaceSnapshotPayload | null;
  diffs: FieldDiff[];
}
