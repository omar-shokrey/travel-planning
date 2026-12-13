'use client';

import { useEffect, useState } from 'react';
import { SearchField } from '@/components/ui/search-pill';
import { api } from '@/lib/api/client';
import type { Paginated, Schemas } from '@/lib/api/types';

/** The largest page the API gives (GEN-05). */
const PAGE_LIMIT = 50;

const AIRPORT_CODE = {
  placeholder: 'Code, such as CAI',
  pattern: '[A-Za-z]{3}',
  title: 'The 3 letters of an airport, such as CAI',
  maxLength: 3,
  autoCapitalize: 'characters',
  autoComplete: 'off',
  required: true,
};

/**
 * The two airports of a flight search (FLT-11), with the airports of the API as
 * suggestions. Without an answer the fields still take a code, so the home page
 * stays static and works when the API is slow. `from` and `to` fill in the
 * codes of the current search, as on the results page.
 */
export function AirportFields({
  from,
  to,
}: { from?: string; to?: string } = {}) {
  const [options, setOptions] = useState<{ value: string; label: string }[]>();

  useEffect(() => {
    let current = true;
    api
      .get<Paginated<Schemas['AirportResponseDto']>>('/airports', {
        params: { limit: PAGE_LIMIT },
      })
      .then(({ data }) => {
        if (!current) return;
        setOptions(
          data.items.map(({ id, name }) => ({ value: id, label: name })),
        );
      })
      .catch(() => undefined);
    return () => {
      current = false;
    };
  }, []);

  return (
    <>
      <SearchField
        label="From"
        name="from"
        defaultValue={from}
        options={options}
        {...AIRPORT_CODE}
      />
      <SearchField
        label="To"
        name="to"
        defaultValue={to}
        options={options}
        {...AIRPORT_CODE}
      />
    </>
  );
}
