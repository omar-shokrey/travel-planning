'use client';

import { useState } from 'react';
import { SearchSelect } from '@/components/ui/search-pill';
import { CITIES } from '@/lib/api/mocks/cities';
import { COUNTRIES } from '@/lib/api/mocks/countries';

const COUNTRY_OPTIONS = COUNTRIES.map(({ code, name }) => ({
  value: code,
  label: name,
}));

/**
 * Where a hotel search looks (HTL-11): a country, a city, or both. With a
 * country the city is optional and the list shows only its cities; without
 * one a city is required. The search sends the city when there is one.
 */
export function WhereFields({
  cityId,
  countryCode,
}: {
  cityId: string;
  countryCode: string;
}) {
  const [country, setCountry] = useState(
    countryCode || CITIES.find(({ id }) => id === cityId)?.countryCode || '',
  );
  const [city, setCity] = useState(cityId);
  const cities = CITIES.filter(
    (option) => !country || option.countryCode === country,
  );

  return (
    <>
      <SearchSelect
        label="Country"
        name="countryCode"
        placeholder="Any country"
        options={COUNTRY_OPTIONS}
        value={country}
        onChange={(event) => {
          const next = event.target.value;
          setCountry(next);
          // A city of another country would not match: choose again.
          if (CITIES.find(({ id }) => id === city)?.countryCode !== next) {
            setCity('');
          }
        }}
      />
      <SearchSelect
        label="Where"
        name="cityId"
        placeholder={country ? 'Any city' : 'Choose a city'}
        options={cities.map(({ id, name, countryName }) => ({
          value: id,
          label: country ? name : `${name}, ${countryName}`,
        }))}
        value={city}
        onChange={(event) => setCity(event.target.value)}
        required={!country}
      />
    </>
  );
}
