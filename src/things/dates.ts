const ISO8601_PATTERN = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?(?:Z|[+-]\d{2}:\d{2})$/;

export function isValidIso8601DateTime(value: string): boolean {
  if (!ISO8601_PATTERN.test(value)) {
    return false;
  }
  const parsed = Date.parse(value);
  return !Number.isNaN(parsed);
}

export function validateDateParam(name: string, value: string): string | null {
  if (!isValidIso8601DateTime(value)) {
    return `Invalid ISO8601 date for --${name}: ${value}. Expected format like 2026-03-10T14:30:00Z or 2026-03-10T14:30:00-04:00`;
  }
  return null;
}
