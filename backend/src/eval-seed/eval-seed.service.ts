import { join } from 'node:path';
import type { Db } from 'mongodb';
import type Stripe from 'stripe';
import { ApiClient, type Actor } from './api-client';
import { EVAL_DIR, type EvalConfig } from './eval-config';
import { arrivalLocal, dayPlus, localDateTime, toUtc } from './eval-dates';
import {
  AIRLINES,
  EGP,
  EMPTY_SEARCH,
  EXTRA_TRAVELLERS,
  F6_PAST_DAY,
  FLIGHTS,
  H1_ROOMS,
  HOTELS,
  MODERATOR_PASSWORD,
  MODERATOR_TEMP_PASSWORD,
  TIERS,
  TRAVELLERS,
  TRAVELLER_PASSWORD,
  type FlightPlan,
} from './eval-plan';
import { log, oid, SeedState, waitFor } from './eval-store';

const ASSETS = join(EVAL_DIR, 'assets');
const asset = (name: string): string => join(ASSETS, name);

type Id = { id: string };
type BookingType = 'flight' | 'hotel';

export interface BookingRecord {
  id: string;
  reference?: string;
  paymentIntentId?: string;
  total?: number;
}

/**
 * Creates every row of the Seed List for evaluation date D. Everything that
 * the API can do goes through the deployed API (so validation, audit logs,
 * notifications and Stripe are real); only what lies in the past (a departed
 * flight, completed stays, expired holds) is then moved in the database.
 */
export class EvalSeedService {
  private readonly api: ApiClient;
  private readonly actors = new Map<string, Actor>();
  private zones = new Map<string, string>();
  /** The city used where the Seed List says Luxor: its name and country. */
  private luxor = { name: 'Luxor', country: 'EG' };

  constructor(
    private readonly config: EvalConfig,
    private readonly db: Db,
    private readonly stripe: Stripe,
    private readonly state: SeedState,
    private readonly d: string,
  ) {
    this.api = new ApiClient(config.apiUrl);
  }

  // ------------------------------------------------------------------ checks

  /** Stops before writing when the API, the reference data or the currency is wrong. */
  async preflight(): Promise<void> {
    log('Checking the deployed API, the database and the reference data');
    const health = await this.api.get<unknown>(null, '/health');
    log(`  /api/health: ${JSON.stringify(health)}`);

    const codes = this.airportCodes();
    const airports = await this.db
      .collection<{ _id: string; timeZone: string }>('airports')
      .find({ _id: { $in: codes } })
      .toArray();
    this.zones = new Map(airports.map((a) => [a._id, a.timeZone]));
    const missingAirports = codes.filter((code) => !this.zones.has(code));
    const cities = ['cairo', 'dubai', this.config.luxorCity];
    const foundCities = await this.db
      .collection<{ _id: string; name: string; countryCode: string }>('cities')
      .find({ _id: { $in: cities } })
      .toArray();
    const missingCities = cities.filter(
      (city) => !foundCities.some((c) => c._id === city),
    );
    if (missingAirports.length || missingCities.length) {
      throw new Error(
        `The reference data has no airport ${missingAirports.join(', ') || '-'} / city ${missingCities.join(', ') || '-'}. ` +
          'Run `npm run seed` on this database first (with the official CSV files). ' +
          'If the official data really has no Luxor, set LUXOR_AIRPORT and LUXOR_CITY in eval-seed/.env.eval to another official airport and city.',
      );
    }
    const luxor = foundCities.find((c) => c._id === this.config.luxorCity)!;
    this.luxor = { name: luxor.name, country: luxor.countryCode };
    if (this.substituted()) {
      log(
        `  Luxor is replaced by ${luxor.name} (${this.config.luxorAirport}, ${luxor.countryCode}): tell the TA the official data has no Luxor`,
      );
    }
    const admin = this.admin();
    await this.api.login(admin);
    log(`  admin ${admin.email} can log in`);
  }

  private airportCodes(): string[] {
    const codes = new Set<string>();
    for (const flight of FLIGHTS) {
      codes.add(this.airport(flight.from));
      codes.add(this.airport(flight.to));
    }
    codes.add(EMPTY_SEARCH.from);
    codes.add(EMPTY_SEARCH.to);
    return [...codes];
  }

  /** True when the official data has no Luxor and another city stands in for it. */
  private substituted(): boolean {
    return this.config.luxorAirport !== 'LXR';
  }

  /** The countries of a Cairo + Luxor trip: Egypt, plus the stand-in's country. */
  private tripCountries(): string[] {
    return [...new Set(['EG', this.luxor.country])];
  }

  /** An activity name for a Luxor day, neutral when another city stands in. */
  private luxorActivity(real: string, generic: string): string {
    return this.substituted() ? `${this.luxor.name} ${generic}` : real;
  }

  private airport(code: string): string {
    return code === 'LXR' ? this.config.luxorAirport : code;
  }

  private city(id: string): string {
    return id === 'LUXOR' ? this.config.luxorCity : id;
  }

  // ------------------------------------------------------------------ actors

  private admin(): Actor {
    return this.actor('A1', this.config.adminEmail, this.config.adminPassword);
  }

  private actor(label: string, email: string, password: string): Actor {
    let actor = this.actors.get(label);
    if (!actor) {
      actor = { label, email, password };
      this.actors.set(label, actor);
    }
    return actor;
  }

  traveller(key: string): Actor {
    const plan = TRAVELLERS.find((t) => t.key === key);
    if (!plan) throw new Error(`Unknown traveller ${key}`);
    return this.actor(key, plan.email, TRAVELLER_PASSWORD);
  }

  private moderator(key: string): Actor {
    const plan =
      AIRLINES.find((a) => a.moderatorKey === key) ??
      HOTELS.find((h) => h.moderatorKey === key);
    if (!plan) throw new Error(`Unknown moderator ${key}`);
    return this.actor(key, plan.moderatorEmail, MODERATOR_PASSWORD);
  }

  private id(key: string): string {
    const value = this.state.get<Id | string>(key);
    if (!value) throw new Error(`${key} has not been created yet`);
    return typeof value === 'string' ? value : value.id;
  }

  // ------------------------------------------------------------------ run

