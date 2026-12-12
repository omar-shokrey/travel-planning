import type { Metadata } from 'next';
import Form from 'next/form';
import Link from 'next/link';
import { FilterInput } from '@/components/filter-input';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { EmptyState } from '@/components/ui/empty-state';
import { Field } from '@/components/ui/field';
import { LinkButton } from '@/components/ui/link-button';
import { Notice } from '@/components/ui/notice';
import { Pagination } from '@/components/ui/pagination';
import { Select } from '@/components/ui/select';
import { type ApiError, toApiError } from '@/lib/api/api-error';
import { CITIES } from '@/lib/api/mocks/cities';
import { COUNTRIES, countryName } from '@/lib/api/mocks/countries';
import { apiServer } from '@/lib/api/server';
import type { Paginated, Schemas } from '@/lib/api/types';
import { formatDate } from '@/lib/format-date';

export const metadata: Metadata = { title: 'Itineraries' };

type Itinerary = Schemas['PublicItineraryResponseDto'];

/** The query parameters of the search, as the API names them. */
const FIELDS = ['q', 'country', 'city', 'minDays', 'maxDays'] as const;
type Search = Record<(typeof FIELDS)[number], string>;

function one(value: string | string[] | undefined): string {
  return (Array.isArray(value) ? value[0] : value)?.trim() ?? '';
}

/** The URL of a search, without its empty values (README, "Empty filters"). */
function searchHref(search: Search, page?: number): string {
  const params = new URLSearchParams();
  for (const field of FIELDS)
    if (search[field]) params.set(field, search[field]);
  if (page && page > 1) params.set('page', String(page));
  const text = params.toString();
  return text ? `/itineraries?${text}` : '/itineraries';
}

