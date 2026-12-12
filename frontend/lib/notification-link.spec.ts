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

test('a hotel has no page yet, so no link', () => {
  assert.equal(notificationLink('hotel', ID), null);
});

test('a notification about nothing has no link', () => {
  assert.equal(notificationLink(null, null), null);
  assert.equal(notificationLink('flight_booking', null), null);
});