  async run(): Promise<void> {
    await this.preflight();
    await this.accounts();
    await this.providers();
    await this.moderators();
    await this.airlinePolicies();
    await this.flights();
    await this.hotels();
    await this.bookings();
    await this.pastStays();
    await this.reviews();
    await this.expiredHolds();
    await this.scheduleChange();
    await this.itineraries();
    await this.blog();
    await this.reports();
    await this.adminActions();
    await this.exchangeRates();
  }

  // ------------------------------------------------------------------ accounts

  private async accounts(): Promise<void> {
    log('Accounts (U1-U7 and the extra travellers T01-T10)');
    for (const plan of TRAVELLERS) {
      await this.state.step(`user:${plan.key}`, async () => {
        const body = await this.api.post<Id>(null, '/auth/register', {
          name: plan.name,
          email: plan.email,
          password: TRAVELLER_PASSWORD,
          acceptedTerms: true,
        });
        return { id: body.id, email: plan.email };
      });
    }
    await this.state.step('profile:U1', async () => {
      await this.api.patch(this.traveller('U1'), '/users/me', {
        preferredCurrency: 'EGP',
      });
      return true;
    });
  }

  // ------------------------------------------------------------------ providers

  private async providers(): Promise<void> {
    log('Airlines AL1, AL2, AL4 and hotels H1, H2, H4 (created by the admin)');
    for (const airline of AIRLINES) {
      await this.state.step(airline.key, async () => {
        const body = await this.api.upload<Id>(
          this.admin(),
          '/airlines',
          'logo',
          [asset(airline.logo)],
          { name: airline.name, code: airline.code },
        );
        return { id: body.id };
      });
    }
    for (const hotel of HOTELS) {
      await this.state.step(hotel.key, async () => {
        const standIn = hotel.key === 'H4' && this.substituted();
        const body = await this.api.post<Id>(this.admin(), '/hotels', {
          name: standIn ? `${this.luxor.name} Creek Hotel` : hotel.name,
          addressLine: standIn ? 'Creek waterfront' : hotel.addressLine,
          cityId: this.city(hotel.city),
          description: standIn
            ? `A waterfront hotel in ${this.luxor.name}, used where the Seed List says Luxor.`
            : hotel.description,
          starClass: hotel.starClass,
          amenities: hotel.amenities,
        });
        return { id: body.id };
      });
    }
  }

  private async moderators(): Promise<void> {
    log(
      'Moderators M1-M6 (created by the admin, then each sets a new password)',
    );
    const plans = [
      ...AIRLINES.map((a) => ({
        ...a,
        role: 'airline_moderator',
        provider: a.key,
      })),
      ...HOTELS.map((h) => ({
        ...h,
        role: 'hotel_moderator',
        provider: h.key,
      })),
    ];
    for (const plan of plans) {
      await this.state.step(`mod:${plan.moderatorKey}`, async () => {
        const body = await this.api.post<Id>(
          this.admin(),
          '/admin/moderators',
          {
            name: plan.moderatorName,
            email: plan.moderatorEmail,
            role: plan.role,
            providerId: this.id(plan.provider),
            temporaryPassword: MODERATOR_TEMP_PASSWORD,
          },
        );
        const first: Actor = {
          label: plan.moderatorKey,
          email: plan.moderatorEmail,
          password: MODERATOR_TEMP_PASSWORD,
        };
        await this.api.login(first);
        await this.api.patch(first, '/auth/change-password', {
          currentPassword: MODERATOR_TEMP_PASSWORD,
          newPassword: MODERATOR_PASSWORD,
        });
        return { id: body.id, email: plan.moderatorEmail };
      });
    }
  }

  private async airlinePolicies(): Promise<void> {
    log(
      'Airline policies (tiers 7d 100%, 3d 50%, 1d 20%; extra bag 200 EGP, max 2)',
    );
    for (const airline of AIRLINES) {
      await this.state.step(`policy:${airline.key}`, async () => {
        const mod = this.moderator(airline.moderatorKey);
        const id = this.id(airline.key);
        await this.api.put(mod, `/airlines/${id}/cancellation-policy`, {
          tiers: TIERS,
        });
        await this.api.put(mod, `/airlines/${id}/baggage-policy`, {
          extraBagPrice: EGP(200),
          maxExtraBags: 2,
        });
        return true;
      });
    }
  }

  // ------------------------------------------------------------------ flights

  private flightTimes(plan: FlightPlan): {
    departureLocal: string;
    arrivalLocal: string;
  } {
    const from = this.airport(plan.from);
    const to = this.airport(plan.to);
    const departure = localDateTime(this.d, plan.day, plan.time);
    const minutes =
      this.substituted() && (plan.from === 'LXR' || plan.to === 'LXR')
        ? 210
        : plan.minutes;
    return {
      departureLocal: departure,
      arrivalLocal: arrivalLocal(
        departure,
        this.zones.get(from)!,
        this.zones.get(to)!,
        minutes,
      ),
    };
  }

  private async flights(): Promise<void> {
    log('Flights F1-F11 with their cabins (created by the airline moderators)');
    for (const plan of FLIGHTS) {
      const airline = AIRLINES.find((a) => a.key === plan.airline)!;
      const mod = this.moderator(airline.moderatorKey);
      await this.state.step(plan.key, async () => {
        const times = this.flightTimes(plan);
        const body = await this.api.post<Id>(mod, '/flights', {
          flightNumber: plan.number,
          departureAirport: this.airport(plan.from),
          arrivalAirport: this.airport(plan.to),
          ...times,
        });
        return { id: body.id, ...times };
      });
      await this.state.step(`${plan.key}:economy`, async () => {
        await this.api.post(mod, `/flights/${this.id(plan.key)}/cabins`, {
          cabin: 'economy',
          totalSeats: plan.economySeats,
          price: EGP(1000),
          freeBags: 1,
          maxBagKg: 23,
        });
        return true;
      });
      if (plan.businessSeats) {
        await this.state.step(`${plan.key}:business`, async () => {
          await this.api.post(mod, `/flights/${this.id(plan.key)}/cabins`, {
            cabin: 'business',
            totalSeats: plan.businessSeats,
            price: EGP(2000),
            freeBags: 2,
            maxBagKg: 32,
          });
          return true;
        });
      }
      if (plan.key === 'F1') await this.assertPlatformCurrency();
    }
  }

