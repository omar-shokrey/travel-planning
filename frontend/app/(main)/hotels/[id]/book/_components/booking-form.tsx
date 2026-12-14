'use client';

import { BedDouble, Plus, Trash2, Users, X } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Field, FieldError } from '@/components/ui/field';
import { IconButton } from '@/components/ui/icon-button';
import { Input } from '@/components/ui/input';
import { LinkButton } from '@/components/ui/link-button';
import { Notice } from '@/components/ui/notice';
import { Price } from '@/components/ui/price';
import { Select } from '@/components/ui/select';
import { useToast } from '@/components/ui/toast';
import { PLATFORM_CURRENCY } from '@/lib/airline-flights';
import { ApiError, toApiError } from '@/lib/api/api-error';
import { api } from '@/lib/api/client';
import type { Schemas } from '@/lib/api/types';
import { asSentence } from '@/lib/booking-messages';
import {
  CHILD_AGE_MAX,
  guestErrors,
  type HotelBookingBlocker,
  hotelBookingBlocker,
  hotelPaymentHref,
  type RoomGuests,
  startGuests,
  stayTotal,
  toBookingBody,
} from '@/lib/hotel-booking';
import { useApiForm } from '@/lib/use-api-form';

type Room = Schemas['AvailableRoomResponseDto'];
type Booking = Schemas['HotelBookingResponseDto'];

const AGES = Array.from({ length: CHILD_AGE_MAX + 1 }, (_, age) => age);

/**
 * The guests of each chosen room (HTL-16) and one hold of all of them
 * (HTL-18). The guests are checked while they are typed; the API checks them
 * again. Every amount is the API's: the total is the sum of its room totals.
 */
