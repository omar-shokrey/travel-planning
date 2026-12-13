import { ForbiddenException, Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import type { Model, QueryFilter } from 'mongoose';
import {
  type PaginatedResponse,
  paginate,
} from '../common/dto/paginated-response.dto';
import { airlineFlightsFilter } from './airline-flights-filter';
import { AirlinesService } from './airlines.service';
import type { FlightResponseDto } from './dto/flight-response.dto';
import type { ListAirlineFlightsQueryDto } from './dto/list-airline-flights-query.dto';
import { FlightResponsesService } from './flight-responses.service';
import { FOREIGN_AIRLINE_FLIGHTS_MESSAGE } from './flights.constants';
import type { FlightSource } from './mappers/flight.mapper';
import { Flight } from './models/flight.schema';

/**
 * FLT-05, FLT-06: the flights of one airline, in every status, for its
 * moderator, who edits and cancels them by id. The public search (FLT-11)
 * shows only scheduled flights on one route and date.
 */
@Injectable()
export class AirlineFlightsService {
  constructor(
    @InjectModel(Flight.name) private readonly flights: Model<Flight>,
    private readonly airlines: AirlinesService,
    private readonly responses: FlightResponsesService,
  ) {}

  /**
   * One page of the airline's flights: the upcoming ones first, soonest
   * first, then the past ones, latest first. 403 for a moderator with no
   * airline (AirlinesService) and for any airline but their own; an unknown
   * id gets the same 403, so the route never tells which airlines exist.
   */
  async list(
    airlineId: string,
    userId: string,
    query: ListAirlineFlightsQueryDto,
    now: Date = new Date(),
  ): Promise<PaginatedResponse<FlightResponseDto>> {
    const airline = await this.airlines.findAssignedAirlineOrThrow(userId);
    if (!airline._id.equals(airlineId)) {
      throw new ForbiddenException(FOREIGN_AIRLINE_FLIGHTS_MESSAGE);
    }

    const filter = airlineFlightsFilter(airline._id, query.status, now);
    const upcoming = { $and: [filter, { departureAt: { $gt: now } }] };
    const past = { $and: [filter, { departureAt: { $lte: now } }] };
    const [upcomingTotal, pastTotal] = await Promise.all([
      this.flights.countDocuments(upcoming).exec(),
      this.flights.countDocuments(past).exec(),
    ]);

    // The list is the upcoming flights followed by the past ones: this page
    // takes what it can from the first group and the rest from the second.
    const { skip, limit } = query;
    const fromUpcoming = Math.min(Math.max(upcomingTotal - skip, 0), limit);
    const pastSkip = Math.max(skip - upcomingTotal, 0);
    const fromPast = Math.min(
      Math.max(pastTotal - pastSkip, 0),
      limit - fromUpcoming,
    );
    const [upcomingFlights, pastFlights] = await Promise.all([
      this.read(upcoming, 1, skip, fromUpcoming),
      this.read(past, -1, pastSkip, fromPast),
    ]);

    return paginate(
      await this.responses.toResponses(
        [...upcomingFlights, ...pastFlights],
        now,
      ),
      upcomingTotal + pastTotal,
      query,
    );
  }

  /**
   * `count` flights by departure time, then by id so pages never repeat or
   * skip a flight. Both directions use the index (airlineId, departureAt,
   * _id). Nothing is read when `count` is 0, which MongoDB reads as "no limit".
   */
  private async read(
    filter: QueryFilter<Flight>,
    direction: 1 | -1,
    skip: number,
    count: number,
  ): Promise<FlightSource[]> {
    if (count === 0) {
      return [];
    }
    return this.flights
      .find(filter)
      .sort({ departureAt: direction, _id: direction })
      .skip(skip)
      .limit(count)
      .lean<FlightSource[]>()
      .exec();
  }
}
