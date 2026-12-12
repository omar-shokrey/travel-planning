import { ForbiddenException } from '@nestjs/common';
import { Types } from 'mongoose';
import { AirlineFlightsService } from './airline-flights.service';
import { airlineFlightsFilter } from './airline-flights-filter';
import type { AirlinesService } from './airlines.service';
import { ListAirlineFlightsQueryDto } from './dto/list-airline-flights-query.dto';
import { FlightResponsesService } from './flight-responses.service';
import { FOREIGN_AIRLINE_FLIGHTS_MESSAGE } from './flights.constants';
import type { FlightSource } from './mappers/flight.mapper';
import { CabinClass } from './models/cabin-class.enum';
import { FlightStatus } from './models/flight-status.enum';

const AIRLINE_ID = new Types.ObjectId('6740f1c2a4b5c6d7e8f90123');
const OTHER_AIRLINE_ID = '6740f1c2a4b5c6d7e8f90999';
const USER_ID = '6740f1c2a4b5c6d7e8f90124';
const NOW = new Date('2027-06-15T11:30:00.000Z');
const HOUR_MS = 3_600_000;

/** A stored flight departing this many hours from `NOW`; its number says which. */
const flight = (hours: number): FlightSource => ({
  _id: new Types.ObjectId(),
  airlineId: AIRLINE_ID,
  flightNumber: hours > 0 ? `UP${hours}` : `PAST${-hours}`,
  departureAirport: 'CAI',
  arrivalAirport: 'JFK',
  departureAt: new Date(NOW.getTime() + hours * HOUR_MS),
  arrivalAt: new Date(NOW.getTime() + (hours + 12) * HOUR_MS),
  departureDateLocal: '2027-06-15',
  status: FlightStatus.Scheduled,
  createdAt: NOW,
  updatedAt: NOW,
  cabins: [
    {
      _id: new Types.ObjectId(),
      cabin: CabinClass.Economy,
      totalSeats: 100,
      bookedSeats: 30,
      heldSeats: 5,
      price: 10000,
      freeBags: 1,
      maxBagKg: 23,
    },
  ],
});

const queryOf = (
  fields: Partial<
    Pick<ListAirlineFlightsQueryDto, 'page' | 'limit' | 'status'>
  > = {},
): ListAirlineFlightsQueryDto =>
  Object.assign(new ListAirlineFlightsQueryDto(), fields);

const upcomingOf = (status?: FlightStatus) => ({
  $and: [
    airlineFlightsFilter(AIRLINE_ID, status, NOW),
    { departureAt: { $gt: NOW } },
  ],
});
const pastOf = (status?: FlightStatus) => ({
  $and: [
    airlineFlightsFilter(AIRLINE_ID, status, NOW),
    { departureAt: { $lte: NOW } },
  ],
});

/**
 * A model that holds the two groups already in the order the service must ask
 * for (the sort itself is checked on the calls), and cuts them as MongoDB does.
 */
function setup(upcoming: FlightSource[] = [], past: FlightSource[] = []) {
  const groupOf = (filter: unknown): FlightSource[] =>
    '$gt' in
    (filter as { $and: [unknown, { departureAt: object }] }).$and[1].departureAt
      ? upcoming
      : past;

  const sorts: unknown[] = [];
  const find = jest.fn((filter: unknown) => {
    let skipped = 0;
    let limited = 0;
    const chain = {
      sort: (order: unknown) => {
        sorts.push(order);
        return chain;
      },
      skip: (count: number) => {
        skipped = count;
        return chain;
      },
      limit: (count: number) => {
        limited = count;
        return chain;
      },
      lean: () => chain,
      exec: () =>
        Promise.resolve(groupOf(filter).slice(skipped, skipped + limited)),
    };
    return chain;
  });
  const countDocuments = jest.fn((filter: unknown) => ({
    exec: () => Promise.resolve(groupOf(filter).length),
  }));
  const airlines = {
    findAssignedAirlineOrThrow: jest.fn((_userId: string) =>
      Promise.resolve({ _id: AIRLINE_ID }),
    ),
  };
  const findAirports = jest.fn((_filter: unknown) => ({
    select: jest.fn().mockReturnThis(),
    lean: jest.fn().mockReturnThis(),
    exec: () =>
      Promise.resolve([
        { _id: 'CAI', timeZone: 'Africa/Cairo' },
        { _id: 'JFK', timeZone: 'America/New_York' },
      ]),
  }));
  const service = new AirlineFlightsService(
    { find, countDocuments } as never,
    airlines as unknown as AirlinesService,
    new FlightResponsesService({ find: findAirports } as never),
  );
  const list = (query = queryOf(), airlineId: string = AIRLINE_ID.toString()) =>
    service.list(airlineId, USER_ID, query, NOW);
  return { list, find, sorts, countDocuments, airlines, findAirports };
}

