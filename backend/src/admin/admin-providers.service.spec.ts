import { Types, type Model, type PipelineStage } from 'mongoose';
import { ProviderType } from '../common/enums/provider-type.enum';
import type { Airline } from '../flights/models/airline.schema';
import type { Hotel } from '../hotels/models/hotel.schema';
import {
  AdminProvidersService,
  PROVIDER_LIST_COLLATION,
  type ProviderListFacet,
} from './admin-providers.service';
import { ListProvidersQueryDto } from './dto/list-providers-query.dto';

const airlineId = new Types.ObjectId();
const hotelId = new Types.ObjectId();

const airlineRow = {
  _id: airlineId,
  type: ProviderType.Airline as const,
  name: 'EgyptAir',
  active: true,
  code: 'MS',
};
const hotelRow = {
  _id: hotelId,
  type: ProviderType.Hotel as const,
  name: 'Nile View Hotel',
  active: false,
  cityId: 'city_001',
  countryCode: 'EG',
};

const empty: ProviderListFacet = { items: [], total: [] };

/** A model whose `aggregate().collation().exec()` answers `result`. */
function aggregateModel(result: ProviderListFacet[], collectionName: string) {
  const chain = {
    collation: jest.fn().mockReturnThis(),
    exec: jest.fn().mockResolvedValue(result),
  };
  return {
    aggregate: jest.fn((_pipeline: PipelineStage[]) => chain),
    collection: { collectionName },
    chain,
  };
}

function setup(result: ProviderListFacet[] = [empty]) {
  const airlines = aggregateModel(result, 'airlines');
  const hotels = aggregateModel(result, 'hotels');
  const service = new AdminProvidersService(
    airlines as unknown as Model<Airline>,
    hotels as unknown as Model<Hotel>,
  );
  return { airlines, hotels, service };
}

const queryOf = (
  fields: Partial<ListProvidersQueryDto> = {},
): ListProvidersQueryDto => Object.assign(new ListProvidersQueryDto(), fields);

const airlineProject = {
  $project: { name: 1, active: 1, code: 1, type: { $literal: 'airline' } },
};
const hotelProject = {
  $project: {
    name: 1,
    active: 1,
    cityId: 1,
    countryCode: 1,
    type: { $literal: 'hotel' },
  },
};
const sort = { $sort: { name: 1, type: 1, _id: 1 } };
const facet = (skip = 0, limit = 10) => ({
  $facet: {
    items: [{ $skip: skip }, { $limit: limit }],
    total: [{ $count: 'count' }],
  },
});
const union = (match: Record<string, unknown>) => ({
  $unionWith: { coll: 'hotels', pipeline: [{ $match: match }, hotelProject] },
});

describe('AdminProvidersService (ACC-15)', () => {
  it('merges the airlines and the hotels in one aggregation, then sorts and pages', async () => {
    const { airlines, hotels, service } = setup();

    await service.list(queryOf());

    expect(airlines.aggregate.mock.calls).toEqual([
      [[{ $match: {} }, airlineProject, union({}), sort, facet()]],
    ]);
    expect(hotels.aggregate).not.toHaveBeenCalled();
  });

  it('reads only the airlines for type=airline', async () => {
    const { airlines, hotels, service } = setup();

    await service.list(queryOf({ type: ProviderType.Airline }));

    expect(airlines.aggregate.mock.calls).toEqual([
      [[{ $match: {} }, airlineProject, sort, facet()]],
    ]);
    expect(hotels.aggregate).not.toHaveBeenCalled();
  });

  it('reads only the hotels for type=hotel', async () => {
    const { airlines, hotels, service } = setup();

    await service.list(queryOf({ type: ProviderType.Hotel }));

    expect(hotels.aggregate.mock.calls).toEqual([
      [[{ $match: {} }, hotelProject, sort, facet()]],
    ]);
    expect(airlines.aggregate).not.toHaveBeenCalled();
  });

  it.each([
    ['true', true, { active: { $ne: false } }],
    ['false', false, { active: false }],
  ])(
    'filters both sides before the union for active=%s',
    async (_name, active, match) => {
      const { airlines, service } = setup();

      await service.list(queryOf({ active }));

      expect(airlines.aggregate.mock.calls[0][0].slice(0, 3)).toEqual([
        { $match: match },
        airlineProject,
        union(match),
      ]);
    },
  );

  it('searches the name on both sides and the code of an airline, as plain text', async () => {
    const { airlines, service } = setup();

    await service.list(queryOf({ search: 'Nile (' }));

    const pattern = { $regex: 'Nile \\(', $options: 'i' };
    expect(airlines.aggregate.mock.calls[0][0].slice(0, 3)).toEqual([
      { $match: { $or: [{ name: pattern }, { code: pattern }] } },
      airlineProject,
      union({ name: pattern }),
    ]);
  });

  it('combines the filters', async () => {
    const { hotels, service } = setup();

    await service.list(
      queryOf({ type: ProviderType.Hotel, active: false, search: 'nile' }),
    );

    expect(hotels.aggregate.mock.calls[0][0][0]).toEqual({
      $match: { active: false, name: { $regex: 'nile', $options: 'i' } },
    });
  });

  it.each([undefined, ProviderType.Airline, ProviderType.Hotel])(
    'orders the names without the letter case (type=%s)',
    async (type) => {
      const { airlines, hotels, service } = setup();

      await service.list(queryOf({ type }));

      const { chain } = type === ProviderType.Hotel ? hotels : airlines;
      expect(chain.collation).toHaveBeenCalledWith(PROVIDER_LIST_COLLATION);
      expect(PROVIDER_LIST_COLLATION).toEqual({ locale: 'en', strength: 2 });
    },
  );

  it('maps the rows in their order and returns the page and the total', async () => {
    const { airlines, service } = setup([
      { items: [airlineRow, hotelRow], total: [{ count: 12 }] },
    ]);

    const result = await service.list(queryOf({ page: 3, limit: 5 }));

    expect(airlines.aggregate.mock.calls[0][0].at(-1)).toEqual(facet(10, 5));
    expect(result).toEqual({
      items: [
        {
          type: 'airline',
          id: airlineId.toString(),
          name: 'EgyptAir',
          active: true,
          code: 'MS',
        },
        {
          type: 'hotel',
          id: hotelId.toString(),
          name: 'Nile View Hotel',
          active: false,
          cityId: 'city_001',
          countryCode: 'EG',
        },
      ],
      meta: { page: 3, limit: 5, total: 12, totalPages: 3 },
    });
  });

  it.each([
    ['nothing matches', [empty]],
    ['the aggregation has no result document', []],
  ])('returns an empty list when %s', async (_name, result) => {
    const { service } = setup(result);

    expect(await service.list(queryOf())).toEqual({
      items: [],
      meta: { page: 1, limit: 10, total: 0, totalPages: 0 },
    });
  });
});
