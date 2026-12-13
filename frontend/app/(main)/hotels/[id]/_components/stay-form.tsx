import Form from 'next/form';
import { Button } from '@/components/ui/button';
import { Field } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import type { HotelStay } from '@/lib/hotel-details';

// The same limits as the hotel search (HTL-11).
const MAX_GUESTS = 100;
const MAX_ROOMS = 20;

/**
 * HTL-02, HTL-15: the dates of the stay. A GET form, so it reloads the hotel
 * page with them in the address, under the hotel search's names.
 */
export function StayForm({
  hotelId,
  stay,
  errors,
}: {
  hotelId: string;
  stay: HotelStay;
  errors: Record<string, string | undefined>;
}) {
  return (
    <Form
      action={`/hotels/${encodeURIComponent(hotelId)}`}
      aria-label="Your stay"
      className="grid gap-4 sm:grid-cols-2"
    >
      <Field label="Check in" error={errors.checkIn}>
        {(control) => (
          <Input
            {...control}
            name="checkIn"
            type="date"
            defaultValue={stay.checkIn}
          />
        )}
      </Field>
      <Field label="Check out" error={errors.checkOut}>
        {(control) => (
          <Input
            {...control}
            name="checkOut"
            type="date"
            defaultValue={stay.checkOut}
          />
        )}
      </Field>
      <Field label="Guests" optional>
        {(control) => (
          <Input
            {...control}
            name="guests"
            type="number"
            min={1}
            max={MAX_GUESTS}
            step={1}
            inputMode="numeric"
            defaultValue={stay.guests || '2'}
          />
        )}
      </Field>
      <Field label="Rooms" optional>
        {(control) => (
          <Input
            {...control}
            name="rooms"
            type="number"
            min={1}
            max={MAX_ROOMS}
            step={1}
            inputMode="numeric"
            defaultValue={stay.rooms || '1'}
          />
        )}
      </Field>
      <Button type="submit" className="sm:col-span-2">
        {stay.checkIn && stay.checkOut ? 'Change dates' : 'See free rooms'}
      </Button>
    </Form>
  );
}
