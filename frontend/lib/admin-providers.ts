import { CITIES } from './api/mocks/cities.ts';
import type { Schemas } from './api/types.ts';

export type ProviderType = Schemas['ProviderType'];
export type Provider = Schemas['ProviderListItemResponseDto'];

/** The longest search the API accepts (PROVIDER_SEARCH_MAX_LENGTH). */
export const PROVIDER_SEARCH_MAX_LENGTH = 100;
/** HOTEL_AMENITIES_MAX_COUNT and HOTEL_AMENITY_MAX_LENGTH of the API. */
export const AMENITIES_MAX = 30;
export const AMENITY_MAX_LENGTH = 50;
/** HOTEL_NAME_MAX_LENGTH, HOTEL_ADDRESS_MAX_LENGTH, HOTEL_DESCRIPTION_MAX_LENGTH. */
export const HOTEL_NAME_MAX = 100;
export const HOTEL_ADDRESS_MAX = 200;
export const HOTEL_DESCRIPTION_MAX = 2000;

/** `Record` makes this complete: a new provider type fails the type check. */
export const PROVIDER_TYPE_LABELS: Record<ProviderType, string> = {
  airline: 'Airline',
  hotel: 'Hotel',
};

export const PROVIDER_TYPES = Object.entries(PROVIDER_TYPE_LABELS).map(
  ([value, label]) => ({ value: value as ProviderType, label }),
);

/** The API's `active` filter, as it is written in the address. */
export const PROVIDER_STATUSES = [
  { value: 'true', label: 'Active' },
  { value: 'false', label: 'Deactivated' },
] as const;

/** The filters of `/admin/providers` (ACC-15), as the API names them. */
export interface ProviderFilters {
  /** Part of the name, or of an airline's code, trimmed. */
  search: string;
  type: ProviderType | '';
  active: 'true' | 'false' | '';
}

type Query = Record<string, string | string[] | undefined>;

function one(value: string | string[] | undefined): string {
  return (Array.isArray(value) ? value[0] : value)?.trim() ?? '';
}

/**
 * Reads the address of `/admin/providers`. A type or status the API does not
 * know is dropped. The search is kept as typed (trimmed): the API checks it
 * and its message is shown next to the field.
 */
export function readProviderFilters(query: Query): {
  filters: ProviderFilters;
  page: number;
} {
  const type = one(query.type);
  const active = one(query.active);
  const page = Number(one(query.page));
  return {
    filters: {
      search: one(query.search),
      type: PROVIDER_TYPES.find(({ value }) => value === type)?.value ?? '',
      active:
        PROVIDER_STATUSES.find(({ value }) => value === active)?.value ?? '',
    },
    page: Number.isInteger(page) && page > 1 ? page : 1,
  };
}

/** The filters that are set, without the empty ones. */
export function providerParams(
  filters: ProviderFilters,
  page = 1,
): Record<string, string | number> {
  const params: Record<string, string | number> = Object.fromEntries(
    Object.entries(filters).filter(([, value]) => value),
  );
  if (page > 1) params.page = page;
  return params;
}

/** The address of a page of the list, with its filters, so it can be shared. */
export function adminProvidersHref(filters: ProviderFilters, page = 1): string {
  const search = new URLSearchParams(
    Object.entries(providerParams(filters, page)).map(([key, value]) => [
      key,
      String(value),
    ]),
  ).toString();
  return search ? `/admin/providers?${search}` : '/admin/providers';
}

/** True when at least one filter is set. */
export function hasProviderFilters(filters: ProviderFilters): boolean {
  return Object.values(filters).some(Boolean);
}

/**
 * What tells two providers apart in the list: an airline's code, or a hotel's
 * city and country. A city the sample list does not know shows its id.
 */
export function providerPlace(provider: Provider): string {
  if (provider.type === 'airline') return provider.code ?? '';
  const city = CITIES.find(({ id }) => id === provider.cityId);
  if (city) return `${city.name}, ${city.countryName}`;
  return [provider.cityId, provider.countryCode].filter(Boolean).join(', ');
}

/**
 * The page that creates a moderator, with this provider chosen (ACC-13), so
 * a new airline or hotel can get its moderator at once.
 */
export function newModeratorHref(
  type: ProviderType,
  providerId: string,
): string {
  const query = new URLSearchParams({ type, providerId });
  return `/admin/accounts/new-moderator?${query.toString()}`;
}

/**
 * Reads that address back on the moderator page. Anything else, or an id that
 * is not in the list of that type, gives nothing, so the form starts empty.
 */
export function readModeratorPreset(
  query: Query,
  providers: { id: string; type: ProviderType }[],
): { type: ProviderType; providerId: string } | null {
  const type = one(query.type);
  const providerId = one(query.providerId);
  const match = providers.find(
    (provider) => provider.id === providerId && provider.type === type,
  );
  return match ? { type: match.type, providerId: match.id } : null;
}

/**
 * Adds one amenity to the list, as the API stores it: trimmed, at most 50
 * characters, at most 30 in all, each once. Letter case does not make a new
 * one: "Pool" and "pool" are the same amenity to a traveller.
 */
export function addAmenity(
  amenities: string[],
  typed: string,
): { amenities: string[]; error?: string } {
  const amenity = typed.trim();
  if (!amenity) return { amenities, error: 'Type an amenity first.' };
  if (amenity.length > AMENITY_MAX_LENGTH)
    return {
      amenities,
      error: `An amenity can have at most ${AMENITY_MAX_LENGTH} characters.`,
    };
  if (amenities.some((item) => item.toLowerCase() === amenity.toLowerCase()))
    return { amenities, error: `${amenity} is already in the list.` };
  if (amenities.length >= AMENITIES_MAX)
    return {
      amenities,
      error: `A hotel can have at most ${AMENITIES_MAX} amenities.`,
    };
  return { amenities: [...amenities, amenity] };
}

/**
 * The first message the API gave about the amenities: on the list itself, or
 * on one of them ("amenities.3"), which the form shows as one message.
 */
export function amenitiesError(
  fieldErrors: Record<string, string>,
): string | undefined {
  return (
    fieldErrors.amenities ??
    Object.entries(fieldErrors).find(([field]) =>
      field.startsWith('amenities.'),
    )?.[1]
  );
}
