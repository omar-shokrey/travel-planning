import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  filterBookings,
  flightBookingsHref,
  passengerListFileName,
  passengersFlying,
  readBookingFilter,
} from './airline-flight-bookings.ts';

const flight = { flightNumber: 'MS123', departureDateLocal: '2027-01-15' };

const bookings = [
  { reference: 'A', status: 'confirmed' as const },
  { reference: 'B', status: 'completed' as const },
  { reference: 'C', status: 'cancelled' as const },
];
const references = (status: Parameters<typeof filterBookings>[1]) =>
  filterBookings(bookings, status).map(({ reference }) => reference);

test('reads the filter from the address and drops a value it does not know', () => {
  assert.equal(readBookingFilter({ status: 'confirmed' }), 'confirmed');
  assert.equal(
    readBookingFilter({ status: ['cancelled', 'confirmed'] }),
    'cancelled',
  );
  // Completed is part of Confirmed, not a filter of its own.
  for (const status of ['', 'completed', 'CONFIRMED', 'toString', undefined])
    assert.equal(readBookingFilter({ status }), '');
});

test('shows every booking without a filter, in the order of the API', () => {
  assert.deepEqual(references(''), ['A', 'B', 'C']);
});

test('counts a completed booking under Confirmed, never a cancelled one', () => {
  assert.deepEqual(references('confirmed'), ['A', 'B']);
  assert.deepEqual(references('cancelled'), ['C']);
});

test('builds the address of the page', () => {
  assert.equal(flightBookingsHref('a1'), '/airline/flights/a1/bookings');
  assert.equal(flightBookingsHref('a/1'), '/airline/flights/a%2F1/bookings');
});

test('says how many passengers fly', () => {
  assert.equal(passengersFlying(0), '0 passengers flying');
  assert.equal(passengersFlying(1), '1 passenger flying');
  assert.equal(passengersFlying(142), '142 passengers flying');
});

test('takes the file name from the header when the browser may read it', () => {
  assert.equal(
    passengerListFileName(
      'attachment; filename="passengers-XY9-2027-02-01.csv"',
      flight,
    ),
    'passengers-XY9-2027-02-01.csv',
  );
});

test('builds the same file name when the header is hidden', () => {
  for (const header of [undefined, null, '', 'attachment'])
    assert.equal(
      passengerListFileName(header, flight),
      'passengers-MS123-2027-01-15.csv',
    );
});
