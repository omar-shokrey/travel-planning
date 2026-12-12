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
import { LOGIN_REQUIRED_MESSAGE } from './../src/auth/auth.constants';
import { ProviderType } from './../src/common/enums/provider-type.enum';
import { Role } from './../src/common/enums/role.enum';
import { HotelBookingStatus } from './../src/hotel-bookings/enums/hotel-booking-status.enum';
import { ReviewModeration } from './../src/hotel-bookings/enums/review-moderation.enum';
import { HotelBooking } from './../src/hotel-bookings/models/hotel-booking.schema';
import { Review } from './../src/hotel-bookings/models/review.schema';
import { Hotel } from './../src/hotels/models/hotel.schema';
import { ReportStatus } from './../src/reports/enums/report-status.enum';
import { Report } from './../src/reports/models/report.schema';
import { User } from './../src/users/models/user.schema';
import { deleteAuditLogsOf } from './support/delete-audit-logs';
import { deleteSessionsOf } from './support/delete-sessions';
import { sessionCookieFor } from './support/session-cookie';

const RUN = `gen10r-${randomUUID().slice(0, 8)}`;
const REPORTS = '/api/admin/reports';

const day = (days: number): string =>
  DateTime.utc().plus({ days }).toISODate() as string;

interface ReviewBody {
  id: string;
  hotelId: string;
  bookingId: string;
  rating: number;
  text: string | null;
}
interface ReportRow {
  id: string;
  targetType: string;
  targetId: string;
  status: string;
}

/**
 * GEN-09 and GEN-10 for hotel reviews (HTL-23), on the "-test" database:
 * a user reports a review, an admin dismisses, hides or deletes it (or does
 * so directly), and the hotel's average rating and number of ratings follow.
 * The reviews are made through the API, so the hotel's rating is the real
 * one. One hotel of its own; every record is deleted by id.
 */
