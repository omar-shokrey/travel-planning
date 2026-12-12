import { CABIN_LABELS } from './cabin-class.ts';

/** What the address of `/flights` holds, as typed: the home form's names. */
export interface FlightSearchForm {
  from: string;
  to: string;
  departureDate: string;
  returnDate: string;
  passengers: string;
  cabin: string;
  /** Whole dollars, as typed. The API takes cents. */
  minPrice: string;
  maxPrice: string;
  sortBy: string;
  sortOrder: string;
}

/**
 * The flights picked in the two lists of a round trip (FLT-12). They are in the
 * address, next to the search. A new search or filter starts without them.
 */
export interface RoundTripPick {
  outboundFlightId: string;
  returnFlightId: string;
}

export type SearchQuery = Record<string, string | string[] | undefined>;

export interface FlightSearch {
  form: FlightSearchForm;
  /** The query of `GET /flights/search`, or `null` when nothing can be asked yet. */
  params: Record<string, string | number> | null;
  page: number;
  /** Problems found before asking the API, by the name in the form. */
  errors: Partial<Record<keyof FlightSearchForm, string>>;
}

const SORT_BY = ['departureTime', 'price', 'duration'];
const SORT_ORDER = ['asc', 'desc'];

function one(value: string | string[] | undefined): string {
  return (Array.isArray(value) ? value[0] : value)?.trim() ?? '';
}

/** Whole dollars to cents, or `undefined` for an empty field, `NaN` for a wrong one. */
function toCents(text: string): number | undefined {
  if (!text) return undefined;
  const amount = Number(text);
  return Number.isFinite(amount) && amount >= 0
    ? Math.round(amount * 100)
    : Number.NaN;
}

/**
 * Reads the address of `/flights` (FLT-11, FLT-12, FLT-15). The home form
 * sends `from` and `to`, which the API calls `departureAirport` and
 * `arrivalAirport`. Empty fields are left out: the API refuses an empty value.
 */
export function readFlightSearch(query: SearchQuery): FlightSearch {
  const form: FlightSearchForm = {
    from: one(query.from).toUpperCase(),
    to: one(query.to).toUpperCase(),
    departureDate: one(query.departureDate),
    returnDate: one(query.returnDate),
    passengers: one(query.passengers) || '1',
    cabin: Object.hasOwn(CABIN_LABELS, one(query.cabin))
      ? one(query.cabin)
      : '',
    minPrice: one(query.minPrice),
    maxPrice: one(query.maxPrice),
    sortBy: SORT_BY.includes(one(query.sortBy)) ? one(query.sortBy) : '',
    sortOrder: SORT_ORDER.includes(one(query.sortOrder))
      ? one(query.sortOrder)
      : '',
  };
  const pageNumber = Number(one(query.page));
  const page = Number.isInteger(pageNumber) && pageNumber > 1 ? pageNumber : 1;

  const errors: FlightSearch['errors'] = {};
  const minPrice = toCents(form.minPrice);
  const maxPrice = toCents(form.maxPrice);
  if (Number.isNaN(minPrice)) errors.minPrice = 'Enter an amount of 0 or more';
  if (Number.isNaN(maxPrice)) errors.maxPrice = 'Enter an amount of 0 or more';
  if (
    minPrice !== undefined &&
    maxPrice !== undefined &&
    !Number.isNaN(minPrice) &&
    !Number.isNaN(maxPrice) &&
    minPrice > maxPrice
  ) {
    errors.maxPrice = 'The maximum price cannot be below the minimum price';
  }

  const ready =
    form.from !== '' &&
    form.to !== '' &&
    form.departureDate !== '' &&
    Object.keys(errors).length === 0;

  const all: Record<string, string | number | undefined> = {
    departureAirport: form.from,
    arrivalAirport: form.to,
    departureDate: form.departureDate,
    returnDate: form.returnDate,
    passengers: Number(form.passengers) || form.passengers,
    cabin: form.cabin,
    minPrice,
    maxPrice,
    sortBy: form.sortBy,
    sortOrder: form.sortOrder,
    page: page > 1 ? page : undefined,
  };
  const params = Object.fromEntries(
    Object.entries(all).filter(
      (entry): entry is [string, string | number] =>
        entry[1] !== undefined && entry[1] !== '',
    ),
  );

  return { form, params: ready ? params : null, page, errors };
}

/** The picked flights in the address of `/flights`, '' where there is none. */
export function readRoundTripPick(query: SearchQuery): RoundTripPick {
  return {
    outboundFlightId: one(query.outboundFlightId),
    returnFlightId: one(query.returnFlightId),
  };
}

/** The address of `/flights` with the form's values, empty ones left out. */
export function flightSearchHref(
  form: FlightSearchForm,
  changes: Partial<FlightSearchForm> &
    Partial<RoundTripPick> & { page?: number } = {},
): string {
  const params = new URLSearchParams();
  for (const [name, value] of Object.entries({ ...form, ...changes })) {
    if (
      value !== undefined &&
      value !== '' &&
      !(name === 'page' && value === 1)
    )
      params.set(name, String(value));
  }
  const search = params.toString();
  return search ? `/flights?${search}` : '/flights';
}

/** The time between two UTC moments, such as "12h 05m". */
export function formatDuration(departureAt: string, arrivalAt: string): string {
  const minutes = Math.round(
    (Date.parse(arrivalAt) - Date.parse(departureAt)) / 60_000,
  );
  if (!Number.isFinite(minutes) || minutes < 0) return '';
  const hours = Math.floor(minutes / 60);
  return `${hours}h ${String(minutes % 60).padStart(2, '0')}m`;
}
