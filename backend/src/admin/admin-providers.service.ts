import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import type { Model, PipelineStage } from 'mongoose';
import { containsKeyword } from '../blog/search-pattern';
import {
  type PaginatedResponse,
  paginate,
} from '../common/dto/paginated-response.dto';
import { ProviderType } from '../common/enums/provider-type.enum';
import { Airline } from '../flights/models/airline.schema';
import { Hotel } from '../hotels/models/hotel.schema';
import type { ListProvidersQueryDto } from './dto/list-providers-query.dto';
import type { ProviderListItemResponseDto } from './dto/provider-list-item-response.dto';
import {
  type ProviderListSource,
  toProviderListItemResponse,
} from './mappers/provider-list-item.mapper';

/** The single result document of the `$facet`. */
export interface ProviderListFacet {
  items: ProviderListSource[];
  total: { count: number }[];
}

/** Names are ordered as people read them: the letter case does not matter. */
export const PROVIDER_LIST_COLLATION = { locale: 'en', strength: 2 } as const;

/**
 * The admin list of all airlines and hotels, active and deactivated (ACC-15,
 * ACC-13). Read only: the flights and hotels modules own the writes. One
 * merged, paginated list across both collections needs one aggregation, so it
 * reads them here, as `AdminBookingsService` does (see the admin README).
 */
@Injectable()
export class AdminProvidersService {
  constructor(
    @InjectModel(Airline.name) private readonly airlines: Model<Airline>,
    @InjectModel(Hotel.name) private readonly hotels: Model<Hotel>,
  ) {}

  async list(
    query: ListProvidersQueryDto,
  ): Promise<PaginatedResponse<ProviderListItemResponseDto>> {
    const tail: PipelineStage[] = [
      // `_id` last, so providers with the same name never swap between pages.
      { $sort: { name: 1, type: 1, _id: 1 } },
      {
        $facet: {
          items: [{ $skip: query.skip }, { $limit: query.limit }],
          total: [{ $count: 'count' }],
        },
      },
    ];

    let facet: ProviderListFacet | undefined;
    if (query.type === ProviderType.Hotel) {
      [facet] = await this.hotels
        .aggregate<ProviderListFacet>([...this.hotelSide(query), ...tail])
        .collation(PROVIDER_LIST_COLLATION)
        .exec();
    } else {
      const hotels: PipelineStage[] =
        query.type === ProviderType.Airline
          ? []
          : [
              {
                $unionWith: {
                  coll: this.hotels.collection.collectionName,
                  pipeline: this.hotelSide(query),
                },
              },
            ];
      [facet] = await this.airlines
        .aggregate<ProviderListFacet>([
          ...this.airlineSide(query),
          ...hotels,
          ...tail,
        ])
        .collation(PROVIDER_LIST_COLLATION)
        .exec();
    }

    return paginate(
      (facet?.items ?? []).map(toProviderListItemResponse),
      facet?.total[0]?.count ?? 0,
      query,
    );
  }

  /** The airlines that match. The search also looks at the airline code. */
  private airlineSide(
    query: ListProvidersQueryDto,
  ): PipelineStage.FacetPipelineStage[] {
    const search = query.search && containsKeyword(query.search);
    return [
      {
        $match: {
          ...activeFilter(query.active),
          ...(search && { $or: [{ name: search }, { code: search }] }),
        },
      },
      {
        $project: {
          name: 1,
          active: 1,
          code: 1,
          type: { $literal: ProviderType.Airline },
        },
      },
    ];
  }

  /** The hotels that match. */
  private hotelSide(
    query: ListProvidersQueryDto,
  ): PipelineStage.FacetPipelineStage[] {
    return [
      {
        $match: {
          ...activeFilter(query.active),
          ...(query.search && { name: containsKeyword(query.search) }),
        },
      },
      {
        $project: {
          name: 1,
          active: 1,
          cityId: 1,
          countryCode: 1,
          type: { $literal: ProviderType.Hotel },
        },
      },
    ];
  }
}

/**
 * Active is "not false", as in the flight search: a provider stored before the
 * field existed has no `active` and counts as active.
 */
function activeFilter(active?: boolean): Record<string, unknown> {
  if (active === undefined) {
    return {};
  }
  return { active: active ? { $ne: false } : false };
}