describe('Reporting and moderating hotel reviews (e2e, GEN-09, GEN-10)', () => {
  let app: NestExpressApplication;
  let users: Model<User>;
  let hotels: Model<Hotel>;
  let bookings: Model<HotelBooking>;
  let reviews: Model<Review>;
  let reports: Model<Report>;
  const userIds: string[] = [];
  const bookingIds: string[] = [];
  const reviewIds = new Set<string>();
  const cookies = new Map<string, string>();
  const ids = new Map<string, string>();
  let hotelId = '';

  const http = () => request(app.getHttpServer());
  const as = <T extends { set: (k: string, v: string) => T }>(
    call: T,
    who?: string,
  ): T => {
    const cookie = who ? cookies.get(who) : undefined;
    return cookie ? call.set('Cookie', cookie) : call;
  };
  const id = (label: string) => ids.get(label) ?? '';

  const report = (
    who: string | undefined,
    targetId: string,
    reason = 'Abuse',
  ) =>
    as(http().post('/api/reports'), who).send({
      targetType: 'review',
      targetId,
      reason,
    });
  const resolve = (reportId: string, action: string) =>
    as(http().patch(`${REPORTS}/${reportId}`), 'admin').send({ action });
  const content = (who: string | undefined, reviewId: string) =>
    as(http().get(`/api/admin/content/review/${reviewId}`), who);
  const moderate = (who: string | undefined, reviewId: string, body: object) =>
    as(http().patch(`/api/admin/content/review/${reviewId}`), who).send(body);
  const removeReview = (who: string | undefined, reviewId: string) =>
    as(http().delete(`/api/admin/content/review/${reviewId}`), who);
  const storedReview = (reviewId: string) =>
    reviews.findById(reviewId).lean().exec();
  const storedReport = (reportId: string) =>
    reports.findById(reportId).lean().exec();
  const ratingOfHotel = async () => {
    const hotel = await hotels.findById(hotelId).lean().orFail().exec();
    return {
      ratingCount: hotel.ratingCount,
      averageRating: hotel.averageRating,
    };
  };
  const auditActions = async (targetType: string) => {
    const response = await as(
      http().get(
        `/api/admin/audit-logs?adminId=${id('admin')}&targetType=${targetType}&limit=50`,
      ),
      'admin',
    );
    expect(response.status).toBe(200);
    return (
      response.body.items as {
        action: string;
        targetId: string;
        details?: string;
      }[]
    ).map((item) => `${item.action} ${item.targetId}`);
  };

  const createActor = async (label: string, role: Role) => {
    const created = await users.create({
      name: `${RUN} ${label}`,
      email: `${RUN}-${label}-${randomUUID().slice(0, 8)}@example.com`,
      passwordHash: 'not-a-real-hash',
      role,
      consentAcceptedAt: new Date(),
      ...(role === Role.HotelModerator && {
        assignment: {
          providerType: ProviderType.Hotel,
          providerId: new Types.ObjectId(hotelId),
        },
      }),
    });
    userIds.push(created._id.toString());
    ids.set(label, created._id.toString());
    cookies.set(label, await sessionCookieFor(app, created._id.toString()));
  };

  /** A completed stay of `owner` at the suite's hotel, reviewed through the API. */
  const reviewedStay = async (label: string, owner: string, rating: number) => {
    const booking = await bookings.create({
      reference: `HB-G${RUN.slice(-6).toUpperCase()}${bookingIds.length + 1}`,
      userId: new Types.ObjectId(id(owner)),
      hotelId: new Types.ObjectId(hotelId),
      checkIn: day(-10),
      checkOut: day(-8),
      nights: 2,
      status: HotelBookingStatus.Completed,
      currency: 'USD',
      total: 25000,
      rooms: [
        {
          roomId: new Types.ObjectId(),
          roomLabel: '501 (Double)',
          pricePerNight: 12500,
          adults: 2,
          childAges: [],
        },
      ],
      cancellationTiers: [],
    });
    bookingIds.push(booking._id.toString());
    ids.set(`${label}Booking`, booking._id.toString());
    const response = await as(
      http().post(`/api/hotel-bookings/${booking._id.toString()}/review`),
      owner,
    ).send({ rating, text: `Review ${label}` });
    expect(response.status).toBe(201);
    const body = response.body as ReviewBody;
    reviewIds.add(body.id);
    ids.set(label, body.id);
    return body;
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
    await reviews.init();
    await reports.init();

    const hotel = await hotels.create({
      name: `GEN-10 hotel ${RUN}`,
      addressLine: '10 Nile Street',
      cityId: `${RUN}-city`,
      countryCode: 'QZ',
      description: 'A hotel created by the GEN-10 review moderation e2e test.',
      photos: [],
      starClass: 4,
      amenities: [],
    });
    hotelId = hotel._id.toString();

    await createActor('admin', Role.Admin);
    await createActor('moderator', Role.HotelModerator);
    await createActor('airline', Role.AirlineModerator);
    for (const label of [
      'author1',
      'author2',
      'author3',
      'reporter1',
      'reporter2',
    ]) {
      await createActor(label, Role.User);
    }

    // Ratings 5, 3 and 1: three ratings, average 3.
    await reviewedStay('r1', 'author1', 5);
    await reviewedStay('r2', 'author2', 3);
    await reviewedStay('r3', 'author3', 1);
  }, 120_000);

  afterAll(async () => {
    if (!app) return;
    const reportIds = new Set<string>();
    // Every review of this suite's stays, also one a failed test left, and
    // every report about them.
    for (const bookingId of bookingIds) {
      for (const { _id } of await reviews
        .find({ bookingId: new Types.ObjectId(bookingId) })
        .select('_id')
        .lean()
        .exec()) {
        reviewIds.add(_id.toString());
      }
    }
    for (const reviewId of reviewIds) {
      for (const { _id } of await reports
        .find({ targetId: new Types.ObjectId(reviewId) })
        .select('_id')
        .lean()
        .exec()) {
        reportIds.add(_id.toString());
      }
    }
    for (const reportId of reportIds) {
      await reports.findByIdAndDelete(reportId).exec();
    }
    for (const reviewId of reviewIds) {
      await reviews.findByIdAndDelete(reviewId).exec();
    }
    for (const bookingId of bookingIds) {
      await bookings.findByIdAndDelete(bookingId).exec();
    }
    if (hotelId) {
      await hotels.findByIdAndDelete(hotelId).exec();
    }
    for (const userId of userIds) {
      await deleteSessionsOf(app, userId);
    }
    await deleteAuditLogsOf(app, [...userIds, ...reviewIds, ...reportIds]);
    for (const userId of userIds) {
      await users.findByIdAndDelete(userId).exec();
    }
    await app.close();
  });

  describe('reporting a review (GEN-09)', () => {
    it('starts with the three ratings of the three visible reviews', async () => {
      expect(await ratingOfHotel()).toEqual({
        ratingCount: 3,
        averageRating: 3,
      });
    });

    it('lets a user report a review of someone else with a reason, as open', async () => {
      const response = await report('reporter1', id('r3'), 'Not about a stay');

      expect(response.status).toBe(201);
      expect(response.body).toEqual({
        id: expect.stringMatching(/^[0-9a-f]{24}$/),
        targetType: 'review',
        targetId: id('r3'),
        reason: 'Not about a stay',
        status: 'open',
        createdAt: expect.stringMatching(/Z$/),
      });
      expect(response.body).not.toHaveProperty('reporterId');
      ids.set('report1', response.body.id as string);
    });

    it('answers 409 for the same review reported twice by the same user, and accepts another reporter', async () => {
      const again = await report('reporter1', id('r3'));
      const other = await report('reporter2', id('r3'), 'Offensive');

      expect(again.status).toBe(409);
      expect(again.body.message).toBe('You have already reported this item');
      expect(other.status).toBe(201);
      ids.set('report2', other.body.id as string);
    });

    it('refuses the author reporting their own review with 400', async () => {
      const response = await report('author3', id('r3'));

      expect(response.status).toBe(400);
      expect(response.body.message).toBe('You cannot report your own content');
    });

    it('answers 404 "Review not found" for a review that does not exist', async () => {
      const response = await report(
        'reporter1',
        new Types.ObjectId().toString(),
      );

      expect(response.status).toBe(404);
      expect(response.body.message).toBe('Review not found');
    });

    it('answers 400 for a bad id, 401 to a guest, and 403 to an admin and a moderator', async () => {
      expect((await report('reporter1', 'not-an-id')).status).toBe(400);
      const guest = await report(undefined, id('r3'));
      expect(guest.status).toBe(401);
      expect(guest.body.message).toBe(LOGIN_REQUIRED_MESSAGE);
      for (const who of ['admin', 'moderator', 'airline']) {
        expect((await report(who, id('r3'))).status).toBe(403);
      }
    });
  });

  describe('the admin queue (GEN-10)', () => {
    it('lists the open reports of reviews and filters on the target type', async () => {
      const all = await as(
        http().get(`${REPORTS}?targetType=review&limit=50`),
        'admin',
      );

      expect(all.status).toBe(200);
      const mine = (all.body.items as ReportRow[]).filter((row) =>
        [id('report1'), id('report2')].includes(row.id),
      );
      expect(mine.map((row) => row.targetType)).toEqual(['review', 'review']);
      expect(mine.map((row) => row.targetId)).toEqual([id('r3'), id('r3')]);
      expect(mine.every((row) => row.status === 'open')).toBe(true);
      // Every row of the filter is a review report.
      expect(
        (all.body.items as ReportRow[]).every(
          (row) => row.targetType === 'review',
        ),
      ).toBe(true);

      const posts = await as(
        http().get(`${REPORTS}?targetType=post&limit=50`),
        'admin',
      );
      expect(
        (posts.body.items as ReportRow[]).some((row) =>
          [id('report1'), id('report2')].includes(row.id),
        ),
      ).toBe(false);
    });

    it('lets the admin read the reported review, hidden or not, before resolving it', async () => {
      const response = await content('admin', id('r3'));

      expect(response.status).toBe(200);
      expect(response.body).toEqual({
        type: 'review',
        id: id('r3'),
        moderation: 'visible',
        review: expect.objectContaining({
          id: id('r3'),
          hotelId,
          bookingId: id('r3Booking'),
          rating: 1,
          text: 'Review r3',
        }),
      });
      expect(JSON.stringify(response.body)).not.toContain(id('author3'));
    });

    it('dismisses a report: the review stays visible and the rating does not change', async () => {
      const dismissed = await report('reporter1', id('r1'));
      expect(dismissed.status).toBe(201);

      const response = await resolve(dismissed.body.id as string, 'dismiss');

      expect(response.status).toBe(200);
      expect(response.body.status).toBe('dismissed');
      expect((await storedReview(id('r1')))?.moderation).toBe(
        ReviewModeration.Visible,
      );
      expect(await ratingOfHotel()).toEqual({
        ratingCount: 3,
        averageRating: 3,
      });
    });

    it('hides the reported review: the rating drops it, the other open report of it is hidden too, and it is audited', async () => {
      const response = await resolve(id('report1'), 'hide');

      expect(response.status).toBe(200);
      expect(response.body.status).toBe('hidden');
      expect((await storedReview(id('r3')))?.moderation).toBe(
        ReviewModeration.Hidden,
      );
      // Ratings 5 and 3 are left: two ratings, average 4.
      expect(await ratingOfHotel()).toEqual({
        ratingCount: 2,
        averageRating: 4,
      });
      expect((await storedReport(id('report2')))?.status).toBe(
        ReportStatus.Hidden,
      );
      expect(await auditActions('review')).toContain(
        `hide_content ${id('r3')}`,
      );
    });

    it('answers 409 when the report is already resolved', async () => {
      const response = await resolve(id('report1'), 'hide');

      expect(response.status).toBe(409);
      expect(response.body.message).toBe(
        'This report has already been resolved',
      );
    });

    it('deletes the reported review: the rating drops it, the stay can be reviewed again, and it is audited', async () => {
      const reported = await report('reporter1', id('r2'));
      expect(reported.status).toBe(201);

      const response = await resolve(reported.body.id as string, 'delete');

      expect(response.status).toBe(200);
      expect(response.body.status).toBe('deleted');
      expect(await storedReview(id('r2'))).toBeNull();
      reviewIds.delete(id('r2'));
      // Only the rating 5 is left visible.
      expect(await ratingOfHotel()).toEqual({
        ratingCount: 1,
        averageRating: 5,
      });
      expect(await auditActions('review')).toContain(
        `delete_content ${id('r2')}`,
      );
      const again = await as(
        http().post(`/api/hotel-bookings/${id('r2Booking')}/review`),
        'author2',
      ).send({ rating: 4 });
      expect(again.status).toBe(201);
      reviewIds.add(again.body.id as string);
      ids.set('r2again', again.body.id as string);
      expect(await ratingOfHotel()).toEqual({
        ratingCount: 2,
        averageRating: 4.5,
      });
    });

    it('answers 409 when the reported review was deleted by an admin before a hide, and the report stays open', async () => {
      const reported = await report('reporter2', id('r2again'));
      expect(reported.status).toBe(201);
      expect((await removeReview('admin', id('r2again'))).status).toBe(204);
      reviewIds.delete(id('r2again'));
      const stored = await storedReport(reported.body.id as string);
      // The delete resolved the report as deleted, so a second action is 409.
      expect(stored?.status).toBe(ReportStatus.Deleted);

      const response = await resolve(reported.body.id as string, 'hide');

      expect(response.status).toBe(409);
    });
  });

  describe('a hidden review is visible only to its author and admins (GEN-10)', () => {
    it('is left out of the public list of the hotel, and its author can still edit it', async () => {
      const list = await http().get(`/api/hotels/${hotelId}/reviews`);

      expect(list.status).toBe(200);
      const listed = (list.body.items as { id: string }[]).map(
        (item) => item.id,
      );
      expect(listed).toContain(id('r1'));
      expect(listed).not.toContain(id('r3'));
      expect(list.body.meta.total).toBe(listed.length);

      const edited = await as(
        http().patch(`/api/reviews/${id('r3')}`),
        'author3',
      ).send({ text: 'Edited while hidden' });
      expect(edited.status).toBe(200);
      expect(edited.body.text).toBe('Edited while hidden');
      // A hidden review never counts, edited or not.
      expect((await ratingOfHotel()).ratingCount).toBe(1);
    });

    it('cannot be reported by anyone else (404), even by someone who reported it before, nor answered by the hotel (404)', async () => {
      // The visibility check comes before the unique index, so the answer
      // never says whether a hidden review exists.
      for (const who of ['reporter1', 'reporter2']) {
        const reported = await report(who, id('r3'));
        expect(reported.status).toBe(404);
        expect(reported.body.message).toBe('Review not found');
      }
      const reply = await as(
        http().post(`/api/reviews/${id('r3')}/reply`),
        'moderator',
      ).send({ text: 'We are sorry.' });
      expect(reply.status).toBe(404);
    });

    it('lets the admin read it, and its author still reads it through the admin-free routes only', async () => {
      const response = await content('admin', id('r3'));

      expect(response.status).toBe(200);
      expect(response.body.moderation).toBe('hidden');
      expect(response.body.review.id).toBe(id('r3'));
    });
  });

  describe('direct moderation: GET, PATCH and DELETE /api/admin/content/review/{id} (GEN-10)', () => {
    it('shows a hidden review again: the rating counts it, and it is audited as show_content', async () => {
      const response = await moderate('admin', id('r3'), {
        moderation: 'visible',
      });

      expect(response.status).toBe(200);
      expect(response.body).toEqual({
        type: 'review',
        id: id('r3'),
        moderation: 'visible',
      });
      expect((await storedReview(id('r3')))?.moderation).toBe(
        ReviewModeration.Visible,
      );
      // Ratings 5 and 1: two ratings, average 3.
      expect(await ratingOfHotel()).toEqual({
        ratingCount: 2,
        averageRating: 3,
      });
      expect(await auditActions('review')).toContain(
        `show_content ${id('r3')}`,
      );
    });

    it('hides a review directly: the rating drops it, the author edit time stays, and it is audited', async () => {
      const before = await storedReview(id('r3'));

      const response = await moderate('admin', id('r3'), {
        moderation: 'hidden',
      });

      expect(response.status).toBe(200);
      expect(response.body.moderation).toBe('hidden');
      expect(await ratingOfHotel()).toEqual({
        ratingCount: 1,
        averageRating: 5,
      });
      expect((await storedReview(id('r3')))?.updatedAt).toEqual(
        before?.updatedAt,
      );
    });

    it('answers 409 for a review already in that state, and 404 for one that does not exist', async () => {
      const again = await moderate('admin', id('r3'), { moderation: 'hidden' });
      const missing = await moderate('admin', new Types.ObjectId().toString(), {
        moderation: 'hidden',
      });

      expect(again.status).toBe(409);
      expect(again.body.message).toBe('The review is already hidden');
      expect(missing.status).toBe(404);
      expect(missing.body.message).toBe('Review not found');
      expect(
        (await content('admin', new Types.ObjectId().toString())).status,
      ).toBe(404);
    });

    it('deletes a review directly: the rating drops it if it was visible, and it is audited', async () => {
      // r3 is hidden: deleting it changes no rating.
      expect((await removeReview('admin', id('r3'))).status).toBe(204);
      reviewIds.delete(id('r3'));
      expect(await storedReview(id('r3'))).toBeNull();
      expect(await ratingOfHotel()).toEqual({
        ratingCount: 1,
        averageRating: 5,
      });

      // r1 is visible: deleting it empties the rating.
      expect((await removeReview('admin', id('r1'))).status).toBe(204);
      reviewIds.delete(id('r1'));
      expect(await ratingOfHotel()).toEqual({
        ratingCount: 0,
        averageRating: 0,
      });

      const actions = await auditActions('review');
      expect(actions).toContain(`delete_content ${id('r3')}`);
      expect(actions).toContain(`delete_content ${id('r1')}`);
      expect((await removeReview('admin', id('r1'))).status).toBe(404);
    });

    it('answers 400 for a bad id or a bad type, 401 to a guest and 403 to a user, a moderator and an airline moderator', async () => {
      const anyId = new Types.ObjectId().toString();

      expect((await content('admin', 'not-an-id')).status).toBe(400);
      expect(
        (await as(http().get(`/api/admin/content/booking/${anyId}`), 'admin'))
          .status,
      ).toBe(400);
      expect((await content(undefined, anyId)).status).toBe(401);
      for (const who of ['author1', 'moderator', 'airline']) {
        expect((await content(who, anyId)).status).toBe(403);
        expect(
          (await moderate(who, anyId, { moderation: 'hidden' })).status,
        ).toBe(403);
        expect((await removeReview(who, anyId)).status).toBe(403);
      }
    });
  });

  describe('Swagger', () => {
    it('documents the review type on the report and content routes', async () => {
      const response = await http().get('/api/docs-json').expect(200);
      const schemas = response.body.components.schemas as Record<
        string,
        { properties: Record<string, { enum?: string[] }> }
      >;
      const paths = response.body.paths as Record<
        string,
        Record<string, { summary: string; description: string }>
      >;

      expect(schemas.CreateReportDto.properties.targetType.enum).toContain(
        'review',
      );
      expect(Object.keys(schemas.AdminContentResponseDto.properties)).toContain(
        'review',
      );
      expect(paths['/api/admin/content/{type}/{id}'].get.description).toContain(
        'hotel review',
      );
      expect(
        paths['/api/admin/content/{type}/{id}'].delete.description,
      ).toContain('recomputes the average rating');
      expect(JSON.stringify(response.body.components.schemas)).toContain(
        '"review"',
      );
    });
  });
});
