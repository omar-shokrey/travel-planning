export interface City {
  id: string;
  name: string;
  countryName: string;
}

/**
 * TODO(backend): the API has no route that lists the cities. These are the
 * rows of docs/requirements/reference-data/cities.csv, with their real ids.
 * Replace them with the route when it exists.
 */
export const CITIES: City[] = [
  { id: 'cairo', name: 'Cairo', countryName: 'Egypt' },
  { id: 'dubai', name: 'Dubai', countryName: 'United Arab Emirates' },
  { id: 'london', name: 'London', countryName: 'United Kingdom' },
  { id: 'new_york', name: 'New York', countryName: 'United States' },
  { id: 'paris', name: 'Paris', countryName: 'France' },
  { id: 'tokyo', name: 'Tokyo', countryName: 'Japan' },
  { id: 'riyadh', name: 'Riyadh', countryName: 'Saudi Arabia' },
  { id: 'frankfurt', name: 'Frankfurt', countryName: 'Germany' },
];
