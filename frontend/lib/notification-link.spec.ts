import assert from 'node:assert/strict';
import { test } from 'node:test';
import { notificationLink } from './notification-link.ts';

const ID = '6741a2b3c4d5e6f708192a3b';

test('a booking opens its list on the trips page', () => {
  assert.deepEqual(notificationLink('flight_booking', ID), {
    href: '/trips#flights',
    label: 'See your flight bookings',
  });
  assert.deepEqual(notificationLink('hotel_booking', ID), {
    href: '/trips#hotels',
    label: 'See your hotel bookings',
  });
});

test('a flight opens its details page (FLT-17)', () => {
  assert.deepEqual(notificationLink('flight', ID), {
    href: `/flights/${ID}`,
    label: 'See the flight',
  });
});

test('a hotel opens its page', () => {
  assert.deepEqual(notificationLink('hotel', ID), {
    href: `/hotels/${ID}`,
    label: 'See the hotel',
  });
  assert.equal(notificationLink('hotel', 'a/b')?.href, '/hotels/a%2Fb');
  assert.equal(notificationLink('hotel', null), null);
});

test('a notification about nothing has no link', () => {
  assert.equal(notificationLink(null, null), null);
  assert.equal(notificationLink('flight_booking', null), null);
});