  /** The deployed backend must already have the EGP change, or every payment would be in USD. */
  private async assertPlatformCurrency(): Promise<void> {
    await this.state.step('check:currency', async () => {
      const flight = await this.api.get<unknown>(
        null,
        `/flights/${this.id('F1')}`,
      );
      const text = JSON.stringify(flight);
      if (!text.includes('"EGP"')) {
        throw new Error(
          `The deployed API does not use EGP yet (GET /flights/F1 shows: ${text.slice(0, 300)}). ` +
            'Deploy the EGP change to Render first, then run the seed again.',
        );
      }
      return true;
    });
  }

  // ------------------------------------------------------------------ hotels

  private async hotels(): Promise<void> {
    log(
      'Hotel policies, photos, rooms and availability (by the hotel moderators)',
    );
    for (const hotel of HOTELS) {
      const mod = this.moderator(hotel.moderatorKey);
      const hotelId = this.id(hotel.key);
      await this.state.step(`policy:${hotel.key}`, async () => {
        await this.api.put(mod, `/hotels/${hotelId}/policies`, {
          checkInTime: '14:00',
          checkOutTime: '12:00',
          cancellationTiers: TIERS,
        });
        return true;
      });
      if (hotel.photos.length) {
        await this.state.step(`photos:${hotel.key}`, async () => {
          await this.api.upload(
            mod,
            `/hotels/${hotelId}/photos`,
            'images',
            hotel.photos.map(asset),
          );
          return true;
        });
      }
    }

    // H1: R1-R8, bookable D+1 to D+30 (checkout boundary D+31).
    const h1 = this.id('H1');
    const m3 = this.moderator('M3');
    for (const room of H1_ROOMS) {
      await this.room(m3, h1, room.key, room.number, room.price, 'Double', 30);
    }
    await this.state.step('R5:blocked', async () => {
      await this.api.patch(
        m3,
        `/hotels/${h1}/rooms/${this.id('R5')}/availability`,
        {
          blocked: [{ from: dayPlus(this.d, 5), to: dayPlus(this.d, 9) }],
        },
      );
      return true;
    });

    // H2: two free rooms, 800 EGP a night, D+5 to D+8 inside D+1..D+30.
    const h2 = this.id('H2');
    const m4 = this.moderator('M4');
    await this.room(m4, h2, 'H2-R1', '201', 800, 'Double', 30);
    await this.room(m4, h2, 'H2-R2', '202', 800, 'Double', 30);

    // H4 (Luxor): free D+7 to D+9 inside D+1..D+30.
    const h4 = this.id('H4');
    const m6 = this.moderator('M6');
    await this.room(m6, h4, 'H4-R1', '301', 1300, 'Double', 30);
    await this.room(m6, h4, 'H4-R2', '302', 1600, 'Twin', 30);
  }

  private async room(
    mod: Actor,
    hotelId: string,
    key: string,
    number: string,
    price: number,
    type: string,
    lastNight: number,
  ): Promise<void> {
    await this.state.step(key, async () => {
      const body = await this.api.post<Id>(mod, `/hotels/${hotelId}/rooms`, {
        number,
        type,
        beds: type === 'Twin' ? 2 : 1,
        maxOccupancy: 2,
        pricePerNight: EGP(price),
      });
      return { id: body.id };
    });
    await this.state.step(`${key}:availability`, async () => {
      await this.api.post(
        mod,
        `/hotels/${hotelId}/rooms/${this.id(key)}/availability`,
        { from: dayPlus(this.d, 1), to: dayPlus(this.d, lastNight + 1) },
      );
      return true;
    });
  }

  // ------------------------------------------------------------------ payments

  /**
   * PAY-02 then PAY-01 for real: accept the policies, create the payment (a
   * Stripe test PaymentIntent), confirm it with Stripe's test card, and wait
   * until the deployed webhook has confirmed the booking.
   */
  private async pay(
    actor: Actor,
    type: BookingType,
    bookingId: string,
  ): Promise<BookingRecord> {
    await this.api.post(
      actor,
      `/bookings/${type}/${bookingId}/accept-policies`,
      {
        accepted: true,
      },
    );
    const payment = await this.api.post<{
      stripePaymentIntentId: string;
      amount: number;
    }>(actor, '/payments', { bookingType: type, bookingId });
    await this.stripe.paymentIntents.confirm(payment.stripePaymentIntentId, {
      payment_method: 'pm_card_visa',
    });
    const collection = type === 'flight' ? 'flight_bookings' : 'hotel_bookings';
    let reference: string | undefined;
    await waitFor(
      `the Stripe webhook to confirm ${type} booking ${bookingId} (is STRIPE_WEBHOOK_SECRET set on Render, and the endpoint added in Stripe?)`,
      120,
      async () => {
        const booking = await this.db
          .collection<{ status: string; reference?: string }>(collection)
          .findOne({ _id: oid(bookingId) });
        reference = booking?.reference;
        return booking?.status === 'confirmed';
      },
    );
    return {
      id: bookingId,
      reference,
      paymentIntentId: payment.stripePaymentIntentId,
      total: payment.amount,
    };
  }

  private passenger(n: number, who: string): Record<string, string> {
    return {
      fullName: `${who} Passenger ${n}`,
      dateOfBirth: `198${n}-0${n}-1${n}`,
      passportNumber: `A${who.slice(0, 2).toUpperCase()}${String(100000 + n * 7919).slice(0, 7)}`,
    };
  }

  private async holdFlight(
    actor: Actor,
    flightKey: string,
    passengers = 1,
  ): Promise<string> {
    const body = await this.api.post<Id>(actor, '/flight-bookings/hold', {
      flightId: this.id(flightKey),
      cabin: 'economy',
      passengers: Array.from({ length: passengers }, (_, i) =>
        this.passenger(i + 1, actor.label),
      ),
    });
    return body.id;
  }

  private async bookFlight(
    key: string,
    actorKey: string,
    flightKey: string,
  ): Promise<BookingRecord> {
    return this.state.step(key, async () => {
      const actor = this.traveller(actorKey);
      const id = await this.holdFlight(actor, flightKey);
      return this.pay(actor, 'flight', id);
    });
  }

