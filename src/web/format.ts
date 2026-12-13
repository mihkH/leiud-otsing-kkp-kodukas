const dateTime = new Intl.DateTimeFormat('et-EE', {
  timeZone: 'Europe/Tallinn',
  day: '2-digit',
  month: '2-digit',
  year: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
});

/** Formats an ISO timestamp in Estonian time, e.g. "25.09.2026 11:41". */
export function formatDate(iso: string | null): string {
  if (!iso) {
    return '—';
  }

  const d = new Date(iso);

  return Number.isNaN(d.getTime()) ? '—' : dateTime.format(d);
}

export function plural(n: number, one: string, many: string): string {
  return `${n} ${n === 1 ? one : many}`;
}
