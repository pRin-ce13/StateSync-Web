import { describe, expect, it } from 'vitest';
import { createDefaultSnapshot, mergeSnapshots, WORKFLOW_STEPS } from '@statesync/shared';

describe('Client state recovery & merge helpers', () => {
  it('defines all 5 workflow steps in sequence', () => {
    expect(WORKFLOW_STEPS.map((s) => s.step)).toEqual([1, 2, 3, 4, 5]);
  });

  it('preserves workflow step and calculator edits during non-conflicting merge', () => {
    const base = createDefaultSnapshot();
    const local = {
      ...base,
      workflowStep: 4 as const,
      calculator: { ...base.calculator, conversionRatePct: 4.5 },
    };
    const cloud = {
      ...base,
      unsavedNotes: 'Updated notes from Laptop A',
    };

    const merged = mergeSnapshots(local, cloud, base);
    expect(merged.workflowStep).toBe(4);
    expect(merged.calculator.conversionRatePct).toBe(4.5);
    expect(merged.unsavedNotes).toBe('Updated notes from Laptop A');
  });
});
