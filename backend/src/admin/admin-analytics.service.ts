import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import type { Model, PipelineStage, Types } from 'mongoose';
import { PLATFORM_CURRENCY } from '../common/constants/currency';
import { paginate } from '../common/dto/paginated-response.dto';
import { ProviderType } from '../common/enums/provider-type.enum';
import { FlightBookingStatus } from '../flight-bookings/enums/flight-booking-status.enum';
import { FlightBookingChange } from '../flight-bookings/models/flight-booking-change.schema';
import { FlightBooking } from '../flight-bookings/models/flight-booking.schema';
import { Airline } from '../flights/models/airline.schema';
import { HotelBooking } from '../hotel-bookings/models/hotel-booking.schema';
import { Hotel } from '../hotels/models/hotel.schema';
import { BookingType } from '../payments/enums/booking-type.enum';
import { PaymentStatus } from '../payments/enums/payment-status.enum';
import { Payment } from '../payments/models/payment.schema';
import { RefundStatus } from '../payments/refunds/enums/refund-status.enum';
import { Refund } from '../payments/refunds/models/refund.schema';
import { COUNTED_BOOKING_STATUSES } from './admin-analytics.constants';
import { splitByAirline } from './airline-revenue-split';
import { createdAtRange } from './created-at-range';
import type { ProviderAnalyticsQueryDto } from './dto/provider-analytics-query.dto';
import type {
  ProviderAnalyticsDto,
  ProviderAnalyticsResponseDto,
} from './dto/provider-analytics-response.dto';
import {
  type AnalyticsFigures,
  compareProviderAnalytics,
  emptyFigures,
  type ProviderRecord,
  type ProviderTally,
  toAnalyticsTotals,
  toProviderAnalytics,
} from './mappers/provider-analytics.mapper';

/** The money of one flight change (FLT-27) of a counted flight booking. */
export interface FlightChangeMoneyRow {
  /** The airline of the flight the change moved to (`newSegment.airlineId`). */
  airlineId: Types.ObjectId;
  paid: number;
  refunded: number;
}

/** One counted flight booking, as the flight aggregation returns it. */
export interface FlightAnalyticsRow {
  status: string;
  segments: {
    airlineId: Types.ObjectId;
    fare: number;
    seatsReserved: number;
  }[];
  /** Succeeded payments of the booking, minor units. */
  paid: number;
  /** Completed (`refunded`) refunds of the booking, minor units. */
  refunded: number;
  /** Only the changes with money: a change with none is left out. */
  changes: FlightChangeMoneyRow[];
}

/** One hotel, as the hotel aggregation returns it. */
export interface HotelAnalyticsRow extends AnalyticsFigures {
  _id: Types.ObjectId;
}

/**
 * Bookings and revenue per airline and hotel over a period (BON-01). Read
 * only: it never writes. Like the admin booking list (ACC-17) it reads the
 * booking, payment and refund collections directly, in aggregations, because
 * no single module owns a view across all of them (see the admin README).
 */
@Injectable()
export class AdminAnalyticsService {
  constructor(
    @InjectModel(FlightBooking.name)
    private readonly flightBookings: Model<FlightBooking>,
    @InjectModel(HotelBooking.name)
    private readonly hotelBookings: Model<HotelBooking>,
    @InjectModel(FlightBookingChange.name)
    private readonly flightChanges: Model<FlightBookingChange>,
    @InjectModel(Payment.name) private readonly payments: Model<Payment>,
    @InjectModel(Refund.name) private readonly refunds: Model<Refund>,
    @InjectModel(Airline.name) private readonly airlines: Model<Airline>,
    @InjectModel(Hotel.name) private readonly hotels: Model<Hotel>,
  ) {}

  async providers(
    query: ProviderAnalyticsQueryDto,
  ): Promise<ProviderAnalyticsResponseDto> {
    const match = this.buildMatch(query);
    const totals = emptyFigures();
    const tallies = new Map<string, ProviderTally>();
    await Promise.all([
      query.type === BookingType.Hotel
        ? undefined
        : this.addFlights(match, totals, tallies),
      query.type === BookingType.Flight
        ? undefined
        : this.addHotels(match, totals, tallies),
    ]);

    const providers = (await this.withRecords([...tallies.values()])).sort(
      compareProviderAnalytics,
    );
    return {
      from: query.from,
      to: query.to,
      currency: PLATFORM_CURRENCY,
      totals: toAnalyticsTotals(totals),
      providers: paginate(
        providers.slice(query.skip, query.skip + query.limit),
        providers.length,
        query,
      ),
    };
  }

