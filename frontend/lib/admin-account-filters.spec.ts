import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  adminAccountParams,
  adminAccountsHref,
  hasAccountFilters,
  readAdminAccountFilters,
} from './admin-account-filters.ts';

const NONE = { search: '', role: '', status: '' } as const;

test('an empty address has no filters and is page 1', () => {
  const { filters, page } = readAdminAccountFilters({});
  assert.deepEqual(filters, NONE);
  assert.equal(page, 1);
  assert.equal(hasAccountFilters(filters), false);
});

test('known filters are read, trimmed, and combine', () => {
  const { filters, page } = readAdminAccountFilters({
    search: '  sara@example ',
    role: 'hotel_moderator',
    status: 'suspended',
    page: '2',
  });
  assert.deepEqual(filters, {
    search: 'sara@example',
    role: 'hotel_moderator',
    status: 'suspended',
  });
  assert.equal(page, 2);
  assert.equal(hasAccountFilters(filters), true);
});

test('a role or status the API does not know is dropped', () => {
  const { filters } = readAdminAccountFilters({
    role: 'superuser',
    status: 'banned',
  });
  assert.equal(filters.role, '');
  assert.equal(filters.status, '');
});

test('a search of only spaces is no search', () => {
  const { filters } = readAdminAccountFilters({ search: '   ' });
  assert.equal(filters.search, '');
  assert.equal(hasAccountFilters(filters), false);
});

test('the first value of a repeated parameter wins', () => {
  const { filters } = readAdminAccountFilters({ role: ['admin', 'user'] });
  assert.equal(filters.role, 'admin');
});

test('a wrong page number is page 1', () => {
  for (const page of ['0', '-2', '1.5', 'two', ''])
    assert.equal(readAdminAccountFilters({ page }).page, 1);
});

test('empty values are never sent to the API; page 1 is left out', () => {
  assert.deepEqual(adminAccountParams(NONE, 1), {});
  assert.deepEqual(
    adminAccountParams({ search: '', role: 'user', status: '' }, 3),
    { role: 'user', page: 3 },
  );
});

test('the address keeps the filters and the page, encoded', () => {
  assert.equal(adminAccountsHref(NONE), '/admin/accounts');
  assert.equal(
    adminAccountsHref({ search: 'a+b c', role: '', status: 'active' }, 2),
    '/admin/accounts?search=a%2Bb+c&status=active&page=2',
  );
});
