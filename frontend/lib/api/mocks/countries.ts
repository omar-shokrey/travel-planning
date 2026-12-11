export interface Country {
  code: string;
  name: string;
}

/**
 * TODO(backend): the API has no route that lists the countries. These are the
 * rows of docs/requirements/reference-data/countries.csv, with their real
 * codes, sorted by name for the lists that show them. Replace them with the
 * route when it exists.
 */
export const COUNTRIES: Country[] = [
  { code: 'EG', name: 'Egypt' },
  { code: 'FR', name: 'France' },
  { code: 'DE', name: 'Germany' },
  { code: 'JP', name: 'Japan' },
  { code: 'SA', name: 'Saudi Arabia' },
  { code: 'AE', name: 'United Arab Emirates' },
  { code: 'GB', name: 'United Kingdom' },
  { code: 'US', name: 'United States' },
];

/** The name of a country code, or the code itself if it is not in the list. */
export function countryName(code: string): string {
  return COUNTRIES.find((country) => country.code === code)?.name ?? code;
}
