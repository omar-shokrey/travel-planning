import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  canCancelFlight,
  canCancelHotel,
  cancellationQuote,
  eTicketFileName,
  flightBookingPageHref,
  hotelBookingPageHref,
  refundExplanation,
} from './booking-details.ts';

const NOW = new Date('2026-12-13T10:00:00.000Z');

function booking(
  status: Parameters<typeof canCancelFlight>[0]['status'],
  departures: (string | null)[],
  flightStatus: 'scheduled' | 'cancelled' | 'departed' = 'scheduled',
) {
  return {
    status,
    flights: departures.map((departureAt) =>
      departureAt === null ? null : { departureAt, status: flightStatus },
    ),
  };
}

test('a confirmed flight booking can be cancelled until its first departure', () => {
  const at = (departure: string) =>
    canCancelFlight(booking('confirmed', [departure]), NOW);
  assert.equal(at('2026-12-13T10:00:00.001Z'), true);
  // The API refuses it from the minute of departure on.
  assert.equal(at('2026-12-13T10:00:00.000Z'), false);
  assert.equal(at('2026-12-13T09:59:00.000Z'), false);
});

test('a round trip follows its first flight, not its return', () => {
  const trip = booking('confirmed', [
    '2026-12-12T08:00:00.000Z',
    '2026-12-20T08:00:00.000Z',
  ]);
  assert.equal(canCancelFlight(trip, NOW), false);
});

test('no other status of a flight booking can be cancelled', () => {
  for (const status of [
    'pending_payment',
    'completed',
    'expired',
    'cancelled',
  ] as const) {
    const later = booking(status, ['2026-12-20T08:00:00.000Z']);
    assert.equal(canCancelFlight(later, NOW), false, status);
  }
});

test('a flight that is gone or cancelled by its airline cannot be cancelled', () => {
  assert.equal(canCancelFlight(booking('confirmed', [null]), NOW), false);
  assert.equal(canCancelFlight(booking('confirmed', []), NOW), false);
  const cancelled = booking(
    'confirmed',
    ['2026-12-20T08:00:00.000Z'],
    'cancelled',
  );
  assert.equal(canCancelFlight(cancelled, NOW), false);
});

test('a confirmed stay can be cancelled until the day before check-in', () => {
  const on = (checkIn: string) =>
    canCancelHotel({ status: 'confirmed', checkIn }, NOW);
  assert.equal(on('2026-12-14'), true);
  assert.equal(on('2026-12-13'), false);
  assert.equal(on('2026-12-12'), false);
});

test('the day of a stay is the UTC day, as in the API', () => {
  const stay = { status: 'confirmed', checkIn: '2026-12-14' } as const;
  assert.equal(canCancelHotel(stay, new Date('2026-12-13T23:59:59Z')), true);
  assert.equal(canCancelHotel(stay, new Date('2026-12-14T00:00:00Z')), false);
});

test('no other status of a stay can be cancelled', () => {
  for (const status of [
    'pending_payment',
    'completed',
    'expired',
    'cancelled',
  ] as const)
    assert.equal(
      canCancelHotel({ status, checkIn: '2026-12-20' }, NOW),
      false,
      status,
    );
});

test('the quote says the refund of the API in words', () => {
  const quote = {
    refundAmount: 10712,
    refundPercent: 50,
    daysRemaining: 12,
    currency: 'USD',
  };
  assert.equal(
    cancellationQuote(quote, 'departure'),
    'You get $107.12 back (50%) — 12 days before departure.',
  );
  assert.equal(
    cancellationQuote({ ...quote, daysRemaining: 1 }, 'check-in'),
    'You get $107.12 back (50%) — 1 day before check-in.',
  );
  assert.equal(
    cancellationQuote({ ...quote, daysRemaining: 0 }, 'departure'),
    'You get $107.12 back (50%) — less than 1 day before departure.',
  );
});

test('a quote of 0% says that nothing comes back', () => {
  assert.equal(
    cancellationQuote(
      { refundAmount: 0, refundPercent: 0, daysRemaining: 1, currency: 'USD' },
      'departure',
    ),
    'No refund: you get nothing back — 1 day before departure.',
  );
});

test('each refund status is explained in words', () => {
  assert.match(refundExplanation('pending'), /being processed/);
  assert.match(refundExplanation('refunded'), /sent to the card/);
  assert.match(refundExplanation('failed'), /did not go through/);
});

test('the e-ticket keeps the name of the API, or gets the same one', () => {
  assert.equal(
    eTicketFileName('attachment; filename="e-ticket-FB7K2Q9M.pdf"', 'X'),
    'e-ticket-FB7K2Q9M.pdf',
  );
  assert.equal(eTicketFileName(null, 'FB7K2Q9M'), 'e-ticket-FB7K2Q9M.pdf');
});

test('the details pages', () => {
  assert.equal(flightBookingPageHref('a1'), '/trips/flights/a1');
  assert.equal(hotelBookingPageHref('a/1'), '/trips/hotels/a%2F1');
});
