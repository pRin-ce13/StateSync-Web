import { useEffect, useMemo, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  History,
  RefreshCw,
  Wifi,
  WifiOff,
} from 'lucide-react';
import {
  computeCalculatorMetrics,
  CURRENCY_META,
  formatCurrency,
  WORKFLOW_STEPS,
  type CurrencyCode,
  type DashboardWidget,
  type WorkflowStepNumber,
} from '@statesync/shared';
import { useAuthStore } from '../../store/authStore';
import { useWorkspaceStore } from '../../store/workspaceStore';
import { Badge, Button, Card, SyncStatusBadge, ValidatedNumberInput } from '../../components/ui';
import { RecoveryBanner } from '../recovery/RecoveryBanner';
import { ConflictModal } from '../conflicts/ConflictModal';
import { VersionHistoryDrawer } from '../history/VersionHistoryDrawer';

export function WorkspaceStudioPage() {
  const { workspaceId } = useParams<{ workspaceId: string }>();
  const navigate = useNavigate();
  const { deviceName } = useAuthStore();

  const {
    activeWorkspace,
    draft,
    baseVersion,
    syncStatus,
    lastSavedLocalAt,
    lastSyncedAt,
    queuedCount,
    isOnline,
    simulatedOffline,
    loadingWorkspace,
    error,
    recoveryNotice,
    activeConflict,
    versions,
    openWorkspace,
    updateDraft,
    flushLocalDraftNow,
    syncNow,
    toggleSimulatedOffline,
    dismissRecoveryNotice,
    resolveConflict,
    clearConflict,
    restoreVersion,
    clearOldHistory,
  } = useWorkspaceStore();

  const [historyOpen, setHistoryOpen] = useState(false);

  useEffect(() => {
    if (workspaceId) {
      void openWorkspace(workspaceId);
    }
  }, [workspaceId, openWorkspace]);

  useEffect(() => {
    const handleFlush = () => {
      void flushLocalDraftNow();
    };
    const handleVisibility = () => {
      if (document.visibilityState === 'hidden') {
        void flushLocalDraftNow();
      }
    };
    window.addEventListener('pagehide', handleFlush);
    document.addEventListener('visibilitychange', handleVisibility);
    return () => {
      window.removeEventListener('pagehide', handleFlush);
      document.removeEventListener('visibilitychange', handleVisibility);
    };
  }, [flushLocalDraftNow]);

  const calcMetrics = useMemo(() => {
    if (!draft) return null;
    return computeCalculatorMetrics(draft.calculator);
  }, [draft]);

  if (loadingWorkspace && !draft) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-zinc-50 text-sm text-zinc-600">
        Restoring workspace…
      </div>
    );
  }

  if (!draft || !activeWorkspace) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-3 bg-zinc-50 p-6 text-zinc-700">
        <p className="text-sm">{error ?? 'Workspace not found or not cached offline.'}</p>
        <Button variant="secondary" onClick={() => navigate('/dashboard')}>
          Back to Dashboard
        </Button>
      </div>
    );
  }

  const moveWidget = (index: number, direction: -1 | 1) => {
    const target = index + direction;
    if (target < 0 || target >= draft.widgets.length) return;
    updateDraft((prev) => {
      const next = [...prev.widgets].sort((a, b) => a.order - b.order);
      const [moved] = next.splice(index, 1);
      next.splice(target, 0, moved);
      return {
        ...prev,
        widgets: next.map((w, idx) => ({ ...w, order: idx })),
      };
    });
  };

  const updateWidget = (id: string, patch: Partial<DashboardWidget>) => {
    updateDraft((prev) => ({
      ...prev,
      widgets: prev.widgets.map((w) => (w.id === id ? { ...w, ...patch } : w)),
    }));
  };

  const LEGACY_TITLE_MAP: Record<string, string> = {
    'Edge p95 Latency (ms)': 'Page Load Speed (ms)',
    'Checkout Funnel Drop-off': 'Checkout Conversion Rate',
  };
  const displayWidgetTitle = (title: string) => LEGACY_TITLE_MAP[title] ?? title;

  const sortedWidgets = [...draft.widgets]
    .filter((w) => w.type !== 'alerts_feed')
    .sort((a, b) => a.order - b.order);
  const enabledWidgets = sortedWidgets.filter((w) => w.enabled);
  const currency: CurrencyCode = draft.formValues.currency ?? 'USD';
  const currencySymbol = CURRENCY_META[currency].symbol;

  const setStep = (step: WorkflowStepNumber) => {
    updateDraft((prev) => ({
      ...prev,
      workflowStep: step,
      currentRoute: `/studio/${activeWorkspace.id}?step=${step}`,
    }));
  };

  const handlePublish = () => {
    updateDraft((prev) => ({
      ...prev,
      isPublished: true,
      publishedAt: new Date().toISOString(),
    }));
    setTimeout(() => {
      void syncNow({ summary: `Published workspace from ${deviceName}` });
    }, 350);
  };

  return (
    <div className="min-h-screen bg-zinc-50 text-zinc-900">
      <header className="sticky top-0 z-30 border-b border-zinc-200 bg-white">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <div className="flex items-center gap-3">
            <Button variant="ghost" size="sm" onClick={() => navigate('/dashboard')}>
              <ArrowLeft className="h-4 w-4" />
              Back
            </Button>
            <div className="h-4 w-px bg-zinc-200" />
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="text-sm font-semibold text-zinc-900 sm:text-base">{draft.name}</h1>
                <span className="font-mono text-xs text-zinc-500">v{baseVersion}</span>
                {draft.isPublished && <Badge tone="emerald">Published</Badge>}
              </div>
              <div className="flex flex-wrap items-center gap-3 text-xs text-zinc-500">
                <span>{deviceName}</span>
                {lastSavedLocalAt && <span>Local: {new Date(lastSavedLocalAt).toLocaleTimeString()}</span>}
                {lastSyncedAt && <span>Synced: {new Date(lastSyncedAt).toLocaleTimeString()}</span>}
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <SyncStatusBadge status={isOnline ? syncStatus : 'offline'} queuedCount={queuedCount} />

            <Button
              variant={simulatedOffline ? 'amber' : 'secondary'}
              size="sm"
              onClick={toggleSimulatedOffline}
              title="Toggle offline queue mode"
            >
              {isOnline ? <Wifi className="h-3.5 w-3.5" /> : <WifiOff className="h-3.5 w-3.5" />}
              {simulatedOffline ? 'Reconnect' : 'Go Offline'}
            </Button>

            <Button variant="secondary" size="sm" onClick={() => void syncNow()} disabled={!isOnline}>
              <RefreshCw className="h-3.5 w-3.5" />
              Sync
            </Button>

            <Button variant="secondary" size="sm" onClick={() => setHistoryOpen(true)}>
              <History className="h-3.5 w-3.5" />
              History ({versions.length})
            </Button>
          </div>
        </div>

        <div className="border-t border-zinc-200 bg-zinc-50/70">
          <div className="mx-auto flex max-w-7xl items-center gap-1 overflow-x-auto px-4 py-2 sm:px-6">
            {WORKFLOW_STEPS.map((s) => {
              const active = draft.workflowStep === s.step;
              return (
                <button
                  key={s.step}
                  type="button"
                  onClick={() => setStep(s.step)}
                  className={`shrink-0 rounded-md px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
                    active
                      ? 'bg-zinc-900 text-white'
                      : 'text-zinc-600 hover:bg-zinc-200/70 hover:text-zinc-900'
                  }`}
                >
                  {s.step}. {s.label}
                </button>
              );
            })}
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-7xl space-y-5 px-4 py-6 sm:px-6">
        {recoveryNotice && <RecoveryBanner notice={recoveryNotice} onDismiss={dismissRecoveryNotice} />}

        {error && (
          <div className="rounded-md border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">{error}</div>
        )}

        <div className="grid gap-6 lg:grid-cols-12">
          <div className="lg:col-span-7">
            <Card className="p-5">
              <div className="mb-5 border-b border-zinc-200 pb-3.5">
                <p className="text-xs font-medium text-zinc-500">Step {draft.workflowStep} of 5</p>
                <h2 className="mt-0.5 text-base font-semibold text-zinc-900">
                  {WORKFLOW_STEPS[draft.workflowStep - 1].label}
                </h2>
                <p className="text-sm text-zinc-500">{WORKFLOW_STEPS[draft.workflowStep - 1].description}</p>
              </div>

              {draft.workflowStep === 1 && (
                <div className="space-y-4">
                  <div>
                    <label className="block text-xs font-medium text-zinc-700" htmlFor="studio-title">
                      Workspace Title
                    </label>
                    <input
                      id="studio-title"
                      type="text"
                      value={draft.name}
                      placeholder="e.g. Q4 Store Metrics"
                      onChange={(e) => updateDraft((p) => ({ ...p, name: e.target.value }))}
                      aria-invalid={draft.name.trim().length === 0}
                      className={`mt-1 w-full rounded-md border bg-white px-3 py-2 text-sm text-zinc-900 focus:outline-none ${
                        draft.name.trim().length === 0
                          ? 'border-red-500 focus:border-red-600'
                          : 'border-zinc-300 focus:border-zinc-500'
                      }`}
                    />
                    {draft.name.trim().length === 0 && (
                      <p role="alert" className="mt-1 text-xs font-medium text-red-600">
                        Invalid input: workspace title cannot be empty
                      </p>
                    )}
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-zinc-700" htmlFor="studio-desc">
                      Description
                    </label>
                    <textarea
                      id="studio-desc"
                      rows={2}
                      value={draft.description}
                      placeholder="e.g. Track monthly visitors, sales, and page speed"
                      onChange={(e) => updateDraft((p) => ({ ...p, description: e.target.value }))}
                      className="mt-1 w-full rounded-md border border-zinc-300 bg-white px-3 py-2 text-sm text-zinc-900 focus:border-zinc-500 focus:outline-none"
                    />
                  </div>
                  <div className="grid gap-4 sm:grid-cols-2">
                    <div>
                      <label className="block text-xs font-medium text-zinc-700" htmlFor="studio-owner">
                        Project Owner
                      </label>
                      <input
                        id="studio-owner"
                        type="text"
                        value={draft.formValues.projectOwner}
                        placeholder="e.g. Aarav Patel"
                        onChange={(e) =>
                          updateDraft((p) => ({
                            ...p,
                            formValues: { ...p.formValues, projectOwner: e.target.value },
                          }))
                        }
                        className="mt-1 w-full rounded-md border border-zinc-300 bg-white px-3 py-2 text-sm text-zinc-900 focus:border-zinc-500 focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-zinc-700" htmlFor="studio-date">
                        Target Launch Date
                      </label>
                      <input
                        id="studio-date"
                        type="date"
                        value={draft.formValues.targetLaunchDate}
                        onChange={(e) =>
                          updateDraft((p) => ({
                            ...p,
                            formValues: { ...p.formValues, targetLaunchDate: e.target.value },
                          }))
                        }
                        className="mt-1 w-full rounded-md border border-zinc-300 bg-white px-3 py-2 text-sm text-zinc-900 focus:border-zinc-500 focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-zinc-700" htmlFor="studio-currency">
                        Currency
                      </label>
                      <select
                        id="studio-currency"
                        value={currency}
                        onChange={(e) =>
                          updateDraft((p) => ({
                            ...p,
                            formValues: {
                              ...p.formValues,
                              currency: e.target.value as CurrencyCode,
                            },
                          }))
                        }
                        className="mt-1 w-full rounded-md border border-zinc-300 bg-white px-3 py-2 text-sm text-zinc-900 focus:border-zinc-500 focus:outline-none"
                      >
                        {(Object.keys(CURRENCY_META) as CurrencyCode[]).map((code) => (
                          <option key={code} value={code}>
                            {CURRENCY_META[code].label}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-zinc-700" htmlFor="studio-budget">
                        Monthly Budget ({currencySymbol})
                      </label>
                      <ValidatedNumberInput
                        id="studio-budget"
                        value={draft.formValues.budgetLimitUsd}
                        min={0}
                        max={10_000_000}
                        allowDecimal={false}
                        placeholder="e.g. 10000"
                        onValidChange={(val) =>
                          updateDraft((p) => ({
                            ...p,
                            formValues: { ...p.formValues, budgetLimitUsd: val },
                          }))
                        }
                        className="mt-1"
                      />
                    </div>
                  </div>
                </div>
              )}

              {draft.workflowStep === 2 && (
                <div className="space-y-5">
                  <div>
                    <label className="block text-xs font-medium text-zinc-700">Card Spacing</label>
                    <p className="mt-0.5 text-xs text-zinc-500">
                      Choose how tightly dashboard cards sit together in Live Preview.
                    </p>
                    <div className="mt-2 grid grid-cols-3 gap-2">
                      {(['compact', 'comfortable', 'spacious'] as const).map((density) => (
                        <button
                          key={density}
                          type="button"
                          onClick={() =>
                            updateDraft((p) => ({
                              ...p,
                              formValues: { ...p.formValues, layoutDensity: density },
                            }))
                          }
                          className={`rounded-md border px-3 py-2 text-sm font-medium capitalize cursor-pointer ${
                            draft.formValues.layoutDensity === density
                              ? 'border-zinc-900 bg-zinc-900 text-white'
                              : 'border-zinc-300 bg-white text-zinc-700 hover:bg-zinc-50'
                          }`}
                        >
                          {density}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-zinc-700">Auto-Refresh Speed</label>
                    <p className="mt-0.5 text-xs text-zinc-500">
                      How often the dashboard updates its live numbers.
                    </p>
                    <div className="mt-2 grid grid-cols-5 gap-2">
                      {(
                        [
                          [5, '5s (Live)'],
                          [15, '15s'],
                          [30, '30s'],
                          [60, '1m'],
                          [300, '5m'],
                        ] as const
                      ).map(([seconds, label]) => (
                        <button
                          key={seconds}
                          type="button"
                          onClick={() =>
                            updateDraft((p) => ({
                              ...p,
                              formValues: { ...p.formValues, refreshIntervalSec: seconds },
                            }))
                          }
                          className={`rounded-md border px-2 py-2 text-xs font-medium cursor-pointer ${
                            draft.formValues.refreshIntervalSec === seconds
                              ? 'border-zinc-900 bg-zinc-900 text-white'
                              : 'border-zinc-300 bg-white text-zinc-700 hover:bg-zinc-50'
                          }`}
                        >
                          {label}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              )}

              {draft.workflowStep === 3 && (
                <div className="space-y-2.5">
                  <p className="text-xs text-zinc-500">
                    Check cards to show them in Live Preview, toggle width (Half / Wide), or reorder with ↑ ↓.
                  </p>
                  {sortedWidgets
                    .filter((w) => w.type !== 'alerts_feed')
                    .map((w, idx, visibleList) => {
                      const isSelected = draft.uiSelection.selectedWidgetId === w.id;
                      const actualIdx = sortedWidgets.findIndex((item) => item.id === w.id);
                      return (
                        <div
                          key={w.id}
                          onClick={() =>
                            updateDraft((p) => ({
                              ...p,
                              uiSelection: { ...p.uiSelection, selectedWidgetId: w.id },
                            }))
                          }
                          className={`rounded-md border p-3 cursor-pointer ${
                            isSelected ? 'border-zinc-900 bg-zinc-50' : 'border-zinc-200 bg-white hover:border-zinc-300'
                          }`}
                        >
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <div className="flex items-center gap-2.5">
                              <input
                                type="checkbox"
                                checked={w.enabled}
                                aria-label={`Toggle ${w.title}`}
                                onChange={(e) => {
                                  e.stopPropagation();
                                  updateWidget(w.id, { enabled: e.target.checked });
                                }}
                                className="h-4 w-4 rounded accent-zinc-900"
                              />
                              <input
                                type="text"
                                value={displayWidgetTitle(w.title)}
                                onClick={(e) => e.stopPropagation()}
                                onChange={(e) => updateWidget(w.id, { title: e.target.value })}
                                className="rounded border border-transparent bg-transparent px-1.5 py-0.5 text-sm font-medium text-zinc-900 hover:border-zinc-300 focus:border-zinc-500 focus:bg-white focus:outline-none"
                              />
                            </div>

                            <div className="flex items-center gap-1" onClick={(e) => e.stopPropagation()}>
                              <button
                                type="button"
                                onClick={() => updateWidget(w.id, { span: w.span === '1' ? '2' : '1' })}
                                className="rounded border border-zinc-300 bg-white px-2 py-1 text-xs text-zinc-700 hover:bg-zinc-50 cursor-pointer"
                              >
                                {w.span === '2' ? 'Wide' : 'Half'}
                              </button>
                              <button
                                type="button"
                                disabled={idx === 0}
                                onClick={() => moveWidget(actualIdx, -1)}
                                aria-label={`Move ${w.title} up`}
                                className="rounded border border-zinc-300 bg-white p-1 text-zinc-600 hover:bg-zinc-50 disabled:opacity-40 cursor-pointer"
                              >
                                <ArrowUp className="h-3.5 w-3.5" />
                              </button>
                              <button
                                type="button"
                                disabled={idx === visibleList.length - 1}
                                onClick={() => moveWidget(actualIdx, 1)}
                                aria-label={`Move ${w.title} down`}
                              className="rounded border border-zinc-300 bg-white p-1 text-zinc-600 hover:bg-zinc-50 disabled:opacity-40 cursor-pointer"
                            >
                              <ArrowDown className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}

              {draft.workflowStep === 4 && (
                <div className="space-y-5">
                  <p className="text-xs text-zinc-500">
                    Filter which data your dashboard cards display.
                  </p>
                  <div className="grid gap-4 sm:grid-cols-2">
                    <div>
                      <label className="block text-xs font-medium text-zinc-700" htmlFor="filter-range">
                        Date Window
                      </label>
                      <select
                        id="filter-range"
                        value={draft.filters.dateRange}
                        onChange={(e) =>
                          updateDraft((p) => ({
                            ...p,
                            filters: { ...p.filters, dateRange: e.target.value as typeof p.filters.dateRange },
                          }))
                        }
                        className="mt-1 w-full rounded-md border border-zinc-300 bg-white px-3 py-2 text-sm text-zinc-900 focus:border-zinc-500 focus:outline-none"
                      >
                        <option value="24h">Last 24 Hours</option>
                        <option value="7d">Last 7 Days</option>
                        <option value="30d">Last 30 Days</option>
                        <option value="90d">Last 90 Days</option>
                      </select>
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-zinc-700" htmlFor="filter-region">
                        Region
                      </label>
                      <select
                        id="filter-region"
                        value={draft.filters.region}
                        onChange={(e) =>
                          updateDraft((p) => ({
                            ...p,
                            filters: { ...p.filters, region: e.target.value as typeof p.filters.region },
                          }))
                        }
                        className="mt-1 w-full rounded-md border border-zinc-300 bg-white px-3 py-2 text-sm text-zinc-900 focus:border-zinc-500 focus:outline-none"
                      >
                        <option value="global">Global</option>
                        <option value="us-east">US-East</option>
                        <option value="eu-west">EU-West</option>
                        <option value="ap-south">AP-South (Mumbai)</option>
                      </select>
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-zinc-700" htmlFor="filter-severity">
                        Alert Level
                      </label>
                      <select
                        id="filter-severity"
                        value={draft.filters.severity}
                        onChange={(e) =>
                          updateDraft((p) => ({
                            ...p,
                            filters: { ...p.filters, severity: e.target.value as typeof p.filters.severity },
                          }))
                        }
                        className="mt-1 w-full rounded-md border border-zinc-300 bg-white px-3 py-2 text-sm text-zinc-900 focus:border-zinc-500 focus:outline-none"
                      >
                        <option value="all">All Events</option>
                        <option value="warnings">Warnings &amp; Critical</option>
                        <option value="critical">Critical Only</option>
                      </select>
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-zinc-700" htmlFor="filter-search">
                        Search Query
                      </label>
                      <input
                        id="filter-search"
                        type="text"
                        placeholder="e.g. mobile checkout"
                        value={draft.filters.searchQuery}
                        onChange={(e) =>
                          updateDraft((p) => ({
                            ...p,
                            filters: { ...p.filters, searchQuery: e.target.value },
                          }))
                        }
                        className="mt-1 w-full rounded-md border border-zinc-300 bg-white px-3 py-2 text-sm text-zinc-900 focus:border-zinc-500 focus:outline-none"
                      />
                    </div>
                  </div>

                  <div className="rounded-md border border-zinc-200 bg-zinc-50 p-4">
                    <h3 className="text-xs font-semibold uppercase tracking-wide text-zinc-700">
                      Profit &amp; ROI Estimator
                    </h3>
                    <p className="mt-0.5 text-xs text-zinc-500">
                      Test traffic and conversion numbers—your inputs stay saved even offline.
                    </p>
                    <div className="mt-3 grid gap-3 sm:grid-cols-2">
                      <div>
                        <label className="block text-xs text-zinc-600" htmlFor="calc-visitors">
                          Monthly Visitors
                        </label>
                        <ValidatedNumberInput
                          id="calc-visitors"
                          value={draft.calculator.monthlyVisitors}
                          min={0}
                          max={100_000_000}
                          allowDecimal={false}
                          placeholder="e.g. 10000"
                          onValidChange={(val) =>
                            updateDraft((p) => ({
                              ...p,
                              calculator: { ...p.calculator, monthlyVisitors: val },
                            }))
                          }
                          className="mt-1 px-2.5 py-1.5"
                        />
                      </div>
                      <div>
                        <label className="block text-xs text-zinc-600" htmlFor="calc-conversion">
                          Conversion Rate (%)
                        </label>
                        <ValidatedNumberInput
                          id="calc-conversion"
                          value={draft.calculator.conversionRatePct}
                          min={0}
                          max={100}
                          allowDecimal={true}
                          placeholder="e.g. 3.5"
                          onValidChange={(val) =>
                            updateDraft((p) => ({
                              ...p,
                              calculator: { ...p.calculator, conversionRatePct: val },
                            }))
                          }
                          className="mt-1 px-2.5 py-1.5"
                        />
                      </div>
                      <div>
                        <label className="block text-xs text-zinc-600" htmlFor="calc-aov">
                          Avg Order Value ({currencySymbol})
                        </label>
                        <ValidatedNumberInput
                          id="calc-aov"
                          value={draft.calculator.avgOrderValueUsd}
                          min={0}
                          max={100_000}
                          allowDecimal={true}
                          placeholder="e.g. 500"
                          onValidChange={(val) =>
                            updateDraft((p) => ({
                              ...p,
                              calculator: { ...p.calculator, avgOrderValueUsd: val },
                            }))
                          }
                          className="mt-1 px-2.5 py-1.5"
                        />
                      </div>
                      <div>
                        <label className="block text-xs text-zinc-600" htmlFor="calc-cost">
                          Server &amp; Tool Cost / Month ({currencySymbol})
                        </label>
                        <ValidatedNumberInput
                          id="calc-cost"
                          value={draft.calculator.infraCostMonthlyUsd}
                          min={0}
                          max={1_000_000}
                          allowDecimal={true}
                          placeholder="e.g. 2000"
                          onValidChange={(val) =>
                            updateDraft((p) => ({
                              ...p,
                              calculator: { ...p.calculator, infraCostMonthlyUsd: val },
                            }))
                          }
                          className="mt-1 px-2.5 py-1.5"
                        />
                      </div>
                    </div>

                    {calcMetrics && (
                      <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4">
                        <div className="rounded border border-zinc-200 bg-white p-2.5">
                          <div className="text-[11px] text-zinc-500">Conversions</div>
                          <div className="text-sm font-semibold text-zinc-900">
                            {calcMetrics.conversions.toLocaleString()}
                          </div>
                        </div>
                        <div className="rounded border border-zinc-200 bg-white p-2.5">
                          <div className="text-[11px] text-zinc-500">Gross Revenue</div>
                          <div className="text-sm font-semibold text-zinc-900">
                            {formatCurrency(calcMetrics.grossRevenueUsd, currency)}
                          </div>
                        </div>
                        <div className="rounded border border-zinc-200 bg-white p-2.5">
                          <div className="text-[11px] text-zinc-500">Net Profit</div>
                          <div className="text-sm font-semibold text-emerald-700">
                            {formatCurrency(calcMetrics.netProfitUsd, currency)}
                          </div>
                        </div>
                        <div className="rounded border border-zinc-200 bg-white p-2.5">
                          <div className="text-[11px] text-zinc-500">ROI</div>
                          <div className="text-sm font-semibold text-zinc-900">{calcMetrics.roiPct}%</div>
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              )}

              {draft.workflowStep === 5 && (
                <div className="space-y-4">
                  <div className="space-y-2.5 rounded-md border border-zinc-200 bg-zinc-50 p-4">
                    <h3 className="text-xs font-semibold uppercase tracking-wide text-zinc-600">
                      Final Checklist
                    </h3>
                    {(
                      [
                        ['dataSourcesVerified', 'Data and filters checked'],
                        ['stakeholderSignoff', 'Team review completed'],
                        ['alertsConfigured', 'Speed & error alerts turned on'],
                      ] as const
                    ).map(([key, label]) => (
                      <label key={key} className="flex items-center gap-2.5 text-sm text-zinc-800 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={draft.publishChecklist[key]}
                          onChange={(e) =>
                            updateDraft((p) => ({
                              ...p,
                              publishChecklist: { ...p.publishChecklist, [key]: e.target.checked },
                            }))
                          }
                          className="h-4 w-4 rounded accent-zinc-900"
                        />
                        {label}
                      </label>
                    ))}
                  </div>

                  <div className="space-y-1 rounded-md border border-zinc-200 p-4 text-sm text-zinc-700">
                    <div>
                      <strong>Owner:</strong> {draft.formValues.projectOwner}
                    </div>
                    <div>
                      <strong>Budget:</strong> {formatCurrency(draft.formValues.budgetLimitUsd, currency)} / month
                    </div>
                    <div>
                      <strong>Visible Cards:</strong> {enabledWidgets.length} of {sortedWidgets.length}
                    </div>
                    <div>
                      <strong>Filters:</strong> {draft.filters.dateRange} · {draft.filters.region} ·{' '}
                      {draft.filters.severity}
                    </div>
                  </div>

                  {draft.isPublished ? (
                    <div className="rounded-md border border-emerald-200 bg-emerald-50 p-3.5 text-sm text-emerald-900">
                      Published at {draft.publishedAt ? new Date(draft.publishedAt).toLocaleString() : 'now'}.
                    </div>
                  ) : (
                    <Button
                      className="w-full"
                      onClick={handlePublish}
                      disabled={
                        !draft.publishChecklist.dataSourcesVerified ||
                        !draft.publishChecklist.stakeholderSignoff ||
                        !draft.publishChecklist.alertsConfigured
                      }
                    >
                      Publish Dashboard Configuration
                    </Button>
                  )}
                  <p className="text-xs text-zinc-500">
                    Restoring this workspace later recovers your progress without re-executing publication.
                  </p>
                </div>
              )}

              <div className="mt-6 flex items-center justify-between border-t border-zinc-200 pt-4">
                {draft.workflowStep > 1 ? (
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={() => setStep((draft.workflowStep - 1) as WorkflowStepNumber)}
                  >
                    <ArrowLeft className="h-3.5 w-3.5" />
                    Previous
                  </Button>
                ) : (
                  <span />
                )}
                {draft.workflowStep < 5 && (
                  <Button
                    size="sm"
                    onClick={() => setStep((draft.workflowStep + 1) as WorkflowStepNumber)}
                  >
                    Next
                    <ArrowRight className="h-3.5 w-3.5" />
                  </Button>
                )}
              </div>
            </Card>
          </div>

          <div className="space-y-4 lg:col-span-5">
            <Card className="p-4">
              <div className="flex items-center justify-between border-b border-zinc-200 pb-2.5">
                <h3 className="text-xs font-semibold uppercase tracking-wide text-zinc-600">Live Preview</h3>
                <span className="text-xs text-zinc-500">
                  Spacing: {draft.formValues.layoutDensity} · {draft.filters.region} · {draft.filters.dateRange}
                </span>
              </div>

              <div
                className={`mt-3 grid grid-cols-2 ${
                  draft.formValues.layoutDensity === 'compact'
                    ? 'gap-2'
                    : draft.formValues.layoutDensity === 'spacious'
                      ? 'gap-4'
                      : 'gap-3'
                }`}
              >
                {enabledWidgets.map((w) => {
                  const selected = draft.uiSelection.selectedWidgetId === w.id;
                  return (
                    <div
                      key={w.id}
                      onClick={() =>
                        updateDraft((p) => ({
                          ...p,
                          uiSelection: { ...p.uiSelection, selectedWidgetId: w.id },
                        }))
                      }
                      className={`${w.span === '2' ? 'col-span-2' : 'col-span-1'} rounded-md border p-3 cursor-pointer ${
                        selected ? 'border-zinc-900 bg-zinc-50' : 'border-zinc-200 bg-white hover:border-zinc-300'
                      }`}
                    >
                      <div className="text-xs font-medium text-zinc-700">{displayWidgetTitle(w.title)}</div>
                      <div className="mt-1.5 text-lg font-semibold text-zinc-900">
                        {w.type === 'roi_summary' && calcMetrics
                          ? formatCurrency(calcMetrics.netProfitUsd, currency)
                          : w.type === 'latency_gauge'
                            ? `${w.threshold ?? 180} ms`
                            : w.type === 'kpi_metric'
                              ? `${calcMetrics?.conversions.toLocaleString() ?? 1530}`
                              : w.type === 'conversion_funnel'
                                ? `${draft.calculator.conversionRatePct}%`
                                : draft.filters.region.toUpperCase()}
                      </div>
                    </div>
                  );
                })}
              </div>
            </Card>

            <Card className="p-4">
              <label className="block text-xs font-semibold uppercase tracking-wide text-zinc-600" htmlFor="unsaved-notes">
                Unsaved Notes
              </label>
              <textarea
                id="unsaved-notes"
                rows={5}
                value={draft.unsavedNotes}
                onChange={(e) => updateDraft((p) => ({ ...p, unsavedNotes: e.target.value }))}
                placeholder="Write operational notes here…"
                className="mt-2.5 w-full rounded-md border border-zinc-300 bg-white p-3 text-sm leading-relaxed text-zinc-900 focus:border-zinc-500 focus:outline-none"
              />
            </Card>
          </div>
        </div>
      </main>

      <ConflictModal
        conflict={activeConflict}
        currentDeviceName={deviceName}
        onResolve={resolveConflict}
        onClose={clearConflict}
      />

      <VersionHistoryDrawer
        open={historyOpen}
        onClose={() => setHistoryOpen(false)}
        versions={versions}
        currentVersion={baseVersion}
        isOnline={isOnline}
        onRestoreCloudVersion={(version) => restoreVersion(activeWorkspace.id, version)}
        onClearOldHistory={() => clearOldHistory(activeWorkspace.id)}
      />
    </div>
  );
}
