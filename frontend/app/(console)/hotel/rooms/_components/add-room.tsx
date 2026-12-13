'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Dialog } from '@/components/ui/dialog';
import { Field } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { Notice } from '@/components/ui/notice';
import { useToast } from '@/components/ui/toast';
import { api } from '@/lib/api/client';
import type { Schemas } from '@/lib/api/types';
import { textOf, useApiForm } from '@/lib/use-api-form';

/** HTL-03: a room number is unique in the hotel; the price is in cents. */
export function AddRoom({ hotelId }: { hotelId: string }) {
  const router = useRouter();
  const toast = useToast();
  const [open, setOpen] = useState(false);

  const { onSubmit, pending, error, fieldErrors } = useApiForm(async (data) => {
    const body: Schemas['CreateRoomDto'] = {
      number: textOf(data, 'number'),
      type: textOf(data, 'type'),
      beds: Number(textOf(data, 'beds')),
      maxOccupancy: Number(textOf(data, 'maxOccupancy')),
      // Typed in dollars, sent in cents (PAY-04).
      pricePerNight: Math.round(Number(textOf(data, 'pricePerNight')) * 100),
    };
    await api.post(`/hotels/${encodeURIComponent(hotelId)}/rooms`, body);
    setOpen(false);
    toast(`Room ${body.number} added`);
    router.refresh();
  });

  return (
    <>
      <Button onClick={() => setOpen(true)}>Add a room</Button>
      <Dialog
        open={open}
        onClose={() => setOpen(false)}
        title="Add a room"
        description="Then add the nights it can be booked."
        dismissible={!pending}
      >
        <form onSubmit={onSubmit} className="flex flex-col gap-4">
          {error && <Notice tone="danger">{error}</Notice>}
          <div className="grid gap-4 md:grid-cols-2">
            <Field label="Room number or name" error={fieldErrors.number}>
              {(control) => <Input {...control} name="number" />}
            </Field>
            <Field
              label="Type"
              hint="Such as Double or Suite."
              error={fieldErrors.type}
            >
              {(control) => <Input {...control} name="type" />}
            </Field>
            <Field label="Beds" error={fieldErrors.beds}>
              {(control) => (
                <Input
                  {...control}
                  name="beds"
                  type="number"
                  min={1}
                  step={1}
                />
              )}
            </Field>
            <Field label="Maximum guests" error={fieldErrors.maxOccupancy}>
              {(control) => (
                <Input
                  {...control}
                  name="maxOccupancy"
                  type="number"
                  min={1}
                  step={1}
                />
              )}
            </Field>
          </div>
          <Field
            label="Price per night (USD)"
            error={fieldErrors.pricePerNight}
          >
            {(control) => (
              <Input
                {...control}
                name="pricePerNight"
                type="number"
                min={0.01}
                step={0.01}
                inputMode="decimal"
              />
            )}
          </Field>
          <div className="flex flex-col-reverse gap-3 md:flex-row md:justify-end">
            <Button
              variant="secondary"
              onClick={() => setOpen(false)}
              disabled={pending}
            >
              Cancel
            </Button>
            <Button type="submit" loading={pending}>
              Add room
            </Button>
          </div>
        </form>
      </Dialog>
    </>
  );
}