  private async holdHotel(
    actor: Actor,
    hotelKey: string,
    roomKey: string,
    checkIn: string,
    checkOut: string,
  ): Promise<string> {
    const body = await this.api.post<Id>(actor, '/hotel-bookings', {
      hotelId: this.id(hotelKey),
      checkIn,
      checkOut,
      rooms: [{ roomId: this.id(roomKey), adults: 1 }],
    });
    return body.id;
  }

  private async bookHotel(
    key: string,
    actorKey: string,
    roomKey: string,
    fromDay: number,
    toDay: number,
  ): Promise<BookingRecord> {
    return this.state.step(key, async () => {
      const actor = this.traveller(actorKey);
      const id = await this.holdHotel(
        actor,
        'H1',
        roomKey,
        dayPlus(this.d, fromDay),
        dayPlus(this.d, toDay),
      );
      return this.pay(actor, 'hotel', id);
    });
  }

  /** Cancels through the API with the refund percent the preview shows (PAY-03 refund in Stripe). */
  private async cancel(
    key: string,
    actorKey: string,
    type: BookingType,
    bookingKey: string,
  ): Promise<void> {
    await this.state.step(key, async () => {
      const actor = this.traveller(actorKey);
      const path = `/${type}-bookings/${this.id(bookingKey)}/cancel`;
      const preview = await this.api.get<{ refundPercent: number }>(
        actor,
        path,
      );
      await this.api.post(actor, path, {
        expectedRefundPercent: preview.refundPercent,
      });
      return { refundPercent: preview.refundPercent };
    });
  }

  // ------------------------------------------------------------------ bookings

  private async bookings(): Promise<void> {
    log('Bookings paid with real Stripe test payments');
    await this.bookFlight('FB1', 'U1', 'F4');
    await this.bookFlight('FB3', 'U2', 'F4');
    await this.bookFlight('FB4', 'U6', 'F9');
    await this.bookFlight('FB5', 'U2', 'F5');
    await this.bookFlight('FB6', 'U1', 'F6');
    await this.bookFlight('FB2', 'U1', 'F2');
    await this.cancel('FB2:cancelled', 'U1', 'flight', 'FB2');

    await this.bookHotel('HB2', 'U1', 'R1', 20, 22);
    await this.bookHotel('HB4', 'U2', 'R8', 5, 6);
    await this.bookHotel('HB5', 'U2', 'R4', 6, 7);
    await this.bookHotel('HB6', 'U1', 'R2', 25, 26);
    await this.cancel('HB6:cancelled', 'U1', 'hotel', 'HB6');

    // Paid now in the future, moved to the past by pastStays().
    await this.bookHotel('HB1', 'U1', 'R7', 27, 28);
    const reviewers = ['U5', ...EXTRA_TRAVELLERS.map((t) => t.key)];
    for (const [i, reviewer] of reviewers.entries()) {
      await this.bookHotel(
        `RV1:stay:${reviewer}`,
        reviewer,
        'R3',
        10 + i,
        11 + i,
      );
    }
  }

  /** F6/FB6 and the completed stays (HB1, RV1) are moved before D. */
  private async pastStays(): Promise<void> {
    log('Moving F6, FB6, HB1 and the RV1 stays into the past');
    await this.state.step('F6:departed', async () => {
      const plan = FLIGHTS.find((f) => f.key === 'F6')!;
      const from = this.airport(plan.from);
      const to = this.airport(plan.to);
      const departure = localDateTime(this.d, F6_PAST_DAY, plan.time);
      const arrival = arrivalLocal(
        departure,
        this.zones.get(from)!,
        this.zones.get(to)!,
        plan.minutes,
      );
      await this.db.collection('flights').updateOne(
        { _id: oid(this.id('F6')) },
        {
          $set: {
            departureAt: toUtc(departure, this.zones.get(from)!),
            arrivalAt: toUtc(arrival, this.zones.get(to)!),
            departureDateLocal: dayPlus(this.d, F6_PAST_DAY),
            status: 'departed',
          },
        },
      );
      await this.db
        .collection('flight_bookings')
        .updateOne(
          { _id: oid(this.id('FB6')) },
          { $set: { status: 'completed' } },
        );
      return { departureLocal: departure, arrivalLocal: arrival };
    });

    const reviewers = ['U5', ...EXTRA_TRAVELLERS.map((t) => t.key)];
    const moves: Array<[string, number]> = [
      ['HB1', -4],
      ...reviewers.map((r, i): [string, number] => [
        `RV1:stay:${r}`,
        -60 + i * 4,
      ]),
    ];
    for (const [key, startDay] of moves) {
      await this.state.step(`${key}:past`, async () => {
        const id = oid(this.id(key));
        const checkIn = dayPlus(this.d, startDay);
        const checkOut = dayPlus(this.d, startDay + 1);
        await this.db
          .collection('hotel_bookings')
          .updateOne(
            { _id: id },
            { $set: { checkIn, checkOut, status: 'completed' } },
          );
        await this.db
          .collection('room_nights')
          .updateMany({ bookingId: id }, { $set: { date: checkIn } });
        return { checkIn, checkOut };
      });
    }
  }

  private async reviews(): Promise<void> {
    log('RV1: 11 reviews on H1 from completed stays (one by U5)');
    const reviewers = ['U5', ...EXTRA_TRAVELLERS.map((t) => t.key)];
    const texts = [
      'Great view of the Nile and very helpful staff.',
      'Clean rooms and a quiet night. Breakfast could be better.',
      'Perfect location for walking downtown.',
      'Comfortable bed, friendly reception.',
      'The pool was lovely after a long day.',
      'Good value for a five-star hotel.',
      'Room was smaller than expected but very clean.',
      'Excellent service at the restaurant.',
      'Check-in was quick and easy.',
      'Would stay again on my next trip to Cairo.',
      'Nice hotel, a bit noisy on the street side.',
    ];
    for (const [i, reviewer] of reviewers.entries()) {
      await this.state.step(`RV1:${reviewer}`, async () => {
        const body = await this.api.post<Id>(
          this.traveller(reviewer),
          `/hotel-bookings/${this.id(`RV1:stay:${reviewer}`)}/review`,
          { rating: 5 - (i % 3), text: texts[i] },
        );
        return { id: body.id };
      });
    }
  }

