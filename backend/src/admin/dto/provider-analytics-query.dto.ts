import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsDefined, IsIn, IsOptional } from 'class-validator';
import { PaginationQueryDto } from '../../common/dto/pagination-query.dto';
import { IsDateOnly } from '../../hotels/dto/date-only.validators';
import {
  BOOKING_KINDS,
  type BookingKind,
} from '../../payments/enums/booking-type.enum';
import { IsNotAfterTo } from './date-range.validators';

/**
 * `GET /api/admin/analytics/providers?from=2026-11-01&to=2026-11-30&type=flight&page=1&limit=10`
 * (BON-01, GEN-05). `from` and `to` are required: the days the bookings were
 * made (`createdAt`, UTC), both included. `page` and `limit` page the
 * provider list; the totals always cover the whole period.
 */
export class ProviderAnalyticsQueryDto extends PaginationQueryDto {
  @ApiProperty({
    description:
      'The first day of the period (UTC), YYYY-MM-DD. A booking belongs to the period by the day it was made (createdAt), not by its travel dates.',
    example: '2026-11-01',
  })
  @IsDefined({ message: 'from is required' })
  @IsDateOnly('from')
  @IsNotAfterTo()
  from: string;

  @ApiProperty({
    description:
      'The last day of the period (UTC), YYYY-MM-DD, the whole day included. Not before from.',
    example: '2026-11-30',
  })
  @IsDefined({ message: 'to is required' })
  @IsDateOnly('to')
  to: string;

  @ApiPropertyOptional({
    description:
      'Only airlines (`flight`) or only hotels (`hotel`). Without it, both.',
    enum: BOOKING_KINDS,
    enumName: 'BookingKind',
  })
  @IsOptional()
  // A flight change (FLT-27) is not a booking: `flight_change` is 400.
  @IsIn(BOOKING_KINDS, {
    message: `type must be one of the following values: ${BOOKING_KINDS.join(', ')}`,
  })
  type?: BookingKind;
}
