import {
  BadRequestException,
  ConflictException,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Types, type Model } from 'mongoose';
import { HotelsService } from '../hotels/hotels.service';
import type { AdminReviewResponseDto } from './dto/admin-review-response.dto';
import type { CreateReviewReplyDto } from './dto/create-review-reply.dto';
import type { CreateReviewDto } from './dto/create-review.dto';
import type { ReviewResponseDto } from './dto/review-response.dto';
import type { UpdateReviewDto } from './dto/update-review.dto';
import { HotelBookingStatus } from './enums/hotel-booking-status.enum';
import { ReviewModeration } from './enums/review-moderation.enum';
import {
  RATING_RECOMPUTE_ATTEMPTS,
  REVIEW_EXISTS_MESSAGE,
  REVIEW_NOT_COMPLETED_MESSAGE,
  REVIEW_NOT_FOUND_MESSAGE,
  REVIEW_REPLY_EXISTS_MESSAGE,
  REVIEW_UPDATE_EMPTY_MESSAGE,
} from './hotel-bookings.constants';
import { BOOKING_NOT_FOUND_MESSAGE } from './hotel-bookings.service';
import {
  toAdminReviewResponse,
  toReviewResponse,
} from './mappers/review.mapper';
import { HotelBooking } from './models/hotel-booking.schema';
import { Review } from './models/review.schema';

const MONGO_DUPLICATE_KEY = 11000;

const isDuplicateKey = (error: unknown): boolean =>
  error instanceof Error &&
  'code' in error &&
  error.code === MONGO_DUPLICATE_KEY;

/** The hotel's rating, as `HotelsService.setRating` stores it. */
export interface HotelRating {
  ratingCount: number;
  averageRating: number;
}

/** What the reports module needs to know about a review (GEN-09). */
export interface ReviewSummary {
  authorId: string;
  /** Not hidden by an admin (GEN-10), and its hotel is active (ACC-15). */
  publiclyVisible: boolean;
}

/**
 * HTL-23: a registered user rates a completed stay (1 to 5, with an optional
 * text of at most 1000 characters), once per reservation whatever the number
 * of rooms, and later edits or deletes it. The hotel's `ratingCount` and
 * `averageRating` are recomputed after every change from all the visible
 * reviews of the hotel, never added to, so a race cannot make them drift;
 * a failed store is corrected by the next change to that hotel's reviews.
 *
 * GEN-10: it also hides, shows and deletes a review for the admin module, and
 * recomputes the rating the same way.
 */
@Injectable()
export class ReviewsService {
  private readonly logger = new Logger(ReviewsService.name);

  constructor(
    @InjectModel(Review.name) private readonly reviews: Model<Review>,
    @InjectModel(HotelBooking.name)
    private readonly bookings: Model<HotelBooking>,
    private readonly hotels: HotelsService,
  ) {}

  /**
   * HTL-23: the review of one of the user's reservations, or `null` when it
   * has none. Read-only, for the reservation details
   * (`GET /api/hotel-bookings/:id`), so the frontend can show the review and
   * edit or delete it by its id. The filter has the author, so another user's
   * review is never returned; a review an admin hid is returned too, because
   * its author still sees and may change it (GEN-10).
   */
  async findOfBooking(
    bookingId: string,
    userId: string,
  ): Promise<ReviewResponseDto | null> {
    const review = await this.reviews
      .findOne({
        bookingId: new Types.ObjectId(bookingId),
        userId: new Types.ObjectId(userId),
      })
      .lean()
      .exec();
    return review ? toReviewResponse(review) : null;
  }

  /**
   * POST /api/hotel-bookings/:id/review. 404 for a reservation that does not
   * exist or is someone else's (ACC-11); 409 when it is not completed or
   * already has a review. The unique `bookingId` index decides two reviews
   * at the same moment.
   */
  async create(
    bookingId: string,
    userId: string,
    dto: CreateReviewDto,
  ): Promise<ReviewResponseDto> {
    const booking = await this.bookings
      .findOne({ _id: bookingId, userId: new Types.ObjectId(userId) })
      .select('hotelId status')
      .lean()
      .exec();
    if (!booking) {
      throw new NotFoundException(BOOKING_NOT_FOUND_MESSAGE);
    }
    if (booking.status !== HotelBookingStatus.Completed) {
      throw new ConflictException(REVIEW_NOT_COMPLETED_MESSAGE);
    }
    if (await this.reviews.exists({ bookingId: booking._id }).exec()) {
      throw new ConflictException(REVIEW_EXISTS_MESSAGE);
    }

    let review;
    try {
      review = await this.reviews.create({
        hotelId: booking.hotelId,
        userId: new Types.ObjectId(userId),
        bookingId: booking._id,
        rating: dto.rating,
        // An empty text means no text.
        ...(dto.text ? { text: dto.text } : {}),
      });
    } catch (error) {
      if (isDuplicateKey(error)) {
        throw new ConflictException(REVIEW_EXISTS_MESSAGE);
      }
      throw error;
    }
    await this.refreshRating(booking.hotelId);
    return toReviewResponse(review.toObject());
  }

