import { RequestMethod } from '@nestjs/common';
import {
  METHOD_METADATA,
  PATH_METADATA,
  ROUTE_ARGS_METADATA,
} from '@nestjs/common/constants';
import { Reflector } from '@nestjs/core';
import { IS_PUBLIC_KEY } from '../common/decorators/public.decorator';
import { ROLES_KEY } from '../common/decorators/roles.decorator';
import { Role } from '../common/enums/role.enum';
import { ParseObjectIdPipe } from '../common/pipes/parse-object-id.pipe';
import { AirlineFlightsController } from './airline-flights.controller';
import type { AirlineFlightsService } from './airline-flights.service';
import { ListAirlineFlightsQueryDto } from './dto/list-airline-flights-query.dto';

const handler = AirlineFlightsController.prototype.list;

describe('AirlineFlightsController (FLT-05, FLT-06)', () => {
  it('gives the service the airline id, the logged-in user and the query, and returns its answer', async () => {
    const page = { items: [], meta: {} };
    const service = { list: jest.fn().mockResolvedValue(page) };
    const controller = new AirlineFlightsController(
      service as unknown as AirlineFlightsService,
    );
    const query = new ListAirlineFlightsQueryDto();

    await expect(
      controller.list('airline-1', query, 'moderator-1'),
    ).resolves.toBe(page);
    expect(service.list).toHaveBeenCalledWith(
      'airline-1',
      'moderator-1',
      query,
    );
  });

  it('is GET /airlines/:id/flights', () => {
    expect(Reflect.getMetadata(PATH_METADATA, AirlineFlightsController)).toBe(
      'airlines',
    );
    expect(Reflect.getMetadata(PATH_METADATA, handler)).toBe(':id/flights');
    expect(Reflect.getMetadata(METHOD_METADATA, handler)).toBe(
      RequestMethod.GET,
    );
  });

  it('needs a login and is open to airline moderators only', () => {
    const reflector = new Reflector();

    expect(reflector.get(IS_PUBLIC_KEY, handler)).toBeUndefined();
    expect(reflector.get(ROLES_KEY, handler)).toEqual([Role.AirlineModerator]);
  });

  it('refuses an airline id that is not an ObjectId (ParseObjectIdPipe)', () => {
    const args = Object.values(
      Reflect.getMetadata(
        ROUTE_ARGS_METADATA,
        AirlineFlightsController,
        'list',
      ) as Record<string, { data?: unknown; pipes: unknown[] }>,
    );

    expect(
      args.filter(({ pipes }) => pipes.includes(ParseObjectIdPipe)),
    ).toEqual([expect.objectContaining({ data: 'id' })]);
  });
});
