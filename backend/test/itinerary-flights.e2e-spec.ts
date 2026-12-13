import { getModelToken } from '@nestjs/mongoose';
import { DateTime } from 'luxon';
import { Types, type Model } from 'mongoose';
import { createHash } from 'node:crypto';
import { CabinClass } from './../src/flights/models/cabin-class.enum';
import { Itinerary } from './../src/itineraries/models/itinerary.schema';
import { Airport } from './../src/reference/models/airport.schema';
import {
  createFlightFixture,
  type FlightFixture,
} from './support/flight-fixture';

interface PageBody {
  items: { id: string }[];
  meta: { page: number; limit: number; total: number; totalPages: number };
}
interface ItineraryFlightsBody {
  search: Record<string, unknown>;
  outbound: PageBody;
  return: PageBody | null;
}

/**
 * ITN-26: the flights of an itinerary, through the real query DTO and the real
 * database, on the fixture's own airports and a far-future day.
 */
describe('Flights for an itinerary (e2e, ITN-26)', () => {
  let f: FlightFixture;
  let itineraries: Model<Itinerary>;
  let itineraryId: string;
  let cityId: string;
  let day0: DateTime;
  let outbound: string[];
  let back: string[];

  const dateOf = (days: number): string =>
    day0.plus({ days }).toFormat('yyyy-MM-dd');
  const flightsOf = (
    query: Record<string, string | number> = {},
    cookie = f.user.cookie,
  ) =>
    f
      .http()
      .get(`/api/itineraries/${itineraryId}/flights`)
      .set('Cookie', cookie)
      .query({ originAirport: f.airports.departure, passengers: 1, ...query });
  const idsOf = (page: PageBody | null) => page?.items.map((item) => item.id);

  beforeAll(async () => {
    f = await createFlightFixture('itn26');
    itineraries = f.app.get<Model<Itinerary>>(getModelToken(Itinerary.name));
    const airports = f.app.get<Model<Airport>>(getModelToken(Airport.name));
    cityId = `${f.run}-destination`;
    // The fixture puts both of its airports in one city; the origin must be
    // in another city than the first day.
    await airports
      .findByIdAndUpdate(f.airports.arrival, { $set: { cityId } })
      .exec();

    const hash = createHash('sha256').update(f.run).digest().readUInt32BE(0);
    day0 = DateTime.utc(2090 + (hash % 8), 3, 15).plus({ days: hash % 150 });
    const insert = (days: number, hours: number, isReturn: boolean) =>
      f.insertFlight({
        departureAirport: isReturn ? f.airports.arrival : f.airports.departure,
        arrivalAirport: isReturn ? f.airports.departure : f.airports.arrival,
        departureAt: day0.plus({ days, hours }).toJSDate(),
        cabins: [{ cabin: CabinClass.Economy, price: 20000 }],
      });
    outbound = [await insert(0, 8, false), await insert(0, 12, false)];
    // The itinerary's last day is day 2.
    back = [
      await insert(2, 14, true),
      await insert(2, 16, true),
      await insert(2, 18, true),
    ];

    const itinerary = await itineraries.create({
      ownerId: new Types.ObjectId(f.user.id),
      title: `${f.run} itinerary`,
      countries: ['US'],
      startDate: dateOf(0),
      dayCount: 3,
      days: [{ cityId }, { cityId }, { cityId }],
    });
    itineraryId = itinerary._id.toString();
  });

  afterAll(async () => {
    if (!f) return;
    try {
      if (itineraryId) await itineraries.findByIdAndDelete(itineraryId).exec();
    } finally {
      await f.cleanup();
    }
  });

  it("answers the outbound and return pages on the itinerary's dates", async () => {
    const body = (await flightsOf().expect(200)).body as ItineraryFlightsBody;

    expect(body.search).toEqual({
      originAirport: f.airports.departure,
      cityId,
      destinationAirports: [f.airports.arrival],
      tripType: 'round_trip',
      departureDate: dateOf(0),
      returnDate: dateOf(2),
    });
    expect(idsOf(body.outbound)).toEqual(outbound);
    expect(body.outbound.meta).toEqual({
      page: 1,
      limit: 10,
      total: 2,
      totalPages: 1,
    });
    expect(idsOf(body.return)).toEqual(back);
    expect(body.return?.meta.total).toBe(3);
  });

  it('skips the earlier pages of both legs', async () => {
    const body = (await flightsOf({ page: 2, limit: 1 }).expect(200))
      .body as ItineraryFlightsBody;

    expect(idsOf(body.outbound)).toEqual([outbound[1]]);
    expect(idsOf(body.return)).toEqual([back[1]]);
    expect(body.return?.meta).toEqual({
      page: 2,
      limit: 1,
      total: 3,
      totalPages: 3,
    });
  });

  it('answers only the outbound page one way', async () => {
    const body = (await flightsOf({ tripType: 'one_way' }).expect(200))
      .body as ItineraryFlightsBody;

    expect(idsOf(body.outbound)).toEqual(outbound);
    expect(body.return).toBeNull();
  });

  it('refuses a sent skip: 400, not a 500', async () => {
    const response = await flightsOf({ skip: 5 }).expect(400);

    expect(response.body.errors).toEqual([
      { field: 'skip', messages: ['property skip should not exist'] },
    ]);
  });

  it('answers only the owner', async () => {
    await flightsOf({}, f.admin.cookie).expect(403);
    await f
      .http()
      .get(`/api/itineraries/${itineraryId}/flights`)
      .query({ originAirport: f.airports.departure, passengers: 1 })
      .expect(401);
  });
});