export function BookingForm({
  hotelId,
  stay,
  rooms: chosenRooms,
  backHref,
}: {
  hotelId: string;
  stay: { checkIn: string; checkOut: string };
  rooms: Room[];
  backHref: string;
}) {
  const router = useRouter();
  const toast = useToast();
  const [rooms, setRooms] = useState(chosenRooms);
  const [guests, setGuests] = useState<RoomGuests[]>(() =>
    startGuests(chosenRooms.map((room) => room.id)),
  );
  const [blocker, setBlocker] = useState<HotelBookingBlocker | null>(null);
  const [resending, setResending] = useState(false);
  // Why the last link was not sent: shown instead of the request to open it.
  const [resendError, setResendError] = useState<string | null>(null);
  // After a hold the page is leaving: nothing may be sent again.
  const [held, setHeld] = useState(false);

  const live = guestErrors(guests, rooms);

  const { onSubmit, pending, error, fieldErrors } = useApiForm(async () => {
    setBlocker(null);
    setResendError(null);
    if (Object.keys(live).length > 0)
      throw new ApiError(400, 'Validation failed', live);
    try {
      const { data } = await api.post<Booking>(
        '/hotel-bookings',
        toBookingBody(hotelId, stay, guests),
      );
      setHeld(true);
      router.push(hotelPaymentHref(data.id));
    } catch (failure) {
      const apiError = toApiError(failure);
      const refused = hotelBookingBlocker(apiError.status, apiError.message);
      if (!refused) throw apiError;
      setBlocker(refused);
    }
  });

  // What is typed now first; the API's last answer for what it alone knows.
  const errors = { ...fieldErrors, ...live };

  function change(index: number, next: Partial<RoomGuests>) {
    setGuests((list) =>
      list.map((room, at) => (at === index ? { ...room, ...next } : room)),
    );
  }

  function removeRoom(index: number) {
    setRooms((list) => list.filter((_, at) => at !== index));
    setGuests((list) => list.filter((_, at) => at !== index));
  }

  async function resend() {
    setResending(true);
    try {
      await api.post('/auth/resend-verification');
      setResendError(null);
      toast('We sent you a new link. Open it, then book again.');
    } catch (failure) {
      setResendError(toApiError(failure).message);
    } finally {
      setResending(false);
    }
  }

  const total = stayTotal(rooms);
  const currency = rooms[0]?.currency ?? PLATFORM_CURRENCY;
  const guestCount = guests.reduce(
    (sum, room) => sum + (Number(room.adults) || 0) + room.childAges.length,
    0,
  );

  return (
    <form
      onSubmit={onSubmit}
      noValidate
      className="grid gap-8 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)] lg:items-start"
    >
      <div className="flex min-w-0 flex-col gap-4">
        <div className="flex flex-col gap-1">
          <h2 className="text-section">Guests in each room</h2>
          <p className="text-text-2">
            Children are 0 to 17. A room may have only children, but the booking
            needs at least one adult.
          </p>
        </div>
        {(errors.rooms || error) && (
          <Notice tone="danger">{errors.rooms ?? error}</Notice>
        )}
        <ol className="flex flex-col gap-4">
          {rooms.map((room, index) => (
            <li key={room.id}>
              <RoomCard
                index={index}
                room={room}
                guests={guests[index]}
                errors={errors}
                onChange={(next) => change(index, next)}
                onRemove={
                  rooms.length > 1 ? () => removeRoom(index) : undefined
                }
              />
            </li>
          ))}
        </ol>
      </div>

      <aside className="flex flex-col gap-4 lg:sticky lg:top-8">
        <Card className="flex flex-col gap-4">
          <h2 className="text-section">Summary</h2>
          {blocker?.kind === 'taken' && (
            <>
              <Notice tone="danger">{blocker.message}</Notice>
              <LinkButton href={backHref} variant="secondary">
                Choose rooms again
              </LinkButton>
            </>
          )}
          {blocker?.kind === 'verify' && (
            <>
              <Notice tone="danger">
                {resendError
                  ? asSentence(resendError)
                  : `${asSentence(blocker.message)} Open the link we emailed you, then come back to this page.`}
              </Notice>
              <Button
                type="button"
                variant="secondary"
                loading={resending}
                onClick={() => void resend()}
              >
                Send the link again
              </Button>
            </>
          )}
          {blocker?.kind === 'other' && (
            <>
              <Notice tone="danger">{asSentence(blocker.message)}</Notice>
              <LinkButton href={backHref} variant="secondary">
                Back to the hotel
              </LinkButton>
            </>
          )}
          <ul className="flex flex-col divide-y divide-border-soft">
            {rooms.map((room) => (
              <li
                key={room.id}
                className="flex items-baseline justify-between gap-2 py-2 first:pt-0"
              >
                <span>
                  Room {room.number}{' '}
                  <span className="text-small text-text-2">
                    · {room.nights === 1 ? '1 night' : `${room.nights} nights`}
                  </span>
                </span>
                <Price amount={room.totalPrice} currency={room.currency} />
              </li>
            ))}
          </ul>
          <p className="flex items-baseline justify-between gap-2 border-t border-border-soft pt-3 text-card-title">
            <span>Total</span>
            <Price amount={total} currency={currency} />
          </p>
          <p className="text-small text-text-2">
            {rooms.length === 1 ? '1 room' : `${rooms.length} rooms`} ·{' '}
            {guestCount === 1 ? '1 guest' : `${guestCount} guests`}. Continuing
            holds every room for 10 minutes while you pay. The booking is
            confirmed after the payment.
          </p>
          <Button type="submit" loading={pending || held}>
            Continue to payment
          </Button>
        </Card>
      </aside>
    </form>
  );
}

