'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { Dialog } from '@/components/ui/dialog';
import { Field } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { Notice } from '@/components/ui/notice';
import { useToast } from '@/components/ui/toast';
import { toApiError } from '@/lib/api/api-error';
import { api } from '@/lib/api/client';
import type { Schemas } from '@/lib/api/types';
import { textOf, useApiForm } from '@/lib/use-api-form';

interface Room {
  id: string;
  number: string;
  active: boolean;
}

type Open = 'edit' | 'dates' | 'deactivate' | 'delete' | null;

/** HTL-05 (edit, dates) and HTL-06 (deactivate, reactivate, delete). */
export function RoomActions({
  hotelId,
  room,
}: {
  hotelId: string;
  room: Room;
}) {
  const router = useRouter();
  const toast = useToast();
  const [open, setOpen] = useState<Open>(null);
  const [pending, setPending] = useState(false);
  const [actionError, setActionError] = useState<string>();
  const path = `/hotels/${encodeURIComponent(hotelId)}/rooms/${encodeURIComponent(room.id)}`;

  function show(next: Open) {
    setActionError(undefined);
    setOpen(next);
  }

  /** Runs one action of a dialog; a refusal stays in the dialog. */
  async function run(send: () => Promise<unknown>, done: string) {
    setPending(true);
    setActionError(undefined);
    try {
      await send();
      setOpen(null);
      toast(done);
      router.refresh();
    } catch (error) {
      const failure = toApiError(error);
      if (open === null) toast(failure.message, 'error');
      else setActionError(failure.message);
    } finally {
      setPending(false);
    }
  }

  // Only the filled fields are sent: no route returns the room's values yet.
  const edit = useApiForm(async (data) => {
    const body: Schemas['UpdateRoomDto'] = {};
    const beds = textOf(data, 'beds');
    const maxOccupancy = textOf(data, 'maxOccupancy');
    const price = textOf(data, 'pricePerNight');
    if (beds) body.beds = Number(beds);
    if (maxOccupancy) body.maxOccupancy = Number(maxOccupancy);
    if (price) body.pricePerNight = Math.round(Number(price) * 100);
    await api.patch(path, body);
    setOpen(null);
    toast(`Room ${room.number} saved`);
    router.refresh();
  });

  const dates = useApiForm(async (data) => {
    const body: Schemas['CreateRoomAvailabilityDto'] = {
      from: textOf(data, 'from'),
      to: textOf(data, 'to'),
    };
    await api.post(`${path}/availability`, body);
    setOpen(null);
    toast(`Room ${room.number} can be booked on those nights`);
    router.refresh();
  });

  return (
    <div className="flex flex-col items-start gap-1">
      <Button variant="ghost" size="sm" onClick={() => show('edit')}>
        Edit room {room.number}
      </Button>
      <Button variant="ghost" size="sm" onClick={() => show('dates')}>
        Add bookable dates
      </Button>
      {room.active ? (
        <Button variant="ghost" size="sm" onClick={() => show('deactivate')}>
          Deactivate
        </Button>
      ) : (
        <Button
          variant="ghost"
          size="sm"
          loading={pending && open === null}
          onClick={() =>
            void run(
              () => api.patch(`${path}/reactivate`),
              `Room ${room.number} reactivated`,
            )
          }
        >
          Reactivate
        </Button>
      )}
      <Button variant="ghost" size="sm" onClick={() => show('delete')}>
        Delete
      </Button>

      <Dialog
        open={open === 'edit'}
        onClose={() => setOpen(null)}
        title={`Edit room ${room.number}`}
        description="Fill in only what changes; an empty field keeps its value. A new price applies to new reservations only."
        dismissible={!edit.pending}
      >
        <form onSubmit={edit.onSubmit} className="flex flex-col gap-4">
          {edit.error && <Notice tone="danger">{edit.error}</Notice>}
          <div className="grid gap-4 md:grid-cols-2">
            <Field label="Beds" optional error={edit.fieldErrors.beds}>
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
            <Field
              label="Maximum guests"
              optional
              error={edit.fieldErrors.maxOccupancy}
            >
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
            optional
            error={edit.fieldErrors.pricePerNight}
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
          <DialogButtons
            onCancel={() => setOpen(null)}
            pending={edit.pending}
            label="Save room"
          />
        </form>
      </Dialog>

      <Dialog
        open={open === 'dates'}
        onClose={() => setOpen(null)}
        title={`Bookable dates for room ${room.number}`}
        description="The new range must not overlap a range the room already has."
        dismissible={!dates.pending}
      >
        <form onSubmit={dates.onSubmit} className="flex flex-col gap-4">
          {dates.error && <Notice tone="danger">{dates.error}</Notice>}
          <div className="grid gap-4 md:grid-cols-2">
            <Field label="First night" error={dates.fieldErrors.from}>
              {(control) => <Input {...control} name="from" type="date" />}
            </Field>
            <Field
              label="Until (not included)"
              hint="The check-out day after the last night."
              error={dates.fieldErrors.to}
            >
              {(control) => <Input {...control} name="to" type="date" />}
            </Field>
          </div>
          <DialogButtons
            onCancel={() => setOpen(null)}
            pending={dates.pending}
            label="Add dates"
          />
        </form>
      </Dialog>

      <ConfirmDialog
        open={open === 'deactivate'}
        onClose={() => setOpen(null)}
        onConfirm={() =>
          void run(
            () => api.patch(`${path}/deactivate`),
            `Room ${room.number} deactivated`,
          )
        }
        title={`Deactivate room ${room.number}?`}
        description="It is left out of every search until you reactivate it. It is refused while the room has an upcoming reservation."
        confirmLabel="Deactivate room"
        cancelLabel="Keep active"
        pending={pending}
        error={actionError}
      />

      <ConfirmDialog
        open={open === 'delete'}
        onClose={() => setOpen(null)}
        onConfirm={() =>
          void run(() => api.delete(path), `Room ${room.number} deleted`)
        }
        title={`Delete room ${room.number}?`}
        description="This cannot be undone. Only a room that was never reserved can be deleted; deactivate the others."
        confirmLabel="Delete room"
        cancelLabel="Keep room"
        pending={pending}
        error={actionError}
      />
    </div>
  );
}

function DialogButtons({
  onCancel,
  pending,
  label,
}: {
  onCancel: () => void;
  pending: boolean;
  label: string;
}) {
  return (
    <div className="flex flex-col-reverse gap-3 md:flex-row md:justify-end">
      <Button variant="secondary" onClick={onCancel} disabled={pending}>
        Cancel
      </Button>
      <Button type="submit" loading={pending}>
        {label}
      </Button>
    </div>
  );
}