  /**
   * PATCH /api/reviews/:id: the author changes the rating, the text, or both;
   * an empty text removes it. Another user's review is the same 404 as one
   * that does not exist. The moderation is not touched, so a review an admin
   * hid (GEN-10) stays hidden and out of the rating after an edit.
   */
  async update(
    id: string,
    userId: string,
    dto: UpdateReviewDto,
  ): Promise<ReviewResponseDto> {
    if (dto.rating === undefined && dto.text === undefined) {
      throw new BadRequestException(REVIEW_UPDATE_EMPTY_MESSAGE);
    }
    const set: Partial<Pick<Review, 'rating' | 'text'>> = {};
    if (dto.rating !== undefined) set.rating = dto.rating;
    if (dto.text) set.text = dto.text;
    const removeText = dto.text === '';

    const updated = await this.reviews
      .findOneAndUpdate(
        { _id: id, userId: new Types.ObjectId(userId) },
        {
          ...(Object.keys(set).length > 0 ? { $set: set } : {}),
          ...(removeText ? { $unset: { text: '' } } : {}),
        },
        { returnDocument: 'after', runValidators: true },
      )
      .lean()
      .exec();
    if (!updated) {
      throw new NotFoundException(REVIEW_NOT_FOUND_MESSAGE);
    }
    await this.refreshRating(updated.hotelId);
    return toReviewResponse(updated);
  }

  /**
   * DELETE /api/reviews/:id: the author deletes the review. The reservation
   * can then be reviewed again. Another user's review is a 404.
   */
  async remove(id: string, userId: string): Promise<void> {
    const deleted = await this.reviews
      .findOneAndDelete({ _id: id, userId: new Types.ObjectId(userId) })
      .lean()
      .exec();
    if (!deleted) {
      throw new NotFoundException(REVIEW_NOT_FOUND_MESSAGE);
    }
    await this.refreshRating(deleted.hotelId);
  }

  /**
   * HTL-26, POST /api/reviews/:id/reply: the moderator of the review's hotel
   * replies, once. A missing or hidden review (GEN-10) is the same 404
   * "Review not found"; another hotel's moderator gets the answer of HTL-22
   * (`HotelsService.findManagedEntityOrThrow`: 403, the hotel and the
   * moderator's assignment read from the database, never from the request);
   * a review that already has a reply is 409. The first read only chooses
   * between these answers: the reply is stored by ONE conditional update
   * (visible, no reply yet), so of two replies at the same moment exactly one
   * matches and the other is 409. The author's `updatedAt` and the hotel's
   * rating are left as they are.
   */
  async reply(
    id: string,
    moderatorId: string,
    dto: CreateReviewReplyDto,
  ): Promise<ReviewResponseDto> {
    const visible = { _id: id, moderation: ReviewModeration.Visible };
    const review = await this.reviews
      .findOne(visible)
      .select('hotelId reply')
      .lean()
      .exec();
    if (!review) {
      throw new NotFoundException(REVIEW_NOT_FOUND_MESSAGE);
    }
    await this.hotels.findManagedEntityOrThrow(
      review.hotelId.toString(),
      moderatorId,
    );
    if (review.reply) {
      throw new ConflictException(REVIEW_REPLY_EXISTS_MESSAGE);
    }

    const { matchedCount } = await this.reviews
      .updateOne(
        { ...visible, reply: { $exists: false } },
        {
          $set: {
            reply: {
              text: dto.text,
              repliedAt: new Date(),
              moderatorId: new Types.ObjectId(moderatorId),
            },
          },
        },
        { runValidators: true, timestamps: false },
      )
      .exec();
    if (matchedCount === 0) {
      // Between the read and the update, another reply won, or the review
      // was hidden or deleted.
      const stillVisible = await this.reviews.exists(visible).exec();
      throw stillVisible
        ? new ConflictException(REVIEW_REPLY_EXISTS_MESSAGE)
        : new NotFoundException(REVIEW_NOT_FOUND_MESSAGE);
    }

    // Visible only: a moderator never reads a review that was hidden in
    // between (GEN-10).
    const replied = await this.reviews.findOne(visible).lean().exec();
    if (!replied) {
      // Deleted or hidden right after the reply.
      throw new NotFoundException(REVIEW_NOT_FOUND_MESSAGE);
    }
    return toReviewResponse(replied);
  }

