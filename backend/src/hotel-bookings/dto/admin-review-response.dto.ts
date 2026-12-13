import { ApiProperty } from '@nestjs/swagger';
import { ReviewModeration } from '../enums/review-moderation.enum';
import { ReviewResponseDto } from './review-response.dto';

/**
 * GEN-10: a review as an admin sees it: the fields its author sees, plus who
 * wrote it and whether it is hidden. Only the admin module returns it; the
 * author's own answers (`ReviewResponseDto`) never have these two fields.
 */
export class AdminReviewResponseDto extends ReviewResponseDto {
  @ApiProperty({
    description: 'The user who wrote the review',
    example: '6740f1c2a4b5c6d7e8f90789',
  })
  authorId: string;

  @ApiProperty({
    enum: ReviewModeration,
    enumName: 'ReviewModeration',
    description: 'GEN-10: `hidden` when an admin hid the review',
    example: ReviewModeration.Visible,
  })
  moderation: ReviewModeration;
}
