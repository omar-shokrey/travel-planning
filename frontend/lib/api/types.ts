import type { components } from '../api-types.ts';

/** The DTOs of the API by name: `Schemas['FlightResponseDto']`. */
export type Schemas = components['schemas'];

export type User = Schemas['UserResponseDto'];
export type Role = Schemas['Role'];

/** A page of a list (GEN-05): `Paginated<Schemas['AirportResponseDto']>`. */
export interface Paginated<Item> {
  items: Item[];
  meta: Schemas['PaginationMeta'];
}
