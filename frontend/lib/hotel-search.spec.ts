import assert from 'node:assert/strict';
import { test } from 'node:test';
import { hotelSearchHref, readHotelSearch } from './hotel-search.ts';

const HOME = {
  cityId: 'cairo',
  checkIn: '2027-06-15',
  checkOut: '2027-06-18',
  guests: '2',
};

test('the home form becomes the query of the API, without empty fields', () => {
  const { params, page } = readHotelSearch({ ...HOME, minPrice: '' });
  assert.deepEqual(params, {
    cityId: 'cairo',
    checkIn: '2027-06-15',
    checkOut: '2027-06-18',
    guests: 2,
    rooms: 1,
  });
  assert.equal(page, 1);
});

test('filters per night in dollars are sent as cents, with the rest', () => {
  const { params } = readHotelSearch({
    ...HOME,
    rooms: '2',
    minPrice: '50',
    maxPrice: '120.5',
    minRating: '4',
    sortBy: 'price',
    sortOrder: 'desc',
    page: '2',
  });
  assert.deepEqual(params, {
    cityId: 'cairo',
    checkIn: '2027-06-15',
    checkOut: '2027-06-18',
    guests: 2,
    rooms: 2,
    minPrice: 5000,
    maxPrice: 12050,
    minRating: 4,
    sortBy: 'price',
    sortOrder: 'desc',
    page: 2,
  });
});

test('a city card sends only the city: the search waits for the dates', () => {
  const { params, form } = readHotelSearch({ cityId: 'cairo' });
  assert.equal(params, null);
  assert.equal(form.cityId, 'cairo');
  assert.equal(form.guests, '2');
});

test('a country works in place of a city', () => {
  const { params } = readHotelSearch({
    countryCode: 'eg',
    checkIn: '2027-06-15',
    checkOut: '2027-06-18',
  });
  assert.equal(params?.countryCode, 'EG');
  assert.equal(params?.cityId, undefined);
});

test('a city and its country send only the city, as the API takes one', () => {
  const { params, form } = readHotelSearch({
    countryCode: 'EG',
    cityId: 'cairo',
    checkIn: '2027-06-15',
    checkOut: '2027-06-18',
  });
  assert.equal(params?.cityId, 'cairo');
  assert.equal(params?.countryCode, undefined);
  assert.equal(form.countryCode, 'EG');
});

test('a minimum above the maximum is refused before the call', () => {
  const { params, errors } = readHotelSearch({
    ...HOME,
    minPrice: '300',
    maxPrice: '100',
  });
  assert.equal(params, null);
  assert.match(errors.maxPrice ?? '', /cannot be below/);
});

test('unknown values of the lists are dropped', () => {
  const { params, errors } = readHotelSearch({
    ...HOME,
    minRating: '9',
    sortBy: 'stars',
    minPrice: 'cheap',
  });
  assert.ok(errors.minPrice);
  assert.equal(params, null);

  const ok = readHotelSearch({ ...HOME, minRating: '0', sortOrder: 'up' });
  assert.equal(ok.params?.minRating, undefined);
  assert.equal(ok.params?.sortOrder, undefined);
});

test('the address keeps the search and changes one value', () => {
  const { form } = readHotelSearch({ ...HOME, minRating: '4' });
  assert.equal(
    hotelSearchHref(form, { page: 3 }),
    '/hotels?cityId=cairo&checkIn=2027-06-15&checkOut=2027-06-18&guests=2&rooms=1&minRating=4&page=3',
  );
  assert.equal(
    hotelSearchHref(form, { minRating: '' }),
    '/hotels?cityId=cairo&checkIn=2027-06-15&checkOut=2027-06-18&guests=2&rooms=1',
  );
});
