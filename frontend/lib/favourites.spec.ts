import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  canSaveFavourites,
  favouritesHref,
  findFavouriteId,
  readFavouritesQuery,
} from './favourites.ts';

const TARGET = 'target';

/** A list of `count` favourites in pages of 2, and the pages that were read. */
function listOf(count: number, savedAt?: number) {
  const read: number[] = [];
  const items = Array.from({ length: count }, (_, index) => ({
    id: `favourite-${index}`,
    targetId: index === savedAt ? TARGET : `other-${index}`,
  }));
  const loadPage = async (page: number) => {
    read.push(page);
    return {
      items: items.slice((page - 1) * 2, page * 2),
      meta: { totalPages: Math.ceil(count / 2) },
    };
  };
  return { loadPage, read };
}

test('the address gives the type and the page', () => {
  assert.deepEqual(readFavouritesQuery({ type: 'hotel', page: '3' }), {
    type: 'hotel',
    page: 3,
  });
  assert.deepEqual(readFavouritesQuery({ type: ['itinerary', 'hotel'] }), {
    type: 'itinerary',
    page: 1,
  });
});

test('values that are not a type or a page are ignored', () => {
  for (const type of ['', 'flight', 'Hotel', 'toString'])
    assert.equal(readFavouritesQuery({ type }).type, undefined);
  for (const page of ['', '0', '-2', '1.5', 'abc'])
    assert.equal(readFavouritesQuery({ page }).page, 1);
});

test('an address leaves out "all" and page 1', () => {
  assert.equal(favouritesHref(undefined), '/favourites');
  assert.equal(favouritesHref(undefined, 1), '/favourites');
  assert.equal(favouritesHref('hotel'), '/favourites?type=hotel');
  assert.equal(
    favouritesHref('itinerary', 2),
    '/favourites?type=itinerary&page=2',
  );
});

test('guests see the heart, staff do not', () => {
  assert.equal(canSaveFavourites(null), true);
  assert.equal(canSaveFavourites({ role: 'user' }), true);
  assert.equal(canSaveFavourites({ role: 'admin' }), false);
  assert.equal(canSaveFavourites({ role: 'hotel_moderator' }), false);
  assert.equal(canSaveFavourites({ role: 'airline_moderator' }), false);
});

test('the lookup gives the id of the favourite and stops at its page', async () => {
  const { loadPage, read } = listOf(7, 3);
  assert.equal(await findFavouriteId(TARGET, loadPage), 'favourite-3');
  assert.deepEqual(read, [1, 2]);
});

test('the lookup reads every page when the target is not saved', async () => {
  const { loadPage, read } = listOf(5);
  assert.equal(await findFavouriteId(TARGET, loadPage), null);
  assert.deepEqual(read, [1, 2, 3]);
});

test('an empty list is read once', async () => {
  const { loadPage, read } = listOf(0);
  assert.equal(await findFavouriteId(TARGET, loadPage), null);
  assert.deepEqual(read, [1]);
});