const numbersOf = ({ items }: { items: { flightNumber: string }[] }) =>
  items.map(({ flightNumber }) => flightNumber);

describe('AirlineFlightsService.list (FLT-05, FLT-06)', () => {
  describe('who may list', () => {
    it('refuses a moderator with no airline with the 403 of the airline helper, and reads no flight', async () => {
      const { list, airlines, find, countDocuments } = setup([flight(1)]);
      const refusal = new ForbiddenException(
        'You are not assigned to an airline',
      );
      airlines.findAssignedAirlineOrThrow.mockRejectedValue(refusal);

      await expect(list()).rejects.toBe(refusal);

      expect(airlines.findAssignedAirlineOrThrow).toHaveBeenCalledWith(USER_ID);
      expect(find).not.toHaveBeenCalled();
      expect(countDocuments).not.toHaveBeenCalled();
    });

    it('refuses another airline, existing or not, with 403, and reads no flight', async () => {
      const { list, find, countDocuments } = setup([flight(1)]);

      await expect(list(queryOf(), OTHER_AIRLINE_ID)).rejects.toEqual(
        new ForbiddenException(FOREIGN_AIRLINE_FLIGHTS_MESSAGE),
      );

      expect(find).not.toHaveBeenCalled();
      expect(countDocuments).not.toHaveBeenCalled();
    });

    it('accepts the id of the assigned airline in capital letters', async () => {
      const { list } = setup([flight(1)]);

      const page = await list(queryOf(), AIRLINE_ID.toString().toUpperCase());

      expect(numbersOf(page)).toEqual(['UP1']);
    });
  });

  describe('the queries', () => {
    it.each([undefined, ...Object.values(FlightStatus)])(
      'counts and reads the upcoming and the past flights with the filter of status %s',
      async (status) => {
        const { list, find, countDocuments } = setup([flight(1)], [flight(-1)]);

        await list(queryOf({ status }));

        const both = [[upcomingOf(status)], [pastOf(status)]];
        expect(countDocuments.mock.calls).toEqual(both);
        expect(find.mock.calls).toEqual(both);
      },
    );

    it('asks for the upcoming flights soonest first and the past ones latest first, with the id to break ties', async () => {
      const { list, sorts } = setup([flight(1)], [flight(-1)]);

      await list();

      expect(sorts).toEqual([
        { departureAt: 1, _id: 1 },
        { departureAt: -1, _id: -1 },
      ]);
    });

    it('does not read a group that has nothing on the page', async () => {
      const { list, find } = setup([flight(1), flight(2)], [flight(-1)]);

      await list(queryOf({ limit: 2 }));

      expect(find.mock.calls).toEqual([[upcomingOf()]]);
    });

    it('reads the time zones of the whole page in one query', async () => {
      const { list, findAirports } = setup(
        [flight(1), flight(2)],
        [flight(-1)],
      );

      await list();

      expect(findAirports).toHaveBeenCalledTimes(1);
    });
  });

  describe('the pages', () => {
    it('lists every flight exactly once: the upcoming ones, then the past ones, also on the page where they meet', async () => {
      const { list } = setup(
        [flight(1), flight(2), flight(3)],
        [flight(-1), flight(-2), flight(-3), flight(-4)],
      );

      const pages = await Promise.all(
        [1, 2, 3, 4, 5].map((page) => list(queryOf({ page, limit: 2 }))),
      );

      expect(pages.map(numbersOf)).toEqual([
        ['UP1', 'UP2'],
        ['UP3', 'PAST1'],
        ['PAST2', 'PAST3'],
        ['PAST4'],
        [],
      ]);
      expect(pages[1].meta).toEqual({
        page: 2,
        limit: 2,
        total: 7,
        totalPages: 4,
      });
    });

    it('answers an empty page for an airline with no flights, and reads none', async () => {
      const { list, find } = setup();

      await expect(list()).resolves.toEqual({
        items: [],
        meta: { page: 1, limit: 10, total: 0, totalPages: 0 },
      });
      expect(find).not.toHaveBeenCalled();
    });
  });

  it('returns each flight as every flight route does: local times, the status now and the seats left', async () => {
    const { list } = setup([flight(1)], [flight(-1)]);

    const { items } = await list();

    expect(items.map(({ status }) => status)).toEqual([
      'scheduled',
      'departed',
    ]);
    expect(items[0]).toMatchObject({
      airlineId: AIRLINE_ID.toString(),
      departureLocal: '2027-06-15T15:30',
      departureTimeZone: 'Africa/Cairo',
      cabins: [{ cabin: 'economy', totalSeats: 100, availableSeats: 65 }],
    });
    expect(items[0].cabins[0]).not.toHaveProperty('heldSeats');
  });
});
