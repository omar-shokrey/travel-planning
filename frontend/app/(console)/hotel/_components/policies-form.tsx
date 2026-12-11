'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Field } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { Notice } from '@/components/ui/notice';
import { useToast } from '@/components/ui/toast';
import { ApiError } from '@/lib/api/api-error';
import { api } from '@/lib/api/client';
import type { Schemas } from '@/lib/api/types';
import { tierErrors } from '@/lib/cancellation-tiers';
import { textOf, useApiForm } from '@/lib/use-api-form';

type Policy = Schemas['HotelPolicyResponseDto'];

/** The API's limit (SetHotelPoliciesDto). */
const MAX_TIERS = 10;

interface Tier {
  key: number;
  daysBefore: string;
  refundPercent: string;
}

/**
 * HTL-09 and HTL-10. The tiers are sent as a whole: the list here replaces
 * the hotel's policy. A cancellation is refunded by the tier with the highest
 * threshold that does not exceed the days left before check-in.
 */
export function PoliciesForm({
  hotelId,
  policy,
}: {
  hotelId: string;
  policy: Policy | null;
}) {
  const router = useRouter();
  const toast = useToast();
  const [tiers, setTiers] = useState<Tier[]>(() =>
    (policy?.cancellationTiers ?? []).map((tier, index) => ({
      key: index,
      daysBefore: String(tier.daysBefore),
      refundPercent: String(tier.refundPercent),
    })),
  );
  const [nextKey, setNextKey] = useState(tiers.length);

  const { onSubmit, pending, error, fieldErrors } = useApiForm(async (data) => {
    // Both fields of a tier are required: an empty one is never sent as 0.
    const missing = tierErrors(tiers);
    if (Object.keys(missing).length > 0) {
      throw new ApiError(400, 'Fill in both fields of every tier.', missing);
    }
    const body: Schemas['SetHotelPoliciesDto'] = {
      checkInTime: textOf(data, 'checkInTime'),
      checkOutTime: textOf(data, 'checkOutTime'),
      cancellationTiers: tiers.map((tier) => ({
        daysBefore: Number(tier.daysBefore),
        refundPercent: Number(tier.refundPercent),
      })),
    };
    await api.put(`/hotels/${encodeURIComponent(hotelId)}/policies`, body);
    toast('Policies saved');
    router.refresh();
  });

  function change(
    key: number,
    field: 'daysBefore' | 'refundPercent',
    value: string,
  ) {
    setTiers((now) =>
      now.map((tier) =>
        tier.key === key ? { ...tier, [field]: value } : tier,
      ),
    );
  }

  return (
    <form onSubmit={onSubmit} className="flex flex-col gap-4">
      {!policy && (
        <Notice>
          Your hotel has no policies yet. Guests see them on the hotel page and
          in the booking summary.
        </Notice>
      )}
      {error && <Notice tone="danger">{error}</Notice>}
      <div className="grid gap-4 md:grid-cols-2">
        <Field
          label="Check-in time"
          hint="Local time of the hotel, 24-hour clock."
          error={fieldErrors.checkInTime}
        >
          {(control) => (
            <Input
              {...control}
              name="checkInTime"
              type="time"
              defaultValue={policy?.checkInTime ?? '14:00'}
            />
          )}
        </Field>
        <Field
          label="Check-out time"
          hint="Local time of the hotel, 24-hour clock."
          error={fieldErrors.checkOutTime}
        >
          {(control) => (
            <Input
              {...control}
              name="checkOutTime"
              type="time"
              defaultValue={policy?.checkOutTime ?? '12:00'}
            />
          )}
        </Field>
      </div>

      <fieldset className="flex flex-col gap-3">
        <legend className="text-card-title">Cancellation tiers</legend>
        <p className="text-small text-text-2">
          Each tier refunds a percentage of the total for a cancellation at
          least that many days before check-in. Each tier needs its own number
          of days. With no tier, a cancellation gets no refund.
        </p>
        {fieldErrors.cancellationTiers && (
          <Notice tone="danger">{fieldErrors.cancellationTiers}</Notice>
        )}
        {tiers.map((tier, index) => (
          <div
            key={tier.key}
            className="grid grid-cols-2 items-start gap-3 md:grid-cols-[1fr_1fr_auto]"
          >
            <Field
              label={`Tier ${index + 1}: days before check-in`}
              error={fieldErrors[`cancellationTiers.${index}.daysBefore`]}
            >
              {(control) => (
                <Input
                  {...control}
                  required
                  name={`cancellationTiers.${index}.daysBefore`}
                  type="number"
                  min={0}
                  step={1}
                  inputMode="numeric"
                  value={tier.daysBefore}
                  onChange={(event) =>
                    change(tier.key, 'daysBefore', event.target.value)
                  }
                />
              )}
            </Field>
            <Field
              label={`Tier ${index + 1}: refund (%)`}
              error={fieldErrors[`cancellationTiers.${index}.refundPercent`]}
            >
              {(control) => (
                <Input
                  {...control}
                  required
                  name={`cancellationTiers.${index}.refundPercent`}
                  type="number"
                  min={0}
                  max={100}
                  inputMode="decimal"
                  value={tier.refundPercent}
                  onChange={(event) =>
                    change(tier.key, 'refundPercent', event.target.value)
                  }
                />
              )}
            </Field>
            <Button
              variant="ghost"
              className="col-span-2 justify-self-start md:col-span-1 md:mt-5"
              onClick={() =>
                setTiers((now) => now.filter(({ key }) => key !== tier.key))
              }
            >
              Remove tier {index + 1}
            </Button>
          </div>
        ))}
        {tiers.length < MAX_TIERS && (
          <Button
            variant="secondary"
            size="sm"
            className="self-start"
            onClick={() => {
              setTiers((now) => [
                ...now,
                { key: nextKey, daysBefore: '', refundPercent: '' },
              ]);
              setNextKey((key) => key + 1);
            }}
          >
            Add a tier
          </Button>
        )}
      </fieldset>

      <Button type="submit" loading={pending} className="self-start">
        Save policies
      </Button>
    </form>
  );
}
