import { getModelToken } from '@nestjs/mongoose';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { Test } from '@nestjs/testing';
import { DateTime } from 'luxon';
import { Types, type Model } from 'mongoose';
import { randomUUID } from 'node:crypto';
import request from 'supertest';
import './support/auth-env';
import { AppModule } from './../src/app.module';
import { configureApp, setupSwagger } from './../src/app.setup';
import { ProviderType } from './../src/common/enums/provider-type.enum';
import { Role } from './../src/common/enums/role.enum';
import { HotelBookingStatus } from './../src/hotel-bookings/enums/hotel-booking-status.enum';
import { ReviewModeration } from './../src/hotel-bookings/enums/review-moderation.enum';
import { HotelBooking } from './../src/hotel-bookings/models/hotel-booking.schema';
import { Review } from './../src/hotel-bookings/models/review.schema';
import { Hotel } from './../src/hotels/models/hotel.schema';
import { Report } from './../src/reports/models/report.schema';
import { User } from './../src/users/models/user.schema';
import { deleteAuditLogsOf } from './support/delete-audit-logs';
import { deleteSessionsOf } from './support/delete-sessions';
import { sessionCookieFor } from './support/session-cookie';

const RUN = `gen10r-${randomUUID().slice(0, 8)}`;
const REPORTS = '/api/admin/reports';

const day = (offset: number) =>
  DateTime.utc().plus({ days: offset }).toISODate();

type ReportRow = {
  id: string;
  status: string;
  targetType: string;
  targetId: string;
};

/**
 * GEN-09 and GEN-10 for hotel reviews, end to end, on the "-test" database.
 * The suite creates its own hotels, users, reservations and reviews and
 * deletes every record by id. The first block is one flow: its tests run in
 * order and each one continues from the state the one before it left.
 */
