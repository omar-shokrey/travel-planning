import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  describeCancellationTiers,
  flightPolicyLines,
  tierErrors,
} from './cancellation-tiers.ts';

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

/*
 * describeCancellationTiers replaces describeAirlineTiers (airline console) and
 * describeStayTiers (hotel page). Every case of both is here, with both words,
 * and the text written out, so a change on either screen fails a test.
 */

test('no tier is no refund, before departure or check-in', () => {
  assert.deepEqual(describeCancellationTiers([], 'departure'), [
    'No refund if you cancel.',
  ]);
  assert.deepEqual(describeCancellationTiers([], 'check-in'), [
    'No refund if you cancel.',
  ]);
});

test('the policy in words follows the highest tier that applies', () => {
  const tiers = [
    { daysBefore: 7, refundPercent: 50 },
    { daysBefore: 30, refundPercent: 100 },
    { daysBefore: 6, refundPercent: 0 },
  ];
  assert.deepEqual(describeCancellationTiers(tiers, 'departure'), [
    'Cancel 30 days or more before departure: 100% refund.',
    'Cancel 7 to 29 days before departure: 50% refund.',
    'Cancel 6 days before departure: no refund.',
    'Cancel less than 6 days before departure: no refund.',
  ]);
  assert.deepEqual(describeCancellationTiers(tiers, 'check-in'), [
    'Cancel 30 days or more before check-in: 100% refund.',
    'Cancel 7 to 29 days before check-in: 50% refund.',
    'Cancel 6 days before check-in: no refund.',
    'Cancel less than 6 days before check-in: no refund.',
  ]);
  assert.equal(tiers[0].daysBefore, 7, 'the list of the API is not changed');
});

test('two tiers with a gap end with no refund below the smallest', () => {
  const tiers = [
    { daysBefore: 7, refundPercent: 50 },
    { daysBefore: 30, refundPercent: 100 },
  ];
  assert.deepEqual(describeCancellationTiers(tiers, 'departure'), [
    'Cancel 30 days or more before departure: 100% refund.',
    'Cancel 7 to 29 days before departure: 50% refund.',
    'Cancel less than 7 days before departure: no refund.',
  ]);
  assert.deepEqual(describeCancellationTiers(tiers, 'check-in'), [
    'Cancel 30 days or more before check-in: 100% refund.',
    'Cancel 7 to 29 days before check-in: 50% refund.',
    'Cancel less than 7 days before check-in: no refund.',
  ]);
});

test('a tier at 0 days covers the last day', () => {
  const tiers = [
    { daysBefore: 2, refundPercent: 80 },
    { daysBefore: 0, refundPercent: 10 },
  ];
  assert.deepEqual(describeCancellationTiers(tiers, 'departure'), [
    'Cancel 2 days or more before departure: 80% refund.',
    'Cancel 0 to 1 day before departure: 10% refund.',
  ]);
  assert.deepEqual(describeCancellationTiers(tiers, 'check-in'), [
    'Cancel 2 days or more before check-in: 80% refund.',
    'Cancel 0 to 1 day before check-in: 10% refund.',
  ]);
});

test('one tier at 1 day leaves the day itself without refund', () => {
  const tiers = [{ daysBefore: 1, refundPercent: 40 }];
  assert.deepEqual(describeCancellationTiers(tiers, 'departure'), [
    'Cancel 1 day or more before departure: 40% refund.',
    'Cancel on the day of departure: no refund.',
  ]);
  assert.deepEqual(describeCancellationTiers(tiers, 'check-in'), [
    'Cancel 1 day or more before check-in: 40% refund.',
    'Cancel on the day of check-in: no refund.',
  ]);
});

test('one tier at 0 days covers any time', () => {
  const tiers = [{ daysBefore: 0, refundPercent: 20 }];
  assert.deepEqual(describeCancellationTiers(tiers, 'departure'), [
    'Cancel any time before departure: 20% refund.',
  ]);
  assert.deepEqual(describeCancellationTiers(tiers, 'check-in'), [
    'Cancel any time before check-in: 20% refund.',
  ]);
});
