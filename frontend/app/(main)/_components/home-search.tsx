import { SearchField, SearchPill } from '@/components/ui/search-pill';
import { SegmentedControl } from '@/components/ui/segmented-control';
import { CITIES } from '@/lib/api/mocks/cities';

// The same limits as the API (FLT-11, HTL-11).
const MAX_PASSENGERS = 9;
const MAX_GUESTS = 100;

const CITY_OPTIONS = CITIES.map(({ id, name, countryName }) => ({
  value: id,
  label: `${name}, ${countryName}`,
}));

const AIRPORT_CODE = {
  placeholder: 'Code, such as CAI',
  pattern: '[A-Za-z]{3}',
  title: 'The 3 letters of an airport, such as CAI',
  maxLength: 3,
  autoCapitalize: 'characters',
  autoComplete: 'off',
  required: true,
};

export function HomeSearch() {
  return (
    <SegmentedControl
      label="What to search"
      segments={[
        { value: 'flights', label: 'Flights', content: <FlightSearch /> },
        { value: 'hotels', label: 'Hotels', content: <HotelSearch /> },
      ]}
    />
  );
}

function FlightSearch() {
  return (
    <SearchPill action="/flights" label="Search flights">
      <SearchField label="From" name="from" {...AIRPORT_CODE} />
      <SearchField label="To" name="to" {...AIRPORT_CODE} />
      <SearchField
        label="Departure"
        name="departureDate"
        type="date"
        required
      />
      <SearchField label="Return (optional)" name="returnDate" type="date" />
      <SearchField
        label="Passengers"
        name="passengers"
        type="number"
        min={1}
        max={MAX_PASSENGERS}
        defaultValue={1}
        required
      />
    </SearchPill>
  );
}

function HotelSearch() {
  return (
    <SearchPill action="/hotels" label="Search hotels">
      <SearchField
        label="Where"
        name="cityId"
        placeholder="Choose a city"
        options={CITY_OPTIONS}
        autoComplete="off"
        required
      />
      <SearchField label="Check in" name="checkIn" type="date" required />
      <SearchField label="Check out" name="checkOut" type="date" required />
      <SearchField
        label="Guests"
        name="guests"
        type="number"
        min={1}
        max={MAX_GUESTS}
        defaultValue={2}
        required
      />
    </SearchPill>
  );
}
