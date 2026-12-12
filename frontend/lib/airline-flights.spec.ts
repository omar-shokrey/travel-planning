import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  airlineFlightsHref,
  airportsLocked,
  cabinChanges,
  cabinsLeft,
  cancelDescription,
  cancelResult,
  changesTimes,
  confirmedBookings,
  type Flight,
  flightChanges,
  flightInputErrors,
  flightListParams,
  flightMessage,
  readCabinInput,
  readFlightFilters,
  seatsTaken,
  toCreateFlightBody,
  zoneLabel,
} from './airline-flights.ts';

const cabin = {
  id: 'c1',
  cabin: 'economy' as const,
  totalSeats: 180,
  availableSeats: 180,
  price: 25000,
  currency: 'USD',
  freeBags: 1,
  maxBagKg: 23,
};

const flight = {
  departureAirport: 'CAI',
  arrivalAirport: 'DXB',
  departureLocal: '2027-06-15T14:30:00',
  arrivalLocal: '2027-06-15T19:00:00',
  cabins: [cabin],
} as unknown as Flight;

test('reads the status filter and the page, and never sends an empty one', () => {
  assert.deepEqual(readFlightFilters({ status: 'cancelled', page: '2' }), {
    status: 'cancelled',
    page: 2,
  });
  assert.deepEqual(readFlightFilters({ status: 'landed', page: '0' }), {
    status: '',
    page: 1,
  });
  assert.deepEqual(flightListParams(''), {});
  assert.deepEqual(flightListParams('departed', 3), {
    status: 'departed',
    page: 3,
  });
  assert.equal(airlineFlightsHref(''), '/airline/flights');
  assert.equal(
    airlineFlightsHref('scheduled', 2),
    '/airline/flights?status=scheduled&page=2',
  );
});

test("names the airport's zone with its offset on that date", () => {
  assert.equal(
    zoneLabel('Africa/Cairo', '2027-01-15T10:00'),
    'Africa/Cairo, UTC+2',
  );
  assert.equal(
    zoneLabel('Asia/Kolkata', '2027-01-15T10:00'),
    'Asia/Kolkata, UTC+5:30',
  );
  assert.equal(
    zoneLabel('Europe/London', '2027-01-15T10:00'),
    'Europe/London, UTC+0',
  );
  assert.equal(
    zoneLabel('Europe/London', '2027-07-15T10:00'),
    'Europe/London, UTC+1',
  );
  assert.equal(
    zoneLabel('America/New_York', '', new Date('2027-01-15T12:00:00Z')),
    'America/New_York, UTC-5',
  );
});

test('checks what needs no server and sends the times as typed', () => {
  const input = {
    flightNumber: ' ms 1 ',
    departureAirport: 'CAI',
    arrivalAirport: 'CAI',
    departureLocal: '',
    arrivalLocal: '2027-06-15T19:00',
  };
  assert.deepEqual(Object.keys(flightInputErrors(input)), [
    'flightNumber',
    'arrivalAirport',
    'departureLocal',
  ]);
  assert.deepEqual(
    flightInputErrors({ ...input, flightNumber: 'x' }, { withNumber: false }),
    {
      arrivalAirport: 'Choose an arrival airport other than the departure.',
      departureLocal: 'Enter the departure date and time.',
    },
  );
  assert.deepEqual(
    toCreateFlightBody({
      ...input,
      flightNumber: ' ms123 ',
      arrivalAirport: 'DXB',
      departureLocal: '2027-06-15T14:30',
    }),
    {
      flightNumber: 'MS123',
      departureAirport: 'CAI',
      arrivalAirport: 'DXB',
      departureLocal: '2027-06-15T14:30',
      arrivalLocal: '2027-06-15T19:00',
    },
  );
});

