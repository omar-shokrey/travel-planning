import assert from 'node:assert/strict';
import { test } from 'node:test';
import { announceUnreadChanged, UNREAD_CHANGED } from './unread-changed.ts';

test('a mark tells every listener of the window', () => {
  const target = new EventTarget();
  Object.assign(globalThis, { window: target });
  let heard = 0;
  target.addEventListener(UNREAD_CHANGED, () => heard++);

  announceUnreadChanged();
  announceUnreadChanged();

  assert.equal(heard, 2);
});
