import Form from 'next/form';
import { Button } from '@/components/ui/button';
import { Field } from '@/components/ui/field';
import { LinkButton } from '@/components/ui/link-button';
import { Select } from '@/components/ui/select';
import {
  BOOKING_FILTERS,
  type BookingFilter,
} from '@/lib/airline-flight-bookings';

/**
 * FLT-29. A GET form: the filter goes into the address, so it survives a
 * reload and can be shared. The page filters the API's answer.
 */
export function BookingFilterForm({
  action,
  filter,
}: {
  /** The address of the page, without a filter. */
  action: string;
  filter: BookingFilter | '';
}) {
  return (
    <Form
      action={action}
      role="search"
      aria-label="Filter bookings"
      className="grid gap-4 md:grid-cols-[minmax(0,16rem)_auto_auto] md:items-start md:justify-start"
    >
      <Field
        label="Status"
        hint="Confirmed includes completed bookings."
        optional
      >
        {(control) => (
          // The key shows the new value after "Clear filter", too.
          <Select key={filter} {...control} name="status" defaultValue={filter}>
            <option value="">All</option>
            {BOOKING_FILTERS.map(({ value, label }) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </Select>
        )}
      </Field>
      <Button type="submit" variant="secondary" className="md:mt-5">
        Apply
      </Button>
      {filter && (
        <LinkButton href={action} variant="ghost" className="md:mt-5">
          Clear filter
        </LinkButton>
      )}
    </Form>
  );
}
