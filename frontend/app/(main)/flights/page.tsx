import type { Metadata } from 'next';
import { EmptyState } from '@/components/ui/empty-state';
import { LinkButton } from '@/components/ui/link-button';
import { Notice } from '@/components/ui/notice';
import { Pagination } from '@/components/ui/pagination';
import { SearchField, SearchPill } from '@/components/ui/search-pill';
import { type ApiError, toApiError } from '@/lib/api/api-error';
import { apiServer } from '@/lib/api/server';
import type { Paginated, Schemas } from '@/lib/api/types';
import {
  flightSearchHref,
  type FlightSearchForm,
  readFlightSearch,
  readRoundTripPick,
  type RoundTripPick,
} from '@/lib/flight-search';
import { flightDetailsHref, readTripChoice } from '@/lib/flight-trip';
import { AirportFields } from '../_components/airport-fields';
import { FlightCard } from '@/components/flight-card';
import { FlightFilters } from './_components/flight-filters';
import {
  findPicked,
  type PickedFlight,
  RoundTripBar,
} from './_components/round-trip-bar';

export const metadata: Metadata = { title: 'Flights' };

type Flight = Schemas['FlightSearchResultResponseDto'];
type OneWay = Paginated<Flight>;
type RoundTrip = Schemas['RoundTripSearchResponseDto'];

/** The same limit as the API (FLT-11). */
const MAX_PASSENGERS = 9;

/** The fields of the search bar, by the name the API gives them in an error. */
const SEARCH_BAR_FIELDS: Record<string, string> = {
  departureAirport: 'From',
  arrivalAirport: 'To',
  departureDate: 'Departure',
  returnDate: 'Return',
  passengers: 'Passengers',
};

/** The fields of the filter form, which shows their errors itself. */
const FILTER_FIELDS = ['cabin', 'minPrice', 'maxPrice', 'sortBy', 'sortOrder'];

