import type { components } from '../api-types.ts';

/** The DTOs of the API by name: `Schemas['FlightResponseDto']`. */
export type Schemas = components['schemas'];

export type User = Schemas['UserResponseDto'];
export type Role = Schemas['Role'];
