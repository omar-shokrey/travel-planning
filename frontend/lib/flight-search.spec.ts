import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  flightSearchHref,
  formatDuration,
  readFlightSearch,
  readRoundTripPick,
} from './flight-search.ts';

const HOME = {
  from: 'cai',
  to: 'JFK',
  departureDate: '2027-06-15',
  returnDate: '',
  passengers: '2',
};

test('the home form becomes the query of the API, without empty fields', () => {
  const { params, page } = readFlightSearch(HOME);
  assert.deepEqual(params, {
    departureAirport: 'CAI',
    arrivalAirport: 'JFK',
    departureDate: '2027-06-15',
    passengers: 2,
  });
  assert.equal(page, 1);
});

test('a round trip, filters in dollars sent as cents, and a page', () => {
  const { params } = readFlightSearch({
    ...HOME,
    returnDate: '2027-06-20',
    cabin: 'business',
    minPrice: '100',
    maxPrice: '250.5',
    sortBy: 'price',
    sortOrder: 'desc',
    page: '3',
  });
  assert.deepEqual(params, {
    departureAirport: 'CAI',
    arrivalAirport: 'JFK',
    departureDate: '2027-06-15',
    returnDate: '2027-06-20',
    passengers: 2,
    cabin: 'business',
    minPrice: 10000,
    maxPrice: 25050,
    sortBy: 'price',
    sortOrder: 'desc',
    page: 3,
  });
});

test('no search yet: nothing is asked', () => {
  assert.equal(readFlightSearch({}).params, null);
  assert.equal(readFlightSearch({ from: 'CAI' }).params, null);
  assert.equal(readFlightSearch({}).form.passengers, '1');
});

test('a minimum above the maximum is refused before the call', () => {
  const { params, errors } = readFlightSearch({
    ...HOME,
    minPrice: '500',
    maxPrice: '100',
  });
  assert.equal(params, null);
  assert.match(errors.maxPrice ?? '', /cannot be below/);
});

test('a wrong amount, an unknown cabin and an unknown sort are dropped', () => {
  const wrong = readFlightSearch({ ...HOME, minPrice: '-5' });
  assert.ok(wrong.errors.minPrice);

  const { params } = readFlightSearch({
    ...HOME,
    cabin: 'toString',
    sortBy: 'nope',
    sortOrder: 'up',
  });
  assert.equal(params?.cabin, undefined);
  assert.equal(params?.sortBy, undefined);
  assert.equal(params?.sortOrder, undefined);
});

test('the address keeps the search and changes one value', () => {
  const { form } = readFlightSearch({ ...HOME, sortBy: 'price' });
  assert.equal(
    flightSearchHref(form, { page: 2 }),
    '/flights?from=CAI&to=JFK&departureDate=2027-06-15&passengers=2&sortBy=price&page=2',
  );
  assert.equal(
    flightSearchHref(form, { sortBy: '' }),
    '/flights?from=CAI&to=JFK&departureDate=2027-06-15&passengers=2',
  );
});

test('the picked flights of a round trip stay in the address', () => {
  const { form } = readFlightSearch({ ...HOME, returnDate: '2027-06-20' });
  const href = flightSearchHref(form, {
    outboundFlightId: 'a1',
    returnFlightId: '',
    page: 2,
  });
  const query = Object.fromEntries(new URLSearchParams(href.split('?')[1]));
  assert.equal(query.page, '2');
  assert.equal('returnFlightId' in query, false);
  assert.deepEqual(readRoundTripPick(query), {
    outboundFlightId: 'a1',
    returnFlightId: '',
  });
});

test('the duration of a flight', () => {
  assert.equal(
    formatDuration('2027-01-15T08:00:00.000Z', '2027-01-15T20:05:00.000Z'),
    '12h 05m',
  );
  assert.equal(formatDuration('x', 'y'), '');
});
