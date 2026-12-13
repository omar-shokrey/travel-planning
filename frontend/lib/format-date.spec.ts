import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  formatDate,
  formatLocalDateTime,
  formatLocalTime,
  formatMoment,
} from './format-date.ts';

test('a plain date is shown as it is, without a time zone shift', () => {
  assert.equal(formatDate('2027-06-15'), 'Tue, Jun 15, 2027');
  assert.equal(formatDate('2027-01-01'), 'Fri, Jan 1, 2027');
});

test('a local time keeps the hour the API sent', () => {
  assert.equal(formatLocalTime('2027-01-15T07:05'), '07:05');
  assert.equal(formatLocalTime('2027-01-15T23:59'), '23:59');
  assert.equal(formatLocalTime('2027-01-15T00:00'), '00:00');
});

test('date and time together', () => {
  assert.equal(
    formatLocalDateTime('2027-01-15T10:00'),
    'Fri, Jan 15, 2027, 10:00',
  );
});

test('text that is not a date is kept', () => {
  assert.equal(formatDate('soon'), 'soon');
  assert.equal(formatLocalTime('later'), 'later');
});

test('a moment is shown in the time zone it is given, with the zone', () => {
  const sent = '2026-11-05T11:00:00.000Z';
  assert.equal(formatMoment(sent, 'UTC'), 'Nov 5, 2026, 11:00 UTC');
  assert.equal(formatMoment(sent, 'Africa/Cairo'), 'Nov 5, 2026, 13:00 GMT+2');
  assert.equal(
    formatMoment(sent, 'America/New_York'),
    'Nov 5, 2026, 06:00 EST',
  );
});

test('a moment that is not a date is kept', () => {
  assert.equal(formatMoment('soon', 'UTC'), 'soon');
});
