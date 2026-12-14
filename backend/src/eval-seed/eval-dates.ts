import { DateTime } from 'luxon';

/** The evaluation date D lives in this zone: "D+5" is a calendar day in Cairo. */
export const EVAL_ZONE = 'Africa/Cairo';

/** Checks a `--date` value: a real calendar date, YYYY-MM-DD. */
export function parseEvalDate(value: string | undefined): string {
  if (!value || !/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    throw new Error('Give the evaluation date as --date YYYY-MM-DD');
  }
  const date = DateTime.fromISO(value, { zone: EVAL_ZONE });
  if (!date.isValid || date.toISODate() !== value) {
    throw new Error(`--date ${value} is not a real calendar date`);
  }
  return value;
}

/** D+N as YYYY-MM-DD (N may be negative). */
export function dayPlus(d: string, n: number): string {
  return DateTime.fromISO(d, { zone: EVAL_ZONE })
    .plus({ days: n })
    .toISODate()!;
}

/**
 * A local wall-clock time on D+N in an airport's time zone, as the flight
 * routes take it: `YYYY-MM-DDTHH:mm`.
 */
export function localDateTime(d: string, n: number, time: string): string {
  return `${dayPlus(d, n)}T${time}`;
}

/** The local arrival of a flight that leaves at `departureLocal` in `fromZone` and lasts `minutes`. */
export function arrivalLocal(
  departureLocal: string,
  fromZone: string,
  toZone: string,
  minutes: number,
): string {
  return DateTime.fromISO(departureLocal, { zone: fromZone })
    .plus({ minutes })
    .setZone(toZone)
    .toFormat("yyyy-MM-dd'T'HH:mm");
}

/** The UTC instant of a local wall-clock time in a zone. */
export function toUtc(local: string, zone: string): Date {
  return DateTime.fromISO(local, { zone }).toUTC().toJSDate();
}
