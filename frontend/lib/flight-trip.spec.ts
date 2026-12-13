import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  arrivalDayNote,
  flightBookingHref,
  flightDetailsHref,
  formatMinutes,
  readTripChoice,
  roundTripProblem,
  seatsLeft,
} from './flight-trip.ts';

const ID = '6741a2b3c4d5e6f708192a3b';
const RETURN_ID = '6741a2b3c4d5e6f708192a3c';

test('the choice is read from the address', () => {
  assert.deepEqual(
    readTripChoice({
      cabin: 'business',
      passengers: '3',
      returnFlightId: RETURN_ID,
      returnCabin: 'economy',
    }),
    {
      cabin: 'business',
      passengers: 3,
      returnFlightId: RETURN_ID,
      returnCabin: 'economy',
    },
  );
});

test('wrong values are dropped, and one passenger is the default', () => {
  const nothing = {
    cabin: undefined,
    passengers: 1,
    returnFlightId: undefined,
    returnCabin: undefined,
  };
  assert.deepEqual(readTripChoice({}), nothing);
  for (const passengers of ['0', '10', '1.5', '-2', 'many']) {
    assert.deepEqual(
      readTripChoice({ passengers, cabin: 'toString', returnCabin: 'first' }),
      nothing,
    );
  }
});

test('the details and booking addresses keep the whole choice', () => {
  const choice = {
    cabin: 'economy',
    passengers: 2,
    returnFlightId: RETURN_ID,
    returnCabin: 'first',
  } as const;
  const query = `cabin=economy&passengers=2&returnFlightId=${RETURN_ID}&returnCabin=first`;
  assert.equal(flightDetailsHref(ID, choice), `/flights/${ID}?${query}`);
  assert.equal(flightBookingHref(ID, choice), `/flights/${ID}/book?${query}`);
});

test('what is not chosen is left out of the address', () => {
  assert.equal(
    flightDetailsHref(ID, { passengers: 1, returnCabin: 'first' }),
    `/flights/${ID}?passengers=1`,
  );
});

test('a duration in hours and minutes', () => {
  assert.equal(formatMinutes(115), '1 h 55 m');
  assert.equal(formatMinutes(660), '11 h 0 m');
  assert.equal(formatMinutes(45), '45 m');
});

test('the arrival date against the departure date', () => {
  assert.equal(arrivalDayNote('2027-01-15T10:00', '2027-01-15T15:00'), null);
  assert.equal(
    arrivalDayNote('2027-01-31T23:50', '2027-02-01T00:10'),
    '+1 day',
  );
  assert.equal(
    arrivalDayNote('2027-01-15T22:00', '2027-01-17T01:00'),
    '+2 days',
  );
  assert.equal(
    arrivalDayNote('2027-01-15T00:30', '2027-01-14T18:00'),
    '-1 day',
  );
});

test('few seats are marked, and the party must fit', () => {
  assert.deepEqual(seatsLeft(6, 1), {
    text: '6 seats left',
    low: false,
    bookable: true,
  });
  assert.deepEqual(seatsLeft(5, 5), {
    text: '5 seats left',
    low: true,
    bookable: true,
  });
  assert.equal(seatsLeft(1, 1).text, '1 seat left');
  assert.deepEqual(seatsLeft(2, 3), {
    text: '2 seats left, too few for 3 passengers',
    low: true,
    bookable: false,
  });
  assert.deepEqual(seatsLeft(0, 1), {
    text: 'Sold out',
    low: false,
    bookable: false,
  });
});

test('a round trip flies back, after the outbound flight arrives', () => {
  const outbound = {
    departureAirport: 'CAI',
    arrivalAirport: 'JFK',
    departureAt: '2027-01-15T08:00:00.000Z',
    arrivalAt: '2027-01-15T20:00:00.000Z',
  };
  const back = {
    departureAirport: 'JFK',
    arrivalAirport: 'CAI',
    departureAt: '2027-01-15T20:01:00.000Z',
    arrivalAt: '2027-01-16T07:00:00.000Z',
  };
  assert.equal(roundTripProblem(outbound, back), null);
  assert.match(
    roundTripProblem(outbound, { ...back, departureAt: outbound.arrivalAt })!,
    /after the outbound/,
  );
  assert.match(
    roundTripProblem(outbound, { ...back, arrivalAirport: 'LHR' })!,
    /from JFK to CAI/,
  );
});
