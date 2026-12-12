import { Controller, Get, Param, Query } from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiCookieAuth,
  ApiForbiddenResponse,
  ApiNotFoundResponse,
  ApiOperation,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { ApiPaginatedResponse } from '../common/decorators/api-paginated-response.decorator';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { Roles } from '../common/decorators/roles.decorator';
import type { PaginatedResponse } from '../common/dto/paginated-response.dto';
import { Role } from '../common/enums/role.enum';
import { ParseObjectIdPipe } from '../common/pipes/parse-object-id.pipe';
import { AirlineFlightsService } from './airline-flights.service';
import { FlightResponseDto } from './dto/flight-response.dto';
import { ListAirlineFlightsQueryDto } from './dto/list-airline-flights-query.dto';
import { FOREIGN_AIRLINE_FLIGHTS_MESSAGE } from './flights.constants';

/** FLT-05, FLT-06: the flights an airline moderator manages. */
@ApiTags('Airlines')
@ApiCookieAuth()
@Controller('airlines')
export class AirlineFlightsController {
  constructor(private readonly airlineFlights: AirlineFlightsService) {}

  @Get(':id/flights')
  @Roles(Role.AirlineModerator)
  @ApiOperation({
    summary: 'List the flights of my airline (FLT-05, FLT-06)',
    description: [
      'The airline moderator assigned to this airline only. Every flight of the airline, or only those with the `status` asked for, 10 per page by default (GEN-05). Upcoming flights come first, soonest first; then the past ones, latest first. A cancelled flight is placed by its departure time like any other.',
      '`departed` is computed, not stored (FLT-30): once its departure time has passed, a scheduled flight is listed as `departed` and no longer as `scheduled`; a cancelled flight stays `cancelled`. Each flight has its local times (GEN-06) and, per cabin, `totalSeats` and `availableSeats` (total - booked - held).',
    ].join('\n\n'),
  })
  @ApiPaginatedResponse(FlightResponseDto)
  @ApiBadRequestResponse({
    description:
      'The airline id is not a valid id, `status` is not one of scheduled, cancelled or departed, `page` or `limit` is out of range, or a parameter is not allowed',
  })
  @ApiUnauthorizedResponse({ description: 'Not logged in' })
  @ApiForbiddenResponse({
    description: `Not an airline moderator, "You are not assigned to an airline", or "${FOREIGN_AIRLINE_FLIGHTS_MESSAGE}" (also for an id that no airline has)`,
  })
  @ApiNotFoundResponse({
    description:
      '"Airline not found": the airline the moderator is assigned to no longer exists',
  })
  list(
    @Param('id', ParseObjectIdPipe) id: string,
    @Query() query: ListAirlineFlightsQueryDto,
    @CurrentUser('id') userId: string,
  ): Promise<PaginatedResponse<FlightResponseDto>> {
    return this.airlineFlights.list(id, userId, query);
  }
}
