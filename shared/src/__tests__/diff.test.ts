import { describe, expect, it } from 'vitest';
import { computeCalculatorMetrics, computeStateDiffs, createDefaultSnapshot, mergeSnapshots } from '../index.js';

describe('StateSync shared diff & merge engine', () => {
  it('merges non-conflicting changes across devices cleanly', () => {
    const base = createDefaultSnapshot();
    const deviceA = { ...base, unsavedNotes: 'Edited on Laptop A offline' };
    const deviceB = { ...base, workflowStep: 3 as const };

    const diffs = computeStateDiffs(deviceA, deviceB, base);
    const noteDiff = diffs.find((d) => d.field === 'unsavedNotes');
    const stepDiff = diffs.find((d) => d.field === 'workflowStep');
    const conflictDiffs = diffs.filter((d) => d.status === 'conflict');

    expect(noteDiff?.status).toBe('local_only');
    expect(stepDiff?.status).toBe('cloud_only');
    expect(conflictDiffs).toHaveLength(0);

    const merged = mergeSnapshots(deviceA, deviceB, base);
    expect(merged.unsavedNotes).toBe('Edited on Laptop A offline');
    expect(merged.workflowStep).toBe(3);
  });

  it('flags conflicting edits to the same field and respects user choice', () => {
    const base = createDefaultSnapshot();
    const deviceA = { ...base, name: 'Laptop A Title' };
    const deviceB = { ...base, name: 'Device B Title' };

    const diffs = computeStateDiffs(deviceA, deviceB, base);
    const titleDiff = diffs.find((d) => d.field === 'name');

    expect(titleDiff?.status).toBe('conflict');

    const keepCloud = mergeSnapshots(deviceA, deviceB, base, { name: 'cloud' });
    expect(keepCloud.name).toBe('Device B Title');

    const keepLocal = mergeSnapshots(deviceA, deviceB, base, { name: 'local' });
    expect(keepLocal.name).toBe('Laptop A Title');
  });

  it('treats objects with reordered keys (e.g. Postgres JSONB) as identical', () => {
    const base = createDefaultSnapshot();
    const reordered = {
      ...base,
      formValues: {
        publicSummary: base.formValues.publicSummary,
        budgetLimitUsd: base.formValues.budgetLimitUsd,
        currency: base.formValues.currency,
        targetLaunchDate: base.formValues.targetLaunchDate,
        refreshIntervalSec: base.formValues.refreshIntervalSec,
        layoutDensity: base.formValues.layoutDensity,
        environment: base.formValues.environment,
        projectOwner: base.formValues.projectOwner,
      },
    };

    const diffs = computeStateDiffs(base, reordered, null);
    expect(diffs.every((d) => d.status === 'unchanged')).toBe(true);
  });

  it('computes ROI calculator projections accurately', () => {
    const metrics = computeCalculatorMetrics({
      monthlyVisitors: 10000,
      conversionRatePct: 5,
      avgOrderValueUsd: 50,
      infraCostMonthlyUsd: 5000,
    });
    expect(metrics.conversions).toBe(500);
    expect(metrics.grossRevenueUsd).toBe(25000);
    expect(metrics.netProfitUsd).toBe(20000);
    expect(metrics.roiPct).toBe(400);
  });
});
