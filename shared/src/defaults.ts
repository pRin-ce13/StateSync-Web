import type { WorkspaceSnapshotPayload } from './schema.js';

export function createDefaultSnapshot(overrides?: Partial<WorkspaceSnapshotPayload>): WorkspaceSnapshotPayload {
  return {
    name: 'Q4 Revenue & Resilience Telemetry',
    description: 'Cross-region checkout health, conversion funnel, and SLA budget tracking workspace.',
    currentRoute: '/studio',
    workflowStep: 1,
    formValues: {
      projectOwner: 'Aarav Patel',
      environment: 'staging',
      layoutDensity: 'comfortable',
      refreshIntervalSec: 30,
      targetLaunchDate: '2026-12-15',
      currency: 'USD',
      budgetLimitUsd: 12500,
      publicSummary: 'Tracking checkout conversion lift and p95 API latency across edge regions prior to Q4 rollout.',
    },
    unsavedNotes:
      'Draft checklist:\n- Confirm eu-west latency alert threshold before Friday review.\n- Compare ROI impact if conversion lifts from 3.4% to 4.1%.',
    widgets: [
      { id: 'w-kpi', type: 'kpi_metric', title: 'Active Checkout Sessions', enabled: true, order: 0, span: '1', threshold: 99.5 },
      { id: 'w-traffic', type: 'traffic_chart', title: 'Regional Request Volume', enabled: true, order: 1, span: '2' },
      { id: 'w-funnel', type: 'conversion_funnel', title: 'Checkout Funnel Drop-off', enabled: true, order: 2, span: '1' },
      { id: 'w-latency', type: 'latency_gauge', title: 'Edge p95 Latency (ms)', enabled: true, order: 3, span: '1', threshold: 180 },
      { id: 'w-alerts', type: 'alerts_feed', title: 'Live Incident & Sync Feed', enabled: false, order: 4, span: '1' },
      { id: 'w-roi', type: 'roi_summary', title: 'Projected Net ROI', enabled: true, order: 5, span: '1' },
    ],
    filters: {
      dateRange: '7d',
      region: 'global',
      severity: 'all',
      searchQuery: '',
      sortBy: 'impact',
    },
    calculator: {
      monthlyVisitors: 45000,
      conversionRatePct: 3.4,
      avgOrderValueUsd: 68,
      infraCostMonthlyUsd: 4200,
    },
    uiSelection: {
      activePanel: 'editor',
      selectedWidgetId: 'w-kpi',
      inspectorOpen: true,
      sidebarCollapsed: false,
    },
    publishChecklist: {
      dataSourcesVerified: true,
      stakeholderSignoff: false,
      alertsConfigured: false,
    },
    isPublished: false,
    publishedAt: null,
    ...overrides,
  };
}
