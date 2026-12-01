import { useEffect, useMemo, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  Calculator,
  CheckCircle2,
  Code2,
  Eye,
  FileText,
  History,
  Laptop,
  RefreshCw,
  Rocket,
  Wifi,
  WifiOff,
} from 'lucide-react';
import {
  computeCalculatorMetrics,
  WORKFLOW_STEPS,
  type DashboardWidget,
  type WorkflowStepNumber,
} from '@statesync/shared';
import { useAuthStore } from '../../store/authStore';
import { useWorkspaceStore } from '../../store/workspaceStore';
import { Badge, Button, Card, SyncStatusBadge } from '../../components/ui';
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
      <div className="flex min-h-screen items-center justify-center bg-[#070b14] text-slate-300">
        Restoring workspace state…
      </div>
    );
  }

  if (!draft || !activeWorkspace) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-4 bg-[#070b14] p-6 text-slate-300">
        <p className="text-base">{error ?? 'Workspace not found or not yet cached offline.'}</p>
        <Button onClick={() => navigate('/dashboard')}>Return to Dashboard</Button>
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

  const sortedWidgets = [...draft.widgets].sort((a, b) => a.order - b.order);
  const enabledWidgets = sortedWidgets.filter((w) => w.enabled);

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
    <div className="min-h-screen bg-[#070b14] text-slate-100">
      {/* Top Studio Header */}
      <header className="sticky top-0 z-30 border-b border-slate-800/90 bg-slate-950/90 backdrop-blur-md">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <div className="flex items-center gap-3">
            <Button variant="ghost" size="sm" onClick={() => navigate('/dashboard')}>
              <ArrowLeft className="h-4 w-4" />
              Dashboard
            </Button>
            <div className="h-5 w-px bg-slate-800" />
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="text-sm font-semibold text-white sm:text-base">{draft.name}</h1>
                <Badge tone="cyan">v{baseVersion}</Badge>
                {draft.isPublished && <Badge tone="emerald">Published</Badge>}
              </div>
              <div className="mt-0.5 flex flex-wrap items-center gap-3 text-[11px] text-slate-400">
                <span className="inline-flex items-center gap-1">
                  <Laptop className="h-3 w-3" /> {deviceName}
                </span>
                {lastSavedLocalAt && (
                  <span>Local save: {new Date(lastSavedLocalAt).toLocaleTimeString()}</span>
                )}
                {lastSyncedAt && (
                  <span>Cloud sync: {new Date(lastSyncedAt).toLocaleTimeString()}</span>
                )}
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <SyncStatusBadge status={isOnline ? syncStatus : 'offline'} queuedCount={queuedCount} />

            <Button
              variant={simulatedOffline ? 'amber' : 'secondary'}
              size="sm"
              onClick={toggleSimulatedOffline}
              title="Toggle offline queue mode (you can also use Browser DevTools Network -> Offline)"
            >
              {isOnline ? <Wifi className="h-3.5 w-3.5" /> : <WifiOff className="h-3.5 w-3.5" />}
              {simulatedOffline ? 'Reconnect' : 'Go Offline'}
            </Button>

            <Button variant="secondary" size="sm" onClick={() => void syncNow()} disabled={!isOnline}>
              <RefreshCw className="h-3.5 w-3.5" />
              Sync Now
            </Button>

            <Button variant="secondary" size="sm" onClick={() => setHistoryOpen(true)}>
              <History className="h-3.5 w-3.5" />
              History ({versions.length})
            </Button>
          </div>
        </div>

        {/* 5-Step Workflow Stepper */}
        <div className="border-t border-slate-800/70 bg-slate-900/50">
          <div className="mx-auto flex max-w-7xl items-center gap-2 overflow-x-auto px-4 py-2.5 sm:px-6">
            {WORKFLOW_STEPS.map((s) => {
              const active = draft.workflowStep === s.step;
              const completed = draft.workflowStep > s.step;
              return (
                <button
                  key={s.step}
                  type="button"
                  onClick={() => setStep(s.step)}
                  className={`flex shrink-0 items-center gap-2 rounded-lg border px-3 py-1.5 text-xs font-medium transition-all cursor-pointer ${
                    active
                      ? 'border-indigo-500/70 bg-indigo-600/20 text-white shadow-sm'
                      : completed
                        ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-300 hover:bg-emerald-500/15'
                        : 'border-slate-800 bg-slate-900/70 text-slate-400 hover:border-slate-700 hover:text-slate-200'
                  }`}
                >
                  <span
                    className={`flex h-5 w-5 items-center justify-center rounded-full text-[11px] font-bold ${
                      active
                        ? 'bg-indigo-500 text-white'
                        : completed
                          ? 'bg-emerald-500/30 text-emerald-300'
                          : 'bg-slate-800 text-slate-400'
                    }`}
                  >
                    {s.step}
                  </span>
                  {s.label}
                </button>
              );
            })}
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-7xl space-y-5 px-4 py-6 sm:px-6">
        {recoveryNotice && (
          <RecoveryBanner notice={recoveryNotice} onDismiss={dismissRecoveryNotice} />
        )}

        {error && (
          <div className="rounded-xl border border-rose-500/40 bg-rose-950/30 px-4 py-3 text-sm text-rose-200">
            {error}
          </div>
        )}

        <div className="grid gap-6 lg:grid-cols-12">
          {/* Left / Main Step Editor */}
          <div className="space-y-5 lg:col-span-7">
            <Card className="p-6">
              <div className="mb-5 flex items-center justify-between border-b border-slate-800 pb-4">
                <div>
                  <Badge tone="indigo">Step {draft.workflowStep} of 5</Badge>
                  <h2 className="mt-2 text-lg font-semibold text-white">
                    {WORKFLOW_STEPS[draft.workflowStep - 1].label}
                  </h2>
                  <p className="text-sm text-slate-400">
                    {WORKFLOW_STEPS[draft.workflowStep - 1].description}
                  </p>
                </div>
              </div>

              {draft.workflowStep === 1 && (
                <div className="space-y-4">
                  <div>
                    <label className="block text-xs font-medium text-slate-300" htmlFor="studio-title">
                      Workspace Title
                    </label>
                    <input
                      id="studio-title"
                      type="text"
                      value={draft.name}
                      onChange={(e) => updateDraft((p) => ({ ...p, name: e.target.value }))}
                      className="mt-1.5 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white focus:border-indigo-500 focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-300" htmlFor="studio-desc">
                      Description
                    </label>
                    <textarea
                      id="studio-desc"
                      rows={2}
                      value={draft.description}
                      onChange={(e) => updateDraft((p) => ({ ...p, description: e.target.value }))}
                      className="mt-1.5 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white focus:border-indigo-500 focus:outline-none"
                    />
                  </div>
                  <div className="grid gap-4 sm:grid-cols-2">
                    <div>
                      <label className="block text-xs font-medium text-slate-300" htmlFor="studio-owner">
                        Project Owner
                      </label>
                      <input
                        id="studio-owner"
                        type="text"
                        value={draft.formValues.projectOwner}
                        onChange={(e) =>
                          updateDraft((p) => ({
                            ...p,
                            formValues: { ...p.formValues, projectOwner: e.target.value },
                          }))
                        }
                        className="mt-1.5 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white focus:border-indigo-500 focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-slate-300" htmlFor="studio-env">
                        Target Environment
                      </label>
                      <select
                        id="studio-env"
                        value={draft.formValues.environment}
                        onChange={(e) =>
                          updateDraft((p) => ({
                            ...p,
                            formValues: {
                              ...p.formValues,
                              environment: e.target.value as 'development' | 'staging' | 'production',
                            },
                          }))
                        }
                        className="mt-1.5 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white focus:border-indigo-500 focus:outline-none"
                      >
                        <option value="development">Development</option>
                        <option value="staging">Staging</option>
                        <option value="production">Production</option>
                      </select>
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-slate-300" htmlFor="studio-date">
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
                        className="mt-1.5 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white focus:border-indigo-500 focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-slate-300" htmlFor="studio-budget">
                        Monthly SLA Budget (USD)
                      </label>
                      <input
                        id="studio-budget"
                        type="number"
                        min={0}
                        value={draft.formValues.budgetLimitUsd}
                        onChange={(e) =>
                          updateDraft((p) => ({
                            ...p,
                            formValues: { ...p.formValues, budgetLimitUsd: Number(e.target.value) || 0 },
                          }))
                        }
                        className="mt-1.5 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white focus:border-indigo-500 focus:outline-none"
                      />
                    </div>
                  </div>
                </div>
              )}

              {draft.workflowStep === 2 && (
                <div className="space-y-5">
                  <div>
                    <label className="block text-xs font-medium text-slate-300">Layout Density</label>
                    <div className="mt-2 grid grid-cols-3 gap-3">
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
                          className={`rounded-lg border px-3 py-2.5 text-sm font-medium capitalize cursor-pointer ${
                            draft.formValues.layoutDensity === density
                              ? 'border-indigo-500 bg-indigo-600/20 text-white'
                              : 'border-slate-800 bg-slate-950 text-slate-400 hover:border-slate-700'
                          }`}
                        >
                          {density}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div>
                    <div className="flex justify-between text-xs font-medium text-slate-300">
                      <label htmlFor="refresh-slider">Telemetry Auto-Refresh Cadence</label>
                      <span className="font-mono text-indigo-300">{draft.formValues.refreshIntervalSec}s</span>
                    </div>
                    <input
                      id="refresh-slider"
                      type="range"
                      min={5}
                      max={300}
                      step={5}
                      value={draft.formValues.refreshIntervalSec}
                      onChange={(e) =>
                        updateDraft((p) => ({
                          ...p,
                          formValues: { ...p.formValues, refreshIntervalSec: Number(e.target.value) },
                        }))
                      }
                      className="mt-2 w-full accent-indigo-500"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-slate-300" htmlFor="public-summary">
                      Executive Dashboard Summary
                    </label>
                    <textarea
                      id="public-summary"
                      rows={4}
                      value={draft.formValues.publicSummary}
                      onChange={(e) =>
                        updateDraft((p) => ({
                          ...p,
                          formValues: { ...p.formValues, publicSummary: e.target.value },
                        }))
                      }
                      className="mt-1.5 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white focus:border-indigo-500 focus:outline-none"
                    />
                  </div>
                </div>
              )}

              {draft.workflowStep === 3 && (
                <div className="space-y-3">
                  <p className="text-xs text-slate-400">
                    Toggle widgets, reorder layout, adjust column span, and rename cards. All selections sync across
                    devices.
                  </p>
                  {sortedWidgets.map((w, idx) => {
                    const isSelected = draft.uiSelection.selectedWidgetId === w.id;
                    return (
                      <div
                        key={w.id}
                        onClick={() =>
                          updateDraft((p) => ({
                            ...p,
                            uiSelection: { ...p.uiSelection, selectedWidgetId: w.id },
                          }))
                        }
                        className={`rounded-xl border p-4 transition-colors cursor-pointer ${
                          isSelected
                            ? 'border-indigo-500/70 bg-indigo-950/20'
                            : 'border-slate-800 bg-slate-950/70 hover:border-slate-700'
                        }`}
                      >
                        <div className="flex flex-wrap items-center justify-between gap-3">
                          <div className="flex items-center gap-3">
                            <input
                              type="checkbox"
                              checked={w.enabled}
                              aria-label={`Toggle ${w.title}`}
                              onChange={(e) => {
                                e.stopPropagation();
                                updateWidget(w.id, { enabled: e.target.checked });
                              }}
                              className="h-4 w-4 rounded border-slate-600 accent-indigo-500"
                            />
                            <input
                              type="text"
                              value={w.title}
                              onClick={(e) => e.stopPropagation()}
                              onChange={(e) => updateWidget(w.id, { title: e.target.value })}
                              className="rounded border border-transparent bg-transparent px-1.5 py-0.5 text-sm font-medium text-white hover:border-slate-700 focus:border-indigo-500 focus:bg-slate-900 focus:outline-none"
                            />
                          </div>

                          <div className="flex items-center gap-1.5" onClick={(e) => e.stopPropagation()}>
                            <button
                              type="button"
                              onClick={() => updateWidget(w.id, { span: w.span === '1' ? '2' : '1' })}
                              className="rounded border border-slate-700 bg-slate-900 px-2 py-1 text-[11px] font-mono text-slate-300 hover:bg-slate-800 cursor-pointer"
                            >
                              {w.span === '2' ? '2 Cols' : '1 Col'}
                            </button>
                            <button
                              type="button"
                              disabled={idx === 0}
                              onClick={() => moveWidget(idx, -1)}
                              aria-label={`Move ${w.title} up`}
                              className="rounded border border-slate-700 bg-slate-900 p-1 text-slate-300 hover:bg-slate-800 disabled:opacity-40 cursor-pointer"
                            >
                              <ArrowUp className="h-3.5 w-3.5" />
                            </button>
                            <button
                              type="button"
                              disabled={idx === sortedWidgets.length - 1}
                              onClick={() => moveWidget(idx, 1)}
                              aria-label={`Move ${w.title} down`}
                              className="rounded border border-slate-700 bg-slate-900 p-1 text-slate-300 hover:bg-slate-800 disabled:opacity-40 cursor-pointer"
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
                <div className="space-y-6">
                  <div className="grid gap-4 sm:grid-cols-2">
                    <div>
                      <label className="block text-xs font-medium text-slate-300" htmlFor="filter-range">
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
                        className="mt-1.5 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white focus:border-indigo-500 focus:outline-none"
                      >
                        <option value="24h">Last 24 Hours</option>
                        <option value="7d">Last 7 Days</option>
                        <option value="30d">Last 30 Days</option>
                        <option value="90d">Last 90 Days</option>
                      </select>
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-slate-300" htmlFor="filter-region">
                        Edge Region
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
                        className="mt-1.5 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white focus:border-indigo-500 focus:outline-none"
                      >
                        <option value="global">Global (All Regions)</option>
                        <option value="us-east">US-East</option>
                        <option value="eu-west">EU-West</option>
                        <option value="ap-south">AP-South (Mumbai)</option>
                      </select>
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-slate-300" htmlFor="filter-severity">
                        Alert Severity Filter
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
                        className="mt-1.5 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white focus:border-indigo-500 focus:outline-none"
                      >
                        <option value="all">All Events</option>
                        <option value="warnings">Warnings &amp; Critical</option>
                        <option value="critical">Critical Only</option>
                      </select>
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-slate-300" htmlFor="filter-search">
                        Telemetry Search Query
                      </label>
                      <input
                        id="filter-search"
                        type="text"
                        placeholder="e.g. checkout-service"
                        value={draft.filters.searchQuery}
                        onChange={(e) =>
                          updateDraft((p) => ({
                            ...p,
                            filters: { ...p.filters, searchQuery: e.target.value },
                          }))
                        }
                        className="mt-1.5 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white focus:border-indigo-500 focus:outline-none"
                      />
                    </div>
                  </div>

                  <div className="rounded-xl border border-indigo-500/30 bg-indigo-950/20 p-4">
                    <h3 className="text-sm font-semibold text-white">
                      Temporary What-If ROI Calculation (Captured in Working State)
                    </h3>
                    <div className="mt-3 grid gap-3 sm:grid-cols-2">
                      <div>
                        <label className="block text-xs text-slate-400">Monthly Visitors</label>
                        <input
                          type="number"
                          min={0}
                          value={draft.calculator.monthlyVisitors}
                          onChange={(e) =>
                            updateDraft((p) => ({
                              ...p,
                              calculator: { ...p.calculator, monthlyVisitors: Number(e.target.value) || 0 },
                            }))
                          }
                          className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-1.5 text-sm text-white"
                        />
                      </div>
                      <div>
                        <label className="block text-xs text-slate-400">Conversion Rate (%)</label>
                        <input
                          type="number"
                          step="0.1"
                          min={0}
                          max={100}
                          value={draft.calculator.conversionRatePct}
                          onChange={(e) =>
                            updateDraft((p) => ({
                              ...p,
                              calculator: { ...p.calculator, conversionRatePct: Number(e.target.value) || 0 },
                            }))
                          }
                          className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-1.5 text-sm text-white"
                        />
                      </div>
                      <div>
                        <label className="block text-xs text-slate-400">Avg Order Value ($)</label>
                        <input
                          type="number"
                          min={0}
                          value={draft.calculator.avgOrderValueUsd}
                          onChange={(e) =>
                            updateDraft((p) => ({
                              ...p,
                              calculator: { ...p.calculator, avgOrderValueUsd: Number(e.target.value) || 0 },
                            }))
                          }
                          className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-1.5 text-sm text-white"
                        />
                      </div>
                      <div>
                        <label className="block text-xs text-slate-400">Infra Cost / Month ($)</label>
                        <input
                          type="number"
                          min={0}
                          value={draft.calculator.infraCostMonthlyUsd}
                          onChange={(e) =>
                            updateDraft((p) => ({
                              ...p,
                              calculator: { ...p.calculator, infraCostMonthlyUsd: Number(e.target.value) || 0 },
                            }))
                          }
                          className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-1.5 text-sm text-white"
                        />
                      </div>
                    </div>

                    {calcMetrics && (
                      <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
                        <div className="rounded-lg bg-slate-950/80 p-2.5">
                          <div className="text-[11px] text-slate-400">Conversions</div>
                          <div className="text-sm font-bold text-white">{calcMetrics.conversions.toLocaleString()}</div>
                        </div>
                        <div className="rounded-lg bg-slate-950/80 p-2.5">
                          <div className="text-[11px] text-slate-400">Gross Revenue</div>
                          <div className="text-sm font-bold text-cyan-300">
                            ${calcMetrics.grossRevenueUsd.toLocaleString()}
                          </div>
                        </div>
                        <div className="rounded-lg bg-slate-950/80 p-2.5">
                          <div className="text-[11px] text-slate-400">Net Profit</div>
                          <div className="text-sm font-bold text-emerald-300">
                            ${calcMetrics.netProfitUsd.toLocaleString()}
                          </div>
                        </div>
                        <div className="rounded-lg bg-slate-950/80 p-2.5">
                          <div className="text-[11px] text-slate-400">Projected ROI</div>
                          <div className="text-sm font-bold text-indigo-300">{calcMetrics.roiPct}%</div>
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              )}

              {draft.workflowStep === 5 && (
                <div className="space-y-5">
                  <div className="rounded-xl border border-slate-800 bg-slate-950/70 p-4 space-y-3">
                    <h3 className="text-sm font-semibold text-white">Pre-Publish Verification Checklist</h3>
                    {(
                      [
                        ['dataSourcesVerified', 'Telemetry data sources and filters verified'],
                        ['stakeholderSignoff', 'Owner & stakeholder review complete'],
                        ['alertsConfigured', 'Latency & SLA budget alerts configured'],
                      ] as const
                    ).map(([key, label]) => (
                      <label key={key} className="flex items-center gap-3 text-sm text-slate-300 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={draft.publishChecklist[key]}
                          onChange={(e) =>
                            updateDraft((p) => ({
                              ...p,
                              publishChecklist: { ...p.publishChecklist, [key]: e.target.checked },
                            }))
                          }
                          className="h-4 w-4 rounded accent-indigo-500"
                        />
                        {label}
                      </label>
                    ))}
                  </div>

                  <div className="rounded-xl border border-slate-800 bg-slate-950/70 p-4 text-sm text-slate-300 space-y-1.5">
                    <div>
                      <strong>Owner:</strong> {draft.formValues.projectOwner} ({draft.formValues.environment})
                    </div>
                    <div>
                      <strong>Active Widgets:</strong> {enabledWidgets.length} of {draft.widgets.length}
                    </div>
                    <div>
                      <strong>Scope:</strong> {draft.filters.dateRange} · {draft.filters.region} ·{' '}
                      {draft.filters.severity}
                    </div>
                  </div>

                  {draft.isPublished ? (
                    <div className="flex items-center gap-2 rounded-xl border border-emerald-500/40 bg-emerald-950/30 p-4 text-sm text-emerald-200">
                      <CheckCircle2 className="h-5 w-5 text-emerald-400" />
                      Published at {draft.publishedAt ? new Date(draft.publishedAt).toLocaleString() : 'now'}.
                    </div>
                  ) : (
                    <Button
                      size="lg"
                      className="w-full"
                      onClick={handlePublish}
                      disabled={
                        !draft.publishChecklist.dataSourcesVerified ||
                        !draft.publishChecklist.stakeholderSignoff ||
                        !draft.publishChecklist.alertsConfigured
                      }
                    >
                      <Rocket className="h-4 w-4" />
                      Publish Dashboard Configuration
                    </Button>
                  )}
                  <p className="text-xs text-slate-500">
                    Safety guarantee: If you close or restore this workspace later, StateSync restores your checklist
                    progress without re-executing publication.
                  </p>
                </div>
              )}

              {/* Step Footer Navigation */}
              <div className="mt-6 flex items-center justify-between border-t border-slate-800 pt-4">
                <Button
                  variant="secondary"
                  size="sm"
                  disabled={draft.workflowStep === 1}
                  onClick={() => setStep((draft.workflowStep - 1) as WorkflowStepNumber)}
                >
                  <ArrowLeft className="h-4 w-4" />
                  Previous Step
                </Button>
                <Button
                  size="sm"
                  disabled={draft.workflowStep === 5}
                  onClick={() => setStep((draft.workflowStep + 1) as WorkflowStepNumber)}
                >
                  Next Step
                  <ArrowRight className="h-4 w-4" />
                </Button>
              </div>
            </Card>
          </div>

          {/* Right Context Panel (Persisted uiSelection.activePanel!) */}
          <div className="space-y-4 lg:col-span-5">
            <Card className="p-4">
              <div className="flex flex-wrap items-center gap-1.5 border-b border-slate-800 pb-3">
                {(
                  [
                    ['editor', 'Live Preview', Eye],
                    ['notes', 'Unsaved Notes', FileText],
                    ['calculator', 'ROI Calc', Calculator],
                    ['preview', 'State JSON', Code2],
                  ] as const
                ).map(([panelId, label, Icon]) => {
                  const active = draft.uiSelection.activePanel === panelId;
                  return (
                    <button
                      key={panelId}
                      type="button"
                      onClick={() =>
                        updateDraft((p) => ({
                          ...p,
                          uiSelection: { ...p.uiSelection, activePanel: panelId },
                        }))
                      }
                      className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium cursor-pointer ${
                        active
                          ? 'bg-indigo-600 text-white'
                          : 'bg-slate-900 text-slate-400 hover:bg-slate-800 hover:text-slate-200'
                      }`}
                    >
                      <Icon className="h-3.5 w-3.5" />
                      {label}
                    </button>
                  );
                })}
              </div>

              {draft.uiSelection.activePanel === 'editor' && (
                <div className="mt-4 space-y-3">
                  <div className="flex items-center justify-between text-xs text-slate-400">
                    <span>
                      Density: <strong className="text-slate-200">{draft.formValues.layoutDensity}</strong>
                    </span>
                    <span>
                      Region: <strong className="text-slate-200">{draft.filters.region}</strong> ·{' '}
                      {draft.filters.dateRange}
                    </span>
                  </div>
                  <div
                    className={`grid grid-cols-2 ${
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
                          className={`${w.span === '2' ? 'col-span-2' : 'col-span-1'} rounded-xl border p-3 cursor-pointer transition-all ${
                            selected
                              ? 'border-indigo-500 bg-indigo-950/30'
                              : 'border-slate-800 bg-slate-950/70 hover:border-slate-700'
                          }`}
                        >
                          <div className="flex items-center justify-between text-xs font-medium text-slate-300">
                            <span>{w.title}</span>
                            <span className="font-mono text-[10px] text-slate-500">{w.type}</span>
                          </div>
                          <div className="mt-2 text-lg font-bold text-white">
                            {w.type === 'roi_summary' && calcMetrics
                              ? `$${calcMetrics.netProfitUsd.toLocaleString()}`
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
                </div>
              )}

              {draft.uiSelection.activePanel === 'notes' && (
                <div className="mt-4 space-y-2">
                  <label className="block text-xs font-medium text-slate-300" htmlFor="unsaved-notes">
                    Operational Scratchpad (Auto-saved offline &amp; synced across devices)
                  </label>
                  <textarea
                    id="unsaved-notes"
                    rows={12}
                    value={draft.unsavedNotes}
                    onChange={(e) => updateDraft((p) => ({ ...p, unsavedNotes: e.target.value }))}
                    placeholder="Write un-submitted observations, todo items, or deployment notes here…"
                    className="w-full rounded-xl border border-slate-700 bg-slate-950 p-3 text-sm leading-relaxed text-slate-100 focus:border-indigo-500 focus:outline-none"
                  />
                </div>
              )}

              {draft.uiSelection.activePanel === 'calculator' && calcMetrics && (
                <div className="mt-4 space-y-3 text-sm">
                  <p className="text-xs text-slate-400">
                    Quick-adjust temporary metrics without leaving your current workflow step:
                  </p>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="text-xs text-slate-400">Visitors</label>
                      <input
                        type="number"
                        value={draft.calculator.monthlyVisitors}
                        onChange={(e) =>
                          updateDraft((p) => ({
                            ...p,
                            calculator: { ...p.calculator, monthlyVisitors: Number(e.target.value) || 0 },
                          }))
                        }
                        className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1.5 text-sm text-white"
                      />
                    </div>
                    <div>
                      <label className="text-xs text-slate-400">Conv. Rate %</label>
                      <input
                        type="number"
                        step="0.1"
                        value={draft.calculator.conversionRatePct}
                        onChange={(e) =>
                          updateDraft((p) => ({
                            ...p,
                            calculator: { ...p.calculator, conversionRatePct: Number(e.target.value) || 0 },
                          }))
                        }
                        className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1.5 text-sm text-white"
                      />
                    </div>
                  </div>
                  <div className="rounded-xl border border-slate-800 bg-slate-950 p-4 space-y-1.5">
                    <div className="flex justify-between">
                      <span className="text-slate-400">Projected Conversions:</span>
                      <strong className="text-white">{calcMetrics.conversions.toLocaleString()}</strong>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-slate-400">Net Monthly Profit:</span>
                      <strong className="text-emerald-300">${calcMetrics.netProfitUsd.toLocaleString()}</strong>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-slate-400">Projected ROI:</span>
                      <strong className="text-indigo-300">{calcMetrics.roiPct}%</strong>
                    </div>
                  </div>
                </div>
              )}

              {draft.uiSelection.activePanel === 'preview' && (
                <div className="mt-4">
                  <div className="mb-2 flex items-center justify-between text-xs text-slate-400">
                    <span>Captured Operational Snapshot</span>
                    <span className="font-mono">baseVersion={baseVersion}</span>
                  </div>
                  <pre className="max-h-[420px] overflow-auto rounded-xl border border-slate-800 bg-slate-950 p-3 font-mono text-[11px] leading-relaxed text-cyan-200">
                    {JSON.stringify(draft, null, 2)}
                  </pre>
                </div>
              )}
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
      />
    </div>
  );
}
