import type { Types } from 'mongoose';
import { ProviderType } from '../../common/enums/provider-type.enum';
import type { ProviderListItemResponseDto } from '../dto/provider-list-item-response.dto';

interface ProviderListBase {
  _id: Types.ObjectId;
  name: string;
  /** Missing on a provider stored before the field existed: it is active. */
  active?: boolean;
}

/** An airline as the provider list reads it. */
export interface AirlineListSource extends ProviderListBase {
  type: ProviderType.Airline;
  code: string;
}

/** A hotel as the provider list reads it. */
export interface HotelListSource extends ProviderListBase {
  type: ProviderType.Hotel;
  cityId: string;
  countryCode: string;
}

export type ProviderListSource = AirlineListSource | HotelListSource;

/** A stored airline or hotel as one item of the admin provider list (ACC-15). */
export function toProviderListItemResponse(
  provider: ProviderListSource,
): ProviderListItemResponseDto {
  const common = {
    type: provider.type,
    id: provider._id.toString(),
    name: provider.name,
    active: provider.active ?? true,
  };
  return provider.type === ProviderType.Airline
    ? { ...common, code: provider.code }
    : {
        ...common,
        cityId: provider.cityId,
        countryCode: provider.countryCode,
      };
}
