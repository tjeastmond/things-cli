import { describe, expect, test } from 'bun:test';
import { isValidIso8601DateTime, validateDateParam } from '../src/things/dates.ts';

describe('isValidIso8601DateTime', () => {
  test('accepts Z suffix', () => {
    expect(isValidIso8601DateTime('2026-03-10T14:30:00Z')).toBe(true);
  });

  test('accepts offset suffix', () => {
    expect(isValidIso8601DateTime('2026-03-10T14:30:00-04:00')).toBe(true);
    expect(isValidIso8601DateTime('2026-03-10T14:30:00+05:30')).toBe(true);
  });

  test('accepts fractional seconds', () => {
    expect(isValidIso8601DateTime('2026-03-10T14:30:00.123Z')).toBe(true);
  });

  test('rejects date-only', () => {
    expect(isValidIso8601DateTime('2026-03-10')).toBe(false);
  });

  test('rejects invalid format', () => {
    expect(isValidIso8601DateTime('not-a-date')).toBe(false);
    expect(isValidIso8601DateTime('2026-13-40T25:00:00Z')).toBe(false);
  });
});

describe('validateDateParam', () => {
  test('returns null for valid date', () => {
    expect(validateDateParam('creation-date', '2026-08-01T09:00:00Z')).toBe(null);
  });

  test('returns error message for invalid date', () => {
    const err = validateDateParam('creation-date', 'bad');
    expect(err).toContain('Invalid ISO8601');
    expect(err).toContain('creation-date');
  });
});
