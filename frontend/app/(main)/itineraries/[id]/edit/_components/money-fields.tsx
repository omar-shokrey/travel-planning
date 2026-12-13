'use client';

import { useState } from 'react';
import { Field } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import { PLATFORM_CURRENCY } from '@/lib/airline-flights';
import { ApiError } from '@/lib/api/api-error';
import { CURRENCIES } from '@/lib/api/mocks/currencies';
import { fromMinorUnits, inputStep, toMinorUnits } from '@/lib/money-input';
import { textOf } from '@/lib/use-api-form';

/**
 * An amount and its currency, named `<amountName>` and `currency`. The amount
 * is typed as shown (12.50) and sent in minor units (1250).
 */
export function MoneyFields({
  amountName,
  amountLabel,
  optional = false,
  hint,
  initial,
  errors,
}: {
  amountName: string;
  amountLabel: string;
  optional?: boolean;
  /** Shown under the amount. */
  hint?: string;
  initial?: { amount: number; currency: string } | null;
  errors: Record<string, string>;
}) {
  const [currency, setCurrency] = useState(
    initial?.currency ?? PLATFORM_CURRENCY,
  );

  return (
    <div className="grid grid-cols-[1fr_8rem] gap-3">
      <Field
        label={amountLabel}
        optional={optional}
        hint={hint}
        error={errors[amountName]}
      >
        {(control) => (
          <Input
            {...control}
            name={amountName}
            type="number"
            min={0}
            step={inputStep(currency)}
            inputMode="decimal"
            required={!optional}
            defaultValue={
              initial ? fromMinorUnits(initial.amount, initial.currency) : ''
            }
          />
        )}
      </Field>
      <Field label="Currency" error={errors.currency}>
        {(control) => (
          <Select
            {...control}
            name="currency"
            value={currency}
            onChange={(event) => setCurrency(event.target.value)}
          >
            {CURRENCIES.map((code) => (
              <option key={code} value={code}>
                {code}
              </option>
            ))}
          </Select>
        )}
      </Field>
    </div>
  );
}

/**
 * The amount of a `MoneyFields` in minor units, `null` when it is empty, or
 * an error under the field when it cannot be sent exactly.
 */
export function readMoney(
  data: FormData,
  amountName: string,
): { amount: number; currency: string } | null {
  const text = textOf(data, amountName);
  const currency = textOf(data, 'currency');
  if (!text) return null;
  const amount = toMinorUnits(text, currency);
  if (amount === null) {
    const message =
      inputStep(currency) === 1
        ? `Enter a whole amount of ${currency}.`
        : `Enter an amount such as 12.50.`;
    throw new ApiError(400, message, { [amountName]: message });
  }
  return { amount, currency };
}
