import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  analyticsHref,
  analyticsParams,
  defaultPeriod,
  hasPeriod,
  lastDays,
  periodPresets,
  readAnalyticsQuery,
  thisMonth,
  utcToday,
} from './analytics-period.ts';

const NOON = new Date('2026-12-13T12:00:00Z');

test('today is the day in UTC, whatever the zone of the moment', () => {
  assert.equal(utcToday(new Date('2026-12-13T00:00:00Z')), '2026-12-13');
  assert.equal(utcToday(new Date('2026-12-13T23:59:59Z')), '2026-12-13');
  // Already the 14th in Cairo, still the 13th in UTC.
  assert.equal(utcToday(new Date('2026-12-14T00:30:00+02:00')), '2026-12-13');
});

test('the last days include today', () => {
  assert.deepEqual(lastDays(7, NOON), { from: '2026-12-07', to: '2026-12-13' });
  assert.deepEqual(lastDays(30, NOON), {
    from: '2026-11-14',
    to: '2026-12-13',
  });
  assert.deepEqual(lastDays(1, NOON), { from: '2026-12-13', to: '2026-12-13' });
});

test('the last days cross a year and a leap day', () => {
  assert.equal(
    lastDays(7, new Date('2027-01-03T08:00:00Z')).from,
    '2026-12-28',
  );
  assert.equal(
    lastDays(2, new Date('2028-03-01T08:00:00Z')).from,
    '2028-02-29',
  );
});

test('this month starts on its first day in UTC', () => {
  assert.deepEqual(thisMonth(NOON), { from: '2026-12-01', to: '2026-12-13' });
  assert.deepEqual(thisMonth(new Date('2027-01-01T00:00:00Z')), {
    from: '2027-01-01',
    to: '2027-01-01',
  });
});

test('the default period is the last 30 days, and it is a preset', () => {
  assert.deepEqual(defaultPeriod(NOON), lastDays(30, NOON));
  assert.deepEqual(periodPresets(NOON), [
    { label: 'Last 7 days', period: lastDays(7, NOON) },
    { label: 'Last 30 days', period: lastDays(30, NOON) },
    { label: 'This month', period: thisMonth(NOON) },
  ]);
});

test('an address without both dates has no period', () => {
  const read = (query: Record<string, string>) =>
    hasPeriod(readAnalyticsQuery(query).query);
  assert.equal(read({}), false);
  assert.equal(read({ from: '2026-12-01' }), false);
  assert.equal(read({ to: '2026-12-01' }), false);
  assert.equal(read({ from: '', to: ' ' }), false);
  assert.equal(read({ from: '2026-12-01', to: '2026-12-02' }), true);
});

test('dates are trimmed but kept as typed, so the API can name what is wrong', () => {
  const { query } = readAnalyticsQuery({ from: ' 2026-02-31 ', to: 'soon' });
  assert.equal(query.from, '2026-02-31');
  assert.equal(query.to, 'soon');
  assert.equal(hasPeriod(query), true);
});

test('a type the API does not know is dropped', () => {
  assert.equal(readAnalyticsQuery({ type: 'flight' }).query.type, 'flight');
  assert.equal(readAnalyticsQuery({ type: 'hotel' }).query.type, 'hotel');
  for (const type of ['airline', 'flight_change', 'Hotel', ''])
    assert.equal(readAnalyticsQuery({ type }).query.type, '');
});

test('the first value of a repeated parameter wins', () => {
  const { query } = readAnalyticsQuery({ type: ['hotel', 'flight'] });
  assert.equal(query.type, 'hotel');
});

test('a wrong page number is page 1', () => {
  assert.equal(readAnalyticsQuery({ page: '3' }).page, 3);
  for (const page of ['0', '-2', '1.5', 'two', ''])
    assert.equal(readAnalyticsQuery({ page }).page, 1);
});

test('an empty type and page 1 are left out of the call and the address', () => {
  const query = { from: '2026-12-01', to: '2026-12-13', type: '' } as const;
  assert.deepEqual(analyticsParams(query), {
    from: '2026-12-01',
    to: '2026-12-13',
  });
  assert.equal(
    analyticsHref(query),
    '/admin/analytics?from=2026-12-01&to=2026-12-13',
  );
});

test('the address keeps the period, the type and the page', () => {
  assert.equal(
    analyticsHref({ from: '2026-12-01', to: '2026-12-13', type: 'hotel' }, 2),
    '/admin/analytics?from=2026-12-01&to=2026-12-13&type=hotel&page=2',
  );
});
