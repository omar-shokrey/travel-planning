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

test('no target is a link while the console has no page that opens it by id', () => {
  for (const type of auditTargetTypeValues)
    assert.equal(auditTargetHref(type, ID), null, type);
});
