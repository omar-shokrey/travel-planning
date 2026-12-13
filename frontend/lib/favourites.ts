import type { AxiosInstance } from 'axios';
import type { Paginated, Schemas, User } from './api/types.ts';
import { can } from './auth/roles.ts';

export type Favourite = Schemas['FavouriteResponseDto'];
export type FavouriteType = Schemas['FavouriteTargetType'];

/** The tabs of `/favourites`. The first one shows both types. */
export const FAVOURITE_TABS: { type?: FavouriteType; label: string }[] = [
  { label: 'All' },
  { type: 'hotel', label: 'Hotels' },
  { type: 'itinerary', label: 'Itineraries' },
];

/** The largest `limit` a list of the API accepts. */
const LOOKUP_PAGE_SIZE = 50;

type Query = Record<string, string | string[] | undefined>;

function one(value: string | string[] | undefined): string | undefined {
  return Array.isArray(value) ? value[0] : value;
}

/** The tab and page of an address. Anything else shows all, from page 1. */
export function readFavouritesQuery(query: Query): {
  type: FavouriteType | undefined;
  page: number;
} {
  const type = one(query.type);
  const page = Number(one(query.page));
  return {
    type: FAVOURITE_TABS.find((tab) => tab.type === type)?.type,
    page: Number.isInteger(page) && page > 1 ? page : 1,
  };
}

/** The address of a tab, from page 1 unless another page is given. */
export function favouritesHref(
  type: FavouriteType | undefined,
  page = 1,
): string {
  const params = new URLSearchParams();
  if (type) params.set('type', type);
  if (page > 1) params.set('page', String(page));
  const search = params.toString();
  return search ? `/favourites?${search}` : '/favourites';
}

/**
 * Who sees the heart: registered users, and guests, who log in first. The API
 * answers 403 to administrators and moderators: they have no favourites.
 */
export function canSaveFavourites(user: Pick<User, 'role'> | null): boolean {
  return user === null || can(user, 'user');
}

/** Reads the list page by page until the target is found, or to the end. */
export async function findFavouriteId(
  targetId: string,
  loadPage: (page: number) => Promise<{
    items: Pick<Favourite, 'id' | 'targetId'>[];
    meta: { totalPages: number };
  }>,
): Promise<string | null> {
  for (let page = 1; ; page++) {
    const { items, meta } = await loadPage(page);
    const favourite = items.find((item) => item.targetId === targetId);
    if (favourite) return favourite.id;
    if (page >= meta.totalPages) return null;
  }
}

/** What the heart of a hotel or itinerary page starts from. */
export interface SavedState {
  saved: boolean;
  /** The id to unsave it with. It is not the id of the hotel or itinerary. */
  favouriteId: string | null;
}

/**
 * Whether this hotel or itinerary is in the user's favourites (BON-02).
 * TODO(backend): no route tells this for one target, so the list is read, at
 * most 200 favourites. A `favouriteId` in the hotel and itinerary responses
 * would replace these calls.
 *
 * The heart is an extra, so a failed call leaves it unsaved instead of
 * breaking the page. Saving again is safe: the API gives the same favourite.
 */
export async function loadSavedState(
  api: AxiosInstance,
  user: User | null,
  targetType: FavouriteType,
  targetId: string,
): Promise<SavedState> {
  if (!can(user, 'user')) return { saved: false, favouriteId: null };
  const favouriteId = await findFavouriteId(targetId, async (page) => {
    const { data } = await api.get<Paginated<Favourite>>('/favourites', {
      params: { targetType, page, limit: LOOKUP_PAGE_SIZE },
    });
    return data;
  }).catch(() => null);
  return { saved: favouriteId !== null, favouriteId };
}