function RoomCard({
  index,
  room,
  guests,
  errors,
  onChange,
  onRemove,
}: {
  index: number;
  room: Room;
  guests: RoomGuests;
  errors: Record<string, string>;
  onChange: (next: Partial<RoomGuests>) => void;
  onRemove?: () => void;
}) {
  const path = `rooms.${index}`;
  const title = `${room.type}, room ${room.number}`;
  const childError = errors[`${path}.childAges`];

  return (
    <Card>
      <fieldset className="flex min-w-0 flex-col gap-4">
        <legend className="sr-only">{title}</legend>
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div className="flex flex-col gap-1">
            <p className="text-card-title" aria-hidden>
              {title}
            </p>
            <p className="flex flex-wrap gap-x-4 gap-y-1 text-small text-text-2">
              <span className="inline-flex items-center gap-1">
                <BedDouble className="size-4" aria-hidden />
                {room.beds === 1 ? '1 bed' : `${room.beds} beds`}
              </span>
              <span className="inline-flex items-center gap-1">
                <Users className="size-4" aria-hidden />
                Up to {room.maxOccupancy}{' '}
                {room.maxOccupancy === 1 ? 'guest' : 'guests'}
              </span>
            </p>
            <p className="text-small">
              <Price amount={room.pricePerNight} currency={room.currency} />{' '}
              <span className="text-text-2">
                × {room.nights === 1 ? '1 night' : `${room.nights} nights`}{' '}
                ={' '}
              </span>
              <Price amount={room.totalPrice} currency={room.currency} />
            </p>
          </div>
          {onRemove && (
            <Button
              type="button"
              variant="ghost"
              onClick={onRemove}
              aria-label={`Remove room ${room.number}`}
            >
              <Trash2 className="size-4" aria-hidden />
              Remove
            </Button>
          )}
        </div>

        <Field
          label="Adults"
          hint="18 or older."
          error={errors[`${path}.adults`]}
          className="sm:max-w-48"
        >
          {(control) => (
            <Input
              {...control}
              type="number"
              inputMode="numeric"
              name={`${path}.adults`}
              min={0}
              max={room.maxOccupancy}
              step={1}
              value={guests.adults}
              onChange={(event) => onChange({ adults: event.target.value })}
            />
          )}
        </Field>

        <div
          role="group"
          aria-labelledby={`${room.id}-children`}
          className="flex flex-col gap-2"
        >
          <p id={`${room.id}-children`} className="text-caption font-bold">
            Children{' '}
            <span className="font-normal text-text-2">
              (
              {guests.childAges.length === 0 ? 'none' : guests.childAges.length}
              )
            </span>
          </p>
          {childError && <FieldError>{childError}</FieldError>}
          {guests.childAges.length > 0 && (
            <ul className="flex flex-wrap gap-3">
              {guests.childAges.map((age, child) => (
                <li key={child} className="flex items-end gap-1">
                  <Field label={`Child ${child + 1}, age`}>
                    {(control) => (
                      <Select
                        {...control}
                        name={`${path}.childAges.${child}`}
                        aria-invalid={
                          age === '' && childError ? true : undefined
                        }
                        value={age}
                        onChange={(event) =>
                          onChange({
                            childAges: guests.childAges.map((value, at) =>
                              at === child ? event.target.value : value,
                            ),
                          })
                        }
                      >
                        <option value="">Choose</option>
                        {AGES.map((value) => (
                          <option key={value} value={String(value)}>
                            {value === 0 ? 'Under 1' : value}
                          </option>
                        ))}
                      </Select>
                    )}
                  </Field>
                  <IconButton
                    label={`Remove child ${child + 1}`}
                    onClick={() =>
                      onChange({
                        childAges: guests.childAges.filter(
                          (_, at) => at !== child,
                        ),
                      })
                    }
                  >
                    <X className="size-4" aria-hidden />
                  </IconButton>
                </li>
              ))}
            </ul>
          )}
          <Button
            type="button"
            variant="secondary"
            className="self-start"
            onClick={() => onChange({ childAges: [...guests.childAges, ''] })}
          >
            <Plus className="size-4" aria-hidden />
            Add a child
          </Button>
        </div>
      </fieldset>
    </Card>
  );
}
