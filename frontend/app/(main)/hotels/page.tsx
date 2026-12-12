import type { Metadata } from 'next';
import { EmptyState } from '@/components/ui/empty-state';
import { LinkButton } from '@/components/ui/link-button';
import { Notice } from '@/components/ui/notice';
import { Pagination } from '@/components/ui/pagination';
import { SearchField, SearchPill } from '@/components/ui/search-pill';
import { type ApiError, toApiError } from '@/lib/api/api-error';
import { CITIES } from '@/lib/api/mocks/cities';
import { COUNTRIES } from '@/lib/api/mocks/countries';
import { apiServer } from '@/lib/api/server';
import type { Paginated, Schemas } from '@/lib/api/types';
import {
  type HotelSearchForm,
  hotelSearchHref,
  readHotelSearch,
} from '@/lib/hotel-search';
import { HotelCard } from '@/components/hotel-card';
import { hotelDetailsHref } from '@/lib/hotel-details';
import { HotelFilters } from './_components/hotel-filters';
import { WhereFields } from './_components/where-fields';

export const metadata: Metadata = { title: 'Hotels' };

type Hotel = Schemas['HotelSearchResultResponseDto'];

// The same limits as the API (HTL-11).
const MAX_GUESTS = 100;
const MAX_ROOMS = 20;

/** The fields of the search bar, by the name the API gives them in an error. */
const SEARCH_BAR_FIELDS: Record<string, string> = {
  cityId: 'Where',
  countryCode: 'Where',
  checkIn: 'Check in',
  checkOut: 'Check out',
  guests: 'Guests',
  rooms: 'Rooms',
};

/** The fields of the filter form, which shows their errors itself. */
const FILTER_FIELDS = [
  'minPrice',
  'maxPrice',
  'minRating',
  'sortBy',
  'sortOrder',
];

/** HTL-11 (search) and HTL-12 (price, rating and sort). Works for guests. */
export default async function HotelsPage({
  searchParams,
}: PageProps<'/hotels'>) {
  const search = readHotelSearch(await searchParams);
  const { form, params } = search;
  const city = CITIES.find(({ id }) => id === form.cityId);
  const country = COUNTRIES.find(({ code }) => code === form.countryCode);

  let results: Paginated<Hotel> | null = null;
  let failure: ApiError | null = null;
  if (params) {
    const api = await apiServer();
    try {
      ({ data: results } = await api.get<Paginated<Hotel>>('/hotels/search', {
        params,
      }));
    } catch (error) {
      failure = toApiError(error);
      // A wrong search is shown on the page. Anything else is for error.tsx.
      if (failure.status !== 400) throw failure;
    }
  }

  const apiErrors = failure?.fieldErrors ?? {};
  // Every message the filter form does not show, such as a page that is too
  // high, is named here: otherwise the page would say nothing at all.
  const pageErrors = Object.entries(apiErrors)
    .filter(([field]) => !FILTER_FIELDS.includes(field))
    .map(([field, message]) =>
      field in SEARCH_BAR_FIELDS
        ? `${SEARCH_BAR_FIELDS[field]}: ${message}`
        : message,
    );
  const filterErrors = { ...apiErrors, ...search.errors };
  const where = form.cityId || form.countryCode;
  const hasFilters = Boolean(
    form.minPrice || form.maxPrice || form.minRating || form.sortBy,
  );

  return (
    <div className="flex flex-col gap-8 px-gutter py-8">
      <h1 className="text-page-title">
        {city
          ? `Hotels in ${city.name}`
          : country
            ? `Hotels in ${country.name}`
            : 'Hotels'}
      </h1>

      <SearchBar form={form} />

      {/* The search bar has no place for errors, so they are named here. */}
      {failure && Object.keys(apiErrors).length === 0 && (
        <Notice tone="danger">{failure.message}</Notice>
      )}
      {pageErrors.length > 0 && (
        <Notice tone="danger">
          {pageErrors.map((message) => (
            <span key={message} className="block">
              {message}
            </span>
          ))}
        </Notice>
      )}

      {where && form.checkIn && form.checkOut && (
        <HotelFilters form={form} errors={filterErrors} />
      )}

      {!where || !form.checkIn || !form.checkOut ? (
        <EmptyState
          title={where ? 'Choose your dates' : 'Where do you want to stay?'}
          description={
            where
              ? 'Add the check-in and check-out dates above to see the hotels with free rooms.'
              : 'Choose a country or a city, the dates and the guests above, then search.'
          }
        />
      ) : (
        results && (
          <section aria-label="Results" className="flex flex-col gap-6">
            {results.meta.total > 0 && (
              <p className="text-text-2" role="status">
                {results.meta.total === 1
                  ? '1 hotel has free rooms'
                  : `${results.meta.total} hotels have free rooms`}
              </p>
            )}
            {results.items.length === 0 ? (
              <EmptyState
                title="No hotels found"
                description={
                  hasFilters
                    ? 'No hotel matches these filters. Clear them to see every hotel.'
                    : 'No hotel has enough free rooms for these dates. Try other dates or fewer rooms.'
                }
                action={
                  hasFilters ? (
                    <LinkButton
                      href={hotelSearchHref(form, {
                        minPrice: '',
                        maxPrice: '',
                        minRating: '',
                        sortBy: '',
                        sortOrder: '',
                      })}
                      variant="secondary"
                    >
                      Clear filters
                    </LinkButton>
                  ) : undefined
                }
              />
            ) : (
              <ul className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
                {results.items.map((hotel) => (
                  <li key={hotel.id}>
                    <HotelCard
                      hotel={hotel}
                      href={hotelDetailsHref(hotel.id, {
                        checkIn: form.checkIn,
                        checkOut: form.checkOut,
                        guests: form.guests,
                        rooms: form.rooms,
                      })}
                    />
                  </li>
                ))}
              </ul>
            )}
            <Pagination
              page={results.meta.page}
              totalPages={results.meta.totalPages}
              hrefFor={(target) => hotelSearchHref(form, { page: target })}
            />
          </section>
        )
      )}
    </div>
  );
}

function SearchBar({ form }: { form: HotelSearchForm }) {
  return (
    <SearchPill action="/hotels" label="Search hotels">
      <WhereFields cityId={form.cityId} countryCode={form.countryCode} />
      <SearchField
        label="Check in"
        name="checkIn"
        type="date"
        defaultValue={form.checkIn}
        required
      />
      <SearchField
        label="Check out"
        name="checkOut"
        type="date"
        defaultValue={form.checkOut}
        required
      />
      <SearchField
        label="Guests"
        name="guests"
        type="number"
        min={1}
        max={MAX_GUESTS}
        defaultValue={form.guests}
        required
      />
      <SearchField
        label="Rooms"
        name="rooms"
        type="number"
        min={1}
        max={MAX_ROOMS}
        defaultValue={form.rooms}
        required
      />
    </SearchPill>
  );
}
