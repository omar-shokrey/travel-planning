'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Dialog } from '@/components/ui/dialog';
import { EmptyState } from '@/components/ui/empty-state';
import { Field } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { Notice } from '@/components/ui/notice';
import { Price } from '@/components/ui/price';
import { Select } from '@/components/ui/select';
import { TableShell } from '@/components/ui/table-shell';
import { useToast } from '@/components/ui/toast';
import {
  type Cabin,
  CABIN_BAG_KG_MAX,
  CABIN_FREE_BAGS_MAX,
  CABIN_SEATS_MAX,
  cabinChanges,
  cabinsLeft,
  type Flight,
  PLATFORM_CURRENCY,
  readCabinInput,
  seatsTaken,
} from '@/lib/airline-flights';
import { ApiError, toApiError } from '@/lib/api/api-error';
import { api } from '@/lib/api/client';
import type { Schemas } from '@/lib/api/types';
import { cabinLabel } from '@/lib/cabin-class';
import { fromMinorUnits, inputStep } from '@/lib/money-input';
import { textOf, useApiForm } from '@/lib/use-api-form';

type Open = { mode: 'add' } | { mode: 'edit'; cabin: Cabin } | null;

/**
 * FLT-04 and FLT-05: the cabins of the flight, each at most once, with the
 * seats taken (booked or held) and left. A scheduled flight can add a cabin
 * and edit its seats, price and bags; a price change keeps existing bookings.
 */
export function CabinsTable({
  flight,
  editable,
}: {
  flight: Flight;
  editable: boolean;
}) {
  const [open, setOpen] = useState<Open>(null);
  const left = cabinsLeft(flight);

  return (
    <div className="flex flex-col gap-4">
      {flight.cabins.length === 0 ? (
        <EmptyState
          title="No cabins yet"
          description={
            editable
              ? 'Add a cabin with its seats, price and free bags. Travellers can book the flight once it has one.'
              : 'This flight had no cabins.'
          }
        />
      ) : (
        <TableShell label={`Cabins of ${flight.flightNumber}`}>
          <thead>
            <tr>
              <th scope="col">Cabin</th>
              <th scope="col">Seats</th>
              <th scope="col">Taken</th>
              <th scope="col">Left</th>
              <th scope="col">Price a seat</th>
              <th scope="col">Free bags</th>
              {editable && <th scope="col">Actions</th>}
            </tr>
          </thead>
          <tbody>
            {flight.cabins.map((cabin) => (
              <tr key={cabin.id}>
                <td className="font-semibold whitespace-nowrap">
                  {cabinLabel(cabin.cabin)}
                </td>
                <td className="tabular-nums">{cabin.totalSeats}</td>
                <td className="tabular-nums">{seatsTaken(cabin)}</td>
                <td className="tabular-nums">{cabin.availableSeats}</td>
                <td className="whitespace-nowrap">
                  <Price amount={cabin.price} currency={cabin.currency} />
                </td>
                <td className="whitespace-nowrap">
                  {cabin.freeBags === 0
                    ? 'None'
                    : `${cabin.freeBags} × ${cabin.maxBagKg} kg`}
                  {cabin.freeBags === 0 && (
                    <span className="block text-small text-text-2">
                      Extra bags up to {cabin.maxBagKg} kg
                    </span>
                  )}
                </td>
                {editable && (
                  <td>
                    <Button
                      variant="ghost"
                      size="sm"
                      aria-label={`Edit the ${cabinLabel(cabin.cabin).toLowerCase()} cabin`}
                      onClick={() => setOpen({ mode: 'edit', cabin })}
                    >
                      Edit
                    </Button>
                  </td>
                )}
              </tr>
            ))}
          </tbody>
        </TableShell>
      )}

      {editable &&
        (left.length > 0 ? (
          <Button
            variant="secondary"
            className="self-start"
            onClick={() => setOpen({ mode: 'add' })}
          >
            Add cabin
          </Button>
        ) : (
          <p className="text-small text-text-2">
            The flight has every cabin: each can be added once.
          </p>
        ))}

      {open && (
        <CabinDialog
          key={open.mode === 'edit' ? open.cabin.id : 'add'}
          flight={flight}
          open={open}
          onClose={() => setOpen(null)}
        />
      )}
    </div>
  );
}