  /**
   * For the reports module (GEN-09): the author of a review and whether other
   * users can see it, or null when there is no such review. Other users see a
   * review only in the public list of its hotel (HTL-24), which leaves out
   * hidden reviews and answers 404 for a deactivated hotel. The caller decides
   * what to answer. Not exposed by a controller.
   */
  async findSummary(id: string): Promise<ReviewSummary | null> {
    const review = await this.reviews
      .findById(id)
      .select('userId hotelId moderation')
      .lean()
      .exec();
    if (!review) {
      return null;
    }
    const publiclyVisible =
      review.moderation === ReviewModeration.Visible &&
      (await this.hotels.findPublicSummaries([review.hotelId])).size > 0;
    return { authorId: review.userId.toString(), publiclyVisible };
  }

  /**
   * For the admin module (GEN-10): any review, hidden or not ("hidden content
   * is visible only to its author and admins"); null when there is no such
   * review. Not exposed by a controller of this module.
   */
  async findForAdmin(id: string): Promise<AdminReviewResponseDto | null> {
    const review = await this.reviews.findById(id).lean().exec();
    return review ? toAdminReviewResponse(review) : null;
  }

  /** For the admin module (GEN-10): whether a review with this id exists. */
  async existsById(id: string): Promise<boolean> {
    // A count, not exists(), like PostsService.existsById.
    return (await this.reviews.countDocuments({ _id: id }).exec()) > 0;
  }

  /**
   * For the admin module (GEN-10): hides a review, or shows it again, and
   * recomputes the hotel's rating. One conditional update, so of two admins
   * at the same moment only one changes it. Returns false when nothing
   * changed: the review is missing or already in that state.
   */
  async setHidden(id: string, hidden: boolean): Promise<boolean> {
    const [from, to] = hidden
      ? [ReviewModeration.Visible, ReviewModeration.Hidden]
      : [ReviewModeration.Hidden, ReviewModeration.Visible];
    const review = await this.reviews
      .findOneAndUpdate(
        { _id: id, moderation: from },
        { $set: { moderation: to } },
        // Not an edit by the author, so `updatedAt` stays.
        { timestamps: false },
      )
      .select('hotelId')
      .lean()
      .exec();
    if (!review) {
      return false;
    }
    await this.refreshRating(review.hotelId);
    return true;
  }

  /**
   * For the admin module (GEN-10): deletes exactly one review by id, whoever
   * wrote it, and recomputes the hotel's rating. The hotel's reply (HTL-26) is
   * a field of the review, so it is deleted with it. Returns false when there
   * was no such review.
   */
  async removeByAdmin(id: string): Promise<boolean> {
    const deleted = await this.reviews
      .findByIdAndDelete(id)
      .select('hotelId')
      .lean()
      .exec();
    if (!deleted) {
      return false;
    }
    await this.refreshRating(deleted.hotelId);
    return true;
  }

  /** The count and the average of the hotel's visible reviews, read in one aggregation. */
  async ratingOf(hotelId: Types.ObjectId): Promise<HotelRating> {
    const [stats] = await this.reviews
      .aggregate<{ count: number; average: number }>([
        { $match: { hotelId, moderation: ReviewModeration.Visible } },
        {
          $group: {
            _id: null,
            count: { $sum: 1 },
            average: { $avg: '$rating' },
          },
        },
      ])
      .exec();
    return stats
      ? {
          ratingCount: stats.count,
          // Two decimals: the average of whole ratings, without float noise.
          averageRating: Math.round(stats.average * 100) / 100,
        }
      : { ratingCount: 0, averageRating: 0 };
  }

  /**
   * Recomputes the hotel's rating from scratch and stores it. Two changes at
   * the same moment could each store what they read before the other's
   * write; so after storing, the rating is read again and stored again if it
   * moved, up to RATING_RECOMPUTE_ATTEMPTS times. The last writer always
   * stores what every change left. A failure is logged and does not undo the
   * review: the rating stays as it was until the next change to that hotel's
   * reviews, which recomputes it from scratch.
   */
  private async refreshRating(hotelId: Types.ObjectId): Promise<void> {
    try {
      let rating = await this.ratingOf(hotelId);
      for (
        let attempt = 1;
        attempt <= RATING_RECOMPUTE_ATTEMPTS;
        attempt += 1
      ) {
        await this.hotels.setRating(hotelId, rating);
        const again = await this.ratingOf(hotelId);
        if (
          again.ratingCount === rating.ratingCount &&
          again.averageRating === rating.averageRating
        ) {
          return;
        }
        rating = again;
      }
      // Still moving: store the newest value read, so the last writer never
      // leaves an older one behind.
      await this.hotels.setRating(hotelId, rating);
      this.logger.warn(
        `The rating of hotel ${hotelId.toString()} kept changing while it was stored; the next review change stores it again`,
      );
    } catch (error) {
      this.logger.error(
        `The rating of hotel ${hotelId.toString()} was not recomputed`,
        error instanceof Error ? error.stack : error,
      );
    }
  }
}