  /** The counted statuses and the `createdAt` range of the period. */
  buildMatch(query: ProviderAnalyticsQueryDto): Record<string, unknown> {
    return {
      status: { $in: COUNTED_BOOKING_STATUSES },
      createdAt: createdAtRange(query.from, query.to),
    };
  }

  /**
   * The flight bookings of the period. The database matches them, sums each
   * booking's payments and refunds and those of its changes, and returns one
   * small row per booking (its airlines and fares, no passenger or payment
   * id); the rows are read one by one from a cursor and added to the tallies,
   * so memory grows with the number of airlines, not of bookings.
   */
  flightPipeline(match: Record<string, unknown>): PipelineStage[] {
    return [
      { $match: match },
      {
        $project: {
          status: 1,
          'segments.airlineId': 1,
          'segments.fare': 1,
          'segments.seatsReserved': 1,
        },
      },
      this.paymentsOf(BookingType.Flight),
      this.refundsOf(BookingType.Flight),
      {
        $lookup: {
          from: this.flightChanges.collection.collectionName,
          localField: '_id',
          foreignField: 'bookingId',
          pipeline: [
            { $project: { airlineId: '$newSegment.airlineId' } },
            this.paymentsOf(BookingType.FlightChange),
            this.refundsOf(BookingType.FlightChange),
            {
              $project: {
                _id: 0,
                airlineId: 1,
                paid: { $sum: '$payments.amount' },
                refunded: { $sum: '$refunds.amount' },
              },
            },
            {
              $match: { $or: [{ paid: { $gt: 0 } }, { refunded: { $gt: 0 } }] },
            },
          ],
          as: 'changes',
        },
      },
      {
        $project: {
          _id: 0,
          status: 1,
          segments: 1,
          paid: { $sum: '$payments.amount' },
          refunded: { $sum: '$refunds.amount' },
          changes: 1,
        },
      },
    ];
  }

  /**
   * The hotel reservations of the period, grouped by hotel in the database:
   * one row per hotel with its counts and sums.
   */
  hotelPipeline(match: Record<string, unknown>): PipelineStage[] {
    return [
      { $match: match },
      { $project: { hotelId: 1, status: 1 } },
      this.paymentsOf(BookingType.Hotel),
      this.refundsOf(BookingType.Hotel),
      {
        $group: {
          _id: '$hotelId',
          bookings: { $sum: 1 },
          cancelled: {
            $sum: {
              $cond: [
                { $eq: ['$status', FlightBookingStatus.Cancelled] },
                1,
                0,
              ],
            },
          },
          grossRevenue: { $sum: { $sum: '$payments.amount' } },
          refunded: { $sum: { $sum: '$refunds.amount' } },
        },
      },
    ];
  }

  /** The succeeded payments of the booking (or change), as `payments`. */
  private paymentsOf(bookingType: BookingType): PipelineStage.Lookup {
    return this.amountsLookup(
      this.payments.collection.collectionName,
      bookingType,
      PaymentStatus.Succeeded,
      'payments',
    );
  }

  /** The completed refunds of the booking (or change), as `refunds`. */
  private refundsOf(bookingType: BookingType): PipelineStage.Lookup {
    return this.amountsLookup(
      this.refunds.collection.collectionName,
      bookingType,
      RefundStatus.Refunded,
      'refunds',
    );
  }

  /**
   * The amounts of the payments or refunds of one booking (or change) with
   * the given status. It joins on `bookingId` and filters on `bookingType`,
   * both equalities, so the unique (`bookingType`, `bookingId`) index of
   * `payments` and `refunds` serves it.
   */
  private amountsLookup(
    from: string,
    bookingType: BookingType,
    status: string,
    as: string,
  ): PipelineStage.Lookup {
    return {
      $lookup: {
        from,
        localField: '_id',
        foreignField: 'bookingId',
        pipeline: [
          { $match: { bookingType, status } },
          { $project: { _id: 0, amount: 1 } },
        ],
        as,
      },
    };
  }

