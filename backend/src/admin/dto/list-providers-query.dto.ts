import { ApiPropertyOptional } from '@nestjs/swagger';
import { Transform, type TransformFnParams } from 'class-transformer';
import {
  IsBoolean,
  IsEnum,
  IsOptional,
  IsString,
  MaxLength,
} from 'class-validator';
import { PaginationQueryDto } from '../../common/dto/pagination-query.dto';
import { ProviderType } from '../../common/enums/provider-type.enum';
import {
  PROVIDER_ACTIVE_MESSAGE,
  PROVIDER_SEARCH_MAX_LENGTH,
} from '../admin.constants';

/**
 * Reads `true` and `false` from the query string. Not `@Type(() => Boolean)`,
 * which turns the text "false" into `true`. Anything else is left for
 * @IsBoolean() to reject.
 */
const toBoolean = ({ value }: TransformFnParams): unknown => {
  if (value === 'true') return true;
  if (value === 'false') return false;
  return value;
};

/** Trims the search. A blank search means no search. Anything that is not a text is left for @IsString() to reject. */
const trimToUndefined = ({ value }: TransformFnParams): unknown => {
  if (typeof value !== 'string') {
    return value;
  }
  const trimmed = value.trim();
  return trimmed === '' ? undefined : trimmed;
};

/**
 * `GET /api/admin/providers?page=1&limit=10&type=airline&active=false&search=nile`
 * (ACC-15, GEN-05). Every filter is optional; together they must all match.
 */
export class ListProvidersQueryDto extends PaginationQueryDto {
  @ApiPropertyOptional({
    description: 'Only airlines or only hotels',
    enum: ProviderType,
    enumName: 'ProviderType',
  })
  @IsOptional()
  @IsEnum(ProviderType)
  type?: ProviderType;

  @ApiPropertyOptional({
    description:
      'true: only active providers; false: only deactivated ones. Leave it out for both.',
    type: Boolean,
  })
  @IsOptional()
  @Transform(toBoolean)
  @IsBoolean({ message: PROVIDER_ACTIVE_MESSAGE })
  active?: boolean;

  @ApiPropertyOptional({
    description:
      'Part of the name, or of the code of an airline, in any letter case. Outer spaces are ignored.',
    example: 'nile',
    maxLength: PROVIDER_SEARCH_MAX_LENGTH,
  })
  @IsOptional()
  @Transform(trimToUndefined)
  @IsString()
  @MaxLength(PROVIDER_SEARCH_MAX_LENGTH)
  search?: string;
}
