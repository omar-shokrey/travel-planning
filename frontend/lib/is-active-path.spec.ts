import assert from 'node:assert/strict';
import { test } from 'node:test';
import { activeHref, isActivePath } from './is-active-path.ts';

test('a link is active on its page and the pages below it', () => {
  assert.equal(isActivePath('/flights', '/flights'), true);
  assert.equal(isActivePath('/flights/123/book', '/flights'), true);
  assert.equal(isActivePath('/flights-sale', '/flights'), false);
  assert.equal(isActivePath('/', '/flights'), false);
});

test('only the closest link of a menu is marked', () => {
  const hrefs = ['/admin', '/admin/reports'];
  assert.equal(activeHref('/admin/reports/7', hrefs), '/admin/reports');
  assert.equal(activeHref('/admin/accounts', hrefs), '/admin');
  assert.equal(activeHref('/trips', hrefs), undefined);
});
