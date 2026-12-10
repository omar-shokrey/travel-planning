import { ApiProperty } from '@nestjs/swagger';
import { PaginationMeta } from '../../common/dto/paginated-response.dto';
import { ProviderType } from '../../common/enums/provider-type.enum';

/** Bookings and money of a period (BON-01). Money: whole minor units. */
export class AnalyticsFiguresDto {
  @ApiProperty({
    description:
      'Paid bookings made in the period: confirmed, completed and cancelled (pending_payment and expired are not counted). The cancelled ones are included.',
    example: 12,
  })
  bookings: number;

  @ApiProperty({
    description: 'How many of `bookings` were cancelled',
    example: 2,
  })
  cancelled: number;

  @ApiProperty({
    description:
      'Minor units: the succeeded payments of these bookings, plus the succeeded fare-difference payments of their flight changes (FLT-27)',
    example: 540000,
  })
  grossRevenue: number;

  @ApiProperty({
    description:
      'Minor units: the completed (`refunded`) refunds of these bookings and of their flight changes. Pending and failed refunds are not subtracted.',
    example: 45000,
  })
  refunded: number;

  @ApiProperty({
    description: 'Minor units: `grossRevenue - refunded`',
    example: 495000,
  })
  netRevenue: number;
}

/**
 * The totals of the whole period. `bookings` counts each booking once, even
 * a flight booking with two airlines.
 */
export class AnalyticsTotalsDto extends AnalyticsFiguresDto {}

/** One airline or hotel of the period (BON-01). */
export class ProviderAnalyticsDto extends AnalyticsFiguresDto {
  @ApiProperty({ enum: ProviderType, example: ProviderType.Airline })
  providerType: ProviderType;

  @ApiProperty({ example: '6740f1c2a4b5c6d7e8f90abc' })
  providerId: string;

  @ApiProperty({
    description: 'The name, or `(unknown)` if the record no longer exists',
    example: 'Nile Air',
  })
  name: string;

  @ApiProperty({
    description:
      'Whether the provider is active now (ACC-15); null if the record no longer exists',
    type: Boolean,
    nullable: true,
    example: true,
  })
  active: boolean | null;
}

/** One page of the providers (GEN-05). */
export class ProviderAnalyticsPageDto {
  @ApiProperty({ type: [ProviderAnalyticsDto] })
  items: ProviderAnalyticsDto[];

  @ApiProperty({ type: PaginationMeta })
  meta: PaginationMeta;
}

/** The answer of `GET /api/admin/analytics/providers` (BON-01). */
export class ProviderAnalyticsResponseDto {
  @ApiProperty({
    description: 'The first day, YYYY-MM-DD',
    example: '2026-11-01',
  })
  from: string;

  @ApiProperty({
    description: 'The last day, YYYY-MM-DD',
    example: '2026-11-30',
  })
  to: string;

  @ApiProperty({
    description: 'The platform currency of every amount (PAY-04)',
    example: 'USD',
  })
  currency: string;

  @ApiProperty({ type: AnalyticsTotalsDto })
  totals: AnalyticsTotalsDto;

  @ApiProperty({
    type: ProviderAnalyticsPageDto,
    description:
      'The airlines and hotels with a counted booking or money in the period, by `netRevenue` (highest first), then `name`, then `providerId`. 10 per page by default (GEN-05).',
  })
  providers: ProviderAnalyticsPageDto;
}
