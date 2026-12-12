import type { QueryFilter, Types } from 'mongoose';
import { scheduledFlightFilter } from './flight-status';
import { FlightStatus } from './models/flight-status.enum';
import type { Flight } from './models/flight.schema';

/** The condition of each status at `now`, the same rule as `effectiveStatus`. */
function statusFilter(status: FlightStatus, now: Date): QueryFilter<Flight> {
  switch (status) {
    case FlightStatus.Scheduled:
      return scheduledFlightFilter(now);
    case FlightStatus.Cancelled:
      return { status: FlightStatus.Cancelled };
    case FlightStatus.Departed:
      return {
        $or: [
          { status: FlightStatus.Departed },
          { status: FlightStatus.Scheduled, departureAt: { $lte: now } },
        ],
      };
  }
}

/**
 * The flights of one airline that have this status at `now`, or all of them
 * when no status is given (FLT-05). `departed` is derived, not stored
 * (FLT-30): a flight stored as `scheduled` whose departure time has passed is
 * listed as departed, never as scheduled, like the status each item shows.
 */
export function airlineFlightsFilter(
  airlineId: Types.ObjectId,
  status: FlightStatus | undefined,
  now: Date,
): QueryFilter<Flight> {
  return { airlineId, ...(status && statusFilter(status, now)) };
}
