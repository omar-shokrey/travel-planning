'use client';

import { useState } from 'react';
import { FlightCard } from '@/components/flight-card';
import { HotelCard } from '@/components/hotel-card';
import { hotelDetailsHref } from '@/lib/hotel-details';
import { Button } from '@/components/ui/button';
import { Radio, RadioGroup } from '@/components/ui/choice';
import { EmptyState } from '@/components/ui/empty-state';
import { Field, FieldError } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { Notice } from '@/components/ui/notice';
import { Select } from '@/components/ui/select';
import { api } from '@/lib/api/client';
import type { Paginated, Schemas } from '@/lib/api/types';
import { CABIN_LABELS } from '@/lib/cabin-class';
import { flightDetailsHref, readTripChoice } from '@/lib/flight-trip';
import { formatDate } from '@/lib/format-date';
import { textOf, useApiForm } from '@/lib/use-api-form';
import { cityName } from './labels';

type CityGroup = Schemas['ItineraryDetailResponseDto']['cityGroups'][number];
type Hotels = Paginated<Schemas['ItineraryHotelResponseDto']>;
type Flights = Schemas['ItineraryFlightsResponseDto'];
type FlightPage = Schemas['FlightSearchPageDto'];
type Query = Record<string, string>;

/** The values of a form, without the empty ones (README, "Empty filters"). */
function queryOf(data: FormData, names: string[]): Query {
  return Object.fromEntries(
    names
      .map((name) => [name, textOf(data, name).trim()])
      .filter(([, value]) => value !== ''),
  );
}

function Pager({
  meta,
  pending,
  onPage,
}: {
  meta: Schemas['PaginationMeta'];
  pending: boolean;
  onPage: (page: number) => void;
}) {
  if (meta.totalPages <= 1) return null;
  return (
    <div className="flex items-center justify-between gap-3">
      <Button
        variant="secondary"
        disabled={pending || meta.page <= 1}
        onClick={() => onPage(meta.page - 1)}
      >
        Previous
      </Button>
      <p className="text-small text-text-2">
        Page {meta.page} of {meta.totalPages}
      </p>
      <Button
        variant="secondary"
        disabled={pending || meta.page >= meta.totalPages}
        onClick={() => onPage(meta.page + 1)}
      >
        Next
      </Button>
    </div>
  );
}

