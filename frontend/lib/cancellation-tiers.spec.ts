import assert from 'node:assert/strict';
import { test } from 'node:test';
import { tierErrors } from './cancellation-tiers.ts';

test('complete tiers have no errors, 0 included', () => {
  assert.deepEqual(
    tierErrors([
      { daysBefore: '7', refundPercent: '100' },
      { daysBefore: '0', refundPercent: '0' },
    ]),
    {},
  );
});

test('an empty field is refused, by the name the API uses', () => {
  assert.deepEqual(
    tierErrors([
      { daysBefore: '7', refundPercent: '' },
      { daysBefore: ' ', refundPercent: '50' },
    ]),
    {
      'cancellationTiers.0.refundPercent': 'Enter the refund percentage.',
      'cancellationTiers.1.daysBefore':
        'Enter the number of days before check-in.',
    },
  );
});

test('no tiers, no errors', () => {
  assert.deepEqual(tierErrors([]), {});
});
