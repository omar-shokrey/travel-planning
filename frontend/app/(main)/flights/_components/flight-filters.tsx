import Form from 'next/form';
import { Button } from '@/components/ui/button';
import { Field } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import { CABIN_LABELS } from '@/lib/cabin-class';
import type { FlightSearchForm } from '@/lib/flight-search';

const SEARCH_FIELDS = [
  'from',
  'to',
  'departureDate',
  'returnDate',
  'passengers',
] as const;

/**
 * FLT-15 and the cabin of FLT-12. A GET form, like the search bar: the
 * search itself travels in hidden fields, so a filter never loses it.
 */
export function FlightFilters({
  form,
  errors,
}: {
  form: FlightSearchForm;
  errors: Record<string, string | undefined>;
}) {
  return (
    <Form
      action="/flights"
      aria-label="Filter and sort flights"
      className="grid gap-4 md:grid-cols-2 lg:grid-cols-[repeat(5,minmax(0,1fr))_auto] lg:items-start"
    >
      {SEARCH_FIELDS.map(
        (name) =>
          form[name] && (
            <input key={name} type="hidden" name={name} value={form[name]} />
          ),
      )}
      <Field label="Cabin" optional error={errors.cabin}>
        {(control) => (
          <Select {...control} name="cabin" defaultValue={form.cabin}>
            <option value="">Any cabin</option>
            {Object.entries(CABIN_LABELS).map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </Select>
        )}
      </Field>
      <Field label="Min price (USD)" optional error={errors.minPrice}>
        {(control) => (
          <Input
            {...control}
            name="minPrice"
            type="number"
            min={0}
            step="any"
            inputMode="decimal"
            defaultValue={form.minPrice}
          />
        )}
      </Field>
      <Field label="Max price (USD)" optional error={errors.maxPrice}>
        {(control) => (
          <Input
            {...control}
            name="maxPrice"
            type="number"
            min={0}
            step="any"
            inputMode="decimal"
            defaultValue={form.maxPrice}
          />
        )}
      </Field>
      <Field label="Sort by" optional error={errors.sortBy}>
        {(control) => (
          <Select {...control} name="sortBy" defaultValue={form.sortBy}>
            <option value="">Departure time</option>
            <option value="price">Price</option>
            <option value="duration">Duration</option>
          </Select>
        )}
      </Field>
      <Field label="Order" optional error={errors.sortOrder}>
        {(control) => (
          <Select {...control} name="sortOrder" defaultValue={form.sortOrder}>
            <option value="">Lowest or earliest first</option>
            <option value="desc">Highest or latest first</option>
          </Select>
        )}
      </Field>
      <Button type="submit" variant="secondary" className="lg:mt-5">
        Apply
      </Button>
    </Form>
  );
}
