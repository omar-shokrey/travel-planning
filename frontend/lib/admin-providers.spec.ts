import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  addAmenity,
  adminProvidersHref,
  AMENITIES_MAX,
  amenitiesError,
  hasProviderFilters,
  newModeratorHref,
  providerParams,
  providerPlace,
  readModeratorPreset,
  readProviderFilters,
} from './admin-providers.ts';

test('reads the filters of the address and drops values the API does not know', () => {
  assert.deepEqual(
    readProviderFilters({
      search: '  nile ',
      type: 'hotel',
      active: 'false',
      page: '3',
    }),
    { filters: { search: 'nile', type: 'hotel', active: 'false' }, page: 3 },
  );
  assert.deepEqual(
    readProviderFilters({ type: 'train', active: 'yes', page: '-2' }),
    { filters: { search: '', type: '', active: '' }, page: 1 },
  );
  assert.deepEqual(
    readProviderFilters({ type: ['airline', 'hotel'], page: '1.5' }),
    {
      filters: { search: '', type: 'airline', active: '' },
      page: 1,
    },
  );
});

test('never sends an empty filter, and page 1 is the plain address', () => {
  const filters = { search: '', type: 'airline' as const, active: '' as const };
  assert.deepEqual(providerParams(filters), { type: 'airline' });
  assert.deepEqual(providerParams(filters, 2), { type: 'airline', page: 2 });
  assert.equal(
    adminProvidersHref({ search: 'Air Cairo', type: '', active: 'true' }, 2),
    '/admin/providers?search=Air+Cairo&active=true&page=2',
  );
  assert.equal(
    adminProvidersHref({ search: '', type: '', active: '' }),
    '/admin/providers',
  );
  assert.equal(hasProviderFilters({ search: '', type: '', active: '' }), false);
  assert.equal(
    hasProviderFilters({ search: '', type: '', active: 'false' }),
    true,
  );
});

test('an airline shows its code, a hotel its city and country', () => {
  const base = { id: 'x', name: 'N', active: true };
  assert.equal(providerPlace({ ...base, type: 'airline', code: 'MS' }), 'MS');
  assert.equal(
    providerPlace({
      ...base,
      type: 'hotel',
      cityId: 'cairo',
      countryCode: 'EG',
    }),
    'Cairo, Egypt',
  );
  assert.equal(
    providerPlace({
      ...base,
      type: 'hotel',
      cityId: 'luxor',
      countryCode: 'EG',
    }),
    'luxor, EG',
  );
});

test('the moderator page reads back only a provider of that type', () => {
  const href = newModeratorHref('hotel', 'h1');
  assert.equal(href, '/admin/accounts/new-moderator?type=hotel&providerId=h1');
  const query = Object.fromEntries(new URL(href, 'http://x').searchParams);
  const providers = [
    { id: 'h1', type: 'hotel' as const },
    { id: 'a1', type: 'airline' as const },
  ];
  assert.deepEqual(readModeratorPreset(query, providers), {
    type: 'hotel',
    providerId: 'h1',
  });
  assert.equal(
    readModeratorPreset({ type: 'airline', providerId: 'h1' }, providers),
    null,
  );
  assert.equal(readModeratorPreset({}, providers), null);
});

test('adds amenities as the API stores them', () => {
  assert.deepEqual(addAmenity(['Wi-Fi'], '  Pool '), {
    amenities: ['Wi-Fi', 'Pool'],
  });
  assert.equal(addAmenity(['Wi-Fi'], ' ').error, 'Type an amenity first.');
  assert.equal(
    addAmenity(['Pool'], 'pool').error,
    'pool is already in the list.',
  );
  assert.equal(
    addAmenity([], 'x'.repeat(51)).error,
    'An amenity can have at most 50 characters.',
  );
  assert.deepEqual(addAmenity([], 'x'.repeat(50)).amenities, ['x'.repeat(50)]);
  const full = Array.from({ length: AMENITIES_MAX }, (_, i) => `A${i}`);
  assert.equal(
    addAmenity(full, 'Spa').error,
    'A hotel can have at most 30 amenities.',
  );
});

test('shows the API message about the list or one of its amenities', () => {
  assert.equal(amenitiesError({ name: 'x' }), undefined);
  assert.equal(
    amenitiesError({
      'amenities.2': 'each value in amenities should not be empty',
    }),
    'each value in amenities should not be empty',
  );
  assert.equal(amenitiesError({ amenities: 'too many' }), 'too many');
});
