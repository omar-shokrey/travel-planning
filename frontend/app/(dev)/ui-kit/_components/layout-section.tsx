import { LinkButton } from '@/components/ui/link-button';
import {
  SearchField,
  SearchPill,
  SearchSelect,
} from '@/components/ui/search-pill';
import { SegmentedControl } from '@/components/ui/segmented-control';
import { DemoGuest } from './demo-account';

const AIRPORTS = [
  { value: 'CAI', label: 'Cairo' },
  { value: 'DXB', label: 'Dubai' },
  { value: 'JFK', label: 'New York' },
];

const CITIES = [
  { value: 'cairo', label: 'Cairo, Egypt' },
  { value: 'paris', label: 'Paris, France' },
];

export function LayoutSection() {
  return (
    <section aria-labelledby="layout" className="flex flex-col gap-8">
      <h2 id="layout" className="text-section">
        Search and layout
      </h2>
      <SegmentedControl
        label="What to search"
        segments={[
          {
            value: 'flights',
            label: 'Flights',
            content: (
              <SearchPill action="/ui-kit" label="Search flights">
                <SearchField
                  label="From"
                  name="from"
                  placeholder="Airport"
                  options={AIRPORTS}
                  required
                />
                <SearchField
                  label="To"
                  name="to"
                  placeholder="Airport"
                  options={AIRPORTS}
                  required
                />
                <SearchField label="Departure" name="date" type="date" />
                <SearchField
                  label="Passengers"
                  name="passengers"
                  type="number"
                  min={1}
                  max={9}
                  defaultValue={1}
                />
              </SearchPill>
            ),
          },
          {
            value: 'hotels',
            label: 'Hotels',
            content: (
              <SearchPill action="/ui-kit" label="Search hotels">
                <SearchSelect
                  label="Where"
                  name="city"
                  placeholder="Choose a city"
                  options={CITIES}
                />
                <SearchField label="Check in" name="checkIn" type="date" />
                <SearchField label="Check out" name="checkOut" type="date" />
                <SearchField
                  label="Guests"
                  name="guests"
                  type="number"
                  min={1}
                  defaultValue={2}
                />
              </SearchPill>
            ),
          },
        ]}
      />
      <div className="flex flex-col items-start gap-4">
        <h3 className="text-card-title">Header for a guest</h3>
        <DemoGuest />
        <LinkButton href="/ui-kit/console" variant="secondary">
          Open the console layout
        </LinkButton>
      </div>
    </section>
  );
}