  /** FB7 and HB3: real holds with a real PaymentIntent, expired by the deployed backend's own job. */
  private async expiredHolds(): Promise<void> {
    log(
      'FB7 and HB3: holds that the backend expires (seats/rooms released, PaymentIntent cancelled)',
    );
    const pending = async (
      key: string,
      type: BookingType,
      make: () => Promise<string>,
    ): Promise<void> => {
      await this.state.step(`${key}:held`, async () => {
        const actor = this.traveller('U2');
        const id = await make();
        await this.api.post(actor, `/bookings/${type}/${id}/accept-policies`, {
          accepted: true,
        });
        const payment = await this.api.post<{ stripePaymentIntentId: string }>(
          actor,
          '/payments',
          { bookingType: type, bookingId: id },
        );
        return { id, paymentIntentId: payment.stripePaymentIntentId };
      });
    };
    await pending('FB7', 'flight', () =>
      this.holdFlight(this.traveller('U2'), 'F1'),
    );
    await pending('HB3', 'hotel', () =>
      this.holdHotel(
        this.traveller('U2'),
        'H1',
        'R2',
        dayPlus(this.d, 12),
        dayPlus(this.d, 13),
      ),
    );

    for (const [key, collection] of [
      ['FB7', 'flight_bookings'],
      ['HB3', 'hotel_bookings'],
    ] as const) {
      await this.state.step(key, async () => {
        const held = this.state.get<{ id: string; paymentIntentId: string }>(
          `${key}:held`,
        )!;
        const id = oid(held.id);
        const past = new Date(Date.now() - 11 * 60 * 1000);
        await this.db.collection(collection).updateOne(
          { _id: id },
          {
            $set: {
              holdExpiresAt: past,
              createdAt: new Date(Date.now() - 20 * 60 * 1000),
            },
          },
        );
        await this.db
          .collection('payments')
          .updateMany({ bookingId: id }, { $set: { holdExpiresAt: past } });
        await this.db
          .collection('room_nights')
          .updateMany(
            { bookingId: id, state: 'held' },
            { $set: { holdExpiresAt: past } },
          );
        await waitFor(
          `the backend to expire ${key} (its job runs every minute)`,
          180,
          async () => {
            const booking = await this.db
              .collection<{ status: string }>(collection)
              .findOne({ _id: id });
            return booking?.status === 'expired';
          },
        );
        return { ...held, status: 'expired' };
      });
    }
  }

  /** NOT1: a schedule change notifies U1 (FB1) and U2 (FB3). F4 moves 30 minutes, still on D+5. */
  private async scheduleChange(): Promise<void> {
    log('Schedule change of F4 (+30 min) for the U1 notification');
    await this.state.step('F4:schedule-change', async () => {
      const plan = FLIGHTS.find((f) => f.key === 'F4')!;
      const moved = { ...plan, time: '13:30' };
      const times = this.flightTimes(moved);
      await this.api.patch(
        this.moderator('M1'),
        `/flights/${this.id('F4')}`,
        times,
      );
      return times;
    });
  }

  // ------------------------------------------------------------------ itineraries

  private async itinerary(
    key: string,
    ownerKey: string,
    title: string,
    countries: string[],
    startDay: number,
    days: Array<{
      city: string;
      notes?: string;
      activity?: Record<string, unknown>;
    }>,
  ): Promise<void> {
    const owner = this.traveller(ownerKey);
    await this.state.step(key, async () => {
      const body = await this.api.post<Id>(owner, '/itineraries', {
        title,
        countries,
        startDate: dayPlus(this.d, startDay),
      });
      return { id: body.id };
    });
    const id = this.id(key);
    for (const [i, day] of days.entries()) {
      await this.state.step(`${key}:day${i + 1}`, async () => {
        const detail = await this.api.post<{ days: Array<{ id: string }> }>(
          owner,
          `/itineraries/${id}/days`,
          {
            cityId: this.city(day.city),
            ...(day.notes ? { notes: day.notes } : {}),
          },
        );
        return { id: detail.days[detail.days.length - 1].id };
      });
      if (day.activity) {
        await this.state.step(`${key}:day${i + 1}:activity`, async () => {
          const dayId = this.id(`${key}:day${i + 1}`);
          const detail = await this.api.post<{
            days: Array<{ id: string; activities: Array<{ id: string }> }>;
          }>(
            owner,
            `/itineraries/${id}/days/${dayId}/activities`,
            day.activity,
          );
          const activities = detail.days.find(
            (d) => d.id === dayId,
          )!.activities;
          return { id: activities[activities.length - 1].id };
        });
      }
    }
  }

  private async budget(
    key: string,
    ownerKey: string,
    itineraryKey: string,
    dayNumber: number,
    category: string,
    pounds: number,
    currency = 'EGP',
  ): Promise<void> {
    await this.state.step(key, async () => {
      await this.api.post(
        this.traveller(ownerKey),
        `/itineraries/${this.id(itineraryKey)}/days/${this.id(`${itineraryKey}:day${dayNumber}`)}/budgets`,
        { category, amount: EGP(pounds), currency },
      );
      return true;
    });
  }

  private async transport(
    key: string,
    ownerKey: string,
    itineraryKey: string,
    dayNumber: number,
    from: string,
    to: string,
    pounds: number,
  ): Promise<void> {
    await this.state.step(key, async () => {
      await this.api.post(
        this.traveller(ownerKey),
        `/itineraries/${this.id(itineraryKey)}/transport-costs`,
        {
          dayId: this.id(`${itineraryKey}:day${dayNumber}`),
          mode: this.substituted() ? 'Flight' : 'Train',
          fromCityId: this.city(from),
          toCityId: this.city(to),
          amount: EGP(pounds),
          currency: 'EGP',
        },
      );
      return true;
    });
  }

  private async makePublic(key: string, ownerKey: string): Promise<void> {
    await this.state.step(`${key}:public`, async () => {
      await this.api.patch(
        this.traveller(ownerKey),
        `/itineraries/${this.id(key)}`,
        {
          visibility: 'public',
        },
      );
      return true;
    });
  }

