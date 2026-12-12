import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  adminBookingParams,
  adminBookingsHref,
  hasBookingFilters,
  readAdminBookingFilters,
} from './admin-booking-filters.ts';

test('an empty address has no filters and is page 1', () => {
  const { filters, page } = readAdminBookingFilters({});
  assert.deepEqual(filters, { type: '', status: '', from: '', to: '' });
  assert.equal(page, 1);
  assert.equal(hasBookingFilters(filters), false);
});

test('known filters are read, trimmed, and combine', () => {
  const { filters, page } = readAdminBookingFilters({
    type: 'hotel',
    status: 'expired',
    from: ' 2026-11-01 ',
    to: '2026-11-30',
    page: '3',
  });
  assert.deepEqual(filters, {
    type: 'hotel',
    status: 'expired',
    from: '2026-11-01',
    to: '2026-11-30',
  });
  assert.equal(page, 3);
  assert.equal(hasBookingFilters(filters), true);
});

test('a type or status the API does not know is dropped', () => {
  const { filters } = readAdminBookingFilters({
    type: 'flight_change',
    status: 'paid',
  });
  assert.equal(filters.type, '');
  assert.equal(filters.status, '');
});

test('the first value of a repeated parameter wins', () => {
  const { filters } = readAdminBookingFilters({ type: ['flight', 'hotel'] });
  assert.equal(filters.type, 'flight');
});

test('a wrong page number is page 1', () => {
  for (const page of ['0', '-2', '1.5', 'two', ''])
    assert.equal(readAdminBookingFilters({ page }).page, 1);
});

test('dates are kept as typed, so the API can name what is wrong', () => {
  const { filters } = readAdminBookingFilters({ from: '2026-12-31' });
  assert.equal(filters.from, '2026-12-31');
});

test('empty values are never sent to the API', () => {
  const params = adminBookingParams(
    { type: '', status: 'confirmed', from: '', to: '2026-11-30' },
    1,
  );
  assert.deepEqual(params, { status: 'confirmed', to: '2026-11-30' });
});

test('page 1 is left out; a later page is sent', () => {
  const filters = { type: '', status: '', from: '', to: '' } as const;
  assert.deepEqual(adminBookingParams(filters, 1), {});
  assert.deepEqual(adminBookingParams(filters, 4), { page: 4 });
});

test('the address keeps the filters and the page', () => {
  assert.equal(
    adminBookingsHref({ type: '', status: '', from: '', to: '' }),
    '/admin/bookings',
  );
  assert.equal(
    adminBookingsHref(
      { type: 'flight', status: '', from: '2026-11-01', to: '' },
      2,
    ),
    '/admin/bookings?type=flight&from=2026-11-01&page=2',
  );
});
