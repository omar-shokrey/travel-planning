import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { ProviderType } from '../../common/enums/provider-type.enum';

/**
 * One airline or hotel of the admin provider list (ACC-15, ACC-13). One shape
 * for both kinds: an airline adds its code, a hotel its city and country. It
 * does not extend `ProviderStatusResponseDto`, the answer of the deactivate
 * and reactivate routes, so either can change without the other.
 */
export class ProviderListItemResponseDto {
  @ApiProperty({
    enum: ProviderType,
    enumName: 'ProviderType',
    example: ProviderType.Hotel,
  })
  type: ProviderType;

  @ApiProperty({
    description:
      'The id to link a moderator to it (`providerId`), or to deactivate or reactivate it',
    example: '6740f1c2a4b5c6d7e8f90abc',
  })
  id: string;

  @ApiProperty({ example: 'Nile View Hotel' })
  name: string;

  @ApiProperty({
    description:
      'false: deactivated, so hidden from search and cannot be booked; existing confirmed bookings remain valid',
    example: true,
  })
  active: boolean;

  @ApiPropertyOptional({
    description: 'The airline code. Airlines only; left out for a hotel.',
    example: 'MS',
  })
  code?: string;

  @ApiPropertyOptional({
    description:
      'The id of the city of the hotel. Hotels only; left out for an airline.',
    example: 'city_001',
  })
  cityId?: string;

  @ApiPropertyOptional({
    description:
      'The country code of the hotel. Hotels only; left out for an airline.',
    example: 'EG',
  })
  countryCode?: string;
}
