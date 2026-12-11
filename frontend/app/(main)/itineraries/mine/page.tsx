import type { Metadata } from 'next';
import { Badge } from '@/components/ui/badge';
import { Card } from '@/components/ui/card';
import { EmptyState } from '@/components/ui/empty-state';
import { LinkButton } from '@/components/ui/link-button';
import { Pagination } from '@/components/ui/pagination';
import { StatusBadge } from '@/components/ui/status-badge';
import { countryName } from '@/lib/api/mocks/countries';
import { apiServer } from '@/lib/api/server';
import type { Paginated, Schemas } from '@/lib/api/types';
import { requireUser } from '@/lib/auth/server';
import { formatDate } from '@/lib/format-date';
import { CreateItinerary } from './_components/create-itinerary';
import { DeleteItinerary } from './_components/delete-itinerary';

export const metadata: Metadata = { title: 'My itineraries' };

type Itinerary = Schemas['ItineraryResponseDto'];

function one(value: string | string[] | undefined): string | undefined {
  return Array.isArray(value) ? value[0] : value;
}

/** ITN-01 (create) and ITN-03 (my itineraries, most recently updated first). */
export default async function MyItinerariesPage({
  searchParams,
}: PageProps<'/itineraries/mine'>) {
  await requireUser('/itineraries/mine');
  const pageNumber = Number(one((await searchParams).page));
  const page =
    Number.isInteger(pageNumber) && pageNumber > 1 ? pageNumber : undefined;

  const api = await apiServer();
  const { data } = await api.get<Paginated<Itinerary>>('/itineraries', {
    params: { page },
  });

  return (
    <div className="mx-auto flex w-full max-w-4xl flex-col gap-6 px-gutter py-8">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h1 className="text-page-title">My itineraries</h1>
        <CreateItinerary />
      </div>

      {data.items.length === 0 ? (
        <EmptyState
          title="No itineraries yet"
          description="Plan a trip day by day: choose its countries and the first day, then add the days."
          action={<CreateItinerary variant="secondary" />}
        />
      ) : (
        <ul className="flex flex-col gap-4">
          {data.items.map((itinerary) => (
            <li key={itinerary.id}>
              <Card className="flex flex-col gap-3 md:flex-row md:items-start md:justify-between">
                <div className="flex min-w-0 flex-col gap-1">
                  <h2 className="text-card-title break-words">
                    {itinerary.title}
                  </h2>
                  <p className="text-text-2">
                    {itinerary.countries.map(countryName).join(', ')}
                  </p>
                  <p className="text-small text-text-2">
                    Starts{' '}
                    <time dateTime={itinerary.startDate}>
                      {formatDate(itinerary.startDate)}
                    </time>{' '}
                    · {itinerary.dayCount}{' '}
                    {itinerary.dayCount === 1 ? 'day' : 'days'}
                  </p>
                  <div className="flex flex-wrap gap-2">
                    <Badge
                      tone={
                        itinerary.visibility === 'public' ? 'info' : 'neutral'
                      }
                    >
                      {itinerary.visibility === 'public' ? 'Public' : 'Private'}
                    </Badge>
                    {itinerary.moderation === 'hidden' && (
                      <StatusBadge status="hidden" />
                    )}
                  </div>
                </div>
                <div className="flex flex-wrap gap-1 md:flex-col md:items-end">
                  <LinkButton
                    href={`/itineraries/${itinerary.id}/edit`}
                    variant="secondary"
                    size="sm"
                  >
                    Edit<span className="sr-only"> {itinerary.title}</span>
                  </LinkButton>
                  <DeleteItinerary id={itinerary.id} title={itinerary.title} />
                </div>
              </Card>
            </li>
          ))}
        </ul>
      )}

      <Pagination
        page={data.meta.page}
        totalPages={data.meta.totalPages}
        hrefFor={(target) =>
          target === 1
            ? '/itineraries/mine'
            : `/itineraries/mine?page=${target}`
        }
      />
    </div>
  );
}