function CabinDialog({
  flight,
  open,
  onClose,
}: {
  flight: Flight;
  open: Exclude<Open, null>;
  onClose: () => void;
}) {
  const router = useRouter();
  const toast = useToast();
  const editing = open.mode === 'edit' ? open.cabin : null;
  const currency = editing?.currency ?? PLATFORM_CURRENCY;
  const taken = editing ? seatsTaken(editing) : 0;
  const left = cabinsLeft(flight);
  const base = `/flights/${encodeURIComponent(flight.id)}/cabins`;

  const { onSubmit, pending, error, fieldErrors } = useApiForm(async (data) => {
    const cabin = textOf(data, 'cabin');
    const { values, errors } = readCabinInput(
      {
        totalSeats: textOf(data, 'totalSeats'),
        price: textOf(data, 'price'),
        freeBags: textOf(data, 'freeBags'),
        maxBagKg: textOf(data, 'maxBagKg'),
      },
      currency,
      taken,
    );
    if (!editing && !cabin) errors.cabin = 'Choose the cabin.';
    if (Object.keys(errors).length > 0)
      throw new ApiError(400, 'Validation failed', errors);

    try {
      if (editing) {
        const body = cabinChanges(editing, values);
        if (!body) {
          onClose();
          toast('Nothing to save: the cabin has not changed');
          return;
        }
        await api.patch(`${base}/${encodeURIComponent(editing.id)}`, body);
        toast(`${cabinLabel(editing.cabin)} cabin saved`);
      } else {
        const body: Schemas['CreateCabinDto'] = {
          cabin: cabin as Schemas['CabinClass'],
          ...values,
        };
        await api.post(base, body);
        toast(`${cabinLabel(cabin)} cabin added`);
      }
    } catch (failure) {
      const apiError = toApiError(failure);
      // 409: this cabin was added meanwhile ("already has a … cabin").
      if (apiError.status === 409 && !editing && /cabin/.test(apiError.message))
        throw new ApiError(409, apiError.message, { cabin: apiError.message });
      throw apiError;
    }
    onClose();
    router.refresh();
  });

  return (
    <Dialog
      open
      onClose={onClose}
      title={
        editing
          ? `Edit the ${cabinLabel(editing.cabin).toLowerCase()} cabin`
          : 'Add cabin'
      }
      description={
        editing
          ? 'A new price applies to new bookings only. Existing bookings keep what they paid.'
          : 'Each cabin can be added once.'
      }
      dismissible={!pending}
    >
      <form onSubmit={onSubmit} noValidate className="flex flex-col gap-4">
        {error && <Notice tone="danger">{error}</Notice>}
        {!editing && (
          <Field label="Cabin" error={fieldErrors.cabin}>
            {(control) => (
              <Select {...control} name="cabin" defaultValue="">
                <option value="" disabled>
                  Choose a cabin
                </option>
                {left.map(({ value, label }) => (
                  <option key={value} value={value}>
                    {label}
                  </option>
                ))}
              </Select>
            )}
          </Field>
        )}
        <div className="grid gap-4 md:grid-cols-2">
          <Field
            label="Seats"
            hint={
              taken > 0
                ? `At least ${taken}: seats already booked or held.`
                : `1 to ${CABIN_SEATS_MAX}.`
            }
            error={fieldErrors.totalSeats}
          >
            {(control) => (
              <Input
                {...control}
                name="totalSeats"
                type="number"
                inputMode="numeric"
                min={Math.max(1, taken)}
                max={CABIN_SEATS_MAX}
                step={1}
                defaultValue={editing?.totalSeats}
              />
            )}
          </Field>
          <Field
            label={`Price a seat (${currency})`}
            hint="Above 0."
            error={fieldErrors.price}
          >
            {(control) => (
              <Input
                {...control}
                name="price"
                type="number"
                inputMode="decimal"
                min={inputStep(currency)}
                step={inputStep(currency)}
                defaultValue={
                  editing ? fromMinorUnits(editing.price, currency) : undefined
                }
              />
            )}
          </Field>
          <Field
            label="Free bags a passenger"
            hint={`0 to ${CABIN_FREE_BAGS_MAX}.`}
            error={fieldErrors.freeBags}
          >
            {(control) => (
              <Input
                {...control}
                name="freeBags"
                type="number"
                inputMode="numeric"
                min={0}
                max={CABIN_FREE_BAGS_MAX}
                step={1}
                defaultValue={editing?.freeBags ?? 1}
              />
            )}
          </Field>
          <Field
            label="Maximum kg a bag"
            hint={`1 to ${CABIN_BAG_KG_MAX}. Extra bags have the same limit.`}
            error={fieldErrors.maxBagKg}
          >
            {(control) => (
              <Input
                {...control}
                name="maxBagKg"
                type="number"
                inputMode="numeric"
                min={1}
                max={CABIN_BAG_KG_MAX}
                step={1}
                defaultValue={editing?.maxBagKg ?? 23}
              />
            )}
          </Field>
        </div>
        <div className="flex flex-col-reverse gap-3 md:flex-row md:justify-end">
          <Button variant="secondary" onClick={onClose} disabled={pending}>
            Cancel
          </Button>
          <Button type="submit" loading={pending}>
            {editing ? 'Save cabin' : 'Add cabin'}
          </Button>
        </div>
      </form>
    </Dialog>
  );
}
