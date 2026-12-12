import assert from 'node:assert/strict';
import { test } from 'node:test';
import { hotelHref } from './hotel-link.ts';

test('a hotel with no stay opens its plain page', () => {
  assert.equal(hotelHref('h1'), '/hotels/h1');
  assert.equal(
    hotelHref('h1', { checkIn: '', checkOut: ' ', guests: '' }),
    '/hotels/h1',
  );
});

test('the stay of the search goes along, in the search order', () => {
  assert.equal(
    hotelHref('h1', {
      rooms: 2,
      guests: '3',
      checkOut: '2027-03-04',
      checkIn: '2027-03-01',
    }),
    '/hotels/h1?checkIn=2027-03-01&checkOut=2027-03-04&guests=3&rooms=2',
  );
});

test('the id is encoded', () => {
  assert.equal(hotelHref('a/b'), '/hotels/a%2Fb');
});
