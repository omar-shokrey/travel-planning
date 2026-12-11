import { Types, type Model, type PipelineStage } from 'mongoose';
import { PLATFORM_CURRENCY } from '../common/constants/currency';
import type { FlightBookingChange } from '../flight-bookings/models/flight-booking-change.schema';
import type { FlightBooking } from '../flight-bookings/models/flight-booking.schema';
import type { Airline } from '../flights/models/airline.schema';
import type { HotelBooking } from '../hotel-bookings/models/hotel-booking.schema';
import type { Hotel } from '../hotels/models/hotel.schema';
import type { Payment } from '../payments/models/payment.schema';
import type { Refund } from '../payments/refunds/models/refund.schema';
import {
  AdminAnalyticsService,
  type FlightAnalyticsRow,
  type HotelAnalyticsRow,
} from './admin-analytics.service';
import { BookingType } from '../payments/enums/booking-type.enum';
import { UNKNOWN_PROVIDER_NAME } from './admin-bookings.constants';
import { ProviderAnalyticsQueryDto } from './dto/provider-analytics-query.dto';

const airlineA = new Types.ObjectId();
const airlineB = new Types.ObjectId();
const airlineC = new Types.ObjectId();
const hotelH = new Types.ObjectId();
const hotelK = new Types.ObjectId();

/** A model whose `find().select().lean().exec()` returns `docs`. */
function findModel(docs: unknown[] = []) {
  const chain = {
    select: jest.fn().mockReturnThis(),
    lean: jest.fn().mockReturnThis(),
    exec: jest.fn().mockResolvedValue(docs),
  };
  return { find: jest.fn().mockReturnValue(chain), chain };
}

/** A cursor over `rows`, as `aggregate().cursor()` gives it. */
async function* cursorOf<T>(rows: T[]): AsyncGenerator<T> {
  for (const row of rows) {
    yield await Promise.resolve(row);
  }
}

const query = (values: Partial<ProviderAnalyticsQueryDto> = {}) =>
  Object.assign(new ProviderAnalyticsQueryDto(), {
    from: '2026-11-01',
    to: '2026-11-30',
    ...values,
  });

const segment = (airlineId: Types.ObjectId, fare: number, seats = 1) => ({
  airlineId,
  fare,
  seatsReserved: seats,
});

function setup(
  options: {
    flights?: FlightAnalyticsRow[];
    hotels?: HotelAnalyticsRow[];
    airlineDocs?: unknown[];
    hotelDocs?: unknown[];
  } = {},
) {
  const flightBookings = {
    aggregate: jest.fn().mockReturnValue({
      cursor: jest
        .fn()
        .mockImplementation(() => cursorOf(options.flights ?? [])),
    }),
  };
  const hotelBookings = {
    aggregate: jest.fn().mockReturnValue({
      exec: jest.fn().mockResolvedValue(options.hotels ?? []),
    }),
  };
  const named = (collectionName: string) => ({
    collection: { collectionName },
  });
  const airlines = findModel(
    options.airlineDocs ?? [
      { _id: airlineA, name: 'Alpha Air', active: true },
      { _id: airlineB, name: 'Beta Air', active: false },
      { _id: airlineC, name: 'Cedar Air' },
    ],
  );
  const hotels = findModel(
    options.hotelDocs ?? [
      { _id: hotelH, name: 'Harbor Hotel', active: true },
      { _id: hotelK, name: 'Kite Hotel', active: true },
    ],
  );
  const service = new AdminAnalyticsService(
    flightBookings as unknown as Model<FlightBooking>,
    hotelBookings as unknown as Model<HotelBooking>,
    named('flight_booking_changes') as unknown as Model<FlightBookingChange>,
    named('payments') as unknown as Model<Payment>,
    named('refunds') as unknown as Model<Refund>,
    airlines as unknown as Model<Airline>,
    hotels as unknown as Model<Hotel>,
  );
  return { service, flightBookings, hotelBookings, airlines, hotels };
}

const lookupsOf = (pipeline: unknown[]) =>
  pipeline.filter(
    (stage): stage is PipelineStage.Lookup =>
      typeof stage === 'object' && stage !== null && '$lookup' in stage,
  );

