/**
 * The earliest date that is "today" for an input, as YYYY-MM-DD: the earlier
 * of the browser's own date and today in UTC. The API counts from today in
 * UTC (HTL-06), so a date it sends back is never below this, while a past date
 * is still refused in every time zone.
 */
export function earliestToday(now: Date = new Date()): string {
  const utc = now.toISOString().slice(0, 10);
  // The browser's date: the same moment moved by its offset, read as UTC.
  const local = new Date(now.getTime() - now.getTimezoneOffset() * 60_000)
    .toISOString()
    .slice(0, 10);
  return local < utc ? local : utc;
}
