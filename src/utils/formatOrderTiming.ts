/** Format an ISO timestamp as readable date + 12-hour time (e.g. "28 Dec 2026, 1:42 PM"). */
export function formatDateTimeIST(iso?: string | null): string {
  if (!iso) return '';
  const dt = new Date(iso);
  if (Number.isNaN(dt.getTime())) return '';
  return dt.toLocaleString('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
    hour12: true,
  });
}

/** Format an ISO timestamp compactly for timeline milestones (e.g. "28 Dec, 1:42 PM"). */
export function formatStepTime(iso?: string | null): string {
  if (!iso) return '';
  const dt = new Date(iso);
  if (Number.isNaN(dt.getTime())) return '';
  return dt.toLocaleString('en-IN', {
    day: 'numeric',
    month: 'short',
    hour: 'numeric',
    minute: '2-digit',
    hour12: true,
  });
}

/** Format YYYY-MM-DD and optional HH:MM (24h) as "Wed, 30 Dec 2026 • 2:30 PM". */
export function formatExpectedDelivery(
  dateStr?: string | null,
  timeStr?: string | null,
): string {
  if (!dateStr || !/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) return '';
  const dt = new Date(`${dateStr}T00:00:00`);
  if (Number.isNaN(dt.getTime())) return dateStr;

  const formattedDate = dt.toLocaleDateString('en-IN', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });

  if (timeStr && /^([01]\d|2[0-3]):[0-5]\d$/.test(timeStr)) {
    const [hStr, mStr] = timeStr.split(':');
    const h = Number(hStr);
    const period = h >= 12 ? 'PM' : 'AM';
    const hour12 = h % 12 === 0 ? 12 : h % 12;
    return `${formattedDate} • ${hour12}:${mStr} ${period}`;
  }

  return formattedDate;
}
