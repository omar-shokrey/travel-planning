import { ProviderType } from '../../common/enums/provider-type.enum';
import { UNKNOWN_PROVIDER_NAME } from '../admin-bookings.constants';
import type { ProviderAnalyticsDto } from '../dto/provider-analytics-response.dto';
import {
  compareProviderAnalytics,
  emptyFigures,
  type ProviderTally,
  toAnalyticsTotals,
  toProviderAnalytics,
} from './provider-analytics.mapper';

const tally: ProviderTally = {
  providerType: ProviderType.Airline,
  providerId: '6740f1c2a4b5c6d7e8f90abc',
  bookings: 3,
  cancelled: 1,
  grossRevenue: 90000,
  refunded: 15000,
};

const row = (
  name: string,
  netRevenue: number,
  providerId = 'a',
): ProviderAnalyticsDto => ({
  providerType: ProviderType.Hotel,
  providerId,
  name,
  active: true,
  bookings: 1,
  cancelled: 0,
  grossRevenue: netRevenue,
  refunded: 0,
  netRevenue,
});

describe('provider analytics mapper (BON-01)', () => {
  it('starts every figure at 0', () => {
    expect(toAnalyticsTotals(emptyFigures())).toEqual({
      bookings: 0,
      cancelled: 0,
      grossRevenue: 0,
      refunded: 0,
      netRevenue: 0,
    });
  });

  it('computes netRevenue as gross minus refunded', () => {
    expect(toAnalyticsTotals(tally)).toEqual({
      bookings: 3,
      cancelled: 1,
      grossRevenue: 90000,
      refunded: 15000,
      netRevenue: 75000,
    });
  });

  it('builds a row with exactly the public keys', () => {
    const result = toProviderAnalytics(tally, {
      name: 'Nile Air',
      active: false,
    });

    expect(result).toEqual({
      providerType: 'airline',
      providerId: '6740f1c2a4b5c6d7e8f90abc',
      name: 'Nile Air',
      active: false,
      bookings: 3,
      cancelled: 1,
      grossRevenue: 90000,
      refunded: 15000,
      netRevenue: 75000,
    });
    expect(Object.keys(result).sort()).toEqual(
      [
        'active',
        'bookings',
        'cancelled',
        'grossRevenue',
        'name',
        'netRevenue',
        'providerId',
        'providerType',
        'refunded',
      ].sort(),
    );
  });

  it('counts a record without `active` as active', () => {
    expect(toProviderAnalytics(tally, { name: 'Old Air' }).active).toBe(true);
  });

  it('keeps the id of a provider that no longer exists', () => {
    expect(toProviderAnalytics(tally, undefined)).toMatchObject({
      providerId: tally.providerId,
      name: UNKNOWN_PROVIDER_NAME,
      active: null,
    });
  });

  it('orders by netRevenue descending, then name, then providerId', () => {
    const rows = [
      row('Beta', 100, 'b'),
      row('Alpha', 100, 'z'),
      row('Gamma', 500),
      row('Alpha', 100, 'c'),
      row('Delta', -20),
    ];

    expect(
      rows
        .sort(compareProviderAnalytics)
        .map(({ name, providerId }) => `${name}/${providerId}`),
    ).toEqual(['Gamma/a', 'Alpha/c', 'Alpha/z', 'Beta/b', 'Delta/a']);
  });
});
