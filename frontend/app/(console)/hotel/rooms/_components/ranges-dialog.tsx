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
import { formatDate } from '@/lib/format-date';
import { earliestToday } from '@/lib/earliest-today';
import { useApiForm } from '@/lib/use-api-form';

type Range = Schemas['RoomAvailabilityResponseDto'];

/** The two lists of PATCH /hotels/:id/rooms/:roomId/availability. */
export type RangeList = 'availability' | 'blocked';

interface Row extends Range {
  key: number;
}

/** The API's limit (ROOM_AVAILABILITY_RANGES_MAX_COUNT). */
const MAX_RANGES = 100;

const TEXT: Record<
  RangeList,
  {
    title: string;
    description: string;
    empty: string;
    add: string;
    save: string;
    done: string;
  }
> = {
  availability: {
    title: 'Bookable dates for room',
    description:
      'Guests can book the room only on these nights. Ranges must not overlap. Nights that a reservation has must stay bookable.',
    empty: 'No bookable dates: the room cannot be booked.',
    add: 'Add a date range',
    save: 'Save bookable dates',
    done: 'bookable dates saved',
  },
  blocked: {
    title: 'Blocked dates for room',
    description:
      'The room cannot be booked on blocked nights, for example during repairs. A night that a reservation has cannot be blocked. Only blocked nights from today on are shown; saving removes earlier ones, which no longer affect bookings.',
    empty: 'No blocked dates.',
    add: 'Block a date range',
    save: 'Save blocked dates',
    done: 'blocked dates saved',
  },
};

/**
 * HTL-05 (bookable dates) and HTL-06 (blocked dates): edit, remove and add the
 * date ranges of one list. The whole list is sent and replaces the old one.
 */
export function RangesDialog({
  list,
  open,
  onClose,
  path,
  roomNumber,
  ranges,
}: {
  list: RangeList;
  open: boolean;
  onClose: () => void;
  /** The room's API path, /hotels/:id/rooms/:roomId. */
  path: string;
  roomNumber: string;
  ranges: Range[];
}) {
  const text = TEXT[list];
  // While a save runs the dialog stays open: Esc and the backdrop do nothing.
  const [saving, setSaving] = useState(false);
  return (
    <Dialog
      open={open}
      onClose={onClose}
      title={`${text.title} ${roomNumber}`}
      description={text.description}
      dismissible={!saving}
    >
      {/* Mounted only while open, so every opening starts from the saved list. */}
      {open && (
        <RangesForm
          list={list}
          onClose={onClose}
          path={path}
          roomNumber={roomNumber}
          ranges={ranges}
          onSaving={setSaving}
        />
      )}
    </Dialog>
  );
}

function RangesForm({
  list,
  onClose,
  path,
  roomNumber,
  ranges,
  onSaving,
}: {
  list: RangeList;
  onClose: () => void;
  path: string;
  roomNumber: string;
  ranges: Range[];
  /** Told when a save starts and ends, so the dialog cannot be closed meanwhile. */
  onSaving: (saving: boolean) => void;
}) {
  const router = useRouter();
  const toast = useToast();
  const text = TEXT[list];
  const [rows, setRows] = useState<Row[]>(() =>
    ranges.map((range, key) => ({ key, from: range.from, to: range.to })),
  );
  const [nextKey, setNextKey] = useState(ranges.length);
  // HTL-06: a block starts today at the earliest. The bookable dates have no
  // such limit here; the API checks them.
  const firstNightMin = list === 'blocked' ? earliestToday() : undefined;

  const form = useApiForm(async () => {
    const body: Schemas['SetRoomAvailabilityDto'] = {
      [list]: rows.map(({ from, to }) => ({ from, to })),
    };
    onSaving(true);
    try {
      await api.patch(`${path}/availability`, body);
    } finally {
      onSaving(false);
    }
    onClose();
    toast(`Room ${roomNumber}: ${text.done}`);
    router.refresh();
  });

  function change(key: number, field: 'from' | 'to', value: string) {
    setRows((now) =>
      now.map((row) => (row.key === key ? { ...row, [field]: value } : row)),
    );
  }

  return (
    <form onSubmit={form.onSubmit} className="flex flex-col gap-4">
      {/* A night with a reservation is refused (409): the API says which. */}
      {form.error && <Notice tone="danger">{form.error}</Notice>}
      {form.fieldErrors[list] && (
        <Notice tone="danger">{form.fieldErrors[list]}</Notice>
      )}
      {rows.length === 0 && <p className="text-text-2">{text.empty}</p>}
      <ul className="flex flex-col gap-4">
        {rows.map((row, index) => (
          <li
            key={row.key}
            className="grid grid-cols-2 items-start gap-3 md:grid-cols-[1fr_1fr_auto]"
          >
            <Field
              label={`Range ${index + 1}: first night`}
              error={form.fieldErrors[`${list}.${index}.from`]}
            >
              {(control) => (
                <Input
                  {...control}
                  name={`${list}.${index}.from`}
                  type="date"
                  value={row.from}
                  min={firstNightMin}
                  onChange={(event) =>
                    change(row.key, 'from', event.target.value)
                  }
                />
              )}
            </Field>
            <Field
              label={`Range ${index + 1}: until (not included)`}
              error={form.fieldErrors[`${list}.${index}.to`]}
            >
              {(control) => (
                <Input
                  {...control}
                  name={`${list}.${index}.to`}
                  type="date"
                  value={row.to}
                  min={row.from || undefined}
                  onChange={(event) =>
                    change(row.key, 'to', event.target.value)
                  }
                />
              )}
            </Field>
            <Button
              variant="ghost"
              className="col-span-2 justify-self-start md:col-span-1 md:mt-5"
              onClick={() =>
                setRows((now) => now.filter(({ key }) => key !== row.key))
              }
            >
              Remove range {index + 1}
            </Button>
            {row.from && row.to && (
              <p className="col-span-2 text-small text-text-2 md:col-span-3">
                Nights from {formatDate(row.from)} until {formatDate(row.to)}
              </p>
            )}
          </li>
        ))}
      </ul>
      {rows.length < MAX_RANGES && (
        <Button
          variant="secondary"
          size="sm"
          className="self-start"
          onClick={() => {
            setRows((now) => [...now, { key: nextKey, from: '', to: '' }]);
            setNextKey((key) => key + 1);
          }}
        >
          {text.add}
        </Button>
      )}
      <div className="flex flex-col-reverse gap-3 md:flex-row md:justify-end">
        <Button variant="secondary" onClick={onClose} disabled={form.pending}>
          Cancel
        </Button>
        <Button type="submit" loading={form.pending}>
          {text.save}
        </Button>
      </div>
    </form>
  );
}
