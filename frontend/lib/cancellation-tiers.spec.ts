import assert from 'node:assert/strict';
import { test } from 'node:test';
import { flightPolicyLines, tierErrors } from './cancellation-tiers.ts';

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

test('a flight policy in words, the longest notice first', () => {
  const tiers = [
    { daysBefore: 1, refundPercent: 0 },
    { daysBefore: 30, refundPercent: 100 },
    { daysBefore: 7, refundPercent: 50 },
  ];
  assert.deepEqual(flightPolicyLines(tiers), [
    '30 days or more before departure: 100% refund',
    '7 days or more before departure: 50% refund',
    '1 day or more before departure: no refund',
    'Less than 1 day before departure: no refund',
  ]);
  assert.equal(tiers[0].daysBefore, 1, 'the list of the API is not changed');
});

test('a flight policy that covers every day, and one without tiers', () => {
  assert.deepEqual(flightPolicyLines([{ daysBefore: 0, refundPercent: 20 }]), [
    'Any time before departure: 20% refund',
  ]);
  assert.deepEqual(flightPolicyLines([]), ['No refund if you cancel']);
});
