import assert from 'node:assert/strict';
import { test } from 'node:test';
import { loginPath, pathAfterLogin, safeNextPath } from './next-path.ts';
import { can } from './roles.ts';

test('accepts pages of this site, with their filters', () => {
  assert.equal(safeNextPath('/trips'), '/trips');
  assert.equal(
    safeNextPath('/hotels?cityId=cairo#map'),
    '/hotels?cityId=cairo#map',
  );
});

test('refuses other sites, tricks, and the login page itself', () => {
  for (const next of [
    'https://evil.com',
    '//evil.com',
    '/\\evil.com',
    '/\t/evil.com',
    '/x/..//evil.com',
    'javascript:alert(1)',
    'trips',
    '/login?next=/trips',
    '',
    undefined,
    ['/trips'],
  ]) {
    assert.equal(safeNextPath(next), undefined, String(next));
  }
});

test('the login link keeps the whole address', () => {
  assert.equal(
    loginPath('/trips?page=2&x=1'),
    '/login?next=%2Ftrips%3Fpage%3D2%26x%3D1',
  );
});

test('after a login: temporary password, then next, then the home of the role', () => {
  const admin = { role: 'admin', mustChangePassword: false } as const;
  assert.equal(pathAfterLogin(admin), '/admin');
  assert.equal(pathAfterLogin(admin, '/trips'), '/trips');
  assert.equal(
    pathAfterLogin({ ...admin, mustChangePassword: true }, '/trips'),
    '/change-password',
  );
});

test('can: one of the roles, never a guest', () => {
  assert.equal(can({ role: 'admin' }, 'user', 'admin'), true);
  assert.equal(can({ role: 'user' }, 'admin'), false);
  assert.equal(can(null, 'user'), false);
});