test('a flight change sends only what changed, never locked airports', () => {
  const same = {
    departureAirport: 'CAI',
    arrivalAirport: 'DXB',
    departureLocal: '2027-06-15T14:30',
    arrivalLocal: '2027-06-15T19:00',
  };
  assert.equal(flightChanges(flight, same), null);
  const moved = {
    ...same,
    arrivalLocal: '2027-06-15T19:30',
    arrivalAirport: 'LHR',
  };
  assert.deepEqual(flightChanges(flight, moved), {
    arrivalAirport: 'LHR',
    arrivalLocal: '2027-06-15T19:30',
  });
  const locked = flightChanges(flight, moved, { airportsLocked: true });
  assert.deepEqual(locked, { arrivalLocal: '2027-06-15T19:30' });
  assert.equal(changesTimes(locked ?? {}), true);
  assert.equal(changesTimes({ arrivalAirport: 'LHR' }), false);
});

test('airports lock once a seat is booked or held, or a booking exists', () => {
  assert.equal(seatsTaken({ totalSeats: 180, availableSeats: 175 }), 5);
  assert.equal(airportsLocked(flight, 0), false);
  assert.equal(airportsLocked(flight, 1), true);
  assert.equal(
    airportsLocked({ cabins: [{ ...cabin, availableSeats: 179 }] }, 0),
    true,
  );
  assert.equal(
    confirmedBookings([{ status: 'confirmed' }, { status: 'cancelled' }]),
    1,
  );
});

test('each cabin can be added once', () => {
  assert.deepEqual(
    cabinsLeft(flight).map(({ value }) => value),
    ['premium_economy', 'business', 'first'],
  );
});

test('cabin numbers are checked like the API, and money is sent in cents', () => {
  const ok = readCabinInput(
    { totalSeats: '120', price: '250.5', freeBags: '0', maxBagKg: '23' },
    'USD',
  );
  assert.deepEqual(ok, {
    values: { totalSeats: 120, price: 25050, freeBags: 0, maxBagKg: 23 },
    errors: {},
  });
  const bad = readCabinInput(
    { totalSeats: '1.5', price: '0', freeBags: '11', maxBagKg: '0' },
    'USD',
  );
  assert.deepEqual(Object.keys(bad.errors), [
    'totalSeats',
    'price',
    'freeBags',
    'maxBagKg',
  ]);
  assert.equal(
    readCabinInput(
      { totalSeats: '4', price: '1', freeBags: '0', maxBagKg: '1' },
      'USD',
      5,
    ).errors.totalSeats,
    'Enter a whole number from 5 (seats already booked or held) to 1000.',
  );
  assert.equal(
    readCabinInput(
      { totalSeats: '1', price: '1000000.01', freeBags: '0', maxBagKg: '1' },
      'USD',
    ).errors.price,
    'Enter a price above 0, up to 1000000.00 USD.',
  );
  assert.deepEqual(
    cabinChanges(cabin, {
      totalSeats: 180,
      price: 26000,
      freeBags: 1,
      maxBagKg: 23,
    }),
    { price: 26000 },
  );
  assert.equal(
    cabinChanges(cabin, {
      totalSeats: 180,
      price: 25000,
      freeBags: 1,
      maxBagKg: 23,
    }),
    null,
  );
});

test("the API's field names read as the form's", () => {
  assert.equal(
    flightMessage(
      'Arrival local must be after departureLocal, compared in UTC',
    ),
    'The arrival must be after the departure, compared in UTC',
  );
  assert.equal(
    flightMessage('Departure local must be in the future'),
    'The departure must be in the future',
  );
  assert.equal(
    flightMessage('Arrival airport must be different from departureAirport'),
    'The arrival airport must be different from the departure airport',
  );
  assert.equal(flightMessage(undefined), undefined);
});

test('the cancel text gives the real number, and the toast the counts', () => {
  assert.match(
    cancelDescription(3),
    /All 3 confirmed bookings are cancelled and refunded 100%\. Passengers are notified\. This cannot be undone\.$/,
  );
  assert.match(cancelDescription(1), /Its 1 confirmed booking is cancelled/);
  assert.match(cancelDescription(0), /no confirmed bookings/);
  assert.equal(
    cancelResult({
      flight: { flightNumber: 'MS123' },
      cancelledBookings: 1,
      expiredHolds: 2,
    }),
    'MS123 is cancelled: 1 booking cancelled and refunded, 2 holds released.',
  );
});
