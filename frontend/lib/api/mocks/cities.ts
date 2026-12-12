export interface City {
  id: string;
  name: string;
  countryCode: string;
  countryName: string;
}

/**
 * TODO(backend): the API has no route that lists the cities. These are the
 * rows of docs/requirements/reference-data/cities.csv, with their real ids.
 * Replace them with the route when it exists.
 */
export const CITIES: City[] = [
  { id: 'cairo', name: 'Cairo', countryCode: 'EG', countryName: 'Egypt' },
  {
    id: 'dubai',
    name: 'Dubai',
    countryCode: 'AE',
    countryName: 'United Arab Emirates',
  },
  {
    id: 'london',
    name: 'London',
    countryCode: 'GB',
    countryName: 'United Kingdom',
  },
  {
    id: 'new_york',
    name: 'New York',
    countryCode: 'US',
    countryName: 'United States',
  },
  { id: 'paris', name: 'Paris', countryCode: 'FR', countryName: 'France' },
  { id: 'tokyo', name: 'Tokyo', countryCode: 'JP', countryName: 'Japan' },
  {
    id: 'riyadh',
    name: 'Riyadh',
    countryCode: 'SA',
    countryName: 'Saudi Arabia',
  },
  {
    id: 'frankfurt',
    name: 'Frankfurt',
    countryCode: 'DE',
    countryName: 'Germany',
  },
];