  private async itineraries(): Promise<void> {
    log('Itineraries I1-I7 and the clone I3c');
    const L = 'LUXOR';
    await this.itinerary(
      'I1',
      'U1',
      `Cairo and ${this.luxor.name} long weekend`,
      this.tripCountries(),
      5,
      [
        {
          city: 'cairo',
          notes: 'Arrive, check in near the Nile.',
          activity: { name: 'Egyptian Museum', time: '10:00' },
        },
        {
          city: 'cairo',
          notes: 'Old Cairo day.',
          activity: { name: 'Khan el-Khalili bazaar', time: '16:00' },
        },
        {
          city: L,
          notes: 'Morning flight, east bank temples.',
          activity: {
            name: this.luxorActivity('Karnak Temple', 'old town walk'),
            time: '09:00',
          },
        },
        {
          city: L,
          notes: 'West bank.',
          activity: {
            name: this.luxorActivity('Valley of the Kings', 'desert trip'),
            time: '07:30',
          },
        },
      ],
    );

    await this.itinerary(
      'I2',
      'U1',
      'Classic Nile journey',
      this.tripCountries(),
      30,
      [
        {
          city: 'cairo',
          notes: 'Pyramids day.',
          activity: {
            name: 'Giza Pyramids',
            time: '08:00',
            cost: EGP(540),
            currency: 'EGP',
          },
        },
        {
          city: 'cairo',
          activity: {
            name: 'Nile dinner cruise',
            time: '19:30',
            cost: EGP(900),
            currency: 'EGP',
          },
        },
        {
          city: L,
          activity: {
            name: this.luxorActivity('Luxor Temple at night', 'evening show'),
            time: '18:00',
            cost: EGP(400),
            currency: 'EGP',
          },
        },
        {
          city: L,
          activity: {
            name: this.luxorActivity('Hot-air balloon', 'waterfront cruise'),
            time: '05:30',
            cost: EGP(3500),
            currency: 'EGP',
          },
        },
        { city: 'cairo', activity: { name: 'Coptic Cairo', time: '10:00' } },
      ],
    );
    await this.state.step('I2:images', async () => {
      await this.api.upload(
        this.traveller('U1'),
        `/activities/${this.id('I2:day1:activity')}/images`,
        'images',
        [asset('activity-1.jpg'), asset('activity-2.jpg')],
      );
      return true;
    });
    await this.budget('I2:food', 'U1', 'I2', 1, 'food', 800);
    await this.budget('I2:hotel', 'U1', 'I2', 1, 'accommodation', 4000);
    await this.budget('I2:local', 'U1', 'I2', 2, 'local_transport', 250);
    await this.transport('I2:train', 'U1', 'I2', 3, 'cairo', L, 1200);
    await this.makePublic('I2', 'U1');

    const sixty = Array.from({ length: 60 }, (_, i) => ({
      city: Math.floor(i / 7) % 2 === 0 ? 'cairo' : L,
      ...(i === 0
        ? { activity: { name: 'Start of the long trip', time: '09:00' } }
        : {}),
    }));
    await this.itinerary(
      'I3',
      'U1',
      this.substituted()
        ? `Sixty days in Cairo and ${this.luxor.name}`
        : 'Sixty days across Egypt',
      this.tripCountries(),
      40,
      sixty,
    );
    await this.makePublic('I3', 'U1');
    await this.state.step('I3c', async () => {
      const body = await this.api.post<Id>(
        this.traveller('U2'),
        `/itineraries/${this.id('I3')}/clone`,
      );
      return { id: body.id };
    });

    // I4: exactly 4,500 EGP and nothing else.
    await this.itinerary(
      'I4',
      'U1',
      'Budget check trip',
      this.tripCountries(),
      15,
      [
        {
          city: 'cairo',
          activity: {
            name: 'Egyptian Museum ticket',
            time: '10:00',
            cost: EGP(700),
            currency: 'EGP',
          },
        },
        { city: L },
      ],
    );
    await this.budget('I4:food', 'U1', 'I4', 1, 'food', 500);
    await this.budget('I4:hotel', 'U1', 'I4', 1, 'accommodation', 2000);
    await this.budget('I4:local', 'U1', 'I4', 1, 'local_transport', 300);
    await this.transport('I4:train', 'U1', 'I4', 2, 'cairo', L, 1000);

    // I5: 1,000 EGP food plus one activity of 50 USD.
    await this.itinerary('I5', 'U1', 'Mixed currency trip', ['EG'], 18, [
      {
        city: 'cairo',
        activity: {
          name: 'Private Nile felucca',
          time: '17:00',
          cost: 5000,
          currency: 'USD',
        },
      },
    ]);
    await this.budget('I5:food', 'U1', 'I5', 1, 'food', 1000);

    await this.itinerary('I6', 'U5', 'Weekend in Cairo', ['EG'], 3, [
      { city: 'cairo', activity: { name: 'Al-Azhar Park', time: '17:00' } },
      { city: 'cairo' },
    ]);
    await this.makePublic('I6', 'U5');

    await this.itinerary('I7', 'U2', 'Dubai stopover', ['AE'], 8, [
      {
        city: 'dubai',
        activity: { name: 'Dubai Mall and fountains', time: '19:00' },
      },
    ]);
    await this.makePublic('I7', 'U2');
  }

  // ------------------------------------------------------------------ blog

  private async post(
    key: string,
    authorKey: string,
    title: string,
    body: string,
    tags: string[],
    status: 'draft' | 'published' = 'published',
  ): Promise<void> {
    await this.state.step(key, async () => {
      const created = await this.api.post<Id>(
        this.traveller(authorKey),
        '/posts',
        {
          title,
          body,
          status,
          tags,
        },
      );
      return { id: created.id };
    });
  }

  private async comment(
    key: string,
    authorKey: string,
    postKey: string,
    body: string,
  ): Promise<void> {
    await this.state.step(key, async () => {
      const created = await this.api.post<Id>(
        this.traveller(authorKey),
        `/posts/${this.id(postKey)}/comments`,
        { body },
      );
      return { id: created.id };
    });
  }

