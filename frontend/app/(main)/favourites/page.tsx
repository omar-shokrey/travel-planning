import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import type { ReactNode } from 'react';
import { EmptyState } from '@/components/ui/empty-state';
import { LinkButton } from '@/components/ui/link-button';
import { Pagination } from '@/components/ui/pagination';
import { apiServer } from '@/lib/api/server';
import type { Paginated } from '@/lib/api/types';
import { requireRole } from '@/lib/auth/server';
import {
  type Favourite,
  FAVOURITE_TABS,
  type FavouriteType,
  favouritesHref,
  readFavouritesQuery,
} from '@/lib/favourites';
import { pageBeforeEmpty } from '@/lib/page-before-empty';
import { FavouriteCard } from './_components/favourite-card';

export function generateMetadata(): Metadata {
  return { title: 'Favourites' };
}

/** BON-02: the hotels and public itineraries I saved, newest first. */
export default async function FavouritesPage({
  searchParams,
}: PageProps<'/favourites'>) {
  // `requireUser`, and staff get "no access": the API answers 403 to them.
  await requireRole('user', '/favourites');
  const { type, page } = readFavouritesQuery(await searchParams);

  const api = await apiServer();
  const { data } = await api.get<Paginated<Favourite>>('/favourites', {
    params: { targetType: type, page },
  });

  // Removing the last one of a later page empties it: show the page before.
  if (data.items.length === 0) {
    const target = pageBeforeEmpty(page, data.meta.totalPages);
    if (target) redirect(favouritesHref(type, target));
  }

  return (
    <div className="flex flex-col gap-6 px-gutter py-8">
      <h1 className="text-page-title">Favourites</h1>

      {/* Links, like the tabs of `/trips`: `SegmentedControl` keeps its choice
          to itself, not in the address. Without `page`, so a tab starts at 1. */}
      <nav aria-label="Favourites by type">
        <ul className="flex flex-wrap gap-2">
          {FAVOURITE_TABS.map((tab) => (
            <li key={tab.label}>
              <LinkButton
                href={favouritesHref(tab.type)}
                size="sm"
                variant={tab.type === type ? 'primary' : 'secondary'}
                aria-current={tab.type === type ? 'page' : undefined}
              >
                {tab.label}
              </LinkButton>
            </li>
          ))}
        </ul>
      </nav>

      {data.items.length === 0 ? (
        <NoFavourites type={type} />
      ) : (
        <section aria-labelledby="saved-title">
          {/* The cards are h3: this keeps the levels of the headings right. */}
          <h2 id="saved-title" className="sr-only">
            Saved, newest first
          </h2>
          <ul className="grid gap-6 md:grid-cols-2 lg:grid-cols-4">
            {data.items.map((favourite) => (
              <li key={favourite.id} className="min-w-0">
                <FavouriteCard favourite={favourite} />
              </li>
            ))}
          </ul>
        </section>
      )}

      <Pagination
        page={data.meta.page}
        totalPages={data.meta.totalPages}
        hrefFor={(target) => favouritesHref(type, target)}
      />
    </div>
  );
}

const FIND_HOTELS = (
  <LinkButton href="/hotels" variant="secondary">
    Search hotels
  </LinkButton>
);
const FIND_ITINERARIES = (
  <LinkButton href="/itineraries" variant="secondary">
    Search itineraries
  </LinkButton>
);

const EMPTY: Record<
  FavouriteType | 'all',
  { title: string; description: string; action: ReactNode }
> = {
  all: {
    title: 'No favourites yet',
    description: 'Save hotels and itineraries to find them here.',
    action: (
      <div className="flex flex-wrap justify-center gap-3">
        {FIND_HOTELS}
        {FIND_ITINERARIES}
      </div>
    ),
  },
  hotel: {
    title: 'No saved hotels',
    description: 'Use the heart on a hotel page to save it.',
    action: FIND_HOTELS,
  },
  itinerary: {
    title: 'No saved itineraries',
    description: 'Use the heart on a public itinerary to save it.',
    action: FIND_ITINERARIES,
  },
};

function NoFavourites({ type }: { type: FavouriteType | undefined }) {
  return <EmptyState {...EMPTY[type ?? 'all']} />;
}
