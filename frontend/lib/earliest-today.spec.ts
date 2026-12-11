import assert from 'node:assert/strict';
import { test } from 'node:test';
import { earliestToday } from './earliest-today.ts';

/** A moment seen from a browser whose zone is `offsetMinutes` from UTC. */
function at(iso: string, offsetMinutes: number): Date {
  const date = new Date(iso);
  // getTimezoneOffset() is UTC minus local, in minutes.
  date.getTimezoneOffset = () => -offsetMinutes;
  return date;
}

test('the same day everywhere gives that day', () => {
  assert.equal(earliestToday(at('2026-12-12T12:00:00Z', 120)), '2026-12-12');
});

test('ahead of UTC after its midnight: UTC is still on the day before', () => {
  // 01:30 in Cairo (UTC+2) is 23:30 UTC on the day before.
  assert.equal(earliestToday(at('2026-12-11T23:30:00Z', 120)), '2026-12-11');
});

test('behind UTC in its evening: its own date is the earlier one', () => {
  // 21:00 in New York (UTC-5) is 02:00 UTC on the next day.
  assert.equal(earliestToday(at('2026-12-13T02:00:00Z', -300)), '2026-12-12');
});