  private async addFlights(
    match: Record<string, unknown>,
    totals: AnalyticsFigures,
    tallies: Map<string, ProviderTally>,
  ): Promise<void> {
    const cursor = this.flightBookings
      .aggregate<FlightAnalyticsRow>(this.flightPipeline(match))
      .cursor<FlightAnalyticsRow>();
    for await (const row of cursor) {
      addFlightBooking(row, totals, tallies);
    }
  }

  private async addHotels(
    match: Record<string, unknown>,
    totals: AnalyticsFigures,
    tallies: Map<string, ProviderTally>,
  ): Promise<void> {
    const rows = await this.hotelBookings
      .aggregate<HotelAnalyticsRow>(this.hotelPipeline(match))
      .exec();
    for (const row of rows) {
      const tally = tallyOf(tallies, ProviderType.Hotel, row._id.toString());
      addFigures(tally, row);
      addFigures(totals, row);
    }
  }

  /** The name and status of each provider: one `$in` query per kind. */
  private async withRecords(
    tallies: ProviderTally[],
  ): Promise<ProviderAnalyticsDto[]> {
    const idsOf = (type: ProviderType) =>
      tallies.filter((t) => t.providerType === type).map((t) => t.providerId);
    type Stored = ProviderRecord & { _id: Types.ObjectId };
    const read = (model: Model<Airline> | Model<Hotel>, ids: string[]) =>
      ids.length === 0
        ? Promise.resolve<Stored[]>([])
        : (model as Model<Airline>)
            .find({ _id: { $in: ids } })
            .select('name active')
            .lean<Stored[]>()
            .exec();
    const [airlines, hotels] = await Promise.all([
      read(this.airlines, idsOf(ProviderType.Airline)),
      read(this.hotels, idsOf(ProviderType.Hotel)),
    ]);
    const records = new Map<string, ProviderRecord>([
      ...airlines.map(
        (a) => [`${ProviderType.Airline}:${a._id.toString()}`, a] as const,
      ),
      ...hotels.map(
        (h) => [`${ProviderType.Hotel}:${h._id.toString()}`, h] as const,
      ),
    ]);
    return tallies.map((tally) =>
      toProviderAnalytics(
        tally,
        records.get(`${tally.providerType}:${tally.providerId}`),
      ),
    );
  }
}

/** The tally of one provider, created at 0 the first time. */
function tallyOf(
  tallies: Map<string, ProviderTally>,
  providerType: ProviderType,
  providerId: string,
): ProviderTally {
  const key = `${providerType}:${providerId}`;
  let tally = tallies.get(key);
  if (tally === undefined) {
    tally = { providerType, providerId, ...emptyFigures() };
    tallies.set(key, tally);
  }
  return tally;
}

function addFigures(target: AnalyticsFigures, add: AnalyticsFigures): void {
  target.bookings += add.bookings;
  target.cancelled += add.cancelled;
  target.grossRevenue += add.grossRevenue;
  target.refunded += add.refunded;
}

/**
 * Adds one flight booking: once to the totals, and once to each distinct
 * airline of its segments, with the booking's money split by
 * `splitByAirline`. The money of each change goes to the airline it moved to.
 */
export function addFlightBooking(
  row: FlightAnalyticsRow,
  totals: AnalyticsFigures,
  tallies: Map<string, ProviderTally>,
): void {
  const cancelled = row.status === FlightBookingStatus.Cancelled ? 1 : 0;
  const segments = row.segments.map((segment) => ({
    airlineId: segment.airlineId.toString(),
    fare: segment.fare,
    seatsReserved: segment.seatsReserved,
  }));
  const paid = splitByAirline(row.paid, segments);
  const refunded = splitByAirline(row.refunded, segments);
  addFigures(totals, {
    bookings: 1,
    cancelled,
    grossRevenue: row.paid,
    refunded: row.refunded,
  });
  // Both splits list the same airlines in the same order.
  paid.forEach((share, index) => {
    addFigures(tallyOf(tallies, ProviderType.Airline, share.airlineId), {
      bookings: 1,
      cancelled,
      grossRevenue: share.amount,
      refunded: refunded[index].amount,
    });
  });
  for (const change of row.changes) {
    const money = {
      bookings: 0,
      cancelled: 0,
      grossRevenue: change.paid,
      refunded: change.refunded,
    };
    addFigures(
      tallyOf(tallies, ProviderType.Airline, change.airlineId.toString()),
      money,
    );
    addFigures(totals, money);
  }
}
