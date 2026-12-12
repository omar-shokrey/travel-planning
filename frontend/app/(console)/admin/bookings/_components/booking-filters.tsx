import Form from 'next/form';
import { Button } from '@/components/ui/button';
import { Field } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { LinkButton } from '@/components/ui/link-button';
import { Select } from '@/components/ui/select';
import {
  type AdminBookingFilters,
  BOOKING_STATUSES,
  BOOKING_TYPES,
  hasBookingFilters,
} from '@/lib/admin-booking-filters';

/**
 * ACC-17. A GET form: the filters go into the address, so they survive a
 * reload and can be shared. The page leaves the empty ones out of the API call.
 */
export function BookingFilters({
  filters,
  errors,
}: {
  filters: AdminBookingFilters;
  errors: Record<string, string | undefined>;
}) {
  return (
    <Form
      action="/admin/bookings"
      aria-label="Filter bookings"
      className="grid gap-4 md:grid-cols-2 lg:grid-cols-[repeat(4,minmax(0,1fr))_auto_auto] lg:items-start"
    >
      <Field label="Type" optional error={errors.type}>
        {(control) => (
          <Select {...control} name="type" defaultValue={filters.type}>
            <option value="">All</option>
            {BOOKING_TYPES.map(({ value, label }) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </Select>
        )}
      </Field>
      <Field label="Status" optional error={errors.status}>
        {(control) => (
          <Select {...control} name="status" defaultValue={filters.status}>
            <option value="">Any status</option>
            {BOOKING_STATUSES.map(({ value, label }) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </Select>
        )}
      </Field>
      <Field
        label="Booked from"
        hint="The day the booking was made, UTC."
        optional
        error={errors.from}
      >
        {(control) => (
          <Input
            {...control}
            name="from"
            type="date"
            defaultValue={filters.from}
          />
        )}
      </Field>
      <Field
        label="Booked to"
        hint="This day included."
        optional
        error={errors.to}
      >
        {(control) => (
          <Input {...control} name="to" type="date" defaultValue={filters.to} />
        )}
      </Field>
      <Button type="submit" className="lg:mt-5">
        Apply
      </Button>
      {hasBookingFilters(filters) && (
        <LinkButton href="/admin/bookings" variant="ghost" className="lg:mt-5">
          Clear filters
        </LinkButton>
      )}
    </Form>
  );
}