describe('AdminAnalyticsService (BON-01)', () => {
  describe('buildMatch', () => {
    it('counts confirmed, completed and cancelled bookings made in the period (UTC, both days)', () => {
      expect(setup().service.buildMatch(query())).toEqual({
        status: { $in: ['confirmed', 'completed', 'cancelled'] },
        createdAt: {
          $gte: new Date('2026-11-01T00:00:00.000Z'),
          $lt: new Date('2026-12-01T00:00:00.000Z'),
        },
      });
    });
  });

  describe('pipelines', () => {
    const { service } = setup();
    const match = service.buildMatch(query());

    it('matches the flight bookings first and returns no personal data', () => {
      const pipeline = service.flightPipeline(match);
      const text = JSON.stringify(pipeline);

      expect(pipeline[0]).toEqual({ $match: match });
      for (const field of ['passengers', 'userId', 'reference', 'stripe']) {
        expect(text).not.toContain(field);
      }
    });

    it('sums the succeeded payments and only the completed refunds of a flight booking', () => {
      const [payments, refunds, changes] = lookupsOf(
        service.flightPipeline(match),
      );

      expect(payments.$lookup).toMatchObject({
        from: 'payments',
        localField: '_id',
        foreignField: 'bookingId',
        pipeline: [
          { $match: { bookingType: 'flight', status: 'succeeded' } },
          expect.anything(),
        ],
      });
      // `pending` and `failed` refunds are left out.
      expect(refunds.$lookup).toMatchObject({
        from: 'refunds',
        pipeline: [
          { $match: { bookingType: 'flight', status: 'refunded' } },
          expect.anything(),
        ],
      });
      expect(changes.$lookup).toMatchObject({
        from: 'flight_booking_changes',
        localField: '_id',
        foreignField: 'bookingId',
      });
    });

    it('gives each change its own fare-difference payments and refunds', () => {
      const changes = lookupsOf(service.flightPipeline(match))[2];
      const inner = changes.$lookup.pipeline ?? [];
      const [payments, refunds] = lookupsOf(inner);

      expect(payments.$lookup).toMatchObject({
        from: 'payments',
        pipeline: [
          { $match: { bookingType: 'flight_change', status: 'succeeded' } },
          expect.anything(),
        ],
      });
      expect(refunds.$lookup).toMatchObject({
        from: 'refunds',
        pipeline: [
          { $match: { bookingType: 'flight_change', status: 'refunded' } },
          expect.anything(),
        ],
      });
    });

    it('groups the hotel reservations by hotel in the database', () => {
      const pipeline = service.hotelPipeline(match);
      const [payments, refunds] = lookupsOf(pipeline);

      expect(pipeline[0]).toEqual({ $match: match });
      expect(payments.$lookup).toMatchObject({
        pipeline: [
          { $match: { bookingType: 'hotel', status: 'succeeded' } },
          expect.anything(),
        ],
      });
      expect(refunds.$lookup).toMatchObject({
        pipeline: [
          { $match: { bookingType: 'hotel', status: 'refunded' } },
          expect.anything(),
        ],
      });
      expect(pipeline.at(-1)).toMatchObject({
        $group: { _id: '$hotelId', bookings: { $sum: 1 } },
      });
    });
  });

  describe('providers', () => {
    it('answers an empty period with totals of 0 and no provider, reading no names', async () => {
      const { service, airlines, hotels } = setup();

      expect(await service.providers(query())).toEqual({
        from: '2026-11-01',
        to: '2026-11-30',
        currency: PLATFORM_CURRENCY,
        totals: {
          bookings: 0,
          cancelled: 0,
          grossRevenue: 0,
          refunded: 0,
          netRevenue: 0,
        },
        providers: {
          items: [],
          meta: { page: 1, limit: 10, total: 0, totalPages: 0 },
        },
      });
      expect(airlines.find).not.toHaveBeenCalled();
      expect(hotels.find).not.toHaveBeenCalled();
    });

    it('adds up the hotels, with gross, refunded and net', async () => {
      const { service } = setup({
        hotels: [
          {
            _id: hotelH,
            bookings: 3,
            cancelled: 1,
            grossRevenue: 90000,
            refunded: 15000,
          },
        ],
      });

      const result = await service.providers(
        query({ type: BookingType.Hotel }),
      );

      expect(result.totals).toEqual({
        bookings: 3,
        cancelled: 1,
        grossRevenue: 90000,
        refunded: 15000,
        netRevenue: 75000,
      });
      expect(result.providers.items).toEqual([
        {
          providerType: 'hotel',
          providerId: hotelH.toString(),
          name: 'Harbor Hotel',
          active: true,
          bookings: 3,
          cancelled: 1,
          grossRevenue: 90000,
          refunded: 15000,
          netRevenue: 75000,
        },
      ]);
    });

    it('counts a two-airline booking once in the totals and once for each airline, splitting its money', async () => {
      const { service } = setup({
        flights: [
          {
            status: 'cancelled',
            // A: 10000, B: 20000; 30001 leaves 1 over, which goes to A.
            segments: [segment(airlineA, 10000), segment(airlineB, 20000)],
            paid: 30001,
            refunded: 15000,
            changes: [],
          },
        ],
      });

      const result = await service.providers(
        query({ type: BookingType.Flight }),
      );

      expect(result.totals).toEqual({
        bookings: 1,
        cancelled: 1,
        grossRevenue: 30001,
        refunded: 15000,
        netRevenue: 15001,
      });
      const byName = Object.fromEntries(
        result.providers.items.map((item) => [item.name, item]),
      );
      expect(byName['Alpha Air']).toMatchObject({
        bookings: 1,
        cancelled: 1,
        grossRevenue: 10001,
        refunded: 5000,
        netRevenue: 5001,
      });
      expect(byName['Beta Air']).toMatchObject({
        bookings: 1,
        cancelled: 1,
        grossRevenue: 20000,
        refunded: 10000,
        netRevenue: 10000,
        active: false,
      });
      const sum = (key: 'grossRevenue' | 'refunded') =>
        result.providers.items.reduce((total, item) => total + item[key], 0);
      expect(sum('grossRevenue')).toBe(result.totals.grossRevenue);
      expect(sum('refunded')).toBe(result.totals.refunded);
    });

    it('lists an airline once for a round trip on it', async () => {
      const { service } = setup({
        flights: [
          {
            status: 'confirmed',
            segments: [segment(airlineA, 10000), segment(airlineA, 12000)],
            paid: 22000,
            refunded: 0,
            changes: [],
          },
        ],
      });

      const { providers } = await service.providers(query());

      expect(providers.items).toHaveLength(1);
      expect(providers.items[0]).toMatchObject({
        name: 'Alpha Air',
        bookings: 1,
        grossRevenue: 22000,
      });
    });

    describe('flight changes (FLT-27)', () => {
      /** The net revenue and bookings of each airline of one booking. */
      const airlinesOf = async (row: Omit<FlightAnalyticsRow, 'status'>) => {
        const { service } = setup({
          flights: [{ status: 'confirmed', ...row }],
        });
        const { totals, providers } = await service.providers(query());
        const net = providers.items.reduce((n, i) => n + i.netRevenue, 0);
        // Whatever the changes, the providers add up to the totals.
        expect(net).toBe(totals.netRevenue);
        return {
          totals,
          airlines: Object.fromEntries(
            providers.items.map((i) => [i.name, [i.bookings, i.netRevenue]]),
          ),
        };
      };

      it('leaves the other airline its price when one flight became dearer', async () => {
        // A 10000 + B 10000, then the flight of B became 15000.
        const { totals, airlines } = await airlinesOf({
          segments: [segment(airlineA, 10000), segment(airlineB, 15000)],
          paid: 20000,
          refunded: 0,
          changes: [{ paid: 5000, refunded: 0 }],
        });

        expect(airlines).toEqual({
          'Alpha Air': [1, 10000],
          'Beta Air': [1, 15000],
        });
        expect(totals).toMatchObject({ bookings: 1, grossRevenue: 25000 });
      });

      it('never makes an airline negative when a flight became much cheaper', async () => {
        // A 50000 + B 50000, then B was changed to C at 5000.
        const { totals, airlines } = await airlinesOf({
          segments: [segment(airlineA, 50000), segment(airlineC, 5000)],
          paid: 100000,
          refunded: 0,
          changes: [{ paid: 0, refunded: 45000 }],
        });

        expect(airlines).toEqual({
          'Alpha Air': [1, 50000],
          'Cedar Air': [1, 5000],
        });
        expect(totals).toMatchObject({
          grossRevenue: 100000,
          refunded: 45000,
          netRevenue: 55000,
        });
      });

      it('gives all the money to the last airline after two changes', async () => {
        // A 10000, then B 15000, then C 7000: A and B fly nobody.
        const { airlines } = await airlinesOf({
          segments: [segment(airlineC, 7000)],
          paid: 10000,
          refunded: 0,
          changes: [
            { paid: 5000, refunded: 0 },
            { paid: 0, refunded: 8000 },
          ],
        });

        expect(airlines).toEqual({ 'Cedar Air': [1, 7000] });
      });

      it('nets to nothing for a change that was paid, never applied and refunded', async () => {
        const { totals, airlines } = await airlinesOf({
          segments: [segment(airlineA, 10000)],
          paid: 10000,
          refunded: 0,
          changes: [{ paid: 4000, refunded: 4000 }],
        });

        expect(airlines).toEqual({ 'Alpha Air': [1, 10000] });
        expect(totals).toMatchObject({ grossRevenue: 14000, refunded: 4000 });
      });
    });

    it('runs only the flight side for type=flight', async () => {
      const { service, flightBookings, hotelBookings } = setup();

      await service.providers(query({ type: BookingType.Flight }));

      expect(flightBookings.aggregate).toHaveBeenCalledTimes(1);
      expect(hotelBookings.aggregate).not.toHaveBeenCalled();
    });

    it('runs only the hotel side for type=hotel', async () => {
      const { service, flightBookings, hotelBookings } = setup();

      await service.providers(query({ type: BookingType.Hotel }));

      expect(hotelBookings.aggregate).toHaveBeenCalledTimes(1);
      expect(flightBookings.aggregate).not.toHaveBeenCalled();
    });

    it('runs both sides without a type, adding them up in the totals', async () => {
      const { service, flightBookings, hotelBookings } = setup({
        flights: [
          {
            status: 'completed',
            segments: [segment(airlineB, 5000)],
            paid: 5000,
            refunded: 0,
            changes: [],
          },
        ],
        hotels: [
          {
            _id: hotelK,
            bookings: 2,
            cancelled: 0,
            grossRevenue: 40000,
            refunded: 0,
          },
        ],
      });

      const result = await service.providers(query());

      expect(flightBookings.aggregate).toHaveBeenCalledTimes(1);
      expect(hotelBookings.aggregate).toHaveBeenCalledTimes(1);
      expect(result.totals).toMatchObject({
        bookings: 3,
        grossRevenue: 45000,
        netRevenue: 45000,
      });
      expect(
        result.providers.items.map(({ providerType, name }) => [
          providerType,
          name,
        ]),
      ).toEqual([
        ['hotel', 'Kite Hotel'],
        ['airline', 'Beta Air'],
      ]);
    });

    it('orders by netRevenue, then name, then id, and pages the providers while the totals cover the period', async () => {
      const hotelIds = [0, 1, 2, 3].map(() => new Types.ObjectId());
      const { service } = setup({
        hotels: [
          {
            _id: hotelIds[0],
            bookings: 1,
            cancelled: 0,
            grossRevenue: 100,
            refunded: 0,
          },
          {
            _id: hotelIds[1],
            bookings: 1,
            cancelled: 0,
            grossRevenue: 900,
            refunded: 0,
          },
          {
            _id: hotelIds[2],
            bookings: 1,
            cancelled: 0,
            grossRevenue: 100,
            refunded: 0,
          },
          {
            _id: hotelIds[3],
            bookings: 1,
            cancelled: 0,
            grossRevenue: 100,
            refunded: 0,
          },
        ],
        hotelDocs: [
          { _id: hotelIds[0], name: 'Zeta', active: true },
          { _id: hotelIds[1], name: 'Omega', active: true },
          { _id: hotelIds[2], name: 'Alpha', active: true },
          { _id: hotelIds[3], name: 'Alpha', active: true },
        ],
      });
      const alphas = [hotelIds[2], hotelIds[3]]
        .map((id) => id.toString())
        .sort();

      const first = await service.providers(query({ limit: 2 }));
      const second = await service.providers(query({ limit: 2, page: 2 }));

      expect(first.providers.items.map((i) => i.name)).toEqual([
        'Omega',
        'Alpha',
      ]);
      expect(first.providers.items[1].providerId).toBe(alphas[0]);
      expect(second.providers.items.map((i) => i.providerId)).toEqual([
        alphas[1],
        hotelIds[0].toString(),
      ]);
      expect(first.providers.meta).toEqual({
        page: 1,
        limit: 2,
        total: 4,
        totalPages: 2,
      });
      expect(second.totals).toEqual(first.totals);
      expect(first.totals.grossRevenue).toBe(1200);
    });

    it('keeps a provider whose record no longer exists, as (unknown)', async () => {
      const { service } = setup({
        hotels: [
          {
            _id: hotelH,
            bookings: 1,
            cancelled: 0,
            grossRevenue: 1,
            refunded: 0,
          },
        ],
        hotelDocs: [],
      });

      const { providers } = await service.providers(query());

      expect(providers.items[0]).toMatchObject({
        providerId: hotelH.toString(),
        name: UNKNOWN_PROVIDER_NAME,
        active: null,
      });
    });

    it('reads only the names and status of the providers it lists', async () => {
      const { service, airlines } = setup({
        flights: [
          {
            status: 'confirmed',
            segments: [segment(airlineA, 100)],
            paid: 100,
            refunded: 0,
            changes: [],
          },
        ],
      });

      await service.providers(query());

      expect(airlines.find).toHaveBeenCalledWith({
        _id: { $in: [airlineA.toString()] },
      });
      expect(airlines.chain.select).toHaveBeenCalledWith('name active');
    });
  });
});
