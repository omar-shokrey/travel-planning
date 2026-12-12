'use client';

import { Plus, Trash2 } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useRef, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Field } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { LinkButton } from '@/components/ui/link-button';
import { Notice } from '@/components/ui/notice';
import { Price } from '@/components/ui/price';
import { Select } from '@/components/ui/select';
import { useToast } from '@/components/ui/toast';
import { ApiError, toApiError } from '@/lib/api/api-error';
import { api } from '@/lib/api/client';
import type { Schemas } from '@/lib/api/types';
import { asSentence } from '@/lib/booking-messages';
import type { CabinClass } from '@/lib/cabin-class';
import {
  type BagRule,
  bagErrors,
  type BookingBlocker,
  bookingBlocker,
  emptyPassenger,
  flightPaymentHref,
  MAX_BOOKING_PASSENGERS,
  type PassengerDraft,
  toHoldBody,
  weightHint,
} from '@/lib/flight-booking';
import { useApiForm } from '@/lib/use-api-form';
import { BookingSummary } from './booking-summary';

type Summary = Schemas['FlightBookingSummaryResponseDto'];
type Booking = Schemas['FlightBookingResponseDto'];

type DraftField = Exclude<keyof PassengerDraft, 'key'>;

/**
 * The passengers and their bags (FLT-19), the summary from the API (FLT-21)
 * and the hold (FLT-22). Nothing personal goes into the address. Any change
 * hides the summary: it is asked again for what is now in the form.
 */
