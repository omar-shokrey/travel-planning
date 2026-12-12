import './support/auth-env';
import { Types } from 'mongoose';
import { FOREIGN_AIRLINE_FLIGHTS_MESSAGE } from './../src/flights/flights.constants';
import { CabinClass } from './../src/flights/models/cabin-class.enum';
import { FlightStatus } from './../src/flights/models/flight-status.enum';
import {
  type Actor,
  createFlightFixture,
  FIXTURE_ZONES,
  type FlightFixture,
} from './support/flight-fixture';

const DAY_MS = 24 * 3_600_000;

interface FlightItem {
  id: string;
  airlineId: string;
  flightNumber: string;
  departureAirport: string;
  arrivalAirport: string;
  departureAt: string;
  departureLocal: string;
  departureTimeZone: string;
  arrivalLocal: string;
  arrivalTimeZone: string;
  status: string;
  cabins: {
    cabin: string;
    totalSeats: number;
    availableSeats: number;
  }[];
}

interface FlightsPage {
  items: FlightItem[];
  meta: { page: number; limit: number; total: number; totalPages: number };
}

/**
 * The flights list of an airline (FLT-05, FLT-06) end to end, on the "-test"
 * database: one airline with flights in every status, and another airline with
 * one flight. The flights depart days away from now, so no test depends on the
 * moment it runs. The fixture deletes every record by id.
 */
