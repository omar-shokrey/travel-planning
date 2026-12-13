/** One locale for the server and the browser, so both render the same text. */
const LOCALE = 'en';

/**
 * The API sends local times as text without a zone, such as "2027-01-15T10:00"
 * (GEN-06), and plain dates as "2027-06-15". They are read as UTC and shown in
 * UTC, so neither the server's nor the visitor's time zone can shift them.
 */
const DATE = new Intl.DateTimeFormat(LOCALE, {
  weekday: 'short',
  day: 'numeric',
  month: 'short',
  year: 'numeric',
  timeZone: 'UTC',
});

const TIME = new Intl.DateTimeFormat(LOCALE, {
  hour: '2-digit',
  minute: '2-digit',
  hourCycle: 'h23',
  timeZone: 'UTC',
});

function parse(text: string): Date | null {
  const date = new Date(`${text}Z`);
  return Number.isNaN(date.getTime()) ? null : date;
}

/** "2027-06-15" becomes "Tue, Jun 15, 2027". Text it cannot read is kept. */
export function formatDate(date: string): string {
  const parsed = parse(`${date.slice(0, 10)}T00:00`);
  return parsed ? DATE.format(parsed) : date;
}

/** "2027-01-15T07:05" becomes "07:05", the local time as the API sent it. */
export function formatLocalTime(local: string): string {
  const parsed = parse(local);
  return parsed ? TIME.format(parsed) : local;
}

/** "2027-01-15T10:00" becomes "Fri, Jan 15, 2027, 10:00". */
export function formatLocalDateTime(local: string): string {
  return `${formatDate(local)}, ${formatLocalTime(local)}`;
}

/**
 * A moment of the API (an ISO string in UTC, such as a notification's
 * `createdAt`) in `timeZone`, with the zone named: "Nov 5, 2026, 13:00 GMT+2".
 * Without `timeZone` it is the zone of the browser that runs it.
 */
export function formatMoment(iso: string, timeZone?: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return new Intl.DateTimeFormat(LOCALE, {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
    timeZone,
    timeZoneName: 'short',
  }).format(date);
}
