import Form from 'next/form';
import { Button } from '@/components/ui/button';
import { Field } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import type { HotelSearchForm } from '@/lib/hotel-search';

const SEARCH_FIELDS = [
  'cityId',
  'countryCode',
  'checkIn',
  'checkOut',
  'guests',
  'rooms',
] as const;

/**
 * HTL-12. A GET form, like the search bar: the search itself travels in
 * hidden fields, so a filter never loses it.
 */
export function HotelFilters({
  form,
  errors,
}: {
  form: HotelSearchForm;
  errors: Record<string, string | undefined>;
}) {
  return (
    <Form
      action="/hotels"
      aria-label="Filter and sort hotels"
      className="grid gap-4 md:grid-cols-2 lg:grid-cols-[repeat(5,minmax(0,1fr))_auto] lg:items-start"
    >
      {SEARCH_FIELDS.map(
        (name) =>
          form[name] && (
            <input key={name} type="hidden" name={name} value={form[name]} />
          ),
      )}
      <Field label="Min price per night (USD)" optional error={errors.minPrice}>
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
      <Field label="Max price per night (USD)" optional error={errors.maxPrice}>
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
      <Field label="Rating" optional error={errors.minRating}>
        {(control) => (
          <Select {...control} name="minRating" defaultValue={form.minRating}>
            <option value="">Any rating</option>
            {[5, 4, 3, 2, 1].map((rating) => (
              <option key={rating} value={rating}>
                {rating === 5 ? '5 only' : `${rating} or more`}
              </option>
            ))}
          </Select>
        )}
      </Field>
      <Field label="Sort by" optional error={errors.sortBy}>
        {(control) => (
          <Select {...control} name="sortBy" defaultValue={form.sortBy}>
            <option value="">Name</option>
            <option value="price">Price per night</option>
            <option value="rating">Rating</option>
          </Select>
        )}
      </Field>
      <Field label="Order" optional error={errors.sortOrder}>
        {(control) => (
          <Select {...control} name="sortOrder" defaultValue={form.sortOrder}>
            <option value="">Lowest or A to Z first</option>
            <option value="desc">Highest or Z to A first</option>
          </Select>
        )}
      </Field>
      <Button type="submit" variant="secondary" className="lg:mt-5">
        Apply
      </Button>
    </Form>
  );
}
