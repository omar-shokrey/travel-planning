import { Types } from 'mongoose';
import { ProviderType } from '../../common/enums/provider-type.enum';
import {
  type AirlineListSource,
  type HotelListSource,
  toProviderListItemResponse,
} from './provider-list-item.mapper';

const id = '6740f1c2a4b5c6d7e8f90abc';

const airline: AirlineListSource = {
  _id: new Types.ObjectId(id),
  type: ProviderType.Airline,
  name: 'EgyptAir',
  active: true,
  code: 'MS',
};
const hotel: HotelListSource = {
  _id: new Types.ObjectId(id),
  type: ProviderType.Hotel,
  name: 'Nile View Hotel',
  active: false,
  cityId: 'city_001',
  countryCode: 'EG',
};

// `toStrictEqual`: a field of the other kind must be left out, not undefined.
describe('toProviderListItemResponse (ACC-15)', () => {
  it('returns an airline with its code and without a city or country', () => {
    expect(toProviderListItemResponse(airline)).toStrictEqual({
      type: 'airline',
      id,
      name: 'EgyptAir',
      active: true,
      code: 'MS',
    });
  });

  it('returns a hotel with its city and country and without a code', () => {
    expect(toProviderListItemResponse(hotel)).toStrictEqual({
      type: 'hotel',
      id,
      name: 'Nile View Hotel',
      active: false,
      cityId: 'city_001',
      countryCode: 'EG',
    });
  });

  it('returns a provider stored without the active flag as active', () => {
    const { active: _active, ...old } = airline;

    expect(toProviderListItemResponse(old).active).toBe(true);
  });

  it('never returns a stored field the list does not show', () => {
    const stored = { ...airline, logo: 'logo.png', policy: {} };

    expect(Object.keys(toProviderListItemResponse(stored)).sort()).toEqual([
      'active',
      'code',
      'id',
      'name',
      'type',
    ]);
  });
});