/** ITN-25: hotels with free rooms for the dates of one city group. */
export function HotelSearch({
  itineraryId,
  cityGroups,
}: {
  itineraryId: string;
  cityGroups: CityGroup[];
}) {
  const [query, setQuery] = useState<Query | null>(null);
  const [results, setResults] = useState<Hotels | null>(null);
  const [paging, setPaging] = useState(false);
  const [pageError, setPageError] = useState<string | null>(null);

  async function load(next: Query, page?: number) {
    const { data } = await api.get<Hotels>(
      `/itineraries/${encodeURIComponent(itineraryId)}/hotels`,
      { params: { ...next, page } },
    );
    setQuery(next);
    setResults(data);
  }

  /** A new search: if it fails, the old results must not look like its answer. */
  async function search(next: Query) {
    setPageError(null);
    try {
      await load(next);
    } catch (failure) {
      setResults(null);
      throw failure;
    }
  }

  const { onSubmit, pending, error, fieldErrors } = useApiForm((data) =>
    search(queryOf(data, ['firstDayNumber', 'guests', 'rooms'])),
  );

  async function goTo(page: number) {
    if (!query) return;
    setPaging(true);
    setPageError(null);
    try {
      await load(query, page);
    } catch {
      setPageError('That page could not be loaded. Try again.');
    } finally {
      setPaging(false);
    }
  }

  const stay = results?.items[0];

  return (
    <div className="flex flex-col gap-4">
      <form
        onSubmit={onSubmit}
        className="grid gap-4 md:grid-cols-[2fr_1fr_1fr_auto] md:items-start"
      >
        <Field
          label="Stay"
          hint="The dates follow from the days of the group."
          error={fieldErrors.firstDayNumber}
        >
          {(control) => (
            <Select {...control} name="firstDayNumber" required>
              {cityGroups.map((group) => (
                <option key={group.firstDayNumber} value={group.firstDayNumber}>
                  {cityName(group.cityId)}, day {group.firstDayNumber}
                  {group.lastDayNumber > group.firstDayNumber &&
                    ` to ${group.lastDayNumber}`}
                </option>
              ))}
            </Select>
          )}
        </Field>
        <Field label="Guests" error={fieldErrors.guests}>
          {(control) => (
            <Input
              {...control}
              name="guests"
              type="number"
              inputMode="numeric"
              min={1}
              defaultValue={2}
              required
            />
          )}
        </Field>
        <Field label="Rooms" error={fieldErrors.rooms}>
          {(control) => (
            <Input
              {...control}
              name="rooms"
              type="number"
              inputMode="numeric"
              min={1}
              defaultValue={1}
              required
            />
          )}
        </Field>
        <Button type="submit" loading={pending} className="md:mt-5">
          Find hotels
        </Button>
      </form>

      {error && <Notice tone="danger">{error}</Notice>}
      {pageError && <Notice tone="danger">{pageError}</Notice>}

      {results &&
        (results.items.length === 0 ? (
          <EmptyState
            title="No hotels free"
            description="No hotel in this city has enough free rooms for these nights. Try fewer guests or rooms."
          />
        ) : (
          <>
            {stay && (
              <p className="text-small text-text-2">
                Check-in{' '}
                <time dateTime={stay.checkIn}>{formatDate(stay.checkIn)}</time>,
                check-out{' '}
                <time dateTime={stay.checkOut}>
                  {formatDate(stay.checkOut)}
                </time>
                .
              </p>
            )}
            <ul className="grid gap-4 md:grid-cols-2">
              {results.items.map((hotel) => (
                <li key={hotel.id}>
                  <HotelCard
                    hotel={hotel}
                    href={hotelDetailsHref(hotel.id, {
                      checkIn: hotel.checkIn,
                      checkOut: hotel.checkOut,
                      guests: query?.guests ?? '',
                      rooms: query?.rooms ?? '',
                    })}
                  />
                </li>
              ))}
            </ul>
            <Pager
              meta={results.meta}
              pending={paging || pending}
              onPage={(page) => void goTo(page)}
            />
          </>
        ))}
    </div>
  );
}

