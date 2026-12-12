import {
  type ArgumentMetadata,
  BadRequestException,
  ValidationPipe,
} from '@nestjs/common';
import { ProviderType } from '../../common/enums/provider-type.enum';
import type { FieldError } from '../../common/interfaces/error-response.interface';
import { validationExceptionFactory } from '../../common/pipes/validation-exception.factory';
import {
  PROVIDER_ACTIVE_MESSAGE,
  PROVIDER_SEARCH_MAX_LENGTH,
} from '../admin.constants';
import { ListProvidersQueryDto } from './list-providers-query.dto';

// The same options as the global pipe in app.setup.ts.
const pipe = new ValidationPipe({
  transform: true,
  whitelist: true,
  forbidNonWhitelisted: true,
  exceptionFactory: validationExceptionFactory,
});
const metadata: ArgumentMetadata = {
  type: 'query',
  metatype: ListProvidersQueryDto,
};

const parse = (
  query: Record<string, unknown>,
): Promise<ListProvidersQueryDto> =>
  pipe.transform(query, metadata) as Promise<ListProvidersQueryDto>;

/** The errors the pipe answers. Empty when the query is valid. */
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

describe('ListProvidersQueryDto (ACC-15)', () => {
  it('lists the first page of 10 with no search and no filter by default', async () => {
    const dto = await parse({});

    expect(dto).toBeInstanceOf(ListProvidersQueryDto);
    expect(dto).toMatchObject({ page: 1, limit: 10 });
    expect(dto.type).toBeUndefined();
    expect(dto.active).toBeUndefined();
    expect(dto.search).toBeUndefined();
  });

  it('reads the page, the type and the search from the query string', async () => {
    const dto = await parse({
      page: '2',
      limit: '20',
      type: 'airline',
      search: 'nile',
    });

    expect(dto).toMatchObject({
      page: 2,
      limit: 20,
      type: ProviderType.Airline,
      search: 'nile',
    });
  });

  it.each([
    ['true', true],
    ['false', false],
  ])('reads active=%s as the boolean', async (sent, expected) => {
    expect((await parse({ active: sent })).active).toBe(expected);
  });

  it.each(['yes', 'maybe', '1', '0', 'TRUE', '', ['true', 'false']])(
    'rejects active=%j',
    async (sent) => {
      expect(await errorsOf({ active: sent })).toEqual([
        { field: 'active', messages: [PROVIDER_ACTIVE_MESSAGE] },
      ]);
    },
  );

  it('trims the search, and treats a blank search as no search', async () => {
    expect((await parse({ search: '  Nile Air ' })).search).toBe('Nile Air');
    expect((await parse({ search: '   ' })).search).toBeUndefined();
  });

  it('accepts a search of the longest length', async () => {
    const search = 'a'.repeat(PROVIDER_SEARCH_MAX_LENGTH);

    expect((await parse({ search })).search).toBe(search);
  });

  it.each([
    ['a type that does not exist', { type: 'train' }, ['type']],
    [
      'a search longer than the limit',
      { search: 'a'.repeat(PROVIDER_SEARCH_MAX_LENGTH + 1) },
      ['search'],
    ],
    ['two searches', { search: ['a', 'b'] }, ['search']],
    ['a page size over 50', { limit: '51' }, ['limit']],
    ['a parameter that is not allowed', { sort: 'name' }, ['sort']],
  ] as [string, Record<string, unknown>, string[]][])(
    'rejects %s',
    async (_name, query, fields) => {
      expect((await errorsOf(query)).map(({ field }) => field)).toEqual(fields);
    },
  );
});