export function BookingForm({
  flightId,
  cabin,
  outboundRule,
  returnTrip,
  seats,
  detailsHref,
}: {
  flightId: string;
  cabin: CabinClass;
  outboundRule: BagRule | null;
  returnTrip?: { flightId: string; cabin: CabinClass; rule: BagRule | null };
  /** The seats chosen in the search: one form per passenger to start with. */
  seats: number;
  detailsHref: string;
}) {
  const router = useRouter();
  const toast = useToast();
  const nextKey = useRef(seats + 1);
  const [passengers, setPassengers] = useState<PassengerDraft[]>(() =>
    Array.from({ length: seats }, (_, index) => emptyPassenger(index + 1)),
  );
  const [summary, setSummary] = useState<Summary | null>(null);
  const [blocker, setBlocker] = useState<BookingBlocker | null>(null);
  const [resending, setResending] = useState(false);
  // Why the last link was not sent: shown instead of the request to open it.
  const [resendError, setResendError] = useState<string | null>(null);
  // Which button sent the form; Enter in a field is "Review".
  const intent = useRef<'review' | 'hold'>('review');
  const [sending, setSending] = useState<'review' | 'hold' | null>(null);
  // After a hold the page is leaving: nothing may be sent again.
  const [held, setHeld] = useState(false);

  const booking = {
    flightId,
    cabin,
    returnFlightId: returnTrip?.flightId,
    returnCabin: returnTrip?.cabin,
  };

  const { onSubmit, pending, error, fieldErrors } = useApiForm(async () => {
    const action = intent.current;
    intent.current = 'review';
    setSending(action);
    setBlocker(null);
    setResendError(null);
    try {
      const missing = bagErrors(passengers, Boolean(returnTrip));
      if (Object.keys(missing).length > 0)
        throw new ApiError(400, 'Validation failed', missing);
      const body = toHoldBody(booking, passengers);
      if (action === 'review') {
        const { data } = await api.post<Summary>('/flight-bookings', body);
        setSummary(data);
      } else {
        const { data } = await api.post<Booking>('/flight-bookings/hold', body);
        setHeld(true);
        router.push(flightPaymentHref(data.id));
      }
    } catch (failure) {
      const apiError = toApiError(failure);
      const refused = bookingBlocker(apiError.status, apiError.message);
      setSummary(null);
      if (!refused) throw apiError;
      setBlocker(refused);
    } finally {
      setSending(null);
    }
  });

  function update(key: number, field: DraftField, value: string) {
    setPassengers((list) =>
      list.map((passenger) =>
        passenger.key === key ? { ...passenger, [field]: value } : passenger,
      ),
    );
  }

  function add() {
    setSummary(null);
    setPassengers((list) => [...list, emptyPassenger(nextKey.current++)]);
  }

  function remove(key: number) {
    setSummary(null);
    setPassengers((list) => list.filter((passenger) => passenger.key !== key));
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

  const busy = pending || held;

  return (
    <form
      onSubmit={onSubmit}
      // Any change makes the summary out of date.
      onChange={() => setSummary(null)}
      noValidate
      className="grid gap-8 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)] lg:items-start"
    >
      <div className="flex min-w-0 flex-col gap-4">
        <div className="flex flex-col gap-1">
          <h2 className="text-section">Passengers</h2>
          <p className="text-text-2">
            Names and passport numbers as in the passport. The date of birth
            gives the fare: adults are 12 or older, children 2 to 11, and
            infants under 2 fly on a lap for 10% of the fare.
          </p>
        </div>
        {error && <Notice tone="danger">{error}</Notice>}

        <ol className="flex flex-col gap-4">
          {passengers.map((passenger, index) => (
            <li key={passenger.key}>
              <PassengerCard
                index={index}
                passenger={passenger}
                outboundRule={outboundRule}
                returnRule={returnTrip ? returnTrip.rule : undefined}
                errors={fieldErrors}
                onChange={(field, value) => update(passenger.key, field, value)}
                onRemove={
                  passengers.length > 1
                    ? () => remove(passenger.key)
                    : undefined
                }
              />
            </li>
          ))}
        </ol>
        {passengers.length < MAX_BOOKING_PASSENGERS && (
          <Button
            type="button"
            variant="secondary"
            onClick={add}
            className="self-start"
          >
            <Plus className="size-4" aria-hidden />
            Add a passenger
          </Button>
        )}
      </div>

      <aside className="flex flex-col gap-4 lg:sticky lg:top-8">
        <Card className="flex flex-col gap-4">
          <h2 className="text-section">Summary</h2>
          {blocker?.kind === 'seats' && (
            <>
              <Notice tone="danger">{asSentence(blocker.message)}</Notice>
              <LinkButton href={detailsHref} variant="secondary">
                Choose another cabin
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
              <LinkButton href={detailsHref} variant="secondary">
                Back to the flight
              </LinkButton>
            </>
          )}
          {summary ? (
            <>
              <BookingSummary summary={summary} />
              <p className="text-small text-text-2">
                Continuing holds the seats for 10 minutes while you pay. The
                booking is confirmed after the payment.
              </p>
              <Button
                type="submit"
                loading={sending === 'hold' || held}
                disabled={busy}
                onClick={() => {
                  intent.current = 'hold';
                }}
              >
                Continue to payment
              </Button>
            </>
          ) : (
            <>
              <p className="text-text-2">
                Review the booking to see the fare of each passenger, the bag
                fees and the total.
              </p>
              <Button
                type="submit"
                loading={sending === 'review'}
                disabled={busy}
                onClick={() => {
                  intent.current = 'review';
                }}
              >
                Review booking
              </Button>
            </>
          )}
        </Card>
      </aside>
    </form>
  );
}

function PassengerCard({
  index,
  passenger,
  outboundRule,
  returnRule,
  errors,
  onChange,
  onRemove,
}: {
  index: number;
  passenger: PassengerDraft;
  outboundRule: BagRule | null;
  /** `undefined` on a one-way booking; `null` when the return airline sells no bags. */
  returnRule: BagRule | null | undefined;
  errors: Record<string, string>;
  onChange: (field: DraftField, value: string) => void;
  onRemove?: () => void;
}) {
  const path = `passengers.${index}`;
  const number = index + 1;

  return (
    <Card>
      <fieldset className="flex min-w-0 flex-col gap-4">
        <legend className="sr-only">Passenger {number}</legend>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="text-card-title" aria-hidden>
            Passenger {number}
          </p>
          {onRemove && (
            <Button
              type="button"
              variant="ghost"
              onClick={onRemove}
              aria-label={`Remove passenger ${number}`}
            >
              <Trash2 className="size-4" aria-hidden />
              Remove
            </Button>
          )}
        </div>
        <Field
          label="Full name"
          hint="As in the passport."
          error={errors[`${path}.fullName`]}
        >
          {(control) => (
            <Input
              {...control}
              name={`${path}.fullName`}
              value={passenger.fullName}
              onChange={(event) => onChange('fullName', event.target.value)}
              maxLength={100}
              autoComplete="off"
            />
          )}
        </Field>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Date of birth" error={errors[`${path}.dateOfBirth`]}>
            {(control) => (
              <Input
                {...control}
                type="date"
                name={`${path}.dateOfBirth`}
                value={passenger.dateOfBirth}
                onChange={(event) =>
                  onChange('dateOfBirth', event.target.value)
                }
              />
            )}
          </Field>
          <Field
            label="Passport or ID number"
            hint="5 to 20 letters and digits."
            error={errors[`${path}.passportNumber`]}
          >
            {(control) => (
              <Input
                {...control}
                name={`${path}.passportNumber`}
                value={passenger.passportNumber}
                onChange={(event) =>
                  onChange('passportNumber', event.target.value)
                }
                maxLength={20}
                autoComplete="off"
                autoCapitalize="characters"
                spellCheck={false}
              />
            )}
          </Field>
        </div>
        {outboundRule && (
          <BagFields
            title={
              returnRule === undefined ? 'Extra bags' : 'Extra bags, outbound'
            }
            path={`${path}.extraBags`}
            rule={outboundRule}
            bags={passenger.bags}
            weightKg={passenger.weightKg}
            errors={errors}
            onBags={(value) => onChange('bags', value)}
            onWeight={(value) => onChange('weightKg', value)}
          />
        )}
        {returnRule && (
          <BagFields
            title="Extra bags, return"
            path={`${path}.returnExtraBags`}
            rule={returnRule}
            bags={passenger.returnBags}
            weightKg={passenger.returnWeightKg}
            errors={errors}
            onBags={(value) => onChange('returnBags', value)}
            onWeight={(value) => onChange('returnWeightKg', value)}
          />
        )}
      </fieldset>
    </Card>
  );
}

function BagFields({
  title,
  path,
  rule,
  bags,
  weightKg,
  errors,
  onBags,
  onWeight,
}: {
  title: string;
  path: string;
  rule: BagRule;
  bags: string;
  weightKg: string;
  errors: Record<string, string>;
  onBags: (value: string) => void;
  onWeight: (value: string) => void;
}) {
  const count = Number(bags) || 0;
  return (
    <div className="flex flex-col gap-2 border-t border-border-soft pt-4">
      <p className="font-semibold">
        {title}{' '}
        <span className="font-normal text-text-2">
          · <Price amount={rule.price} currency={rule.currency} /> a bag, up to{' '}
          {rule.maxBags}
        </span>
      </p>
      {errors[path] && <Notice tone="danger">{errors[path]}</Notice>}
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Bags" optional error={errors[`${path}.bags`]}>
          {(control) => (
            <Select
              {...control}
              name={`${path}.bags`}
              value={bags}
              onChange={(event) => onBags(event.target.value)}
            >
              <option value="0">No extra bag</option>
              {Array.from({ length: rule.maxBags }, (_, index) => (
                <option key={index + 1} value={String(index + 1)}>
                  {index + 1} {index === 0 ? 'bag' : 'bags'}
                </option>
              ))}
            </Select>
          )}
        </Field>
        {count > 0 && (
          <Field
            label="Total weight (kg)"
            hint={weightHint(count, rule)}
            error={errors[`${path}.weightKg`]}
          >
            {(control) => (
              <Input
                {...control}
                type="number"
                inputMode="numeric"
                name={`${path}.weightKg`}
                value={weightKg}
                onChange={(event) => onWeight(event.target.value)}
                min={1}
                max={count * rule.maxBagKg}
                step={1}
              />
            )}
          </Field>
        )}
      </div>
    </div>
  );
}
