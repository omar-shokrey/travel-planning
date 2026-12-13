'use client';

import { BedDouble, Users } from 'lucide-react';
import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/choice';
import { LinkButton } from '@/components/ui/link-button';
import { Price } from '@/components/ui/price';
import { PLATFORM_CURRENCY } from '@/lib/airline-flights';
import type { Schemas } from '@/lib/api/types';
import {
  type HotelStay,
  hotelBookingHref,
  selectionSummary,
} from '@/lib/hotel-details';

type Room = Schemas['AvailableRoomResponseDto'];

function plural(count: number, one: string, many: string): string {
  return `${count} ${count === 1 ? one : many}`;
}

/**
 * HTL-15: the rooms free for the whole stay. The traveller picks one or more
 * and continues to booking (#305) with the dates and the room ids. A guest is
 * sent to the login page by `proxy.ts` and comes back (ACC-10).
 */
export function RoomPicker({
  hotelId,
  stay,
  rooms,
}: {
  hotelId: string;
  stay: HotelStay;
  rooms: Room[];
}) {
  const [selected, setSelected] = useState<ReadonlySet<string>>(new Set());
  const summary = selectionSummary(rooms, selected);
  const currency = rooms[0]?.currency ?? PLATFORM_CURRENCY;
  const guests = Number(stay.guests);

  function toggle(id: string, on: boolean) {
    setSelected((now) => {
      const next = new Set(now);
      if (on) next.add(id);
      else next.delete(id);
      return next;
    });
  }

  return (
    <div className="flex flex-col gap-4">
      <ul className="flex flex-col gap-3">
        {rooms.map((room) => (
          <li
            key={room.id}
            className="flex flex-col gap-3 rounded-field border border-border p-4 has-checked:border-ink sm:flex-row sm:items-center sm:justify-between"
          >
            <div className="flex flex-col gap-1">
              <Checkbox
                label={
                  <span className="font-semibold">
                    {room.type}, room {room.number}
                  </span>
                }
                checked={selected.has(room.id)}
                onChange={(event) => toggle(room.id, event.target.checked)}
              />
              <p className="flex flex-wrap gap-x-4 gap-y-1 pl-8 text-small text-text-2">
                <span className="inline-flex items-center gap-1">
                  <BedDouble className="size-4" aria-hidden />
                  {plural(room.beds, 'bed', 'beds')}
                </span>
                <span className="inline-flex items-center gap-1">
                  <Users className="size-4" aria-hidden />
                  Up to {plural(room.maxOccupancy, 'guest', 'guests')}
                </span>
              </p>
            </div>
            <div className="flex flex-col pl-8 sm:items-end sm:pl-0">
              <Price
                amount={room.pricePerNight}
                currency={room.currency}
                per="per night"
              />
              <span className="text-small text-text-2">
                {plural(room.nights, 'night', 'nights')}:{' '}
                <Price
                  amount={room.totalPrice}
                  currency={room.currency}
                  className="font-semibold text-text"
                />
              </span>
            </div>
          </li>
        ))}
      </ul>

      <div
        className="sticky bottom-0 flex flex-col gap-3 rounded-field border border-border bg-surface p-4 shadow-2 sm:flex-row sm:items-center sm:justify-between"
        aria-live="polite"
      >
        <div className="flex flex-col">
          {summary.count === 0 ? (
            <span className="text-text-2">Select one or more rooms.</span>
          ) : (
            <>
              <span>
                {plural(summary.count, 'room', 'rooms')} selected, total{' '}
                <Price
                  amount={summary.total}
                  currency={currency}
                  className="font-semibold"
                />
              </span>
              {guests > summary.capacity && (
                <span className="text-small text-text-2">
                  These rooms take up to{' '}
                  {plural(summary.capacity, 'guest', 'guests')}; you searched
                  for {guests}.
                </span>
              )}
            </>
          )}
        </div>
        {summary.count === 0 ? (
          <Button disabled>Continue to booking</Button>
        ) : (
          <LinkButton
            href={hotelBookingHref(
              hotelId,
              stay,
              rooms.filter(({ id }) => selected.has(id)).map(({ id }) => id),
            )}
          >
            Continue to booking
          </LinkButton>
        )}
      </div>
    </div>
  );
}
