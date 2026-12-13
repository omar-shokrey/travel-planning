import {
  ConflictException,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { AuditService } from '../audit/audit.service';
import { AuditAction } from '../audit/enums/audit-action.enum';
import { AuditTargetType } from '../audit/enums/audit-target-type.enum';
import { CommentsService } from '../blog/comments.service';
import { CommentModeration } from '../blog/models/comment-moderation.enum';
import { PostsService } from '../blog/posts.service';
import {
  paginate,
  type PaginatedResponse,
} from '../common/dto/paginated-response.dto';
import { ReviewModeration } from '../hotel-bookings/enums/review-moderation.enum';
import { ReviewsService } from '../hotel-bookings/reviews.service';
import { ItinerariesService } from '../itineraries/itineraries.service';
import type { AdminReportResponseDto } from '../reports/dto/admin-report-response.dto';
import {
  REPORT_ACTION_STATUS,
  ReportAction,
} from '../reports/enums/report-action.enum';
import { ReportStatus } from '../reports/enums/report-status.enum';
import { ReportTargetType } from '../reports/enums/report-target-type.enum';
import { toAdminReportResponse } from '../reports/mappers/report.mapper';
import { ReportsService } from '../reports/reports.service';
import { UploadsService } from '../uploads/uploads.service';
import {
  alreadyModeratedMessage,
  CONTENT_NOT_FOUND_MESSAGE,
  REPORT_ALREADY_RESOLVED_MESSAGE,
  reportedContentGoneMessage,
} from './admin-moderation.constants';
import type { AdminContentResponseDto } from './dto/admin-content-response.dto';
import type { ContentModerationResponseDto } from './dto/content-moderation-response.dto';
import type { ListReportsQueryDto } from './dto/list-reports-query.dto';
import { ContentModeration } from './enums/content-moderation.enum';

/** The audit target type (GEN-07) of each kind of reported content. */
const CONTENT_AUDIT_TARGET: Record<ReportTargetType, AuditTargetType> = {
  [ReportTargetType.Post]: AuditTargetType.Post,
  [ReportTargetType.Itinerary]: AuditTargetType.Itinerary,
  [ReportTargetType.Comment]: AuditTargetType.Comment,
  [ReportTargetType.Review]: AuditTargetType.Review,
};

/**
 * GEN-10: the admin's report queue and content moderation. The reports belong
 * to `ReportsService`, the posts to `PostsService`, the comments to
 * `CommentsService`, the hotel reviews to `ReviewsService` and the itineraries
 * to `ItinerariesService`; this service only decides what happens, in which
 * order, and maps the answers.
 */
@Injectable()
export class AdminModerationService {
  private readonly logger = new Logger(AdminModerationService.name);

  constructor(
    private readonly reports: ReportsService,
    private readonly posts: PostsService,
    private readonly itineraries: ItinerariesService,
    private readonly uploads: UploadsService,
    private readonly audit: AuditService,
    private readonly comments: CommentsService,
    private readonly reviews: ReviewsService,
  ) {}

  /** GEN-10: one page of reports, open ones by default, oldest first. */
  async listReports(
    query: ListReportsQueryDto,
  ): Promise<PaginatedResponse<AdminReportResponseDto>> {
    const { items, total } = await this.reports.listForAdmin(
      { status: query.status, targetType: query.targetType },
      { skip: query.skip, limit: query.limit },
    );
    return paginate(items.map(toAdminReportResponse), total, query);
  }

  /**
   * GEN-10: resolves an open report by dismissing it, hiding its content or
   * deleting its content.
   *
   * The report is claimed first, with a conditional update that only an open
   * report passes, and the content changes only after that. So of two admins
   * at the same moment only one acts, and the other gets 409 without touching
   * the content. Hiding or deleting then resolves the other open reports of
   * the same content with the same status, because the content they point at
   * has changed; dismissing affects this report only.
   */
  async resolveReport(
    id: string,
    action: ReportAction,
    adminId: string,
  ): Promise<AdminReportResponseDto> {
    const report = await this.reports.findEntityOrThrow(id);
    if (report.status !== ReportStatus.Open) {
      throw new ConflictException(REPORT_ALREADY_RESOLVED_MESSAGE);
    }
    const { targetType } = report;
    const targetId = report.targetId.toString();

    // Content that its author deleted since cannot be hidden. The report
    // stays open, so the admin can dismiss it or delete it instead.
    if (
      action === ReportAction.Hide &&
      !(await this.contentExists(targetType, targetId))
    ) {
      throw new ConflictException(reportedContentGoneMessage(targetType));
    }

    const status = REPORT_ACTION_STATUS[action];
    const resolvedAt = new Date();
    const resolved = await this.reports.resolve(
      id,
      status,
      adminId,
      resolvedAt,
    );
    if (!resolved) {
      throw new ConflictException(REPORT_ALREADY_RESOLVED_MESSAGE);
    }

    if (action === ReportAction.Dismiss) {
      // GEN-07: the report is the target; the note names what it was about.
      await this.audit.record({
        adminId,
        action: AuditAction.DismissReport,
        targetType: AuditTargetType.Report,
        targetId: id,
        details: `${targetType} ${targetId}`,
      });
      return toAdminReportResponse(resolved);
    }
    let images: string[] = [];
    let result = resolved;
    let finalStatus = status;
    // True when the content was already deleted by its author: the report is
    // closed, but the admin changed no content, so nothing is audited.
    let contentGone = false;
    if (action === ReportAction.Hide) {
      // False when it was already hidden: the goal holds, so that is fine.
      // False and missing: its author deleted it after the check above, so
      // the report is closed as `deleted`, like a delete of gone content.
      const changed = await this.setHidden(targetType, targetId, true);
      if (!changed && !(await this.contentExists(targetType, targetId))) {
        contentGone = true;
        finalStatus = ReportStatus.Deleted;
        result =
          (await this.reports.changeResolvedStatus(
            id,
            ReportStatus.Hidden,
            ReportStatus.Deleted,
          )) ?? resolved;
      }
    } else {
      // Null when it is already gone: deleting is idempotent.
      const removed = await this.removeContent(targetType, targetId);
      contentGone = removed === null;
      images = removed ?? [];
    }
    await this.reports.resolveOpenOfTarget(
      targetType,
      targetId,
      finalStatus,
      adminId,
      resolvedAt,
    );
    if (!contentGone) {
      // GEN-07: the content is the target; the note names the report.
      await this.audit.record({
        adminId,
        action:
          action === ReportAction.Hide
            ? AuditAction.HideContent
            : AuditAction.DeleteContent,
        targetType: CONTENT_AUDIT_TARGET[targetType],
        targetId,
        details: `report ${id}`,
      });
    }
    await this.deleteImages(images);
    return toAdminReportResponse(result);
  }

  /**
   * GEN-10: any post, comment, hotel review or itinerary as the admin sees it,
   * hidden or not ("hidden content is visible only to its author and admins"),
   * so the admin can read reported content before resolving the report. 404
   * when it does not exist.
   */
  async viewContent(
    type: ReportTargetType,
    id: string,
  ): Promise<AdminContentResponseDto> {
    const found = await this.findContentForAdmin(type, id);
    if (!found) {
      throw new NotFoundException(CONTENT_NOT_FOUND_MESSAGE[type]);
    }
    return {
      type,
      id,
      moderation: found.hidden
        ? ContentModeration.Hidden
        : ContentModeration.Visible,
      ...found.content,
    };
  }

  /**
   * GEN-10: hides a post, a comment, a hotel review or an itinerary directly,
   * or shows it again. 404 when it does not exist, 409 when it already has
   * that state. Hiding also resolves its open reports as `hidden`. Showing it
   * again does not reopen reports that were already resolved.
   */
  async moderateContent(
    type: ReportTargetType,
    id: string,
    moderation: ContentModeration,
    adminId: string,
  ): Promise<ContentModerationResponseDto> {
    const hidden = moderation === ContentModeration.Hidden;
    const changed = await this.setHidden(type, id, hidden);
    if (!changed) {
      if (!(await this.contentExists(type, id))) {
        throw new NotFoundException(CONTENT_NOT_FOUND_MESSAGE[type]);
      }
      throw new ConflictException(alreadyModeratedMessage(type, moderation));
    }
    if (hidden) {
      await this.reports.resolveOpenOfTarget(
        type,
        id,
        ReportStatus.Hidden,
        adminId,
        new Date(),
      );
    }
    await this.audit.record({
      adminId,
      action: hidden ? AuditAction.HideContent : AuditAction.ShowContent,
      targetType: CONTENT_AUDIT_TARGET[type],
      targetId: id,
    });
    return { type, id, moderation };
  }

  /**
   * GEN-10: deletes a post, a comment, a hotel review or an itinerary
   * directly, with its image files (a comment and a review have none). 404
   * when it does not exist. Its open reports are resolved as `deleted`; every
   * report stays in the collection as history.
   */
  async deleteContent(
    type: ReportTargetType,
    id: string,
    adminId: string,
  ): Promise<void> {
    const images = await this.removeContent(type, id);
    if (images === null) {
      throw new NotFoundException(CONTENT_NOT_FOUND_MESSAGE[type]);
    }
    await this.reports.resolveOpenOfTarget(
      type,
      id,
      ReportStatus.Deleted,
      adminId,
      new Date(),
    );
    await this.audit.record({
      adminId,
      action: AuditAction.DeleteContent,
      targetType: CONTENT_AUDIT_TARGET[type],
      targetId: id,
    });
    await this.deleteImages(images);
  }

  /** The content in its own module's response shape, or null. */
  private async findContentForAdmin(
    type: ReportTargetType,
    id: string,
  ): Promise<{
    hidden: boolean;
    content: Pick<
      AdminContentResponseDto,
      'post' | 'comment' | 'review' | 'itinerary'
    >;
  } | null> {
    switch (type) {
      case ReportTargetType.Post: {
        const found = await this.posts.findForAdmin(id);
        return found && { hidden: found.hidden, content: { post: found.post } };
      }
      case ReportTargetType.Comment: {
        const comment = await this.comments.findForAdmin(id);
        return (
          comment && {
            hidden: comment.moderation === CommentModeration.Hidden,
            content: { comment },
          }
        );
      }
      case ReportTargetType.Review: {
        const review = await this.reviews.findForAdmin(id);
        return (
          review && {
            hidden: review.moderation === ReviewModeration.Hidden,
            content: { review },
          }
        );
      }
      case ReportTargetType.Itinerary: {
        const found = await this.itineraries.findForAdmin(id);
        return (
          found && {
            hidden: found.hidden,
            content: { itinerary: found.itinerary },
          }
        );
      }
    }
  }

  private contentExists(type: ReportTargetType, id: string): Promise<boolean> {
    switch (type) {
      case ReportTargetType.Post:
        return this.posts.existsById(id);
      case ReportTargetType.Comment:
        return this.comments.existsById(id);
      case ReportTargetType.Review:
        return this.reviews.existsById(id);
      case ReportTargetType.Itinerary:
        return this.itineraries.existsById(id);
    }
  }

  /** False when nothing changed: missing, or already in that state. */
  private setHidden(
    type: ReportTargetType,
    id: string,
    hidden: boolean,
  ): Promise<boolean> {
    switch (type) {
      case ReportTargetType.Post:
        return this.posts.setHidden(id, hidden);
      case ReportTargetType.Comment:
        // Also keeps the post's `commentCount` to its visible comments.
        return this.comments.setHidden(id, hidden);
      case ReportTargetType.Review:
        // Also recomputes the hotel's rating from its visible reviews.
        return this.reviews.setHidden(id, hidden);
      case ReportTargetType.Itinerary:
        return this.itineraries.setHidden(id, hidden);
    }
  }

  /** The image files to delete, or null when the content did not exist. */
  private async removeContent(
    type: ReportTargetType,
    id: string,
  ): Promise<string[] | null> {
    switch (type) {
      case ReportTargetType.Post:
        return this.posts.removeByAdmin(id);
      case ReportTargetType.Comment:
        // A comment has no images.
        return (await this.comments.removeByAdmin(id)) ? [] : null;
      case ReportTargetType.Review:
        // A review has no images. Also recomputes the hotel's rating.
        return (await this.reviews.removeByAdmin(id)) ? [] : null;
      case ReportTargetType.Itinerary:
        return this.itineraries.removeByAdmin(id);
    }
  }

  /**
   * Deletes the image files of deleted content (GEN-08). It runs last and
   * never throws: the content is already gone, so a file that cannot be
   * removed is logged (the count only) instead of failing the request.
   */
  private async deleteImages(images: string[]): Promise<void> {
    const results = await Promise.allSettled(
      images.map((image) => this.uploads.deleteImage(image)),
    );
    const failed = results.filter(
      (result) => result.status === 'rejected',
    ).length;
    if (failed > 0) {
      this.logger.warn(
        `Could not delete ${failed} image file(s) of deleted content`,
      );
    }
  }
}