/** FLT-11 (search), FLT-12 (round trip, cabin), FLT-15 (price and sort). */
export default async function FlightsPage({
  searchParams,
}: PageProps<'/flights'>) {
  const query = await searchParams;
  const search = readFlightSearch(query);
  const { form, params } = search;

  let results: OneWay | RoundTrip | null = null;
  let failure: ApiError | null = null;
  if (params) {
    const api = await apiServer();
    try {
      ({ data: results } = await api.get<OneWay | RoundTrip>(
        '/flights/search',
        { params },
      ));
    } catch (error) {
      failure = toApiError(error);
      // A wrong search is shown on the page. Anything else is for error.tsx.
      if (failure.status !== 400) throw failure;
    }
  }

  // A round trip (FLT-12): one flight of each list, kept in the address.
  let picked: { outbound: PickedFlight | null; back: PickedFlight | null } = {
    outbound: null,
    back: null,
  };
  if (results && 'outbound' in results) {
    const pick = readRoundTripPick(query);
    const [outbound, back] = await Promise.all([
      findPicked(pick.outboundFlightId, results.outbound.items),
      findPicked(pick.returnFlightId, results.return.items),
    ]);
    picked = { outbound, back };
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
  const hasFilters = Boolean(
    form.cabin || form.minPrice || form.maxPrice || form.sortBy,
  );

  return (
    <div className="flex flex-col gap-8 px-gutter py-8">
      <div className="flex flex-col gap-2">
        <h1 className="text-page-title">
          {form.from && form.to
            ? `Flights from ${form.from} to ${form.to}`
            : 'Flights'}
        </h1>
        {params && (
          <p className="text-text-2">
            {form.returnDate ? 'Round trip' : 'One way'} ·{' '}
            {Number(form.passengers) === 1
              ? '1 passenger'
              : `${form.passengers} passengers`}
          </p>
        )}
      </div>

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

      {(form.from || form.to) && (
        <FlightFilters form={form} errors={filterErrors} />
      )}

      {!form.from || !form.to || !form.departureDate ? (
        <EmptyState
          title="Where are you flying?"
          description="Enter the airports, a departure date and the passengers above, then search."
        />
      ) : (
        results && (
          <Results
            results={results}
            form={form}
            hasFilters={hasFilters}
            picked={picked}
          />
        )
      )}
    </div>
  );
}

function SearchBar({ form }: { form: FlightSearchForm }) {
  return (
    <SearchPill action="/flights" label="Search flights">
      <AirportFields from={form.from} to={form.to} />
      <SearchField
        label="Departure"
        name="departureDate"
        type="date"
        defaultValue={form.departureDate}
        required
      />
      <SearchField
        label="Return (optional)"
        name="returnDate"
        type="date"
        defaultValue={form.returnDate}
      />
      <SearchField
        label="Passengers"
        name="passengers"
        type="number"
        min={1}
        max={MAX_PASSENGERS}
        defaultValue={form.passengers}
        required
      />
    </SearchPill>
  );
}

function Results({
  results,
  form,
  hasFilters,
  picked,
}: {
  results: OneWay | RoundTrip;
  form: FlightSearchForm;
  hasFilters: boolean;
  picked: { outbound: PickedFlight | null; back: PickedFlight | null };
}) {
  const choice = readTripChoice({
    cabin: form.cabin,
    passengers: form.passengers,
  });
  const pick: RoundTripPick = {
    outboundFlightId: picked.outbound?.id ?? '',
    returnFlightId: picked.back?.id ?? '',
  };
  const lists =
    'outbound' in results
      ? [
          {
            id: 'outbound',
            title: `Outbound, ${form.from} to ${form.to}`,
            page: results.outbound,
            field: 'outboundFlightId' as const,
          },
          {
            id: 'return',
            title: `Return, ${form.to} to ${form.from}`,
            page: results.return,
            field: 'returnFlightId' as const,
          },
        ]
      : [{ id: 'results', title: null, page: results, field: null }];

  const meta = lists[0].page.meta;
  const totalPages = Math.max(...lists.map(({ page }) => page.meta.totalPages));
  const empty = (
    <EmptyState
      title="No flights found"
      description={
        hasFilters
          ? 'No flight matches these filters. Clear them to see every flight.'
          : 'No flight has enough free seats on this date. Try another date or airport.'
      }
      action={
        hasFilters ? (
          <LinkButton
            href={flightSearchHref(form, {
              cabin: '',
              minPrice: '',
              maxPrice: '',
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
  );

  return (
    // The margin keeps a focused link above the bar at the bottom.
    <div className="flex flex-col gap-8 [&_li_a]:scroll-mb-56 md:[&_li_a]:scroll-mb-32">
      {'outbound' in results && (
        <p className="text-text-2">
          Select one outbound and one return flight, then continue with both.
        </p>
      )}
      {lists.map(({ id, title, page, field }) => (
        <section
          key={id}
          aria-labelledby={title ? id : undefined}
          aria-label={title ? undefined : 'Results'}
          className="flex flex-col gap-4"
        >
          {title && (
            <h2 id={id} className="text-section">
              {title} <span className="text-text-2">({page.meta.total})</span>
            </h2>
          )}
          {page.items.length === 0 ? (
            empty
          ) : (
            <ul className="grid gap-4 lg:grid-cols-2">
              {page.items.map((flight) => (
                <li key={flight.id}>
                  <FlightCard
                    flight={flight}
                    detailsHref={flightDetailsHref(
                      flight.id,
                      // The outbound flight takes the picked return with it.
                      field === 'outboundFlightId' && pick.returnFlightId
                        ? {
                            ...choice,
                            returnFlightId: pick.returnFlightId,
                            returnCabin: choice.cabin,
                          }
                        : choice,
                    )}
                    selected={field !== null && pick[field] === flight.id}
                    action={
                      field && (
                        <PickLink
                          flight={flight}
                          picked={pick[field] === flight.id}
                          href={flightSearchHref(form, {
                            ...pick,
                            [field]: pick[field] === flight.id ? '' : flight.id,
                            page: meta.page,
                          })}
                        />
                      )
                    }
                  />
                </li>
              ))}
            </ul>
          )}
        </section>
      ))}
      <Pagination
        page={meta.page}
        totalPages={totalPages}
        hrefFor={(target) => flightSearchHref(form, { ...pick, page: target })}
      />
      {'outbound' in results && (picked.outbound || picked.back) && (
        <RoundTripBar
          outbound={picked.outbound}
          back={picked.back}
          choice={choice}
        />
      )}
    </div>
  );
}

/** Picks a flight of a round trip, or drops it again. The page stays in place. */
function PickLink({
  flight,
  picked,
  href,
}: {
  flight: Flight;
  picked: boolean;
  href: string;
}) {
  return (
    <LinkButton
      href={href}
      variant="secondary"
      replace
      scroll={false}
      prefetch={false}
    >
      {picked ? 'Remove' : 'Select'}
      <span className="sr-only"> flight {flight.flightNumber}</span>
    </LinkButton>
  );
}
