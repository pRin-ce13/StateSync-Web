import { describe, expect, it } from 'vitest';
import { createDefaultSnapshot, mergeSnapshots, WORKFLOW_STEPS } from '@statesync/shared';
import { validateEmailAddress, validateNumericInput, validateStrongPassword } from '../components/ui';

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

  it('rejects negative values, letters (a-z/A-Z), and symbols in numeric boxes', () => {
    expect(validateNumericInput('', { allowDecimal: false })).toEqual({
      valid: true,
      value: 0,
    });
    expect(validateNumericInput('-10', { allowDecimal: false })).toEqual({
      valid: false,
      error: 'Invalid input: negative values are not allowed',
    });
    expect(validateNumericInput('abc', { allowDecimal: true })).toEqual({
      valid: false,
      error: 'Invalid input: letters (A-Z, a-z) are not allowed',
    });
    expect(validateNumericInput('12ABC', { allowDecimal: false })).toEqual({
      valid: false,
      error: 'Invalid input: letters (A-Z, a-z) are not allowed',
    });
    expect(validateNumericInput('12@#', { allowDecimal: true }).valid).toBe(false);
    expect(validateNumericInput('150', { allowDecimal: true, max: 100 })).toEqual({
      valid: false,
      error: 'Invalid input: maximum allowed is 100',
    });
    expect(validateNumericInput('4500', { allowDecimal: false })).toEqual({
      valid: true,
      value: 4500,
    });
    expect(validateNumericInput('3.4', { allowDecimal: true, max: 100 })).toEqual({
      valid: true,
      value: 3.4,
    });
  });

  it('enforces email checklist and strong password rules on auth inputs', () => {
    expect(validateEmailAddress('123@gmail.com').valid).toBe(false);
    expect(validateEmailAddress('prince_123@gmail.com').valid).toBe(false);
    expect(validateEmailAddress('prince.123@gmail.com').valid).toBe(false);
    expect(validateEmailAddress('prince 123@gmail.com').valid).toBe(false);
    expect(validateEmailAddress('.prince@gmail.com').valid).toBe(false);
    expect(validateEmailAddress('prince@gmail..com').valid).toBe(false);
    expect(validateEmailAddress('  Prince123@Gmail.COM  ')).toEqual({
      valid: true,
      value: 'prince123@gmail.com',
    });

    expect(validateStrongPassword('1Prince@12').valid).toBe(false); // starts with number
    expect(validateStrongPassword('@Prince12').valid).toBe(false); // starts with symbol
    expect(validateStrongPassword('Prince@1').valid).toBe(true); // starts with letter, >=8, upper, lower, digit, symbol
    expect(validateStrongPassword('_Prince@1').valid).toBe(true); // starts with underscore
    expect(validateStrongPassword('prince@1').valid).toBe(false); // missing uppercase
    expect(validateStrongPassword('Prince123').valid).toBe(false); // missing special char
  });
});