  private async like(
    key: string,
    userKey: string,
    postKey: string,
  ): Promise<void> {
    await this.state.step(key, async () => {
      await this.api.post(
        this.traveller(userKey),
        `/posts/${this.id(postKey)}/like`,
      );
      return true;
    });
  }

  private async blog(): Promise<void> {
    log('Blog posts P1-P15, images, comments and likes');
    await this.post(
      'P1',
      'U1',
      'Packing list for Egypt (draft)',
      'What I am taking for two weeks in Egypt: light clothes, a scarf for mosques, sunscreen and comfortable shoes.',
      ['egypt', 'packing'],
      'draft',
    );
    await this.state.step('P1:image', async () => {
      await this.api.upload(
        this.traveller('U1'),
        `/posts/${this.id('P1')}/images`,
        'images',
        [asset('post-1.jpg')],
      );
      return true;
    });
    await this.post(
      'P2',
      'U1',
      'Three days on the Nile',
      'Our cruise from Cairo south along the Nile: temples at sunrise, feluccas at sunset and the best koshari of the trip.',
      ['egypt', 'nile'],
    );
    await this.state.step('P2:images', async () => {
      await this.api.upload(
        this.traveller('U1'),
        `/posts/${this.id('P2')}/images`,
        'images',
        [asset('post-1.jpg'), asset('post-2.jpg')],
      );
      return true;
    });
    await this.post(
      'P3',
      'U2',
      'A short stopover in Dubai',
      'Twelve hours in Dubai between flights: the metro, the old souks and the fountain show.',
      ['dubai', 'stopover'],
    );
    await this.post(
      'P15',
      'U5',
      'First time in Cairo',
      'My first weekend in Cairo: Al-Azhar Park at sunset and a walk through Islamic Cairo.',
      ['cairo'],
    );

    await this.comment(
      'C1',
      'U2',
      'P2',
      'Great photos, which cruise company did you use?',
    );
    await this.like('L1', 'U2', 'P2');
    await this.comment(
      'P2:comment:U5',
      'U5',
      'P2',
      'This makes me want to go back to Egypt.',
    );
    await this.comment('C2', 'T01', 'P2', 'Spam: cheap watches at this link.');
    await this.comment('C3', 'T03', 'P2', 'Visit my page for followers!!!');

    // P4-P14: 11 posts with "Luxor" by different users; scores (likes + comments) all different
    // except P13 = P14, which get different dates.
    const authors = [...EXTRA_TRAVELLERS.map((t) => t.key), 'U6'];
    const scores = [12, 11, 10, 9, 8, 7, 6, 5, 4, 3, 3];
    const pool = [
      'U1',
      'U2',
      'U5',
      'U6',
      'U7',
      ...EXTRA_TRAVELLERS.map((t) => t.key),
    ];
    for (let i = 0; i < 11; i += 1) {
      const key = `P${i + 4}`;
      const author = authors[i];
      await this.post(
        key,
        author,
        `Luxor notes ${i + 1}: ${['temples', 'balloon ride', 'west bank', 'food', 'felucca', 'markets', 'museum', 'hotels', 'sunset', 'night walk', 'day trip'][i]}`,
        `Notes from Luxor: tips on ${['Karnak at opening time', 'booking the balloon', 'the Valley of the Kings', 'where to eat', 'a felucca at sunset', 'the souk', 'the Luxor Museum', 'where to stay', 'the best sunset spot', 'Luxor Temple at night', 'a day trip to Dendera'][i]}.`,
        ['luxor', 'egypt'],
      );
      const commenter = pool.find((p) => p !== author)!;
      await this.comment(
        `${key}:comment`,
        commenter,
        key,
        'Thanks, very useful for my trip.',
      );
      const likers = pool.filter((p) => p !== author).slice(0, scores[i] - 1);
      for (const liker of likers)
        await this.like(`${key}:like:${liker}`, liker, key);
    }
    await this.state.step('P13-P14:dates', async () => {
      const day = 24 * 60 * 60 * 1000;
      for (const [key, daysAgo] of [
        ['P13', 3],
        ['P14', 1],
      ] as const) {
        const at = new Date(Date.now() - daysAgo * day);
        await this.db
          .collection('posts')
          .updateOne(
            { _id: oid(this.id(key)) },
            { $set: { publishedAt: at, createdAt: at } },
          );
      }
      return true;
    });
  }

  // ------------------------------------------------------------------ reports, admin, FX

  private async reports(): Promise<void> {
    log('Reports REP1-REP4 (open)');
    const report = async (
      key: string,
      reporter: string,
      targetType: string,
      targetId: string,
    ): Promise<void> => {
      await this.state.step(key, async () => {
        const body = await this.api.post<Id>(
          this.traveller(reporter),
          '/reports',
          {
            targetType,
            targetId,
            reason: 'Inappropriate or spam content',
          },
        );
        return { id: body.id };
      });
    };
    await report('REP1', 'U2', 'post', this.id('P5'));
    await report('REP2', 'T02', 'comment', this.id('C2'));
    await report('REP3', 'U7', 'review', this.id('RV1:T05'));
    await report('REP4', 'U1', 'itinerary', this.id('I7'));
  }

  private async adminActions(): Promise<void> {
    log('Admin: suspend U3 (also part of the audit history LOG1)');
    await this.state.step('U3:suspended', async () => {
      await this.api.patch(
        this.admin(),
        `/admin/accounts/${this.id('user:U3')}/suspend`,
      );
      return true;
    });
  }

  private async exchangeRates(): Promise<void> {
    log("FX1: opening I5 makes the backend fetch and cache today's rates");
    await this.state.step('FX1', async () => {
      const detail = await this.api.get<{ conversion?: unknown }>(
        this.traveller('U1'),
        `/itineraries/${this.id('I5')}`,
      );
      return { conversion: detail.conversion ?? null };
    });
  }

  // ------------------------------------------------------------------ re-apply

