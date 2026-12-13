import type { ProviderType } from '../../common/enums/provider-type.enum';
import { UNKNOWN_PROVIDER_NAME } from '../admin-bookings.constants';
import type {
  AnalyticsTotalsDto,
  ProviderAnalyticsDto,
} from '../dto/provider-analytics-response.dto';

/** Counts and money (minor units) as they are added up (BON-01). */
export interface AnalyticsFigures {
  bookings: number;
  cancelled: number;
  grossRevenue: number;
  refunded: number;
}

/** One airline's or hotel's figures, before its name is known. */
export interface ProviderTally extends AnalyticsFigures {
  providerType: ProviderType;
  providerId: string;
}

/** What the provider's record gives: its name and whether it is active. */
export interface ProviderRecord {
  name: string;
  /** An old record without the field counts as active (ACC-15). */
  active?: boolean;
}

/** Figures at 0, to add to. */
export function emptyFigures(): AnalyticsFigures {
  return { bookings: 0, cancelled: 0, grossRevenue: 0, refunded: 0 };
}

/** The totals of the period, with `netRevenue`. Pure. */
export function toAnalyticsTotals(
  figures: AnalyticsFigures,
): AnalyticsTotalsDto {
  return {
    bookings: figures.bookings,
    cancelled: figures.cancelled,
    grossRevenue: figures.grossRevenue,
    refunded: figures.refunded,
    netRevenue: figures.grossRevenue - figures.refunded,
  };
}

/**
 * One provider row. A provider whose record no longer exists keeps its id,
 * with the name `(unknown)` and `active: null`. Pure: no database.
 */
export function toProviderAnalytics(
  tally: ProviderTally,
  record: ProviderRecord | undefined,
): ProviderAnalyticsDto {
  return {
    providerType: tally.providerType,
    providerId: tally.providerId,
    name: record?.name ?? UNKNOWN_PROVIDER_NAME,
    active: record === undefined ? null : record.active !== false,
    ...toAnalyticsTotals(tally),
  };
}

/** `netRevenue` highest first, then `name`, then `providerId`: a stable order. */
export function compareProviderAnalytics(
  a: ProviderAnalyticsDto,
  b: ProviderAnalyticsDto,
): number {
  if (a.netRevenue !== b.netRevenue) {
    return b.netRevenue - a.netRevenue;
  }
  if (a.name !== b.name) {
    return a.name < b.name ? -1 : 1;
  }
  if (a.providerId !== b.providerId) {
    return a.providerId < b.providerId ? -1 : 1;
  }
  return 0;
}
