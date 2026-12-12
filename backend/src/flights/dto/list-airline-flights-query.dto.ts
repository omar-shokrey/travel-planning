import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsEnum, IsOptional } from 'class-validator';
import { PaginationQueryDto } from '../../common/dto/pagination-query.dto';
import { FlightStatus } from '../models/flight-status.enum';

/**
 * The flights of one airline, for its moderator (FLT-05, FLT-06): an optional
 * status and the page (GEN-05). Any other parameter answers 400.
 */
export class ListAirlineFlightsQueryDto extends PaginationQueryDto {
  // No `example`: Swagger UI's "Try it out" would send it and filter every list.
  @ApiPropertyOptional({
    enum: FlightStatus,
    enumName: 'FlightStatus',
    description:
      'Only the flights with this status now (FLT-30): a flight whose departure time has passed is `departed`, not `scheduled`, and a cancelled flight stays `cancelled`. Leave it out for every flight.',
  })
  @IsOptional()
  @IsEnum(FlightStatus, {
    message: `status must be one of: ${Object.values(FlightStatus).join(', ')}`,
  })
  status?: FlightStatus;
}