describe('Reporting and moderating hotel reviews (e2e, GEN-09, GEN-10)', () => {
  let app: NestExpressApplication;
  let users: Model<User>;
  let hotels: Model<Hotel>;
  let bookings: Model<HotelBooking>;
  let reviews: Model<Review>;
  let reports: Model<Report>;
  const userIds: string[] = [];
  const hotelIds: string[] = [];
  const bookingIds: string[] = [];
  const reviewIds: string[] = [];
  const cookies = new Map<string, string>();
  const ids = new Map<string, string>();
  const id = (label: string): string => ids.get(label) ?? '';

  const call = (
    who: string | undefined,
    method: 'get' | 'post' | 'patch' | 'delete',
    url: string,
  ) => {
    const req = request(app.getHttpServer())[method](url);
    return who ? req.set('Cookie', cookies.get(who) ?? '') : req;
  };

  const report = (who: string, reviewLabel: string) =>
    call(who, 'post', '/api/reports').send({
      targetType: 'review',
      targetId: id(reviewLabel),
      reason: 'Insulting text',
    });
  const resolve = (reportLabel: string, action: string) =>
    call('admin', 'patch', `${REPORTS}/${id(reportLabel)}`).send({ action });
  const contentUrl = (reviewLabel: string) =>
    `/api/admin/content/review/${id(reviewLabel)}`;
  const moderate = (reviewLabel: string, moderation: string) =>
    call('admin', 'patch', contentUrl(reviewLabel)).send({ moderation });
  const storedReport = (label: string) =>
    reports.findById(id(label)).lean().orFail().exec();
  const storedReview = (label: string) =>
    reviews.findById(id(label)).lean().exec();

  /** The ids in the public list (HTL-24) and the rating on the hotel page. */
  const publicView = async () => {
    const list = await call(
      undefined,
      'get',
      `/api/hotels/${id('hotel')}/reviews`,
    );
    const page = await call(undefined, 'get', `/api/hotels/${id('hotel')}`);
    expect(list.status).toBe(200);
    expect(page.status).toBe(200);
    return {
      ids: (list.body.items as { id: string }[]).map((item) => item.id).sort(),
      total: list.body.meta.total as number,
      ratingCount: page.body.ratingCount as number,
      averageRating: page.body.averageRating as number,
    };
  };

  /** Every report of a review the admin sees with this status, page by page. */
  const listReviewReports = async (status: string) => {
    const rows: ReportRow[] = [];
    let items: ReportRow[];
    let page = 1;
    do {
      const response = await call(
        'admin',
        'get',
        `${REPORTS}?targetType=review&status=${status}&page=${page}&limit=50`,
      );
      expect(response.status).toBe(200);
      items = response.body.items as ReportRow[];
      rows.push(...items);
      page += 1;
    } while (items.length === 50);
    return rows;
  };

  const createHotel = async (label: string) => {
    const hotel = await hotels.create({
      name: `GEN-10 ${label} ${RUN}`,
      addressLine: '10 Nile Street',
      cityId: `${RUN}-city`,
      countryCode: 'QZ',
      description: 'A hotel created by the GEN-10 review e2e test.',
      photos: [],
      starClass: 4,
      amenities: [],
    });
    hotelIds.push(hotel._id.toString());
    ids.set(label, hotel._id.toString());
  };

  const createActor = async (label: string, role: Role) => {
    const created = await users.create({
      name: `${RUN} ${label}`,
      email: `${RUN}-${label.toLowerCase()}@example.com`,
      passwordHash: 'not-a-real-hash',
      role,
      consentAcceptedAt: new Date(),
      ...(role === Role.HotelModerator && {
        assignment: {
          providerType: ProviderType.Hotel,
          providerId: new Types.ObjectId(id('hotel')),
        },
      }),
    });
    const userId = created._id.toString();
    userIds.push(userId);
    ids.set(label, userId);
    cookies.set(label, await sessionCookieFor(app, userId));
  };

  /** A completed stay at the main hotel, so its review goes through the API. */
  const createStay = async (label: string, owner: string) => {
    const booking = await bookings.create({
      reference: `HB-M${RUN.slice(-6).toUpperCase()}${bookingIds.length + 1}`,
      userId: new Types.ObjectId(id(owner)),
      hotelId: new Types.ObjectId(id('hotel')),
      checkIn: day(-10),
      checkOut: day(-8),
      nights: 2,
      status: HotelBookingStatus.Completed,
      currency: 'EGP',
      total: 25000,
      rooms: [
        {
          roomId: new Types.ObjectId(),
          roomLabel: '401 (Double)',
          pricePerNight: 12500,
          adults: 2,
          childAges: [],
        },
      ],
      cancellationTiers: [],
    });
    bookingIds.push(booking._id.toString());
    ids.set(label, booking._id.toString());
  };

  const reviewStay = async (
    label: string,
    stay: string,
    who: string,
    body: { rating: number; text?: string },
  ) => {
    const response = await call(
      who,
      'post',
      `/api/hotel-bookings/${id(stay)}/review`,
    ).send(body);
    expect(response.status).toBe(201);
    reviewIds.push(response.body.id as string);
    ids.set(label, response.body.id as string);
  };

  /** A review of the author stored with the model, at the given hotel. */
  const insertReview = async (label: string, hotel: string) => {
    const created = await reviews.create({
      hotelId: new Types.ObjectId(id(hotel)),
      userId: new Types.ObjectId(id('author')),
      bookingId: new Types.ObjectId(),
      rating: 3,
      text: `Review ${label}`,
    });
    reviewIds.push(created._id.toString());
    ids.set(label, created._id.toString());
  };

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
    bookings = app.get<Model<HotelBooking>>(getModelToken(HotelBooking.name));
    reviews = app.get<Model<Review>>(getModelToken(Review.name));
    reports = app.get<Model<Report>>(getModelToken(Report.name));
    // The unique (reporter, target) index must exist before the duplicate test.
    await reports.init();

    await createHotel('hotel');
    await createHotel('otherHotel');
    await createHotel('closedHotel');
    await hotels
      .findByIdAndUpdate(id('closedHotel'), { $set: { active: false } })
      .exec();

    await createActor('admin', Role.Admin);
    await createActor('author', Role.User);
    await createActor('otherAuthor', Role.User);
    await createActor('reporter', Role.User);
    await createActor('reporter2', Role.User);
    await createActor('moderator', Role.HotelModerator);

    await createStay('stay', 'author');
    await createStay('otherStay', 'otherAuthor');
    await reviewStay('review', 'stay', 'author', {
      rating: 1,
      text: 'An insulting review.',
    });
    await reviewStay('otherReview', 'otherStay', 'otherAuthor', { rating: 5 });
    await insertReview('dismissed', 'otherHotel');
    await insertReview('reportDeleted', 'otherHotel');
    await insertReview('gone', 'otherHotel');
    await insertReview('closed', 'closedHotel');
  });

  afterAll(async () => {
    if (!app) return;
    for (const userId of userIds) {
      for (const { _id } of await reports
        .find({ reporterId: new Types.ObjectId(userId) })
        .select('_id')
        .lean()
        .exec()) {
        await reports.findByIdAndDelete(_id).exec();
      }
    }
    for (const reviewId of reviewIds) {
      await reviews.findByIdAndDelete(reviewId).exec();
    }
    for (const bookingId of bookingIds) {
      await bookings.findByIdAndDelete(bookingId).exec();
    }
    for (const hotelId of hotelIds) {
      await hotels.findByIdAndDelete(hotelId).exec();
    }
    // The audit records (GEN-07) the admin's actions wrote, by admin id.
    await deleteAuditLogsOf(app, userIds);
    for (const userId of userIds) {
      await deleteSessionsOf(app, userId);
      await users.findByIdAndDelete(userId).exec();
    }
    await app.close();
  });

  describe('report, hide, show and delete one review', () => {
    it('lets two users report the review (201), each of them once (409)', async () => {
      const first = await report('reporter', 'review');
      const second = await report('reporter2', 'review');

      expect(first.status).toBe(201);
      expect(first.body).toEqual({
        id: expect.any(String),
        targetType: 'review',
        targetId: id('review'),
        reason: 'Insulting text',
        status: 'open',
        createdAt: expect.stringMatching(/Z$/),
      });
      expect(second.status).toBe(201);
      ids.set('report', first.body.id as string);
      ids.set('report2', second.body.id as string);

      const again = await report('reporter', 'review');
      expect(again.status).toBe(409);
      expect(again.body.message).toBe('You have already reported this item');
    });

    it('refuses the author (400), a moderator (403) and a guest (401)', async () => {
      const own = await report('author', 'review');
      expect(own.status).toBe(400);
      expect(own.body.message).toBe('You cannot report your own content');

      expect((await report('moderator', 'review')).status).toBe(403);
      const guest = await call(undefined, 'post', '/api/reports').send({
        targetType: 'review',
        targetId: id('review'),
        reason: 'Insulting text',
      });
      expect(guest.status).toBe(401);
    });

    it('lists both reports to the admin, filtered by targetType=review', async () => {
      const rows = await listReviewReports('open');

      expect(rows.every((row) => row.targetType === 'review')).toBe(true);
      const mine = rows.filter((row) => row.targetId === id('review'));
      expect(mine.map((row) => row.id)).toEqual([id('report'), id('report2')]);
    });

    it('shows the admin the review before any decision', async () => {
      const response = await call('admin', 'get', contentUrl('review'));

      expect(response.status).toBe(200);
      expect(response.body).toEqual({
        type: 'review',
        id: id('review'),
        moderation: 'visible',
        review: {
          id: id('review'),
          hotelId: id('hotel'),
          bookingId: id('stay'),
          authorId: id('author'),
          rating: 1,
          text: 'An insulting review.',
          reply: null,
          moderation: 'visible',
          createdAt: expect.stringMatching(/Z$/),
          updatedAt: expect.stringMatching(/Z$/),
        },
      });
      expect(await publicView()).toEqual({
        ids: [id('review'), id('otherReview')].sort(),
        total: 2,
        ratingCount: 2,
        averageRating: 3,
      });
    });

    it('hides the review through the report: it leaves the public list and the rating, and the other report is resolved too', async () => {
      const before = await storedReview('review');

      const response = await resolve('report', 'hide');

      expect(response.status).toBe(200);
      expect(response.body).toMatchObject({
        status: 'hidden',
        targetType: 'review',
        resolvedBy: id('admin'),
      });
      expect((await storedReport('report2')).status).toBe('hidden');
      expect(await publicView()).toEqual({
        ids: [id('otherReview')],
        total: 1,
        ratingCount: 1,
        averageRating: 5,
      });
      const after = await storedReview('review');
      expect(after?.moderation).toBe(ReviewModeration.Hidden);
      expect(after?.updatedAt).toEqual(before?.updatedAt);
    });

    it('still shows the hidden review to its author, without the moderation flag, and to the admin', async () => {
      const mine = await call(
        'author',
        'get',
        `/api/hotel-bookings/${id('stay')}`,
      );
      expect(mine.status).toBe(200);
      expect(mine.body.review).toMatchObject({ id: id('review'), rating: 1 });
      expect(mine.body.review).not.toHaveProperty('moderation');

      const admin = await call('admin', 'get', contentUrl('review'));
      expect(admin.status).toBe(200);
      expect(admin.body.moderation).toBe('hidden');
    });

    it('answers the 404 of a missing review to another reporter and to the hotel moderator', async () => {
      const reported = await report('otherAuthor', 'review');
      expect(reported.status).toBe(404);
      expect(reported.body.message).toBe('Review not found');

      const reply = await call(
        'moderator',
        'post',
        `/api/reviews/${id('review')}/reply`,
      ).send({ text: 'Thank you.' });
      expect(reply.status).toBe(404);
      expect(reply.body.message).toBe('Review not found');
    });

    it('keeps the review hidden and out of the rating when its author edits it', async () => {
      const edited = await call(
        'author',
        'patch',
        `/api/reviews/${id('review')}`,
      ).send({ rating: 2, text: 'A calmer review.' });

      expect(edited.status).toBe(200);
      expect(edited.body).not.toHaveProperty('moderation');
      expect((await storedReview('review'))?.moderation).toBe(
        ReviewModeration.Hidden,
      );
      expect(await publicView()).toMatchObject({
        ids: [id('otherReview')],
        ratingCount: 1,
        averageRating: 5,
      });
    });

    it('answers 409 to a second hide, then shows the review again with its rating', async () => {
      const again = await moderate('review', 'hidden');
      expect(again.status).toBe(409);
      expect(again.body.message).toBe('The review is already hidden');

      const shown = await moderate('review', 'visible');

      expect(shown.status).toBe(200);
      expect(shown.body).toEqual({
        type: 'review',
        id: id('review'),
        moderation: 'visible',
      });
      expect(await publicView()).toEqual({
        ids: [id('review'), id('otherReview')].sort(),
        total: 2,
        ratingCount: 2,
        averageRating: 3.5,
      });
      // Showing a review does not reopen its reports.
      expect((await storedReport('report')).status).toBe('hidden');
    });

    it("deletes the review with the hotel's reply, resolves its open report and recomputes the rating", async () => {
      const reply = await call(
        'moderator',
        'post',
        `/api/reviews/${id('review')}/reply`,
      ).send({ text: 'Thank you.' });
      expect(reply.status).toBe(201);
      const reported = await report('otherAuthor', 'review');
      expect(reported.status).toBe(201);
      ids.set('report3', reported.body.id as string);

      const deleted = await call('admin', 'delete', contentUrl('review'));

      expect(deleted.status).toBe(204);
      // The reply is a field of the review, so nothing of it is left.
      expect(await storedReview('review')).toBeNull();
      expect((await storedReport('report3')).status).toBe('deleted');
      expect(await publicView()).toEqual({
        ids: [id('otherReview')],
        total: 1,
        ratingCount: 1,
        averageRating: 5,
      });
      const mine = await call(
        'author',
        'get',
        `/api/hotel-bookings/${id('stay')}`,
      );
      expect(mine.body.review).toBeNull();
    });

    it('answers 404 to view, hide and delete once the review is gone', async () => {
      for (const response of [
        await call('admin', 'get', contentUrl('review')),
        await moderate('review', 'hidden'),
        await call('admin', 'delete', contentUrl('review')),
      ]) {
        expect(response.status).toBe(404);
        expect(response.body.message).toBe('Review not found');
      }
    });

    it('wrote the hide, the show and the delete to the audit log (GEN-07)', async () => {
      const response = await call(
        'admin',
        'get',
        `/api/admin/audit-logs?adminId=${id('admin')}&limit=50`,
      );

      expect(response.status).toBe(200);
      const actions = (
        response.body.items as {
          action: string;
          targetType: string;
          targetId: string;
        }[]
      )
        .filter((item) => item.targetId === id('review'))
        .map((item) => [item.action, item.targetType]);
      // Newest first. The refused second hide wrote nothing.
      expect(actions).toEqual([
        ['delete_content', 'review'],
        ['show_content', 'review'],
        ['hide_content', 'review'],
      ]);
    });
  });

  describe('other decisions on a report', () => {
    const reported = async (reviewLabel: string) => {
      const response = await report('reporter', reviewLabel);
      expect(response.status).toBe(201);
      const label = `report of ${reviewLabel}`;
      ids.set(label, response.body.id as string);
      return label;
    };

    it('dismisses a report and leaves the review visible', async () => {
      const response = await resolve(await reported('dismissed'), 'dismiss');

      expect(response.status).toBe(200);
      expect(response.body.status).toBe('dismissed');
      expect((await storedReview('dismissed'))?.moderation).toBe(
        ReviewModeration.Visible,
      );
    });

    it('deletes the review of a report', async () => {
      const response = await resolve(await reported('reportDeleted'), 'delete');

      expect(response.status).toBe(200);
      expect(response.body.status).toBe('deleted');
      expect(await storedReview('reportDeleted')).toBeNull();
    });

    it('cannot hide a review its author already deleted (409), but closes the report with delete', async () => {
      const label = await reported('gone');
      const removed = await call(
        'author',
        'delete',
        `/api/reviews/${id('gone')}`,
      );
      expect(removed.status).toBe(204);

      const hidden = await resolve(label, 'hide');
      expect(hidden.status).toBe(409);
      expect(hidden.body.message).toContain(
        'The reported review no longer exists',
      );

      const closed = await resolve(label, 'delete');
      expect(closed.status).toBe(200);
      expect(closed.body.status).toBe('deleted');
    });

    it('answers 404 to a report of a review of a deactivated hotel or of a missing one', async () => {
      expect((await report('reporter', 'closed')).status).toBe(404);
      ids.set('missing', new Types.ObjectId().toString());
      expect((await report('reporter', 'missing')).status).toBe(404);
    });
  });

  it.each(['author', 'moderator'])(
    'answers 403 to a %s on the admin routes of a review',
    async (who) => {
      const url = contentUrl('otherReview');

      expect((await call(who, 'get', url)).status).toBe(403);
      expect(
        (await call(who, 'patch', url).send({ moderation: 'hidden' })).status,
      ).toBe(403);
      expect((await call(who, 'delete', url)).status).toBe(403);
    },
  );

  it('documents the review type in Swagger', async () => {
    const response = await call(undefined, 'get', '/api/docs-json');

    expect(response.status).toBe(200);
    const { paths, components } = response.body;
    const content = paths['/api/admin/content/{type}/{id}'];
    for (const method of ['get', 'patch', 'delete']) {
      expect(JSON.stringify(content[method].parameters)).toContain('"review"');
    }
    expect(
      components.schemas.CreateReportDto.properties.targetType.enum,
    ).toContain('review');
    expect(
      components.schemas.AdminContentResponseDto.properties,
    ).toHaveProperty('review');
    expect(
      Object.keys(components.schemas.AdminReviewResponseDto.properties),
    ).toEqual(
      expect.arrayContaining([
        'rating',
        'text',
        'authorId',
        'hotelId',
        'moderation',
        'createdAt',
      ]),
    );
    expect(components.schemas.ReviewResponseDto.properties).not.toHaveProperty(
      'moderation',
    );
  });
});
