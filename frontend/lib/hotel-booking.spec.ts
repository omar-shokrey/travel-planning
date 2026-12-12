import assert from 'node:assert/strict';
import { test } from 'node:test';
import { hotelBookingHref } from './hotel-details.ts';
import {
  guestErrors,
  hotelBookingBlocker,
  hotelPaymentHref,
  readHotelBookingQuery,
  startGuests,
  stayTotal,
  toBookingBody,
} from './hotel-booking.ts';

const ROOMS = [
  { id: 'r1', number: '101', maxOccupancy: 2 },
  { id: 'r2', number: '102', maxOccupancy: 3 },
];

test('reads the address the hotel page builds', () => {
  const href = hotelBookingHref(
    'h1',
    { checkIn: '2027-03-01', checkOut: '2027-03-04' },
    ['r1', 'r2'],
  );
  const query = Object.fromEntries(new URL(href, 'http://x').searchParams);
  assert.deepEqual(readHotelBookingQuery(query), {
    checkIn: '2027-03-01',
    checkOut: '2027-03-04',
    roomIds: ['r1', 'r2'],
  });
});

test('each room once, no empty ids, at most 20', () => {
  assert.deepEqual(readHotelBookingQuery({ rooms: 'r1,,r2,r1, ' }).roomIds, [
    'r1',
    'r2',
  ]);
  const many = Array.from({ length: 25 }, (_, index) => `r${index}`).join(',');
  assert.equal(readHotelBookingQuery({ rooms: many }).roomIds.length, 20);
  assert.deepEqual(readHotelBookingQuery({}).roomIds, []);
});

test('one adult in each room to start, which is valid', () => {
  const guests = startGuests(['r1', 'r2']);
  assert.deepEqual(guests[0], { roomId: 'r1', adults: '1', childAges: [] });
  assert.deepEqual(guestErrors(guests, ROOMS), {});
});

test('too many guests is named on its room', () => {
  const guests = [
    { roomId: 'r1', adults: '2', childAges: ['4'] },
    { roomId: 'r2', adults: '3', childAges: [] },
  ];
  assert.deepEqual(guestErrors(guests, ROOMS), {
    'rooms.0.adults': 'This room takes at most 2 guests; you have 3.',
  });
});

test('a room without guests, a wrong number and a child without an age', () => {
  const guests = [
    { roomId: 'r1', adults: '0', childAges: [] },
    { roomId: 'r2', adults: '1.5', childAges: [''] },
  ];
  assert.deepEqual(guestErrors(guests, ROOMS), {
    'rooms.0.adults': 'Each room needs at least one guest.',
    'rooms.1.adults': 'Enter a whole number of adults, 0 or more.',
  });
  assert.deepEqual(
    guestErrors([{ roomId: 'r2', adults: '1', childAges: ['3', ''] }], ROOMS),
    { 'rooms.0.childAges': "Choose each child's age." },
  );
});

test('children only, in every room, is no adult in the reservation', () => {
  const guests = [
    { roomId: 'r1', adults: '0', childAges: ['8'] },
    { roomId: 'r2', adults: '0', childAges: ['10', '12'] },
  ];
  assert.deepEqual(guestErrors(guests, ROOMS), {
    rooms: 'A reservation needs at least one adult.',
  });
  // One adult anywhere is enough: a room may have only children.
  guests[1].adults = '1';
  assert.deepEqual(guestErrors(guests, ROOMS), {});
});

test('the body has the guests and nothing the API decides', () => {
  const body = toBookingBody(
    'h1',
    { checkIn: '2027-03-01', checkOut: '2027-03-04' },
    [
      { roomId: 'r1', adults: '2', childAges: ['7', '0'] },
      { roomId: 'r2', adults: '1', childAges: [] },
    ],
  );
  assert.deepEqual(body, {
    hotelId: 'h1',
    checkIn: '2027-03-01',
    checkOut: '2027-03-04',
    rooms: [
      { roomId: 'r1', adults: 2, childAges: [7, 0] },
      { roomId: 'r2', adults: 1, childAges: [] },
    ],
  });
  for (const field of ['price', 'total', 'status', 'userId', 'ownerId'])
    assert.equal(JSON.stringify(body).includes(`"${field}"`), false, field);
});

test('the total is the sum of the API room totals', () => {
  assert.equal(
    stayTotal([{ totalPrice: 27000 }, { totalPrice: 30750 }]),
    57750,
  );
  assert.equal(stayTotal([]), 0);
});

test('the payment page of a held reservation', () => {
  assert.equal(hotelPaymentHref('b1'), '/payments/hotel/b1');
});

test('every 409 is about the rooms', () => {
  for (const message of [
    'Not free for the whole stay: room 101. Nothing was held.',
    'A room was taken by someone else a moment ago, or is no longer available. Nothing was held; please search again.',
  ])
    assert.deepEqual(hotelBookingBlocker(409, message), {
      kind: 'taken',
      message,
    });
});

test('only the unverified email offers the link again', () => {
  const unverified = 'Verify your email address before booking';
  assert.deepEqual(hotelBookingBlocker(403, unverified), {
    kind: 'verify',
    message: unverified,
  });
  const suspended = 'Your account is suspended';
  assert.deepEqual(hotelBookingBlocker(403, suspended), {
    kind: 'other',
    message: suspended,
  });
});

test('other statuses do not block the reservation', () => {
  assert.equal(hotelBookingBlocker(400, 'Validation failed'), null);
});
