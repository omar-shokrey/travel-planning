import type { AuditService } from '../audit/audit.service';
import { ConflictException, Logger, NotFoundException } from '@nestjs/common';
import { Types } from 'mongoose';
import type { CommentsService } from '../blog/comments.service';
import type { PostsService } from '../blog/posts.service';
import { PaginationQueryDto } from '../common/dto/pagination-query.dto';
import type { ReviewsService } from '../hotel-bookings/reviews.service';
import type { ItinerariesService } from '../itineraries/itineraries.service';
import { ReportAction } from '../reports/enums/report-action.enum';
import { ReportStatus } from '../reports/enums/report-status.enum';
import { ReportTargetType } from '../reports/enums/report-target-type.enum';
import type { ReportsService } from '../reports/reports.service';
import type { UploadsService } from '../uploads/uploads.service';
import {
  REPORT_ALREADY_RESOLVED_MESSAGE,
  reportedContentGoneMessage,
} from './admin-moderation.constants';
import { AdminModerationService } from './admin-moderation.service';
import { ListReportsQueryDto } from './dto/list-reports-query.dto';
import { ContentModeration } from './enums/content-moderation.enum';

const ADMIN = new Types.ObjectId().toString();
const REPORT_ID = new Types.ObjectId();
const REPORTER = new Types.ObjectId();
const TARGET = new Types.ObjectId();
const CREATED_AT = new Date('2026-11-16T10:00:00.000Z');

function storedReport(
  targetType = ReportTargetType.Post,
  status = ReportStatus.Open,
) {
  return {
    _id: REPORT_ID,
    reporterId: REPORTER,
    targetType,
    targetId: TARGET,
    reason: 'Spam',
    status,
    createdAt: CREATED_AT,
  };
}

function setup(targetType = ReportTargetType.Post) {
  const reports = {
    listForAdmin: jest.fn().mockResolvedValue({ items: [], total: 0 }),
    findEntityOrThrow: jest.fn().mockResolvedValue(storedReport(targetType)),
    resolve: jest
      .fn()
      .mockImplementation(
        (_id: string, status: ReportStatus, _admin: string, at: Date) =>
          Promise.resolve({
            ...storedReport(targetType),
            status,
            resolvedBy: new Types.ObjectId(ADMIN),
            resolvedAt: at,
          }),
      ),
    resolveOpenOfTarget: jest.fn().mockResolvedValue(0),
    changeResolvedStatus: jest
      .fn()
      .mockImplementation(
        (_id: string, _from: ReportStatus, to: ReportStatus) =>
          Promise.resolve({ ...storedReport(targetType), status: to }),
      ),
  };
  const content = () => ({
    findForAdmin: jest.fn().mockResolvedValue(null),
    existsById: jest.fn().mockResolvedValue(true),
    setHidden: jest.fn().mockResolvedValue(true),
    removeByAdmin: jest.fn().mockResolvedValue(['a.jpg']),
  });
  const posts = content();
  const itineraries = content();
  // A comment has no images: `removeByAdmin` answers true or false.
  const comments = {
    findForAdmin: jest.fn().mockResolvedValue(null),
    existsById: jest.fn().mockResolvedValue(true),
    setHidden: jest.fn().mockResolvedValue(true),
    removeByAdmin: jest.fn().mockResolvedValue(true),
  };
  // A review has no images either, and its hotel's rating is recomputed by
  // ReviewsService itself.
  const reviews = {
    findForAdmin: jest.fn().mockResolvedValue(null),
    existsById: jest.fn().mockResolvedValue(true),
    setHidden: jest.fn().mockResolvedValue(true),
    removeByAdmin: jest.fn().mockResolvedValue(true),
  };
  const uploads = { deleteImage: jest.fn().mockResolvedValue(undefined) };
  // GEN-07: `record` never throws.
  const audit = { record: jest.fn().mockResolvedValue(undefined) };
  const service = new AdminModerationService(
    reports as unknown as ReportsService,
    posts as unknown as PostsService,
    itineraries as unknown as ItinerariesService,
    uploads as unknown as UploadsService,
    audit as unknown as AuditService,
    comments as unknown as CommentsService,
    reviews as unknown as ReviewsService,
  );
  return {
    service,
    reports,
    posts,
    itineraries,
    comments,
    reviews,
    uploads,
    audit,
  };
}

