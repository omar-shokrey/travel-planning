import { getModelToken } from '@nestjs/mongoose';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { Test } from '@nestjs/testing';
import { hash } from 'bcrypt';
import { Types, type Model } from 'mongoose';
import { randomUUID } from 'node:crypto';
import request from 'supertest';
import './support/auth-env';
import { BOOKING_RANGE_ORDER_MESSAGE } from './../src/admin/admin-bookings.constants';
import { AppModule } from './../src/app.module';
import { configureApp, setupSwagger } from './../src/app.setup';
import { LOGIN_REQUIRED_MESSAGE } from './../src/auth/auth.constants';
import { ACCESS_TOKEN_COOKIE } from './../src/common/constants/cookies';
import { PLATFORM_CURRENCY } from './../src/common/constants/currency';
import { Role } from './../src/common/enums/role.enum';
import { UserStatus } from './../src/common/enums/user-status.enum';
import { FlightBookingStatus } from './../src/flight-bookings/enums/flight-booking-status.enum';
import { FlightChangeStatus } from './../src/flight-bookings/enums/flight-change-status.enum';
import { PassengerType } from './../src/flight-bookings/enums/passenger-type.enum';
import { FlightBookingChange } from './../src/flight-bookings/models/flight-booking-change.schema';
import { FlightBooking } from './../src/flight-bookings/models/flight-booking.schema';
import { Airline } from './../src/flights/models/airline.schema';
import { CabinClass } from './../src/flights/models/cabin-class.enum';
import { FlightStatus } from './../src/flights/models/flight-status.enum';
import { Flight } from './../src/flights/models/flight.schema';
import { HotelBookingStatus } from './../src/hotel-bookings/enums/hotel-booking-status.enum';
import { HotelBooking } from './../src/hotel-bookings/models/hotel-booking.schema';
import { Hotel } from './../src/hotels/models/hotel.schema';
import { BookingType } from './../src/payments/enums/booking-type.enum';
import { PaymentStatus } from './../src/payments/enums/payment-status.enum';
import { Payment } from './../src/payments/models/payment.schema';
import { RefundReason } from './../src/payments/refunds/enums/refund-reason.enum';
import { RefundStatus } from './../src/payments/refunds/enums/refund-status.enum';
import { Refund } from './../src/payments/refunds/models/refund.schema';
import { User } from './../src/users/models/user.schema';
import { deleteSessionsOf } from './support/delete-sessions';

const ROUTE = '/api/admin/analytics/providers';
const PASSWORD = 'Passw0rdOK';
/** The clean-up deletes every record one by one; see afterAll. */
const CLEAN_UP_TIMEOUT_MS = 120_000;

/**
 * The bookings are made on four days of August 2001, a window no other suite
 * uses, so `from` and `to` isolate them and every figure is exact. The days
 * just before and after the window hold a booking each, to test the bounds.
 */
const WINDOW = { from: '2001-08-02', to: '2001-08-03' };

/** The access cookie of a login response, ready for a `Cookie` header. */
function accessCookie(response: { headers: Record<string, unknown> }): string {
  const header = response.headers['set-cookie'];
  const lines = Array.isArray(header)
    ? header.filter((line): line is string => typeof line === 'string')
    : [];
  const line = lines.find((candidate) =>
    candidate.startsWith(`${ACCESS_TOKEN_COOKIE}=`),
  );
  return line?.split(';')[0] ?? '';
}

/** The keys of the answer, of its totals and of a provider row. */
const ANSWER_KEYS = ['currency', 'from', 'providers', 'to', 'totals'];
const FIGURE_KEYS = [
  'bookings',
  'cancelled',
  'grossRevenue',
  'netRevenue',
  'refunded',
];
const ROW_KEYS = [
  ...FIGURE_KEYS,
  'active',
  'name',
  'providerId',
  'providerType',
].sort();

interface Row {
  providerType: string;
  providerId: string;
  name: string;
  active: boolean | null;
  bookings: number;
  cancelled: number;
  grossRevenue: number;
  refunded: number;
  netRevenue: number;
}

