import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  airlineTierErrors,
  describeAirlineTiers,
  LOGO_MAX_BYTES,
  logoError,
  toAirlineTiers,
} from './airline-console.ts';

test('a JPG or PNG of 5 MB at most is a valid logo', () => {
  assert.equal(logoError({ type: 'image/png', size: LOGO_MAX_BYTES }), null);
  assert.equal(logoError({ type: 'image/jpeg', size: 10 }), null);
});

test('another type or a bigger file is refused with a clear message', () => {
  assert.equal(
    logoError({ type: 'image/gif', size: 10 }),
    'Choose a JPG or PNG image.',
  );
  assert.equal(
    logoError({ type: 'image/png', size: LOGO_MAX_BYTES + 1 }),
    'Choose an image of 5 MB at most.',
  );
});

test('valid tiers have no errors', () => {
  assert.deepEqual(
    airlineTierErrors([
      { daysBefore: '30', refundPercent: '100' },
      { daysBefore: '0', refundPercent: '0' },
    ]),
    {},
  );
});

test('empty fields are refused instead of being sent as 0', () => {
  assert.deepEqual(
    airlineTierErrors([{ daysBefore: ' ', refundPercent: '' }]),
    {
      'tiers.0.daysBefore': 'Enter the days before departure.',
      'tiers.0.refundPercent': 'Enter the refund percentage.',
    },
  );
});

test('a repeated number of days is named on the later tier', () => {
  const errors = airlineTierErrors([
    { daysBefore: '7', refundPercent: '50' },
    { daysBefore: '07', refundPercent: '20' },
  ]);
  assert.deepEqual(errors, {
    'tiers.1.daysBefore': 'Another tier already has this number of days.',
  });
});

test('fractions, negatives and a percent above 100 are refused', () => {
  const errors = airlineTierErrors([
    { daysBefore: '1.5', refundPercent: '101' },
    { daysBefore: '-2', refundPercent: '12.5' },
  ]);
  assert.deepEqual(Object.keys(errors).sort(), [
    'tiers.0.daysBefore',
    'tiers.0.refundPercent',
    'tiers.1.daysBefore',
    'tiers.1.refundPercent',
  ]);
});

test('tiers are sent as numbers, highest threshold first', () => {
  assert.deepEqual(
    toAirlineTiers([
      { daysBefore: '1', refundPercent: '25' },
      { daysBefore: '30', refundPercent: '100' },
      { daysBefore: '7', refundPercent: '50' },
    ]),
    [
      { daysBefore: 30, refundPercent: 100 },
      { daysBefore: 7, refundPercent: 50 },
      { daysBefore: 1, refundPercent: 25 },
    ],
  );
});

test('no tier is no refund', () => {
  assert.deepEqual(describeAirlineTiers([]), ['No refund if you cancel.']);
});

test('the policy in words follows the highest tier that applies', () => {
  assert.deepEqual(
    describeAirlineTiers([
      { daysBefore: 7, refundPercent: 50 },
      { daysBefore: 30, refundPercent: 100 },
      { daysBefore: 6, refundPercent: 0 },
    ]),
    [
      'Cancel 30 days or more before departure: 100% refund.',
      'Cancel 7 to 29 days before departure: 50% refund.',
      'Cancel 6 days before departure: no refund.',
      'Cancel less than 6 days before departure: no refund.',
    ],
  );
});

test('a tier at 0 days covers the day of departure', () => {
  assert.deepEqual(
    describeAirlineTiers([
      { daysBefore: 2, refundPercent: 80 },
      { daysBefore: 0, refundPercent: 10 },
    ]),
    [
      'Cancel 2 days or more before departure: 80% refund.',
      'Cancel 0 to 1 day before departure: 10% refund.',
    ],
  );
  assert.deepEqual(
    describeAirlineTiers([{ daysBefore: 1, refundPercent: 40 }]),
    [
      'Cancel 1 day or more before departure: 40% refund.',
      'Cancel on the day of departure: no refund.',
    ],
  );
});