function FlightList({
  title,
  page,
  query,
}: {
  title: string;
  page: FlightPage;
  query: Query;
}) {
  // The cabin and the passengers of this search go on to the details page.
  const choice = readTripChoice({
    cabin: query.cabin,
    passengers: query.passengers,
  });
  return (
    <section aria-label={title} className="flex flex-col gap-3">
      <h3 className="text-card-title">{title}</h3>
      {page.items.length === 0 ? (
        <p className="text-text-2">
          {/* Both lists share one pager, so the shorter one runs out first. */}
          {page.meta.total === 0
            ? 'No flight has enough free seats on this date.'
            : 'No more flights on this page.'}
        </p>
      ) : (
        <ul className="flex flex-col gap-3">
          {page.items.map((flight) => (
            <li key={flight.id}>
              <FlightCard
                flight={flight}
                detailsHref={flightDetailsHref(flight.id, choice)}
              />
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

/**
 * ITN-26: flights from an airport the traveller picks to the first day's
 * city, and back on the last day, unless other dates are given.
 */
export function FlightSearch({
  itineraryId,
  startDate,
  lastDate,
}: {
  itineraryId: string;
  startDate: string;
  lastDate: string;
}) {
  const [query, setQuery] = useState<Query | null>(null);
  const [results, setResults] = useState<Flights | null>(null);
  const [paging, setPaging] = useState(false);
  const [pageError, setPageError] = useState<string | null>(null);
  const [tripType, setTripType] = useState('round_trip');

  async function load(next: Query, page?: number) {
    const { data } = await api.get<Flights>(
      `/itineraries/${encodeURIComponent(itineraryId)}/flights`,
      { params: { ...next, page } },
    );
    setQuery(next);
    setResults(data);
  }

  /** A new search: if it fails, the old results must not look like its answer. */
  async function search(next: Query) {
    setPageError(null);
    try {
      await load(next);
    } catch (failure) {
      setResults(null);
      throw failure;
    }
  }

  const { onSubmit, pending, error, fieldErrors } = useApiForm((data) => {
    const next = queryOf(data, [
      'originAirport',
      'tripType',
      'passengers',
      'departureDate',
      'returnDate',
      'cabin',
    ]);
    if (next.tripType === 'one_way') delete next.returnDate;
    return search(next);
  });

  async function goTo(page: number) {
    if (!query) return;
    setPaging(true);
    setPageError(null);
    try {
      await load(query, page);
    } catch {
      setPageError('That page could not be loaded. Try again.');
    } finally {
      setPaging(false);
    }
  }

  const searched = results?.search;
  const meta = results
    ? {
        ...results.outbound.meta,
        totalPages: Math.max(
          results.outbound.meta.totalPages,
          results.return?.meta.totalPages ?? 0,
        ),
      }
    : null;

  return (
    <div className="flex flex-col gap-4">
      <form onSubmit={onSubmit} className="flex flex-col gap-4">
        <div className="grid gap-4 md:grid-cols-3">
          <Field
            label="From airport"
            hint="Its 3-letter code, such as CAI."
            error={fieldErrors.originAirport}
          >
            {(control) => (
              <Input
                {...control}
                name="originAirport"
                required
                maxLength={3}
                pattern="[A-Za-z]{3}"
                title="The 3 letters of an airport, such as CAI"
                autoCapitalize="characters"
                autoComplete="off"
              />
            )}
          </Field>
          <Field label="Passengers" error={fieldErrors.passengers}>
            {(control) => (
              <Input
                {...control}
                name="passengers"
                type="number"
                inputMode="numeric"
                min={1}
                max={9}
                defaultValue={1}
                required
              />
            )}
          </Field>
          <Field label="Cabin" optional error={fieldErrors.cabin}>
            {(control) => (
              <Select {...control} name="cabin" defaultValue="">
                <option value="">Any cabin</option>
                {Object.entries(CABIN_LABELS).map(([value, label]) => (
                  <option key={value} value={value}>
                    {label}
                  </option>
                ))}
              </Select>
            )}
          </Field>
        </div>
        <div>
          <RadioGroup legend="Trip">
            <Radio
              name="tripType"
              value="round_trip"
              label="Round trip"
              checked={tripType === 'round_trip'}
              onChange={() => setTripType('round_trip')}
            />
            <Radio
              name="tripType"
              value="one_way"
              label="One way"
              checked={tripType === 'one_way'}
              onChange={() => setTripType('one_way')}
            />
          </RadioGroup>
          {fieldErrors.tripType && (
            <FieldError>{fieldErrors.tripType}</FieldError>
          )}
        </div>
        <div className="grid gap-4 md:grid-cols-3 md:items-start">
          <Field
            label="Outbound"
            hint="The first day of the itinerary."
            error={fieldErrors.departureDate}
          >
            {(control) => (
              <Input
                {...control}
                name="departureDate"
                type="date"
                defaultValue={startDate}
                required
              />
            )}
          </Field>
          {tripType === 'round_trip' && (
            <Field
              label="Return"
              hint="The last day of the itinerary."
              error={fieldErrors.returnDate}
            >
              {(control) => (
                <Input
                  {...control}
                  name="returnDate"
                  type="date"
                  defaultValue={lastDate}
                  required
                />
              )}
            </Field>
          )}
          <Button type="submit" loading={pending} className="md:mt-5">
            Find flights
          </Button>
        </div>
      </form>

      {error && <Notice tone="danger">{error}</Notice>}
      {pageError && <Notice tone="danger">{pageError}</Notice>}

      {results && searched && query && (
        <>
          <p className="text-small text-text-2">
            {searched.originAirport} to {cityName(searched.cityId)} (
            {searched.destinationAirports.join(', ')})
          </p>
          <FlightList
            title={`Outbound, ${formatDate(searched.departureDate)}`}
            page={results.outbound}
            query={query}
          />
          {results.return && searched.returnDate && (
            <FlightList
              title={`Return, ${formatDate(searched.returnDate)}`}
              page={results.return}
              query={query}
            />
          )}
          {meta && (
            <Pager
              meta={meta}
              pending={paging || pending}
              onPage={(page) => void goTo(page)}
            />
          )}
        </>
      )}
    </div>
  );
}
