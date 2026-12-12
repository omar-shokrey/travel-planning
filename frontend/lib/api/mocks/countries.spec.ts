import assert from 'node:assert/strict';
import { test } from 'node:test';
import { CITIES } from './cities.ts';
import { COUNTRIES, countryName } from './countries.ts';

test('every country has a two-letter code, once', () => {
  const codes = COUNTRIES.map(({ code }) => code);
  assert.ok(codes.every((code) => /^[A-Z]{2}$/.test(code)));
  assert.equal(new Set(codes).size, codes.length);
});

test('the countries are sorted by name, for the lists that show them', () => {
  const names = COUNTRIES.map(({ name }) => name);
  assert.deepEqual(
    names,
    [...names].sort((a, b) => a.localeCompare(b)),
  );
});

test('every city is in a country of the list, under the same name', () => {
  for (const city of CITIES) {
    const country = COUNTRIES.find(({ code }) => code === city.countryCode);
    assert.ok(country, `${city.id}: ${city.countryCode} is not a country`);
    assert.equal(country.name, city.countryName, city.id);
  }
});

test('countryName names a known code', () => {
  assert.equal(countryName('EG'), 'Egypt');
});

test('countryName keeps an unknown code', () => {
  assert.equal(countryName('ZZ'), 'ZZ');
});
