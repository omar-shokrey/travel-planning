'use client';

import { useRouter } from 'next/navigation';
import { Button } from '@/components/ui/button';
import { Field } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { Notice } from '@/components/ui/notice';
import { Price } from '@/components/ui/price';
import { useToast } from '@/components/ui/toast';
import { EXTRA_BAG_PRICE_MAX, MAX_EXTRA_BAGS } from '@/lib/airline-console';
import { ApiError } from '@/lib/api/api-error';
import { api } from '@/lib/api/client';
import type { Schemas } from '@/lib/api/types';
import { fromMinorUnits, inputStep, toMinorUnits } from '@/lib/money-input';
import { textOf, useApiForm } from '@/lib/use-api-form';

type Airline = Schemas['AirlineResponseDto'];

/**
 * FLT-08: the price of one extra bag and how many a passenger may buy. The
 * price is typed in the platform currency and sent in minor units (PAY-04).
 */
export function BaggageForm({ airline }: { airline: Airline }) {
  const router = useRouter();
  const toast = useToast();
  const currency = airline.extraBagCurrency;

  const { onSubmit, pending, error, fieldErrors } = useApiForm(async (data) => {
    const price = toMinorUnits(textOf(data, 'extraBagPrice'), currency);
    if (price === null || price < 1 || price > EXTRA_BAG_PRICE_MAX) {
      const message = `Enter a price above 0, up to ${fromMinorUnits(EXTRA_BAG_PRICE_MAX, currency)} ${currency}.`;
      throw new ApiError(400, message, { extraBagPrice: message });
    }
    const body: Schemas['UpdateBaggagePolicyDto'] = {
      extraBagPrice: price,
      maxExtraBags: Number(textOf(data, 'maxExtraBags')),
    };
    if (textOf(data, 'maxExtraBags').trim() === '') {
      const message = `Enter a number from 0 to ${MAX_EXTRA_BAGS}.`;
      throw new ApiError(400, message, { maxExtraBags: message });
    }
    await api.put(
      `/airlines/${encodeURIComponent(airline.id)}/baggage-policy`,
      body,
    );
    toast('Baggage rule saved');
    router.refresh();
  });

  return (
    // The checks below and the API's give the messages next to the fields.
    <form onSubmit={onSubmit} noValidate className="flex flex-col gap-4">
      {airline.extraBagPrice === null ? (
        <Notice>
          No rule yet, so no extra bag is sold. Each extra bag has the same
          maximum weight as the free bags of the passenger&apos;s cabin.
        </Notice>
      ) : (
        <p className="text-text-2">
          Now:{' '}
          {airline.maxExtraBags === 0 ? (
            'no extra bags sold'
          ) : (
            <>
              up to {airline.maxExtraBags} extra{' '}
              {airline.maxExtraBags === 1 ? 'bag' : 'bags'} per passenger at{' '}
              <Price amount={airline.extraBagPrice} currency={currency} /> each
            </>
          )}
          . Each extra bag has the same maximum weight as the free bags of the
          passenger&apos;s cabin.
        </p>
      )}
      {error && <Notice tone="danger">{error}</Notice>}
      <div className="grid gap-4 md:grid-cols-2">
        <Field
          label={`Price per extra bag (${currency})`}
          hint="Per passenger and per bag."
          error={fieldErrors.extraBagPrice}
        >
          {(control) => (
            <Input
              {...control}
              name="extraBagPrice"
              type="number"
              min={inputStep(currency)}
              step={inputStep(currency)}
              inputMode="decimal"
              defaultValue={
                airline.extraBagPrice === null
                  ? ''
                  : fromMinorUnits(airline.extraBagPrice, currency)
              }
            />
          )}
        </Field>
        <Field
          label="Most extra bags per passenger"
          hint={`0 to ${MAX_EXTRA_BAGS}. 0 = no extra bags sold.`}
          error={fieldErrors.maxExtraBags}
        >
          {(control) => (
            <Input
              {...control}
              name="maxExtraBags"
              type="number"
              min={0}
              max={MAX_EXTRA_BAGS}
              step={1}
              inputMode="numeric"
              defaultValue={String(airline.maxExtraBags)}
            />
          )}
        </Field>
      </div>
      <Button type="submit" loading={pending} className="self-start">
        Save baggage rule
      </Button>
    </form>
  );
}