  /** Rows that expire: U4 lock (15 min), S1 inactive session (30 min), HOLD-F5 (10 min), lost images. */
  async reapply(): Promise<Record<string, unknown>> {
    const out: Record<string, unknown> = {};

    log('U4: 5 wrong passwords in a row (locked for 15 minutes)');
    const u4: Actor = { ...this.traveller('U4'), password: 'WrongPassword1' };
    const statuses: number[] = [];
    for (let i = 0; i < 5; i += 1) {
      const response = await this.api.login(u4, [401, 429]);
      statuses.push(response.status);
    }
    out.U4 = `login answers ${statuses.join(', ')} (the last must be 429)`;

    log('S1: a U2 session whose last activity was 31 minutes ago');
    const u2: Actor = { ...this.traveller('U2'), cookie: undefined };
    await this.api.login(u2);
    const userId = oid(this.id('user:U2'));
    const latest = await this.db
      .collection('sessions')
      .find({ userId })
      .sort({ _id: -1 })
      .limit(1)
      .next();
    if (!latest) throw new Error('No session was stored for U2');
    await this.db.collection('sessions').updateOne(
      { _id: latest._id },
      {
        $set: {
          lastActivityAt: new Date(Date.now() - 31 * 60 * 1000),
          expiresAt: new Date(Date.now() - 60 * 1000),
        },
      },
    );
    out.S1 = {
      sessionId: latest._id.toString(),
      cookie: u2.cookie,
      how: 'Paste these cookies for the frontend site in the browser (DevTools > Application > Cookies), then open My trips: the API answers 401 and the app sends you to the login page.',
    };

    log('HOLD-F5: a Pending Payment hold on F5 (10 minutes)');
    const holdId = await this.holdFlight(this.traveller('U7'), 'F5');
    out['HOLD-F5'] = { bookingId: holdId, by: 'U7', expiresInMinutes: 10 };

    out.images = await this.restoreImages();
    return out;
  }

  /** Render's free disk is wiped on a restart: upload again any seeded image that is gone. */
  private async restoreImages(): Promise<string[]> {
    log('Checking the seeded images on the deployed API');
    const fixed: string[] = [];
    const origin = this.config.apiUrl;
    const missing = async (filename: string): Promise<boolean> => {
      const response = await fetch(
        `${origin}/uploads/${encodeURIComponent(filename)}`,
        {
          method: 'GET',
        },
      );
      await response.arrayBuffer();
      return response.status === 404;
    };

    for (const airline of AIRLINES) {
      const id = this.state.get<Id>(airline.key)?.id;
      if (!id) continue;
      const doc = await this.db
        .collection<{ logo: string }>('airlines')
        .findOne({ _id: oid(id) });
      if (doc && (await missing(doc.logo))) {
        await this.api.upload(
          this.moderator(airline.moderatorKey),
          `/airlines/${id}`,
          'logo',
          [asset(airline.logo)],
          {},
          'PATCH',
        );
        fixed.push(`${airline.key} logo`);
      }
    }

    const h1 = this.state.get<Id>('H1')?.id;
    if (h1) {
      const doc = await this.db
        .collection<{ photos: string[] }>('hotels')
        .findOne({ _id: oid(h1) });
      const gone: string[] = [];
      for (const photo of doc?.photos ?? [])
        if (await missing(photo)) gone.push(photo);
      if (gone.length) {
        const mod = this.moderator('M3');
        for (const photo of gone) {
          await this.api.delete(
            mod,
            `/hotels/${h1}/photos/${encodeURIComponent(photo)}`,
          );
        }
        await this.api.upload(
          mod,
          `/hotels/${h1}/photos`,
          'images',
          HOTELS[0].photos.slice(0, gone.length).map(asset),
        );
        fixed.push(`H1 photos (${gone.length})`);
      }
    }

    for (const [key, owner, files] of [
      ['P1', 'U1', ['post-1.jpg']],
      ['P2', 'U1', ['post-1.jpg', 'post-2.jpg']],
    ] as const) {
      const id = this.state.get<Id>(key)?.id;
      if (!id) continue;
      const doc = await this.db
        .collection<{ images: string[] }>('posts')
        .findOne({ _id: oid(id) });
      const gone: string[] = [];
      for (const image of doc?.images ?? [])
        if (await missing(image)) gone.push(image);
      if (gone.length) {
        const actor = this.traveller(owner);
        for (const image of gone) {
          await this.api.delete(
            actor,
            `/posts/${id}/images/${encodeURIComponent(image)}`,
          );
        }
        await this.api.upload(
          actor,
          `/posts/${id}/images`,
          'images',
          files.slice(0, gone.length).map(asset),
        );
        fixed.push(`${key} images (${gone.length})`);
      }
    }

    const activityId = this.state.get<Id>('I2:day1:activity')?.id;
    const itineraryId = this.state.get<Id>('I2')?.id;
    if (activityId && itineraryId) {
      const doc = await this.db
        .collection<{
          days: Array<{
            activities: Array<{ _id: unknown; images: string[] }>;
          }>;
        }>('itineraries')
        .findOne({ _id: oid(itineraryId) });
      const activity = doc?.days
        .flatMap((day) => day.activities)
        .find((a) => String(a._id) === activityId);
      const gone: string[] = [];
      for (const image of activity?.images ?? [])
        if (await missing(image)) gone.push(image);
      if (gone.length) {
        const actor = this.traveller('U1');
        for (const image of gone) {
          await this.api.delete(
            actor,
            `/activities/${activityId}/images/${encodeURIComponent(image)}`,
          );
        }
        await this.api.upload(
          actor,
          `/activities/${activityId}/images`,
          'images',
          ['activity-1.jpg', 'activity-2.jpg'].slice(0, gone.length).map(asset),
        );
        fixed.push(`I2 activity images (${gone.length})`);
      }
    }
    log(
      fixed.length
        ? `  re-uploaded: ${fixed.join(', ')}`
        : '  every seeded image is still there',
    );
    return fixed;
  }

  /** For the output file: the D-relative facts the TA asks about. */
  summaryFacts(): Record<string, unknown> {
    return {
      D: this.d,
      EMPTY: `${EMPTY_SEARCH.from} -> ${EMPTY_SEARCH.to} on ${dayPlus(this.d, EMPTY_SEARCH.day)} (no flight)`,
      F7: this.state.get('F7'),
      luxor: `${this.config.luxorAirport} / ${this.config.luxorCity}`,
    };
  }
}
