import assert from 'node:assert/strict';
import { test } from 'node:test';
import { cabinLabel } from './cabin-class.ts';

test('each cabin has a readable name', () => {
  assert.equal(cabinLabel('economy'), 'Economy');
  assert.equal(cabinLabel('premium_economy'), 'Premium economy');
  assert.equal(cabinLabel('first'), 'First');
});

test('a cabin from a newer API is shown as it came', () => {
  assert.equal(cabinLabel('sky_suite'), 'sky suite');
  assert.equal(cabinLabel('toString'), 'toString');
});
