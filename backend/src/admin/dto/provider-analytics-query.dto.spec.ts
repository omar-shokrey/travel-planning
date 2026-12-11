import {
  type ArgumentMetadata,
  BadRequestException,
  ValidationPipe,
} from '@nestjs/common';
import type { FieldError } from '../../common/interfaces/error-response.interface';
import { validationExceptionFactory } from '../../common/pipes/validation-exception.factory';
import { BOOKING_RANGE_ORDER_MESSAGE } from '../admin-bookings.constants';
import { ProviderAnalyticsQueryDto } from './provider-analytics-query.dto';

// The same options as the global pipe in app.setup.ts.
const pipe = new ValidationPipe({
  transform: true,
  whitelist: true,
  forbidNonWhitelisted: true,
  exceptionFactory: validationExceptionFactory,
});
const metadata: ArgumentMetadata = {
  type: 'query',
  metatype: ProviderAnalyticsQueryDto,
};

const parse = (
  query: Record<string, unknown>,
): Promise<ProviderAnalyticsQueryDto> =>
  pipe.transform(query, metadata) as Promise<ProviderAnalyticsQueryDto>;

/** The errors of the pipe. Empty when the query is valid. */
async function errorsOf(query: Record<string, unknown>): Promise<FieldError[]> {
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

const invalidFields = async (query: Record<string, unknown>) =>
  [...new Set((await errorsOf(query)).map(({ field }) => field))].sort();

const PERIOD = { from: '2026-11-01', to: '2026-11-30' };

describe('ProviderAnalyticsQueryDto (BON-01)', () => {
  it('accepts a period, with the first page of 10 and both kinds', async () => {
    const dto = await parse(PERIOD);

    expect(dto).toBeInstanceOf(ProviderAnalyticsQueryDto);
    expect(dto).toMatchObject({ ...PERIOD, page: 1, limit: 10 });
    expect(dto.skip).toBe(0);
    expect(dto.type).toBeUndefined();
  });

  it('accepts a one-day period (from equals to)', async () => {
    expect(
      await invalidFields({ from: '2026-11-05', to: '2026-11-05' }),
    ).toEqual([]);
  });

  it.each(['flight', 'hotel'])('accepts type=%s', async (type) => {
    expect((await parse({ ...PERIOD, type })).type).toBe(type);
  });

  it('pages the providers', async () => {
    const dto = await parse({ ...PERIOD, page: '3', limit: '20' });

    expect(dto).toMatchObject({ page: 3, limit: 20 });
    expect(dto.skip).toBe(40);
  });

  describe('400', () => {
    it('without from and to', async () => {
      const errors = await errorsOf({});

      expect([...new Set(errors.map(({ field }) => field))].sort()).toEqual([
        'from',
        'to',
      ]);
      expect(errors.flatMap(({ messages }) => messages)).toEqual(
        expect.arrayContaining(['from is required', 'to is required']),
      );
    });

    it('without from', async () => {
      expect(await invalidFields({ to: PERIOD.to })).toEqual(['from']);
    });

    it('without to', async () => {
      expect(await invalidFields({ from: PERIOD.from })).toEqual(['to']);
    });

    it.each([
      ['a time part', '2026-11-01T00:00:00Z'],
      ['a day that does not exist', '2026-02-30'],
      ['another format', '01/11/2026'],
      ['an empty value', ''],
    ])('for a from with %s', async (_label, from) => {
      expect(await invalidFields({ ...PERIOD, from })).toEqual(['from']);
    });

    it.each([
      ['a time part', '2026-11-30T23:59:59Z'],
      ['a day that does not exist', '2026-11-31'],
    ])('for a to with %s', async (_label, to) => {
      expect(await invalidFields({ ...PERIOD, to })).toEqual(['to']);
    });

    it('when from is after to', async () => {
      const errors = await errorsOf({ from: '2026-12-01', to: '2026-11-30' });

      expect(errors).toEqual([
        expect.objectContaining({
          field: 'from',
          messages: [BOOKING_RANGE_ORDER_MESSAGE],
        }),
      ]);
    });

    it.each(['flight_change', 'airline', 'FLIGHT', ''])(
      'for type=%p',
      async (type) => {
        expect(await invalidFields({ ...PERIOD, type })).toEqual(['type']);
      },
    );

    it.each(['providerId', 'status', 'skip', 'currency'])(
      'for the unknown parameter %s',
      async (name) => {
        expect(await invalidFields({ ...PERIOD, [name]: 'x' })).toEqual([name]);
      },
    );

    it('for a page size over 50', async () => {
      expect(await invalidFields({ ...PERIOD, limit: '51' })).toEqual([
        'limit',
      ]);
    });
  });
});