describe('Flights of an airline (e2e, FLT-05, FLT-06)', () => {
  let fx: FlightFixture;
  let otherFlightId: string;
  /** The airline's flights, each under a name that says what it is. */
  const ids: Record<string, string> = {};

  const list = (
    actor: Actor | null,
    query: Record<string, string | number> = {},
    airlineId: string = fx.airlineId,
  ) => {
    const get = fx.http().get(`/api/airlines/${airlineId}/flights`);
    return (actor ? get.set('Cookie', actor.cookie) : get).query(query);
  };

  /** A 200 page of the airline's own moderator. */
  const pageOf = async (
    query: Record<string, string | number> = {},
  ): Promise<FlightsPage> => {
    const response = await list(fx.moderator, query);
    expect(response.status).toBe(200);
    return response.body as FlightsPage;
  };

  /** The names of the flights of a page, in its order. */
  const namesOf = ({ items }: FlightsPage): string[] =>
    items.map(
      ({ id }) =>
        Object.keys(ids).find((name) => ids[name] === id) ?? `unknown ${id}`,
    );

  beforeAll(async () => {
    fx = await createFlightFixture('flt05list');
    const now = Date.now();
    const at = (days: number) => new Date(now + days * DAY_MS);

    // Not in the order of the list, so the test proves the sort.
    ids.later = await fx.insertFlight({ departureAt: at(20) });
    ids.departedLongAgo = await fx.insertFlight({ departureAt: at(-30) });
    ids.soon = await fx.insertFlight({
      departureAt: at(2),
      cabins: [
        fx.storedCabin({ totalSeats: 100, bookedSeats: 30, heldSeats: 5 }),
        fx.storedCabin({ cabin: CabinClass.Business, totalSeats: 12 }),
      ],
    });
    ids.cancelledPast = await fx.insertFlight({
      departureAt: at(-5),
      status: FlightStatus.Cancelled,
    });
    ids.cancelledUpcoming = await fx.insertFlight({
      departureAt: at(10),
      status: FlightStatus.Cancelled,
    });
    // Stored as scheduled: only the time says that it has departed.
    ids.departedYesterday = await fx.insertFlight({ departureAt: at(-1) });
    ids.storedDeparted = await fx.insertFlight({
      departureAt: at(-10),
      status: FlightStatus.Departed,
    });
    otherFlightId = await fx.insertFlight({
      airlineId: fx.otherAirlineId,
      departureAt: at(3),
    });
  });

  afterAll(async () => {
    // fx is unset when the fixture failed; it then cleaned up after itself.
    await fx?.cleanup();
  });

  describe('who may list', () => {
    it('answers 401 to a guest', async () => {
      expect((await list(null)).status).toBe(401);
    });

    it('answers 403 to a user, a hotel moderator and an administrator', async () => {
      for (const actor of [fx.user, fx.hotelModerator, fx.admin]) {
        expect((await list(actor)).status).toBe(403);
      }
    });

    it('answers 403 to an airline moderator with no airline', async () => {
      const response = await list(fx.unassignedModerator);

      expect(response.status).toBe(403);
      expect(response.body.message).toBe('You are not assigned to an airline');
    });

    it("answers 403 to another airline's moderator, who sees only their own flights", async () => {
      const refused = await list(fx.otherModerator);
      const own = await list(fx.otherModerator, {}, fx.otherAirlineId);

      expect(refused.status).toBe(403);
      expect(refused.body.message).toBe(FOREIGN_AIRLINE_FLIGHTS_MESSAGE);
      expect(own.status).toBe(200);
      expect((own.body as FlightsPage).items.map(({ id }) => id)).toEqual([
        otherFlightId,
      ]);
    });

    it('answers the same 403 for an airline that does not exist', async () => {
      const response = await list(
        fx.moderator,
        {},
        new Types.ObjectId().toString(),
      );

      expect(response.status).toBe(403);
      expect(response.body.message).toBe(FOREIGN_AIRLINE_FLIGHTS_MESSAGE);
    });
  });

  describe('what is refused', () => {
    it('answers 400 for an invalid airline id', async () => {
      expect((await list(fx.moderator, {}, 'not-an-id')).status).toBe(400);
    });

    it.each([
      ['an unknown status', { status: 'foo' }, 'status'],
      ['page 0', { page: 0 }, 'page'],
      ['more than 50 per page', { limit: 51 }, 'limit'],
      ['a parameter the list does not have', { sortBy: 'price' }, 'sortBy'],
    ])('answers 400 for %s', async (_case, query, field) => {
      const response = await list(fx.moderator, query);

      expect(response.status).toBe(400);
      expect(
        (response.body.errors as { field: string }[]).map(
          (error) => error.field,
        ),
      ).toEqual([field]);
    });
  });

  describe('the list', () => {
    it('lists every flight of the airline and no other: upcoming soonest first, then past latest first', async () => {
      const page = await pageOf();

      expect(namesOf(page)).toEqual([
        'soon',
        'cancelledUpcoming',
        'later',
        'departedYesterday',
        'cancelledPast',
        'storedDeparted',
        'departedLongAgo',
      ]);
      expect(page.items.map(({ status }) => status)).toEqual([
        'scheduled',
        'cancelled',
        'scheduled',
        'departed',
        'cancelled',
        'departed',
        'departed',
      ]);
      expect(page.meta).toEqual({
        page: 1,
        limit: 10,
        total: 7,
        totalPages: 1,
      });
    });

    it.each([
      ['scheduled', ['soon', 'later']],
      ['cancelled', ['cancelledUpcoming', 'cancelledPast']],
      ['departed', ['departedYesterday', 'storedDeparted', 'departedLongAgo']],
    ])(
      'lists only the %s flights when asked, and shows that status on each',
      async (status, names) => {
        const page = await pageOf({ status });

        expect(namesOf(page)).toEqual(names);
        expect(new Set(page.items.map((item) => item.status))).toEqual(
          new Set([status]),
        );
        expect(page.meta.total).toBe(names.length);
      },
    );

    it('pages without repeating or skipping a flight, also where upcoming meets past', async () => {
      const all = namesOf(await pageOf());

      const pages: FlightsPage[] = [];
      for (const page of [1, 2, 3, 4, 5]) {
        pages.push(await pageOf({ page, limit: 2 }));
      }

      expect(pages.map(({ items }) => items.length)).toEqual([2, 2, 2, 1, 0]);
      expect(pages.flatMap(namesOf)).toEqual(all);
      expect(pages[1].meta).toEqual({
        page: 2,
        limit: 2,
        total: 7,
        totalPages: 4,
      });
    });

    it('shows the airports, the local times and the total and available seats of each cabin', async () => {
      const [soon] = (await pageOf()).items;

      expect(soon).toMatchObject({
        id: ids.soon,
        airlineId: fx.airlineId,
        departureAirport: fx.airports.departure,
        arrivalAirport: fx.airports.arrival,
        departureTimeZone: FIXTURE_ZONES.departure,
        arrivalTimeZone: FIXTURE_ZONES.arrival,
        cabins: [
          // 100 seats, 30 booked and 5 held.
          { cabin: 'economy', totalSeats: 100, availableSeats: 65 },
          { cabin: 'business', totalSeats: 12, availableSeats: 12 },
        ],
      });
      expect(soon.flightNumber).toMatch(/^[A-Z]{2}\d{6}$/);
      expect(soon.departureAt).toMatch(/Z$/);
      expect(soon.departureLocal).toMatch(/^\d{4}-\d\d-\d\dT\d\d:\d\d$/);
      expect(soon.arrivalLocal).toMatch(/^\d{4}-\d\d-\d\dT\d\d:\d\d$/);
      // The counters themselves stay inside.
      expect(soon.cabins[0]).not.toHaveProperty('bookedSeats');
      expect(soon.cabins[0]).not.toHaveProperty('heldSeats');
    });
  });

  it('is documented in Swagger with its query parameters and answers', async () => {
    const document = (await fx.http().get('/api/docs-json').expect(200)).body;
    const route = document.paths['/api/airlines/{id}/flights'].get as {
      parameters: { name: string }[];
      responses: Record<string, unknown>;
    };

    expect(route.parameters.map(({ name }) => name).sort()).toEqual([
      'id',
      'limit',
      'page',
      'status',
    ]);
    expect(Object.keys(route.responses)).toEqual(
      expect.arrayContaining(['200', '400', '401', '403', '404']),
    );
  });
});
