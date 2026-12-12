import { Types } from 'mongoose';
import { airlineFlightsFilter } from './airline-flights-filter';
import { effectiveStatus } from './flight-status';
import { FlightStatus } from './models/flight-status.enum';

const AIRLINE_ID = new Types.ObjectId('6740f1c2a4b5c6d7e8f90123');
const NOW = new Date('2027-06-15T11:30:00.000Z');

interface StoredFlight {
  status: FlightStatus;
  departureAt: Date;
}

interface Condition {
  status?: FlightStatus;
  departureAt?: { $gt?: Date; $lte?: Date };
  $or?: Condition[];
}

/** Evaluates the few operators the filter uses, as MongoDB does. */
const matches = (filter: Condition, flight: StoredFlight): boolean =>
  (filter.status === undefined || filter.status === flight.status) &&
  (filter.departureAt?.$gt === undefined ||
    flight.departureAt > filter.departureAt.$gt) &&
  (filter.departureAt?.$lte === undefined ||
    flight.departureAt <= filter.departureAt.$lte) &&
  (filter.$or === undefined ||
    filter.$or.some((condition) => matches(condition, flight)));

describe('airlineFlightsFilter (FLT-05, FLT-30)', () => {
  it('matches every flight of the airline when no status is asked for', () => {
    expect(airlineFlightsFilter(AIRLINE_ID, undefined, NOW)).toEqual({
      airlineId: AIRLINE_ID,
    });
  });

  it('scheduled: stored as scheduled and departing after now', () => {
    expect(
      airlineFlightsFilter(AIRLINE_ID, FlightStatus.Scheduled, NOW),
    ).toEqual({
      airlineId: AIRLINE_ID,
      status: 'scheduled',
      departureAt: { $gt: NOW },
    });
  });

  it('cancelled: the stored status, whatever the departure time', () => {
    expect(
      airlineFlightsFilter(AIRLINE_ID, FlightStatus.Cancelled, NOW),
    ).toEqual({ airlineId: AIRLINE_ID, status: 'cancelled' });
  });

  it('departed: stored as departed, or stored as scheduled with a departure time that has passed', () => {
    expect(
      airlineFlightsFilter(AIRLINE_ID, FlightStatus.Departed, NOW),
    ).toEqual({
      airlineId: AIRLINE_ID,
      $or: [
        { status: 'departed' },
        { status: 'scheduled', departureAt: { $lte: NOW } },
      ],
    });
  });

  // The filter and the status shown on each item must never disagree: every
  // stored status, 1 ms before, exactly at and 1 ms after the departure.
  it.each(
    Object.values(FlightStatus).flatMap((status) =>
      [1, 0, -1].map((offset) => [status, offset] as const),
    ),
  )(
    'lists a flight stored as %s departing %p ms from now under its effective status only',
    (status, offset) => {
      const flight = { status, departureAt: new Date(NOW.getTime() + offset) };

      const listedUnder = Object.values(FlightStatus).filter((asked) =>
        matches(
          airlineFlightsFilter(AIRLINE_ID, asked, NOW) as Condition,
          flight,
        ),
      );

      expect(listedUnder).toEqual([effectiveStatus(flight, NOW)]);
    },
  );
});
