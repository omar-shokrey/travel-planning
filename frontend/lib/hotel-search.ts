/** What the address of `/hotels` holds, as typed: the home form's names. */
export interface HotelSearchForm {
  cityId: string;
  countryCode: string;
  checkIn: string;
  checkOut: string;
  guests: string;
  rooms: string;
  /** Whole dollars per night, as typed. The API takes cents. */
  minPrice: string;
  maxPrice: string;
  minRating: string;
  sortBy: string;
  sortOrder: string;
}

export type SearchQuery = Record<string, string | string[] | undefined>;

export interface HotelSearch {
  form: HotelSearchForm;
  /** The query of `GET /hotels/search`, or `null` when nothing can be asked yet. */
  params: Record<string, string | number> | null;
  page: number;
  /** Problems found before asking the API, by the name in the form. */
  errors: Partial<Record<keyof HotelSearchForm, string>>;
}

const SORT_BY = ['name', 'price', 'rating'];
const SORT_ORDER = ['asc', 'desc'];
const RATINGS = ['1', '2', '3', '4', '5'];

function one(value: string | string[] | undefined): string {
  return (Array.isArray(value) ? value[0] : value)?.trim() ?? '';
}

/** Whole dollars to cents, `undefined` for an empty field, `NaN` for a wrong one. */
function toCents(text: string): number | undefined {
  if (!text) return undefined;
  const amount = Number(text);
  return Number.isFinite(amount) && amount >= 0
    ? Math.round(amount * 100)
    : Number.NaN;
}

/** A whole number of the address, or the text as it came when it is not one. */
function toNumber(text: string): number | string {
  const number = Number(text);
  return text !== '' && Number.isFinite(number) ? number : text;
}

/**
 * Reads the address of `/hotels` (HTL-11, HTL-12). A city card sends only
 * `cityId`: the search waits for the dates. Empty fields are left out, since
 * the API refuses an empty value.
 */
export function readHotelSearch(query: SearchQuery): HotelSearch {
  const form: HotelSearchForm = {
    cityId: one(query.cityId),
    countryCode: one(query.countryCode).toUpperCase(),
    checkIn: one(query.checkIn),
    checkOut: one(query.checkOut),
    guests: one(query.guests) || '2',
    rooms: one(query.rooms) || '1',
    minPrice: one(query.minPrice),
    maxPrice: one(query.maxPrice),
    minRating: RATINGS.includes(one(query.minRating))
      ? one(query.minRating)
      : '',
    sortBy: SORT_BY.includes(one(query.sortBy)) ? one(query.sortBy) : '',
    sortOrder: SORT_ORDER.includes(one(query.sortOrder))
      ? one(query.sortOrder)
      : '',
  };
  const pageNumber = Number(one(query.page));
  const page = Number.isInteger(pageNumber) && pageNumber > 1 ? pageNumber : 1;

  const errors: HotelSearch['errors'] = {};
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
    (form.cityId !== '' || form.countryCode !== '') &&
    form.checkIn !== '' &&
    form.checkOut !== '' &&
    Object.keys(errors).length === 0;

  const all: Record<string, string | number | undefined> = {
    cityId: form.cityId,
    // The API takes a city or a country, not both. A city is the narrower
    // choice: the country of the search bar only narrows the list of cities.
    countryCode: form.cityId ? undefined : form.countryCode,
    checkIn: form.checkIn,
    checkOut: form.checkOut,
    guests: toNumber(form.guests),
    rooms: toNumber(form.rooms),
    minPrice,
    maxPrice,
    minRating: form.minRating ? Number(form.minRating) : undefined,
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

/** The address of `/hotels` with the form's values, empty ones left out. */
export function hotelSearchHref(
  form: HotelSearchForm,
  changes: Partial<HotelSearchForm> & { page?: number } = {},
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
  return search ? `/hotels?${search}` : '/hotels';
}