describe('Admin provider analytics (e2e, BON-01)', () => {
  let app: NestExpressApplication;
  let users: Model<User>;
  let hotels: Model<Hotel>;
  let airlines: Model<Airline>;
  let flights: Model<Flight>;
  let flightBookings: Model<FlightBooking>;
  let hotelBookings: Model<HotelBooking>;
  let changes: Model<FlightBookingChange>;
  let payments: Model<Payment>;
  let refunds: Model<Refund>;

  const RUN = randomUUID();
  const accounts = new Map<string, { id: string; email: string }>();
  const createdUserIds: string[] = [];
  const cookies = new Map<string, string>();

  const airlineA = new Types.ObjectId();
  const airlineB = new Types.ObjectId();
  const airlineC = new Types.ObjectId();
  const hotelId = new Types.ObjectId();
  const names = {
    airlineA: `BON-01 Airline A ${RUN}`,
    airlineB: `BON-01 Airline B ${RUN}`,
    airlineC: `BON-01 Airline C ${RUN}`,
    hotel: `BON-01 Hotel ${RUN}`,
  };

  // Flights far in the future, so no completion job touches the bookings.
  const flightA = { _id: new Types.ObjectId(), airlineId: airlineA };
  const flightB = { _id: new Types.ObjectId(), airlineId: airlineB };
  const flightC = { _id: new Types.ObjectId(), airlineId: airlineC };

  // The seeded bookings. createdAt: the day the booking was made.
  const ids = {
    flightBefore: new Types.ObjectId(), // 2001-08-01 23:59:59.999, outside
    flightRoundTrip: new Types.ObjectId(), // 2001-08-02 00:00, A + B
    flightPending: new Types.ObjectId(), // 2001-08-02 12:00, not counted
    flightExpired: new Types.ObjectId(), // 2001-08-02 13:00, not counted
    hotelCompleted: new Types.ObjectId(), // 2001-08-02 10:00
    hotelCancelledFailed: new Types.ObjectId(), // 2001-08-03 08:00
    hotelCancelledPending: new Types.ObjectId(), // 2001-08-03 09:00
    flightCancelled: new Types.ObjectId(), // 2001-08-03 23:59:59.999, B
    flightAfter: new Types.ObjectId(), // 2001-08-04 00:00, outside
  };
  // Two changes of the round trip (FLT-27).
  const changeIds = {
    // Moved to C, never applied: paid, then refunded in full.
    toC: new Types.ObjectId(),
    // Moved to a cheaper flight of A: the difference was refunded.
    cheaperA: new Types.ObjectId(),
  };
  const paymentIds: Types.ObjectId[] = [];
  const refundIds: Types.ObjectId[] = [];

  const server = () => request(app.getHttpServer());

  /** GET the analytics as `label` (the admin by default), or as a guest with null. */
  const get = (
    query: Record<string, string | number>,
    label: string | null = 'admin',
  ) => {
    const call = server().get(ROUTE).query(query);
    return label ? call.set('Cookie', cookies.get(label) ?? '') : call;
  };

  const airlineRow = (
    id: Types.ObjectId,
    name: string,
    active: boolean,
    figures: Omit<Row, 'providerType' | 'providerId' | 'name' | 'active'>,
  ): Row => ({
    providerType: 'airline',
    providerId: id.toString(),
    name,
    active,
    ...figures,
  });

  // The expected rows for the whole window (see the seeded data). The round
  // trip: paid 30001 + 4000 (change to C) = 34001, refunded 4000 + 1500 =
  // 5500, both split 8500 : 20000 between A and B, the remainder of 1 to A.
  // C is not listed: the booking was never moved to it.
  const rowH = (): Row => ({
    providerType: 'hotel',
    providerId: hotelId.toString(),
    name: names.hotel,
    active: true,
    bookings: 3,
    cancelled: 2,
    grossRevenue: 75000,
    refunded: 0,
    netRevenue: 75000,
  });
  const rowB = () =>
    airlineRow(airlineB, names.airlineB, false, {
      bookings: 2,
      cancelled: 1,
      // The round trip's share, plus the cancelled booking (40000 - 20000).
      grossRevenue: 63860,
      refunded: 23859,
      netRevenue: 40001,
    });
  const rowA = () =>
    airlineRow(airlineA, names.airlineA, true, {
      bookings: 1,
      cancelled: 0,
      grossRevenue: 10141,
      refunded: 1641,
      netRevenue: 8500,
    });

  beforeAll(async () => {
    const moduleFixture = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleFixture.createNestApplication<NestExpressApplication>();
    configureApp(app);
    setupSwagger(app);
    await app.init();

    users = app.get<Model<User>>(getModelToken(User.name));
    hotels = app.get<Model<Hotel>>(getModelToken(Hotel.name));
    airlines = app.get<Model<Airline>>(getModelToken(Airline.name));
    flights = app.get<Model<Flight>>(getModelToken(Flight.name));
    flightBookings = app.get<Model<FlightBooking>>(
      getModelToken(FlightBooking.name),
    );
    hotelBookings = app.get<Model<HotelBooking>>(
      getModelToken(HotelBooking.name),
    );
    changes = app.get<Model<FlightBookingChange>>(
      getModelToken(FlightBookingChange.name),
    );
    payments = app.get<Model<Payment>>(getModelToken(Payment.name));
    refunds = app.get<Model<Refund>>(getModelToken(Refund.name));

    // One insertMany per collection: single creates in a row have stalled
    // against the Atlas test database.
    await hotels.insertMany([
      {
        _id: hotelId,
        name: names.hotel,
        addressLine: '1 Test Street',
        cityId: 'bon01-city',
        countryCode: 'EG',
        description: 'A hotel created by the BON-01 e2e test.',
        starClass: 3,
        active: true,
      },
    ]);
    await airlines.insertMany(
      (
        [
          [airlineA, names.airlineA, true],
          [airlineB, names.airlineB, false],
          [airlineC, names.airlineC, true],
        ] as const
      ).map(([_id, name, active]) => ({
        _id,
        name,
        code: `Q${randomUUID().slice(0, 6).toUpperCase()}`,
        logo: 'bon01-logo.png',
        active,
      })),
    );
    await flights.insertMany(
      [flightA, flightB, flightC].map((flight, index) => ({
        ...flight,
        flightNumber: `ZY${RUN.slice(0, 4).toUpperCase()}${index}`,
        departureAirport: 'ZZA',
        arrivalAirport: 'ZZB',
        departureAt: new Date(`2030-07-0${index + 1}T08:00:00.000Z`),
        arrivalAt: new Date(`2030-07-0${index + 1}T10:00:00.000Z`),
        departureDateLocal: `2030-07-0${index + 1}`,
        status: FlightStatus.Scheduled,
        cabins: [],
      })),
    );

    const passwordHash = await hash(PASSWORD, 4);
    const inserted = await users.insertMany(
      (
        [
          ['admin', Role.Admin],
          ['user', Role.User],
        ] as const
      ).map(([label, role]) => ({
        name: `BON-01 ${label}`,
        email: `bon01-${label}-${RUN}@example.com`,
        passwordHash,
        role,
        status: UserStatus.Active,
        consentAcceptedAt: new Date(),
      })),
    );
    for (const user of inserted) {
      createdUserIds.push(user._id.toString());
      accounts.set(user.name.replace('BON-01 ', ''), {
        id: user._id.toString(),
        email: user.email,
      });
    }
    const userId = new Types.ObjectId(accounts.get('user')?.id);

    const leg = (
      flight: typeof flightA,
      fare: number,
      seatsReserved: number,
    ) => ({
      flightId: flight._id,
      airlineId: flight.airlineId,
      cabin: CabinClass.Economy,
      fare,
      seatsReserved,
      cancellationTiers: [{ daysBefore: 7, refundPercent: 50 }],
      maxExtraBags: 0,
    });
    const flightBooking = (
      _id: Types.ObjectId,
      status: FlightBookingStatus,
      segments: ReturnType<typeof leg>[],
      total: number,
      createdAt: string,
    ) => ({
      _id,
      ...(status !== FlightBookingStatus.PendingPayment &&
        status !== FlightBookingStatus.Expired && {
          reference: `FB${randomUUID().slice(0, 6).toUpperCase()}`,
        }),
      userId,
      status,
      ...(status === FlightBookingStatus.PendingPayment && {
        holdExpiresAt: new Date(Date.now() + 3_600_000),
      }),
      policyAcceptedAt: new Date(createdAt),
      currency: PLATFORM_CURRENCY,
      fareTotal: total,
      baggageTotal: 0,
      total,
      segments,
      passengerCounts: { adults: 1, children: 0, infants: 0 },
      passengers: [
        {
          fullName: 'BON-01 Passenger',
          dateOfBirth: '1990-05-14',
          passportNumber: 'BON01PASS1',
          type: PassengerType.Adult,
          baggage: [],
        },
      ],
      createdAt: new Date(createdAt),
      updatedAt: new Date(createdAt),
    });
    const hotelBooking = (
      _id: Types.ObjectId,
      status: HotelBookingStatus,
      total: number,
      checkIn: string,
      checkOut: string,
      createdAt: string,
    ) => ({
      _id,
      reference: `HB${randomUUID().slice(0, 6).toUpperCase()}`,
      userId,
      hotelId,
      checkIn,
      checkOut,
      nights: 2,
      status,
      currency: PLATFORM_CURRENCY,
      total,
      rooms: [
        {
          roomId: new Types.ObjectId(),
          roomLabel: '101 (Double)',
          pricePerNight: total / 2,
          adults: 2,
          childAges: [],
        },
      ],
      cancellationTiers: [],
      createdAt: new Date(createdAt),
      updatedAt: new Date(createdAt),
    });

    // Through the driver's insertMany (still the "-test" database): the
    // Mongoose timestamps would replace the backdated createdAt.
    await flightBookings.collection.insertMany([
      flightBooking(
        ids.flightBefore,
        FlightBookingStatus.Confirmed,
        [leg(flightA, 50000, 1)],
        50000,
        '2001-08-01T23:59:59.999Z',
      ),
      // Booked at A 10000 + B 20000 (and 1 more, so the split leaves a
      // remainder); the cheaper change then made the flight of A 8500.
      flightBooking(
        ids.flightRoundTrip,
        FlightBookingStatus.Confirmed,
        [leg(flightA, 8500, 1), leg(flightB, 20000, 1)],
        28501,
        '2001-08-02T00:00:00.000Z',
      ),
      flightBooking(
        ids.flightPending,
        FlightBookingStatus.PendingPayment,
        [leg(flightA, 10000, 1)],
        10000,
        '2001-08-02T12:00:00.000Z',
      ),
      flightBooking(
        ids.flightExpired,
        FlightBookingStatus.Expired,
        [leg(flightB, 10000, 1)],
        10000,
        '2001-08-02T13:00:00.000Z',
      ),
      flightBooking(
        ids.flightCancelled,
        FlightBookingStatus.Cancelled,
        [leg(flightB, 20000, 2)],
        40000,
        '2001-08-03T23:59:59.999Z',
      ),
      flightBooking(
        ids.flightAfter,
        FlightBookingStatus.Confirmed,
        [leg(flightB, 70000, 1)],
        70000,
        '2001-08-04T00:00:00.000Z',
      ),
    ]);
    await hotelBookings.collection.insertMany([
      hotelBooking(
        ids.hotelCompleted,
        HotelBookingStatus.Completed,
        25000,
        '2001-08-10',
        '2001-08-12',
        '2001-08-02T10:00:00.000Z',
      ),
      hotelBooking(
        ids.hotelCancelledFailed,
        HotelBookingStatus.Cancelled,
        30000,
        '2030-08-10',
        '2030-08-12',
        '2001-08-03T08:00:00.000Z',
      ),
      hotelBooking(
        ids.hotelCancelledPending,
        HotelBookingStatus.Cancelled,
        20000,
        '2030-09-10',
        '2030-09-12',
        '2001-08-03T09:00:00.000Z',
      ),
    ]);

    const change = (
      _id: Types.ObjectId,
      to: typeof flightA,
      fare: number,
      difference: number,
      status: FlightChangeStatus,
    ) => ({
      _id,
      bookingId: ids.flightRoundTrip,
      userId,
      segmentIndex: 0,
      cabin: CabinClass.Economy,
      seats: 1,
      fromFlightId: flightA._id,
      toFlightId: to._id,
      currency: PLATFORM_CURRENCY,
      oldSegmentTotal: 10000,
      newSegmentTotal: 10000 + difference,
      difference,
      newSegment: leg(to, fare, 1),
      totalBefore: 30001,
      newFareTotal: 30001 + difference,
      newBaggageTotal: 0,
      newTotal: 30001 + difference,
      status,
      open: false,
      policyAcceptedAt: new Date('2001-08-05T00:00:00.000Z'),
      createdAt: new Date('2001-08-05T00:00:00.000Z'),
      updatedAt: new Date('2001-08-05T00:00:00.000Z'),
    });
    await changes.collection.insertMany([
      change(changeIds.toC, flightC, 14000, 4000, FlightChangeStatus.Expired),
      change(
        changeIds.cheaperA,
        flightA,
        8500,
        -1500,
        FlightChangeStatus.Completed,
      ),
    ]);

    // Payments and refunds. Only `succeeded` payments and `refunded`
    // refunds count. Payments of bookings outside the window or not counted
    // are seeded too, to show they are left out.
    const payment = (
      bookingType: BookingType,
      bookingId: Types.ObjectId,
      amount: number,
      status: PaymentStatus,
    ) => {
      const _id = new Types.ObjectId();
      paymentIds.push(_id);
      return {
        _id,
        bookingType,
        bookingId,
        userId,
        stripePaymentIntentId: `pi_test_bon01_${RUN}_${paymentIds.length}`,
        amount,
        currency: PLATFORM_CURRENCY,
        status,
        holdExpiresAt: new Date('2001-08-05T00:00:00.000Z'),
      };
    };
    const paid = {
      before: payment(
        BookingType.Flight,
        ids.flightBefore,
        50000,
        PaymentStatus.Succeeded,
      ),
      roundTrip: payment(
        BookingType.Flight,
        ids.flightRoundTrip,
        30001,
        PaymentStatus.Succeeded,
      ),
      pending: payment(
        BookingType.Flight,
        ids.flightPending,
        10000,
        PaymentStatus.RequiresPayment,
      ),
      expired: payment(
        BookingType.Flight,
        ids.flightExpired,
        10000,
        PaymentStatus.Cancelled,
      ),
      cancelled: payment(
        BookingType.Flight,
        ids.flightCancelled,
        40000,
        PaymentStatus.Succeeded,
      ),
      after: payment(
        BookingType.Flight,
        ids.flightAfter,
        70000,
        PaymentStatus.Succeeded,
      ),
      hotelCompleted: payment(
        BookingType.Hotel,
        ids.hotelCompleted,
        25000,
        PaymentStatus.Succeeded,
      ),
      hotelFailed: payment(
        BookingType.Hotel,
        ids.hotelCancelledFailed,
        30000,
        PaymentStatus.Succeeded,
      ),
      hotelPending: payment(
        BookingType.Hotel,
        ids.hotelCancelledPending,
        20000,
        PaymentStatus.Succeeded,
      ),
      toC: payment(
        BookingType.FlightChange,
        changeIds.toC,
        4000,
        PaymentStatus.Succeeded,
      ),
    };
    await payments.collection.insertMany(Object.values(paid));

    const refund = (
      of: (typeof paid)['roundTrip'],
      amount: number,
      status: RefundStatus,
      reason: RefundReason,
      bookingId: Types.ObjectId = of.bookingId,
      bookingType: BookingType = of.bookingType,
    ) => {
      const _id = new Types.ObjectId();
      refundIds.push(_id);
      return {
        _id,
        bookingType,
        bookingId,
        paymentId: of._id,
        userId,
        amount,
        currency: PLATFORM_CURRENCY,
        refundPercent: Math.round((amount * 100) / of.amount) || 1,
        reason,
        status,
        // A pending refund with a Stripe id is left alone by the recovery
        // job, which only retries those Stripe never took.
        ...(status !== RefundStatus.Failed && {
          stripeRefundId: `re_test_bon01_${RUN}_${refundIds.length}`,
        }),
        createdAt: new Date('2001-08-06T00:00:00.000Z'),
        updatedAt: new Date('2001-08-06T00:00:00.000Z'),
      };
    };
    await refunds.collection.insertMany([
      refund(
        paid.cancelled,
        20000,
        RefundStatus.Refunded,
        RefundReason.UserCancellation,
      ),
      refund(
        paid.hotelFailed,
        15000,
        RefundStatus.Failed,
        RefundReason.UserCancellation,
      ),
      refund(
        paid.hotelPending,
        10000,
        RefundStatus.Pending,
        RefundReason.UserCancellation,
      ),
      refund(paid.toC, 4000, RefundStatus.Refunded, RefundReason.LatePayment),
      // The cheaper change of A: refunded against the round trip's payment.
      refund(
        paid.roundTrip,
        1500,
        RefundStatus.Refunded,
        RefundReason.FareDifference,
        changeIds.cheaperA,
        BookingType.FlightChange,
      ),
      refund(
        paid.after,
        70000,
        RefundStatus.Refunded,
        RefundReason.UserCancellation,
      ),
    ]);

    for (const [label, account] of accounts) {
      const response = await server()
        .post('/api/auth/login')
        .send({ email: account.email, password: PASSWORD });
      expect(response.status).toBe(200);
      cookies.set(label, accessCookie(response));
    }
  });

  afterAll(async () => {
    // Every record is deleted by id, one by one. A failed delete (a network
    // reset against Atlas) is collected, not thrown at once, so the others
    // still run and the app is always closed: an open app keeps its cron
    // jobs running and Jest never exits. The bookings go first: a booking
    // left behind would be counted by the next run, while a payment, refund,
    // change, flight, provider or user left behind without its booking
    // never is.
    const failed: string[] = [];
    type Deletable = {
      findByIdAndDelete(id: Types.ObjectId | string): {
        exec(): Promise<unknown>;
      };
    };
    const remove = async (
      label: string,
      model: Deletable,
      id: Types.ObjectId | string,
    ) => {
      // One retry: deleting by id twice is safe, and local runs against
      // Atlas have seen `read ECONNRESET` here.
      for (let attempt = 1; attempt <= 2; attempt += 1) {
        try {
          await model.findByIdAndDelete(id).exec();
          return;
        } catch (error) {
          if (attempt === 2) {
            failed.push(
              `${label} ${id.toString()} (${error instanceof Error ? error.message : 'unknown error'})`,
            );
          }
        }
      }
    };
    try {
      for (const id of [
        ids.flightBefore,
        ids.flightRoundTrip,
        ids.flightPending,
        ids.flightExpired,
        ids.flightCancelled,
        ids.flightAfter,
      ]) {
        await remove('flight booking', flightBookings, id);
      }
      for (const id of [
        ids.hotelCompleted,
        ids.hotelCancelledFailed,
        ids.hotelCancelledPending,
      ]) {
        await remove('hotel booking', hotelBookings, id);
      }
      for (const id of Object.values(changeIds)) {
        await remove('flight change', changes, id);
      }
      for (const id of refundIds) {
        await remove('refund', refunds, id);
      }
      for (const id of paymentIds) {
        await remove('payment', payments, id);
      }
      for (const { _id } of [flightA, flightB, flightC]) {
        await remove('flight', flights, _id);
      }
      for (const id of [airlineA, airlineB, airlineC]) {
        await remove('airline', airlines, id);
      }
      await remove('hotel', hotels, hotelId);
      for (const id of createdUserIds) {
        try {
          await deleteSessionsOf(app, id);
        } catch {
          failed.push(`sessions of user ${id}`);
        }
        await remove('user', users, id);
      }
    } finally {
      await app.close();
    }
    if (failed.length > 0) {
      throw new Error(
        `BON-01 e2e clean-up could not delete: ${failed.join(', ')}`,
      );
    }
    // About 30 single deletes against Atlas take longer than the default
    // 30 s; a hook cut short would leave records and the app open.
  }, CLEAN_UP_TIMEOUT_MS);

  describe('access', () => {
    it('needs a login', async () => {
      const response = await get(WINDOW, null);

      expect(response.status).toBe(401);
      expect(response.body.message).toBe(LOGIN_REQUIRED_MESSAGE);
    });

    it('is closed to a registered user', async () => {
      const response = await get(WINDOW, 'user');

      expect(response.status).toBe(403);
      expect(response.body.totals).toBeUndefined();
    });
  });

  describe('figures', () => {
    it('gives the totals and every provider of the period, highest net revenue first', async () => {
      const response = await get(WINDOW);

      expect(response.status).toBe(200);
      expect(response.body).toEqual({
        from: WINDOW.from,
        to: WINDOW.to,
        currency: PLATFORM_CURRENCY,
        // 2 flight bookings + 3 hotel reservations, each counted once.
        totals: {
          bookings: 5,
          cancelled: 3,
          grossRevenue: 149001,
          refunded: 25500,
          netRevenue: 123501,
        },
        providers: {
          items: [rowH(), rowB(), rowA()],
          meta: { page: 1, limit: 10, total: 3, totalPages: 1 },
        },
      });
    });

    it('adds the providers up to the totals', async () => {
      const { body } = await get(WINDOW);
      const sum = (key: 'grossRevenue' | 'refunded' | 'netRevenue') =>
        (body.providers.items as Row[]).reduce(
          (total, row) => total + row[key],
          0,
        );

      expect(sum('grossRevenue')).toBe(body.totals.grossRevenue);
      expect(sum('refunded')).toBe(body.totals.refunded);
      expect(sum('netRevenue')).toBe(body.totals.netRevenue);
    });

    it('limits providers and totals to airlines with type=flight', async () => {
      const response = await get({ ...WINDOW, type: 'flight' });

      expect(response.status).toBe(200);
      expect(response.body.totals).toEqual({
        bookings: 2,
        cancelled: 1,
        grossRevenue: 74001,
        refunded: 25500,
        netRevenue: 48501,
      });
      expect(response.body.providers.items).toEqual([rowB(), rowA()]);
    });

    it('limits providers and totals to hotels with type=hotel', async () => {
      const response = await get({ ...WINDOW, type: 'hotel' });

      expect(response.status).toBe(200);
      expect(response.body.totals).toEqual({
        bookings: 3,
        cancelled: 2,
        grossRevenue: 75000,
        refunded: 0,
        netRevenue: 75000,
      });
      expect(response.body.providers.items).toEqual([rowH()]);
    });

    it('counts a booking by the day it was made: one day only', async () => {
      const response = await get({ from: '2001-08-03', to: '2001-08-03' });

      expect(response.status).toBe(200);
      expect(response.body.totals).toEqual({
        bookings: 3,
        cancelled: 3,
        grossRevenue: 90000,
        refunded: 20000,
        netRevenue: 70000,
      });
      expect(
        (response.body.providers.items as Row[]).map((row) => [
          row.name,
          row.bookings,
          row.netRevenue,
        ]),
      ).toEqual([
        [names.hotel, 2, 50000],
        [names.airlineB, 1, 20000],
      ]);
    });

    it('answers an empty period with totals of 0 and no provider', async () => {
      const response = await get({ from: '2001-08-20', to: '2001-08-21' });

      expect(response.status).toBe(200);
      expect(response.body).toEqual({
        from: '2001-08-20',
        to: '2001-08-21',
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
    });
  });

  describe('pagination (GEN-05)', () => {
    it('pages the providers and keeps the totals of the whole period', async () => {
      const first = await get({ ...WINDOW, limit: 2 });
      const second = await get({ ...WINDOW, limit: 2, page: 2 });
      const third = await get({ ...WINDOW, limit: 2, page: 3 });

      expect(first.body.providers).toEqual({
        items: [rowH(), rowB()],
        meta: { page: 1, limit: 2, total: 3, totalPages: 2 },
      });
      expect(second.body.providers.items).toEqual([rowA()]);
      expect(third.body.providers.items).toEqual([]);
      expect(second.body.totals).toEqual(first.body.totals);
      expect(third.body.totals.bookings).toBe(5);
    });
  });

  describe('400', () => {
    it.each([
      ['no from', { to: WINDOW.to }, 'from'],
      ['no to', { from: WINDOW.from }, 'to'],
      ['a from that is not a date', { ...WINDOW, from: '2001-02-30' }, 'from'],
      ['a time part', { ...WINDOW, to: '2001-08-03T10:00:00Z' }, 'to'],
      ['type=flight_change', { ...WINDOW, type: 'flight_change' }, 'type'],
      ['an unknown parameter', { ...WINDOW, providerId: 'x' }, 'providerId'],
      ['a page size over 50', { ...WINDOW, limit: 51 }, 'limit'],
    ])('for %s', async (_label, query, field) => {
      const response = await get(query);

      expect(response.status).toBe(400);
      expect(
        (response.body.errors as { field: string }[]).map((e) => e.field),
      ).toContain(field);
    });

    it('when from is after to', async () => {
      const response = await get({ from: '2001-08-03', to: '2001-08-02' });

      expect(response.status).toBe(400);
      expect(response.body.errors).toEqual([
        expect.objectContaining({
          field: 'from',
          messages: [BOOKING_RANGE_ORDER_MESSAGE],
        }),
      ]);
    });
  });

  describe('privacy', () => {
    it('returns only provider figures: no user, passenger, payment or Stripe data', async () => {
      const { body } = await get(WINDOW);
      const text = JSON.stringify(body);

      expect(Object.keys(body).sort()).toEqual(ANSWER_KEYS);
      expect(Object.keys(body.totals).sort()).toEqual(FIGURE_KEYS);
      for (const row of body.providers.items as Row[]) {
        expect(Object.keys(row).sort()).toEqual(ROW_KEYS);
      }
      for (const secret of [
        accounts.get('user')?.id ?? 'user',
        'BON-01 Passenger',
        'BON01PASS1',
        'pi_test_bon01',
        're_test_bon01',
        paymentIds[0].toString(),
        ids.flightRoundTrip.toString(),
      ]) {
        expect(text).not.toContain(secret);
      }
    });
  });

  describe('read only', () => {
    it.each(['post', 'patch', 'delete'] as const)(
      'has no %s route',
      async (method) => {
        const response = await server()
          [method](ROUTE)
          .set('Cookie', cookies.get('admin') ?? '');

        expect(response.status).toBe(404);
      },
    );

    it('leaves the bookings, payments and refunds unchanged', async () => {
      await get(WINDOW);

      const booking = await flightBookings
        .findById(ids.flightRoundTrip)
        .lean()
        .exec();
      const stored = await payments.findById(paymentIds[1]).lean().exec();
      const pending = await refunds.findById(refundIds[2]).lean().exec();

      expect(booking).toMatchObject({
        status: 'confirmed',
        total: 28501,
        updatedAt: new Date('2001-08-02T00:00:00.000Z'),
      });
      expect(stored).toMatchObject({ status: 'succeeded', amount: 30001 });
      expect(pending).toMatchObject({ status: 'pending', amount: 10000 });
    });
  });

  describe('Swagger', () => {
    it('documents the route, its parameters and its answers', async () => {
      const response = await server().get('/api/docs-json').expect(200);

      const route = response.body.paths[ROUTE].get;
      const parameters = (
        route.parameters as { name: string; required?: boolean }[]
      ).map(({ name, required }) => [name, required === true]);
      expect(parameters).toEqual(
        expect.arrayContaining([
          ['from', true],
          ['to', true],
          ['type', false],
          ['page', false],
          ['limit', false],
        ]),
      );
      expect(route.summary).toContain('BON-01');
      expect(Object.keys(route.responses)).toEqual(
        expect.arrayContaining(['200', '400', '401', '403']),
      );
      expect(JSON.stringify(route.responses['200'])).toContain(
        'ProviderAnalyticsResponseDto',
      );
      expect(Object.keys(response.body.paths[ROUTE])).toEqual(['get']);
    });
  });
});
