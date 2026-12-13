import assert from 'node:assert/strict';
import { test } from 'node:test';
import { auditActionValues, auditTargetTypeValues } from './api-types.ts';
import {
  AUDIT_ACTION_LABELS,
  AUDIT_TARGET_LABELS,
  auditTargetHref,
} from './audit-labels.ts';

const ID = '6740f1c2a4b5c6d7e8f90123';

test('every action and target type of the API has its own label in words', () => {
  for (const [values, labels] of [
    [auditActionValues, AUDIT_ACTION_LABELS],
    [auditTargetTypeValues, AUDIT_TARGET_LABELS],
  ] as const) {
    assert.deepEqual(Object.keys(labels).sort(), [...values].sort());
    const words = Object.values(labels);
    assert.equal(new Set(words).size, words.length);
    for (const label of words) assert.match(label, /^[A-Z][a-z ]+$/);
  }
});

test('an action reads as what the admin did', () => {
  assert.equal(AUDIT_ACTION_LABELS.suspend_user, 'Suspended an account');
  assert.equal(AUDIT_ACTION_LABELS.reactivate_user, 'Reactivated an account');
});

test('a post, an itinerary and a hotel link to their public page, with the id encoded', () => {
  assert.equal(auditTargetHref('show_content', 'post', ID), `/blog/${ID}`);
  assert.equal(auditTargetHref('show_content', 'post', 'a/b'), '/blog/a%2Fb');
  assert.equal(
    auditTargetHref('show_content', 'itinerary', 'a/b'),
    '/itineraries/a%2Fb',
  );
  assert.equal(
    auditTargetHref('reactivate_provider', 'hotel', 'a/b'),
    '/hotels/a%2Fb',
  );
});

test('a report links to its page in the console after every action', () => {
  for (const action of auditActionValues)
    assert.equal(
      auditTargetHref(action, 'report', 'a/b'),
      '/admin/reports/a%2Fb',
      action,
    );
});

test('an action that makes the page answer 404 gives no link', () => {
  for (const action of ['hide_content', 'delete_content'] as const) {
    assert.equal(auditTargetHref(action, 'post', ID), null, action);
    assert.equal(auditTargetHref(action, 'itinerary', ID), null, action);
  }
  assert.equal(auditTargetHref('deactivate_provider', 'hotel', ID), null);
});

test('a type with no page that opens it by id is never a link', () => {
  for (const type of ['user', 'airline', 'comment', 'review'] as const)
    for (const action of auditActionValues)
      assert.equal(
        auditTargetHref(action, type, ID),
        null,
        `${action} ${type}`,
      );
});
