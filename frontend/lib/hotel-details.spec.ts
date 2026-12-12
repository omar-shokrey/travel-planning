import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  describeStayTiers,
  hasStayDates,
  hotelBookingHref,
  hotelDetailsHref,
  hotelSearchBackHref,
  readHotelDetailsQuery,
  selectionSummary,
} from './hotel-details.ts';

const STAY = {
  checkIn: '2027-03-01',
  checkOut: '2027-03-04',
  guests: '2',
  rooms: '1',
};

test('the address gives the stay and both pages', () => {
  const query = readHotelDetailsQuery({
    checkIn: ' 2027-03-01 ',
    checkOut: '2027-03-04',
    guests: '2',
    rooms: '1',
    roomsPage: '2',
    reviewPage: '3',
  });
  assert.deepEqual(query, { stay: STAY, roomsPage: 2, reviewPage: 3 });
  assert.equal(hasStayDates(query.stay), true);
});

test('no dates, or only one, cannot ask for rooms; wrong pages are 1', () => {
  const query = readHotelDetailsQuery({
    checkIn: '2027-03-01',
    reviewPage: 'x',
    roomsPage: '-1',
  });
  assert.equal(hasStayDates(query.stay), false);
  assert.equal(query.reviewPage, 1);
  assert.equal(query.roomsPage, 1);
});

test('the hotel address keeps the stay and leaves out empty values and page 1', () => {
  assert.equal(
    hotelDetailsHref('h1', {
      checkIn: '',
      checkOut: '',
      guests: '',
      rooms: '',
    }),
    '/hotels/h1',
  );
  assert.equal(
    hotelDetailsHref('h1', STAY, { reviewPage: 2, roomsPage: 1 }),
    '/hotels/h1?checkIn=2027-03-01&checkOut=2027-03-04&guests=2&rooms=1&reviewPage=2',
  );
});

test('back to search keeps the city and the stay', () => {
  assert.equal(
    hotelSearchBackHref(STAY, 'cairo'),
    '/hotels?cityId=cairo&checkIn=2027-03-01&checkOut=2027-03-04&guests=2&rooms=1',
  );
});

test('the booking link keeps the dates and the chosen room ids', () => {
  assert.equal(
    hotelBookingHref('h1', STAY, ['r1', 'r2']),
    '/hotels/h1/book?checkIn=2027-03-01&checkOut=2027-03-04&rooms=r1%2Cr2',
  );
});

test('the running total adds the chosen rooms only', () => {
  const rooms = [
    { id: 'a', totalPrice: 30000, maxOccupancy: 2 },
    { id: 'b', totalPrice: 45050, maxOccupancy: 3 },
    { id: 'c', totalPrice: 99999, maxOccupancy: 4 },
  ];
  assert.deepEqual(selectionSummary(rooms, new Set(['a', 'b'])), {
    count: 2,
    total: 75050,
    capacity: 5,
  });
  assert.deepEqual(selectionSummary(rooms, new Set()), {
    count: 0,
    total: 0,
    capacity: 0,
  });
});

test('the cancellation tiers in words, before check-in', () => {
  assert.deepEqual(describeStayTiers([]), ['No refund if you cancel.']);
  assert.deepEqual(
    describeStayTiers([
      { daysBefore: 7, refundPercent: 50 },
      { daysBefore: 30, refundPercent: 100 },
    ]),
    [
      'Cancel 30 days or more before check-in: 100% refund.',
      'Cancel 7 to 29 days before check-in: 50% refund.',
      'Cancel less than 7 days before check-in: no refund.',
    ],
  );
  assert.deepEqual(describeStayTiers([{ daysBefore: 0, refundPercent: 20 }]), [
    'Cancel any time before check-in: 20% refund.',
  ]);
});

test('a search card keeps one guest and one room in the hotel address', () => {
  assert.equal(
    hotelDetailsHref('h1', {
      checkIn: '2027-03-01',
      checkOut: '2027-03-04',
      guests: '1',
      rooms: '1',
    }),
    '/hotels/h1?checkIn=2027-03-01&checkOut=2027-03-04&guests=1&rooms=1',
  );
});
