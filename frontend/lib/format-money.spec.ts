import assert from 'node:assert/strict';
import { test } from 'node:test';
import { formatMoney } from './format-money.ts';

// Intl puts a no-break space after a currency code.
const text = (amount: number, currency: string) =>
  formatMoney(amount, currency).replace(/ /g, ' ');

test('a currency with cents is divided by 100', () => {
  assert.equal(text(52500, 'USD'), '$525.00');
  assert.equal(text(1, 'USD'), '$0.01');
  assert.equal(text(2142500, 'EGP'), 'EGP 21,425.00');
});

test('yen have no minor unit and are not divided', () => {
  assert.equal(text(5000, 'JPY'), '¥5,000');
});

test('zero and negative amounts', () => {
  assert.equal(text(0, 'EUR'), '€0.00');
  assert.equal(text(-1250, 'USD'), '-$12.50');
});
