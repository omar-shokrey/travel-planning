import type { AxiosInstance } from 'axios';
import type { Airport } from '@/lib/airline-flights';
import type { Paginated } from '@/lib/api/types';

/** The largest page the API serves (MAX_PAGE_SIZE). */
const PAGE_SIZE = 50;
/** A stop, so a very long list cannot keep the page waiting. */
const MAX_PAGES = 20;

/**
 * Every airport of `GET /api/airports` (FLT-02), page by page, by city, for
 * the airport pickers. The list has no search, so all of it is read.
 */
export async function loadAirports(api: AxiosInstance): Promise<Airport[]> {
  const airports: Airport[] = [];
  for (let page = 1; page <= MAX_PAGES; page += 1) {
    const { data } = await api.get<Paginated<Airport>>('/airports', {
      params: { page, limit: PAGE_SIZE },
    });
    airports.push(...data.items);
    if (page >= data.meta.totalPages) break;
  }
  return airports.sort(
    (a, b) => a.cityName.localeCompare(b.cityName) || a.id.localeCompare(b.id),
  );
}
