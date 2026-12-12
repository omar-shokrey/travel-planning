'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Field } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { Notice } from '@/components/ui/notice';
import { useToast } from '@/components/ui/toast';
import {
  airlineTierErrors,
  MAX_AIRLINE_TIERS,
  toAirlineTiers,
} from '@/lib/airline-console';
import { ApiError } from '@/lib/api/api-error';
import { api } from '@/lib/api/client';
import type { Schemas } from '@/lib/api/types';
import { describeCancellationTiers } from '@/lib/cancellation-tiers';
import { useApiForm } from '@/lib/use-api-form';

type SavedTier = Schemas['CancellationTierResponseDto'];

interface Tier {
  key: number;
  daysBefore: string;
  refundPercent: string;
}

const DUPLICATE = 'Another tier already has this number of days.';

/**
 * FLT-09. The list is sent as a whole and replaces the airline's policy. A
 * cancellation is refunded by the tier with the highest threshold that does
 * not exceed the days left before departure; with none, there is no refund.
 */
export function CancellationForm({
  airlineId,
  tiers: saved,
}: {
  airlineId: string;
  tiers: SavedTier[];
}) {
  const router = useRouter();
  const toast = useToast();
  // The API returns them highest threshold first.
  const [tiers, setTiers] = useState<Tier[]>(() =>
    saved.map((tier, index) => ({
      key: index,
      daysBefore: String(tier.daysBefore),
      refundPercent: String(tier.refundPercent),
    })),
  );
  const [nextKey, setNextKey] = useState(saved.length);

  const { onSubmit, pending, error, fieldErrors } = useApiForm(async () => {
    const problems = airlineTierErrors(tiers);
    if (Object.keys(problems).length > 0) {
      throw new ApiError(400, 'Correct the tiers marked below.', problems);
    }
    const body: Schemas['UpdateCancellationPolicyDto'] = {
      tiers: toAirlineTiers(tiers),
    };
    await api.put(
      `/airlines/${encodeURIComponent(airlineId)}/cancellation-policy`,
      body,
    );
    // Show them as saved: highest threshold first.
    setTiers((now) =>
      [...now].sort((a, b) => Number(b.daysBefore) - Number(a.daysBefore)),
    );
    toast('Cancellation policy saved');
    router.refresh();
  });

  // A repeated number of days is named while it is typed.
  const live = Object.fromEntries(
    Object.entries(airlineTierErrors(tiers)).filter(
      ([, message]) => message === DUPLICATE,
    ),
  );
  const errorOf = (field: string) => live[field] ?? fieldErrors[field];
  const complete = Object.keys(airlineTierErrors(tiers)).length === 0;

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
    <form onSubmit={onSubmit} noValidate className="flex flex-col gap-4">
      <p className="text-small text-text-2">
        Each tier refunds a percentage of the fare for a cancellation at least
        that many days before departure. Each tier needs its own number of days.
        With no tier, a cancellation gets no refund. Saving replaces the whole
        list.
      </p>
      {error && <Notice tone="danger">{error}</Notice>}
      {fieldErrors.tiers && <Notice tone="danger">{fieldErrors.tiers}</Notice>}

      {tiers.length === 0 && (
        <p className="text-text-2">
          No tiers: no refund if a traveller cancels.
        </p>
      )}
      {tiers.map((tier, index) => (
        <fieldset
          key={tier.key}
          className="grid grid-cols-2 items-start gap-3 md:grid-cols-[1fr_1fr_auto]"
        >
          <legend className="sr-only">Tier {index + 1}</legend>
          <Field
            label={`Tier ${index + 1}: days before departure`}
            error={errorOf(`tiers.${index}.daysBefore`)}
          >
            {(control) => (
              <Input
                {...control}
                name={`tiers.${index}.daysBefore`}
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
            error={errorOf(`tiers.${index}.refundPercent`)}
          >
            {(control) => (
              <Input
                {...control}
                name={`tiers.${index}.refundPercent`}
                type="number"
                min={0}
                max={100}
                step={1}
                inputMode="numeric"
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
        </fieldset>
      ))}
      {tiers.length < MAX_AIRLINE_TIERS && (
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

      <div
        className="flex flex-col gap-1 rounded-field bg-surface-hover p-4"
        aria-live="polite"
      >
        <h3 className="text-card-title">What travellers will read</h3>
        {complete ? (
          <ul className="list-disc pl-5 text-small">
            {describeCancellationTiers(toAirlineTiers(tiers), 'departure').map(
              (line) => (
                <li key={line}>{line}</li>
              ),
            )}
          </ul>
        ) : (
          <p className="text-small text-text-2">
            Fill in every tier with its own number of days to see the policy.
          </p>
        )}
      </div>

      <Button type="submit" loading={pending} className="self-start">
        Save cancellation policy
      </Button>
    </form>
  );
}
