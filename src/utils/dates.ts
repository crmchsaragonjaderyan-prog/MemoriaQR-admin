export function formatDate(value: string | null | undefined): string {
  if (!value) return 'Unknown';
  const parts = value.slice(0, 10).split('-').map(Number);
  if (parts.length !== 3 || parts.some((n) => Number.isNaN(n))) return value;
  const date = new Date(Date.UTC(parts[0], parts[1] - 1, parts[2]));
  return date.toLocaleDateString('en-US', {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
    timeZone: 'UTC',
  });
}

export function formatDateRange(
  birthDate: string | null | undefined,
  deathDate: string | null | undefined
): string {
  if (!birthDate && !deathDate) return 'Dates not recorded';
  const b = birthDate ? formatDate(birthDate) : '—';
  const d = deathDate ? formatDate(deathDate) : '—';
  return `${b} – ${d}`;
}

export function formatRelativeDateTime(value: string): string {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleDateString('en-US', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  });
}

export function isValidIsoDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const [y, m, d] = value.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return (
    dt.getUTCFullYear() === y &&
    dt.getUTCMonth() === m - 1 &&
    dt.getUTCDate() === d
  );
}

/** Returns the next occurrence date (this year or next year) for an annual reminder */
export function getNextAnnualOccurrence(isoDate: string): Date {
  const parts = isoDate.slice(0, 10).split('-').map(Number);
  const month = (parts[1] || 1) - 1;
  const day = parts[2] || 1;
  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  let candidate = new Date(now.getFullYear(), month, day, 9, 0, 0);
  if (candidate <= today) {
    candidate = new Date(now.getFullYear() + 1, month, day, 9, 0, 0);
  }
  return candidate;
}

export function daysUntilNextOccurrence(isoDate: string): number {
  const next = getNextAnnualOccurrence(isoDate);
  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const diffMs = next.getTime() - today.getTime();
  return Math.max(0, Math.round(diffMs / (1000 * 60 * 60 * 24)));
}
