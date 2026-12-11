import assert from 'node:assert/strict';
import { test } from 'node:test';
import { COUNTRIES, countryName } from './countries.ts';

test('every country has a two-letter code, once', () => {
  const codes = COUNTRIES.map(({ code }) => code);
  assert.ok(codes.every((code) => /^[A-Z]{2}$/.test(code)));
  assert.equal(new Set(codes).size, codes.length);
});

test('countryName names a known code', () => {
  assert.equal(countryName('EG'), 'Egypt');
});

test('countryName keeps an unknown code', () => {
  assert.equal(countryName('ZZ'), 'ZZ');
});