describe('AdminModerationService (GEN-10)', () => {
  describe('listReports', () => {
    it('passes the filters and the page to ReportsService and maps the items', async () => {
      const { service, reports } = setup();
      reports.listForAdmin.mockResolvedValue({
        items: [storedReport()],
        total: 11,
      });
      const query = Object.assign(new ListReportsQueryDto(), {
        page: 2,
        limit: 10,
        targetType: ReportTargetType.Post,
      });

      const result = await service.listReports(query);

      expect(reports.listForAdmin).toHaveBeenCalledWith(
        { status: ReportStatus.Open, targetType: ReportTargetType.Post },
        { skip: 10, limit: 10 },
      );
      expect(result).toEqual({
        items: [
          {
            id: REPORT_ID.toString(),
            targetType: 'post',
            targetId: TARGET.toString(),
            reason: 'Spam',
            status: 'open',
            createdAt: '2026-11-16T10:00:00.000Z',
            reporterId: REPORTER.toString(),
          },
        ],
        meta: { page: 2, limit: 10, total: 11, totalPages: 2 },
      });
    });

    it('answers an empty page when nothing matches', async () => {
      const { service } = setup();

      const result = await service.listReports(new ListReportsQueryDto());

      expect(result.items).toEqual([]);
      expect(result.meta.total).toBe(0);
    });

    it('is a PaginationQueryDto, so the default page applies', () => {
      expect(new ListReportsQueryDto()).toBeInstanceOf(PaginationQueryDto);
    });
  });

  describe('resolveReport', () => {
    it('dismisses a report and leaves the content and the other reports alone', async () => {
      const { service, reports, posts } = setup();

      const result = await service.resolveReport(
        REPORT_ID.toString(),
        ReportAction.Dismiss,
        ADMIN,
      );

      expect(reports.resolve).toHaveBeenCalledWith(
        REPORT_ID.toString(),
        ReportStatus.Dismissed,
        ADMIN,
        expect.any(Date),
      );
      expect(posts.setHidden).not.toHaveBeenCalled();
      expect(posts.removeByAdmin).not.toHaveBeenCalled();
      expect(reports.resolveOpenOfTarget).not.toHaveBeenCalled();
      expect(result).toMatchObject({
        status: 'dismissed',
        resolvedBy: ADMIN,
        resolvedAt: expect.stringMatching(/Z$/),
        reporterId: REPORTER.toString(),
      });
    });

    it('hides the post, then resolves its other open reports as hidden', async () => {
      const { service, reports, posts, uploads } = setup();

      const result = await service.resolveReport(
        REPORT_ID.toString(),
        ReportAction.Hide,
        ADMIN,
      );

      expect(posts.setHidden).toHaveBeenCalledWith(TARGET.toString(), true);
      const [, , , resolvedAt] = reports.resolve.mock.calls[0] as unknown[];
      expect(reports.resolveOpenOfTarget).toHaveBeenCalledWith(
        ReportTargetType.Post,
        TARGET.toString(),
        ReportStatus.Hidden,
        ADMIN,
        resolvedAt,
      );
      expect(uploads.deleteImage).not.toHaveBeenCalled();
      expect(result.status).toBe('hidden');
    });

    it('claims the report before it touches the content', async () => {
      const { service, reports, posts } = setup();
      const order: string[] = [];
      reports.resolve.mockImplementation(() => {
        order.push('resolve');
        return Promise.resolve({ ...storedReport(), status: 'hidden' });
      });
      posts.setHidden.mockImplementation(() => {
        order.push('hide');
        return Promise.resolve(true);
      });

      await service.resolveReport(
        REPORT_ID.toString(),
        ReportAction.Hide,
        ADMIN,
      );

      expect(order).toEqual(['resolve', 'hide']);
    });

    it('still resolves the report when the content was already hidden', async () => {
      const { service, posts } = setup();
      posts.setHidden.mockResolvedValue(false);

      const result = await service.resolveReport(
        REPORT_ID.toString(),
        ReportAction.Hide,
        ADMIN,
      );

      expect(result.status).toBe('hidden');
    });

    it('answers 409 and changes nothing when the content to hide no longer exists', async () => {
      const { service, reports, posts } = setup();
      posts.existsById.mockResolvedValue(false);

      await expect(
        service.resolveReport(REPORT_ID.toString(), ReportAction.Hide, ADMIN),
      ).rejects.toThrow(
        new ConflictException(
          reportedContentGoneMessage(ReportTargetType.Post),
        ),
      );
      expect(reports.resolve).not.toHaveBeenCalled();
      expect(posts.setHidden).not.toHaveBeenCalled();
    });

    it('deletes an itinerary with its images and resolves its other open reports as deleted', async () => {
      const { service, reports, itineraries, posts, uploads } = setup(
        ReportTargetType.Itinerary,
      );
      itineraries.removeByAdmin.mockResolvedValue(['a.jpg', 'b.png']);

      const result = await service.resolveReport(
        REPORT_ID.toString(),
        ReportAction.Delete,
        ADMIN,
      );

      expect(itineraries.removeByAdmin).toHaveBeenCalledWith(TARGET.toString());
      expect(posts.removeByAdmin).not.toHaveBeenCalled();
      expect(uploads.deleteImage).toHaveBeenCalledWith('a.jpg');
      expect(uploads.deleteImage).toHaveBeenCalledWith('b.png');
      expect(reports.resolveOpenOfTarget).toHaveBeenCalledWith(
        ReportTargetType.Itinerary,
        TARGET.toString(),
        ReportStatus.Deleted,
        ADMIN,
        expect.any(Date),
      );
      expect(result.status).toBe('deleted');
    });

    it('closes the report when the content to delete is already gone (idempotent)', async () => {
      const { service, posts, uploads, reports } = setup();
      posts.removeByAdmin.mockResolvedValue(null);

      const result = await service.resolveReport(
        REPORT_ID.toString(),
        ReportAction.Delete,
        ADMIN,
      );

      expect(result.status).toBe('deleted');
      expect(uploads.deleteImage).not.toHaveBeenCalled();
      expect(reports.resolveOpenOfTarget).toHaveBeenCalled();
    });

    it('audits nothing when the content to delete was already gone: the admin deleted nothing', async () => {
      const { service, posts, audit } = setup();
      posts.removeByAdmin.mockResolvedValue(null);

      await service.resolveReport(
        REPORT_ID.toString(),
        ReportAction.Delete,
        ADMIN,
      );

      expect(audit.record).not.toHaveBeenCalled();
    });

    it('closes the report as deleted when the author deletes the content between the check and the hide', async () => {
      const { service, posts, reports, audit } = setup();
      // Present at the check, gone when the update runs.
      posts.existsById.mockResolvedValueOnce(true).mockResolvedValueOnce(false);
      posts.setHidden.mockResolvedValue(false);

      const result = await service.resolveReport(
        REPORT_ID.toString(),
        ReportAction.Hide,
        ADMIN,
      );

      expect(reports.changeResolvedStatus).toHaveBeenCalledWith(
        REPORT_ID.toString(),
        ReportStatus.Hidden,
        ReportStatus.Deleted,
      );
      expect(reports.resolveOpenOfTarget).toHaveBeenCalledWith(
        ReportTargetType.Post,
        TARGET.toString(),
        ReportStatus.Deleted,
        ADMIN,
        expect.any(Date),
      );
      expect(result.status).toBe('deleted');
      expect(audit.record).not.toHaveBeenCalled();
    });

    it('keeps the report hidden when the content was already hidden (still there)', async () => {
      const { service, posts, reports, audit } = setup();
      posts.setHidden.mockResolvedValue(false);

      const result = await service.resolveReport(
        REPORT_ID.toString(),
        ReportAction.Hide,
        ADMIN,
      );

      expect(reports.changeResolvedStatus).not.toHaveBeenCalled();
      expect(result.status).toBe('hidden');
      expect(audit.record).toHaveBeenCalledTimes(1);
    });

    it('does not fail when an image file cannot be removed, and logs the count', async () => {
      const { service, uploads } = setup();
      uploads.deleteImage.mockRejectedValue(new Error('EACCES'));
      const warn = jest
        .spyOn(Logger.prototype, 'warn')
        .mockImplementation(() => undefined);

      await expect(
        service.resolveReport(REPORT_ID.toString(), ReportAction.Delete, ADMIN),
      ).resolves.toMatchObject({ status: 'deleted' });
      expect(warn).toHaveBeenCalledWith(
        'Could not delete 1 image file(s) of deleted content',
      );
      warn.mockRestore();
    });

    it.each([
      ReportStatus.Dismissed,
      ReportStatus.Hidden,
      ReportStatus.Deleted,
    ])('answers 409 for a report that is already %s', async (status) => {
      const { service, reports, posts } = setup();
      reports.findEntityOrThrow.mockResolvedValue(
        storedReport(ReportTargetType.Post, status),
      );

      await expect(
        service.resolveReport(REPORT_ID.toString(), ReportAction.Delete, ADMIN),
      ).rejects.toThrow(new ConflictException(REPORT_ALREADY_RESOLVED_MESSAGE));
      expect(reports.resolve).not.toHaveBeenCalled();
      expect(posts.removeByAdmin).not.toHaveBeenCalled();
    });

    it('answers 409 and leaves the content alone when another admin resolved it first', async () => {
      const { service, reports, posts } = setup();
      reports.resolve.mockResolvedValue(null);

      await expect(
        service.resolveReport(REPORT_ID.toString(), ReportAction.Delete, ADMIN),
      ).rejects.toThrow(new ConflictException(REPORT_ALREADY_RESOLVED_MESSAGE));
      expect(posts.removeByAdmin).not.toHaveBeenCalled();
      expect(reports.resolveOpenOfTarget).not.toHaveBeenCalled();
    });

    it('passes on the 404 of an unknown report', async () => {
      const { service, reports } = setup();
      reports.findEntityOrThrow.mockRejectedValue(
        new NotFoundException('Report not found'),
      );

      await expect(
        service.resolveReport(REPORT_ID.toString(), ReportAction.Hide, ADMIN),
      ).rejects.toThrow(NotFoundException);
    });
  });

  describe('moderateContent', () => {
    it('hides a post and resolves its open reports as hidden', async () => {
      const { service, posts, reports } = setup();

      const result = await service.moderateContent(
        ReportTargetType.Post,
        'post-1',
        ContentModeration.Hidden,
        ADMIN,
      );

      expect(result).toEqual({
        type: 'post',
        id: 'post-1',
        moderation: 'hidden',
      });
      expect(posts.setHidden).toHaveBeenCalledWith('post-1', true);
      expect(reports.resolveOpenOfTarget).toHaveBeenCalledWith(
        ReportTargetType.Post,
        'post-1',
        ReportStatus.Hidden,
        ADMIN,
        expect.any(Date),
      );
    });

    it('shows an itinerary again and leaves the reports alone', async () => {
      const { service, itineraries, reports } = setup();

      const result = await service.moderateContent(
        ReportTargetType.Itinerary,
        'it-1',
        ContentModeration.Visible,
        ADMIN,
      );

      expect(result.moderation).toBe('visible');
      expect(itineraries.setHidden).toHaveBeenCalledWith('it-1', false);
      expect(reports.resolveOpenOfTarget).not.toHaveBeenCalled();
    });

    it('answers 409 when the content already has that state', async () => {
      const { service, posts } = setup();
      posts.setHidden.mockResolvedValue(false);

      await expect(
        service.moderateContent(
          ReportTargetType.Post,
          'post-1',
          ContentModeration.Hidden,
          ADMIN,
        ),
      ).rejects.toThrow(new ConflictException('The post is already hidden'));
    });

    it('answers 404 for content that does not exist', async () => {
      const { service, itineraries, reports } = setup();
      itineraries.setHidden.mockResolvedValue(false);
      itineraries.existsById.mockResolvedValue(false);

      await expect(
        service.moderateContent(
          ReportTargetType.Itinerary,
          'it-1',
          ContentModeration.Hidden,
          ADMIN,
        ),
      ).rejects.toThrow(new NotFoundException('Itinerary not found'));
      expect(reports.resolveOpenOfTarget).not.toHaveBeenCalled();
    });
  });

  describe('deleteContent', () => {
    it('deletes a post, its images, and resolves its open reports as deleted', async () => {
      const { service, posts, uploads, reports } = setup();

      await service.deleteContent(ReportTargetType.Post, 'post-1', ADMIN);

      expect(posts.removeByAdmin).toHaveBeenCalledWith('post-1');
      expect(uploads.deleteImage).toHaveBeenCalledWith('a.jpg');
      expect(reports.resolveOpenOfTarget).toHaveBeenCalledWith(
        ReportTargetType.Post,
        'post-1',
        ReportStatus.Deleted,
        ADMIN,
        expect.any(Date),
      );
    });

    it('answers 404 for content that does not exist', async () => {
      const { service, posts, reports } = setup();
      posts.removeByAdmin.mockResolvedValue(null);

      await expect(
        service.deleteContent(ReportTargetType.Post, 'post-1', ADMIN),
      ).rejects.toThrow(new NotFoundException('Post not found'));
      expect(reports.resolveOpenOfTarget).not.toHaveBeenCalled();
    });
  });

  describe('audit records (GEN-07)', () => {
    it('dismissing records dismiss_report on the report, with what it was about', async () => {
      const { service, audit } = setup();

      await service.resolveReport(
        REPORT_ID.toString(),
        ReportAction.Dismiss,
        ADMIN,
      );

      expect(audit.record).toHaveBeenCalledWith({
        adminId: ADMIN,
        action: 'dismiss_report',
        targetType: 'report',
        targetId: REPORT_ID.toString(),
        details: `post ${TARGET.toString()}`,
      });
    });

    it.each([
      [ReportAction.Hide, 'hide_content'],
      [ReportAction.Delete, 'delete_content'],
    ])(
      'resolving with %s records %s on the content, naming the report',
      async (action, recorded) => {
        const { service, reports, audit } = setup(ReportTargetType.Itinerary);

        await service.resolveReport(REPORT_ID.toString(), action, ADMIN);

        expect(audit.record).toHaveBeenCalledWith({
          adminId: ADMIN,
          action: recorded,
          targetType: 'itinerary',
          targetId: TARGET.toString(),
          details: `report ${REPORT_ID.toString()}`,
        });
        expect(
          reports.resolveOpenOfTarget.mock.invocationCallOrder[0],
        ).toBeLessThan(audit.record.mock.invocationCallOrder[0]);
      },
    );

    it('records nothing when the report was already resolved', async () => {
      const { service, reports, audit } = setup();
      reports.resolve.mockResolvedValue(null);

      await expect(
        service.resolveReport(REPORT_ID.toString(), ReportAction.Hide, ADMIN),
      ).rejects.toBeInstanceOf(ConflictException);
      expect(audit.record).not.toHaveBeenCalled();
    });

    it.each([
      [ContentModeration.Hidden, 'hide_content'],
      [ContentModeration.Visible, 'show_content'],
    ])(
      'direct moderation to %s records %s on the content',
      async (moderation, recorded) => {
        const { service, audit } = setup();

        await service.moderateContent(
          ReportTargetType.Post,
          TARGET.toString(),
          moderation,
          ADMIN,
        );

        expect(audit.record).toHaveBeenCalledWith({
          adminId: ADMIN,
          action: recorded,
          targetType: 'post',
          targetId: TARGET.toString(),
        });
      },
    );

    it('direct moderation that changes nothing records nothing', async () => {
      const { service, posts, audit } = setup();
      posts.setHidden.mockResolvedValue(false);

      await expect(
        service.moderateContent(
          ReportTargetType.Post,
          TARGET.toString(),
          ContentModeration.Hidden,
          ADMIN,
        ),
      ).rejects.toBeInstanceOf(ConflictException);
      expect(audit.record).not.toHaveBeenCalled();
    });

    it('a direct delete records delete_content, and a missing item records nothing', async () => {
      const { service, posts, audit } = setup();

      await service.deleteContent(
        ReportTargetType.Post,
        TARGET.toString(),
        ADMIN,
      );
      expect(audit.record).toHaveBeenCalledWith({
        adminId: ADMIN,
        action: 'delete_content',
        targetType: 'post',
        targetId: TARGET.toString(),
      });

      audit.record.mockClear();
      posts.removeByAdmin.mockResolvedValue(null);
      await expect(
        service.deleteContent(ReportTargetType.Post, TARGET.toString(), ADMIN),
      ).rejects.toBeInstanceOf(NotFoundException);
      expect(audit.record).not.toHaveBeenCalled();
    });
  });

  describe('viewContent (GEN-10)', () => {
    const ID = TARGET.toString();

    it('shows a hidden post to the admin, in the blog response shape', async () => {
      const { service, posts } = setup();
      const post = { id: ID, title: 'Hidden' };
      posts.findForAdmin.mockResolvedValue({ post, hidden: true });

      expect(await service.viewContent(ReportTargetType.Post, ID)).toEqual({
        type: ReportTargetType.Post,
        id: ID,
        moderation: ContentModeration.Hidden,
        post,
      });
      expect(posts.findForAdmin).toHaveBeenCalledWith(ID);
    });

    it('shows a comment with its own moderation', async () => {
      const { service, comments } = setup();
      const comment = { id: ID, body: 'Rude', moderation: 'hidden' };
      comments.findForAdmin.mockResolvedValue(comment);

      expect(await service.viewContent(ReportTargetType.Comment, ID)).toEqual({
        type: ReportTargetType.Comment,
        id: ID,
        moderation: ContentModeration.Hidden,
        comment,
      });
    });

    it('shows a visible itinerary with its days', async () => {
      const { service, itineraries } = setup();
      const itinerary = { id: ID, days: [] };
      itineraries.findForAdmin.mockResolvedValue({ itinerary, hidden: false });

      expect(await service.viewContent(ReportTargetType.Itinerary, ID)).toEqual(
        {
          type: ReportTargetType.Itinerary,
          id: ID,
          moderation: ContentModeration.Visible,
          itinerary,
        },
      );
    });

    it.each([
      [ReportTargetType.Post, 'Post not found'],
      [ReportTargetType.Comment, 'Comment not found'],
      [ReportTargetType.Itinerary, 'Itinerary not found'],
    ])('answers 404 for a missing %s', async (type, message) => {
      const { service } = setup();

      await expect(service.viewContent(type, ID)).rejects.toThrow(
        new NotFoundException(message),
      );
    });
  });

  describe('comments (GEN-10)', () => {
    const COMMENT = TARGET.toString();

    it('hides a comment through CommentsService, resolves its open reports as hidden and audits it', async () => {
      const { service, comments, posts, reports, audit } = setup();

      expect(
        await service.moderateContent(
          ReportTargetType.Comment,
          COMMENT,
          ContentModeration.Hidden,
          ADMIN,
        ),
      ).toEqual({
        type: ReportTargetType.Comment,
        id: COMMENT,
        moderation: ContentModeration.Hidden,
      });
      expect(comments.setHidden).toHaveBeenCalledWith(COMMENT, true);
      expect(posts.setHidden).not.toHaveBeenCalled();
      expect(reports.resolveOpenOfTarget).toHaveBeenCalledWith(
        ReportTargetType.Comment,
        COMMENT,
        ReportStatus.Hidden,
        ADMIN,
        expect.any(Date),
      );
      expect(audit.record).toHaveBeenCalledWith({
        adminId: ADMIN,
        action: 'hide_content',
        targetType: 'comment',
        targetId: COMMENT,
      });
    });

    it('shows a hidden comment again and audits show_content', async () => {
      const { service, comments, reports, audit } = setup();

      await service.moderateContent(
        ReportTargetType.Comment,
        COMMENT,
        ContentModeration.Visible,
        ADMIN,
      );

      expect(comments.setHidden).toHaveBeenCalledWith(COMMENT, false);
      expect(reports.resolveOpenOfTarget).not.toHaveBeenCalled();
      expect(audit.record).toHaveBeenCalledWith(
        expect.objectContaining({
          action: 'show_content',
          targetType: 'comment',
        }),
      );
    });

    it('answers 409 when the comment is already hidden, 404 when it does not exist', async () => {
      const { service, comments, audit } = setup();
      comments.setHidden.mockResolvedValue(false);

      await expect(
        service.moderateContent(
          ReportTargetType.Comment,
          COMMENT,
          ContentModeration.Hidden,
          ADMIN,
        ),
      ).rejects.toThrow(new ConflictException('The comment is already hidden'));

      comments.existsById.mockResolvedValue(false);
      await expect(
        service.moderateContent(
          ReportTargetType.Comment,
          COMMENT,
          ContentModeration.Hidden,
          ADMIN,
        ),
      ).rejects.toThrow(new NotFoundException('Comment not found'));
      expect(audit.record).not.toHaveBeenCalled();
    });

    it('deletes a comment, resolves its open reports as deleted, audits it and deletes no image', async () => {
      const { service, comments, reports, uploads, audit } = setup();

      await service.deleteContent(ReportTargetType.Comment, COMMENT, ADMIN);

      expect(comments.removeByAdmin).toHaveBeenCalledWith(COMMENT);
      expect(reports.resolveOpenOfTarget).toHaveBeenCalledWith(
        ReportTargetType.Comment,
        COMMENT,
        ReportStatus.Deleted,
        ADMIN,
        expect.any(Date),
      );
      expect(audit.record).toHaveBeenCalledWith({
        adminId: ADMIN,
        action: 'delete_content',
        targetType: 'comment',
        targetId: COMMENT,
      });
      expect(uploads.deleteImage).not.toHaveBeenCalled();
    });

    it('answers 404 for a comment that does not exist, and records nothing', async () => {
      const { service, comments, reports, audit } = setup();
      comments.removeByAdmin.mockResolvedValue(false);

      await expect(
        service.deleteContent(ReportTargetType.Comment, COMMENT, ADMIN),
      ).rejects.toThrow(new NotFoundException('Comment not found'));
      expect(reports.resolveOpenOfTarget).not.toHaveBeenCalled();
      expect(audit.record).not.toHaveBeenCalled();
    });

    it('resolves a report of a comment with hide, through CommentsService', async () => {
      const { service, comments, reports, audit } = setup(
        ReportTargetType.Comment,
      );

      const result = await service.resolveReport(
        REPORT_ID.toString(),
        ReportAction.Hide,
        ADMIN,
      );

      expect(result.status).toBe(ReportStatus.Hidden);
      expect(comments.existsById).toHaveBeenCalledWith(COMMENT);
      expect(comments.setHidden).toHaveBeenCalledWith(COMMENT, true);
      expect(reports.resolveOpenOfTarget).toHaveBeenCalledWith(
        ReportTargetType.Comment,
        COMMENT,
        ReportStatus.Hidden,
        ADMIN,
        expect.any(Date),
      );
      expect(audit.record).toHaveBeenCalledWith({
        adminId: ADMIN,
        action: 'hide_content',
        targetType: 'comment',
        targetId: COMMENT,
        details: `report ${REPORT_ID.toString()}`,
      });
    });

    it('resolves a report of a comment with delete, through CommentsService', async () => {
      const { service, comments, uploads } = setup(ReportTargetType.Comment);

      const result = await service.resolveReport(
        REPORT_ID.toString(),
        ReportAction.Delete,
        ADMIN,
      );

      expect(result.status).toBe(ReportStatus.Deleted);
      expect(comments.removeByAdmin).toHaveBeenCalledWith(COMMENT);
      expect(uploads.deleteImage).not.toHaveBeenCalled();
    });
  });

  describe('hotel reviews (GEN-10)', () => {
    const REVIEW = TARGET.toString();

    it('shows a review to the admin in the hotel-bookings response shape, hidden or not', async () => {
      const { service, reviews, posts, comments } = setup();
      const review = { id: REVIEW, rating: 1, text: 'Rude staff' };
      reviews.findForAdmin.mockResolvedValue({ review, hidden: true });

      expect(
        await service.viewContent(ReportTargetType.Review, REVIEW),
      ).toEqual({
        type: ReportTargetType.Review,
        id: REVIEW,
        moderation: ContentModeration.Hidden,
        review,
      });
      expect(reviews.findForAdmin).toHaveBeenCalledWith(REVIEW);
      expect(posts.findForAdmin).not.toHaveBeenCalled();
      expect(comments.findForAdmin).not.toHaveBeenCalled();
    });

    it('shows a visible review as visible, and answers 404 "Review not found" for a missing one', async () => {
      const { service, reviews } = setup();
      reviews.findForAdmin.mockResolvedValueOnce({
        review: { id: REVIEW },
        hidden: false,
      });

      expect(
        (await service.viewContent(ReportTargetType.Review, REVIEW)).moderation,
      ).toBe(ContentModeration.Visible);
      await expect(
        service.viewContent(ReportTargetType.Review, REVIEW),
      ).rejects.toThrow(new NotFoundException('Review not found'));
    });

    it('hides a review through ReviewsService, resolves its open reports as hidden and audits it as a review', async () => {
      const { service, reviews, posts, reports, audit } = setup();

      expect(
        await service.moderateContent(
          ReportTargetType.Review,
          REVIEW,
          ContentModeration.Hidden,
          ADMIN,
        ),
      ).toEqual({
        type: ReportTargetType.Review,
        id: REVIEW,
        moderation: ContentModeration.Hidden,
      });
      expect(reviews.setHidden).toHaveBeenCalledWith(REVIEW, true);
      expect(posts.setHidden).not.toHaveBeenCalled();
      expect(reports.resolveOpenOfTarget).toHaveBeenCalledWith(
        ReportTargetType.Review,
        REVIEW,
        ReportStatus.Hidden,
        ADMIN,
        expect.any(Date),
      );
      expect(audit.record).toHaveBeenCalledWith({
        adminId: ADMIN,
        action: 'hide_content',
        targetType: 'review',
        targetId: REVIEW,
      });
    });

    it('shows a hidden review again, audits show_content and reopens no report', async () => {
      const { service, reviews, reports, audit } = setup();

      await service.moderateContent(
        ReportTargetType.Review,
        REVIEW,
        ContentModeration.Visible,
        ADMIN,
      );

      expect(reviews.setHidden).toHaveBeenCalledWith(REVIEW, false);
      expect(reports.resolveOpenOfTarget).not.toHaveBeenCalled();
      expect(audit.record).toHaveBeenCalledWith(
        expect.objectContaining({
          action: 'show_content',
          targetType: 'review',
        }),
      );
    });

    it('answers 409 when the review is already in that state, 404 when it does not exist, and audits nothing', async () => {
      const { service, reviews, audit } = setup();
      reviews.setHidden.mockResolvedValue(false);

      await expect(
        service.moderateContent(
          ReportTargetType.Review,
          REVIEW,
          ContentModeration.Hidden,
          ADMIN,
        ),
      ).rejects.toThrow(new ConflictException('The review is already hidden'));

      reviews.existsById.mockResolvedValue(false);
      await expect(
        service.moderateContent(
          ReportTargetType.Review,
          REVIEW,
          ContentModeration.Hidden,
          ADMIN,
        ),
      ).rejects.toThrow(new NotFoundException('Review not found'));
      expect(audit.record).not.toHaveBeenCalled();
    });

    it('deletes a review, resolves its open reports as deleted, audits it and deletes no image', async () => {
      const { service, reviews, reports, uploads, audit } = setup();

      await service.deleteContent(ReportTargetType.Review, REVIEW, ADMIN);

      expect(reviews.removeByAdmin).toHaveBeenCalledWith(REVIEW);
      expect(reports.resolveOpenOfTarget).toHaveBeenCalledWith(
        ReportTargetType.Review,
        REVIEW,
        ReportStatus.Deleted,
        ADMIN,
        expect.any(Date),
      );
      expect(audit.record).toHaveBeenCalledWith({
        adminId: ADMIN,
        action: 'delete_content',
        targetType: 'review',
        targetId: REVIEW,
      });
      expect(uploads.deleteImage).not.toHaveBeenCalled();
    });

    it('answers 404 for a review that does not exist, and records nothing', async () => {
      const { service, reviews, reports, audit } = setup();
      reviews.removeByAdmin.mockResolvedValue(false);

      await expect(
        service.deleteContent(ReportTargetType.Review, REVIEW, ADMIN),
      ).rejects.toThrow(new NotFoundException('Review not found'));
      expect(reports.resolveOpenOfTarget).not.toHaveBeenCalled();
      expect(audit.record).not.toHaveBeenCalled();
    });

    it('resolves a report of a review with hide, through ReviewsService, and audits it with the report', async () => {
      const { service, reviews, reports, audit } = setup(
        ReportTargetType.Review,
      );

      const result = await service.resolveReport(
        REPORT_ID.toString(),
        ReportAction.Hide,
        ADMIN,
      );

      expect(result.status).toBe(ReportStatus.Hidden);
      expect(reviews.existsById).toHaveBeenCalledWith(REVIEW);
      expect(reviews.setHidden).toHaveBeenCalledWith(REVIEW, true);
      expect(reports.resolveOpenOfTarget).toHaveBeenCalledWith(
        ReportTargetType.Review,
        REVIEW,
        ReportStatus.Hidden,
        ADMIN,
        expect.any(Date),
      );
      expect(audit.record).toHaveBeenCalledWith({
        adminId: ADMIN,
        action: 'hide_content',
        targetType: 'review',
        targetId: REVIEW,
        details: `report ${REPORT_ID.toString()}`,
      });
    });

    it('refuses to hide a reported review its author deleted since, and keeps the report open', async () => {
      const { service, reviews, reports } = setup(ReportTargetType.Review);
      reviews.existsById.mockResolvedValue(false);

      await expect(
        service.resolveReport(REPORT_ID.toString(), ReportAction.Hide, ADMIN),
      ).rejects.toThrow(
        new ConflictException(
          reportedContentGoneMessage(ReportTargetType.Review),
        ),
      );
      expect(reports.resolve).not.toHaveBeenCalled();
      expect(reviews.setHidden).not.toHaveBeenCalled();
    });

    it('resolves a report of a review with delete, through ReviewsService, with no image to delete', async () => {
      const { service, reviews, uploads } = setup(ReportTargetType.Review);

      const result = await service.resolveReport(
        REPORT_ID.toString(),
        ReportAction.Delete,
        ADMIN,
      );

      expect(result.status).toBe(ReportStatus.Deleted);
      expect(reviews.removeByAdmin).toHaveBeenCalledWith(REVIEW);
      expect(uploads.deleteImage).not.toHaveBeenCalled();
    });

    it('dismisses a report of a review and changes no review', async () => {
      const { service, reviews, audit } = setup(ReportTargetType.Review);

      const result = await service.resolveReport(
        REPORT_ID.toString(),
        ReportAction.Dismiss,
        ADMIN,
      );

      expect(result.status).toBe(ReportStatus.Dismissed);
      expect(reviews.setHidden).not.toHaveBeenCalled();
      expect(reviews.removeByAdmin).not.toHaveBeenCalled();
      expect(audit.record).toHaveBeenCalledWith(
        expect.objectContaining({
          action: 'dismiss_report',
          details: `review ${TARGET.toString()}`,
        }),
      );
    });
  });
});
