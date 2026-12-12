import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  adminAuditHref,
  adminAuditParams,
  hasAuditFilters,
  readAdminAuditFilters,
} from './admin-audit-filters.ts';

const NONE = { action: '', targetType: '', targetId: '', adminId: '' } as const;
const ID = '6740f1c2a4b5c6d7e8f90123';
const ADMIN = '6740f1c2a4b5c6d7e8f90001';

test('an empty address has no filters and is page 1', () => {
  const { filters, page } = readAdminAuditFilters({});
  assert.deepEqual(filters, NONE);
  assert.equal(page, 1);
  assert.equal(hasAuditFilters(filters), false);
});

test('all filters are read, trimmed, and combine', () => {
  const { filters, page } = readAdminAuditFilters({
    action: 'suspend_user',
    targetType: 'user',
    targetId: ` ${ID} `,
    adminId: ADMIN,
    page: '2',
  });
  assert.deepEqual(filters, {
    action: 'suspend_user',
    targetType: 'user',
    targetId: ID,
    adminId: ADMIN,
  });
  assert.equal(page, 2);
  assert.equal(hasAuditFilters(filters), true);
});

test('an action or target type the API does not know is dropped', () => {
  const { filters } = readAdminAuditFilters({
    action: 'drop_database',
    targetType: 'toString',
  });
  assert.deepEqual(filters, NONE);
});

test('an id is kept as typed, so the API can say what is wrong with it', () => {
  const { filters } = readAdminAuditFilters({ adminId: 'abc' });
  assert.equal(filters.adminId, 'abc');
});

test('the first value of a repeated parameter wins', () => {
  const { filters } = readAdminAuditFilters({
    targetType: ['hotel', 'airline'],
  });
  assert.equal(filters.targetType, 'hotel');
});

test('a wrong page number is page 1', () => {
  for (const page of ['0', '-2', '1.5', 'two', ''])
    assert.equal(readAdminAuditFilters({ page }).page, 1);
});

test('empty values are never sent to the API; page 1 is left out', () => {
  assert.deepEqual(adminAuditParams(NONE), {});
  assert.deepEqual(adminAuditParams({ ...NONE, targetType: 'user' }, 3), {
    targetType: 'user',
    page: 3,
  });
});

test('the address keeps the filters and the page', () => {
  assert.equal(adminAuditHref(NONE), '/admin/audit-logs');
  assert.equal(
    adminAuditHref({ ...NONE, adminId: ADMIN }),
    `/admin/audit-logs?adminId=${ADMIN}`,
  );
  assert.equal(
    adminAuditHref({ ...NONE, action: 'hide_content', targetId: ID }, 2),
    `/admin/audit-logs?action=hide_content&targetId=${ID}&page=2`,
  );
});
