import type { AxiosInstance } from 'axios';
import type { Paginated, Schemas } from '@/lib/api/types';

export type Provider = Schemas['ProviderListItemResponseDto'];

/** The largest page the API serves (MAX_PAGE_SIZE). */
const PAGE_SIZE = 50;
/** A stop, so a very long list cannot keep the page waiting: 2,000 providers. */
const MAX_PAGES = 40;

/**
 * Every airline and hotel, by name (ACC-13, ACC-15), read page by page from
 * `GET /api/admin/providers`. `stopWhen` ends early, once what is needed is found.
 */
export async function loadProviders(
  api: AxiosInstance,
  stopWhen: (loaded: Provider[]) => boolean = () => false,
): Promise<Provider[]> {
  const providers: Provider[] = [];
  for (let page = 1; page <= MAX_PAGES; page += 1) {
    const { data } = await api.get<Paginated<Provider>>('/admin/providers', {
      params: { page, limit: PAGE_SIZE },
    });
    providers.push(...data.items);
    if (page >= data.meta.totalPages || stopWhen(providers)) break;
  }
  return providers;
}
