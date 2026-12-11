import { CITIES } from '@/lib/api/mocks/cities';
import type { Schemas } from '@/lib/api/types';

/** The name of a city id, or the id itself if it is not in the list. */
export function cityName(id: string): string {
  return CITIES.find((city) => city.id === id)?.name ?? id;
}

export type BudgetCategory = Schemas['CreateBudgetEntryDto']['category'];

/** ITN-12: the four categories a day's budget is entered in. */
export const BUDGET_CATEGORIES: Record<BudgetCategory, string> = {
  food: 'Food',
  accommodation: 'Accommodation',
  local_transport: 'Transport in the city',
  activities: 'Activities',
};

/** The summary adds a fifth: the transport costs between cities (ITN-16). */
export const SUMMARY_CATEGORIES: Record<
  Schemas['BudgetCategoryTotalResponseDto']['category'],
  string
> = {
  ...BUDGET_CATEGORIES,
  intercity_transport: 'Transport between cities',
};
