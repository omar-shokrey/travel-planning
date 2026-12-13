import assert from 'node:assert/strict';
import { test } from 'node:test';
import { fromMinorUnits, inputStep, toMinorUnits } from './money-input.ts';

test('toMinorUnits turns dollars into cents', () => {
  assert.equal(toMinorUnits('12.5', 'USD'), 1250);
  assert.equal(toMinorUnits('12.05', 'USD'), 1205);
  assert.equal(toMinorUnits(' 7 ', 'EGP'), 700);
  assert.equal(toMinorUnits('0', 'USD'), 0);
});

test('toMinorUnits keeps yen whole', () => {
  assert.equal(toMinorUnits('1500', 'JPY'), 1500);
  assert.equal(toMinorUnits('1500.5', 'JPY'), null);
});

test('toMinorUnits refuses what it cannot send exactly', () => {
  assert.equal(toMinorUnits('', 'USD'), null);
  assert.equal(toMinorUnits('-3', 'USD'), null);
  assert.equal(toMinorUnits('1.999', 'USD'), null);
  assert.equal(toMinorUnits('1e3', 'USD'), null);
  assert.equal(toMinorUnits('abc', 'USD'), null);
});

test('fromMinorUnits gives the text a form starts with', () => {
  assert.equal(fromMinorUnits(1250, 'USD'), '12.50');
  assert.equal(fromMinorUnits(0, 'EGP'), '0.00');
  assert.equal(fromMinorUnits(1500, 'JPY'), '1500');
});

test('a round trip keeps the amount', () => {
  for (const [amount, currency] of [
    [123456, 'EUR'],
    [99, 'GBP'],
    [42, 'JPY'],
  ] as const) {
    assert.equal(
      toMinorUnits(fromMinorUnits(amount, currency), currency),
      amount,
    );
  }
});

test('inputStep follows the decimals', () => {
  assert.equal(inputStep('USD'), 0.01);
  assert.equal(inputStep('JPY'), 1);
});