/** ITN-21: public itineraries, by keyword, country, city and length. Public. */
export default async function ItinerariesPage({
  searchParams,
}: PageProps<'/itineraries'>) {
  const query = await searchParams;
  const search = Object.fromEntries(
    FIELDS.map((field) => [field, one(query[field])]),
  ) as Search;
  const pageNumber = Number(one(query.page));
  const page =
    Number.isInteger(pageNumber) && pageNumber > 1 ? pageNumber : undefined;

  const api = await apiServer();
  let results: Paginated<Itinerary> | null = null;
  let failure: ApiError | null = null;
  try {
    ({ data: results } = await api.get<Paginated<Itinerary>>(
      '/itineraries/public/search',
      {
        params: {
          ...Object.fromEntries(
            FIELDS.filter((field) => search[field]).map((field) => [
              field,
              search[field],
            ]),
          ),
          page,
        },
      },
    ));
  } catch (error) {
    failure = toApiError(error);
    // A wrong filter is shown next to its field. Anything else is for error.tsx.
    if (failure.status !== 400) throw failure;
  }
  const errors = { ...failure?.fieldErrors };
  // A rule between two fields comes without a field ("minDays must not be
  // greater than maxDays"): put it under the field it starts with.
  const named = FIELDS.find((field) =>
    failure?.message.startsWith(`${field} `),
  );
  if (failure && named && Object.keys(errors).length === 0) {
    errors[named] = failure.message
      .replace(/\bminDays\b/g, 'the minimum')
      .replace(/\bmaxDays\b/g, 'the maximum')
      .replace(/^the m/, 'The m');
  }
  const otherErrors = Object.entries(errors).filter(
    ([field]) => !(FIELDS as readonly string[]).includes(field),
  );
  const filtered = FIELDS.some((field) => search[field]);

  return (
    <div className="mx-auto flex w-full max-w-5xl flex-col gap-6 px-gutter py-8">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="flex flex-col gap-2">
          <h1 className="text-page-title">Itineraries</h1>
          <p className="text-text-2">
            Trips other travellers planned day by day. Copy one to make it
            yours.
          </p>
        </div>
        {/* A guest is sent to the login page and back (proxy.ts). */}
        <LinkButton href="/itineraries/mine" variant="secondary">
          My itineraries
        </LinkButton>
      </div>

      <Form
        action="/itineraries"
        role="search"
        className="grid gap-4 md:grid-cols-2 lg:grid-cols-[1.5fr_1fr_1fr_8rem_8rem_auto] lg:items-start"
      >
        <Field
          label="Search"
          hint="A word in the title, a country or a city."
          optional
          error={errors.q}
        >
          {(control) => (
            <FilterInput {...control} name="q" type="search" value={search.q} />
          )}
        </Field>
        <Field label="Country" optional error={errors.country}>
          {(control) => (
            // The key shows the new value after "Clear the filters", too.
            <Select
              key={search.country}
              {...control}
              name="country"
              defaultValue={search.country}
            >
              <option value="">Any country</option>
              {COUNTRIES.map(({ code, name }) => (
                <option key={code} value={code}>
                  {name}
                </option>
              ))}
            </Select>
          )}
        </Field>
        <Field label="City" optional error={errors.city}>
          {(control) => (
            // The key shows the new value after "Clear the filters", too.
            <Select
              key={search.city}
              {...control}
              name="city"
              defaultValue={search.city}
            >
              <option value="">Any city</option>
              {CITIES.map(({ id, name }) => (
                <option key={id} value={id}>
                  {name}
                </option>
              ))}
            </Select>
          )}
        </Field>
        <Field label="Min. days" optional error={errors.minDays}>
          {(control) => (
            <FilterInput
              {...control}
              name="minDays"
              type="number"
              min={1}
              max={60}
              inputMode="numeric"
              value={search.minDays}
            />
          )}
        </Field>
        <Field label="Max. days" optional error={errors.maxDays}>
          {(control) => (
            <FilterInput
              {...control}
              name="maxDays"
              type="number"
              min={1}
              max={60}
              inputMode="numeric"
              value={search.maxDays}
            />
          )}
        </Field>
        <Button type="submit" className="lg:mt-5">
          Search
        </Button>
      </Form>

      {failure &&
        (otherErrors.length > 0 || Object.keys(errors).length === 0) && (
          <Notice tone="danger">
            {otherErrors.length > 0
              ? otherErrors.map(([, message]) => message).join(' ')
              : failure.message}
          </Notice>
        )}

      {results &&
        (results.items.length === 0 ? (
          <EmptyState
            title={
              filtered ? 'No itineraries match' : 'No public itineraries yet'
            }
            description={
              filtered
                ? 'Try fewer filters or another word.'
                : 'Make one of yours public and it appears here.'
            }
            action={
              filtered ? (
                <LinkButton href="/itineraries" variant="secondary">
                  Clear the filters
                </LinkButton>
              ) : (
                <LinkButton href="/itineraries/mine" variant="secondary">
                  Go to my itineraries
                </LinkButton>
              )
            }
          />
        ) : (
          <ul className="grid gap-4 md:grid-cols-2">
            {results.items.map((itinerary) => (
              <li key={itinerary.id}>
                <Card className="flex h-full flex-col gap-1">
                  <h2 className="text-card-title break-words">
                    <Link
                      href={`/itineraries/${itinerary.id}`}
                      className="rounded-sm hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus"
                    >
                      {itinerary.title}
                    </Link>
                  </h2>
                  <p className="text-text-2">
                    {itinerary.countries.map(countryName).join(', ')}
                  </p>
                  <p className="text-small text-text-2">
                    By {itinerary.author.name} · Starts{' '}
                    <time dateTime={itinerary.startDate}>
                      {formatDate(itinerary.startDate)}
                    </time>{' '}
                    · {itinerary.dayCount}{' '}
                    {itinerary.dayCount === 1 ? 'day' : 'days'}
                  </p>
                </Card>
              </li>
            ))}
          </ul>
        ))}

      {results && (
        <Pagination
          page={results.meta.page}
          totalPages={results.meta.totalPages}
          hrefFor={(target) => searchHref(search, target)}
        />
      )}
    </div>
  );
}
