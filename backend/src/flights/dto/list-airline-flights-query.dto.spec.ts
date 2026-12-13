import {
  type ArgumentMetadata,
  BadRequestException,
  ValidationPipe,
} from '@nestjs/common';
import type { FieldError } from '../../common/interfaces/error-response.interface';
import { validationExceptionFactory } from '../../common/pipes/validation-exception.factory';
import { FlightStatus } from '../models/flight-status.enum';
import { ListAirlineFlightsQueryDto } from './list-airline-flights-query.dto';

// The same options as the global pipe in app.setup.ts.
const pipe = new ValidationPipe({
  transform: true,
  whitelist: true,
  forbidNonWhitelisted: true,
  exceptionFactory: validationExceptionFactory,
});
const metadata: ArgumentMetadata = {
  type: 'query',
  metatype: ListAirlineFlightsQueryDto,
};

const parse = (query: unknown): Promise<ListAirlineFlightsQueryDto> =>
  pipe.transform(query, metadata) as Promise<ListAirlineFlightsQueryDto>;

async function errorsOf(query: unknown): Promise<FieldError[]> {
  try {
    await parse(query);
    return [];
  } catch (error) {
    if (!(error instanceof BadRequestException)) {
      throw error;
    }
    return (error.getResponse() as { errors: FieldError[] }).errors;
  }
}

describe('ListAirlineFlightsQueryDto (FLT-05)', () => {
  it('has no status and reads page 1 of 10 when nothing is sent', async () => {
    const dto = await parse({});

    expect(dto).toBeInstanceOf(ListAirlineFlightsQueryDto);
    expect(dto.status).toBeUndefined();
    expect([dto.page, dto.limit, dto.skip]).toEqual([1, 10, 0]);
  });

  it.each(Object.values(FlightStatus))(
    'accepts the status %s',
    async (status) => {
      expect((await parse({ status })).status).toBe(status);
    },
  );

  it.each(['foo', 'Scheduled', ''])(
    'refuses the status %p and names the allowed ones',
    async (status) => {
      expect(await errorsOf({ status })).toEqual([
        {
          field: 'status',
          messages: ['status must be one of: scheduled, cancelled, departed'],
        },
      ]);
    },
  );

  it('refuses a repeated status', async () => {
    const errors = await errorsOf({ status: ['scheduled', 'cancelled'] });

    expect(errors.map(({ field }) => field)).toEqual(['status']);
  });

  it('reads page and limit from the query string', async () => {
    const dto = await parse({ page: '3', limit: '20' });

    expect([dto.page, dto.limit, dto.skip]).toEqual([3, 20, 40]);
  });

  it.each(['airlineId', 'skip', 'sortBy'])(
    'refuses the parameter %s, which the list does not have',
    async (field) => {
      const errors = await errorsOf({ [field]: '1' });

      expect(errors.map((error) => error.field)).toEqual([field]);
    },
  );
});
